'use strict';
// KilatPay — halaman deposit: nominal preset + custom, metode, riwayat, simulasi bayar.
(function () {
  const state = { presets: [], methods: [], amount: null, method: null, deposits: [], saldo: 0, timer: null };

  window.addEventListener('kp:ready', (e) => {
    if (e.detail.page !== 'deposit') return;
    boot();
  });

  async function boot() {
    KP.moneyInput(document.getElementById('custom-amount'));
    try {
      const [cfg, deps] = await Promise.all([KP.api('/deposit-config'), KP.api('/deposits')]);
      state.presets = cfg.presets;
      state.methods = cfg.methods;
      state.deposits = deps.deposits;
      state.saldo = KP.user.balance;
      document.getElementById('saldo-pill').textContent = KP.rupiah(state.saldo);
      renderPresets();
      renderMethods();
      renderHistory();
      bindCreate();
      startTicker();
    } catch (err) {
      KP.toast(err.message || 'Gagal memuat konfigurasi deposit.', 'error');
    }
  }

  function renderPresets() {
    const grid = document.getElementById('presets');
    grid.innerHTML = state.presets
      .map((n) => `<button class="amount-chip" data-amount="${n}">${(n / 1000).toLocaleString('id-ID')}rb</button>`)
      .join('');
    grid.querySelectorAll('[data-amount]').forEach((chip) =>
      chip.addEventListener('click', () => {
        grid.querySelectorAll('[data-amount]').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.amount = chip.dataset.amount;
        document.getElementById('custom-amount').value = '';
        delete document.getElementById('custom-amount').dataset.raw;
        updateSummary();
        clearAmountError();
      })
    );
  }

  function renderMethods() {
    const wrap = document.getElementById('methods');
    wrap.innerHTML = state.methods
      .map(
        (m) => `<button class="method" data-method="${m.code}">
          <span class="method-ic">${icon(m.icon)}</span>
          <span class="method-mid"><h4>${KP.esc(m.name)}</h4><p>${KP.esc(m.hint)} · gratis</p></span>
          <span class="radio"></span>
        </button>`
      )
      .join('');
    wrap.querySelectorAll('[data-method]').forEach((btn) =>
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('[data-method]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.method = state.methods.find((m) => m.code === btn.dataset.method);
        updateSummary();
      })
    );
  }

  function bindCreate() {
    const custom = document.getElementById('custom-amount');
    custom.addEventListener('input', () => {
      document.querySelectorAll('#presets [data-amount]').forEach((c) => c.classList.remove('active'));
      state.amount = custom.dataset.raw ? Number(custom.dataset.raw) : null;
      updateSummary();
      clearAmountError();
    });
    document.getElementById('btn-create').addEventListener('click', createDeposit);
  }

  function updateSummary() {
    document.getElementById('sum-amount').textContent = state.amount ? KP.rupiah(state.amount) : '—';
    document.getElementById('sum-total').textContent = state.amount
      ? `${KP.rupiah(state.amount)} + kode unik`
      : '—';
  }

  function setAmountError(msg) {
    const f = document.querySelector('[data-f="amount"]');
    f.classList.add('has-err');
    f.querySelector('.field-err').textContent = msg;
  }
  function clearAmountError() {
    const f = document.querySelector('[data-f="amount"]');
    f.classList.remove('has-err');
  }

  async function createDeposit() {
    clearAmountError();
    if (!state.amount) { setAmountError('Pilih nominal atau ketik nominal sendiri.'); return; }
    if (state.amount < 10000) { setAmountError('Nominal minimal Rp 10.000.'); return; }
    if (state.amount > 10000000) { setAmountError('Nominal maksimal Rp 10.000.000.'); return; }
    if (!state.method) { KP.toast('Pilih metode pembayaran dulu.', 'error'); return; }

    const btn = document.getElementById('btn-create');
    btn.disabled = true;
    btn.textContent = 'Membuat permintaan…';
    try {
      const { deposit } = await KP.api('/deposits', { method: 'POST', body: { amount: state.amount, method: state.method.code } });
      state.deposits.unshift(deposit);
      renderHistory();
      showInstruction(deposit);
    } catch (err) {
      KP.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Buat Permintaan Deposit';
    }
  }

  function showInstruction(dep) {
    const steps =
      dep.methodKind === 'va'
        ? ['Buka m-banking / ATM dan pilih menu transfer virtual account.', `Masukkan nomor VA <b>${KP.esc(dep.vaNumber)}</b> dan jumlah <b>${KP.rupiah(dep.total)}</b>.`, 'Konfirmasi transfer. Saldo bertambah otomatis setelah dana diterima.']
        : dep.methodKind === 'qris'
        ? ['Buka aplikasi pembayaran apa pun yang mendukung QRIS.', 'Pindai QR dan bayar tepat sebesar <b>' + KP.rupiah(dep.total) + '</b> sesuai kode unik.', 'Saldo bertambah otomatis setelah pembayaran terverifikasi.']
        : ['Buka aplikasi ' + KP.esc(dep.methodName) + ' dan pilih pembayaran / bayar kode.', `Gunakan nomor referensi <b>${KP.esc(dep.vaNumber)}</b> dan jumlah <b>${KP.rupiah(dep.total)}</b>.`, 'Konfirmasi pembayaran di aplikasi. Saldo bertambah otomatis.'];
    KP.sheet.open(
      `<div class="sheet-head"><h3>Instruksi Pembayaran</h3><button class="iconbtn" data-sheet-close>${icon('close')}</button></div>
       <div class="va-box">
         <p class="lbl">${dep.methodKind === 'va' ? 'Nomor Virtual Account' : dep.methodKind === 'qris' ? 'Kode QRIS / referensi' : 'Nomor referensi'}</p>
         <p class="val">${KP.esc(dep.vaNumber)}<button data-copy="${KP.esc(dep.vaNumber)}" aria-label="Salin">${icon('copy')}</button></p>
         <p class="total">Transfer tepat sebesar<br><b>${KP.rupiah(dep.total)}</b> <span class="tiny">(termasuk kode unik ${dep.uniqueCode})</span></p>
         <p class="countdown" data-countdown="${dep.expiryAt}">Kedaluwarsa dalam 60:00</p>
       </div>
       <ol class="paysteps">${steps.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>
       <button class="btn btn-accent btn-lg" id="sim-pay">Saya Sudah Bayar (Simulasi Demo)</button>
       <button class="btn btn-outline btn-lg mt8" id="later">Bayar Nanti</button>
       <p class="hint">Permintaan ini tersimpan di riwayat deposit selama 60 menit sebelum kedaluwarsa.</p>`
    );
    const sheet = KP.sheet.current.sheet;
    sheet.querySelectorAll('[data-copy]').forEach((el) => el.addEventListener('click', () => KP.copy(el.dataset.copy)));
    sheet.querySelector('#later').addEventListener('click', () => KP.sheet.close());
    sheet.querySelector('#sim-pay').addEventListener('click', () => payDeposit(dep.id, true));
  }

  async function payDeposit(id, fromSheet) {
    try {
      const { deposit, balance } = await KP.api(`/deposits/${id}/pay`, { method: 'POST' });
      const i = state.deposits.findIndex((d) => d.id === id);
      if (i >= 0) state.deposits[i] = deposit;
      state.saldo = balance;
      document.getElementById('saldo-pill').textContent = KP.rupiah(balance);
      renderHistory();
      if (fromSheet) {
        KP.sheet.open(
          `<div class="receipt-hero">
             <div class="receipt-ring">${icon('success')}</div>
             <h3>Deposit Berhasil</h3>
             <p>Saldo bertambah ${KP.rupiah(deposit.amount)}</p>
           </div>
           <div class="receipt-box">
             <div class="od-row"><span>No. referensi</span><b><span class="od-copy" data-copy="${KP.esc(deposit.ref)}">${KP.esc(deposit.ref)} ${icon('copy')}</span></b></div>
             <div class="od-row"><span>Metode</span><b>${KP.esc(deposit.methodName)}</b></div>
             <div class="od-row total"><span>Saldo sekarang</span><b style="color:var(--orange-600)">${KP.rupiah(balance)}</b></div>
           </div>
           <button class="btn btn-accent btn-lg mt14" data-sheet-close>Selesai</button>`
        );
        KP.sheet.current.sheet.querySelectorAll('[data-copy]').forEach((el) => el.addEventListener('click', () => KP.copy(el.dataset.copy)));
      }
      KP.toast(`Deposit ${KP.rupiah(deposit.amount)} berhasil masuk.`, 'success');
    } catch (err) {
      KP.toast(err.message, 'error');
    }
  }

  function renderHistory() {
    const el = document.getElementById('dep-list');
    if (!state.deposits.length) {
      el.innerHTML = `<div class="empty">${icon('wallet')}<h4>Belum ada deposit</h4><p>Permintaan deposit kamu akan muncul di sini.</p></div>`;
      return;
    }
    const STATUS = { success: 'Sukses', pending: 'Menunggu', failed: 'Gagal', expired: 'Kedaluwarsa' };
    el.innerHTML = state.deposits
      .map((d) => {
        const pending = d.status === 'pending';
        return `
        <div class="order-item" data-id="${d.id}">
          <button class="order-main" data-toggle>
            <span class="order-av tint-orange">${icon('plus')}</span>
            <span class="order-mid">
              <h4>Deposit ${KP.rupiah(d.amount)}</h4>
              <p>${KP.esc(d.methodName)} · ${KP.fmtDateShort(d.createdAt)} ${KP.fmtTime(d.createdAt)}</p>
            </span>
            <span class="order-right">
              <b class="num ${d.status === 'success' ? 'pos' : ''}">${d.status === 'failed' || d.status === 'expired' ? '-' : KP.rupiah(d.total)}</b>
              <span class="badge ${d.status}">${STATUS[d.status] || d.status}</span>
            </span>
            <span class="chev">${icon('chevronRight')}</span>
          </button>
          <div class="order-body"><div>
            <div class="order-detail">
              <div class="od-row"><span>No. referensi</span><b><span class="od-copy" data-copy="${KP.esc(d.ref)}">${KP.esc(d.ref)} ${icon('copy')}</span></b></div>
              <div class="od-row"><span>${d.methodKind === 'va' ? 'Nomor VA' : 'Referensi'}</span><b><span class="od-copy" data-copy="${KP.esc(d.vaNumber)}">${KP.esc(d.vaNumber)} ${icon('copy')}</span></b></div>
              <div class="od-row"><span>Kode unik</span><b>${d.uniqueCode}</b></div>
              <div class="od-row"><span>Nominal</span><b>${KP.rupiah(d.amount)}</b></div>
              <div class="od-row total"><span>Total transfer</span><b>${KP.rupiah(d.total)}</b></div>
              ${
                pending
                  ? `<div class="od-row"><span>Kedaluwarsa</span><b data-countdown="${d.expiryAt}">—</b></div>
                     <button class="btn btn-primary btn-lg mt8" data-pay="${d.id}">Saya Sudah Bayar (Simulasi Demo)</button>`
                  : d.status === 'success'
                  ? `<div class="od-row"><span>Masuk saldo</span><b>${KP.fmtTime(d.completedAt)} WIB</b></div>`
                  : ''
              }
            </div>
          </div></div>
        </div>`;
      })
      .join('');

    el.querySelectorAll('[data-toggle]').forEach((btn) => btn.addEventListener('click', () => btn.closest('.order-item').classList.toggle('open')));
    el.querySelectorAll('[data-copy]').forEach((elm) => elm.addEventListener('click', (ev) => { ev.stopPropagation(); KP.copy(elm.dataset.copy); }));
    el.querySelectorAll('[data-pay]').forEach((btn) => btn.addEventListener('click', () => payDeposit(btn.dataset.pay, false)));
    tick();
  }

  // Hitung mundur kedaluwarsa deposit pending
  function tick() {
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      const left = Number(el.dataset.countdown) - Date.now();
      if (left <= 0) {
        el.textContent = 'kedaluwarsa';
        const item = el.closest('.order-item');
        if (item && item.querySelector('.badge.pending')) {
          const badge = item.querySelector('.badge.pending');
          badge.className = 'badge expired';
          badge.textContent = 'Kedaluwarsa';
          const payBtn = item.querySelector('[data-pay]');
          if (payBtn) payBtn.remove();
        }
        return;
      }
      const m = Math.floor(left / 60000);
      const s = Math.floor((left % 60000) / 1000);
      el.textContent = `Kedaluwarsa dalam ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    });
  }
  function startTicker() {
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(tick, 1000);
  }
})();
