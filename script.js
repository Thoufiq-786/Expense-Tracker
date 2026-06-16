/* ============================================
   FinFlow — Premium Expense Tracker
   script.js
   ============================================ */

'use strict';

// ===================== CONSTANTS =====================
const STORAGE_KEYS = {
  TRANSACTIONS: 'finflow_transactions',
  THEME: 'finflow_theme',
  BUDGET: 'finflow_budget',
  CURRENCY: 'finflow_currency',
};

const CATEGORY_EMOJI = {
  Food: '🍔', Travel: '✈️', Shopping: '🛍️', Bills: '📄',
  Entertainment: '🎬', Health: '💊', Education: '📚',
  Salary: '💼', Investment: '📈', Others: '📦',
};

const CATEGORY_COLORS = [
  '#F97316', '#3B82F6', '#A855F7', '#EAB308',
  '#EC4899', '#22C55E', '#38BDF8', '#10B981',
  '#8B5CF6', '#94A3B8',
];

const CAT_BADGE_MAP = {
  Food: 'badge-yellow', Travel: 'badge-blue', Shopping: 'badge-blue',
  Bills: 'badge-yellow', Entertainment: 'badge-blue', Health: 'badge-green',
  Education: 'badge-blue', Salary: 'badge-green', Investment: 'badge-blue',
  Others: 'badge-gray',
};

const CAT_CSS_MAP = {
  Food: 'cat-food', Travel: 'cat-travel', Shopping: 'cat-shopping',
  Bills: 'cat-bills', Entertainment: 'cat-entertainment', Health: 'cat-health',
  Education: 'cat-education', Salary: 'cat-salary', Investment: 'cat-investment',
  Others: 'cat-others',
};

const SAMPLE_DATA = [
  { type: 'income', amount: 75000, category: 'Salary', description: 'Monthly Salary', date: thisMonth(1) },
  { type: 'income', amount: 15000, category: 'Investment', description: 'Mutual Fund Return', date: thisMonth(3) },
  { type: 'expense', amount: 3200, category: 'Food', description: 'Grocery & Dining', date: thisMonth(4) },
  { type: 'expense', amount: 1800, category: 'Travel', description: 'Uber & Metro', date: thisMonth(5) },
  { type: 'expense', amount: 4500, category: 'Shopping', description: 'Clothing — Amazon', date: thisMonth(6) },
  { type: 'expense', amount: 2800, category: 'Bills', description: 'Electricity & Internet', date: thisMonth(7) },
  { type: 'expense', amount: 800, category: 'Entertainment', description: 'Netflix & Spotify', date: thisMonth(8) },
  { type: 'expense', amount: 1500, category: 'Health', description: 'Gym Membership', date: thisMonth(10) },
  { type: 'expense', amount: 3000, category: 'Education', description: 'Online Course', date: thisMonth(12) },
  { type: 'income', amount: 8000, category: 'Others', description: 'Freelance Payment', date: thisMonth(14) },
  { type: 'expense', amount: 950, category: 'Food', description: 'Weekend Brunch', date: thisMonth(15) },
  { type: 'expense', amount: 12000, category: 'Shopping', description: 'New Headphones', date: thisMonth(16) },
  { type: 'expense', amount: 2200, category: 'Bills', description: 'Rent Extras', date: thisMonth(18) },
  { type: 'expense', amount: 600, category: 'Entertainment', description: 'Movie Night', date: thisMonth(20) },
];

function thisMonth(day) {
  const d = new Date();
  d.setDate(day);
  return d.toISOString().split('T')[0];
}

// ===================== STATE =====================
let state = {
  transactions: [],
  budget: {},
  currency: '₹',
  theme: 'light',
  currentPage: 'dashboard',
  transPage: 1,
  transPerPage: 10,
  sortCol: 'date',
  sortDir: 'desc',
  filters: { search: '', type: '', category: '', date: '' },
  period: 'monthly',
  editId: null,
  deleteId: null,
  charts: {},
};

// ===================== INIT =====================
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  initUI();
  initCharts();
  renderAll();
  setupEventListeners();
});

function loadFromStorage() {
  const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
  state.transactions = raw ? JSON.parse(raw) : [];
  state.budget = JSON.parse(localStorage.getItem(STORAGE_KEYS.BUDGET) || '{}');
  state.currency = localStorage.getItem(STORAGE_KEYS.CURRENCY) || '₹';
  state.theme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(state.transactions));
}
function saveBudget() { localStorage.setItem(STORAGE_KEYS.BUDGET, JSON.stringify(state.budget)); }
function saveCurrency() { localStorage.setItem(STORAGE_KEYS.CURRENCY, state.currency); }
function saveTheme() { localStorage.setItem(STORAGE_KEYS.THEME, state.theme); }

// ===================== UI INIT =====================
function initUI() {
  // Theme
  applyTheme(state.theme);
  document.getElementById('theme-toggle').checked = state.theme === 'dark';
  document.getElementById('settings-theme-toggle').checked = state.theme === 'dark';
  // Currency
  document.getElementById('currency-select').value = state.currency;
  // Default date in form
  document.getElementById('form-date').value = new Date().toISOString().split('T')[0];
  // Report month/year
  const now = new Date();
  document.getElementById('report-month').value = now.getMonth();
  populateYearSelect(now.getFullYear());
  // Budget categories
  renderBudgetInputs();
}

function populateYearSelect(defaultYear) {
  const sel = document.getElementById('report-year');
  sel.innerHTML = '';
  for (let y = defaultYear; y >= defaultYear - 5; y--) {
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    if (y === defaultYear) opt.selected = true;
    sel.appendChild(opt);
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  // Update chart defaults
  if (state.charts) {
    Object.values(state.charts).forEach(ch => {
      if (ch) ch.update();
    });
  }
}

// ===================== CHARTS =====================
function getChartDefaults() {
  const isDark = state.theme === 'dark';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
    textColor: isDark ? '#94A3B8' : '#64748B',
    tooltipBg: isDark ? '#1E293B' : '#FFFFFF',
    tooltipBorder: isDark ? '#334155' : '#E2E8F0',
  };
}

