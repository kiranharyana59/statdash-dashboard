(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PRICES = { Starter: 999, Pro: 2499, Enterprise: 9999 };
  const PLANS = Object.keys(PRICES);
  const STATUSES = ['Paid', 'Pending', 'Cancelled'];
  const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayStr = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return fmt(d); };
  const toDate = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const showDate = (s) => toDate(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const orderNo = (id) => 'OR-' + (1000 + id);
  const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase();
  const nextId = (list) => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('statdash3.' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('statdash3.' + key, JSON.stringify(value)); } catch (e) {}
    }
  };

  const seedCustomers = () => [
    { id: 1, name: 'Aarav Sharma', email: 'aarav.sharma@example.in', city: 'Jaipur', plan: 'Pro', joined: dayStr(40) },
    { id: 2, name: 'Priya Nair', email: 'priya.nair@example.in', city: 'Kochi', plan: 'Starter', joined: dayStr(34) },
    { id: 3, name: 'Rohan Mehta', email: 'rohan.mehta@example.in', city: 'Mumbai', plan: 'Enterprise', joined: dayStr(28) },
    { id: 4, name: 'Ananya Iyer', email: 'ananya.iyer@example.in', city: 'Chennai', plan: 'Pro', joined: dayStr(21) },
    { id: 5, name: 'Vikram Singh', email: 'vikram.singh@example.in', city: 'Jodhpur', plan: 'Starter', joined: dayStr(15) },
    { id: 6, name: 'Sneha Patil', email: 'sneha.patil@example.in', city: 'Pune', plan: 'Pro', joined: dayStr(9) },
    { id: 7, name: 'Arjun Reddy', email: 'arjun.reddy@example.in', city: 'Hyderabad', plan: 'Enterprise', joined: dayStr(5) },
    { id: 8, name: 'Kavya Gupta', email: 'kavya.gupta@example.in', city: 'Delhi', plan: 'Starter', joined: dayStr(2) }
  ];

  const seedOrders = () => [
    [1, 'Pro', 'Paid', 6], [3, 'Enterprise', 'Paid', 6], [2, 'Starter', 'Paid', 5], [4, 'Pro', 'Paid', 4],
    [7, 'Enterprise', 'Pending', 3], [5, 'Starter', 'Paid', 3], [6, 'Pro', 'Paid', 2], [8, 'Starter', 'Pending', 1],
    [1, 'Starter', 'Cancelled', 1], [4, 'Enterprise', 'Paid', 0]
  ].map((o, i) => ({ id: i + 1, customerId: o[0], plan: o[1], amount: PRICES[o[1]], status: o[2], date: dayStr(o[3]) }));

  let customers = store.get('customers', null) || seedCustomers();
  let orders = store.get('orders', null) || seedOrders();
  const ui = { view: 'dashboard', cq: '', cplan: '', csort: 'new', oq: '', ostatus: '' };

  const save = () => { store.set('customers', customers); store.set('orders', orders); };
  const customerName = (id) => { const c = customers.find((x) => x.id === id); return c ? c.name : 'Deleted customer'; };

  const toastEl = $('toast');
  let toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
  }

  let lineChart = null;
  let pieChart = null;

  function initCharts() {
    if (typeof Chart === 'undefined' || lineChart) return;
    lineChart = new Chart($('lineChart').getContext('2d'), {
      type: 'line',
      data: { labels: [], datasets: [{ label: 'Revenue', data: [], borderColor: '#4f7df3', backgroundColor: 'rgba(79, 125, 243, 0.08)', borderWidth: 2.5, tension: 0.25, pointRadius: 3, pointBackgroundColor: '#4f7df3', fill: true }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0b1e33', callbacks: { label: (c) => ' ' + inr(c.parsed.y) } } },
        scales: {
          y: { beginAtZero: true, grid: { color: '#e6edf6' }, ticks: { font: { size: 10 }, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });
    pieChart = new Chart($('pieChart').getContext('2d'), {
      type: 'doughnut',
      data: { labels: PLANS, datasets: [{ data: [0, 0, 0], backgroundColor: ['#a5bff5', '#4f7df3', '#f0a24b'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, color: '#2b4058' } } } }
    });
  }

  function updateCharts() {
    if (!lineChart) return;
    const labels = [];
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const ds = dayStr(i);
      labels.push(toDate(ds).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
      data.push(orders.filter((o) => o.status === 'Paid' && o.date === ds).reduce((s, o) => s + o.amount, 0));
    }
    lineChart.data.labels = labels;
    lineChart.data.datasets[0].data = data;
    lineChart.update();
    pieChart.data.datasets[0].data = PLANS.map((p) => customers.filter((c) => c.plan === p).length);
    pieChart.update();
  }

  function renderDashboard() {
    const paid = orders.filter((o) => o.status === 'Paid');
    const pending = orders.filter((o) => o.status === 'Pending');
    const cards = [
      ['Revenue', inr(paid.reduce((s, o) => s + o.amount, 0)), paid.length + ' paid orders', 'fa-rupee-sign'],
      ['Customers', customers.length, customers.filter((c) => c.plan !== 'Starter').length + ' on Pro or Enterprise', 'fa-users'],
      ['Orders', orders.length, orders.filter((o) => o.status === 'Cancelled').length + ' cancelled', 'fa-shopping-bag'],
      ['Pending', pending.length, inr(pending.reduce((s, o) => s + o.amount, 0)) + ' awaiting payment', 'fa-clock']
    ];
    $('kpis').innerHTML = cards.map((c) =>
      '<div class="kpi"><div class="top"><span>' + c[0] + '</span><i class="fas ' + c[3] + '"></i></div><div class="value">' + c[1] + '</div><div class="note">' + esc(c[2]) + '</div></div>'
    ).join('');

    const recentO = orders.slice().sort((a, b) => b.id - a.id).slice(0, 5);
    $('recentOrders').innerHTML = recentO.length ? recentO.map((o) =>
      '<div class="row-item"><span class="mini-avatar">' + esc(initials(customerName(o.customerId))) + '</span><div class="info"><div class="primary">' + orderNo(o.id) + ' · ' + esc(o.plan) + '</div><div class="secondary">' + esc(customerName(o.customerId)) + ' · ' + inr(o.amount) + '</div></div><span class="pill st-' + o.status.toLowerCase() + '">' + o.status + '</span></div>'
    ).join('') : '<div class="empty">No orders yet</div>';

    const recentC = customers.slice().sort((a, b) => b.id - a.id).slice(0, 5);
    $('recentCustomers').innerHTML = recentC.length ? recentC.map((c) =>
      '<div class="row-item"><span class="mini-avatar">' + esc(initials(c.name)) + '</span><div class="info"><div class="primary">' + esc(c.name) + '</div><div class="secondary">' + esc(c.city) + ' · ' + c.plan + '</div></div><div class="time">' + showDate(c.joined) + '</div></div>'
    ).join('') : '<div class="empty">No customers yet</div>';

    updateCharts();
  }

  function filteredCustomers() {
    const q = ui.cq.trim().toLowerCase();
    const list = customers.filter((c) => (!ui.cplan || c.plan === ui.cplan) && (!q || (c.name + ' ' + c.email + ' ' + c.city).toLowerCase().includes(q)));
    list.sort((a, b) => ui.csort === 'name' ? a.name.localeCompare(b.name) : ui.csort === 'old' ? a.id - b.id : b.id - a.id);
    return list;
  }

  function renderCustomers() {
    const list = filteredCustomers();
    $('custBody').innerHTML = list.length ? list.map((c) =>
      '<tr><td><div class="who"><span class="mini-avatar">' + esc(initials(c.name)) + '</span><span><strong>' + esc(c.name) + '</strong><small>' + esc(c.email) + '</small></span></div></td>' +
      '<td>' + esc(c.city) + '</td><td><span class="pill plan-' + c.plan.toLowerCase() + '">' + c.plan + '</span></td>' +
      '<td>' + orders.filter((o) => o.customerId === c.id).length + '</td><td>' + showDate(c.joined) + '</td>' +
      '<td class="actions"><button type="button" class="icon-act" data-action="edit-customer" data-id="' + c.id + '" aria-label="Edit ' + esc(c.name) + '"><i class="fas fa-pen"></i></button>' +
      '<button type="button" class="icon-act del" data-action="delete-customer" data-id="' + c.id + '" aria-label="Delete ' + esc(c.name) + '"><i class="fas fa-trash"></i></button></td></tr>'
    ).join('') : '<tr><td colspan="6" class="empty">No customers found</td></tr>';
    $('custCount').textContent = 'Showing ' + list.length + ' of ' + customers.length + ' customers';
  }

  function filteredOrders() {
    const q = ui.oq.trim().toLowerCase();
    return orders.filter((o) => (!ui.ostatus || o.status === ui.ostatus) && (!q || (orderNo(o.id) + ' ' + customerName(o.customerId)).toLowerCase().includes(q))).sort((a, b) => b.id - a.id);
  }

  function renderOrders() {
    const list = filteredOrders();
    $('ordBody').innerHTML = list.length ? list.map((o) =>
      '<tr><td><strong>' + orderNo(o.id) + '</strong></td><td>' + esc(customerName(o.customerId)) + '</td>' +
      '<td><span class="pill plan-' + o.plan.toLowerCase() + '">' + o.plan + '</span></td><td>' + inr(o.amount) + '</td><td>' + showDate(o.date) + '</td>' +
      '<td><select class="status-select st-' + o.status.toLowerCase() + '" data-id="' + o.id + '" aria-label="Status of ' + orderNo(o.id) + '">' +
      STATUSES.map((s) => '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></td>' +
      '<td class="actions"><button type="button" class="icon-act del" data-action="delete-order" data-id="' + o.id + '" aria-label="Delete ' + orderNo(o.id) + '"><i class="fas fa-trash"></i></button></td></tr>'
    ).join('') : '<tr><td colspan="7" class="empty">No orders found</td></tr>';
    $('ordCount').textContent = 'Showing ' + list.length + ' of ' + orders.length + ' orders';
  }

  function renderAll() {
    renderDashboard();
    renderCustomers();
    renderOrders();
  }

  function setView(name) {
    ui.view = name;
    ['dashboard', 'customers', 'orders'].forEach((v) => $('view-' + v).classList.toggle('hidden', v !== name));
    document.querySelectorAll('.sidebar [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
    renderAll();
    window.scrollTo(0, 0);
  }

  const modal = $('modal');
  let lastFocus = null;

  function openModal(title, html, onReady) {
    lastFocus = document.activeElement;
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = html;
    modal.classList.remove('hidden');
    if (onReady) onReady($('modalBody'));
    const first = $('modalBody').querySelector('input, select');
    if (first) first.focus();
  }

  function closeModal() {
    if (modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    $('modalBody').innerHTML = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  const planOptions = (selected) => PLANS.map((p) => '<option' + (p === selected ? ' selected' : '') + '>' + p + '</option>').join('');

  function openCustomer(id) {
    const c = id ? customers.find((x) => x.id === id) : null;
    openModal(c ? 'Edit customer' : 'Add customer',
      '<form id="custForm" novalidate>' +
      '<label class="field"><span>Full name</span><input id="cfName" type="text" maxlength="60" autocomplete="off"></label>' +
      '<label class="field"><span>Email</span><input id="cfEmail" type="email" maxlength="80" placeholder="name@example.com" autocomplete="off"></label>' +
      '<label class="field"><span>City</span><input id="cfCity" type="text" maxlength="40" autocomplete="off"></label>' +
      '<label class="field"><span>Plan</span><select id="cfPlan">' + planOptions(c ? c.plan : 'Starter') + '</select></label>' +
      '<p class="form-error" id="cfError" role="alert"></p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">' + (c ? 'Save changes' : 'Add customer') + '</button></div></form>',
      (body) => {
        if (c) {
          body.querySelector('#cfName').value = c.name;
          body.querySelector('#cfEmail').value = c.email;
          body.querySelector('#cfCity').value = c.city;
        }
        body.querySelector('#custForm').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const name = body.querySelector('#cfName').value.trim();
          const email = body.querySelector('#cfEmail').value.trim();
          const city = body.querySelector('#cfCity').value.trim();
          const plan = body.querySelector('#cfPlan').value;
          const err = body.querySelector('#cfError');
          if (name.length < 2) { err.textContent = 'Enter the full name.'; return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Enter a valid email like name@example.com.'; return; }
          if (customers.some((x) => x.email.toLowerCase() === email.toLowerCase() && (!c || x.id !== c.id))) { err.textContent = 'A customer with this email already exists.'; return; }
          if (!city) { err.textContent = 'Enter the city.'; return; }
          if (c) {
            c.name = name; c.email = email; c.city = city; c.plan = plan;
          } else {
            customers.push({ id: nextId(customers), name: name, email: email, city: city, plan: plan, joined: fmt(new Date()) });
          }
          save();
          closeModal();
          renderAll();
          toast(c ? 'Customer updated' : name + ' added');
        });
      });
  }

  function openOrder() {
    if (!customers.length) { toast('Add a customer first'); return; }
    openModal('New order',
      '<form id="ordForm" novalidate>' +
      '<label class="field"><span>Customer</span><select id="ofCustomer">' + customers.map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Plan</span><select id="ofPlan">' + planOptions(customers[0].plan) + '</select></label>' +
      '<div class="amount-line"><span>Amount</span><strong id="ofAmount"></strong></div>' +
      '<label class="field"><span>Status</span><select id="ofStatus">' + STATUSES.map((s) => '<option' + (s === 'Pending' ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Date</span><input id="ofDate" type="date"></label>' +
      '<p class="form-error" id="ofError" role="alert"></p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">Create order</button></div></form>',
      (body) => {
        const cust = body.querySelector('#ofCustomer');
        const plan = body.querySelector('#ofPlan');
        const date = body.querySelector('#ofDate');
        const showAmount = () => { body.querySelector('#ofAmount').textContent = inr(PRICES[plan.value]); };
        date.value = fmt(new Date());
        date.max = fmt(new Date());
        showAmount();
        plan.addEventListener('change', showAmount);
        cust.addEventListener('change', () => {
          const c = customers.find((x) => x.id === Number(cust.value));
          if (c) { plan.value = c.plan; showAmount(); }
        });
        body.querySelector('#ordForm').addEventListener('submit', (ev) => {
          ev.preventDefault();
          if (!date.value) { body.querySelector('#ofError').textContent = 'Choose a date.'; return; }
          const order = { id: nextId(orders), customerId: Number(cust.value), plan: plan.value, amount: PRICES[plan.value], status: body.querySelector('#ofStatus').value, date: date.value };
          orders.push(order);
          save();
          closeModal();
          renderAll();
          toast(orderNo(order.id) + ' created');
        });
      });
  }

  function deleteCustomer(id) {
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    const count = orders.filter((o) => o.customerId === id).length;
    if (!confirm('Delete ' + c.name + (count ? ' and their ' + count + ' order(s)' : '') + '?')) return;
    customers = customers.filter((x) => x.id !== id);
    orders = orders.filter((o) => o.customerId !== id);
    save();
    renderAll();
    toast(c.name + ' deleted');
  }

  function deleteOrder(id) {
    if (!confirm('Delete order ' + orderNo(id) + '?')) return;
    orders = orders.filter((o) => o.id !== id);
    save();
    renderAll();
    toast(orderNo(id) + ' deleted');
  }

  function download(filename, rows) {
    const safe = (v) => { const s = String(v); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    const csv = rows.map((r) => r.map((v) => '"' + safe(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function exportCustomers() {
    const list = filteredCustomers();
    download('customers.csv', [['Name', 'Email', 'City', 'Plan', 'Orders', 'Joined']].concat(
      list.map((c) => [c.name, c.email, c.city, c.plan, orders.filter((o) => o.customerId === c.id).length, c.joined])));
    toast(list.length + ' customers exported');
  }

  function exportOrders() {
    const list = filteredOrders();
    download('orders.csv', [['Order', 'Customer', 'Plan', 'Amount (INR)', 'Status', 'Date']].concat(
      list.map((o) => [orderNo(o.id), customerName(o.customerId), o.plan, o.amount, o.status, o.date])));
    toast(list.length + ' orders exported');
  }

  function enterApp() {
    $('login').classList.add('hidden');
    $('app').classList.remove('hidden');
    initCharts();
    setView(ui.view);
  }

  function logout() {
    store.set('session', false);
    closeModal();
    $('app').classList.add('hidden');
    $('login').classList.remove('hidden');
    $('lgPass').value = '';
    $('lgPass').focus();
  }

  $('loginForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const ok = $('lgEmail').value.trim().toLowerCase() === 'admin@statdash.in' && $('lgPass').value === 'admin123';
    $('lgError').textContent = ok ? '' : 'Incorrect email or password.';
    if (ok) {
      store.set('session', true);
      enterApp();
      toast('Welcome back, Meera');
    }
  });

  $('custSearch').addEventListener('input', (e) => { ui.cq = e.target.value; renderCustomers(); });
  $('custPlan').addEventListener('change', (e) => { ui.cplan = e.target.value; renderCustomers(); });
  $('custSort').addEventListener('change', (e) => { ui.csort = e.target.value; renderCustomers(); });
  $('ordSearch').addEventListener('input', (e) => { ui.oq = e.target.value; renderOrders(); });
  $('ordStatus').addEventListener('change', (e) => { ui.ostatus = e.target.value; renderOrders(); });

  $('ordBody').addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-id]');
    if (!sel) return;
    const order = orders.find((o) => o.id === Number(sel.dataset.id));
    if (!order) return;
    order.status = sel.value;
    save();
    renderAll();
    toast(orderNo(order.id) + ' marked ' + order.status);
  });

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t === modal) { closeModal(); return; }
    const nav = t.closest('[data-view]');
    if (nav) { setView(nav.dataset.view); return; }
    const el = t.closest('[data-action]');
    if (!el) return;
    const id = Number(el.dataset.id);
    switch (el.dataset.action) {
      case 'add-customer': openCustomer(); break;
      case 'edit-customer': openCustomer(id); break;
      case 'delete-customer': deleteCustomer(id); break;
      case 'add-order': openOrder(); break;
      case 'delete-order': deleteOrder(id); break;
      case 'export-customers': exportCustomers(); break;
      case 'export-orders': exportOrders(); break;
      case 'close-modal': closeModal(); break;
      case 'logout': logout(); break;
      case 'reset':
        if (confirm('Reset all customers and orders to the demo data?')) {
          customers = seedCustomers();
          orders = seedOrders();
          save();
          renderAll();
          toast('Demo data restored');
        }
        break;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  if (store.get('session', false)) enterApp();
})();
