/**
 * Utpala POS — Main Application Entry Point
 * v0.4.0 — Phase 4 & 5: Business Logic + Polish
 * Wires up navigation, page rendering, and the app shell.
 */
import './style.css';
import { iconRaw } from './icons.js';
import { seedDemoData, getActiveShift } from './store.js';

// ---- Page Imports ----
import { renderDashboard, attachDashboardListeners } from './pages/dashboard.js';
import { renderIssueTicket, attachIssueTicketListeners } from './pages/issue.js';
import { renderActiveTickets, attachActiveListeners } from './pages/active.js';
import { renderHistory, attachHistoryListeners } from './pages/history.js';
import { renderReports, attachReportsListeners } from './pages/reports.js';
import { renderSettings, attachSettingsListeners } from './pages/settings.js';

let currentPage = 'dashboard';

// ---- Toast Notification ----
export function toast(message, type = 'info') {
  const root = document.getElementById('notification-root');
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(30px)';
    el.style.transition = 'all 0.3s ease';
    setTimeout(() => el.remove(), 300);
  }, 2800);
}

// ---- Navigation ----
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'issue',     label: 'Issue Ticket', icon: 'ticket' },
  { id: 'active',    label: 'Active', icon: 'list' },
  { id: 'history',   label: 'History', icon: 'history' },
  { id: 'reports',   label: 'Reports', icon: 'chart' },
  { id: 'settings',  label: 'Settings', icon: 'settings' },
];

export async function navigate(page) {
  currentPage = page;
  const container = document.getElementById('page-container');

  // Page exit animation
  container.classList.add('page-exit');
  await new Promise(r => setTimeout(r, 150));

  container.innerHTML = '<div style="text-align:center;padding:60px;color:var(--c-text-dim)"><div class="spinner"></div></div>';

  let html = '';
  switch (page) {
    case 'dashboard': html = await renderDashboard(); break;
    case 'issue': html = await renderIssueTicket(); break;
    case 'active': html = await renderActiveTickets(); break;
    case 'history': html = await renderHistory(); break;
    case 'reports': html = await renderReports(); break;
    case 'settings': html = await renderSettings(); break;
    default: html = await renderDashboard();
  }

  container.classList.remove('page-exit');
  container.innerHTML = html;
  container.classList.add('page-enter');
  requestAnimationFrame(() => {
    setTimeout(() => container.classList.remove('page-enter'), 400);
  });

  // Attach page-specific event listeners
  if (page === 'dashboard') attachDashboardListeners();
  if (page === 'issue') attachIssueTicketListeners();
  if (page === 'active') attachActiveListeners();
  if (page === 'history') attachHistoryListeners();
  if (page === 'reports') attachReportsListeners();
  if (page === 'settings') attachSettingsListeners();

  // Update nav state
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  document.querySelectorAll('.bottom-nav__item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
}

// ---- App Shell ----
async function renderShell() {
  const app = document.getElementById('app');
  const shift = await getActiveShift();
  const operatorInitial = shift ? shift.operatorName.charAt(0).toUpperCase() : 'A';
  const operatorName = shift ? shift.operatorName : 'Admin';
  const operatorRole = shift ? 'Operator' : 'Super User';

  app.innerHTML = `
    <!-- Desktop Sidebar -->
    <nav class="sidebar">
      <div class="sidebar__logo">
        <img src="/src/assets/logo.png" alt="Utpala" class="sidebar__logo-img">
        <div class="sidebar__logo-text">Utpala <b>POS</b></div>
      </div>

      <div class="sidebar__nav">
        ${NAV_ITEMS.map(n => `
          <div class="nav-item ${n.id === currentPage ? 'active' : ''}" data-page="${n.id}">
            ${iconRaw(n.icon)}
            <span>${n.label}</span>
          </div>
        `).join('')}
      </div>

      <div class="sidebar__footer">
        <div class="sidebar__avatar">${operatorInitial}</div>
        <div class="sidebar__user-info">
          <div class="sidebar__user-name">${operatorName}</div>
          <div class="sidebar__user-role">${operatorRole}</div>
        </div>
        ${shift ? `<div class="sidebar__shift-dot" title="Shift Active"></div>` : ''}
      </div>
    </nav>

    <!-- Main Area -->
    <div class="main">
      <header class="topbar">
        <div class="topbar__search">
          ${iconRaw('search')}
          <input type="text" placeholder="Search vehicle number..." id="global-search">
        </div>
        <div class="topbar__status">
          <div class="topbar__badge">
            <span class="topbar__dot"></span>
            <span>Online</span>
          </div>
          ${shift ? `
            <div class="topbar__badge" style="color:var(--c-success);">
              ${iconRaw('user')}
              <span>${shift.operatorName}</span>
            </div>
          ` : ''}
          <div class="topbar__badge">
            ${iconRaw('printer')}
            <span>Printer Ready</span>
          </div>
        </div>
      </header>

      <div class="page-wrap" id="page-container">
        <!-- Page content rendered here -->
      </div>
    </div>

    <!-- Mobile Bottom Nav -->
    <nav class="bottom-nav">
      ${NAV_ITEMS.map(n => `
        <div class="bottom-nav__item ${n.id === currentPage ? 'active' : ''}" data-page="${n.id}">
          ${iconRaw(n.icon)}
          <span>${n.label}</span>
        </div>
      `).join('')}
    </nav>
  `;

  // Attach nav click handlers
  document.querySelectorAll('.nav-item, .bottom-nav__item').forEach(el => {
    el.addEventListener('click', () => navigate(el.dataset.page));
  });

  // Search handler
  document.getElementById('global-search')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      toast(`Searching: "${e.target.value}"...`);
    }
  });
}

// ---- Init ----
async function init() {
  await seedDemoData();
  await renderShell();
  await navigate('dashboard');
}

document.addEventListener('DOMContentLoaded', init);