function initCharts() {
  const d = getChartDefaults();

  // Common defaults
  Chart.defaults.font.family = "'Poppins', sans-serif";
  Chart.defaults.font.size = 12;

  // Trend Chart (Line)
  const trendCtx = document.getElementById('trend-chart').getContext('2d');
  state.charts.trend = new Chart(trendCtx, {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: getTooltipConfig(d),
      },
      scales: {
        x: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { size: 11 } } },
        y: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { size: 11 }, callback: v => formatCurrency(v, true) }, beginAtZero: true },
      },
      elements: { point: { radius: 4, hoverRadius: 7 }, line: { tension: 0.4, borderWidth: 2.5 } },
    },
  });

  // Doughnut Chart
  const doughCtx = document.getElementById('doughnut-chart').getContext('2d');
  state.charts.doughnut = new Chart(doughCtx, {
    type: 'doughnut',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { position: 'right', labels: { color: d.textColor, padding: 14, boxWidth: 12, font: { size: 11, weight: '500' } } },
        tooltip: getTooltipConfig(d),
      },
    },
  });

  // Bar Chart (Income vs Expense)
  const barCtx = document.getElementById('bar-chart').getContext('2d');
  state.charts.bar = new Chart(barCtx, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: d.textColor, font: { size: 11, weight: '500' } } }, tooltip: getTooltipConfig(d) },
      scales: {
        x: { grid: { display: false }, ticks: { color: d.textColor, font: { size: 11 } } },
        y: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { size: 11 }, callback: v => formatCurrency(v, true) }, beginAtZero: true },
      },
      borderRadius: 6, barPercentage: 0.6, categoryPercentage: 0.7,
    },
  });

  // Horizontal Bar (Top categories)
  const hbarCtx = document.getElementById('hbar-chart').getContext('2d');
  state.charts.hbar = new Chart(hbarCtx, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: 'y',
      plugins: { legend: { display: false }, tooltip: getTooltipConfig(d) },
      scales: {
        x: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { size: 11 }, callback: v => formatCurrency(v, true) }, beginAtZero: true },
        y: { grid: { display: false }, ticks: { color: d.textColor, font: { size: 11, weight: '500' } } },
      },
      borderRadius: 6, barPercentage: 0.7,
    },
  });

  // Area Chart (Analytics)
  const areaCtx = document.getElementById('area-chart').getContext('2d');
  state.charts.area = new Chart(areaCtx, {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: getTooltipConfig(d) },
      scales: {
        x: { grid: { display: false }, ticks: { color: d.textColor, font: { size: 11 } } },
        y: { grid: { color: d.gridColor }, ticks: { color: d.textColor, font: { size: 11 }, callback: v => formatCurrency(v, true) }, beginAtZero: true },
      },
      elements: { point: { radius: 0, hoverRadius: 5 }, line: { tension: 0.4, borderWidth: 2.5 } },
    },
  });

  // Budget Ring
  const ringCtx = document.getElementById('budget-ring-chart').getContext('2d');
  state.charts.ring = new Chart(ringCtx, {
    type: 'doughnut',
    data: { labels: ['Used', 'Remaining'], datasets: [{ data: [0, 100], backgroundColor: ['#22C55E', 'rgba(34,197,94,0.1)'], borderWidth: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '78%',
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
  });
}

function getTooltipConfig(d) {
  return {
    backgroundColor: d.tooltipBg,
    titleColor: state.theme === 'dark' ? '#F8FAFC' : '#0F172A',
    bodyColor: d.textColor,
    borderColor: d.tooltipBorder,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 10,
    titleFont: { size: 12, weight: '600' },
    bodyFont: { size: 12 },
    callbacks: {
      label: ctx => ` ${formatCurrency(ctx.parsed.y ?? ctx.parsed ?? 0)}`,
    },
  };
}

// ===================== RENDER ALL =====================
function renderAll() {
  updateSummaryCards();
  renderDashboardCharts();
  renderRecentTransactions();
  renderTransactionsTable();
  renderInsightCards();
  renderAnalyticsCharts();
  renderBudgetProgress();
  renderSmartInsights();
}

// ===================== SUMMARY CARDS =====================
function updateSummaryCards() {
  const income = sumBy(state.transactions, 'income');
  const expenses = sumBy(state.transactions, 'expense');
  const balance = income - expenses;
  const savings = Math.max(0, balance);
  const savingsRate = income > 0 ? ((savings / income) * 100).toFixed(1) : 0;

  animateCounter('total-balance', balance);
  animateCounter('total-income', income);
  animateCounter('total-expenses', expenses);
  animateCounter('total-savings', savings);

  const srEl = document.getElementById('savings-rate');
  if (srEl) srEl.textContent = income > 0 ? `${savingsRate}% savings rate` : '';

  const balEl = document.getElementById('balance-change');
  if (balEl) {
    const month = getMonthTransactions();
    const mIncome = sumBy(month, 'income');
    const mExp = sumBy(month, 'expense');
    balEl.textContent = `This month: ${formatCurrency(mIncome - mExp)}`;
    balEl.style.color = (mIncome - mExp) >= 0 ? 'var(--primary)' : 'var(--danger)';
  }
}

function sumBy(txns, type) {
  return txns.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
}

function getMonthTransactions() {
  const now = new Date();
  return state.transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
}

function getWeekTransactions() {
  const now = new Date();
  const start = new Date(now); start.setDate(now.getDate() - 7);
  return state.transactions.filter(t => new Date(t.date) >= start);
}

function getYearTransactions() {
  const y = new Date().getFullYear();
  return state.transactions.filter(t => new Date(t.date).getFullYear() === y);
}

function getPeriodTransactions() {
  if (state.period === 'weekly') return getWeekTransactions();
  if (state.period === 'yearly') return getYearTransactions();
  return getMonthTransactions();
}

// ===================== DASHBOARD CHARTS =====================
function renderDashboardCharts() {
  const txns = getPeriodTransactions();
  updateTrendChart(txns);
  updateDoughnutChart(txns);
  updateBarChart();
  updateHbarChart(txns);
}

function updateTrendChart(txns) {
  const ch = state.charts.trend;
  const isDark = state.theme === 'dark';
  const greenGrad = ch.ctx.createLinearGradient(0, 0, 0, 220);
  greenGrad.addColorStop(0, 'rgba(34,197,94,0.25)');
  greenGrad.addColorStop(1, 'rgba(34,197,94,0)');
  const redGrad = ch.ctx.createLinearGradient(0, 0, 0, 220);
  redGrad.addColorStop(0, 'rgba(239,68,68,0.2)');
  redGrad.addColorStop(1, 'rgba(239,68,68,0)');

  let labels = [], incomeData = [], expenseData = [];

  if (state.period === 'monthly') {
    // Days of current month
    const now = new Date(); const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dayTxns = txns.filter(t => t.date === dateStr);
      labels.push(d % 5 === 0 || d === 1 ? String(d) : '');
      incomeData.push(sumBy(dayTxns, 'income'));
      expenseData.push(sumBy(dayTxns, 'expense'));
    }
  } else if (state.period === 'weekly') {
    const now = new Date();
    const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      const dayTxns = txns.filter(t => t.date === ds);
      labels.push(DAYS[d.getDay()]);
      incomeData.push(sumBy(dayTxns, 'income'));
      expenseData.push(sumBy(dayTxns, 'expense'));
    }
  } else {
    const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    for (let m = 0; m < 12; m++) {
      const mTxns = txns.filter(t => new Date(t.date).getMonth() === m);
      labels.push(MONTHS[m]);
      incomeData.push(sumBy(mTxns, 'income'));
      expenseData.push(sumBy(mTxns, 'expense'));
    }
  }

  ch.data.labels = labels;
  ch.data.datasets = [
    { label: 'Income', data: incomeData, borderColor: '#22C55E', backgroundColor: greenGrad, fill: true, pointBackgroundColor: '#22C55E' },
    { label: 'Expenses', data: expenseData, borderColor: '#EF4444', backgroundColor: redGrad, fill: true, pointBackgroundColor: '#EF4444' },
  ];
  updateChartColors(ch);
  ch.update('active');
}

