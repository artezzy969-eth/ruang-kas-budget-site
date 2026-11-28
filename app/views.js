// Ruang Kas — views.js
// Merender keenam tampilan (dashboard, transaksi, anggaran, tujuan, laporan,
// pengaturan) dari window.RuangKasStore. Semua angka nyata dari store/seed.
// Elemen yang tidak ada di index.html (daftar anggota, tombol tutup bulan,
// panel pengeluaran terbesar) dibuat di sini secara dinamis.
(function () {
  'use strict';

  var store = window.RuangKasStore;
  var charts = window.RuangKasCharts;

  var MONTHS_FULL = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  var MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];
  var VIEW_TITLES = {
    dashboard: 'Dashboard',
    transactions: 'Transaksi',
    budgets: 'Anggaran',
    goals: 'Tujuan',
    reports: 'Laporan',
    settings: 'Pengaturan'
  };

  // --- Util ---------------------------------------------------------------

  function el(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(amount) { return store.formatIDR(amount); }

  // '2026-11' -> 'November 2026'
  function monthName(ym) {
    var parts = String(ym || '').split('-');
    if (parts.length !== 2) return String(ym || '');
    var idx = parseInt(parts[1], 10) - 1;
    return (MONTHS_FULL[idx] || parts[1]) + ' ' + parts[0];
  }

  // '2026-11' -> 'Nov 26'
  function monthShort(ym) {
    var parts = String(ym || '').split('-');
    if (parts.length !== 2) return String(ym || '');
    var idx = parseInt(parts[1], 10) - 1;
    return (MONTHS_SHORT[idx] || parts[1]) + ' ' + parts[0].slice(2);
  }

  // '2026-11-03' -> '3 Nov 2026'
  function fmtDate(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return String(iso || '');
    var idx = parseInt(parts[1], 10) - 1;
    return parseInt(parts[2], 10) + ' ' + (MONTHS_SHORT[idx] || parts[1]) + ' ' + parts[0];
  }

  function pctText(frac) { return Math.round(frac * 100) + '%'; }

  function shiftMonth(ym, delta) {
    var parts = String(ym).split('-');
    var d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1 + delta, 1));
    var m = d.getUTCMonth() + 1;
    return d.getUTCFullYear() + '-' + (m < 10 ? '0' + m : '' + m);
  }

  function lastDayOfMonth(ym) {
    var parts = String(ym).split('-');
    var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
    var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return ym + '-' + (last < 10 ? '0' + last : '' + last);
  }

  // CSS tambahan kecil untuk kontrol yang dirender views.js (toast, tombol
  // ubah, panel dinamis). style.css milik B1 tidak disentuh.
  var EXTRA_CSS =
    '.tx-edit{border:1px solid var(--line,#d9e0db);background:#fff;color:var(--muted,#5b6660);' +
    'border-radius:6px;padding:0.3rem 0.6rem;cursor:pointer;font-size:0.85rem}' +
    '.tx-edit:hover{color:var(--green-dark,#145c3a);border-color:var(--green,#1d7a4f)}' +
    '.tx-actions{display:flex;gap:0.4rem;flex:0 0 auto}' +
    '#rk-toast{position:fixed;left:50%;bottom:1.5rem;transform:translate(-50%,0.75rem);' +
    'background:#123f2b;color:#fff;padding:0.7rem 1.2rem;border-radius:10px;' +
    'font-weight:600;font-size:0.95rem;box-shadow:0 4px 16px rgba(0,0,0,0.25);' +
    'opacity:0;pointer-events:none;transition:opacity 0.2s ease,transform 0.2s ease;' +
    'max-width:calc(100vw - 2rem);text-align:center;z-index:50}' +
    '#rk-toast.show{opacity:1;transform:translate(-50%,0)}' +
    '#rk-toast.error{background:#b3261e}' +
    '.rk-member-row{display:flex;justify-content:space-between;gap:1rem;' +
    'padding:0.5rem 0;border-bottom:1px solid var(--line,#d9e0db)}' +
    '.rk-member-row:last-child{border-bottom:none}' +
    '.rk-inline-form{display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.9rem}' +
    '.rk-inline-form input,.rk-inline-form select{flex:1 1 10rem;width:auto}' +
    '.rk-rollover-box{display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem 1rem}' +
    '.rk-rollover-box p{flex:1 1 16rem;margin:0}';

  function injectExtraCss() {
    if (el('rk-extra-css')) return;
    var style = document.createElement('style');
    style.id = 'rk-extra-css';
    style.textContent = EXTRA_CSS;
    document.head.appendChild(style);
  }

  // --- Potongan HTML bersama ------------------------------------------------

  // Satu baris transaksi: ikon +/-, kategori, catatan, tanggal, jumlah, aksi.
  // compact=true (dipakai dashboard): catatan disembunyikan sehingga
  // barisnya satu baris saja — lima transaksi terakhir muat dalam panel
  // sampul yang pendek. Catatan lengkap tetap tampil di halaman Transaksi
  // dan Laporan.
  function txRowHTML(t, compact) {
    var isIncome = t.type === 'income';
    var sign = isIncome ? '+' : '\u2212';
    var amount = (isIncome ? '+ ' : '\u2212 ') + fmt(t.amount);
    return '<li class="tx-item ' + (isIncome ? 'income' : 'expense') + '">' +
      '<span class="tx-icon" aria-hidden="true">' + sign + '</span>' +
      '<div class="tx-main">' +
        '<div class="tx-category">' + esc(t.category) + '</div>' +
        (t.note && !compact ? '<div class="tx-note">' + esc(t.note) + '</div>' : '') +
      '</div>' +
      '<span class="tx-date">' + fmtDate(t.date) + '</span>' +
      '<span class="tx-amount">' + amount + '</span>' +
      '<span class="tx-actions">' +
        '<button type="button" class="tx-edit" data-action="tx-edit" data-id="' + esc(t.id) + '">Ubah</button>' +
        '<button type="button" class="tx-delete" data-action="tx-delete" data-id="' + esc(t.id) + '">Hapus</button>' +
      '</span>' +
    '</li>';
  }

  // Satu baris anggaran: label, "terpakai X dari Y", bilah, sisa/kelebihan.
  // compact=true (dipakai dashboard): baris catatan dihilangkan supaya
  // lima bilah muat dalam satu panel pendek — angka terpakai dan bilah
  // sudah menyampaikan persennya, catatan lengkap tetap ada di halaman
  // Anggaran.
  function budgetBarHTML(row, compact) {
    var pct = Math.min(1, row.percent);
    var cls = row.over ? 'over' : (row.percent >= 0.8 ? 'warn' : '');
    var note;
    if (row.budget <= 0) {
      note = 'Belum ada anggaran untuk pos ini.';
    } else if (row.over) {
      note = 'Melebihi anggaran ' + fmt(row.spent - row.budget) + '.';
    } else {
      note = 'Sisa ' + fmt(row.remaining) + ' (' + pctText(row.percent) + ' terpakai).';
    }
    return '<div class="budget-bar-row">' +
      '<div class="budget-bar-head">' +
        '<span class="budget-bar-label">' + esc(row.category) + '</span>' +
        '<span class="budget-bar-amount">' + fmt(row.spent) +
          (row.budget > 0 ? ' dari ' + fmt(row.budget) : '') + '</span>' +
      '</div>' +
      '<div class="budget-bar-track"><div class="budget-bar-fill ' + cls +
        '" style="width:' + Math.round(pct * 100) + '%"></div></div>' +
      (compact ? '' :
        '<p class="budget-bar-note' + (row.over ? ' over' : '') + '">' + note + '</p>') +
    '</div>';
  }

  // --- Dashboard ----------------------------------------------------------

  function renderDashboard(ctx) {
    var month = ctx.viewMonth;
    var s = store.monthSummary(month);

    el('sum-income').textContent = fmt(s.income);
    el('sum-income-note').textContent = s.transactionCount + ' transaksi bulan ini';
    el('sum-expense').textContent = fmt(s.expense);
    el('sum-expense-note').textContent = monthName(month);
    el('sum-balance').textContent = fmt(s.remaining);
    el('sum-balance-note').textContent = s.remaining >= 0
      ? 'Pemasukan dikurangi pengeluaran'
      : 'Pengeluaran melebihi pemasukan bulan ini';

    // "Menabung" = total transaksi kategori Tabungan bulan ini.
    var saved = 0;
    store.listTransactions({ month: month, type: 'expense', category: 'Tabungan' })
      .forEach(function (t) { saved += t.amount; });
    el('sum-savings').textContent = fmt(saved);
    el('sum-savings-note').textContent = 'Kategori Tabungan bulan ini';

    // Bilah anggaran: 5 pos dengan persen terpakai tertinggi, versi ringkas
    // (tanpa baris catatan) supaya panel dashboard tetap pendek dan muat
    // dalam satu layar bersama grafik dan daftar transaksi.
    var bars = store.categorySpending(month)
      .filter(function (r) { return r.budget > 0 || r.spent > 0; })
      .sort(function (a, b) { return b.percent - a.percent; })
      .slice(0, 5);
    el('budget-bars').innerHTML = bars.length
      ? bars.map(function (r) { return budgetBarHTML(r, true); }).join('')
      : '<p class="empty-note">Belum ada anggaran atau pengeluaran bulan ini.</p>';

    // Transaksi terakhir: 5 terbaru, baris ringkas satu baris.
    var recent = store.listTransactions({ month: month }).slice().reverse().slice(0, 5);
    el('tx-list').innerHTML = recent.length
      ? recent.map(function (t) { return txRowHTML(t, true); }).join('')
      : '<li class="empty-note">Belum ada transaksi bulan ini. Tambahkan lewat menu Transaksi.</li>';
  }

  function trendData(endMonth, count) {
    var state = store.getState();
    var out = [];
    var ym = endMonth;
    var i;
    for (i = 0; i < count; i++) {
      out.unshift(ym);
      ym = shiftMonth(ym, -1);
    }
    return out.map(function (m) {
      var income = 0, expense = 0;
      state.transactions.forEach(function (t) {
        if (t.date.slice(0, 7) !== m) return;
        if (t.type === 'income') income += t.amount; else expense += t.amount;
      });
      // Bulan yang sudah ditutup: ringkasannya tersimpan di arsip.
      state.archivedMonths.forEach(function (a) {
        if (a.month === m && a.summary) {
          income = a.summary.income;
          expense = a.summary.expense;
        }
      });
      return { label: monthShort(m), income: income, expense: expense };
    });
  }

  function drawTrendChart(ctx) {
    if (!charts) return;
    var canvas = el('chart-trend');
    if (!canvas) return;
    // Hanya bulan yang benar-benar punya pemasukan/pengeluaran yang
    // digambar. Bulan tanpa transaksi (mis. Jun–Okt 2026, sebelum data
    // seed November) tidak dipaksakan jadi batang nol — grafik yang jujur
    // lebih berguna daripada enam batang yang lima di antaranya kosong.
    // Angka November 2026 tetap apa adanya dari store/seed.
    var months = trendData(ctx.viewMonth, 6).filter(function (m) {
      return m.income > 0 || m.expense > 0;
    });
    charts.drawTrend(canvas, months);
  }

  // --- Transaksi ----------------------------------------------------------

  function renderTransactions(ctx) {
    var f = ctx.txFilter;
    var list = store.listTransactions({
      month: ctx.viewMonth,
      category: f.category || undefined,
      type: f.type || undefined,
      query: f.query || undefined
    });
    // Terbaru dulu.
    list = list.slice().reverse();
    // Terbaru dulu. (Jangan .map(txRowHTML) langsung: map menyisipkan
    // indeks sebagai argumen kedua, yang akan dibaca sebagai compact.)
    el('tx-list-full').innerHTML = list.map(function (t) { return txRowHTML(t); }).join('');
    el('tx-empty').hidden = list.length > 0;
  }

  // --- Anggaran -----------------------------------------------------------

  function renderBudgets(ctx) {
    var state = store.getState();
    var spending = {};
    store.categorySpending(ctx.viewMonth).forEach(function (r) { spending[r.category] = r; });

    var editor = el('budget-editor');
    editor.innerHTML = state.categories.map(function (cat) {
      var spent = spending[cat] ? spending[cat].spent : 0;
      var budget = state.budgets[cat] || 0;
      return '<div class="budget-editor-row">' +
        '<label for="budget-' + esc(cat) + '">' + esc(cat) + '</label>' +
        '<input type="number" id="budget-' + esc(cat) + '" data-budget-input="' + esc(cat) +
          '" min="0" step="1000" inputmode="numeric" value="' + budget + '">' +
        '<span class="budget-spent">Terpakai ' + fmt(spent) + '</span>' +
      '</div>';
    }).join('');

    var total = 0, count = 0;
    Object.keys(state.budgets).forEach(function (cat) {
      total += state.budgets[cat] || 0;
      count++;
    });
    el('budget-total-note').textContent =
      'Total anggaran ' + fmt(total) + ' untuk ' + count + ' pos pada ' + monthName(ctx.viewMonth) + '.';

    var breakdown = store.categorySpending(ctx.viewMonth)
      .filter(function (r) { return r.spent > 0; })
      .sort(function (a, b) { return b.spent - a.spent; });
    el('budget-breakdown').innerHTML = breakdown.length
      ? breakdown.map(function (r) { return budgetBarHTML(r); }).join('')
      : '<p class="empty-note">Belum ada pengeluaran bulan ini.</p>';
  }

  // --- Tujuan -------------------------------------------------------------

  function renderGoals(ctx) {
    var goals = store.goalProgress();
    var list = el('goal-list');
    list.innerHTML = goals.map(function (g) {
      var pct = Math.min(1, g.percent);
      var status = g.done
        ? 'Tercapai. Selamat!'
        : 'Kurang ' + fmt(g.remaining) + ' lagi (' + pctText(g.percent) + ').';
      return '<article class="goal-card">' +
        '<h3>' + esc(g.name) + '</h3>' +
        (g.deadline ? '<p class="goal-deadline">Target tercapai: ' + fmtDate(g.deadline) + '</p>' : '') +
        '<p class="goal-progress">' + fmt(g.saved) + ' dari ' + fmt(g.target) + '</p>' +
        '<div class="budget-bar-track"><div class="budget-bar-fill' +
          (g.done ? '' : (g.percent >= 0.8 ? ' warn' : '')) +
          '" style="width:' + Math.round(pct * 100) + '%"></div></div>' +
        '<p class="budget-bar-note">' + status + '</p>' +
        '<div class="goal-add">' +
          '<input type="number" min="1" step="1000" inputmode="numeric" placeholder="Tambah tabungan (Rp)" ' +
            'aria-label="Tambah tabungan ke ' + esc(g.name) + '" data-goal-add-input="' + esc(g.id) + '">' +
          '<button type="button" class="btn btn-ghost" data-action="goal-add" data-id="' + esc(g.id) + '">Tambah</button>' +
        '</div>' +
        '<button type="button" class="goal-delete" data-action="goal-delete" data-id="' + esc(g.id) + '">Hapus tujuan ini</button>' +
      '</article>';
    }).join('');
    el('goal-empty').hidden = goals.length > 0;
  }

  // --- Laporan ------------------------------------------------------------

  // Transaksi dalam rentang tanggal, lintas bulan (store.listTransactions
  // selalu memfilter satu bulan, jadi laporan memakai state langsung).
  function rangeTransactions(start, end) {
    return store.getState().transactions
      .filter(function (t) { return t.date >= start && t.date <= end; })
      .sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
  }

  function ensureTopPanel() {
    var panel = el('report-top-panel');
    if (panel) return panel;
    panel = document.createElement('article');
    panel.className = 'panel';
    panel.id = 'report-top-panel';
    panel.innerHTML = '<h3>Pengeluaran Terbesar</h3>' +
      '<p class="panel-note">Lima transaksi pengeluaran terbesar pada periode ini.</p>' +
      '<div id="report-top-list" class="budget-bars"></div>';
    var section = el('reports');
    var txPanel = section.querySelector('#report-tx-list');
    if (txPanel) {
      section.insertBefore(panel, txPanel.closest('.panel'));
    } else {
      section.appendChild(panel);
    }
    return panel;
  }

  function renderReports(ctx) {
    var range = ctx.report;
    var txs = rangeTransactions(range.start, range.end);
    var income = 0, expense = 0;
    txs.forEach(function (t) {
      if (t.type === 'income') income += t.amount; else expense += t.amount;
    });
    var startD = new Date(range.start + 'T00:00:00Z');
    var endD = new Date(range.end + 'T00:00:00Z');
    var days = Math.max(1, Math.round((endD - startD) / 86400000) + 1);

    el('rep-income').textContent = fmt(income);
    el('rep-expense').textContent = fmt(expense);
    el('rep-balance').textContent = fmt(income - expense);
    el('rep-daily').textContent = fmt(Math.round(expense / days));
    el('rep-daily').nextElementSibling.textContent =
      'Pengeluaran dibagi ' + days + ' hari (' + fmtDate(range.start) + ' \u2013 ' + fmtDate(range.end) + ')';

    // Sebaran per kategori (pengeluaran saja), terurut menurun.
    var byCat = {};
    txs.forEach(function (t) {
      if (t.type !== 'expense') return;
      byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    });
    var rows = Object.keys(byCat)
      .map(function (cat) { return { label: cat, value: byCat[cat] }; })
      .sort(function (a, b) { return b.value - a.value; });

    if (charts) {
      var canvas = el('chart-category');
      if (canvas) charts.drawDoughnut(canvas, rows, expense);
    }
    el('report-category-list').innerHTML = rows.length
      ? rows.map(function (r) {
          var share = expense > 0 ? r.value / expense : 0;
          return '<div class="budget-bar-row">' +
            '<div class="budget-bar-head">' +
              '<span class="budget-bar-label">' + esc(r.label) + '</span>' +
              '<span class="budget-bar-amount">' + fmt(r.value) + '</span>' +
            '</div>' +
            '<div class="budget-bar-track"><div class="budget-bar-fill" style="width:' +
              Math.round(share * 100) + '%"></div></div>' +
            '<p class="budget-bar-note">' + pctText(share) + ' dari total pengeluaran periode ini.</p>' +
          '</div>';
        }).join('')
      : '<p class="empty-note">Belum ada pengeluaran pada periode ini.</p>';

    // Pengeluaran terbesar: 5 transaksi pengeluaran terbesar.
    ensureTopPanel();
    var top = txs.filter(function (t) { return t.type === 'expense'; })
      .slice().sort(function (a, b) { return b.amount - a.amount; }).slice(0, 5);
    el('report-top-list').innerHTML = top.length
      ? top.map(function (t) {
          return '<div class="budget-bar-row">' +
            '<div class="budget-bar-head">' +
              '<span class="budget-bar-label">' + esc(t.note || t.category) + '</span>' +
              '<span class="budget-bar-amount">' + fmt(t.amount) + '</span>' +
            '</div>' +
            '<p class="budget-bar-note">' + esc(t.category) + ' \u00b7 ' + fmtDate(t.date) + '</p>' +
          '</div>';
        }).join('')
      : '<p class="empty-note">Belum ada pengeluaran pada periode ini.</p>';

    el('report-tx-list').innerHTML = txs.map(function (t) { return txRowHTML(t); }).join('');
    el('report-empty').hidden = txs.length > 0;
  }

  // --- Pengaturan ---------------------------------------------------------

  function ensureMembersPanel() {
    var panel = el('rk-members-panel');
    if (panel) return panel;
    panel = document.createElement('article');
    panel.className = 'panel';
    panel.id = 'rk-members-panel';
    panel.innerHTML = '<h3>Anggota Keluarga</h3>' +
      '<p class="panel-note">Siapa saja yang mencatat di Ruang Kas ini.</p>' +
      '<div id="rk-member-list"></div>' +
      '<div class="rk-inline-form">' +
        '<input type="text" id="rk-member-name" maxlength="40" placeholder="Nama anggota baru">' +
        '<select id="rk-member-role" aria-label="Peran anggota">' +
          '<option value="Anggota keluarga">Anggota keluarga</option>' +
          '<option value="Kepala keluarga">Kepala keluarga</option>' +
          '<option value="Ibu rumah tangga">Ibu rumah tangga</option>' +
          '<option value="Pelajar">Pelajar</option>' +
        '</select>' +
        '<button type="button" class="btn btn-ghost" data-action="member-add">Tambah Anggota</button>' +
      '</div>' +
      '<p class="panel-note" style="margin-top:0.75rem">Mata uang tampilan: <strong>Rupiah (Rp)</strong> ' +
      '&mdash; semua angka di situs ini memakai IDR.</p>';
    var section = el('settings');
    var dataPanel = section.querySelector('#data-export');
    if (dataPanel) {
      section.insertBefore(panel, dataPanel.closest('.panel'));
    } else {
      section.appendChild(panel);
    }
    return panel;
  }

  function ensureRolloverPanel() {
    var panel = el('rk-rollover-panel');
    if (panel) return panel;
    panel = document.createElement('article');
    panel.className = 'panel';
    panel.id = 'rk-rollover-panel';
    panel.innerHTML = '<h3>Tutup Bulan</h3>' +
      '<div class="rk-rollover-box">' +
        '<p id="rk-rollover-text" class="panel-note"></p>' +
        '<button type="button" class="btn btn-primary" data-action="rollover" id="rk-rollover-btn">Tutup Bulan &amp; Mulai Bulan Baru</button>' +
      '</div>' +
      '<p class="form-status" id="rk-rollover-status" role="status" aria-live="polite"></p>';
    var section = el('settings');
    var dataPanel = section.querySelector('#data-export');
    if (dataPanel) {
      section.insertBefore(panel, dataPanel.closest('.panel'));
    } else {
      section.appendChild(panel);
    }
    return panel;
  }

  function renderSettings(ctx) {
    var state = store.getState();
    var profile = state.profile || {};

    // Isi form profil (jangan timpa kolom yang sedang diketik).
    var family = el('set-family');
    if (family && document.activeElement !== family) family.value = profile.family || '';
    var incomeInput = el('set-income');
    if (incomeInput && document.activeElement !== incomeInput) {
      incomeInput.value = profile.income != null ? String(profile.income) : '';
    }

    ensureMembersPanel();
    el('rk-member-list').innerHTML = (state.members || []).map(function (m) {
      return '<div class="rk-member-row"><span><strong>' + esc(m.name) + '</strong></span>' +
        '<span class="budget-bar-amount">' + esc(m.role || 'Anggota keluarga') + '</span></div>';
    }).join('') || '<p class="empty-note">Belum ada anggota keluarga.</p>';

    ensureRolloverPanel();
    var current = state.currentMonth;
    var next = shiftMonth(current, 1);
    el('rk-rollover-text').textContent =
      'Bulan berjalan: ' + monthName(current) + '. Menutup bulan akan mengarsipkan ' +
      'semua transaksi ' + monthName(current) + ' dan memulai ' + monthName(next) +
      ' dengan transaksi kosong. Anggaran, tujuan, dan anggota keluarga tetap berlanjut.';
    el('rk-rollover-btn').textContent = 'Tutup ' + monthName(current) + ' & Mulai ' + monthName(next);
  }

  // --- Navigasi & render gabungan ------------------------------------------

  function showView(name, ctx) {
    if (!VIEW_TITLES[name]) name = 'dashboard';
    document.querySelectorAll('.view').forEach(function (section) {
      section.classList.toggle('active', section.id === name);
    });
    document.querySelectorAll('.main-nav .nav-link').forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-view') === name);
    });
    if (window.history && history.replaceState) {
      history.replaceState(null, '', '#' + name);
    } else {
      location.hash = name;
    }
    document.title = 'Ruang Kas \u2014 ' + VIEW_TITLES[name];
    drawChartsFor(name, ctx);
  }

  function drawChartsFor(name, ctx) {
    if (name === 'dashboard') drawTrendChart(ctx);
    if (name === 'reports') renderReports(ctx); // menggambar donat + daftar
  }

  function renderAll(ctx) {
    injectExtraCss();
    var state = store.getState();

    // Label bulan di header + tombol bulan.
    el('current-month').textContent = monthName(ctx.viewMonth);
    var prev = el('month-prev'), next = el('month-next');
    if (prev) prev.disabled = false;
    if (next) next.disabled = ctx.viewMonth >= state.currentMonth;

    renderDashboard(ctx);
    renderTransactions(ctx);
    renderBudgets(ctx);
    renderGoals(ctx);
    renderReports(ctx);
    renderSettings(ctx);

    // Gambar grafik untuk tampilan yang sedang aktif saja
    // (canvas tersembunyi berukuran 0 dan tidak bisa digambar dengan benar).
    var active = document.querySelector('.view.active');
    if (active) drawChartsFor(active.id, ctx);
  }

  window.RuangKasViews = {
    renderAll: renderAll,
    showView: showView,
    renderDashboard: renderDashboard,
    renderTransactions: renderTransactions,
    renderBudgets: renderBudgets,
    renderGoals: renderGoals,
    renderReports: renderReports,
    renderSettings: renderSettings,
    monthName: monthName,
    monthShort: monthShort,
    fmtDate: fmtDate,
    shiftMonth: shiftMonth,
    lastDayOfMonth: lastDayOfMonth,
    rangeTransactions: rangeTransactions,
    VIEW_TITLES: VIEW_TITLES
  };
})();
