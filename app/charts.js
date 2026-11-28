// Ruang Kas — charts.js
// Grafik canvas 2D tanpa library: tren arus kas bulanan (batang berkelompok)
// dan sebaran pengeluaran per kategori (donat). Semua angka dari store,
// diformat rupiah. Tanpa network, tanpa dependensi eksternal.
(function () {
  'use strict';

  var GREEN = '#1d7a4f';
  var GREEN_DARK = '#145c3a';
  var RED = '#b3261e';
  var INK = '#1c2420';
  var MUTED = '#5b6660';
  var GRID = '#e3e9e5';
  var EMPTY = '#9aa5a0';

  // Palet untuk irisan donat: hijau, biru, kuning, merah, ungu, teal, oranye...
  var PALETTE = [
    '#1d7a4f', '#2f6fb2', '#b07d10', '#b3261e', '#6a4fb0', '#0e7c7b',
    '#c2571b', '#7a4a21', '#4a6b2f', '#546e7a', '#ad1457', '#33691e'
  ];

  function formatIDR(amount) {
    return 'Rp ' + Math.round(Number(amount) || 0).toLocaleString('id-ID');
  }

  // Bentuk ringkas untuk label grafik: 12.500.000 -> "Rp 12,5 jt".
  function formatCompact(amount) {
    var n = Math.abs(Number(amount) || 0);
    var sign = Number(amount) < 0 ? '-' : '';
    var value, unit;
    if (n >= 1000000000) { value = n / 1000000000; unit = ' M'; }
    else if (n >= 1000000) { value = n / 1000000; unit = ' jt'; }
    else if (n >= 1000) { value = n / 1000; unit = ' rb'; }
    else { return sign + 'Rp ' + Math.round(n).toLocaleString('id-ID'); }
    var text = value >= 100 ? String(Math.round(value))
      : value.toLocaleString('id-ID', { maximumFractionDigits: 1 });
    return sign + 'Rp ' + text + unit;
  }

  // Siapkan canvas untuk layar retina: ukuran piksel mengikuti ukuran CSS.
  // Mengembalikan konteks 2D yang sudah diskalakan, plus lebar/tinggi CSS.
  function setupCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || canvas.width || 640;
    var cssH = canvas.clientHeight || canvas.height || 280;
    // clientHeight bisa 0 kalau canvas tersembunyi; pakai rasio atribut.
    if (!canvas.clientWidth && canvas.width && canvas.height) {
      cssH = Math.round(cssW * canvas.height / canvas.width);
    }
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.font = '12px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    return { ctx: ctx, w: cssW, h: cssH };
  }

  function drawEmpty(ctx, w, h, message) {
    ctx.fillStyle = MUTED;
    ctx.font = '13px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(message, w / 2, h / 2);
  }

  // Bulatkan batas atas sumbu-Y ke angka cantik (1, 2, 2.5, 5, 10 x 10^n).
  function niceCeil(value) {
    if (!(value > 0)) return 1;
    var pow = Math.pow(10, Math.floor(Math.log10(value)));
    var n = value / pow;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * pow;
  }

  // months: [{ label: 'Jun 26', income: 12500000, expense: 8300000 }, ...]
  function drawTrend(canvas, months) {
    if (!canvas) return;
    var box = setupCanvas(canvas);
    var ctx = box.ctx, w = box.w, h = box.h;

    var hasData = months && months.some(function (m) {
      return m.income > 0 || m.expense > 0;
    });
    if (!months || months.length === 0 || !hasData) {
      drawEmpty(ctx, w, h, 'Belum ada pemasukan atau pengeluaran pada periode ini.');
      return;
    }

    var padL = 62, padR = 10, padT = 22, padB = 26;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var maxVal = 0;
    months.forEach(function (m) {
      if (m.income > maxVal) maxVal = m.income;
      if (m.expense > maxVal) maxVal = m.expense;
    });
    var yMax = niceCeil(maxVal * 1.08);
    // Kanvas pendek (mis. HP: plot hanya ~32px) tidak muat 5 label sumbu-Y
    // 12px — kurangi jumlah tick supaya label tidak bertumpuk.
    var ticks = plotH < 100 ? 2 : 4;

    // Garis grid + label sumbu-Y.
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    var i, y, v;
    for (i = 0; i <= ticks; i++) {
      v = yMax * i / ticks;
      y = padT + plotH - (plotH * i / ticks);
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillStyle = MUTED;
      ctx.fillText(formatCompact(v), padL - 8, y);
    }

    // Batang berkelompok: pemasukan (hijau) dan pengeluaran (merah).
    var groupW = plotW / months.length;
    var barW = Math.max(6, Math.min(30, groupW * 0.32));
    var gap = 3;
    // Kelompok sempit (layar HP, groupW < 220): dua cip nilai yang
    // berdampingan akan saling menutup — batang hanya ~33px berjarak
    // sementara tiap cip ~60px lebar — jadi label ditumpuk vertikal.

    // Label nilai: tiap label dipusatkan pada batangnya SENDIRI dan ditulis
    // di atas cip putih kecil berbingkai warna, supaya label yang lebih
    // lebar dari batangnya tetap terbaca walau menjorok ke batang sebelah.
    // Dulu label pengeluaran dipusatkan pada tengah kelompok, sehingga
    // teks merah "Rp 7,5 jt" menempel di atas batang pemasukan yang hijau.
    var labelFont = '10px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    function pillPath(x, y, pw, ph, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + pw, y, x + pw, y + ph, r);
      ctx.arcTo(x + pw, y + ph, x, y + ph, r);
      ctx.arcTo(x, y + ph, x, y, r);
      ctx.arcTo(x, y, x + pw, y, r);
      ctx.closePath();
    }
    function drawValueLabel(text, centerX, bottomY, color) {
      ctx.font = labelFont;
      var padX = 4, padY = 2;
      var boxW = ctx.measureText(text).width + padX * 2;
      var boxH = 12 + padY * 2;
      var bx = centerX - boxW / 2;
      var by = bottomY - boxH;
      // Jaga cip tetap di dalam area plot.
      if (bx < padL) bx = padL;
      if (bx + boxW > w - padR) bx = w - padR - boxW;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      pillPath(bx, by, boxW, boxH, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 0.5);
    }
    months.forEach(function (m, idx) {
      var cx = padL + groupW * idx + groupW / 2;
      var baseY = padT + plotH;
      var bars = [
        { value: m.income, color: GREEN, x: cx - barW - gap / 2, labelColor: GREEN_DARK },
        { value: m.expense, color: RED, x: cx + gap / 2, labelColor: RED }
      ];
      bars.forEach(function (b) {
        var barH = Math.max(0, plotH * b.value / yMax);
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, baseY - barH, barW, barH);
      });
      var narrowGroup = groupW < 220;
      if (narrowGroup && m.income > 0 && m.expense > 0) {
        // Label bertumpuk di tengah kelompok: pemasukan di atas,
        // pengeluaran tepat di bawahnya. Cip putih berbingkai warna tetap
        // terbaca walau menutupi sebagian puncak batang.
        var tallH = Math.max(0, plotH * Math.max(m.income, m.expense) / yMax);
        var topBottom = baseY - tallH - 4;
        drawValueLabel(formatCompact(m.income), cx, topBottom, GREEN_DARK);
        drawValueLabel(formatCompact(m.expense), cx, topBottom + 18, RED);
      } else {
        bars.forEach(function (b) {
          var barH = Math.max(0, plotH * b.value / yMax);
          if (b.value > 0) {
            drawValueLabel(formatCompact(b.value), b.x + barW / 2, baseY - barH - 4, b.labelColor);
          }
        });
      }
      // Label bulan di bawah kelompok.
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(m.label, cx, baseY + 7);
    });
  }

  // rows: [{ label: 'Belanja', value: 2100000 }, ...] (sudah terurut menurun).
  // total: jumlah semua value. Menggambar donat + label persen + total di tengah.
  function drawDoughnut(canvas, rows, total) {
    if (!canvas) return;
    var box = setupCanvas(canvas);
    var ctx = box.ctx, w = box.w, h = box.h;

    if (!rows || rows.length === 0 || !(total > 0)) {
      drawEmpty(ctx, w, h, 'Belum ada pengeluaran pada periode ini.');
      return;
    }

    var cx = w / 2;
    var cy = h / 2 + 4;
    var radius = Math.max(30, Math.min(w, h) / 2 - 34);
    var inner = radius - 40;
    if (inner < 12) inner = Math.max(8, radius - 16);

    var start = -Math.PI / 2;
    var drawn = [];
    rows.forEach(function (row, idx) {
      var frac = row.value / total;
      var end = start + frac * Math.PI * 2;
      ctx.fillStyle = PALETTE[idx % PALETTE.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fill();
      drawn.push({ row: row, frac: frac, mid: (start + end) / 2, color: PALETTE[idx % PALETTE.length] });
      start = end;
    });

    // Lubang tengah + total di tengah donat.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 15px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatCompact(total), cx, cy - 8);
    ctx.fillStyle = MUTED;
    ctx.font = '11px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    ctx.fillText('total belanja', cx, cy + 10);

    // Label irisan yang cukup besar: "Belanja 32%" di luar donat.
    ctx.font = '12px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    drawn.forEach(function (d) {
      if (d.frac < 0.05) return; // irisan kecil hanya tampil di daftar bawah grafik
      var labelR = radius + 16;
      var lx = cx + Math.cos(d.mid) * labelR;
      var ly = cy + Math.sin(d.mid) * labelR;
      var text = d.row.label + ' ' + Math.round(d.frac * 100) + '%';
      ctx.fillStyle = INK;
      ctx.textAlign = lx >= cx ? 'left' : 'right';
      // Jaga label tetap di dalam kanvas.
      if (lx < 4) { lx = 4; ctx.textAlign = 'left'; }
      if (lx > w - 4) { lx = w - 4; ctx.textAlign = 'right'; }
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx, ly);
    });
  }

  window.RuangKasCharts = {
    drawTrend: drawTrend,
    drawDoughnut: drawDoughnut,
    formatCompact: formatCompact,
    formatIDR: formatIDR,
    PALETTE: PALETTE
  };
})();