function updateDoughnutChart(txns) {
  const ch = state.charts.doughnut;
  const exp = txns.filter(t => t.type === 'expense');
  const cats = groupByCategory(exp);
  const labels = Object.keys(cats);
  const vals = Object.values(cats);
  const total = vals.reduce((a, b) => a + b, 0);

  ch.data.labels = labels;
  ch.data.datasets = [{ data: vals, backgroundColor: CATEGORY_COLORS.slice(0, labels.length), borderWidth: 0, hoverBorderWidth: 3, hoverBorderColor: '#fff' }];
  updateChartColors(ch);
  ch.update('active');

  const center = document.getElementById('doughnut-center');
  if (center) {
    center.querySelector('.doughnut-val').textContent = total > 0 ? formatCurrency(total) : '—';
  }
}

function updateBarChart() {
  const ch = state.charts.bar;
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const now = new Date(); const m = now.getMonth();
  const labels = [];
  const incData = []; const expData = [];
  for (let i = 5; i >= 0; i--) {
    const mon = (m - i + 12) % 12;
    const yr = now.getFullYear() - (m - i < 0 ? 1 : 0);
    const mTxns = state.transactions.filter(t => { const d = new Date(t.date); return d.getMonth() === mon && d.getFullYear() === yr; });
    labels.push(MONTHS[mon]);
    incData.push(sumBy(mTxns, 'income'));
    expData.push(sumBy(mTxns, 'expense'));
  }
  ch.data.labels = labels;
  ch.data.datasets = [
    { label: 'Income', data: incData, backgroundColor: 'rgba(34,197,94,0.85)', borderRadius: 6 },
    { label: 'Expenses', data: expData, backgroundColor: 'rgba(239,68,68,0.75)', borderRadius: 6 },
  ];
  updateChartColors(ch);
  ch.update('active');
}

function updateHbarChart(txns) {
  const ch = state.charts.hbar;
  const exp = txns.filter(t => t.type === 'expense');
  const cats = groupByCategory(exp);
  const sorted = Object.entries(cats).sort((a,b) => b[1]-a[1]).slice(0,6);
  ch.data.labels = sorted.map(e => e[0]);
  ch.data.datasets = [{ data: sorted.map(e => e[1]), backgroundColor: CATEGORY_COLORS.slice(0, sorted.length), borderRadius: 6, borderSkipped: false }];
  updateChartColors(ch);
  ch.update('active');
}

function updateAreaChart() {
  const ch = state.charts.area;
  const isDark = state.theme === 'dark';
  const grad = ch.ctx.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, 'rgba(20,184,166,0.3)');
  grad.addColorStop(1, 'rgba(20,184,166,0)');

  const now = new Date(); const m = now.getMonth();
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const labels = []; const data = [];
  let running = 0;
  for (let i = 11; i >= 0; i--) {
    const mon = (m - i + 12) % 12;
    const yr = now.getFullYear() - (m - i < 0 ? 1 : 0);
    const mTxns = state.transactions.filter(t => { const d = new Date(t.date); return d.getMonth() === mon && d.getFullYear() === yr; });
    running += sumBy(mTxns, 'expense');
    labels.push(MONTHS[mon]);
    data.push(running);
  }
  ch.data.labels = labels;
  ch.data.datasets = [{ label: 'Cumulative Spending', data, borderColor: '#14B8A6', backgroundColor: grad, fill: true, pointBackgroundColor: '#14B8A6' }];
  updateChartColors(ch);
  ch.update('active');
}

