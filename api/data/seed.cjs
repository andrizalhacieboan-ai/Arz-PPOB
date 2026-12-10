'use strict';

// ============================================================
// Data awal KilatPay: katalog produk, metode deposit, pengumuman,
// dan konten riwayat untuk akun demo.
// ============================================================

// --- Kategori prabayar ---
const PRABAYAR_CATEGORIES = [
  { code: 'pulsa',   name: 'Pulsa',          icon: 'signal',  tint: 'blue',   hint: 'Contoh: 0812 3456 7890' },
  { code: 'data',    name: 'Paket Data',     icon: 'globe',   tint: 'blue',   hint: 'Contoh: 0812 3456 7890' },
  { code: 'pln',     name: 'Token Listrik',  icon: 'plug',    tint: 'orange', hint: 'ID pelanggan / nomor meter (11–12 digit)' },
  { code: 'emoney',  name: 'E-Money',        icon: 'wallet',  tint: 'blue',   hint: 'Nomor HP terdaftar e-wallet' },
  { code: 'game',    name: 'Voucher Game',   icon: 'gamepad', tint: 'ink',    hint: 'User ID akun game' },
  { code: 'telpon',  name: 'SMS & Telepon',  icon: 'phone',   tint: 'blue',   hint: 'Contoh: 0812 3456 7890' },
  { code: 'tv',      name: 'TV & Streaming', icon: 'tv',      tint: 'orange', hint: 'Nomor pelanggan / ID akun' },
  { code: 'voucher', name: 'Voucher',        icon: 'ticket',  tint: 'blue',   hint: 'Kode voucher dikirim setelah pembayaran' },
];

// --- Kategori pascabayar (tagihan) ---
const BILL_CATEGORIES = [
  { code: 'pln_pasca',      name: 'PLN Pascabayar',       icon: 'plug',     tint: 'orange', adminFee: 2500, hint: 'ID pelanggan / nomor meter' },
  { code: 'hp_pasca',       name: 'HP Pascabayar',        icon: 'phone',    tint: 'blue',   adminFee: 2500, hint: 'Nomor HP yang ditagih' },
  { code: 'bpjs_kesehatan', name: 'BPJS Kesehatan',       icon: 'shield',   tint: 'blue',   adminFee: 2500, hint: 'Nomor kartu BPJS (13 digit)' },
  { code: 'bpjs_tk',        name: 'BPJS Ketenagakerjaan', icon: 'shield',   tint: 'blue',   adminFee: 2500, hint: 'Nomor peserta JHT/JPN' },
  { code: 'pdam',           name: 'PDAM',                 icon: 'drop',     tint: 'blue',   adminFee: 2500, hint: 'Nomor pelanggan air' },
  { code: 'internet',       name: 'Internet & TV Kabel',  icon: 'wifi',     tint: 'orange', adminFee: 2500, hint: 'Nomor pelanggan' },
  { code: 'telkom',         name: 'Telepon Rumah',        icon: 'phone',    tint: 'blue',   adminFee: 2500, hint: 'Nomor telepon rumah' },
  { code: 'multifinance',   name: 'Multifinance',         icon: 'bank',     tint: 'ink',    adminFee: 2500, hint: 'Nomor kontrak pembiayaan' },
  { code: 'angsuran',       name: 'Angsuran Kredit',      icon: 'calendar', tint: 'orange', adminFee: 2500, hint: 'Nomor kontrak kredit' },
  { code: 'gas',            name: 'Gas Negara',           icon: 'flame',    tint: 'orange', adminFee: 2500, hint: 'Nomor pelanggan gas' },
  { code: 'pbb',            name: 'PBB P2',               icon: 'building', tint: 'ink',    adminFee: 5000, hint: 'Nomor objek pajak (NOP)' },
  { code: 'kartu',          name: 'Kartu Kredit',         icon: 'card',     tint: 'ink',    adminFee: 5000, hint: 'Nomor kartu kredit' },
];

