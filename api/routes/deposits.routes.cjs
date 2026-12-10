'use strict';
const express = require('express');
const crypto = require('crypto');
const store = require('../lib/store.cjs');
const seed = require('../data/seed.cjs');
const { requireAuth } = require('../lib/middleware.cjs');

const router = express.Router();

const VA_PREFIX = { bca: '8808', bni: '9888', bri: '8877', mandiri: '8950' };

// Tandai deposit lewat waktu kedaluwarsa (dipanggil saat daftar dibaca).
function refreshExpiry(d) {
  const now = Date.now();
  d.deposits.forEach((x) => {
    if (x.status === 'pending' && x.expiryAt && now > x.expiryAt) x.status = 'expired';
  });
}

router.get('/deposits', requireAuth, (req, res) => {
  const d = store.load();
  refreshExpiry(d);
  const list = d.deposits
    .filter((x) => x.userId === req.user.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
  res.json({ deposits: list });
});

router.post('/deposits', requireAuth, (req, res) => {
  const { amount, method } = req.body || {};
  const amt = Number(amount);
  const m = seed.DEPOSIT_METHODS.find((x) => x.code === method);
  if (!Number.isInteger(amt) || amt < seed.DEPOSIT_MIN || amt > seed.DEPOSIT_MAX) {
    return res.status(400).json({
      error: {
        code: 'BAD_AMOUNT',
        message: `Nominal deposit harus antara Rp ${seed.DEPOSIT_MIN.toLocaleString('id-ID')} dan Rp ${seed.DEPOSIT_MAX.toLocaleString('id-ID')}.`,
      },
    });
  }
  if (!m) {
    return res.status(400).json({ error: { code: 'BAD_METHOD', message: 'Metode pembayaran tidak ditemukan.' } });
  }

  // Kode unik 3 digit agar total transfer bersifat unik dan mudah diverifikasi otomatis.
  const uniqueCode = crypto.randomInt(11, 999);
  const digits = Array.from({ length: 10 }, () => crypto.randomInt(0, 10)).join('');
  const vaNumber = m.kind === 'va' ? `${VA_PREFIX[m.code] || '8808'}${digits}` : `${m.code.toUpperCase()}-KP-${crypto.randomInt(1000000, 9999999)}`;

  const dep = {
    id: store.id('dep'),
    ref: store.refNo('DEP'),
    userId: req.user.id,
    amount: amt,
    uniqueCode,
    total: amt + uniqueCode,
    method: m.code,
    methodName: m.name,
    methodKind: m.kind,
    vaNumber,
    status: 'pending',
    createdAt: Date.now(),
    expiryAt: Date.now() + 60 * 60 * 1000,
  };
  store.load().deposits.unshift(dep);
  store.pushActivity(req.user.id, 'deposit', `Permintaan deposit Rp ${amt.toLocaleString('id-ID')} dibuat via ${m.name}`, { ref: dep.ref });
  store.save();

  res.status(201).json({ deposit: dep });
});

// Demo mode: simulasi pembayaran deposit → status sukses + saldo bertambah.
router.post('/deposits/:id/pay', requireAuth, (req, res) => {
  const d = store.load();
  refreshExpiry(d);
  const dep = d.deposits.find((x) => x.id === req.params.id && x.userId === req.user.id);
  if (!dep) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Deposit tidak ditemukan.' } });
  if (dep.status !== 'pending') {
    return res.status(400).json({ error: { code: 'BAD_STATE', message: 'Deposit ini sudah diproses.' } });
  }
  dep.status = 'success';
  dep.completedAt = Date.now();
  req.user.balance += dep.amount;
  req.user.points += Math.floor(dep.amount / 10000);
  store.pushActivity(req.user.id, 'deposit', `Deposit Rp ${dep.amount.toLocaleString('id-ID')} via ${dep.methodName} berhasil`, { ref: dep.ref });
  store.save();
  res.json({ deposit: dep, balance: req.user.balance });
});

module.exports = { router };
