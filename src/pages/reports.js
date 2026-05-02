/**
 * Utpala POS — Page: Reports (Phase 4)
 * Daily / Weekly / Monthly revenue reports with payment breakdown,
 * shift summaries, and CSV/PDF data export.
 */
import { iconRaw } from '../icons.js';
import { getAllTickets, getAllShifts } from '../store.js';
import { toast } from '../main.js';

// ---- Helpers ----
function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtTime(ts) {
  return new Date(ts).toLocaleString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
    day: '2-digit', month: 'short',
  });
}

function getStartOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function getStartOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function getStartOfMonth(date) {
  const d = new Date(date);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// ---- Report Data Generators ----
function computeReport(tickets, from, to) {
  const rangeTickets = tickets.filter(t => {
    const ts = t.exitTime || t.entryTime;
    return ts >= from && ts < to;
  });

  const exited = rangeTickets.filter(t => t.status === 'Exited');
  const active = rangeTickets.filter(t => t.status === 'Active');

  const totalRevenue = exited.reduce((s, t) => s + (t.charge || 0), 0);
  const cashRevenue = exited.filter(t => t.payment === 'Cash').reduce((s, t) => s + (t.charge || 0), 0);
  const upiRevenue = exited.filter(t => t.payment === 'UPI').reduce((s, t) => s + (t.charge || 0), 0);
  const freeCount = exited.filter(t => t.payment === 'Free').length;

  // Vehicle type breakdown
  const typeBreakdown = {};
  rangeTickets.forEach(t => {
    if (!typeBreakdown[t.type]) typeBreakdown[t.type] = { count: 0, revenue: 0 };
    typeBreakdown[t.type].count++;
    if (t.status === 'Exited') typeBreakdown[t.type].revenue += (t.charge || 0);
  });

  // Hourly distribution (for daily reports)
  const hourlyDist = Array(24).fill(0);
  rangeTickets.forEach(t => {
    const hr = new Date(t.entryTime).getHours();
    hourlyDist[hr]++;
  });

  // Average duration
  const durations = exited.filter(t => t.durationHours).map(t => t.durationHours);
  const avgDuration = durations.length > 0
    ? (durations.reduce((s, d) => s + d, 0) / durations.length).toFixed(1)
    : 0;

  return {
    total: rangeTickets.length,
    exitedCount: exited.length,
    activeCount: active.length,
    totalRevenue,
    cashRevenue,
    upiRevenue,
    freeCount,
    typeBreakdown,
    hourlyDist,
    avgDuration,
    tickets: rangeTickets,
  };
}

// ---- CSV Export ----
function exportCSV(tickets, filename) {
  const headers = ['Ticket ID', 'Vehicle No', 'Type', 'Rate', 'Payment', 'Entry Time', 'Exit Time', 'Duration (hrs)', 'Charge (Rs)', 'Status'];
  const rows = tickets.map(t => [
    t.id,
    t.vehicleNo,
    t.type,
    t.rate,
    t.payment || 'Cash',
    new Date(t.entryTime).toLocaleString('en-IN'),
    t.exitTime ? new Date(t.exitTime).toLocaleString('en-IN') : '',
    t.durationHours || '',
    t.charge || '',
    t.status,
  ]);

  const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---- PDF Export (HTML-based print) ----
function exportPDF(report, periodLabel) {
  const typeRows = Object.entries(report.typeBreakdown).map(([type, data]) =>
    `<tr><td>${type}</td><td>${data.count}</td><td style="text-align:right;">Rs. ${data.revenue.toLocaleString()}</td></tr>`
  ).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Utpala POS — ${periodLabel} Report</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1e293b; }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { font-size: 24px; color: #6366f1; }
        .header p { font-size: 13px; color: #64748b; margin-top: 4px; }
        .section { margin-bottom: 24px; }
        .section h2 { font-size: 16px; color: #334155; margin-bottom: 10px; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px; }
        .stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px; }
        .stat-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; text-align: center; }
        .stat-box .label { font-size: 11px; color: #64748b; text-transform: uppercase; }
        .stat-box .value { font-size: 22px; font-weight: 700; color: #1e293b; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { background: #f1f5f9; padding: 10px 12px; text-align: left; font-weight: 600; color: #475569; }
        td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
        .footer { text-align: center; font-size: 11px; color: #94a3b8; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; }
        @media print { body { padding: 15px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>UTPALA POS</h1>
        <p>${periodLabel} Revenue Report</p>
        <p>Generated: ${new Date().toLocaleString('en-IN')}</p>
      </div>

      <div class="stat-grid">
        <div class="stat-box">
          <div class="label">Total Revenue</div>
          <div class="value">Rs. ${report.totalRevenue.toLocaleString()}</div>
        </div>
        <div class="stat-box">
          <div class="label">Total Tickets</div>
          <div class="value">${report.total}</div>
        </div>
        <div class="stat-box">
          <div class="label">Avg Duration</div>
          <div class="value">${report.avgDuration}h</div>
        </div>
      </div>

      <div class="section">
        <h2>Payment Breakdown</h2>
        <div class="stat-grid">
          <div class="stat-box">
            <div class="label">Cash</div>
            <div class="value">Rs. ${report.cashRevenue.toLocaleString()}</div>
          </div>
          <div class="stat-box">
            <div class="label">UPI</div>
            <div class="value">Rs. ${report.upiRevenue.toLocaleString()}</div>
          </div>
          <div class="stat-box">
            <div class="label">Free Passes</div>
            <div class="value">${report.freeCount}</div>
          </div>
        </div>
      </div>

      <div class="section">
        <h2>Vehicle Type Breakdown</h2>
        <table>
          <thead><tr><th>Type</th><th>Tickets</th><th style="text-align:right;">Revenue</th></tr></thead>
          <tbody>${typeRows || '<tr><td colspan="3" style="text-align:center;color:#94a3b8;">No data</td></tr>'}</tbody>
        </table>
      </div>

      <div class="footer">
        Utpala POS v0.4.0 — Premium Parking Management System<br>
        This report was auto-generated. For queries contact your administrator.
      </div>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=800,height=900');
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.onload = () => {
      setTimeout(() => { printWindow.print(); }, 500);
    };
  }
}

// ---- Render ----
export async function renderReports() {
  const allTickets = await getAllTickets();
  const allShifts = await getAllShifts();
  const now = new Date();

  const todayStart = getStartOfDay(now);
  const weekStart = getStartOfWeek(now);
  const monthStart = getStartOfMonth(now);
  const tomorrow = todayStart + 86400000;

  const daily = computeReport(allTickets, todayStart, tomorrow);
  const weekly = computeReport(allTickets, weekStart, now.getTime());
  const monthly = computeReport(allTickets, monthStart, now.getTime());

  // Peak hour calculation
  const peakHour = daily.hourlyDist.indexOf(Math.max(...daily.hourlyDist));
  const peakHourLabel = peakHour >= 0 ? `${peakHour}:00 - ${peakHour + 1}:00` : 'N/A';

  // Bar chart visual (CSS-only) for hourly distribution
  const maxH = Math.max(...daily.hourlyDist, 1);
  const barChart = daily.hourlyDist.map((count, hr) => {
    const pct = (count / maxH * 100).toFixed(0);
    const label = hr % 3 === 0 ? `${hr}` : '';
    return `
      <div class="bar-col" title="${hr}:00 — ${count} tickets">
        <div class="bar-fill" style="height:${pct}%"></div>
        <span class="bar-label">${label}</span>
      </div>
    `;
  }).join('');

  // Recent shifts
  const recentShifts = allShifts.slice(0, 5);

  return `
    <div class="fade-up">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;flex-wrap:wrap;gap:12px;">
        <h1 class="page-title" style="margin:0;">${iconRaw('chart')} Reports & Analytics</h1>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn btn--ghost btn--sm" id="btn-export-csv">${iconRaw('download')} Export CSV</button>
          <button class="btn btn--primary btn--sm" id="btn-export-pdf">${iconRaw('download')} Export PDF</button>
        </div>
      </div>

      <!-- Period Tabs -->
      <div class="report-tabs" id="report-tabs">
        <button class="report-tab active" data-period="daily">Today</button>
        <button class="report-tab" data-period="weekly">This Week</button>
        <button class="report-tab" data-period="monthly">This Month</button>
      </div>

      <!-- Revenue Summary -->
      <div class="stats-grid stagger" id="report-stats">
        <div class="card stat-card fade-up" style="grid-column:span 2;">
          <div class="stat-icon stat-icon--blue">${iconRaw('wallet')}</div>
          <div class="stat-label" id="rpt-period-label">Today's Revenue</div>
          <div class="stat-value" id="rpt-revenue">Rs. ${daily.totalRevenue.toLocaleString()}</div>
          <div class="stat-trend" id="rpt-payment-split">
            <span class="rpt-cash-badge">💵 Cash: <b>Rs. ${daily.cashRevenue.toLocaleString()}</b></span>
            <span class="rpt-upi-badge">📱 UPI: <b>Rs. ${daily.upiRevenue.toLocaleString()}</b></span>
            <span>🆓 Free: <b>${daily.freeCount}</b></span>
          </div>
        </div>
        <div class="card stat-card fade-up">
          <div class="stat-icon stat-icon--green">${iconRaw('ticket')}</div>
          <div class="stat-label">Total Tickets</div>
          <div class="stat-value" id="rpt-total">${daily.total}</div>
          <div class="stat-trend"><span id="rpt-exited">${daily.exitedCount} exited</span> • <span id="rpt-active">${daily.activeCount} active</span></div>
        </div>
        <div class="card stat-card fade-up">
          <div class="stat-icon stat-icon--amber">${iconRaw('history')}</div>
          <div class="stat-label">Avg Duration</div>
          <div class="stat-value" id="rpt-avg-dur">${daily.avgDuration}h</div>
          <div class="stat-trend">Per vehicle</div>
        </div>
      </div>

      <!-- Hourly Distribution Chart -->
      <div class="card fade-up" style="margin-bottom:24px;">
        <h3 style="margin-bottom:16px;">📊 Hourly Distribution (Today)</h3>
        <div class="bar-chart" id="bar-chart">
          ${barChart}
        </div>
        <div style="text-align:center;margin-top:10px;font-size:0.82rem;color:var(--c-text-dim);">
          Peak Hour: <strong style="color:var(--c-warn);">${peakHourLabel}</strong>
        </div>
      </div>

      <!-- Vehicle Type Breakdown -->
      <div class="card fade-up" style="margin-bottom:24px;">
        <h3 style="margin-bottom:16px;">🚗 Vehicle Type Breakdown</h3>
        <div class="type-breakdown" id="type-breakdown">
          ${Object.entries(daily.typeBreakdown).length > 0
            ? Object.entries(daily.typeBreakdown).map(([type, data]) => `
              <div class="type-bar-row">
                <div class="type-bar-label">
                  <span>${iconRaw(type.toLowerCase()) || iconRaw('car')} ${type}</span>
                  <span style="color:var(--c-text-dim);font-size:0.82rem;">${data.count} tickets</span>
                </div>
                <div class="type-bar-track">
                  <div class="type-bar-fill" style="width:${Math.max(5, data.count / Math.max(1, daily.total) * 100)}%;">
                    Rs. ${data.revenue.toLocaleString()}
                  </div>
                </div>
              </div>
            `).join('')
            : '<div style="text-align:center;padding:30px;color:var(--c-text-dim);">No data for this period</div>'
          }
        </div>
      </div>

      <!-- Shift History -->
      <div class="card fade-up" style="margin-bottom:24px;">
        <h3 style="margin-bottom:16px;">👤 Recent Shifts</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Shift ID</th>
                <th>Operator</th>
                <th>Started</th>
                <th>Ended</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${recentShifts.length > 0 ? recentShifts.map(s => `
                <tr>
                  <td style="font-weight:600;">${s.id}</td>
                  <td>${s.operatorName}</td>
                  <td>${fmtTime(s.startTime)}</td>
                  <td>${s.endTime ? fmtTime(s.endTime) : '<span style="color:var(--c-success);">Ongoing</span>'}</td>
                  <td><span class="badge ${s.status === 'Open' ? 'badge--active' : 'badge--exited'}">${s.status === 'Open' ? '● Open' : '○ Closed'}</span></td>
                </tr>
              `).join('') : `
                <tr><td colspan="5" style="text-align:center;padding:30px;color:var(--c-text-dim);">No shift records yet</td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function attachReportsListeners() {
  const tabs = document.querySelectorAll('.report-tab');

  // Store computed reports for export
  let currentReport = null;
  let currentPeriodLabel = 'Today';

  async function loadReport(period) {
    const allTickets = await getAllTickets();
    const now = new Date();
    let from, to, label;

    switch (period) {
      case 'daily':
        from = getStartOfDay(now);
        to = from + 86400000;
        label = 'Today';
        break;
      case 'weekly':
        from = getStartOfWeek(now);
        to = now.getTime();
        label = 'This Week';
        break;
      case 'monthly':
        from = getStartOfMonth(now);
        to = now.getTime();
        label = 'This Month';
        break;
      default:
        from = getStartOfDay(now);
        to = from + 86400000;
        label = 'Today';
    }

    const report = computeReport(allTickets, from, to);
    currentReport = report;
    currentPeriodLabel = label;

    // Update stats
    document.getElementById('rpt-period-label').textContent = `${label}'s Revenue`;
    document.getElementById('rpt-revenue').textContent = `Rs. ${report.totalRevenue.toLocaleString()}`;
    document.getElementById('rpt-total').textContent = report.total;
    document.getElementById('rpt-exited').textContent = `${report.exitedCount} exited`;
    document.getElementById('rpt-active').textContent = `${report.activeCount} active`;
    document.getElementById('rpt-avg-dur').textContent = `${report.avgDuration}h`;

    // Update payment split
    const splitEl = document.getElementById('rpt-payment-split');
    if (splitEl) {
      splitEl.innerHTML = `
        <span class="rpt-cash-badge">💵 Cash: <b>Rs. ${report.cashRevenue.toLocaleString()}</b></span>
        <span class="rpt-upi-badge">📱 UPI: <b>Rs. ${report.upiRevenue.toLocaleString()}</b></span>
        <span>🆓 Free: <b>${report.freeCount}</b></span>
      `;
    }

    // Update type breakdown
    const tbEl = document.getElementById('type-breakdown');
    if (tbEl) {
      if (Object.entries(report.typeBreakdown).length > 0) {
        tbEl.innerHTML = Object.entries(report.typeBreakdown).map(([type, data]) => `
          <div class="type-bar-row">
            <div class="type-bar-label">
              <span>${iconRaw(type.toLowerCase()) || iconRaw('car')} ${type}</span>
              <span style="color:var(--c-text-dim);font-size:0.82rem;">${data.count} tickets</span>
            </div>
            <div class="type-bar-track">
              <div class="type-bar-fill" style="width:${Math.max(5, data.count / Math.max(1, report.total) * 100)}%;">
                Rs. ${data.revenue.toLocaleString()}
              </div>
            </div>
          </div>
        `).join('');
      } else {
        tbEl.innerHTML = '<div style="text-align:center;padding:30px;color:var(--c-text-dim);">No data for this period</div>';
      }
    }
  }

  // Initial load
  loadReport('daily');

  // Tab switching
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      loadReport(tab.dataset.period);
    });
  });

  // CSV Export
  document.getElementById('btn-export-csv')?.addEventListener('click', async () => {
    const allTickets = await getAllTickets();
    const filename = `utpala_report_${new Date().toISOString().slice(0, 10)}.csv`;
    exportCSV(allTickets, filename);
    toast('📄 CSV exported successfully!', 'success');
  });

  // PDF Export
  document.getElementById('btn-export-pdf')?.addEventListener('click', async () => {
    if (currentReport) {
      exportPDF(currentReport, currentPeriodLabel);
      toast('📑 PDF report generated!', 'success');
    } else {
      const allTickets = await getAllTickets();
      const now = new Date();
      const todayStart = getStartOfDay(now);
      const report = computeReport(allTickets, todayStart, todayStart + 86400000);
      exportPDF(report, 'Today');
      toast('📑 PDF report generated!', 'success');
    }
  });
}
