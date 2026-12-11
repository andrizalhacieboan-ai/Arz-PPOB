'use strict';
// KilatPay — halaman masuk & daftar.
(function () {
  window.addEventListener('kp:ready', (e) => {
    if (e.detail.page !== 'login') return;
    init();
  });

  function init() {
    // Hydrate ikon yang dirender sebelum app.js siap
    KP.hydrateIcons();

    // Tab masuk/daftar
    const tabs = document.querySelectorAll('.authtab');
    const formLogin = document.getElementById('form-login');
    const formReg = document.getElementById('form-register');
    const show = (which) => {
      tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === which));
      formLogin.hidden = which !== 'login';
      formReg.hidden = which !== 'register';
      const u = new URL(window.location);
      u.searchParams.set('tab', which);
      history.replaceState(null, '', u);
    };
    tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
    show(new URLSearchParams(window.location.search).get('tab') === 'register' ? 'register' : 'login');

    // Tampilkan/sembunyikan sandi
    document.querySelectorAll('[data-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.querySelector(btn.dataset.eye);
        const showPw = input.type === 'password';
        input.type = showPw ? 'text' : 'password';
        btn.innerHTML = icon(showPw ? 'eyeOff' : 'eye');
      });
    });

    bindLogin();
    bindRegister();
  }

  // ---------- Masuk ----------
  function bindLogin() {
    const form = document.getElementById('form-login');
    const btn = document.getElementById('btn-login');

    document.getElementById('btn-fill-demo').addEventListener('click', () => {
      document.getElementById('l-email').value = 'demo@arzppobkilatpay.id';
      document.getElementById('l-password').value = 'Arzppob#2026';
      KP.toast('Isian akun demo dimasukkan. Tekan Masuk.', 'info');
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      clearErrors(form);
      const email = document.getElementById('l-email').value.trim();
      const password = document.getElementById('l-password').value;
      let bad = false;
      if (!email) { setFieldError(form, 'email', 'Email wajib diisi.'); bad = true; }
      if (!password) { setFieldError(form, 'password', 'Kata sandi wajib diisi.'); bad = true; }
      if (bad) return;

      btn.disabled = true;
      btn.textContent = 'Memproses…';
      try {
        const { user } = await KP.api('/auth/login', { method: 'POST', body: { email, password } });
        KP.user = user;
        KP.toast(`Selamat datang kembali, ${user.name.split(' ')[0]}!`, 'success');
        setTimeout(() => (window.location.href = '/dashboard'), 500);
      } catch (err) {
        applyServerErrors(form, err);
        KP.toast(err.message || 'Gagal masuk.', 'error');
        btn.disabled = false;
        btn.textContent = 'Masuk';
      }
    });
  }

  // ---------- Daftar ----------
  function bindRegister() {
    const form = document.getElementById('form-register');
    const btn = document.getElementById('btn-register');
    const pwInput = document.getElementById('r-password');
    const confirmInput = document.getElementById('r-confirm');
    const hint = document.getElementById('confirm-hint');

    // Checklist aturan kata sandi (live)
    pwInput.addEventListener('input', () => {
      const c = window.KP && KP.passwordChecks ? KP.passwordChecks(pwInput.value) : liveChecks(pwInput.value);
      document.querySelectorAll('#pw-rules li').forEach((li) => {
        li.classList.toggle('done', !!c[li.dataset.rule]);
      });
      updateConfirmHint();
    });
    confirmInput.addEventListener('input', updateConfirmHint);
    function updateConfirmHint() {
      const v = confirmInput.value;
      if (!v) { hint.textContent = 'Ketik ulang sama persis dengan kata sandi di atas.'; hint.className = 'hint'; return; }
      const same = v === pwInput.value;
      hint.textContent = same ? 'Kata sandi cocok.' : 'Belum sama dengan kata sandi di atas.';
      hint.className = same ? 'hint match-ok' : 'hint match-bad';
    }
  }

  // Fallback kecil bila KP.passwordChecks belum ada
  function liveChecks(v) {
    return {
      length: v.length >= 8,
      letter: /[A-Za-z]/.test(v),
      digit: /\d/.test(v),
      symbol: /[^A-Za-z0-9\s]/.test(v),
    };
  }

  // ---------- Helper error ----------
  function clearErrors(form) {
    form.querySelectorAll('.field.has-err').forEach((f) => f.classList.remove('has-err'));
    form.querySelectorAll('.field-err').forEach((p) => (p.textContent = ''));
  }
  function setFieldError(form, name, msg) {
    const f = form.querySelector(`.field[data-f="${name}"]`);
    if (!f) return;
    f.classList.add('has-err');
    f.querySelector('.field-err').textContent = msg;
  }
  function applyServerErrors(form, err) {
    const fields = (err.data && err.data.error && err.data.error.fields) || {};
    Object.entries(fields).forEach(([k, msg]) => setFieldError(form, k, msg));
    if (!Object.keys(fields).length && err.message) KP.toast(err.message, 'error');
  }

  // Register submit (terpisah agar error helper sudah terdefinisi)
  document.addEventListener('kp:ready', function onReady(e) {
    if (e.detail.page !== 'login') return;
    const form = document.getElementById('form-register');
    const btn = document.getElementById('btn-register');
    const checksOf = (v) => ({
      length: v.length >= 8,
      letter: /[A-Za-z]/.test(v),
      digit: /\d/.test(v),
      symbol: /[^A-Za-z0-9\s]/.test(v),
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      clearErrors(form);
      const name = document.getElementById('r-name').value.trim();
      const email = document.getElementById('r-email').value.trim();
      const password = document.getElementById('r-password').value;
      const confirm = document.getElementById('r-confirm').value;
      const agree = document.getElementById('r-agree').checked;

      let bad = false;
      if (name.length < 3) { setFieldError(form, 'name', 'Nama lengkap minimal 3 karakter.'); bad = true; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setFieldError(form, 'email', 'Format email tidak valid.'); bad = true; }
      const c = checksOf(password);
      if (!c.length) { setFieldError(form, 'password', 'Kata sandi minimal 8 karakter.'); bad = true; }
      else if (!c.symbol) { setFieldError(form, 'password', 'Kata sandi wajib memuat minimal satu simbol unik (!@#$%…).'); bad = true; }
      else if (!c.letter || !c.digit) { setFieldError(form, 'password', 'Kata sandi wajib memuat huruf dan angka.'); bad = true; }
      if (confirm !== password) { setFieldError(form, 'confirm', 'Ulangi kata sandi tidak sama.'); bad = true; }
      if (!agree) { setFieldError(form, 'agree', 'Centang persetujuan untuk melanjutkan.'); bad = true; }
      if (bad) return;

      btn.disabled = true;
      btn.textContent = 'Membuat akun…';
      try {
        const { user } = await KP.api('/auth/register', { method: 'POST', body: { name, email, password, confirm, agree: true } });
        KP.user = user;
        KP.toast(`Selamat datang di Arz PPOB, ${user.name.split(' ')[0]}!`, 'success');
        setTimeout(() => (window.location.href = '/dashboard'), 500);
      } catch (err) {
        applyServerErrors(form, err);
        btn.disabled = false;
        btn.textContent = 'Buat Akun';
      }
    });
  });
})();