function updateBudgetRingChart() {
  const ch = state.charts.ring;
  const month = getMonthTransactions();
  const totalBudget = Object.values(state.budget).reduce((s, v) => s + (parseFloat(v) || 0), 0);
  const totalSpent = sumBy(month, 'expense');
  const used = totalBudget > 0 ? Math.min((totalSpent / totalBudget) * 100, 100) : 0;
  const remaining = 100 - used;

  const color = used > 90 ? '#EF4444' : used > 70 ? '#FACC15' : '#22C55E';
  ch.data.datasets[0].backgroundColor = [color, 'rgba(100,116,139,0.1)'];
  ch.data.datasets[0].data = [used, remaining];
  ch.update('active');

  const center = document.getElementById('budget-ring-center');
  if (center) {
    center.querySelector('.doughnut-val').textContent = totalBudget > 0 ? `${Math.round(used)}%` : '—';
    center.querySelector('.doughnut-val').style.color = color;
  }
}

function updateChartColors(ch) {
  const d = getChartDefaults();
  if (ch.options.scales) {
    ['x','y'].forEach(ax => {
      if (ch.options.scales[ax]) {
        if (ch.options.scales[ax].grid) ch.options.scales[ax].grid.color = d.gridColor;
        if (ch.options.scales[ax].ticks) ch.options.scales[ax].ticks.color = d.textColor;
      }
    });
  }
  if (ch.options.plugins?.legend?.labels) ch.options.plugins.legend.labels.color = d.textColor;
  if (ch.options.plugins?.tooltip) {
    Object.assign(ch.options.plugins.tooltip, {
      backgroundColor: d.tooltipBg,
      titleColor: state.theme === 'dark' ? '#F8FAFC' : '#0F172A',
      bodyColor: d.textColor,
      borderColor: d.tooltipBorder,
    });
  }
}

// ===================== ANALYTICS CHARTS =====================
function renderAnalyticsCharts() {
  updateAreaChart();
  updateBudgetRingChart();
}

// ===================== RECENT TRANSACTIONS =====================
function renderRecentTransactions() {
  const el = document.getElementById('recent-transactions-list');
  if (!el) return;
  const recent = [...state.transactions].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (!recent.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:0.875rem;padding:1rem 0;">No transactions yet. Add one to get started!</p>';
    return;
  }
  el.innerHTML = recent.map(t => `
    <div class="tx-list-item">
      <div class="tx-cat-icon ${CAT_CSS_MAP[t.category] || 'cat-others'}">${CATEGORY_EMOJI[t.category] || '📦'}</div>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(t.description)}</div>
        <div class="tx-meta">${t.category} · ${formatDate(t.date)}</div>
      </div>
      <span class="tx-amount ${t.type}">${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}</span>
    </div>
  `).join('');
}

