// Ruang Kas — shots.js
// Helper screenshot deterministik untuk Playwright:
//   ?shot=dashboard|transactions|budgets|goals|reports|settings|phone
//   &seed=1
// Dengan seed=1, data dikembalikan ke seed awal (store.resetToSeed) supaya
// setiap tangkapan memakai angka yang sama. Lalu tampilan yang diminta
// dibuka dan document.title disetel, supaya skrip screenshot bisa menunggu
// judul yang tepat. Tanpa parameter, file ini tidak mengubah apa pun.
(function () {
  'use strict';

  var TITLES = {
    dashboard: 'Dashboard',
    transactions: 'Transaksi',
    budgets: 'Anggaran',
    goals: 'Tujuan',
    reports: 'Laporan',
    settings: 'Pengaturan',
    phone: 'Tampilan HP'
  };

  var attempts = 0;

  function run() {
    var app = window.RuangKasApp;
    var store = window.RuangKasStore;
    // main.js dimuat sebelum file ini, tapi tunggu sebentar bila boot
    // belum selesai (mis. pemuatan skrip tertunda).
    if (!app || !store) {
      attempts++;
      if (attempts <= 20) {
        setTimeout(run, 100);
      }
      return;
    }

    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    var seed = params.get('seed');

    if (seed === '1') {
      store.resetToSeed();
      // Samakan bulan tampilan dengan bulan berjalan hasil seed.
      if (app.setViewMonth) app.setViewMonth(store.getState().currentMonth);
      app.renderAll();
    }

    if (shot && TITLES[shot]) {
      // 'phone' bukan tampilan sendiri: tangkap dashboard dalam viewport
      // sempit (viewport diatur Playwright), judulnya menandai shot itu.
      app.showView(shot === 'phone' ? 'dashboard' : shot);
      document.title = 'Ruang Kas \u2014 ' + TITLES[shot];
      window.scrollTo(0, 0);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();
