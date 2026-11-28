// Ruang Kas — store.js
// Penyimpanan lokal (localStorage) + logika anggaran rumah tangga.
// Plain JS, tanpa library, tanpa network. Semua uang dalam rupiah (integer).
// Bergantung pada window.RUANG_KAS_SEED dari app/data.js (harus dimuat dulu).
(function () {
  'use strict';

  var STORAGE_KEY = 'ruang-kas-v1';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 8);
  }

  // --- Load / seed / save -------------------------------------------------

  function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) return parsed;
      }
    } catch (e) {
      // localStorage tidak tersedia / rusak: pakai seed di memori.
    }
    return seed();
  }

  function seed() {
    var fresh = clone(window.RUANG_KAS_SEED);
    save(fresh);
    return fresh;
  }

  function save(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Penyimpanan penuh / tidak tersedia: state tetap hidup di memori.
    }
    return state;
  }

  var state = load();

  function getState() {
    return state;
  }

  function resetToSeed() {
    state = seed();
    return clone(state);
  }

  // --- Validasi transaksi -------------------------------------------------

  function normalizeTransaction(tx) {
    if (!tx || typeof tx !== 'object') throw new Error('Transaksi tidak valid.');
    var amount = Math.round(Number(tx.amount));
    if (!isFinite(amount) || amount <= 0) {
      throw new Error('Jumlah harus berupa angka rupiah lebih dari 0.');
    }
    if (tx.type !== 'income' && tx.type !== 'expense') {
      throw new Error("type harus 'income' atau 'expense'.");
    }
    if (!tx.category || typeof tx.category !== 'string') {
      throw new Error('Kategori wajib diisi.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tx.date || '')) {
      throw new Error('Tanggal harus berformat YYYY-MM-DD.');
    }
    return {
      id: tx.id || newId('tx'),
      type: tx.type,
      amount: amount,
      category: tx.category.trim(),
      date: tx.date,
      note: (tx.note || '').toString()
    };
  }

  // --- CRUD transaksi -----------------------------------------------------

  function addTransaction(tx) {
    var clean = normalizeTransaction(tx);
    state.transactions.push(clean);
    save(state);
    return clone(clean);
  }

  function updateTransaction(id, patch) {
    var i, found = null;
    for (i = 0; i < state.transactions.length; i++) {
      if (state.transactions[i].id === id) { found = state.transactions[i]; break; }
    }
    if (!found) return null;
    var merged = normalizeTransaction({
      id: found.id,
      type: patch.type !== undefined ? patch.type : found.type,
      amount: patch.amount !== undefined ? patch.amount : found.amount,
      category: patch.category !== undefined ? patch.category : found.category,
      date: patch.date !== undefined ? patch.date : found.date,
      note: patch.note !== undefined ? patch.note : found.note
    });
    state.transactions[i] = merged;
    save(state);
    return clone(merged);
  }

  function deleteTransaction(id) {
    var before = state.transactions.length;
    state.transactions = state.transactions.filter(function (t) {
      return t.id !== id;
    });
    var deleted = state.transactions.length < before;
    if (deleted) save(state);
    return deleted;
  }

  // --- Filter -------------------------------------------------------------

  // filter: { category, from, to, query, type, month }
  // from/to: 'YYYY-MM-DD' inklusif. query: cocok di note/kategori (tak peduli huruf).
  function listTransactions(filter) {
    filter = filter || {};
    var month = filter.month || state.currentMonth;
    var q = (filter.query || '').toString().trim().toLowerCase();
    return state.transactions
      .filter(function (t) {
        if (month && t.date.slice(0, 7) !== month) return false;
        if (filter.type && t.type !== filter.type) return false;
        if (filter.category && t.category !== filter.category) return false;
        if (filter.from && t.date < filter.from) return false;
        if (filter.to && t.date > filter.to) return false;
        if (q) {
          var hay = (t.note + ' ' + t.category).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return a.id < b.id ? -1 : 1;
      })
      .map(clone);
  }

  // --- Ringkasan ----------------------------------------------------------

  function monthSummary(month) {
    month = month || state.currentMonth;
    var txs = listTransactions({ month: month });
    var income = 0, expense = 0;
    txs.forEach(function (t) {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    var remaining = income - expense;
    var savingsRate = income > 0 ? remaining / income : 0;
    return {
      month: month,
      income: income,
      expense: expense,
      remaining: remaining,
      savingsRate: savingsRate,
      transactionCount: txs.length
    };
  }

  function categorySpending(month) {
    month = month || state.currentMonth;
    var out = {};
    // Mulai dari semua kategori di anggaran agar kategori Rp 0 tetap tampil.
    Object.keys(state.budgets).forEach(function (cat) {
      out[cat] = { category: cat, spent: 0, budget: state.budgets[cat], remaining: state.budgets[cat], percent: 0, over: false };
    });
    listTransactions({ month: month, type: 'expense' }).forEach(function (t) {
      if (!out[t.category]) {
        out[t.category] = { category: t.category, spent: 0, budget: 0, remaining: 0, percent: 0, over: false };
      }
      out[t.category].spent += t.amount;
    });
    Object.keys(out).forEach(function (cat) {
      var row = out[cat];
      row.remaining = row.budget - row.spent;
      row.percent = row.budget > 0 ? row.spent / row.budget : (row.spent > 0 ? 1 : 0);
      row.over = row.spent > row.budget;
    });
    return Object.keys(out).sort().map(function (cat) { return out[cat]; });
  }

  function goalProgress() {
    return state.goals.map(function (g) {
      var percent = g.target > 0 ? g.saved / g.target : 0;
      return {
        id: g.id,
        name: g.name,
        target: g.target,
        saved: g.saved,
        deadline: g.deadline || '',
        remaining: Math.max(0, g.target - g.saved),
        percent: percent,
        done: g.saved >= g.target
      };
    });
  }

  // --- Anggaran & tujuan --------------------------------------------------

  function setBudget(category, amount) {
    amount = Math.round(Number(amount));
    if (!category || !isFinite(amount) || amount < 0) {
      throw new Error('Anggaran harus berupa angka rupiah 0 atau lebih.');
    }
    state.budgets[category] = amount;
    if (state.categories.indexOf(category) === -1) {
      state.categories.push(category);
    }
    save(state);
    return amount;
  }

  // Deadline: tanggal 'YYYY-MM-DD' opsional; '' berarti tanpa target tanggal.
  // Disimpan apa adanya supaya renderGoals() bisa menampilkannya, dan
  // supaya tujuan yang dibuat lewat formulir tidak kehilangan tanggalnya
  // saat halaman dimuat ulang (dulu addGoal membuang field ini).
  function normalizeDeadline(value) {
    if (value === undefined || value === null) return '';
    var d = String(value).trim();
    if (d === '') return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      throw new Error('Target tercapai harus berformat YYYY-MM-DD.');
    }
    return d;
  }

  function addGoal(goal) {
    if (!goal || !goal.name) throw new Error('Nama tujuan wajib diisi.');
    var target = Math.round(Number(goal.target));
    var saved = Math.round(Number(goal.saved || 0));
    if (!isFinite(target) || target <= 0) throw new Error('Target harus lebih dari 0.');
    if (!isFinite(saved) || saved < 0) throw new Error('Tabungan harus 0 atau lebih.');
    var clean = {
      id: goal.id || newId('goal'),
      name: goal.name.toString(),
      target: target,
      saved: saved,
      deadline: normalizeDeadline(goal.deadline)
    };
    state.goals.push(clean);
    save(state);
    return clone(clean);
  }

  function removeGoal(id) {
    var before = state.goals.length;
    state.goals = state.goals.filter(function (g) { return g.id !== id; });
    var removed = state.goals.length < before;
    if (removed) save(state);
    return removed;
  }

  function updateGoal(id, patch) {
    var g = null;
    state.goals.forEach(function (item) { if (item.id === id) g = item; });
    if (!g) return null;
    if (patch.name !== undefined) g.name = patch.name.toString();
    if (patch.target !== undefined) {
      var t = Math.round(Number(patch.target));
      if (!isFinite(t) || t <= 0) throw new Error('Target harus lebih dari 0.');
      g.target = t;
    }
    if (patch.saved !== undefined) {
      var s = Math.round(Number(patch.saved));
      if (!isFinite(s) || s < 0) throw new Error('Tabungan harus 0 atau lebih.');
      g.saved = s;
    }
    if (patch.deadline !== undefined) {
      g.deadline = normalizeDeadline(patch.deadline);
    }
    save(state);
    return clone(g);
  }

  // --- Rollover bulan -----------------------------------------------------
  // Arsipkan bulan lama (ringkasan + transaksi), mulai bulan baru dengan
  // transaksi kosong; anggaran, tujuan, dan anggota keluarga dibawa terus.
  function rolloverMonth(newMonth) {
    if (!/^\d{4}-\d{2}$/.test(newMonth || '')) {
      throw new Error('Bulan baru harus berformat YYYY-MM.');
    }
    if (newMonth <= state.currentMonth) {
      throw new Error('Bulan baru harus setelah bulan berjalan.');
    }
    var oldMonth = state.currentMonth;
    var summary = monthSummary(oldMonth);
    state.archivedMonths.push({
      month: oldMonth,
      summary: summary,
      transactions: listTransactions({ month: oldMonth })
    });
    state.transactions = state.transactions.filter(function (t) {
      return t.date.slice(0, 7) !== oldMonth;
    });
    state.currentMonth = newMonth;
    save(state);
    return { from: oldMonth, to: newMonth, archived: summary };
  }

  // --- Util ---------------------------------------------------------------

  function formatIDR(amount) {
    return 'Rp ' + Math.round(Number(amount) || 0).toLocaleString('id-ID');
  }

  window.RuangKasStore = {
    STORAGE_KEY: STORAGE_KEY,
    load: load,
    seed: seed,
    save: save,
    getState: getState,
    resetToSeed: resetToSeed,
    addTransaction: addTransaction,
    updateTransaction: updateTransaction,
    deleteTransaction: deleteTransaction,
    listTransactions: listTransactions,
    monthSummary: monthSummary,
    categorySpending: categorySpending,
    goalProgress: goalProgress,
    setBudget: setBudget,
    addGoal: addGoal,
    removeGoal: removeGoal,
    updateGoal: updateGoal,
    rolloverMonth: rolloverMonth,
    formatIDR: formatIDR
  };
})();
