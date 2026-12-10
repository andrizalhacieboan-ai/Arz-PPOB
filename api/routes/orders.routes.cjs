'use strict';
const express = require('express');
const crypto = require('crypto');
const store = require('../lib/store.cjs');
const seed = require('../data/seed.cjs');
const { requireAuth } = require('../lib/middleware.cjs');
const { products } = require('./catalog.routes.cjs');

const router = express.Router();

// ============================================================
// Tagihan pascabayar: inquiry deterministik (hash dari kategori +
// nomor pelanggan + periode) sehingga jumlah tagihan stabil.
// ============================================================
function lastPeriod(d) {
  const dt = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return dt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function inquire(cat, customerNo, now) {
  const period = lastPeriod(now);
  const h = crypto.createHash('sha256').update(`${cat.code}:${String(customerNo).toLowerCase()}:${period}`).digest();
  const pick = (min, max, off) => min + ((h[off] << 8) | h[off + 1]) % (max - min + 1);
  const name = seed.CUSTOMER_NAMES[h[28] % seed.CUSTOMER_NAMES.length];

  let amount = 0;
  let productName = cat.name;
  let detail = {};

  switch (cat.code) {
    case 'pln_pasca':
      amount = pick(120000, 950000, 0);
      detail = { tarif: 'R1 / 1300 VA', pemakaian: `${pick(90, 320, 10)} kWh` };
      break;
    case 'hp_pasca': {
      const op = ['Telkomsel Halo', 'XL Xplor Postpaid', 'Indosat Postpaid'][h[12] % 3];
      amount = pick(100000, 700000, 4);
      productName = `${op} — Tagihan Bulanan`;
      break;
    }
    case 'bpjs_kesehatan': {
      const kelas = [
        { label: 'Kelas 3', fee: 42000 },
        { label: 'Kelas 2', fee: 85000 },
        { label: 'Kelas 1', fee: 150000 },
      ][h[12] % 3];
      const bulan = 1 + (h[13] % 3);
      amount = kelas.fee * bulan;
      productName = `BPJS Kesehatan — ${kelas.label}`;
      detail = { jumlahAnggota: 1 + (h[14] % 4), periodeBulan: bulan };
      break;
    }
    case 'bpjs_tk':
      amount = pick(100000, 400000, 4);
      productName = 'BPJS Ketenagakerjaan — JHT';
      break;
    case 'pdam':
      amount = pick(50000, 350000, 4);
      detail = { wilayah: ['Tirta Cikarang', 'Tirta Kendari', 'Palyja', 'Aetra'][h[12] % 4] };
      break;
    case 'internet': {
      const op = ['IndiHome', 'First Media', 'Biznet', 'MyRepublic', 'Icon+'][h[12] % 5];
      amount = pick(300000, 650000, 4);
      productName = `${op} — Paket Bulanan`;
      break;
    }
    case 'telkom':
      amount = pick(280000, 450000, 4);
      productName = 'Telepon Rumah — Tagihan Bulanan';
      break;
    case 'multifinance': {
      const op = ['FIF', 'BAF', 'Adira Finance', 'Mega Central Finansial', 'WOM Finance'][h[12] % 5];
      const angsuranKe = 1 + (h[13] % 24);
      amount = pick(500000, 3000000, 4);
      productName = `${op} — Angsuran ke-${angsuranKe}`;
      detail = { angsuranKe, dari: 24 };
      break;
    }
    case 'angsuran':
      amount = pick(800000, 4000000, 4);
      detail = { angsuranKe: 1 + (h[13] % 12), dari: 36 };
      break;
    case 'gas':
      amount = pick(30000, 150000, 4);
      break;
    case 'pbb':
      amount = pick(200000, 2000000, 4);
      detail = { tahun: now.getFullYear() - 1 };
      break;
    case 'kartu': {
      const bank = ['BCA', 'BNI', 'Mandiri', 'CIMB Niaga', 'Danamon'][h[12] % 5];
      amount = pick(500000, 5000000, 4);
      productName = `Kartu Kredit ${bank} — Tagihan`;
      break;
    }
    default:
      amount = pick(100000, 500000, 4);
  }

  const ref = `BILL-${h.toString('hex').slice(0, 10).toUpperCase()}`;
  const due = new Date(now.getFullYear(), now.getMonth(), 20);
  if (due.getTime() < now) due.setMonth(due.getMonth() + 1);
  const adminFee = cat.adminFee;

  return {
    ref,
    category: cat.code,
    categoryName: cat.name,
    customerNo: String(customerNo),
    customerName: name,
    period,
    productName,
    amount,
    adminFee,
    total: amount + adminFee,
    dueDate: due.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    detail,
  };
}

router.post('/bills/inquire', requireAuth, (req, res) => {
  const { category, customerNo } = req.body || {};
  const cat = seed.BILL_CATEGORIES.find((c) => c.code === category);
  if (!cat) return res.status(400).json({ error: { code: 'BAD_CATEGORY', message: 'Kategori tagihan tidak ditemukan.' } });
  const no = String(customerNo || '').trim();
  if (!/^[0-9]{6,16}$/.test(no)) {
    return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'Nomor pelanggan harus 6–16 digit angka.' } });
  }
  res.json({ bill: inquire(cat, no, new Date()) });
});

