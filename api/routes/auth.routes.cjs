'use strict';
const express = require('express');
const store = require('../lib/store.cjs');
const A = require('../lib/auth.cjs');
const { requireAuth } = require('../lib/middleware.cjs');

const router = express.Router();
const COOKIE = 'kp_session';

function cookieOptions(req, maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
    secure: process.env.NODE_ENV === 'production' && req.secure,
  };
}

function issue(req, res, user) {
  // TTL dalam jam. Nilai env yang tidak valid/absent selalu jatuh ke 168
  // (mencegah exp = NaN yang membuat sesi mati seketika).
  const ttlH = Number(process.env.SESSION_TTL_HOURS) > 0 ? Number(process.env.SESSION_TTL_HOURS) : 168;
  const token = A.signSession({ uid: user.id, iat: Date.now(), exp: Date.now() + ttlH * 36e5 }, process.env.SESSION_SECRET || 'kilatpay-dev-secret');
  res.cookie(COOKIE, token, cookieOptions(req, ttlH * 36e5));
}

function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone || '', address: u.address || '',
    birthdate: u.birthdate || '', gender: u.gender || '', balance: u.balance, points: u.points,
    verified: !!u.verified, twofa: !!u.twofa, createdAt: u.createdAt, isDemo: !!u.isDemo,
  };
}

// --- Daftar ---
router.post('/auth/register', (req, res) => {
  const { name, email, password, confirm, agree } = req.body || {};
  const fields = {};
  if (!name || String(name).trim().length < 3) fields.name = 'Nama lengkap minimal 3 karakter.';
  if (!A.validEmail(email)) fields.email = 'Format email tidak valid.';
  if (!A.validPassword(password)) fields.password = 'Kata sandi minimal 8 karakter dan wajib memuat huruf, angka, serta minimal satu simbol unik.';
  if (password !== confirm) fields.confirm = 'Ulangi kata sandi tidak sama dengan kata sandi baru.';
  if (agree !== true) fields.agree = 'Kamu harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.';
  if (!fields.email && A.validEmail(email) && store.findUserByEmail(email)) fields.email = 'Email sudah terdaftar. Coba masuk atau gunakan email lain.';
  if (Object.keys(fields).length) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Periksa kembali isian kamu.', fields } });
  }

  const pw = A.hashPassword(password);
  const user = {
    id: store.id('usr'),
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    phone: '', address: '', birthdate: '', gender: '',
    balance: 0, points: 0, verified: false, twofa: false,
    passwordHash: pw.hash, passwordSalt: pw.salt,
    createdAt: Date.now(),
  };
  store.load().users.push(user);
  store.upsertDevice(user.id, req.headers['user-agent'], req.ip);
  store.pushActivity(user.id, 'account', 'Akun KilatPay berhasil dibuat. Selamat datang!');
  issue(req, res, user);
  res.status(201).json({ user: publicUser(user) });
});

// --- Masuk ---
router.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const fields = {};
  if (!A.validEmail(email)) fields.email = 'Format email tidak valid.';
  if (!password) fields.password = 'Kata sandi wajib diisi.';
  if (Object.keys(fields).length) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Periksa kembali isian kamu.', fields } });
  }
  const user = store.findUserByEmail(email);
  if (!user || !A.verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: { code: 'BAD_CREDENTIALS', message: 'Email atau kata sandi salah.' } });
  }
  const dev = store.upsertDevice(user.id, req.headers['user-agent'], req.ip);
  store.pushActivity(user.id, 'login', `Masuk dari ${dev.browser} di ${dev.os}`);
  issue(req, res, user);
  res.json({ user: publicUser(user) });
});

// --- Keluar (boleh tanpa sesi aktif) ---
router.post('/auth/logout', (req, res) => {
  if (req.user) store.pushActivity(req.user.id, 'logout', 'Keluar dari akun');
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

// --- Profil sesi aktif ---
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

module.exports = { router, publicUser, issue };