// --- Katalog produk prabayar ---
function pulsaDenoms(baseFee) {
  const nominals = [5000, 10000, 15000, 20000, 25000, 50000, 100000];
  return nominals.map((n) => {
    const extra = n <= 5000 ? 700 : n <= 25000 ? 400 : 250;
    return { code: `pulsa-${n}`, label: `${n.toLocaleString('id-ID')}`, price: n + baseFee + extra, note: `Pulsa Rp ${n.toLocaleString('id-ID')}` };
  });
}

function dataDenoms() {
  return [
    { code: 'data-1gb',   label: '1 GB · 30 Hari',   price: 12500, note: 'Berlaku 30 hari, kuota utama 24 jam' },
    { code: 'data-2gb',   label: '2 GB · 30 Hari',   price: 21500, note: 'Berlaku 30 hari, kuota utama 24 jam' },
    { code: 'data-5gb',   label: '5 GB · 30 Hari',   price: 35500, note: 'Berlaku 30 hari, kuota utama 24 jam' },
    { code: 'data-10gb',  label: '10 GB · 30 Hari',  price: 52500, note: 'Berlaku 30 hari, kuota utama 24 jam' },
    { code: 'data-15gb',  label: '15 GB · 30 Hari',  price: 66500, note: 'Berlaku 30 hari, kuota utama 24 jam' },
    { code: 'data-unli',  label: 'Unlimited · 30 Hari', price: 87500, note: 'Kuota unlimited sesuai FUP operator' },
  ];
}

const MOBILE_OPERATORS = [
  { key: 'telkomsel',  name: 'Telkomsel',              fee: 400 },
  { key: 'indosat',    name: 'Indosat Ooredoo Hutchison', fee: 400 },
  { key: 'xl',         name: 'XL Axiata',              fee: 350 },
  { key: 'tri',        name: 'Tri (3)',                fee: 300 },
  { key: 'smartfren',  name: 'Smartfren',              fee: 300 },
];

function plnDenoms() {
  return [20000, 50000, 100000, 200000, 500000, 1000000].map((n) => ({
    code: `pln-${n}`,
    label: `Token Rp ${n.toLocaleString('id-ID')}`,
    price: n + 2500,
    note: 'Biaya administrasi PLN Rp 2.500 termasuk',
  }));
}

function emoneyDenoms() {
  return [10000, 20000, 50000, 100000, 200000, 500000, 1000000].map((n) => ({
    code: `emoney-${n}`,
    label: `${n.toLocaleString('id-ID')}`,
    price: n + 1000,
    note: 'Saldo masuk beberapa menit setelah pembayaran',
  }));
}

const GAME_PRODUCTS = [
  { key: 'ml',   name: 'Mobile Legends',  denoms: [[86, 22500, '86 Diamond'], [172, 43500, '172 Diamond'], [257, 64500, '257 Diamond'], [344, 85500, '344 Diamond'], [514, 127500, '514 Diamond'], [1050, 257500, '1050 Diamond']] },
  { key: 'ff',   name: 'Free Fire',       denoms: [[70, 10500, '70 Diamond'], [140, 20000, '140 Diamond'], [355, 48500, '355 Diamond'], [720, 95500, '720 Diamond'], [1450, 190500, '1450 Diamond']] },
  { key: 'pubg', name: 'PUBG Mobile',     denoms: [[60, 15500, '60 UC'], [325, 74500, '325 UC'], [660, 148500, '660 UC'], [1800, 390500, '1800 UC']] },
  { key: 'gi',   name: 'Genshin Impact',  denoms: [[60, 15500, '60 Genesis Crystal'], [330, 76500, '330 Genesis Crystal'], [1090, 248500, '1090 Genesis Crystal']] },
  { key: 'hsr',  name: 'Honkai: Star Rail', denoms: [[60, 15500, '60 Oneiric Shard'], [330, 76500, '330 Oneiric Shard'], [1090, 248500, '1090 Oneiric Shard']] },
  { key: 'rbx',  name: 'Roblox',          denoms: [[80, 13500, '80 Robux'], [400, 63500, '400 Robux'], [800, 126500, '800 Robux']] },
];