// ===================== TRANSACTIONS TABLE =====================
function renderTransactionsTable() {
  let filtered = applyFilters(state.transactions);
  filtered = sortTransactions(filtered);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / state.transPerPage));
  if (state.transPage > totalPages) state.transPage = totalPages;
  const start = (state.transPage - 1) * state.transPerPage;
  const paginated = filtered.slice(start, start + state.transPerPage);

  const tbody = document.getElementById('transactions-tbody');
  const empty = document.getElementById('transactions-empty');

  if (!paginated.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    tbody.innerHTML = paginated.map(t => `
      <tr>
        <td>${formatDate(t.date)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span style="font-size:1rem;">${CATEGORY_EMOJI[t.category] || '📦'}</span>
            <span style="font-weight:500;">${escHtml(t.description)}</span>
          </div>
        </td>
        <td><span class="badge ${CAT_BADGE_MAP[t.category] || 'badge-gray'}">${t.category}</span></td>
        <td style="font-weight:700;color:${t.type==='income'?'var(--primary)':'var(--danger)'};">
          ${t.type==='income'?'+':'-'}${formatCurrency(t.amount)}
        </td>
        <td><span class="badge ${t.type==='income'?'badge-green':'badge-red'}">${capitalize(t.type)}</span></td>
        <td>
          <div class="action-btns">
            <button class="action-btn edit" onclick="openEditModal('${t.id}')" title="Edit">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="action-btn delete" onclick="openDeleteModal('${t.id}')" title="Delete">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderPagination(total, totalPages);
  updateSortHeaders();
}

function applyFilters(txns) {
  return txns.filter(t => {
    const { search, type, category, date } = state.filters;
    if (search && !t.description.toLowerCase().includes(search.toLowerCase()) && !t.category.toLowerCase().includes(search.toLowerCase())) return false;
    if (type && t.type !== type) return false;
    if (category && t.category !== category) return false;
    if (date && t.date !== date) return false;
    return true;
  });
}

function sortTransactions(txns) {
  return [...txns].sort((a, b) => {
    let av = a[state.sortCol], bv = b[state.sortCol];
    if (state.sortCol === 'amount') { av = parseFloat(av); bv = parseFloat(bv); }
    if (state.sortCol === 'date') { av = new Date(av); bv = new Date(bv); }
    if (av < bv) return state.sortDir === 'asc' ? -1 : 1;
    if (av > bv) return state.sortDir === 'asc' ? 1 : -1;
    return 0;
  });
}

function updateSortHeaders() {
  document.querySelectorAll('.transactions-table th.sortable').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.col === state.sortCol) {
      th.classList.add(state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
    }
  });
}

function renderPagination(total, totalPages) {
  const pg = document.getElementById('pagination');
  if (!pg) return;
  const start = (state.transPage - 1) * state.transPerPage + 1;
  const end = Math.min(start + state.transPerPage - 1, total);

  let btns = '';
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) btns += `<button class="page-btn${i===state.transPage?' active':''}" onclick="goPage(${i})">${i}</button>`;
  } else {
    btns += `<button class="page-btn${1===state.transPage?' active':''}" onclick="goPage(1)">1</button>`;
    if (state.transPage > 3) btns += `<button class="page-btn" disabled>…</button>`;
    for (let i = Math.max(2, state.transPage-1); i <= Math.min(totalPages-1, state.transPage+1); i++) {
      btns += `<button class="page-btn${i===state.transPage?' active':''}" onclick="goPage(${i})">${i}</button>`;
    }
    if (state.transPage < totalPages - 2) btns += `<button class="page-btn" disabled>…</button>`;
    btns += `<button class="page-btn${totalPages===state.transPage?' active':''}" onclick="goPage(${totalPages})">${totalPages}</button>`;
  }

  pg.innerHTML = `
    <span class="page-info">Showing ${total ? start : 0}–${end} of ${total}</span>
    <div class="page-btns">
      <button class="page-btn" onclick="goPage(${state.transPage-1})" ${state.transPage<=1?'disabled':''}>‹</button>
      ${btns}
      <button class="page-btn" onclick="goPage(${state.transPage+1})" ${state.transPage>=totalPages?'disabled':''}>›</button>
    </div>
  `;
}

window.goPage = (p) => { state.transPage = p; renderTransactionsTable(); };

// ===================== INSIGHT CARDS =====================
function renderInsightCards() {
  const el = document.getElementById('insight-cards');
  if (!el) return;
  const month = getMonthTransactions();
  const income = sumBy(month, 'income');
  const expense = sumBy(month, 'expense');
  const savingsRate = income > 0 ? ((Math.max(0, income-expense)/income)*100).toFixed(1) : 0;
  const days = new Date().getDate();
  const avgDaily = days > 0 ? (expense/days).toFixed(0) : 0;
  const cats = groupByCategory(month.filter(t=>t.type==='expense'));
  const topCat = Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  const totalBudget = Object.values(state.budget).reduce((s,v)=>s+(parseFloat(v)||0),0);
  const budgetLeft = Math.max(0, totalBudget - expense);

  el.innerHTML = `
    <div class="insight-card"><div class="insight-label">Top Category</div><div class="insight-value">${topCat ? topCat[0] : '—'}</div><div class="insight-sub">${topCat ? formatCurrency(topCat[1]) : 'No expenses'}</div></div>
    <div class="insight-card"><div class="insight-label">Avg Daily Spend</div><div class="insight-value">${formatCurrency(parseFloat(avgDaily))}</div><div class="insight-sub">Over ${days} days</div></div>
    <div class="insight-card"><div class="insight-label">Savings Rate</div><div class="insight-value" style="color:${parseFloat(savingsRate)>=20?'var(--primary)':'var(--danger)'};">${savingsRate}%</div><div class="insight-sub">of monthly income</div></div>
    <div class="insight-card"><div class="insight-label">Budget Left</div><div class="insight-value" style="color:${totalBudget>0&&budgetLeft<totalBudget*0.2?'var(--danger)':'var(--primary)'};">${totalBudget>0?formatCurrency(budgetLeft):'Not set'}</div><div class="insight-sub">${totalBudget>0?`of ${formatCurrency(totalBudget)} budget`:''}</div></div>
  `;
}

// ===================== SMART INSIGHTS =====================
function renderSmartInsights() {
  const el = document.getElementById('smart-insights');
  if (!el) return;

  const now = new Date();
  const thisM = getMonthTransactions();
  const lastM = state.transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === (now.getMonth()-1+12)%12;
  });

  const insights = [];
  const cats = Object.keys(CATEGORY_EMOJI).filter(c => c !== 'Salary' && c !== 'Investment');

  cats.forEach(cat => {
    const curr = thisM.filter(t=>t.type==='expense'&&t.category===cat).reduce((s,t)=>s+t.amount,0);
    const prev = lastM.filter(t=>t.type==='expense'&&t.category===cat).reduce((s,t)=>s+t.amount,0);
    if (curr>0 && prev>0) {
      const diff = ((curr-prev)/prev*100).toFixed(0);
      if (Math.abs(diff) >= 10) {
        insights.push({
          type: diff > 0 ? 'negative' : 'positive',
          text: `You spent ${Math.abs(diff)}% ${diff>0?'more':'less'} on ${cat} this month compared to last month. (${formatCurrency(curr)} vs ${formatCurrency(prev)})`
        });
      }
    }
  });

  // Budget warning
  const totalBudget = Object.values(state.budget).reduce((s,v)=>s+(parseFloat(v)||0),0);
  const totalExp = sumBy(thisM,'expense');
  if (totalBudget > 0) {
    const pct = (totalExp/totalBudget*100).toFixed(0);
    if (pct >= 80) {
      insights.push({ type: 'negative', text: `⚠️ You've used ${pct}% of your monthly budget. Consider reducing spending.` });
    } else {
      insights.push({ type: 'positive', text: `✅ You've used ${pct}% of your monthly budget — great discipline!` });
    }
  }

  // Savings insight
  const income = sumBy(thisM,'income');
  const savings = Math.max(0, income - totalExp);
  const savingsRate = income > 0 ? (savings/income*100).toFixed(1) : 0;
  if (income > 0) {
    insights.push({
      type: parseFloat(savingsRate) >= 20 ? 'positive' : 'neutral',
      text: `Your savings rate this month is ${savingsRate}%. ${parseFloat(savingsRate)>=20?'Excellent work! 🎉':'Aim for at least 20% for financial health.'}`
    });
  }

  if (!insights.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:0.875rem;padding:1rem 0;">Add more transactions to generate insights.</p>';
    return;
  }

  el.innerHTML = insights.map(i => `
    <div class="smart-insight">
      <div class="insight-dot ${i.type}"></div>
      <div class="smart-insight-text">${i.text}</div>
    </div>
  `).join('');
}

