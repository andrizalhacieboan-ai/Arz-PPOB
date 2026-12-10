'use strict';

// Middleware proteksi endpoint API: wajib punya sesi valid.
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Sesi berakhir. Silakan masuk kembali.' },
    });
  }
  next();
}

module.exports = { requireAuth };