function telponDenoms() {
  return [
    { code: 'sms-50',    label: 'SMS 50 SMS',            price: 5500,  note: 'Masa aktif 30 hari' },
    { code: 'sms-100',   label: 'SMS 100 SMS',           price: 10500, note: 'Masa aktif 30 hari' },
    { code: 'telpon-10', label: 'Nelpon 10 Menit',       price: 9500,  note: 'Menelpon semua operator' },
    { code: 'telpon-30', label: 'Nelpon 30 Menit',       price: 24500, note: 'Menelpon semua operator' },
  ];
}

const TV_PRODUCTS = [
  { key: 'vidio', name: 'Vidio VIP',   denoms: [[1, 54500, 'VIP 1 Bulan'], [3, 145000, 'VIP 3 Bulan']] },
  { key: 'wetv',  name: 'WeTV VIP',    denoms: [[1, 49500, 'VIP 1 Bulan'], [3, 132000, 'VIP 3 Bulan']] },
  { key: 'viu',   name: 'Viu Premium', denoms: [[1, 30500, 'Premium 1 Bulan'], [3, 82000, 'Premium 3 Bulan']] },
  { key: 'vision',name: 'Vision',      denoms: [[1, 82500, 'Paket Basic 1 Bulan'], [2, 155000, 'Paket Basic 2 Bulan']] },
  { key: 'kvision',name: 'K-Vision',   denoms: [[1, 77500, 'Paket Basic 1 Bulan'], [2, 148000, 'Paket Basic 2 Bulan']] },
];

const VOUCHER_PRODUCTS = [
  { key: 'gplay', name: 'Google Play',   denoms: [[12000, 13000, 'Voucher Rp 12.000'], [25000, 26000, 'Voucher Rp 25.000'], [50000, 51500, 'Voucher Rp 50.000'], [100000, 102000, 'Voucher Rp 100.000']] },
  { key: 'razer', name: 'Razer Gold',    denoms: [[10000, 11000, 'Gold Rp 10.000'], [25000, 26000, 'Gold Rp 25.000'], [50000, 51500, 'Gold Rp 50.000']] },
  { key: 'garena',name: 'Garena Shell',  denoms: [[10000, 11000, 'Shell 33'], [33000, 34500, 'Shell 110'], [55000, 57000, 'Shell 181']] },
];

function buildProducts() {
  const products = [];
  MOBILE_OPERATORS.forEach((op) => {
    products.push({
      code: `pulsa-${op.key}`, category: 'pulsa', type: 'prabayar', name: op.name,
      sub: 'Pulsa reguler semua nominal',
      denoms: pulsaDenoms(op.fee),
    });
    products.push({
      code: `data-${op.key}`, category: 'data', type: 'prabayar', name: op.name,
      sub: 'Paket kuota internet 24 jam',
      denoms: dataDenoms(),
    });
    products.push({
      code: `telpon-${op.key}`, category: 'telpon', type: 'prabayar', name: op.name,
      sub: 'SMS & paket nelpon',
      denoms: telponDenoms(),
    });
  });
  products.push({ code: 'pln-token', category: 'pln', type: 'prabayar', name: 'Token Listrik PLN', sub: 'Prabayar semua wilayah', denoms: plnDenoms() });
  ['gopay', 'ovo', 'dana', 'shopeepay', 'linkaja'].forEach((w) => {
    const nice = { gopay: 'GoPay', ovo: 'OVO', dana: 'DANA', shopeepay: 'ShopeePay', linkaja: 'LinkAja' }[w];
    products.push({ code: `emoney-${w}`, category: 'emoney', type: 'prabayar', name: `Top Up ${nice}`, sub: 'Saldo masuk otomatis', denoms: emoneyDenoms() });
  });
  GAME_PRODUCTS.forEach((g) => {
    products.push({
      code: `game-${g.key}`, category: 'game', type: 'prabayar', name: g.name,
      sub: 'Langsung masuk ke akun game',
      denoms: g.denoms.map((d) => ({ code: `game-${g.key}-${d[0]}`, label: `${d[2]}`, price: d[1], note: 'Masukkan User ID saat transaksi' })),
    });
  });
  TV_PRODUCTS.forEach((t) => {
    products.push({
      code: `tv-${t.key}`, category: 'tv', type: 'prabayar', name: t.name,
      sub: 'Voucher streaming & TV',
      denoms: t.denoms.map((d) => ({ code: `tv-${t.key}-${d[0]}`, label: d[2], price: d[1], note: 'Voucher dikirim ke riwayat transaksi' })),
    });
  });
  VOUCHER_PRODUCTS.forEach((v) => {
    products.push({
      code: `voucher-${v.key}`, category: 'voucher', type: 'prabayar', name: v.name,
      sub: 'Voucher belanja & top up',
      denoms: v.denoms.map((d) => ({ code: `voucher-${v.key}-${d[0]}`, label: d[2], price: d[1], note: 'Kode voucher muncul di detail transaksi' })),
    });
  });
  return products;
}

