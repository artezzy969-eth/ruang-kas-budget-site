// Ruang Kas — app.js
// Pemuat skrip berurutan: index.html hanya memuat file ini, dan file ini
// memuat data.js -> store.js -> charts.js -> views.js -> main.js -> shots.js
// sesuai urutan dependensi. Alternatifnya, integrator boleh mengganti tag
// <script src="app.js"> di index.html dengan enam tag <script> langsung
// dalam urutan yang sama, lalu menghapus file ini.
(function () {
  'use strict';

  var FILES = ['data.js', 'store.js', 'charts.js', 'views.js', 'main.js', 'shots.js'];

  function load(index) {
    if (index >= FILES.length) return;
    var script = document.createElement('script');
    script.src = FILES[index];
    script.onload = function () { load(index + 1); };
    script.onerror = function () {
      // eslint-disable-next-line no-console
      console.error('Ruang Kas: gagal memuat ' + FILES[index]);
    };
    document.body.appendChild(script);
  }

  load(0);
})();
