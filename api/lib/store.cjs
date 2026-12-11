'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('../data/seed.cjs');
const { hashPassword, parseUA, uaHash } = require('./auth.cjs');

// Lokasi data JSON selalu relatif terhadap folder api/ (lokal: api/data/db.json;
// di serverless FS read-only, penyimpanan gagal dengan aman dan data hidup di memori).
const DB_PATH = path.join(__dirname, '..', process.env.DB_PATH || path.join('data', 'db.json'));

let db = null;

function id(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}
function refNo(prefix) {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${prefix}-${ymd}-${crypto.randomInt(1000, 10000)}`;
}

// Database demo: akun demo bernilai realistis agar halaman riwayat/deposit tidak kosong.
function seedDatabase() {
  const now = Date.now();
  // ID akun demo HARUS tetap (deterministik): setiap instance serverless men-seed
  // data yang sama, sehingga token sesi (uid) tetap valid di instance mana pun
  // yang melayani request. Jangan ganti dengan id() acak.
  const demoId = 'usr_demo001';
  const pw = hashPassword('Arzppob#2026');
  const demo = {
    id: demoId,
    name: 'Rizky Pratama',
    email: 'demo@arzppobkilatpay.id',
    phone: '081290001122',
    address: 'Jl. Cendana No. 15, Kel. Sukamaju, Kec. Cibinong, Kab. Bogor, Jawa Barat 16911',
    birthdate: '1998-04-17',
    gender: 'L',
    balance: 750000,
    points: 132,
    verified: true,
    twofa: false,
    passwordHash: pw.hash,
    passwordSalt: pw.salt,
    createdAt: now - 30 * 864e5,
    isDemo: true,
  };
  const content = seed.buildDemo(now, demoId);
  return {
    users: [demo],
    orders: content.orders,
    deposits: content.deposits,
    activities: content.activities,
    devices: content.devices,
    announcements: seed.ANNOUNCEMENTS,
  };
}

function load() {
  if (db) return db;
  const g = globalThis;
  if (g.__KP_DB) { db = g.__KP_DB; return db; }
  try {
    if (fs.existsSync(DB_PATH)) {
      db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      ['users', 'orders', 'deposits', 'activities', 'devices', 'announcements'].forEach((k) => {
        if (!Array.isArray(db[k])) db[k] = [];
      });
    } else {
      throw new Error('no-db');
    }
  } catch {
    db = seedDatabase();
    save();
  }
  g.__KP_DB = db;
  return db;
}

// Persisten best-effort: pada lingkungan serverless FS bisa read-only,
// data tetap hidup di memori proses.
function save() {
  try {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  } catch {
    /* serverless: abaikan */
  }
}

function getUser(uid) {
  return load().users.find((u) => u.id === uid) || null;
}
function findUserByEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  return load().users.find((u) => u.email.toLowerCase() === e) || null;
}

function pushActivity(userId, type, message, meta) {
  const a = { id: id('act'), userId, type, message, meta: meta || {}, createdAt: Date.now() };
  const d = load();
  d.activities.unshift(a);
  if (d.activities.length > 500) d.activities.length = 500;
  save();
  return a;
}

function upsertDevice(userId, ua, ip) {
  const h = uaHash(ua);
  const d = load();
  let dev = d.devices.find((x) => x.userId === userId && x.uaHash === h);
  if (dev) {
    dev.lastSeen = Date.now();
    dev.ip = ip || dev.ip;
    save();
    return dev;
  }
  const p = parseUA(ua);
  dev = {
    id: id('dev'),
    userId,
    uaHash: h,
    name: `${p.browser} · ${p.os}`,
    browser: p.browser,
    os: p.os,
    kind: p.kind,
    ip: ip || '-',
    firstSeen: Date.now(),
    lastSeen: Date.now(),
  };
  d.devices.unshift(dev);
  save();
  return dev;
}

module.exports = {
  load,
  save,
  id,
  refNo,
  getUser,
  findUserByEmail,
  pushActivity,
  upsertDevice,
  DB_PATH,
};
