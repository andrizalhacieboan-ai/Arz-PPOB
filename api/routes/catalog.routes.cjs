'use strict';
const express = require('express');
const seed = require('../data/seed.cjs');
const { requireAuth } = require('../lib/middleware.cjs');

const router = express.Router();

// Katalog produk & metode deposit — sumber kebenaran harga ada di server.
let cachedProducts = null;
function products() {
  if (!cachedProducts) cachedProducts = seed.buildProducts();
  return cachedProducts;
}

router.get('/catalog', requireAuth, (req, res) => {
  res.json({
    categories: seed.PRABAYAR_CATEGORIES,
    billCategories: seed.BILL_CATEGORIES,
    products: products(),
  });
});

router.get('/deposit-config', requireAuth, (req, res) => {
  res.json({
    presets: seed.DEPOSIT_PRESETS,
    min: seed.DEPOSIT_MIN,
    max: seed.DEPOSIT_MAX,
    methods: seed.DEPOSIT_METHODS,
  });
});

module.exports = { router, products };
