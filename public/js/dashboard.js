'use strict';
// KilatPay — beranda + alur transaksi prabayar & pascabayar.
(function () {
  let catalog = null; // {categories, billCategories, products}
  const state = { saldo: 0 };

  window.addEventListener('kp:ready', (e) => {
    if (e.detail.page !== 'dashboard') return;
    boot();
  });
  window.addEventListener('kp:paycat', () => {
    const code = sessionStorage.getItem('kp_pay_cat');
    const isBill = sessionStorage.getItem('kp_pay_bill') === '1';
    sessionStorage.removeItem('kp_pay_cat');
    sessionStorage.removeItem('kp_pay_bill');
    if (code && catalog) isBill ? openBillFlow(code) : openPrabayarFlow(code);
  });

  async function boot() {
    renderIdentity();
    try {
      const [summary, cat, ann] = await Promise.all([
        KP.api('/summary'),
        KP.api('/catalog'),
        KP.api('/announcements'),
      ]);
      catalog = cat;
      state.saldo = summary.balance;
      renderSummary(summary);
      renderQuick(cat);
      renderTiles(cat);
      renderNews(ann.announcements);
    } catch (err) {
      KP.toast(err.message || 'Gagal memuat data beranda.', 'error');
    }
    bindStatic();
  }

  function renderIdentity() {
    document.getElementById('hero-date').textContent = KP.fmtDate(Date.now());
    document.getElementById('hero-greet').textContent = KP.greeting();
    const u = KP.user;
    document.getElementById('hero-name').textContent = u ? u.name : '—';
    document.getElementById('btn-avatar').textContent = KP.initials(u && u.name);
  }

  function renderSummary(summary) {
    const saldoEl = document.getElementById('saldo');
    saldoEl.textContent = KP.rupiah(summary.balance);
    document.getElementById('poin').textContent = summary.points.toLocaleString('id-ID');
  }

  function renderQuick(cat) {
    const quick = [
      { c: cat.categories.find((x) => x.code === 'pulsa'), accent: 'accent' },
      { c: cat.categories.find((x) => x.code === 'data') },
      { c: cat.categories.find((x) => x.code === 'pln'), accent: 'accent' },
      { c: cat.categories.find((x) => x.code === 'emoney') },
      { c: cat.categories.find((x) => x.code === 'game'), accent: 'ink' },
      { c: cat.billCategories.find((x) => x.code === 'pln_pasca'), accent: 'accent', bill: true },
      { c: cat.billCategories.find((x) => x.code === 'bpjs_kesehatan'), bill: true },
      { c: cat.billCategories.find((x) => x.code === 'pdam'), accent: 'ink', bill: true },
    ].filter((x) => x.c);
    const row = document.getElementById('quickrow');
    row.innerHTML = quick
      .map(
        (q) => `<button class="quickchip ${q.accent || ''}" data-quick="${q.c.code}" data-bill="${q.bill ? 1 : 0}">
            ${icon(q.c.icon)}${KP.esc(q.c.name)}
          </button>`
      )
      .join('');
    row.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.dataset.bill === '1' ? openBillFlow(btn.dataset.quick) : openPrabayarFlow(btn.dataset.quick);
      });
    });
  }

  function renderTiles(cat) {
    const tile = (c, isBill) =>
      `<button class="tile" data-cat="${c.code}" data-bill="${isBill ? 1 : 0}">
         <span class="tile-ic tint-${c.tint}">${icon(c.icon)}</span>
         <span class="lbl">${KP.esc(c.name)}</span>
       </button>`;
    const t1 = document.getElementById('tiles');
    const t2 = document.getElementById('tiles-bills');
    t1.innerHTML = cat.categories.slice(0, 8).map((c) => tile(c, false)).join('');
    t2.innerHTML = cat.billCategories.slice(0, 8).map((c) => tile(c, true)).join('');
    [t1, t2].forEach((el) =>
      el.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          btn.dataset.bill === '1' ? openBillFlow(btn.dataset.cat) : openPrabayarFlow(btn.dataset.cat);
        });
      })
    );
    document.getElementById('more-products').addEventListener('click', () => KP.openPaySheet());
    document.getElementById('more-bills').addEventListener('click', () => KP.openPaySheet());
  }

  function renderNews(list) {
    const el = document.getElementById('news');
    el.innerHTML = list
      .map(
        (a) => `<div class="news-item">
          <span class="news-badge ${a.tag.toLowerCase()}">${KP.esc(a.tag)}</span>
          <div>
            <h4>${KP.esc(a.title)}</h4>
            <p>${KP.esc(a.body)}</p>
            <time>${KP.fmtDateShort(new Date(a.date).getTime())}</time>
          </div>
        </div>`
      )
      .join('');
  }

  function bindStatic() {
    document.getElementById('btn-notif').addEventListener('click', openNotifSheet);
    document.getElementById('btn-avatar').addEventListener('click', openAccountSheet);
  }

  function openNotifSheet() {
    KP.api('/announcements').then(({ announcements }) => {
      KP.sheet.open(
        `<div class="sheet-head">
           <h3>Notifikasi</h3>
           <button class="iconbtn" data-sheet-close>${icon('close')}</button>
         </div>
         ${
           announcements.length
             ? `<div class="news">${announcements
                 .map(
                   (a) => `<div class="news-item">
                     <span class="news-badge ${a.tag.toLowerCase()}">${KP.esc(a.tag)}</span>
                     <div><h4>${KP.esc(a.title)}</h4><p>${KP.esc(a.body)}</p>
                     <time>${KP.fmtDateShort(new Date(a.date).getTime())}</time></div>
                   </div>`
                 )
                 .join('')}</div>`
             : `<div class="empty">${icon('bell')}<h4>Belum ada notifikasi</h4><p>Info &amp; promo akan muncul di sini.</p></div>`
         }`
      );
    });
  }

  function openAccountSheet() {
    const u = KP.user;
    KP.sheet.open(
      `<div class="sheet-head">
         <h3>${KP.esc(u.name)}</h3>
         <button class="iconbtn" data-sheet-close>${icon('close')}</button>
       </div>
       <p class="sheet-sub">${KP.esc(u.email)}</p>
       <div class="method-list">
         <a class="method" href="/profile">
           <span class="method-ic">${icon('user')}</span>
           <span class="method-mid"><h4>Akun saya</h4><p>Informasi pribadi &amp; keamanan</p></span>
         </a>
         <a class="method" href="/deposit">
           <span class="method-ic">${icon('plus')}</span>
           <span class="method-mid"><h4>Isi saldo</h4><p>Saldo saat ini ${KP.rupiah(state.saldo)}</p></span>
         </a>
         <a class="method" href="/history">
           <span class="method-ic">${icon('history')}</span>
           <span class="method-mid"><h4>Riwayat transaksi</h4><p>Prabayar &amp; pascabayar</p></span>
         </a>
         <button class="method" id="sheet-logout" style="color:var(--bad)">
           <span class="method-ic" style="color:var(--bad)">${icon('logout')}</span>
           <span class="method-mid"><h4>Keluar</h4><p>Akhiri sesi di perangkat ini</p></span>
         </button>
       </div>`
    );
    KP.sheet.current.sheet.querySelector('#sheet-logout').addEventListener('click', async () => {
      KP.sheet.close();
      if (await KP.confirm({ title: 'Keluar dari akun?', message: 'Kamu perlu masuk lagi untuk bertransaksi.', confirmText: 'Keluar', danger: true })) {
        await KP.api('/auth/logout', { method: 'POST', soft: true });
        window.location.href = '/login';
      }
    });
  }

  // ============================================================
  // ALUR PRABAYAR: pilih brand → nomor → denom → konfirmasi → struk
  // ============================================================
  function openPrabayarFlow(catCode) {
    const cat = catalog.categories.find((c) => c.code === catCode);
    const prods = catalog.products.filter((p) => p.category === catCode);
    if (!cat || !prods.length) return;
    const st = { step: 'pick', prod: null, denom: null, no: '', server: '' };

    const sheet = KP.sheet.open(
      `<div class="sheet-head">
         <h3 id="pf-title">${KP.esc(cat.name)}</h3>
         <button class="iconbtn" data-sheet-close>${icon('close')}</button>
       </div>
       <div id="pf-body"></div>`
    );
    const body = sheet.querySelector('#pf-body');

    function render() {
      if (st.step === 'pick') renderPick();
      else if (st.step === 'form') renderForm();
      else if (st.step === 'confirm') renderConfirm();
    }

    function renderPick() {
      body.innerHTML = `
        <div class="search" style="margin-top:2px"><span class="ic">${icon('search')}</span>
          <input id="pf-q" placeholder="Cari ${KP.esc(cat.name.toLowerCase())}…" autocomplete="off"></div>
        <div class="method-list mt14" id="pf-prods"></div>`;
      const listEl = body.querySelector('#pf-prods');
      const qEl = body.querySelector('#pf-q');
      const paint = (query) => {
        const list = prods.filter((p) => p.name.toLowerCase().includes((query || '').toLowerCase()));
        listEl.innerHTML = list.length
          ? list
              .map(
                (p) => `<button class="method" data-prod="${p.code}">
                    <span class="method-ic">${icon(cat.icon)}</span>
                    <span class="method-mid"><h4>${KP.esc(p.name)}</h4><p>${KP.esc(p.sub)} · ${p.denoms.length} pilihan</p></span>
                    <span class="chev">${icon('chevronRight')}</span>
                  </button>`
              )
              .join('')
          : `<div class="empty">${icon('search')}<h4>Tidak ada hasil</h4><p>Coba kata kunci lain.</p></div>`;
        listEl.querySelectorAll('[data-prod]').forEach((b) =>
          b.addEventListener('click', () => {
            st.prod = prods.find((p) => p.code === b.dataset.prod);
            st.step = 'form';
            render();
          })
        );
      };
      paint('');
      qEl.addEventListener('input', () => paint(qEl.value));
    }

    function renderForm() {
      const isPhone = ['pulsa', 'data', 'telpon', 'emoney'].includes(cat.code);
      const isPln = cat.code === 'pln';
      const isGame = cat.code === 'game';
      body.innerHTML = `
        <button class="link" id="pf-back">${icon('arrowLeft')} Ganti produk</button>
        <p class="sheet-sub mt8">Produk: <b>${KP.esc(st.prod.name)}</b></p>
        <div class="field" data-f="no">
          <label for="pf-no">${isPln ? 'ID pelanggan / nomor meter' : isGame ? 'User ID akun game' : 'Nomor tujuan'}</label>
          <div class="control"><input id="pf-no" inputmode="${isPhone || isPln ? 'numeric' : 'text'}" placeholder="${KP.esc(cat.hint || '')}" autocomplete="off"></div>
          <p class="hint">${KP.esc(cat.hint || '')}</p>
          <p class="field-err"></p>
        </div>
        ${isGame ? `<div class="field" data-f="server">
          <label for="pf-server">Server / Zone ID (jika ada)</label>
          <div class="control"><input id="pf-server" placeholder="Contoh: 2317" autocomplete="off"></div>
        </div>` : ''}
        <div class="sheet-sec">Pilih nominal</div>
        <div class="amount-grid" id="pf-denoms" style="grid-template-columns:repeat(2,1fr)"></div>
        <button class="btn btn-accent btn-lg mt14" id="pf-next" disabled>Lanjut ke Konfirmasi</button>`;
      body.querySelector('#pf-back').addEventListener('click', () => { st.step = 'pick'; render(); });
      const noEl = body.querySelector('#pf-no');
      const serverEl = body.querySelector('#pf-server');
      const nextBtn = body.querySelector('#pf-next');
      const denomsEl = body.querySelector('#pf-denoms');
      denomsEl.innerHTML = st.prod.denoms
        .map((d) => `<button class="amount-chip" data-denom="${d.code}">${KP.esc(d.label)}<br><small class="muted" style="font-weight:700">${KP.rupiah(d.price)}</small></button>`)
        .join('');
      denomsEl.querySelectorAll('[data-denom]').forEach((b) =>
        b.addEventListener('click', () => {
          denomsEl.querySelectorAll('[data-denom]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          st.denom = st.prod.denoms.find((d) => d.code === b.dataset.denom);
          check();
        })
      );
      const validNo = () => {
        const v = noEl.value.trim();
        if (isPhone) return /^08[0-9]{8,11}$/.test(v.replace(/\D/g, ''));
        if (isPln) return /^[0-9]{10,12}$/.test(v);
        return v.length >= 5;
      };
      const check = () => { nextBtn.disabled = !(validNo() && st.denom); };
      noEl.addEventListener('input', check);
      if (serverEl) serverEl.addEventListener('input', () => { st.server = serverEl.value.trim(); });
      nextBtn.addEventListener('click', () => {
        if (!validNo()) { setErr('no', isPhone ? 'Nomor HP tidak valid (format 08xxxxxxxxxx).' : isPln ? 'ID pelanggan harus 10–12 digit.' : 'ID minimal 5 karakter.'); return; }
        st.no = noEl.value.trim();
        if (isGame && st.server) st.no = `${st.no} (ZID ${st.server})`;
        st.step = 'confirm';
        render();
      });
      function setErr(f, msg) {
        const field = body.querySelector(`.field[data-f="${f}"]`);
        field.classList.add('has-err');
        field.querySelector('.field-err').textContent = msg;
      }
    }

    function renderConfirm() {
      const total = st.denom.price;
      const sisa = state.saldo - total;
      body.innerHTML = `
        <button class="link" id="pf-back">${icon('arrowLeft')} Kembali</button>
        <div class="receipt-box mt14" style="background:var(--paper)">
          <div class="od-row"><span>Produk</span><b>${KP.esc(st.prod.name)}</b></div>
          <div class="od-row"><span>Nominal</span><b>${KP.esc(st.denom.label)}</b></div>
          <div class="od-row"><span>${cat.code === 'pln' ? 'ID pelanggan' : 'Nomor / ID tujuan'}</span><b>${KP.esc(st.no)}</b></div>
          <div class="od-row"><span>Harga</span><b>${KP.rupiah(st.denom.price)}</b></div>
          <div class="od-row"><span>Biaya admin</span><b>Rp0</b></div>
          <div class="od-row total"><span>Total bayar</span><b style="color:var(--orange-600);font-size:15px">${KP.rupiah(total)}</b></div>
        </div>
        <p class="hint">Saldo setelah transaksi: <b class="num ${sisa < 0 ? 'match-bad' : ''}">${KP.rupiah(sisa)}</b> · diproses otomatis 24 jam.</p>
        <button class="btn btn-accent btn-lg mt14" id="pf-pay" ${sisa < 0 ? 'disabled' : ''}>
          ${sisa < 0 ? 'Saldo kurang — isi saldo dulu' : `Bayar Sekarang · ${KP.rupiah(total)}`}
        </button>
        ${sisa < 0 ? `<button class="btn btn-outline btn-lg mt8" id="pf-topup">Isi Saldo</button>` : ''}`;
      body.querySelector('#pf-back').addEventListener('click', () => { st.step = 'form'; render(); });
      const payBtn = body.querySelector('#pf-pay');
      payBtn.addEventListener('click', async () => {
        payBtn.disabled = true;
        payBtn.textContent = 'Memproses…';
        try {
          const { order, balance } = await KP.api('/orders', {
            method: 'POST',
            body: { mode: 'prabayar', productCode: st.prod.code, denomCode: st.denom.code, customerNo: st.no },
          });
          state.saldo = balance;
          document.getElementById('saldo').textContent = KP.rupiah(balance);
          renderSuccess(order);
        } catch (err) {
          KP.toast(err.message, 'error');
          payBtn.disabled = false;
          payBtn.textContent = `Bayar Sekarang · ${KP.rupiah(total)}`;
        }
      });
      const topup = body.querySelector('#pf-topup');
      if (topup) topup.addEventListener('click', () => { KP.sheet.close(); window.location.href = '/deposit'; });
    }

    function renderSuccess(order) {
      st.step = 'done';
      body.innerHTML = `
        <div class="receipt-hero">
          <div class="receipt-ring">${icon('success')}</div>
          <h3>Transaksi Berhasil</h3>
          <p>${KP.esc(order.productName)} untuk ${KP.esc(order.customerNo)}</p>
        </div>
        <div class="receipt-box">
          <div class="od-row"><span>No. referensi</span><b><span class="od-copy" data-copy="${KP.esc(order.ref)}">${KP.esc(order.ref)} ${icon('copy')}</span></b></div>
          <div class="od-row"><span>Waktu</span><b>${KP.fmtTime(order.createdAt)} WIB</b></div>
          <div class="od-row"><span>Nominal</span><b>${KP.rupiah(order.amount)}</b></div>
          <div class="od-row"><span>Biaya admin</span><b>${KP.rupiah(order.adminFee)}</b></div>
          <div class="od-row total"><span>Total</span><b>${KP.rupiah(order.total)}</b></div>
        </div>
        <p class="hint">Struk tersimpan di halaman Riwayat. ${KP.esc(order.note || '')}</p>
        <div class="flexrow mt14">
          <button class="btn btn-outline" id="pf-riwayat" style="flex:1">Lihat Riwayat</button>
          <button class="btn btn-accent" id="pf-done" style="flex:1">Selesai</button>
        </div>`;
      body.querySelectorAll('[data-copy]').forEach((el) =>
        el.addEventListener('click', () => KP.copy(el.dataset.copy))
      );
      body.querySelector('#pf-riwayat').addEventListener('click', () => (window.location.href = '/history'));
      body.querySelector('#pf-done').addEventListener('click', () => KP.sheet.close());
    }

    render();
  }

  // ============================================================
  // ALUR PASCABAYAR: nomor → cek tagihan → bayar → struk
  // ============================================================
  function openBillFlow(catCode) {
    const cat = catalog.billCategories.find((c) => c.code === catCode);
    if (!cat) return;
    let bill = null;

    const sheet = KP.sheet.open(
      `<div class="sheet-head">
         <h3>${KP.esc(cat.name)}</h3>
         <button class="iconbtn" data-sheet-close>${icon('close')}</button>
       </div>
       <div id="bf-body"></div>`
    );
    const body = sheet.querySelector('#bf-body');

    function renderForm() {
      bill = null;
      body.innerHTML = `
        <div class="field" data-f="no">
          <label for="bf-no">Nomor pelanggan</label>
          <div class="control"><input id="bf-no" inputmode="numeric" placeholder="${KP.esc(cat.hint || '')}" autocomplete="off"></div>
          <p class="hint">${KP.esc(cat.hint || '')} · biaya admin ${KP.rupiah(cat.adminFee)}</p>
          <p class="field-err"></p>
        </div>
        <button class="btn btn-primary btn-lg" id="bf-check">Cek Tagihan</button>`;
      const noEl = body.querySelector('#bf-no');
      const checkBtn = body.querySelector('#bf-check');
      checkBtn.addEventListener('click', async () => {
        const no = noEl.value.trim();
        if (!/^[0-9]{6,16}$/.test(no)) {
          const f = body.querySelector('.field[data-f="no"]');
          f.classList.add('has-err');
          f.querySelector('.field-err').textContent = 'Nomor pelanggan harus 6–16 digit angka.';
          return;
        }
        checkBtn.disabled = true;
        checkBtn.textContent = 'Mengecek tagihan…';
        try {
          const res = await KP.api('/bills/inquire', { method: 'POST', body: { category: cat.code, customerNo: no } });
          bill = res.bill;
          renderBill();
        } catch (err) {
          KP.toast(err.message, 'error');
          checkBtn.disabled = false;
          checkBtn.textContent = 'Cek Tagihan';
        }
      });
    }

    function renderBill() {
      body.innerHTML = `
        <button class="link" id="bf-back">${icon('arrowLeft')} Nomor lain</button>
        <div class="receipt-box mt14">
          <div class="od-row"><span>Nama pemilik</span><b>${KP.esc(bill.customerName)}</b></div>
          <div class="od-row"><span>Periode</span><b>${KP.esc(bill.period)}</b></div>
          ${bill.detail && bill.detail.tarif ? `<div class="od-row"><span>Daya / tarif</span><b>${KP.esc(bill.detail.tarif)}</b></div>` : ''}
          ${bill.detail && bill.detail.angsuranKe ? `<div class="od-row"><span>Angsuran</span><b>ke-${bill.detail.angsuranKe} dari ${bill.detail.dari}</b></div>` : ''}
          <div class="od-row"><span>Nilai tagihan</span><b>${KP.rupiah(bill.amount)}</b></div>
          <div class="od-row"><span>Biaya admin</span><b>${KP.rupiah(bill.adminFee)}</b></div>
          <div class="od-row total"><span>Total bayar</span><b style="color:var(--orange-600);font-size:15px">${KP.rupiah(bill.total)}</b></div>
          <div class="od-row"><span>Jatuh tempo</span><b>${KP.esc(bill.dueDate)}</b></div>
        </div>
        <p class="hint">Saldo setelah transaksi: <b class="num ${state.saldo - bill.total < 0 ? 'match-bad' : ''}">${KP.rupiah(state.saldo - bill.total)}</b></p>
        <button class="btn btn-accent btn-lg mt14" id="bf-pay" ${state.saldo < bill.total ? 'disabled' : ''}>
          ${state.saldo < bill.total ? 'Saldo kurang — isi saldo dulu' : `Bayar Sekarang · ${KP.rupiah(bill.total)}`}
        </button>
        ${state.saldo < bill.total ? `<button class="btn btn-outline btn-lg mt8" id="bf-topup">Isi Saldo</button>` : ''}`;
      body.querySelector('#bf-back').addEventListener('click', renderForm);
      const payBtn = body.querySelector('#bf-pay');
      payBtn.addEventListener('click', async () => {
        payBtn.disabled = true;
        payBtn.textContent = 'Memproses…';
        try {
          const { order, balance } = await KP.api('/orders', {
            method: 'POST',
            body: { mode: 'pascabayar', categoryCode: cat.code, customerNo: bill.customerNo, billRef: bill.ref },
          });
          state.saldo = balance;
          document.getElementById('saldo').textContent = KP.rupiah(balance);
          renderSuccess(order);
        } catch (err) {
          KP.toast(err.message, 'error');
          payBtn.disabled = false;
          payBtn.textContent = `Bayar Sekarang · ${KP.rupiah(bill.total)}`;
        }
      });
      const topup = body.querySelector('#bf-topup');
      if (topup) topup.addEventListener('click', () => { KP.sheet.close(); window.location.href = '/deposit'; });
    }

    function renderSuccess(order) {
      body.innerHTML = `
        <div class="receipt-hero">
          <div class="receipt-ring">${icon('success')}</div>
          <h3>Tagihan Terbayar</h3>
          <p>${KP.esc(order.productName)} — ${KP.esc(order.customerName || order.customerNo)}</p>
        </div>
        <div class="receipt-box">
          <div class="od-row"><span>No. referensi</span><b><span class="od-copy" data-copy="${KP.esc(order.ref)}">${KP.esc(order.ref)} ${icon('copy')}</span></b></div>
          <div class="od-row"><span>Periode</span><b>${KP.esc(order.period || '-')}</b></div>
          <div class="od-row"><span>Nilai tagihan</span><b>${KP.rupiah(order.amount)}</b></div>
          <div class="od-row"><span>Biaya admin</span><b>${KP.rupiah(order.adminFee)}</b></div>
          <div class="od-row total"><span>Total</span><b>${KP.rupiah(order.total)}</b></div>
        </div>
        <div class="flexrow mt14">
          <button class="btn btn-outline" id="bf-riwayat" style="flex:1">Lihat Riwayat</button>
          <button class="btn btn-accent" id="bf-done" style="flex:1">Selesai</button>
        </div>`;
      body.querySelectorAll('[data-copy]').forEach((el) => el.addEventListener('click', () => KP.copy(el.dataset.copy)));
      body.querySelector('#bf-riwayat').addEventListener('click', () => (window.location.href = '/history'));
      body.querySelector('#bf-done').addEventListener('click', () => KP.sheet.close());
    }

    renderForm();
  }
})();