// ============================================================
// Transaksi
// ============================================================
router.post('/orders', requireAuth, (req, res) => {
  const { mode, categoryCode, productCode, denomCode, customerNo, billRef } = req.body || {};
  const user = req.user;
  const d = store.load();
  const no = String(customerNo || '').trim();

  if (mode !== 'prabayar' && mode !== 'pascabayar') {
    return res.status(400).json({ error: { code: 'BAD_MODE', message: 'Mode transaksi tidak valid.' } });
  }
  if (!no) {
    return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'Nomor tujuan wajib diisi.' } });
  }

  let order;
  if (mode === 'prabayar') {
    const prod = products().find((p) => p.code === productCode);
    const denom = prod && prod.denoms.find((x) => x.code === denomCode);
    if (!prod || !denom) {
      return res.status(400).json({ error: { code: 'BAD_PRODUCT', message: 'Produk atau nominal tidak ditemukan.' } });
    }
    if (['pulsa', 'data', 'telpon', 'emoney'].includes(prod.category) && !/^08[0-9]{8,11}$/.test(no.replace(/\D/g, ''))) {
      return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.' } });
    }
    if (prod.category === 'pln' && !/^[0-9]{10,12}$/.test(no)) {
      return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'ID pelanggan PLN harus 10–12 digit angka.' } });
    }
    const cat = seed.PRABAYAR_CATEGORIES.find((c) => c.code === prod.category);
    order = {
      id: store.id('ord'),
      ref: store.refNo('TRX'),
      userId: user.id,
      mode: 'prabayar',
      category: prod.category,
      categoryName: cat ? cat.name : prod.category,
      productName: `${prod.name} — ${denom.label}`,
      denomLabel: denom.label,
      customerNo: no,
      amount: denom.price,
      adminFee: 0,
      total: denom.price,
      status: 'success',
      note: denom.note,
      createdAt: Date.now(),
    };
  } else {
    const cat = seed.BILL_CATEGORIES.find((c) => c.code === categoryCode);
    if (!cat) {
      return res.status(400).json({ error: { code: 'BAD_CATEGORY', message: 'Kategori tagihan tidak ditemukan.' } });
    }
    if (!/^[0-9]{6,16}$/.test(no)) {
      return res.status(400).json({ error: { code: 'BAD_INPUT', message: 'Nomor pelanggan harus 6–16 digit angka.' } });
    }
    const bill = inquire(cat, no, new Date());
    if (billRef && billRef !== bill.ref) {
      return res.status(400).json({ error: { code: 'STALE_BILL', message: 'Data tagihan berubah. Cek tagihan ulang.' } });
    }
    order = {
      id: store.id('ord'),
      ref: store.refNo('TRX'),
      userId: user.id,
      mode: 'pascabayar',
      category: cat.code,
      categoryName: cat.name,
      productName: bill.productName,
      customerNo: no,
      customerName: bill.customerName,
      period: bill.period,
      amount: bill.amount,
      adminFee: bill.adminFee,
      total: bill.total,
      status: 'success',
      createdAt: Date.now(),
    };
  }

  if (user.balance < order.total) {
    return res.status(402).json({
      error: {
        code: 'INSUFFICIENT_BALANCE',
        message: `Saldo tidak cukup. Total transaksi Rp ${order.total.toLocaleString('id-ID')}, saldo kamu Rp ${user.balance.toLocaleString('id-ID')}.`,
        needed: order.total,
        balance: user.balance,
      },
    });
  }

  user.balance -= order.total;
  user.points += Math.floor(order.total / 10000);
  d.orders.unshift(order);
  store.pushActivity(user.id, 'order', `Transaksi ${order.productName} berhasil`, { ref: order.ref, total: order.total });
  store.save();

  res.status(201).json({ order, balance: user.balance });
});

// Riwayat transaksi (?type=prabayar|pascabayar)
router.get('/orders', requireAuth, (req, res) => {
  const type = req.query.type;
  let list = store.load().orders.filter((o) => o.userId === req.user.id);
  if (type === 'prabayar' || type === 'pascabayar') list = list.filter((o) => o.mode === type);
  list = [...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100);
  res.json({ orders: list });
});

module.exports = { router, inquire };