// ===================== BUDGET =====================
function renderBudgetInputs() {
  const el = document.getElementById('budget-categories');
  if (!el) return;
  const cats = ['Food','Travel','Shopping','Bills','Entertainment','Health','Education','Others'];
  el.innerHTML = cats.map(cat => `
    <div class="budget-input-row">
      <span class="budget-cat-label">${CATEGORY_EMOJI[cat]} ${cat}</span>
      <input type="number" class="budget-input" placeholder="0" min="0" data-cat="${cat}" value="${state.budget[cat]||''}" />
    </div>
  `).join('');
}

function renderBudgetProgress() {
  const el = document.getElementById('budget-progress-list');
  if (!el) return;
  const month = getMonthTransactions().filter(t=>t.type==='expense');
  const cats = Object.keys(state.budget).filter(c => parseFloat(state.budget[c]) > 0);

  if (!cats.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:0.875rem;">Set budgets to track your spending here.</p>';
    updateBudgetRingChart(); return;
  }

  el.innerHTML = cats.map(cat => {
    const budget = parseFloat(state.budget[cat]) || 0;
    const spent = month.filter(t=>t.category===cat).reduce((s,t)=>s+t.amount,0);
    const pct = budget > 0 ? Math.min((spent/budget)*100, 100) : 0;
    const color = pct > 90 ? 'var(--danger)' : pct > 70 ? '#FACC15' : 'var(--primary)';
    return `
      <div class="budget-progress-item">
        <div class="budget-progress-header">
          <span>${CATEGORY_EMOJI[cat]} ${cat}</span>
          <span style="color:${color};font-weight:600;">${formatCurrency(spent)} <span style="color:var(--text-muted);font-weight:400;">/ ${formatCurrency(budget)}</span></span>
        </div>
        <div class="budget-progress-track">
          <div class="budget-progress-bar" style="width:${pct}%;background:${color};"></div>
        </div>
      </div>
    `;
  }).join('');
  updateBudgetRingChart();
}

// ===================== REPORTS =====================
function generateReport() {
  const month = parseInt(document.getElementById('report-month').value);
  const year = parseInt(document.getElementById('report-year').value);
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const txns = state.transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === month && d.getFullYear() === year;
  });

  const income = sumBy(txns,'income');
  const expense = sumBy(txns,'expense');
  const savings = Math.max(0, income-expense);
  const cats = groupByCategory(txns.filter(t=>t.type==='expense'));
  const catRows = Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([cat,amt]) => `
    <tr>
      <td>${CATEGORY_EMOJI[cat]} ${cat}</td>
      <td style="text-align:right;font-weight:600;color:var(--danger);">-${formatCurrency(amt)}</td>
      <td style="text-align:right;color:var(--text-muted);">${income>0?(amt/income*100).toFixed(1):'0'}%</td>
    </tr>
  `).join('');

  document.getElementById('report-output').innerHTML = `
    <div class="report-summary-grid">
      <div class="report-stat-card"><div class="report-stat-label">Income</div><div class="report-stat-value" style="color:var(--primary);">${formatCurrency(income)}</div></div>
      <div class="report-stat-card"><div class="report-stat-label">Expenses</div><div class="report-stat-value" style="color:var(--danger);">${formatCurrency(expense)}</div></div>
      <div class="report-stat-card"><div class="report-stat-label">Net Savings</div><div class="report-stat-value" style="color:var(--secondary);">${formatCurrency(savings)}</div></div>
    </div>
    <div class="section-card">
      <h3 class="section-title" style="margin-bottom:1rem;">Category Breakdown — ${MONTHS[month]} ${year}</h3>
      ${cats && Object.keys(cats).length ? `
        <div class="table-wrapper">
          <table class="transactions-table" style="min-width:0;">
            <thead><tr><th>Category</th><th style="text-align:right;">Amount</th><th style="text-align:right;">% of Income</th></tr></thead>
            <tbody>${catRows}</tbody>
          </table>
        </div>` : '<p style="color:var(--text-muted);font-size:0.875rem;">No expenses for this period.</p>'}
    </div>
  `;
}

// ===================== EXPORT / IMPORT =====================
function exportCSV() {
  const rows = [['Date','Description','Category','Amount','Type']];
  state.transactions.forEach(t => rows.push([t.date, t.description, t.category, t.amount, t.type]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  downloadFile('finflow_export.csv', csv, 'text/csv');
  showToast('Exported', 'CSV file downloaded successfully.', 'success');
}

function exportJSON() {
  downloadFile('finflow_export.json', JSON.stringify(state.transactions, null, 2), 'application/json');
  showToast('Exported', 'JSON file downloaded successfully.', 'success');
}

function importCSV(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const lines = e.target.result.trim().split('\n').slice(1);
      let added = 0;
      lines.forEach(line => {
        const cols = line.split(',').map(c => c.replace(/^"|"$/g,'').replace(/""/g,'"'));
        if (cols.length >= 5) {
          state.transactions.push({ id: uid(), date: cols[0], description: cols[1], category: cols[2], amount: parseFloat(cols[3]), type: cols[4].toLowerCase() });
          added++;
        }
      });
      saveTransactions(); renderAll();
      showToast('Imported', `${added} transactions added.`, 'success');
    } catch { showToast('Error', 'Invalid CSV format.', 'error'); }
  };
  reader.readAsText(file);
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error();
      data.forEach(t => { if (!t.id) t.id = uid(); });
      state.transactions = [...state.transactions, ...data];
      saveTransactions(); renderAll();
      showToast('Imported', `${data.length} transactions added.`, 'success');
    } catch { showToast('Error', 'Invalid JSON format.', 'error'); }
  };
  reader.readAsText(file);
}

