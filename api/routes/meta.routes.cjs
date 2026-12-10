'use strict';
const express = require('express');
const store = require('../lib/store.cjs');
const { requireAuth } = require('../lib/middleware.cjs');

const router = express.Router();

// Ringkasan untuk kartu saldo & beranda.
router.get('/summary', requireAuth, (req, res) => {
  const d = store.load();
  const mine = d.orders.filter((o) => o.userId === req.user.id);
  const recent = [...mine].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
  res.json({
    balance: req.user.balance,
    points: req.user.points,
    counts: {
      success: mine.filter((o) => o.status === 'success').length,
      prabayar: mine.filter((o) => o.mode === 'prabayar').length,
      pascabayar: mine.filter((o) => o.mode === 'pascabayar').length,
      depositSuccess: d.deposits.filter((x) => x.userId === req.user.id && x.status === 'success').length,
    },
    recent,
  });
});

router.get('/announcements', (req, res) => {
  res.json({ announcements: store.load().announcements });
});

module.exports = { router };
