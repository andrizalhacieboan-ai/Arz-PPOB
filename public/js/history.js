'use strict';
// KilatPay — halaman riwayat prabayar & pascabayar.
(function () {
  const state = { type: 'prabayar', status: 'all', q: '', orders: [] };

  window.addEventListener('kp:ready', (e) => {
    if (e.detail.page !== 'history') return;
    bind();
    load();
  });

  function bind() {
    document.querySelectorAll('#seg .segbtn').forEach((btn) =>
      btn.addEventListener('click', () => {
        document.querySelectorAll('#seg .segbtn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.type = btn.dataset.type;
        load();
      })
    );
    document.querySelectorAll('#status-chips .chip').forEach((chip) =>
      chip.addEventListener('click', () => {
        document.querySelectorAll('#status-chips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.status = chip.dataset.status;
        paint();
      })
    );
    document.getElementById('q').addEventListener('input', (ev) => {
      state.q = ev.target.value.toLowerCase();
      paint();
    });
    document.getElementById('btn-refresh').addEventListener('click', () => load());
  }

  async function load() {
    const list = document.getElementById('list');
    list.innerHTML = `<div class="sk" style="height:68px"></div><div class="sk" style="height:68px"></div><div class="sk" style="height:68px"></div>`;
    document.getElementById('count').textContent = 'Memuat…';
    try {
      const { orders } = await KP.api(`/orders?type=${state.type}`);
      state.orders = orders;
      paint();
    } catch (err) {
      list.innerHTML = `<div class="empty">${icon('warning')}<h4>Gagal memuat</h4><p>${KP.esc(err.message)}</p></div>`;
      document.getElementById('count').textContent = '';
    }
  }

  const STATUS_LABEL = { success: 'Sukses', pending: 'Menunggu', failed: 'Gagal', expired: 'Kedaluwarsa' };

  function paint() {
    const all = state.orders;
    let list = all;
    if (state.status !== 'all') list = list.filter((o) => o.status === state.status);
    if (state.q) {
      list = list.filter((o) =>
        [o.productName, o.customerNo, o.ref, o.customerName || ''].join(' ').toLowerCase().includes(state.q)
      );
    }

    const countEl = document.getElementById('count');
    countEl.textContent =
      all.length === 0
        ? `Belum ada transaksi ${state.type}.`
        : `${all.length} transaksi ${state.type} · ${all.filter((o) => o.status === 'success').length} sukses`;

    const listEl = document.getElementById('list');
    if (!list.length) {
      listEl.innerHTML = `<div class="empty">${icon('history')}<h4>Tidak ada transaksi</h4><p>${
        state.q || state.status !== 'all' ? 'Coba ubah kata kunci atau filter status.' : 'Transaksi kamu akan muncul di sini.'
      }</p></div>`;
      return;
    }

    // Kelompokkan per hari
    const groups = new Map();
    list.forEach((o) => {
      const key = KP.dayLabel(o.createdAt);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    });

    const initialsOf = (o) => {
      const words = o.productName.replace(/[^A-Za-z0-9\s]/g, '').split(/\s+/);
      return (words[0] || 'T').slice(0, 1).toUpperCase();
    };
    const tintOf = (o) =>
      o.status === 'failed' ? 'bad' : o.status === 'pending' ? 'warn' : ['blue', 'orange', 'ink'][(o.ref || 'x').length % 3];
    const tintClass = { blue: 'tint-blue', orange: 'tint-orange', ink: 'tint-ink', warn: 'tint-orange', bad: 'tint-ink' };

    listEl.innerHTML = [...groups.entries()]
      .map(
        ([day, items]) => `
        <div class="group-label">${day}</div>
        ${items
          .map(
            (o) => `
        <div class="order-item" data-id="${o.id}">
          <button class="order-main" data-toggle>
            <span class="order-av ${tintClass[tintOf(o)]}">${initialsOf(o)}</span>
            <span class="order-mid">
              <h4>${KP.esc(o.productName)}</h4>
              <p>${KP.esc(o.customerNo)}${o.customerName ? ' · ' + KP.esc(o.customerName) : ''}</p>
            </span>
            <span class="order-right">
              <b class="num ${o.status === 'failed' ? 'muted' : ''}">${o.status === 'failed' ? '-' : KP.rupiah(o.total)}</b>
              <span class="badge ${o.status}">${STATUS_LABEL[o.status] || o.status}</span>
            </span>
            <span class="chev">${icon('chevronRight')}</span>
          </button>
          <div class="order-body"><div>
            <div class="order-detail">
              <div class="od-row"><span>No. referensi</span><b><span class="od-copy" data-copy="${KP.esc(o.ref)}">${KP.esc(o.ref)} ${icon('copy')}</span></b></div>
              <div class="od-row"><span>Waktu</span><b>${KP.fmtTime(o.createdAt)} WIB</b></div>
              <div class="od-row"><span>Layanan</span><b>${KP.esc(o.categoryName)}</b></div>
              <div class="od-row"><span>${o.mode === 'pascabayar' ? 'Nomor pelanggan' : 'Nomor / ID tujuan'}</span><b>${KP.esc(o.customerNo)}</b></div>
              ${o.customerName ? `<div class="od-row"><span>Nama pemilik</span><b>${KP.esc(o.customerName)}</b></div>` : ''}
              ${o.period ? `<div class="od-row"><span>Periode</span><b>${KP.esc(o.period)}</b></div>` : ''}
              ${o.denomLabel ? `<div class="od-row"><span>Nominal</span><b>${KP.esc(o.denomLabel)}</b></div>` : ''}
              <div class="od-row"><span>Harga</span><b>${KP.rupiah(o.amount)}</b></div>
              <div class="od-row"><span>Biaya admin</span><b>${KP.rupiah(o.adminFee)}</b></div>
              <div class="od-row total"><span>Total</span><b>${KP.rupiah(o.total)}</b></div>
              ${o.note ? `<div class="od-row"><span>Keterangan</span><b class="${o.status === 'failed' ? 'bad' : ''}">${KP.esc(o.note)}</b></div>` : ''}
            </div>
          </div></div>
        </div>`
          )
          .join('')}`
      )
      .join('');

    listEl.querySelectorAll('[data-toggle]').forEach((btn) =>
      btn.addEventListener('click', () => btn.closest('.order-item').classList.toggle('open'))
    );
    listEl.querySelectorAll('[data-copy]').forEach((el) =>
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        KP.copy(el.dataset.copy);
      })
    );
  }
})();