function downloadFile(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ===================== MODAL =====================
function openAddModal() {
  state.editId = null;
  resetForm();
  document.getElementById('modal-title').textContent = 'Add Transaction';
  document.getElementById('form-submit-label').textContent = 'Add Transaction';
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('form-amount').focus();
}

window.openEditModal = (id) => {
  const t = state.transactions.find(t => t.id === id);
  if (!t) return;
  state.editId = id;
  // Set type
  setFormType(t.type);
  document.getElementById('form-amount').value = t.amount;
  document.getElementById('form-category').value = t.category;
  document.getElementById('form-desc').value = t.description;
  document.getElementById('form-date').value = t.date;
  document.getElementById('form-edit-id').value = id;
  document.getElementById('modal-title').textContent = 'Edit Transaction';
  document.getElementById('form-submit-label').textContent = 'Save Changes';
  document.getElementById('modal-overlay').classList.remove('hidden');
};

window.openDeleteModal = (id) => {
  state.deleteId = id;
  document.getElementById('delete-modal-overlay').classList.remove('hidden');
};

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  resetForm();
}

function closeDeleteModal() {
  document.getElementById('delete-modal-overlay').classList.add('hidden');
  state.deleteId = null;
}

function resetForm() {
  document.getElementById('transaction-form').reset();
  document.getElementById('form-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('form-edit-id').value = '';
  ['err-amount','err-category','err-desc','err-date'].forEach(id => { document.getElementById(id).textContent = ''; });
  setFormType('expense');
  state.editId = null;
}

function setFormType(type) {
  const btnE = document.getElementById('btn-expense');
  const btnI = document.getElementById('btn-income');
  if (type === 'expense') {
    btnE.classList.add('active'); btnI.classList.remove('active');
  } else {
    btnI.classList.add('active'); btnE.classList.remove('active');
  }
}

function getFormType() {
  return document.getElementById('btn-expense').classList.contains('active') ? 'expense' : 'income';
}

// ===================== FORM SUBMIT =====================
function handleFormSubmit(e) {
  e.preventDefault();
  if (!validateForm()) return;

  const type = getFormType();
  const amount = parseFloat(document.getElementById('form-amount').value);
  const category = document.getElementById('form-category').value;
  const description = document.getElementById('form-desc').value.trim();
  const date = document.getElementById('form-date').value;

  if (state.editId) {
    const idx = state.transactions.findIndex(t => t.id === state.editId);
    if (idx !== -1) {
      state.transactions[idx] = { ...state.transactions[idx], type, amount, category, description, date };
      showToast('Updated', 'Transaction updated successfully.', 'info');
    }
  } else {
    state.transactions.unshift({ id: uid(), type, amount, category, description, date });
    showToast('Added', `${capitalize(type)} of ${formatCurrency(amount)} added.`, 'success');
  }

  saveTransactions();
  renderAll();
  closeModal();
}

function validateForm() {
  let valid = true;
  const amount = document.getElementById('form-amount').value;
  const category = document.getElementById('form-category').value;
  const desc = document.getElementById('form-desc').value.trim();
  const date = document.getElementById('form-date').value;

  if (!amount || parseFloat(amount) <= 0) {
    document.getElementById('err-amount').textContent = 'Enter a valid positive amount.';
    valid = false;
  } else document.getElementById('err-amount').textContent = '';

  if (!category) {
    document.getElementById('err-category').textContent = 'Select a category.';
    valid = false;
  } else document.getElementById('err-category').textContent = '';

  if (!desc) {
    document.getElementById('err-desc').textContent = 'Description is required.';
    valid = false;
  } else document.getElementById('err-desc').textContent = '';

  if (!date) {
    document.getElementById('err-date').textContent = 'Select a date.';
    valid = false;
  } else document.getElementById('err-date').textContent = '';

  return valid;
}

function handleDelete() {
  if (!state.deleteId) return;
  state.transactions = state.transactions.filter(t => t.id !== state.deleteId);
  saveTransactions();
  renderAll();
  closeDeleteModal();
  showToast('Deleted', 'Transaction removed.', 'info');
}

// ===================== TOAST =====================
function showToast(title, msg, type = 'success') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<div class="toast-icon">${icons[type]||'✅'}</div><div class="toast-text"><div class="toast-title">${title}</div><div class="toast-msg">${msg}</div></div>`;
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('out'); setTimeout(() => toast.remove(), 350); }, 3200);
}

// ===================== NAVIGATION =====================
function navigateTo(page) {
  state.currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');

  const titles = {
    dashboard: ['Dashboard', 'Welcome back! Here\'s your financial overview.'],
    transactions: ['Transactions', 'Manage and track all your transactions.'],
    analytics: ['Analytics', 'Deep insights into your spending patterns.'],
    budget: ['Budget Planner', 'Set and track your spending budgets.'],
    reports: ['Reports', 'Monthly and yearly financial reports.'],
    settings: ['Settings', 'Customize your FinFlow experience.'],
  };

  const [title, subtitle] = titles[page] || ['Dashboard', ''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = subtitle;

  if (page === 'reports') generateReport();
  if (page === 'analytics') { renderAnalyticsCharts(); renderSmartInsights(); }

  closeSidebar();
}

// ===================== SIDEBAR =====================
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-overlay').classList.add('show');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('show');
  document.body.style.overflow = '';
}

// ===================== COUNTER ANIMATION =====================
function animateCounter(elId, target) {
  const el = document.getElementById(elId);
  if (!el) return;
  const start = parseFloat(el.dataset.current || 0);
  el.dataset.current = target;
  const duration = 600;
  const step = 16;
  const steps = duration / step;
  let current = start;
  const increment = (target - start) / steps;
  const timer = setInterval(() => {
    current += increment;
    const done = increment >= 0 ? current >= target : current <= target;
    el.textContent = formatCurrency(done ? target : current);
    if (done) clearInterval(timer);
  }, step);
}

// ===================== HELPERS =====================
function formatCurrency(amount, short = false) {
  const cur = state.currency;
  const n = Math.abs(amount);
  if (short && n >= 100000) return `${cur}${(n/100000).toFixed(1)}L`;
  if (short && n >= 1000) return `${cur}${(n/1000).toFixed(1)}K`;
  return `${cur}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function groupByCategory(txns) {
  return txns.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function loadSampleData() {
  const existing = state.transactions.length;
  SAMPLE_DATA.forEach(t => state.transactions.push({ id: uid(), ...t }));
  saveTransactions(); renderAll();
  showToast('Sample Data Loaded', `${SAMPLE_DATA.length} sample transactions added.`, 'success');
}

// ===================== EVENT LISTENERS =====================
function setupEventListeners() {
  // Navigation
  document.querySelectorAll('.nav-item[data-page]').forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.dataset.page); });
  });
  document.querySelectorAll('[data-page]').forEach(el => {
    if (el.tagName === 'BUTTON') {
      el.addEventListener('click', () => navigateTo(el.dataset.page));
    }
  });

  // Hamburger
  document.getElementById('hamburger-btn').addEventListener('click', openSidebar);
  document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebar);
  document.getElementById('sidebar-overlay').addEventListener('click', closeSidebar);

  // Add Transaction
  document.getElementById('topbar-add-btn').addEventListener('click', openAddModal);
  document.getElementById('empty-add-btn').addEventListener('click', openAddModal);

  // Modal
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  document.getElementById('form-cancel-btn').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });
  document.getElementById('transaction-form').addEventListener('submit', handleFormSubmit);

  // Type buttons
  document.getElementById('btn-expense').addEventListener('click', () => setFormType('expense'));
  document.getElementById('btn-income').addEventListener('click', () => setFormType('income'));

  // Delete modal
  document.getElementById('delete-cancel-btn').addEventListener('click', closeDeleteModal);
  document.getElementById('delete-confirm-btn').addEventListener('click', handleDelete);
  document.getElementById('delete-modal-overlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeDeleteModal(); });

  // Theme toggles
  const syncTheme = (checked) => {
    state.theme = checked ? 'dark' : 'light';
    saveTheme();
    applyTheme(state.theme);
    document.getElementById('theme-toggle').checked = checked;
    document.getElementById('settings-theme-toggle').checked = checked;
    showToast('Theme changed', `Switched to ${state.theme} mode.`, 'info');
    // Re-init charts colors
    setTimeout(() => {
      Object.values(state.charts).forEach(ch => { if (ch) { updateChartColors(ch); ch.update(); } });
      renderDashboardCharts();
      renderAnalyticsCharts();
    }, 300);
  };
  document.getElementById('theme-toggle').addEventListener('change', e => syncTheme(e.target.checked));
  document.getElementById('settings-theme-toggle').addEventListener('change', e => syncTheme(e.target.checked));

  // Period tabs
  document.querySelectorAll('.period-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.period-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.period = btn.dataset.period;
      const subtitles = { monthly: 'Monthly spending overview', weekly: 'Weekly spending overview', yearly: 'Yearly spending overview' };
      document.getElementById('trend-subtitle').textContent = subtitles[state.period];
      renderDashboardCharts();
    });
  });

  // Search & Filters
  document.getElementById('search-input').addEventListener('input', e => {
    state.filters.search = e.target.value; state.transPage = 1; renderTransactionsTable();
  });
  document.getElementById('filter-type').addEventListener('change', e => {
    state.filters.type = e.target.value; state.transPage = 1; renderTransactionsTable();
  });
  document.getElementById('filter-category').addEventListener('change', e => {
    state.filters.category = e.target.value; state.transPage = 1; renderTransactionsTable();
  });
  document.getElementById('filter-date').addEventListener('change', e => {
    state.filters.date = e.target.value; state.transPage = 1; renderTransactionsTable();
  });
  document.getElementById('clear-filters-btn').addEventListener('click', () => {
    state.filters = { search:'', type:'', category:'', date:'' };
    document.getElementById('search-input').value = '';
    document.getElementById('filter-type').value = '';
    document.getElementById('filter-category').value = '';
    document.getElementById('filter-date').value = '';
    state.transPage = 1; renderTransactionsTable();
  });

  // Sort headers
  document.querySelectorAll('.transactions-table th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (state.sortCol === col) { state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc'; }
      else { state.sortCol = col; state.sortDir = 'asc'; }
      renderTransactionsTable();
    });
  });

  // Budget save
  document.getElementById('save-budget-btn').addEventListener('click', () => {
    document.querySelectorAll('.budget-input[data-cat]').forEach(input => {
      const val = parseFloat(input.value);
      if (val > 0) state.budget[input.dataset.cat] = val;
      else delete state.budget[input.dataset.cat];
    });
    saveBudget(); renderBudgetProgress(); renderInsightCards();
    showToast('Budget Saved', 'Your budget has been updated.', 'success');
  });

  // Reports
  document.getElementById('generate-report-btn').addEventListener('click', generateReport);
  document.getElementById('export-csv-btn').addEventListener('click', exportCSV);
  document.getElementById('export-json-btn').addEventListener('click', exportJSON);
  document.getElementById('import-csv-input').addEventListener('change', e => { if (e.target.files[0]) { importCSV(e.target.files[0]); e.target.value=''; } });
  document.getElementById('import-json-input').addEventListener('change', e => { if (e.target.files[0]) { importJSON(e.target.files[0]); e.target.value=''; } });

  // Settings
  document.getElementById('currency-select').addEventListener('change', e => {
    state.currency = e.target.value; saveCurrency(); renderAll();
    showToast('Currency Updated', `Now showing ${state.currency}`, 'info');
  });
  document.getElementById('clear-data-btn').addEventListener('click', () => {
    if (confirm('Are you sure? This will delete all your transactions.')) {
      state.transactions = []; saveTransactions(); renderAll();
      showToast('Cleared', 'All transactions removed.', 'warning');
    }
  });
  document.getElementById('load-sample-btn').addEventListener('click', loadSampleData);

  // Keyboard
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal(); closeDeleteModal(); }
  });
}
