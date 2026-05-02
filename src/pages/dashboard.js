/**
 * Utpala POS — Page: Dashboard (Phase 4 — Enhanced)
 * Shift management, payment breakdown, quick actions
 */
import { iconRaw } from '../icons.js';
import { getDayStats, getActiveTickets, getActiveShift, openShift, closeShift } from '../store.js';
import { toast, navigate } from '../main.js';

function fmtTime(ts) {
  if (!ts) return '-';
  return new Date(ts).toLocaleString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
    day: '2-digit', month: 'short',
  });
}

function shiftDuration(startTs) {
  const diff = Date.now() - startTs;
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export async function renderDashboard() {
  const stats = await getDayStats();
  const active = await getActiveTickets();
  const recent = active.slice(0, 6);
  const shift = await getActiveShift();

  // Revenue percentage for the donut visual
  const cashPct = stats.revenue > 0 ? Math.round(stats.cash / stats.revenue * 100) : 0;
  const upiPct = stats.revenue > 0 ? Math.round(stats.upi / stats.revenue * 100) : 0;

  return `
    <div class="fade-up">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 24px; flex-wrap:wrap; gap:12px;">
        <h1 class="page-title" style="margin:0;">${iconRaw('dashboard')} Dashboard</h1>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn--ghost btn--sm" onclick="window.__navigate('reports')">
            ${iconRaw('chart')} View Reports
          </button>
          <button id="btn-toggle-shift" class="btn ${shift ? 'btn--danger' : 'btn--primary'} btn--sm pulse-glow">
            ${shift ? `${iconRaw('clock')} Close Shift` : `${iconRaw('user')} Open Shift`}
          </button>
        </div>
      </div>

      <!-- Shift Status Banner -->
      ${shift ? `
        <div class="card shift-banner shift-banner--active">
          <div class="shift-banner__info">
            <div class="shift-banner__status">
              <span class="shift-dot shift-dot--active"></span>
              <span style="font-weight:600;color:var(--c-success);">Shift Active</span>
            </div>
            <div class="shift-banner__details">
              <span>${iconRaw('user')} <strong>${shift.operatorName}</strong></span>
              <span class="shift-separator">•</span>
              <span>ID: ${shift.id}</span>
              <span class="shift-separator">•</span>
              <span>Started: ${fmtTime(shift.startTime)}</span>
              <span class="shift-separator">•</span>
              <span style="color:var(--c-warn);font-weight:600;">⏱ ${shiftDuration(shift.startTime)}</span>
            </div>
          </div>
        </div>
      ` : `
        <div class="card shift-banner shift-banner--inactive">
          <div class="shift-banner__info">
            <div class="shift-banner__status">
              <span class="shift-dot shift-dot--inactive"></span>
              <span style="font-weight:600;color:var(--c-danger);">No Active Shift</span>
            </div>
            <div class="shift-banner__details">
              <span>Open a shift to begin issuing tickets and tracking revenue.</span>
            </div>
          </div>
        </div>
      `}

      <!-- Stats Grid -->
      <div class="stats-grid stagger">
        <div class="card stat-card fade-up revenue-card" style="grid-column: span 2;">
          <div class="stat-icon stat-icon--blue">${iconRaw('wallet')}</div>
          <div class="stat-label">Today's Revenue</div>
          <div class="stat-value" style="font-size:2rem;">Rs. ${stats.revenue.toLocaleString()}</div>
          <div class="payment-breakdown">
            <div class="payment-chip payment-chip--cash">
              <span class="payment-chip__label">💵 Cash</span>
              <span class="payment-chip__value">Rs. ${stats.cash.toLocaleString()}</span>
              ${stats.revenue > 0 ? `<span class="payment-chip__pct">${cashPct}%</span>` : ''}
            </div>
            <div class="payment-chip payment-chip--upi">
              <span class="payment-chip__label">📱 UPI</span>
              <span class="payment-chip__value">Rs. ${stats.upi.toLocaleString()}</span>
              ${stats.revenue > 0 ? `<span class="payment-chip__pct">${upiPct}%</span>` : ''}
            </div>
            <div class="payment-chip payment-chip--free">
              <span class="payment-chip__label">🆓 Free</span>
              <span class="payment-chip__value">${stats.free} passes</span>
            </div>
          </div>
        </div>

        <div class="card stat-card fade-up">
          <div class="stat-icon stat-icon--green">${iconRaw('car')}</div>
          <div class="stat-label">Active Vehicles</div>
          <div class="stat-value">${stats.activeCount}</div>
          <div class="stat-trend">Currently parked</div>
        </div>

        <div class="card stat-card fade-up">
          <div class="stat-icon stat-icon--amber">${iconRaw('ticket')}</div>
          <div class="stat-label">Today's Tickets</div>
          <div class="stat-value">${stats.todayCount}</div>
          <div class="stat-trend trend-up">Issued today</div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="quick-actions">
        <button class="quick-action-btn" onclick="window.__navigate('issue')">
          ${iconRaw('plus')}
          <span>Issue Ticket</span>
        </button>
        <button class="quick-action-btn" onclick="window.__navigate('active')">
          ${iconRaw('list')}
          <span>View Active</span>
        </button>
        <button class="quick-action-btn" onclick="window.__navigate('reports')">
          ${iconRaw('chart')}
          <span>Reports</span>
        </button>
        <button class="quick-action-btn" onclick="window.__navigate('settings')">
          ${iconRaw('settings')}
          <span>Settings</span>
        </button>
      </div>

      <h2 style="margin-bottom: 16px; font-size: 1.1rem;">Recently Parked</h2>
      <div class="card" style="padding: 0;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Vehicle No.</th>
                <th>Type</th>
                <th>Entry</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${recent.length > 0 ? recent.map(t => `
                <tr>
                  <td style="font-weight:600;">${t.id}</td>
                  <td>${t.vehicleNo}</td>
                  <td>${t.type}</td>
                  <td>${fmtTime(t.entryTime)}</td>
                  <td><span class="badge badge--${(t.payment || 'Cash').toLowerCase()}">${t.payment || 'Cash'}</span></td>
                  <td><span class="badge badge--active">● Active</span></td>
                </tr>
              `).join('') : `<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--c-text-dim);">No active vehicles. Issue a ticket to get started!</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function attachDashboardListeners() {
  // Make navigate available globally for the onclick handlers
  window.__navigate = navigate;

  const btn = document.getElementById('btn-toggle-shift');
  if (btn) {
    btn.addEventListener('click', async () => {
      const active = await getActiveShift();
      if (active) {
        if (confirm(`Close shift for ${active.operatorName}?\n\nShift: ${active.id}\nDuration: ${shiftDuration(active.startTime)}`)) {
          const closed = await closeShift();
          toast(`Shift closed — Revenue: Rs. ${closed.totalRevenue || 0} | Tickets: ${closed.ticketCount || 0}`, 'success');
          // Re-render entire shell to update sidebar
          location.reload();
        }
      } else {
        const operatorName = prompt("Enter Operator Name:");
        if (operatorName && operatorName.trim()) {
          await openShift(operatorName.trim());
          toast(`Shift opened for ${operatorName.trim()} ✓`, 'success');
          // Re-render entire shell to update sidebar
          location.reload();
        }
      }
    });
  }
}
