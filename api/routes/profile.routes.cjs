'use strict';
const express = require('express');
const store = require('../lib/store.cjs');
const A = require('../lib/auth.cjs');
const { requireAuth } = require('../lib/middleware.cjs');

const router = express.Router();

function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone || '', address: u.address || '',
    birthdate: u.birthdate || '', gender: u.gender || '', balance: u.balance, points: u.points,
    verified: !!u.verified, twofa: !!u.twofa, createdAt: u.createdAt, isDemo: !!u.isDemo,
  };
}

// --- Perbarui informasi pribadi ---
router.patch('/profile', requireAuth, (req, res) => {
  const { name, phone, address, birthdate, gender } = req.body || {};
  const fields = {};
  if (name !== undefined && String(name).trim().length < 3) fields.name = 'Nama lengkap minimal 3 karakter.';
  if (phone) {
    const digits = String(phone).replace(/[\s-]/g, '');
    if (!/^(\+62|62|0)8[0-9]{7,12}$/.test(digits)) fields.phone = 'Nomor HP tidak valid. Contoh: 0812 3456 7890.';
  }
  if (birthdate && !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) fields.birthdate = 'Tanggal lahir harus format YYYY-MM-DD.';
  if (gender && !['L', 'P'].includes(gender)) fields.gender = 'Jenis kelamin tidak valid.';
  if (Object.keys(fields).length) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Periksa kembali isian kamu.', fields } });
  }
  const u = req.user;
  if (name !== undefined) u.name = String(name).trim();
  if (phone !== undefined) u.phone = String(phone).replace(/[\s-]/g, '');
  if (address !== undefined) u.address = String(address).trim();
  if (birthdate !== undefined) u.birthdate = birthdate;
  if (gender !== undefined) u.gender = gender;
  store.pushActivity(u.id, 'account', 'Informasi pribadi diperbarui');
  store.save();
  res.json({ user: publicUser(u) });
});

// --- Keamanan: ganti kata sandi ---
router.post('/security/change-password', requireAuth, (req, res) => {
  const { current, next, confirm } = req.body || {};
  const u = req.user;
  if (!A.verifyPassword(current, u.passwordSalt, u.passwordHash)) {
    return res.status(400).json({ error: { code: 'BAD_CURRENT', message: 'Kata sandi saat ini salah.', fields: { current: 'Kata sandi saat ini salah.' } } });
  }
  if (!A.validPassword(next)) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Kata sandi baru minimal 8 karakter dengan huruf, angka, dan simbol unik.', fields: { next: 'Kata sandi baru minimal 8 karakter dengan huruf, angka, dan simbol unik.' } } });
  }
  if (next !== confirm) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Ulangi kata sandi tidak sama.', fields: { confirm: 'Ulangi kata sandi tidak sama.' } } });
  }
  if (next === current) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Kata sandi baru harus berbeda dari yang lama.', fields: { next: 'Kata sandi baru harus berbeda dari yang lama.' } } });
  }
  const pw = A.hashPassword(next);
  u.passwordHash = pw.hash;
  u.passwordSalt = pw.salt;
  u.passwordChangedAt = Date.now();
  store.pushActivity(u.id, 'account', 'Kata sandi berhasil diperbarui');
  store.save();
  res.json({ ok: true });
});

// --- Keamanan: verifikasi dua langkah (demo) ---
router.post('/security/2fa', requireAuth, (req, res) => {
  const { enabled } = req.body || {};
  req.user.twofa = !!enabled;
  store.pushActivity(req.user.id, 'account', `Verifikasi dua langkah ${enabled ? 'diaktifkan' : 'dimatikan'}`);
  store.save();
  res.json({ ok: true, twofa: req.user.twofa });
});

// --- Log aktivitas ---
router.get('/activity', requireAuth, (req, res) => {
  const list = store.load().activities.filter((a) => a.userId === req.user.id).slice(0, 50);
  res.json({ activities: list });
});

// --- Perangkat ---
router.get('/devices', requireAuth, (req, res) => {
  const cur = A.uaHash(req.headers['user-agent']);
  const list = store.load().devices
    .filter((x) => x.userId === req.user.id)
    .sort((a, b) => b.lastSeen - a.lastSeen)
    .map((x) => ({ ...x, current: x.uaHash === cur }));
  res.json({ devices: list });
});

router.post('/devices/:id/revoke', requireAuth, (req, res) => {
  const d = store.load();
  const i = d.devices.findIndex((x) => x.id === req.params.id && x.userId === req.user.id);
  if (i < 0) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Perangkat tidak ditemukan.' } });
  const [gone] = d.devices.splice(i, 1);
  store.pushActivity(req.user.id, 'account', `Perangkat ${gone.name} dikeluarkan dari akun`);
  store.save();
  res.json({ ok: true });
});

// --- Hapus akun permanen ---
router.delete('/account', requireAuth, (req, res) => {
  const { password, confirmText } = req.body || {};
  const u = req.user;
  if (String(confirmText || '').trim() !== 'HAPUS') {
    return res.status(400).json({ error: { code: 'BAD_CONFIRM', message: 'Ketik HAPUS untuk mengonfirmasi penghapusan akun.' } });
  }
  if (!A.verifyPassword(password, u.passwordSalt, u.passwordHash)) {
    return res.status(400).json({ error: { code: 'BAD_CURRENT', message: 'Kata sandi salah.' } });
  }
  const d = store.load();
  d.users = d.users.filter((x) => x.id !== u.id);
  d.orders = d.orders.filter((x) => x.userId !== u.id);
  d.deposits = d.deposits.filter((x) => x.userId !== u.id);
  d.activities = d.activities.filter((x) => x.userId !== u.id);
  d.devices = d.devices.filter((x) => x.userId !== u.id);
  store.save();
  res.clearCookie('kp_session', { path: '/' });
  res.json({ ok: true });
});

module.exports = { router };