// --- Metode deposit ---
const DEPOSIT_METHODS = [
  { code: 'bca',       name: 'BCA Virtual Account',       kind: 'va',      icon: 'bank',   hint: 'Transfer otomatis terverifikasi' },
  { code: 'bni',       name: 'BNI Virtual Account',       kind: 'va',      icon: 'bank',   hint: 'Transfer otomatis terverifikasi' },
  { code: 'bri',       name: 'BRI Virtual Account',       kind: 'va',      icon: 'bank',   hint: 'Transfer otomatis terverifikasi' },
  { code: 'mandiri',   name: 'Mandiri Virtual Account',   kind: 'va',      icon: 'bank',   hint: 'Transfer otomatis terverifikasi' },
  { code: 'qris',      name: 'QRIS',                      kind: 'qris',    icon: 'qr',     hint: 'Semua e-wallet & mobile banking' },
  { code: 'dana',      name: 'DANA',                      kind: 'ewallet', icon: 'wallet', hint: 'Bayar dari aplikasi DANA' },
  { code: 'ovo',       name: 'OVO',                       kind: 'ewallet', icon: 'wallet', hint: 'Bayar dari aplikasi OVO' },
  { code: 'shopeepay', name: 'ShopeePay',                 kind: 'ewallet', icon: 'wallet', hint: 'Bayar dari aplikasi ShopeePay' },
];

const DEPOSIT_PRESETS = [10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000];
const DEPOSIT_MIN = 10000;
const DEPOSIT_MAX = 10000000;

// --- Pengumuman / info beranda ---
const ANNOUNCEMENTS = [
  { id: 'ann-1', tag: 'PROMO', title: 'Cashback 5% tiap Jumat Kilat', body: 'Transaksi pulsa, paket data, dan token listrik setiap hari Jumat otomatis mendapat cashback 5% langsung ke saldo KilatPay. Maksimal Rp 10.000 per transaksi.', date: '2026-12-04' },
  { id: 'ann-2', tag: 'INFO', title: 'Pemeliharaan sistem 14 Desember', body: 'Layanan tagihan pascabayar (PDAM, BPJS, multifinance) akan terganggu sementara pada 14 Desember 2026 pukul 01.00–03.00 WIB. Layanan lain tetap berjalan normal.', date: '2026-12-08' },
  { id: 'ann-3', tag: 'BARU', title: 'Detail transaksi kini lebih lengkap', body: 'Halaman Riwayat sekarang menampilkan nomor tujuan, biaya admin, dan nomor referensi pada setiap transaksi — tinggal ketuk kartu untuk melihat detailnya.', date: '2026-12-09' },
];

// --- Nama pemilik tagihan untuk simulasi inquiry pascabayar ---
const CUSTOMER_NAMES = [
  'Budi Santoso', 'Siti Rahmawati', 'Agus Wibowo', 'Dewi Lestari', 'Rizky Pratama',
  'Andi Nugroho', 'Putri Maharani', 'Joko Susilo', 'Rina Marlina', 'Hendra Gunawan',
  'Maya Anggraini', 'Fajar Ramadhan', 'Lina Kartika', 'Bayu Setiawan', 'Nur Aisyah', 'Dimas Saputra',
];

