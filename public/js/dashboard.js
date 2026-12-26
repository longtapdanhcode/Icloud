(() => {
  const $ = id => document.getElementById(id);
  const number = n => Number(n).toLocaleString('vi-VN');
  const formatDate = day => day.split('-').reverse().slice(0, 2).join('/');
  const periodButtons = document.querySelectorAll('[data-days]');
  let chart;
  const chartButtons = document.querySelectorAll('[data-chart]');
  let period = 1;
  const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  let selectedDate = '';
  let chartType = 'doughnut';
  let movements;
  let movementRequest;

  function node(tag, className, value) {
    const el = document.createElement(tag);
    el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }

  function renderAlerts(products) {
    const list = $('alerts');
    list.replaceChildren();
    if (!products.length) list.textContent = 'Chưa có sản phẩm chạm mức tồn tối thiểu.';
    for (const p of products.slice(0, 5)) {
      const link = node('a', 'alert-item');
      link.href = '/product-form.html?mode=edit&id=' + p.id;
      const label = node('div', 'dash-product');
      label.append(node('strong', '', p.name), node('small', '', p.sku));
      const stock = node('span', 'alert-stock');
      stock.append(node('b', p.quantity ? 'stock-warning' : 'text-danger', number(p.quantity)),
        ' / ' + number(p.min_stock));
      if (p.image_url) {
        const photo = node('img', 'alert-photo');
        photo.alt = '';
        photo.addEventListener('error', () => photo.remove());
        photo.src = p.image_url;
        link.append(photo);
      }
      link.append(label, stock);
      list.append(link);
    }
  }

  function renderRecent(rows) {
    const list = $('recentList');
    list.replaceChildren();
    if (!rows.length) list.textContent = 'Chưa có giao dịch.';
    for (const row of rows) {
      const link = node('a', 'activity-row');
      link.href = '/stock-transactions.html?detail=' + row.id;
      const incoming = row.type === 'IN';
      const count = row.items.reduce((sum, item) => sum + item.quantity, 0);
      const type = node('span', incoming ? 'activity-in' : 'activity-out', incoming ? 'Nhập kho' : 'Xuất kho');
      const label = node('span', 'dash-product');
      label.append(node('strong', '', row.supplier_name || row.note || 'Xuất kho'),
        node('small', '', 'Phiếu #' + row.id + ' · ' + (row.created_by_name || '')));
      const time = new Date(row.created_at).toLocaleString('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
      });
      link.append(type, label, node('b', 'activity-qty', (incoming ? '+' : '−') + number(count)),
        node('time', '', time), node('i', 'bi bi-chevron-right'));
      list.append(link);
    }
  }

  function draw(rows) {
    const sum = key => rows.reduce((total, row) => total + row[key], 0);
    const incoming = sum('incoming');
    const outgoing = sum('outgoing');
    const total = incoming + outgoing;
    const round = chartType === 'doughnut';
    const hourly = period === 1;
    const label = row => hourly ? String(row.hour).padStart(2, '0') + ':00' : formatDate(row.day);
    const share = n => round && total ? ' (' + (n / total).toLocaleString('vi-VN', { style: 'percent', maximumFractionDigits: 1 }) + ')' : '';
    $('countIn').textContent = number(incoming) + share(incoming);
    $('countOut').textContent = number(outgoing) + share(outgoing);
    $('countTotal').textContent = number(total);
    $('detailLabel').textContent = hourly ? 'Số lượng từng giờ' : 'Số lượng từng ngày';
    $('bucketLabel').textContent = hourly ? 'Giờ' : 'Ngày';
    const body = $('dailyRows');
    body.replaceChildren();
    for (const row of rows) {
      const tr = body.insertRow();
      for (const value of [label(row), number(row.incoming), number(row.outgoing)]) {
        tr.insertCell().textContent = value;
      }
    }
    $('dailyDetails').hidden = false;
    const message = $('chartMessage');
    const canvas = $('transactionChart');
    chart?.destroy();
    canvas.hidden = !window.Chart || !rows.some(r => r.incoming || r.outgoing);
    $('chartCenter').hidden = !round || canvas.hidden;
    canvas.setAttribute('aria-label', (round ? 'Tỷ lệ nhập và xuất' : 'Lượng nhập và xuất theo ' + (hourly ? 'giờ' : 'ngày')) +
      (hourly ? ' ngày ' + $('movementDate').value.split('-').reverse().join('/') : ' trong ' + period + ' ngày'));
    message.hidden = !canvas.hidden;
    if (canvas.hidden) {
      message.textContent = total ? 'Xem số liệu ở bảng bên dưới.' :
        hourly ? 'Không có giao dịch trong ngày này.' : 'Chưa phát sinh nhập, xuất trong kỳ này.';
      return;
    }
    if (round) {
      chart = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: ['Nhập', 'Xuất'],
          datasets: [{ data: [incoming, outgoing], backgroundColor: ['#2563eb', '#0d9488'], borderWidth: 2 }],
        },
        options: {
          animation: false, maintainAspectRatio: false, locale: 'vi-VN', cutout: '70%',
          plugins: { legend: { display: false } },
        },
      });
      return;
    }
    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: rows.map(label),
        datasets: [
          { label: 'Nhập', data: rows.map(row => row.incoming), backgroundColor: '#2563eb' },
          { label: 'Xuất', data: rows.map(row => row.outgoing), backgroundColor: '#0d9488' },
        ],
      },
      options: {
        animation: false, maintainAspectRatio: false, locale: 'vi-VN',
        datasets: { bar: { borderRadius: 3, maxBarThickness: 26 } },
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0, maxTicksLimit: 7 } },
          y: { beginAtZero: true, border: { display: false }, grid: { color: '#edf1f6' },
            ticks: { precision: 0, maxTicksLimit: 6 } },
        },
      },
    });
  }

  async function reloadChart() {
    movementRequest?.abort();
    movementRequest = new AbortController();
    const { signal } = movementRequest;
    movements = null;
    const today = todayVN();
    $('movementDay').hidden = period !== 1;
    $('movementDate').max = today;
    $('movementDate').value = selectedDate || today;
    $('movementToday').disabled = !selectedDate;
    $('chartCenter').hidden = true;
    for (const btn of periodButtons) btn.setAttribute('aria-pressed', Number(btn.dataset.days) === period);
    $('countIn').textContent = $('countOut').textContent = '…';
    $('dailyDetails').hidden = $('transactionChart').hidden = true;
    $('chartMessage').hidden = false;
    $('chartMessage').textContent = 'Đang tải…';
    try {
      const query = new URLSearchParams({ days: period });
      if (period === 1 && selectedDate) query.set('date', selectedDate);
      const res = await Api.request('/api/dashboard/movements?' + query, { signal });
      if (signal.aborted) return;
      movements = res.data;
      draw(movements);
    } catch (err) {
      if (signal.aborted || err.name === 'AbortError') return;
      $('countIn').textContent = $('countOut').textContent = '…';
      $('chartMessage').textContent = 'Chưa tải được biểu đồ. Hãy làm mới dữ liệu.';
    }
  }

  async function refresh() {
    $('btnRefreshDashboard').disabled = true;
    $('dashboardAlert').hidden = true;
    try {
      const [summary, alerts, recent] = await Promise.all([
        Api.request('/api/dashboard/summary'), Api.request('/api/dashboard/low-stock'),
        Api.request('/api/stock-transactions?limit=5'),
      ]);
      const s = summary.data;
      $('productTotal').textContent = number(s.total_products);
      $('qtyTotal').textContent = number(s.total_quantity);
      $('stockValue').textContent = number(s.total_inventory_value) + ' ₫';
      $('alertTotal').textContent = number(s.low_stock_count);
      renderAlerts(alerts.data);
      renderRecent(recent.data);
      $('lastUpdated').textContent = 'Cập nhật lúc ' + new Date().toLocaleTimeString('vi-VN');
      $('dashboardContent').hidden = false;
      await reloadChart();
    } catch (err) {
      $('dashboardAlert').textContent = err.message || 'Không tải được dữ liệu kho.';
      $('dashboardAlert').hidden = false;
    } finally {
      $('dashboardLoading').hidden = true;
      $('btnRefreshDashboard').disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await Api.requireLogin({ roles: ['ADMIN', 'STAFF'] }).catch(() => null);
    if (!user) return;
    Layout.render({ active: 'dashboard', user });
    $('btnRefreshDashboard').addEventListener('click', refresh);
    const dateInput = $('movementDate');
    dateInput.addEventListener('focus', () => { dateInput.max = todayVN(); });
    dateInput.addEventListener('change', () => {
      const today = todayVN();
      dateInput.max = today;
      if (!dateInput.reportValidity()) {
        dateInput.value = selectedDate || today;
        return;
      }
      selectedDate = dateInput.value === today ? '' : dateInput.value;
      reloadChart();
    });
    $('movementToday').addEventListener('click', () => {
      selectedDate = '';
      reloadChart();
    });
    for (const btn of chartButtons) btn.addEventListener('click', () => {
      chartType = btn.dataset.chart;
      for (const button of chartButtons) button.setAttribute('aria-pressed', button === btn);
      if (movements) draw(movements);
    });
    for (const btn of periodButtons) btn.addEventListener('click', () => {
      period = Number(btn.dataset.days);
      chartType = period === 1 ? 'doughnut' : 'bar';
      for (const button of chartButtons) button.setAttribute('aria-pressed', button.dataset.chart === chartType);
      reloadChart();
    });
    await refresh();
  });
})();
