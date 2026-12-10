'use strict';
// KilatPay — halaman akun: profil, keamanan, aktivitas, perangkat, hapus akun, keluar.
(function () {
  const state = { profile: null, acts: [], actsFull: false, devices: [], trxCount: 0, gender: '' };

  window.addEventListener('kp:ready', (e) => {
    if (e.detail.page !== 'profile') return;
    boot();
  });

  async function boot() {
    bindGenderSeg();
    bindActions();
    try {
      const [me, summary] = await Promise.all([KP.api('/me'), KP.api('/summary')]);
      state.profile = me.user;
      state.trxCount = summary.counts.success;
      paintHeader();
      fillForm();
      loadActivity();
      loadDevices();
    } catch (err) {
      KP.toast(err.message || 'Gagal memuat profil.', 'error');
    }
  }

  function paintHeader() {
    const u = state.profile;
    document.getElementById('p-avatar').textContent = KP.initials(u.name);
    document.getElementById('p-name').textContent = u.name;
    document.getElementById('p-email').textContent = u.email;
    document.getElementById('p-saldo').textContent = KP.rupiah(u.balance);
    document.getElementById('p-poin').textContent = u.points.toLocaleString('id-ID');
    document.getElementById('p-trx').textContent = state.trxCount.toLocaleString('id-ID');
    const v = document.getElementById('p-verified');
    if (!u.verified) v.classList.add('expired'), (v.textContent = 'Belum terverifikasi');
  }

  // ---------- Informasi pribadi ----------
  function fillForm() {
    const u = state.profile;
    document.getElementById('pf-name').value = u.name || '';
    document.getElementById('pf-email').value = u.email;
    document.getElementById('pf-phone').value = u.phone || '';
    document.getElementById('pf-birth').value = u.birthdate || '';
    document.getElementById('pf-address').value = u.address || '';
    state.gender = u.gender || '';
    paintGender();
  }
  function paintGender() {
    document.querySelectorAll('#pf-gender button').forEach((b) => b.classList.toggle('active', b.dataset.g === state.gender));
  }
  function bindGenderSeg() {
    document.querySelectorAll('#pf-gender button').forEach((b) =>
      b.addEventListener('click', () => {
        state.gender = b.dataset.g;
        paintGender();
      })
    );
  }

  document.addEventListener('submit', async (ev) => {
    const form = ev.target;
    if (form.id !== 'form-profile') return;
    ev.preventDefault();
    form.querySelectorAll('.field.has-err').forEach((f) => f.classList.remove('has-err'));
    const name = document.getElementById('pf-name').value.trim();
    const phone = document.getElementById('pf-phone').value.trim();
    if (name.length < 3) { fieldErr(form, 'name', 'Nama lengkap minimal 3 karakter.'); return; }
    const btn = document.getElementById('btn-save-profile');
    btn.disabled = true;
    btn.textContent = 'Menyimpan…';
    try {
      const { user } = await KP.api('/profile', {
        method: 'PATCH',
        body: { name, phone, address: document.getElementById('pf-address').value.trim(), birthdate: document.getElementById('pf-birth').value, gender: state.gender },
      });
      state.profile = user;
      KP.user = user;
      paintHeader();
      KP.toast('Informasi pribadi tersimpan.', 'success');
    } catch (err) {
      Object.entries((err.data?.error?.fields) || {}).forEach(([k, m]) => fieldErr(form, k, m));
      KP.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Simpan Perubahan';
    }
  });
  function fieldErr(form, f, msg) {
    const el = form.querySelector(`.field[data-f="${f}"]`);
    if (!el) return;
    el.classList.add('has-err');
    el.querySelector('.field-err').textContent = msg;
  }

  // ---------- Keamanan ----------
  function bindActions() {
    document.getElementById('row-password').addEventListener('click', () => {
      const el = document.getElementById('form-password');
      el.hidden = !el.hidden;
    });
    document.querySelector('[data-close-pw]').addEventListener('click', () => {
      document.getElementById('form-password').hidden = true;
    });
    document.getElementById('btn-change-pw').addEventListener('click', changePassword);

    const sw = document.getElementById('switch-2fa');
    sw.classList.toggle('on', !!KP.user.twofa);
    sw.addEventListener('click', async () => {
      const next = !sw.classList.contains('on');
      try {
        const { twofa } = await KP.api('/security/2fa', { method: 'POST', body: { enabled: next } });
        sw.classList.toggle('on', twofa);
        KP.toast(`Verifikasi dua langkah ${twofa ? 'diaktifkan' : 'dimatikan'}.`, 'success');
      } catch (err) {
        KP.toast(err.message, 'error');
      }
    });

    document.getElementById('btn-more-act').addEventListener('click', () => {
      state.actsFull = true;
      paintActivity();
    });

    document.getElementById('row-logout').addEventListener('click', async () => {
      if (await KP.confirm({ title: 'Keluar dari akun?', message: 'Kamu perlu masuk lagi untuk bertransaksi.', confirmText: 'Keluar', danger: true })) {
        try { await KP.api('/auth/logout', { method: 'POST', soft: true }); } catch {}
        window.location.href = '/login';
      }
    });

    document.getElementById('row-delete').addEventListener('click', deleteAccount);
  }

  async function changePassword() {
    const wrap = document.getElementById('form-password');
    wrap.querySelectorAll('.field.has-err').forEach((f) => f.classList.remove('has-err'));
    const current = document.getElementById('pw-current').value;
    const next = document.getElementById('pw-next').value;
    const confirm = document.getElementById('pw-confirm').value;
    const c = { length: next.length >= 8, letter: /[A-Za-z]/.test(next), digit: /\d/.test(next), symbol: /[^A-Za-z0-9\s]/.test(next) };
    let bad = false;
    if (!current) { fieldErr(wrap, 'current', 'Kata sandi saat ini wajib diisi.'); bad = true; }
    if (!c.length) { fieldErr(wrap, 'next', 'Minimal 8 karakter.'); bad = true; }
    else if (!c.symbol) { fieldErr(wrap, 'next', 'Wajib memuat satu simbol unik (!@#$…).'); bad = true; }
    else if (!c.letter || !c.digit) { fieldErr(wrap, 'next', 'Wajib memuat huruf dan angka.'); bad = true; }
    if (confirm !== next) { fieldErr(wrap, 'confirm', 'Ulangi kata sandi tidak sama.'); bad = true; }
    if (bad) return;

    const btn = document.getElementById('btn-change-pw');
    btn.disabled = true;
    btn.textContent = 'Menyimpan…';
    try {
      await KP.api('/security/change-password', { method: 'POST', body: { current, next, confirm } });
      KP.toast('Kata sandi berhasil diubah.', 'success');
      wrap.hidden = true;
      ['pw-current', 'pw-next', 'pw-confirm'].forEach((id) => (document.getElementById(id).value = ''));
      loadActivity();
    } catch (err) {
      Object.entries((err.data?.error?.fields) || {}).forEach(([k, m]) => fieldErr(wrap, k, m));
      KP.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Simpan Kata Sandi';
    }
  }

  // ---------- Aktivitas ----------
  async function loadActivity() {
    try {
      const { activities } = await KP.api('/activity');
      state.acts = activities;
      paintActivity();
    } catch (err) {
      document.getElementById('act-list').innerHTML = `<div class="empty">${icon('warning')}<h4>Gagal memuat</h4><p>${KP.esc(err.message)}</p></div>`;
    }
  }
  const ACT_ICON = { order: ['bolt', 'tint-orange'], deposit: ['plus', 'tint-blue'], login: ['user', 'tint-ink'], logout: ['logout', 'tint-ink'], account: ['shield', 'tint-blue'] };
  function paintActivity() {
    const list = state.actsFull ? state.acts : state.acts.slice(0, 4);
    const el = document.getElementById('act-list');
    el.innerHTML = list.length
      ? list
          .map((a) => {
            const [ic, tint] = ACT_ICON[a.type] || ['info', 'tint-blue'];
            return `<div class="act-row">
              <span class="act-ic ${tint}">${icon(ic)}</span>
              <div><h5>${KP.esc(a.message)}</h5><time>${KP.fmtDateShort(a.createdAt)} · ${KP.fmtTime(a.createdAt)} WIB</time></div>
            </div>`;
          })
          .join('')
      : `<div class="empty">${icon('clock')}<h4>Belum ada aktivitas</h4><p>Log aktivitas akun kamu akan muncul di sini.</p></div>`;
    const more = document.getElementById('btn-more-act');
    more.hidden = state.actsFull || state.acts.length <= 4;
    if (state.actsFull) more.textContent = `Menampilkan ${state.acts.length} aktivitas terbaru`;
  }

  // ---------- Perangkat ----------
  async function loadDevices() {
    try {
      const { devices } = await KP.api('/devices');
      state.devices = devices;
      paintDevices();
    } catch (err) {
      document.getElementById('dev-list').innerHTML = `<div class="empty">${icon('warning')}<h4>Gagal memuat</h4><p>${KP.esc(err.message)}</p></div>`;
    }
  }
  function paintDevices() {
    const el = document.getElementById('dev-list');
    el.innerHTML = state.devices.length
      ? state.devices
          .map(
            (d) => `<div class="act-row">
              <span class="act-ic ${d.kind === 'mobile' ? 'tint-blue' : 'tint-ink'}">${icon(d.kind === 'mobile' ? 'phone' : 'laptop')}</span>
              <div style="flex:1;min-width:0">
                <h5>${KP.esc(d.name)} ${d.current ? '<span class="badge current">Perangkat ini</span>' : ''}</h5>
                <time>IP ${KP.esc(d.ip)} · aktif ${KP.timeAgo(d.lastSeen)}</time>
              </div>
              ${d.current ? '' : `<button class="link" data-revoke="${d.id}" style="color:var(--bad)">Keluarkan</button>`}
            </div>`
          )
          .join('')
      : `<div class="empty">${icon('laptop')}<h4>Belum ada perangkat</h4></div>`;
    el.querySelectorAll('[data-revoke]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const dev = state.devices.find((x) => x.id === btn.dataset.revoke);
        if (!(await KP.confirm({ title: 'Keluarkan perangkat?', message: `Sesi <b>${KP.esc(dev.name)}</b> akan ditutup dan perangkat dihapus dari daftar.`, confirmText: 'Keluarkan', danger: true }))) return;
        try {
          await KP.api(`/devices/${dev.id}/revoke`, { method: 'POST' });
          KP.toast(`Perangkat ${dev.name} dikeluarkan.`, 'success');
          loadDevices();
          loadActivity();
        } catch (err) {
          KP.toast(err.message, 'error');
        }
      })
    );
  }

  // ---------- Hapus akun ----------
  async function deleteAccount() {
    const u = state.profile;
    const m = KP.modal(
      `<div class="receipt-hero" style="padding-top:0">
         <div class="receipt-ring orange">${icon('trash')}</div>
         <h3 style="color:var(--bad)">Hapus akun permanen?</h3>
         <p>Seluruh data, saldo <b class="num">${KP.rupiah(u.balance)}</b>, dan riwayat transaksi akan dihapus dan tidak bisa dikembalikan.</p>
       </div>
       <div class="field" data-f="confirmText">
         <label for="da-confirm">Ketik <b>HAPUS</b> untuk konfirmasi</label>
         <div class="control"><input id="da-confirm" placeholder="HAPUS" autocomplete="off"></div>
         <p class="field-err"></p>
       </div>
       <div class="field" data-f="password">
         <label for="da-password">Kata sandi</label>
         <div class="control"><input id="da-password" type="password" autocomplete="current-password"></div>
         <p class="field-err"></p>
       </div>
       <div class="modal-actions">
         <button class="btn btn-outline" data-da-cancel>Batal</button>
         <button class="btn btn-danger" data-da-ok>Hapus Akun</button>
       </div>`,
      { danger: true }
    );
    m.el.querySelector('[data-da-cancel]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-da-ok]').addEventListener('click', async () => {
      const confirmText = m.el.querySelector('#da-confirm').value.trim();
      const password = m.el.querySelector('#da-password').value;
      const f1 = m.el.querySelector('[data-f="confirmText"]');
      const f2 = m.el.querySelector('[data-f="password"]');
      f1.classList.remove('has-err'); f2.classList.remove('has-err');
      let bad = false;
      if (confirmText !== 'HAPUS') { f1.classList.add('has-err'); f1.querySelector('.field-err').textContent = 'Ketik HAPUS persis seperti itu.'; bad = true; }
      if (!password) { f2.classList.add('has-err'); f2.querySelector('.field-err').textContent = 'Kata sandi wajib diisi.'; bad = true; }
      if (bad) return;
      try {
        await KP.api('/account', { method: 'DELETE', body: { password, confirmText } });
        m.close();
        KP.toast('Akun telah dihapus permanen.', 'success');
        setTimeout(() => (window.location.href = '/login'), 700);
      } catch (err) {
        const f = err.data?.error?.code === 'BAD_CONFIRM' ? f1 : f2;
        f.classList.add('has-err');
        f.querySelector('.field-err').textContent = err.message;
      }
    });
  }
})();
