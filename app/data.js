// Ruang Kas — data.js
// Seed data untuk bulan November 2026. Semua uang dalam rupiah (integer).
// Data asli, ditulis sendiri untuk bounty ini. Tanpa library, tanpa network.
(function () {
  'use strict';

  var SEED = {
    currency: 'IDR',
    currentMonth: '2026-11',
    members: [
      { id: 'ayah', name: 'Ayah', role: 'Kepala keluarga' },
      { id: 'ibu', name: 'Ibu', role: 'Ibu rumah tangga' },
      { id: 'anak', name: 'Anak', role: 'Pelajar' }
    ],
    categories: [
      'Sewa',
      'Belanja',
      'Listrik & Air',
      'Transportasi',
      'Sekolah',
      'Kesehatan',
      'Hiburan',
      'Makan di Luar',
      'Pulsa & Internet',
      'Lainnya'
    ],
    // Anggaran bulanan per kategori (amplop).
    budgets: {
      'Sewa': 2500000,
      'Belanja': 2500000,
      'Listrik & Air': 500000,
      'Transportasi': 700000,
      'Sekolah': 900000,
      'Kesehatan': 400000,
      'Hiburan': 300000,
      'Makan di Luar': 600000,
      'Pulsa & Internet': 350000,
      'Lainnya': 300000
    },
    goals: [
      { id: 'goal-dana-darurat', name: 'Dana darurat', target: 10000000, saved: 4250000 },
      { id: 'goal-liburan', name: 'Liburan keluarga', target: 5000000, saved: 1800000 },
      { id: 'goal-dp-motor', name: 'DP motor baru', target: 8000000, saved: 2000000 }
    ],
    transactions: [
      // --- Pemasukan ---
      { id: 'tx-001', type: 'income', amount: 11000000, category: 'Gaji', date: '2026-11-01', note: 'Gaji Ayah bulan November' },
      { id: 'tx-002', type: 'income', amount: 1500000, category: 'Usaha sampingan', date: '2026-11-05', note: 'Usaha sampingan Ibu, jualan kue' },
      // --- Pengeluaran ---
      { id: 'tx-003', type: 'expense', amount: 2500000, category: 'Sewa', date: '2026-11-01', note: 'Sewa kost bulan November' },
      { id: 'tx-004', type: 'expense', amount: 850000, category: 'Belanja', date: '2026-11-02', note: 'Belanja mingguan pasar dan supermarket' },
      { id: 'tx-005', type: 'expense', amount: 150000, category: 'Transportasi', date: '2026-11-03', note: 'Bensin motor minggu pertama' },
      { id: 'tx-006', type: 'expense', amount: 120000, category: 'Makan di Luar', date: '2026-11-04', note: 'Makan siang keluarga di warteg' },
      { id: 'tx-007', type: 'expense', amount: 250000, category: 'Pulsa & Internet', date: '2026-11-05', note: 'Paket internet dan pulsa keluarga' },
      { id: 'tx-008', type: 'expense', amount: 620000, category: 'Belanja', date: '2026-11-07', note: 'Belanja bulanan beras, minyak, dan telur' },
      { id: 'tx-009', type: 'expense', amount: 100000, category: 'Hiburan', date: '2026-11-08', note: 'Langganan streaming film keluarga' },
      { id: 'tx-010', type: 'expense', amount: 800000, category: 'Sekolah', date: '2026-11-10', note: 'SPP anak bulan November' },
      { id: 'tx-011', type: 'expense', amount: 450000, category: 'Listrik & Air', date: '2026-11-11', note: 'Tagihan listrik dan air' },
      { id: 'tx-012', type: 'expense', amount: 180000, category: 'Transportasi', date: '2026-11-12', note: 'Ojek online dan parkir' },
      { id: 'tx-013', type: 'expense', amount: 430000, category: 'Belanja', date: '2026-11-14', note: 'Belanja mingguan sayur dan buah' },
      { id: 'tx-014', type: 'expense', amount: 175000, category: 'Makan di Luar', date: '2026-11-15', note: 'Makan malam akhir pekan bersama keluarga' },
      { id: 'tx-015', type: 'expense', amount: 300000, category: 'Kesehatan', date: '2026-11-17', note: 'Periksa ke dokter dan beli obat' },
      { id: 'tx-016', type: 'expense', amount: 120000, category: 'Transportasi', date: '2026-11-19', note: 'Bensin motor minggu ketiga' },
      { id: 'tx-017', type: 'expense', amount: 200000, category: 'Belanja', date: '2026-11-21', note: 'Belanja mingguan kebutuhan dapur' },
      { id: 'tx-018', type: 'expense', amount: 150000, category: 'Hiburan', date: '2026-11-23', note: 'Nonton bioskop bersama keluarga' },
      { id: 'tx-019', type: 'expense', amount: 150000, category: 'Transportasi', date: '2026-11-25', note: 'Bensin dan servis ringan motor' },
      { id: 'tx-020', type: 'expense', amount: 90000, category: 'Lainnya', date: '2026-11-27', note: 'Sabun, sampo, dan kebutuhan rumah' }
    ],
    archivedMonths: []
  };

  window.RUANG_KAS_SEED = SEED;
})();
