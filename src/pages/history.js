/**
 * Utpala POS — Page: History (Phase 4 — Enhanced with Export)
 */
import { iconRaw } from '../icons.js';
import { getHistoryTickets } from '../store.js';
import { formatLocation, getMapsUrl } from '../gps.js';
import { toast } from '../main.js';

function fmtTime(ts) {
  return new Date(ts).toLocaleString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
    day: '2-digit', month: 'short',
  });
}

function exportHistoryCSV(tickets) {
  const headers = ['Ticket ID', 'Vehicle No', 'Type', 'Rate', 'Payment', 'Entry', 'Exit', 'Duration (hrs)', 'Charge (Rs)'];
  const rows = tickets.map(t => [
    t.id,
    t.vehicleNo,
    t.type,
    t.rate,
    t.payment || 'Cash',
    new Date(t.entryTime).toLocaleString('en-IN'),
    t.exitTime ? new Date(t.exitTime).toLocaleString('en-IN') : '',
    t.durationHours || '',
    t.charge || 0,
  ]);
  const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `utpala_history_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function renderHistory() {
  const tickets = await getHistoryTickets();
  const totalRevenue = tickets.reduce((sum, t) => sum + (t.charge || 0), 0);
  const cashTotal = tickets.filter(t => t.payment === 'Cash').reduce((s, t) => s + (t.charge || 0), 0);
  const upiTotal = tickets.filter(t => t.payment === 'UPI').reduce((s, t) => s + (t.charge || 0), 0);
  const freeCount = tickets.filter(t => t.payment === 'Free').length;

  return `
    <div class="fade-up">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;flex-wrap:wrap;gap:12px;">
        <h1 class="page-title" style="margin:0;">${iconRaw('history')} Ticket History</h1>
        ${tickets.length > 0 ? `
          <button class="btn btn--ghost btn--sm" id="btn-export-history">
            ${iconRaw('download')} Export CSV
          </button>
        ` : ''}
      </div>

      ${tickets.length > 0 ? `
        <div class="stats-grid" style="margin-bottom:24px;">
          <div class="card stat-card">
            <div class="stat-icon stat-icon--green">${iconRaw('wallet')}</div>
            <div class="stat-label">Total Revenue</div>
            <div class="stat-value">Rs. ${totalRevenue.toLocaleString()}</div>
          </div>
          <div class="card stat-card">
            <div class="stat-icon stat-icon--blue">${iconRaw('ticket')}</div>
            <div class="stat-label">Completed Tickets</div>
            <div class="stat-value">${tickets.length}</div>
          </div>
          <div class="card stat-card">
            <div class="stat-icon stat-icon--amber">${iconRaw('wallet')}</div>
            <div class="stat-label">Payment Split</div>
            <div class="stat-value" style="font-size:1rem;">
              <span style="color:var(--c-success);">💵 ${cashTotal.toLocaleString()}</span>
              <span style="margin:0 4px;">·</span>
              <span style="color:var(--c-info);">📱 ${upiTotal.toLocaleString()}</span>
              <span style="margin:0 4px;">·</span>
              <span style="color:var(--c-text-dim);">🆓 ${freeCount}</span>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="card" style="padding: 0;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Vehicle</th>
                <th>Type</th>
                <th>Payment</th>
                <th>Entry</th>
                <th>Exit</th>
                <th>Hrs</th>
                <th>Charge</th>
                <th>GPS</th>
              </tr>
            </thead>
            <tbody>
              ${tickets.length > 0 ? tickets.map(t => `
                <tr>
                  <td style="font-weight:600;">${t.id}</td>
                  <td>${t.vehicleNo}</td>
                  <td>${t.type}</td>
                  <td><span class="badge badge--${(t.payment || 'Cash').toLowerCase()}">${t.payment || 'Cash'}</span></td>
                  <td>${fmtTime(t.entryTime)}</td>
                  <td>${t.exitTime ? fmtTime(t.exitTime) : '—'}</td>
                  <td>${t.durationHours || '—'}</td>
                  <td style="font-weight:600;color:${t.payment === 'Free' ? 'var(--c-text-dim)' : 'var(--c-success)'};">${t.payment === 'Free' ? 'Free' : `Rs. ${t.charge || 0}`}</td>
                  <td>${t.location
                    ? `<a href="${getMapsUrl(t.location)}" target="_blank" style="color:var(--c-info);font-size:0.75rem;">📍 Map</a>`
                    : '<span style="color:var(--c-text-dim);">—</span>'
                  }</td>
                </tr>
              `).join('') : `
                <tr>
                  <td colspan="9" style="text-align:center;padding:40px;color:var(--c-text-dim);">
                    No history yet. Exit a vehicle to see records here.
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function attachHistoryListeners() {
  document.getElementById('btn-export-history')?.addEventListener('click', async () => {
    const tickets = await getHistoryTickets();
    exportHistoryCSV(tickets);
    toast('📄 History exported to CSV!', 'success');
  });
}
