// Ruang Kas — main.js
// Boot aplikasi: seed bila kosong, sambungkan navigasi, semua form dan tombol,
// render ulang setiap ada perubahan, toast/konfirmasi untuk tambah/ubah/hapus/
// tutup bulan. Semua data lewat window.RuangKasStore; semua tampilan lewat
// window.RuangKasViews; semua grafik lewat window.RuangKasCharts.
(function () {
  'use strict';

  function boot() {
    var store = window.RuangKasStore;
    var views = window.RuangKasViews;
    if (!store || !views) {
      // eslint-disable-next-line no-console
      console.error('Ruang Kas: store.js / views.js belum dimuat.');
      return;
    }

    // Store sudah men-seed otomatis saat localStorage kosong; pastikan saja
    // state ada sebelum render pertama.
    var initial = store.getState();
    if (!initial || !Array.isArray(initial.transactions)) store.resetToSeed();

    var ctx = {
      viewMonth: store.getState().currentMonth,
      editingTxId: null,
      txFilter: { category: '', type: '', query: '' },
      report: null // { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }
    };
    ctx.report = defaultReportRange();

    function el(id) { return document.getElementById(id); }

    function defaultReportRange() {
      var m = ctx.viewMonth;
      return { start: m + '-01', end: views.lastDayOfMonth(m) };
    }

    function setStatus(id, message, isError) {
      var node = el(id);
      if (!node) return;
      node.textContent = message || '';
      node.classList.toggle('ok', !!message && !isError);
      node.classList.toggle('error', !!isError);
    }

    // --- Toast ------------------------------------------------------------

    var toastTimer = null;
    function toast(message, isError) {
      var node = el('rk-toast');
      if (!node) {
        node = document.createElement('div');
        node.id = 'rk-toast';
        node.setAttribute('role', 'status');
        document.body.appendChild(node);
      }
      node.textContent = message;
      node.classList.toggle('error', !!isError);
      node.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { node.classList.remove('show'); }, 3200);
    }

    // --- Render -----------------------------------------------------------

    function renderAll() {
      views.renderAll(ctx);
    }

    function showView(name) {
      views.showView(name, ctx);
    }

    function activeView() {
      var active = document.querySelector('.view.active');
      return active ? active.id : 'dashboard';
    }

    // --- Navigasi ---------------------------------------------------------

    document.querySelectorAll('.nav-link[data-view], .nav-link-inline[data-view]')
      .forEach(function (link) {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          showView(link.getAttribute('data-view'));
          window.scrollTo(0, 0);
        });
      });

    // --- Pemilih bulan di header ------------------------------------------

    function setViewMonth(ym) {
      ctx.viewMonth = ym;
      ctx.report = defaultReportRange();
      var repStart = el('rep-start'), repEnd = el('rep-end');
      if (repStart) repStart.value = ctx.report.start;
      if (repEnd) repEnd.value = ctx.report.end;
      setTxDateDefault();
      renderAll();
    }

    var monthPrev = el('month-prev');
    if (monthPrev) monthPrev.addEventListener('click', function () {
      setViewMonth(views.shiftMonth(ctx.viewMonth, -1));
    });
    var monthNext = el('month-next');
    if (monthNext) monthNext.addEventListener('click', function () {
      var current = store.getState().currentMonth;
      if (ctx.viewMonth < current) setViewMonth(views.shiftMonth(ctx.viewMonth, 1));
    });

    // --- Form transaksi ---------------------------------------------------

    var txForm = el('tx-form');
    var txType = el('tx-type');
    var txCategory = el('tx-category');
    var txAmount = el('tx-amount');
    var txDate = el('tx-date');
    var txNote = el('tx-note');
    var txSubmit = el('tx-submit');
    var txCancel = null;

    // Opsi kategori mengikuti jenis transaksi dan data store (bukan daftar
    // statis di HTML): pemasukan -> Gaji / Usaha sampingan / Lainnya,
    // pengeluaran -> kategori anggaran di store (Sewa, Belanja, dst).
    function refreshTxCategories() {
      if (!txCategory || !txType) return;
      var previous = txCategory.value;
      var options = txType.value === 'income'
        ? ['Gaji', 'Usaha sampingan', 'Lainnya']
        : store.getState().categories.slice();
      txCategory.innerHTML = options.map(function (c) {
        return '<option value="' + c.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">' +
          c.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>';
      }).join('');
      if (options.indexOf(previous) !== -1) txCategory.value = previous;
    }

    function todayISO() {
      var d = new Date();
      var m = d.getMonth() + 1, day = d.getDate();
      return d.getFullYear() + '-' + (m < 10 ? '0' + m : '' + m) +
        '-' + (day < 10 ? '0' + day : '' + day);
    }

    function setTxDateDefault() {
      if (!txDate) return;
      var today = todayISO();
      txDate.value = today.slice(0, 7) === ctx.viewMonth ? today : ctx.viewMonth + '-01';
    }

    function ensureTxCancelButton() {
      if (txCancel) return txCancel;
      txCancel = document.createElement('button');
      txCancel.type = 'button';
      txCancel.id = 'tx-cancel';
      txCancel.className = 'btn btn-ghost';
      txCancel.textContent = 'Batal Mengubah';
      txCancel.style.marginLeft = '0.6rem';
      txCancel.hidden = true;
      txCancel.addEventListener('click', cancelTxEdit);
      if (txSubmit && txSubmit.parentNode) {
        txSubmit.parentNode.insertBefore(txCancel, txSubmit.nextSibling);
      }
      return txCancel;
    }

    function startTxEdit(t) {
      ctx.editingTxId = t.id;
      txType.value = t.type;
      refreshTxCategories();
      txCategory.value = t.category;
      txAmount.value = String(t.amount);
      txDate.value = t.date;
      txNote.value = t.note || '';
      txSubmit.textContent = 'Simpan Perubahan';
      ensureTxCancelButton().hidden = false;
      txForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
      txAmount.focus();
    }

    function cancelTxEdit() {
      ctx.editingTxId = null;
      txForm.reset();
      refreshTxCategories();
      setTxDateDefault();
      txSubmit.textContent = 'Simpan Transaksi';
      if (txCancel) txCancel.hidden = true;
      setStatus('tx-status', '');
    }

    if (txType) txType.addEventListener('change', refreshTxCategories);

    if (txForm) txForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {
        type: txType.value,
        amount: Number(txAmount.value),
        category: txCategory.value,
        date: txDate.value,
        note: txNote.value.trim()
      };
      try {
        if (ctx.editingTxId) {
          store.updateTransaction(ctx.editingTxId, data);
          toast('Transaksi diubah: ' + data.category + ' ' + store.formatIDR(data.amount) + '.');
        } else {
          store.addTransaction(data);
          toast('Transaksi ditambahkan: ' + data.category + ' ' + store.formatIDR(data.amount) + '.');
        }
      } catch (err) {
        setStatus('tx-status', err.message, true);
        return;
      }
      // Tampilkan bulan dari transaksi yang baru disimpan, supaya transaksi
      // itu langsung terlihat di dashboard dan daftar.
      ctx.viewMonth = data.date.slice(0, 7);
      ctx.report = defaultReportRange();
      var repStart = el('rep-start'), repEnd = el('rep-end');
      if (repStart) repStart.value = ctx.report.start;
      if (repEnd) repEnd.value = ctx.report.end;
      cancelTxEdit();
      setStatus('tx-status', ctx.editingTxId ? '' : 'Tersimpan.', false);
      renderAll();
    });

    // --- Filter & pencarian transaksi --------------------------------------

    var filterCategory = el('tx-filter-category');
    var filterType = el('tx-filter-type');
    var filterSearch = el('tx-search');
    function applyTxFilter() {
      ctx.txFilter = {
        category: filterCategory ? filterCategory.value : '',
        type: filterType ? filterType.value : '',
        query: filterSearch ? filterSearch.value : ''
      };
      views.renderTransactions(ctx);
    }
    if (filterCategory) filterCategory.addEventListener('change', applyTxFilter);
    if (filterType) filterType.addEventListener('change', applyTxFilter);
    if (filterSearch) filterSearch.addEventListener('input', applyTxFilter);

    // --- Anggaran ----------------------------------------------------------

    var budgetSave = el('budget-save');
    if (budgetSave) budgetSave.addEventListener('click', function () {
      var inputs = document.querySelectorAll('[data-budget-input]');
      var saved = 0;
      try {
        inputs.forEach(function (input) {
          store.setBudget(input.getAttribute('data-budget-input'), Number(input.value));
          saved++;
        });
      } catch (err) {
        setStatus('budget-status', err.message, true);
        return;
      }
      setStatus('budget-status', 'Anggaran disimpan untuk ' + saved + ' pos.', false);
      toast('Anggaran bulan ini disimpan.');
      renderAll();
    });

    var budgetReset = el('budget-reset');
    if (budgetReset) budgetReset.addEventListener('click', function () {
      var seed = window.RUANG_KAS_SEED && window.RUANG_KAS_SEED.budgets;
      if (!seed) return;
      try {
        Object.keys(seed).forEach(function (cat) { store.setBudget(cat, seed[cat]); });
      } catch (err) {
        setStatus('budget-status', err.message, true);
        return;
      }
      setStatus('budget-status', 'Anggaran dikembalikan ke nilai awal.', false);
      toast('Anggaran dikembalikan ke nilai awal.');
      renderAll();
    });

    // --- Tujuan ------------------------------------------------------------

    var goalForm = el('goal-form');
    if (goalForm) goalForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = el('goal-name').value.trim();
      var target = Number(el('goal-target').value);
      var saved = Number(el('goal-saved').value || 0);
      var deadline = el('goal-deadline').value;
      try {
        // Catatan: store.addGoal tidak menyimpan deadline (lihat laporan B3);
        // nama, target, dan tabungan awal tersimpan dan langsung tampil.
        store.addGoal({ name: name, target: target, saved: saved, deadline: deadline || undefined });
      } catch (err) {
        setStatus('goal-status', err.message, true);
        return;
      }
      goalForm.reset();
      el('goal-saved').value = '0';
      setStatus('goal-status', 'Tujuan "' + name + '" dibuat.', false);
      toast('Tujuan "' + name + '" dibuat.');
      renderAll();
    });

    // --- Laporan -----------------------------------------------------------

    var repStart = el('rep-start');
    var repEnd = el('rep-end');
    if (repStart) repStart.value = ctx.report.start;
    if (repEnd) repEnd.value = ctx.report.end;

    var repApply = el('rep-apply');
    if (repApply) repApply.addEventListener('click', function () {
      var start = repStart.value, end = repEnd.value;
      if (!start || !end) {
        toast('Pilih tanggal mulai dan tanggal akhir laporan.', true);
        return;
      }
      if (start > end) {
        toast('Tanggal mulai tidak boleh setelah tanggal akhir.', true);
        return;
      }
      ctx.report = { start: start, end: end };
      views.renderReports(ctx);
      toast('Laporan ' + views.fmtDate(start) + ' \u2013 ' + views.fmtDate(end) + ' ditampilkan.');
    });

    var repExport = el('rep-export');
    if (repExport) repExport.addEventListener('click', function () {
      var txs = views.rangeTransactions(ctx.report.start, ctx.report.end);
      if (!txs.length) {
        toast('Tidak ada transaksi pada periode ini untuk diunduh.', true);
        return;
      }
      var lines = ['Tanggal,Jenis,Kategori,Jumlah (Rp),Catatan'];
      txs.slice().reverse().forEach(function (t) {
        var note = '"' + String(t.note || '').replace(/"/g, '""') + '"';
        lines.push([
          t.date,
          t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          '"' + t.category.replace(/"/g, '""') + '"',
          t.amount,
          note
        ].join(','));
      });
      var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ruang-kas-laporan-' + ctx.report.start + '-sampai-' + ctx.report.end + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('Laporan CSV diunduh (' + txs.length + ' transaksi).');
    });

    // --- Pengaturan: profil keluarga ---------------------------------------

    var settingsForm = el('settings-form');
    if (settingsForm) settingsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var state = store.getState();
      state.profile = {
        family: el('set-family').value.trim(),
        income: Number(el('set-income').value || 0)
      };
      store.save(state);
      setStatus('settings-status', 'Pengaturan disimpan.', false);
      toast('Pengaturan disimpan.');
    });

    // --- Pengaturan: ekspor / impor / hapus data ---------------------------

    function downloadFile(filename, content, mime) {
      var blob = new Blob([content], { type: mime });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }

    var dataExport = el('data-export');
    if (dataExport) dataExport.addEventListener('click', function () {
      downloadFile('ruang-kas-cadangan.json',
        JSON.stringify(store.getState(), null, 2), 'application/json');
      setStatus('data-status', 'Cadangan JSON diunduh.', false);
      toast('Cadangan data diunduh.');
    });

    var dataImportFile = el('data-import-file');
    var dataImport = el('data-import');
    if (dataImport && dataImportFile) {
      dataImport.addEventListener('click', function () { dataImportFile.click(); });
      dataImportFile.addEventListener('change', function () {
        var file = dataImportFile.files && dataImportFile.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result));
            if (!parsed || !Array.isArray(parsed.transactions) ||
                !Array.isArray(parsed.goals) || typeof parsed.budgets !== 'object') {
              throw new Error('Berkas bukan cadangan Ruang Kas yang valid.');
            }
            window.localStorage.setItem(store.STORAGE_KEY, JSON.stringify(parsed));
            toast('Cadangan dipulihkan. Memuat ulang...');
            setTimeout(function () { window.location.reload(); }, 600);
          } catch (err) {
            setStatus('data-status', 'Gagal memulihkan: ' + err.message, true);
            toast('Gagal memulihkan cadangan.', true);
          }
          dataImportFile.value = '';
        };
        reader.readAsText(file);
      });
    }

    var dataReset = el('data-reset');
    if (dataReset) dataReset.addEventListener('click', function () {
      if (!window.confirm('Hapus semua data dan kembali ke data contoh awal? ' +
          'Tindakan ini tidak bisa dibatalkan.')) return;
      store.resetToSeed();
      ctx.viewMonth = store.getState().currentMonth;
      ctx.editingTxId = null;
      ctx.txFilter = { category: '', type: '', query: '' };
      ctx.report = defaultReportRange();
      if (repStart) repStart.value = ctx.report.start;
      if (repEnd) repEnd.value = ctx.report.end;
      setStatus('data-status', 'Data dikembalikan ke contoh awal.', false);
      toast('Semua data dihapus, kembali ke data contoh.');
      renderAll();
    });

    // --- Klik delegasi: tombol dinamis (daftar transaksi, tujuan, ---------- 
    // anggota, tutup bulan) ------------------------------------------------

    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!target) return;
      var action = target.getAttribute('data-action');
      var id = target.getAttribute('data-id');
      var state = store.getState();

      if (action === 'tx-edit') {
        var tx = null;
        state.transactions.forEach(function (t) { if (t.id === id) tx = t; });
        if (!tx) return;
        showView('transactions');
        startTxEdit(tx);
      } else if (action === 'tx-delete') {
        var doomed = null;
        state.transactions.forEach(function (t) { if (t.id === id) doomed = t; });
        if (!doomed) return;
        var label = (doomed.note || doomed.category) + ' (' + store.formatIDR(doomed.amount) + ')';
        if (!window.confirm('Hapus transaksi "' + label + '"?')) return;
        store.deleteTransaction(id);
        if (ctx.editingTxId === id) cancelTxEdit();
        toast('Transaksi dihapus.');
        renderAll();
      } else if (action === 'goal-add') {
        var input = document.querySelector('[data-goal-add-input="' + id + '"]');
        var amount = input ? Number(input.value) : 0;
        if (!isFinite(amount) || amount <= 0) {
          toast('Masukkan jumlah tabungan lebih dari Rp 0.', true);
          if (input) input.focus();
          return;
        }
        var goal = null;
        state.goals.forEach(function (g) { if (g.id === id) goal = g; });
        if (!goal) return;
        try {
          store.updateGoal(id, { saved: goal.saved + amount });
        } catch (err) {
          toast(err.message, true);
          return;
        }
        toast(store.formatIDR(amount) + ' ditambahkan ke "' + goal.name + '".');
        renderAll();
      } else if (action === 'goal-delete') {
        var gone = null;
        state.goals.forEach(function (g) { if (g.id === id) gone = g; });
        if (!gone) return;
        if (!window.confirm('Hapus tujuan "' + gone.name + '"? Tabungan yang tercatat ikut terhapus.')) return;
        store.removeGoal(id);
        toast('Tujuan "' + gone.name + '" dihapus.');
        renderAll();
      } else if (action === 'member-add') {
        var nameInput = el('rk-member-name');
        var roleSelect = el('rk-member-role');
        var name = nameInput ? nameInput.value.trim() : '';
        if (!name) {
          toast('Masukkan nama anggota keluarga dulu.', true);
          if (nameInput) nameInput.focus();
          return;
        }
        state.members = state.members || [];
        state.members.push({
          id: 'member-' + Date.now().toString(36),
          name: name,
          role: roleSelect ? roleSelect.value : 'Anggota keluarga'
        });
        store.save(state);
        toast('Anggota "' + name + '" ditambahkan.');
        renderAll();
      } else if (action === 'rollover') {
        var current = state.currentMonth;
        var next = views.shiftMonth(current, 1);
        var statusNode = el('rk-rollover-status');
        var summary = store.monthSummary(current);
        if (!window.confirm(
            'Tutup bulan ' + views.monthName(current) + ' dan mulai ' +
            views.monthName(next) + '?\n\n' +
            'Pemasukan ' + views.monthName(current) + ': ' + store.formatIDR(summary.income) + '\n' +
            'Pengeluaran: ' + store.formatIDR(summary.expense) + '\n' +
            'Transaksi bulan ini akan diarsipkan. Anggaran, tujuan, dan anggota keluarga tetap berlanjut.')) {
          return;
        }
        try {
          store.rolloverMonth(next);
        } catch (err) {
          if (statusNode) {
            statusNode.textContent = err.message;
            statusNode.classList.add('error');
          }
          toast(err.message, true);
          return;
        }
        ctx.viewMonth = next;
        ctx.report = defaultReportRange();
        if (repStart) repStart.value = ctx.report.start;
        if (repEnd) repEnd.value = ctx.report.end;
        if (statusNode) {
          statusNode.textContent = 'Bulan ' + views.monthName(next) + ' dimulai.';
          statusNode.classList.remove('error');
          statusNode.classList.add('ok');
        }
        toast('Bulan ' + views.monthName(next) + ' dimulai. Transaksi ' +
          views.monthName(current) + ' sudah diarsipkan.');
        renderAll();
      }
    });

    // --- Boot ---------------------------------------------------------------

    refreshTxCategories();
    setTxDateDefault();

    // Buka tampilan dari hash (#transactions dsb.) bila ada.
    var initialView = (location.hash || '').replace('#', '');
    if (views.VIEW_TITLES[initialView]) {
      showView(initialView);
    }
    renderAll();
    if (views.VIEW_TITLES[initialView]) {
      // renderAll menggambar ulang; pastikan tampilan hash tetap aktif.
      showView(initialView);
    }

    // Jembatan untuk shots.js (screenshot deterministik) dan debugging.
    window.RuangKasApp = {
      store: store,
      views: views,
      ctx: ctx,
      showView: showView,
      renderAll: renderAll,
      toast: toast,
      getViewMonth: function () { return ctx.viewMonth; },
      setViewMonth: setViewMonth
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