// --- Konten demo: riwayat, deposit, aktivitas, perangkat untuk akun demo ---
function buildDemo(now, userId) {
  const day = (n, h, m) => new Date(now - n * 864e5 - (23 - h) * 36e5 - m * 6e4).getTime();
  const ymd = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  };
  const ref = (prefix, ts, n) => `${prefix}-${ymd(ts)}-${n}`;

  const orders = [
    { id: 'ord_demo1', ref: ref('TRX', day(1, 9, 14), 2041), userId, mode: 'prabayar', category: 'pulsa', categoryName: 'Pulsa', productName: 'Pulsa Telkomsel 25.000', denomLabel: '25.000', customerNo: '082123456789', amount: 25500, adminFee: 200, total: 25700, status: 'success', createdAt: day(1, 9, 14) },
    { id: 'ord_demo2', ref: ref('TRX', day(1, 20, 32), 3817), userId, mode: 'prabayar', category: 'pln', categoryName: 'Token Listrik', productName: 'Token Listrik PLN — Rp 100.000', denomLabel: 'Token Rp 100.000', customerNo: '320112345678', amount: 100000, adminFee: 2500, total: 102500, status: 'success', createdAt: day(1, 20, 32) },
    { id: 'ord_demo3', ref: ref('TRX', day(2, 12, 5), 1563), userId, mode: 'prabayar', category: 'data', categoryName: 'Paket Data', productName: 'Paket Data XL Axiata 10 GB · 30 Hari', denomLabel: '10 GB · 30 Hari', customerNo: '087811223344', amount: 52500, adminFee: 0, total: 52500, status: 'success', createdAt: day(2, 12, 5) },
    { id: 'ord_demo4', ref: ref('TRX', day(3, 18, 47), 9207), userId, mode: 'prabayar', category: 'game', categoryName: 'Voucher Game', productName: 'Mobile Legends — 86 Diamond', denomLabel: '86 Diamond', customerNo: '12834901 (ZID 2317)', amount: 22500, adminFee: 0, total: 22500, status: 'success', createdAt: day(3, 18, 47) },
    { id: 'ord_demo5', ref: ref('TRX', day(4, 8, 20), 7742), userId, mode: 'prabayar', category: 'emoney', categoryName: 'E-Money', productName: 'Top Up DANA — Rp 50.000', denomLabel: '50.000', customerNo: '085799887766', amount: 50000, adminFee: 1000, total: 51000, status: 'success', createdAt: day(4, 8, 20) },
    { id: 'ord_demo6', ref: ref('TRX', day(5, 19, 3), 5119), userId, mode: 'pascabayar', category: 'pln_pasca', categoryName: 'PLN Pascabayar', productName: 'PLN Pascabayar', customerNo: '543210987654', customerName: 'Siti Rahmawati', period: 'November 2026', amount: 287500, adminFee: 2500, total: 290000, status: 'success', createdAt: day(5, 19, 3) },
    { id: 'ord_demo7', ref: ref('TRX', day(6, 10, 11), 6683), userId, mode: 'pascabayar', category: 'bpjs_kesehatan', categoryName: 'BPJS Kesehatan', productName: 'BPJS Kesehatan — Kelas 3 (2 bulan)', customerNo: '0001234567891', customerName: 'Rizky Pratama', period: 'Oktober–November 2026', amount: 84000, adminFee: 2500, total: 86500, status: 'success', createdAt: day(6, 10, 11) },
    { id: 'ord_demo8', ref: ref('TRX', day(7, 16, 40), 3054), userId, mode: 'pascabayar', category: 'internet', categoryName: 'Internet & TV Kabel', productName: 'IndiHome — Paket Family', customerNo: '141220345678', customerName: 'Andi Nugroho', period: 'November 2026', amount: 350000, adminFee: 2500, total: 352500, status: 'failed', note: 'Transaksi gagal: saldo tidak cukup saat itu', createdAt: day(7, 16, 40) },
    { id: 'ord_demo9', ref: ref('TRX', day(8, 13, 26), 8491), userId, mode: 'prabayar', category: 'pulsa', categoryName: 'Pulsa', productName: 'Pulsa Tri (3) 10.000', denomLabel: '10.000', customerNo: '089655443322', amount: 10000, adminFee: 300, total: 10300, status: 'failed', note: 'Transaksi gagal: nomor tujuan sedang gangguan', createdAt: day(8, 13, 26) },
  ];

  const deposits = [
    { id: 'dep_demo1', ref: ref('DEP', day(2, 11, 2), 6621), userId, amount: 200000, uniqueCode: 373, total: 200373, method: 'bca', methodName: 'BCA Virtual Account', vaNumber: '8808100042187563', status: 'success', createdAt: day(2, 11, 2), completedAt: day(2, 11, 19), expiryAt: day(2, 11, 2) + 36e5 },
    { id: 'dep_demo2', ref: ref('DEP', day(6, 14, 45), 1947), userId, amount: 500000, uniqueCode: 512, total: 500512, method: 'qris', methodName: 'QRIS', vaNumber: 'QRIS-KP-6621947', status: 'success', createdAt: day(6, 14, 45), completedAt: day(6, 14, 58), expiryAt: day(6, 14, 45) + 36e5 },
    { id: 'dep_demo3', ref: ref('DEP', day(0, 0, 0) ? now - 42 * 6e4 : now, 7705), userId, amount: 50000, uniqueCode: 184, total: 50184, method: 'dana', methodName: 'DANA', vaNumber: 'DANA-KP-7705184', status: 'pending', createdAt: now - 42 * 6e4, expiryAt: now + 18 * 6e4 },
  ];

  const activities = [
    { id: 'act_demo1', userId, type: 'deposit', message: 'Deposit Rp 200.000 via BCA Virtual Account berhasil', createdAt: day(2, 11, 19) },
    { id: 'act_demo2', userId, type: 'order', message: 'Transaksi Token Listrik PLN Rp 100.000 berhasil', createdAt: day(1, 20, 32) },
    { id: 'act_demo3', userId, type: 'order', message: 'Transaksi Pulsa Telkomsel 25.000 berhasil', createdAt: day(1, 9, 14) },
    { id: 'act_demo4', userId, type: 'login', message: 'Masuk dari Chrome · Android', createdAt: day(1, 9, 2) },
    { id: 'act_demo5', userId, type: 'order', message: 'Transaksi Mobile Legends — 86 Diamond berhasil', createdAt: day(3, 18, 47) },
    { id: 'act_demo6', userId, type: 'deposit', message: 'Deposit Rp 500.000 via QRIS berhasil', createdAt: day(6, 14, 58) },
    { id: 'act_demo7', userId, type: 'order', message: 'Transaksi PLN Pascabayar (November 2026) berhasil', createdAt: day(5, 19, 3) },
    { id: 'act_demo8', userId, type: 'account', message: 'Kata sandi berhasil diperbarui', createdAt: day(9, 8, 30) },
    { id: 'act_demo9', userId, type: 'account', message: 'Akun KilatPay berhasil dibuat. Selamat datang!', createdAt: now - 30 * 864e5 },
  ];

  const devices = [
    { id: 'dev_demo1', userId, uaHash: 'demoandroid00', name: 'Chrome · Android', browser: 'Chrome', os: 'Android', kind: 'mobile', ip: '114.10.42.19', firstSeen: now - 21 * 864e5, lastSeen: day(1, 9, 2) },
    { id: 'dev_demo2', userId, uaHash: 'demowindows01', name: 'Edge · Windows', browser: 'Edge', os: 'Windows', kind: 'desktop', ip: '182.253.11.7', firstSeen: now - 14 * 864e5, lastSeen: day(6, 14, 40) },
  ];

  return { orders, deposits, activities, devices };
}

module.exports = {
  PRABAYAR_CATEGORIES,
  BILL_CATEGORIES,
  buildProducts,
  DEPOSIT_METHODS,
  DEPOSIT_PRESETS,
  DEPOSIT_MIN,
  DEPOSIT_MAX,
  ANNOUNCEMENTS,
  CUSTOMER_NAMES,
  buildDemo,
};
