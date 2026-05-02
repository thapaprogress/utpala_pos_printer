/**
 * Utpala POS — Page: Active Tickets (Phase 4 — Payment Tracking)
 * Shows photo, GPS, QR, and payment selection on exit.
 */
import { iconRaw } from '../icons.js';
import { getActiveTickets, exitTicket } from '../store.js';
import { toast, navigate } from '../main.js';
import { formatLocation, getMapsUrl } from '../gps.js';
import { printReceipt } from '../printer.js';

function fmtTime(ts) {
  return new Date(ts).toLocaleString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
    day: '2-digit', month: 'short',
  });
}

function duration(entryTs) {
  const diff = Date.now() - entryTs;
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function estimateCharge(entryTs, rate) {
  const diff = Date.now() - entryTs;
  const hrs = Math.max(1, Math.ceil(diff / 3600000));
  return hrs * rate;
}

export async function renderActiveTickets() {
  const tickets = await getActiveTickets();

  return `
    <div class="fade-up">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;flex-wrap:wrap;gap:12px;">
        <h1 class="page-title" style="margin:0;">${iconRaw('list')} Active Vehicles (${tickets.length})</h1>
        <button class="btn btn--primary btn--sm" onclick="window.__navigate('issue')">
          ${iconRaw('plus')} Issue New
        </button>
      </div>

      ${tickets.length === 0 ? `
        <div class="card" style="text-align:center;padding:60px;">
          <div style="font-size:3rem;margin-bottom:16px;">🅿️</div>
          <p style="color:var(--c-text-dim);font-size:1.1rem;">No active vehicles right now.</p>
          <button class="btn btn--primary" style="margin-top:16px;" onclick="window.__navigate('issue')">
            ${iconRaw('plus')} Issue New Ticket
          </button>
        </div>
      ` : `
        <div class="active-grid">
          ${tickets.map(t => {
            const est = estimateCharge(t.entryTime, t.rate);
            return `
            <div class="card active-card fade-up" data-id="${t.id}">
              <div class="active-card__header">
                <div>
                  <div class="active-card__id">${t.id}</div>
                  <div class="active-card__vehicle">${t.vehicleNo}</div>
                </div>
                <span class="badge badge--active">● Active</span>
              </div>

              <div class="active-card__body">
                <div class="active-card__meta">
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Type</span>
                    <span>${t.type}</span>
                  </div>
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Rate</span>
                    <span>Rs. ${t.rate}/hr</span>
                  </div>
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Entry</span>
                    <span>${fmtTime(t.entryTime)}</span>
                  </div>
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Duration</span>
                    <span style="color:var(--c-warn);font-weight:600;">${duration(t.entryTime)}</span>
                  </div>
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Est. Charge</span>
                    <span style="color:var(--c-success);font-weight:700;">Rs. ${est}</span>
                  </div>
                  <div class="active-card__meta-item">
                    <span class="active-card__label">Payment</span>
                    <span>${t.payment || 'Cash'}</span>
                  </div>
                  ${t.operatorName ? `
                    <div class="active-card__meta-item">
                      <span class="active-card__label">Operator</span>
                      <span>${t.operatorName}</span>
                    </div>
                  ` : ''}
                  ${t.location ? `
                    <div class="active-card__meta-item">
                      <span class="active-card__label">GPS</span>
                      <a href="${getMapsUrl(t.location)}" target="_blank" style="color:var(--c-info);font-size:0.78rem;">${formatLocation(t.location)}</a>
                    </div>
                  ` : ''}
                </div>

                ${t.photo ? `
                  <div class="active-card__photo">
                    <img src="${t.photo}" alt="Vehicle ${t.vehicleNo}">
                  </div>
                ` : ''}
              </div>

              <!-- Payment Selection on Exit -->
              <div class="exit-payment" id="exit-panel-${t.id}" style="display:none;">
                <div class="exit-payment__label">Select Payment Mode:</div>
                <div class="exit-payment__options">
                  <button class="exit-pay-btn exit-pay-btn--active" data-pay="Cash" data-tid="${t.id}">💵 Cash</button>
                  <button class="exit-pay-btn" data-pay="UPI" data-tid="${t.id}">📱 UPI</button>
                  <button class="exit-pay-btn" data-pay="Free" data-tid="${t.id}">🆓 Free</button>
                </div>
                <button class="btn btn--primary btn--sm btn-confirm-exit" data-id="${t.id}" style="width:100%;margin-top:10px;">
                  ${iconRaw('check')} Confirm Exit — Rs. ${est}
                </button>
              </div>

              <div class="active-card__actions" id="actions-${t.id}">
                <button class="btn btn--ghost btn--sm btn-reprint" data-id="${t.id}">
                  ${iconRaw('printer')} Reprint
                </button>
                <button class="btn btn--danger btn--sm btn-exit" data-id="${t.id}">
                  ${iconRaw('x')} Mark Exit
                </button>
              </div>
            </div>
          `;}).join('')}
        </div>
      `}
    </div>
  `;
}

export function attachActiveListeners() {
  // Make navigate available globally for the empty-state button
  window.__navigate = navigate;

  // Exit buttons — show payment selection panel
  document.querySelectorAll('.btn-exit').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const panel = document.getElementById(`exit-panel-${id}`);
      const actions = document.getElementById(`actions-${id}`);
      if (panel) {
        panel.style.display = 'block';
        actions.style.display = 'none';
      }
    });
  });

  // Payment mode selection
  document.querySelectorAll('.exit-pay-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.tid;
      // Deselect siblings
      document.querySelectorAll(`.exit-pay-btn[data-tid="${tid}"]`).forEach(b => b.classList.remove('exit-pay-btn--active'));
      btn.classList.add('exit-pay-btn--active');

      // Update confirm button text if Free
      const confirmBtn = document.querySelector(`.btn-confirm-exit[data-id="${tid}"]`);
      if (confirmBtn && btn.dataset.pay === 'Free') {
        confirmBtn.innerHTML = `${iconRaw('check')} Confirm Exit — Free`;
      }
    });
  });

  // Confirm exit with selected payment
  document.querySelectorAll('.btn-confirm-exit').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      btn.disabled = true;
      btn.textContent = 'Processing...';

      // Get selected payment mode
      const selectedPay = document.querySelector(`.exit-pay-btn--active[data-tid="${id}"]`);
      const paymentMode = selectedPay ? selectedPay.dataset.pay : 'Cash';

      const result = await exitTicket(id, paymentMode);
      if (result) {
        const chargeText = result.payment === 'Free' ? 'Free' : `Rs. ${result.charge}`;
        toast(`${result.vehicleNo} exited — ${result.durationHours}h — ${chargeText} (${result.payment})`, 'success');
        navigate('active');
      }
    });
  });

  // Reprint buttons
  document.querySelectorAll('.btn-reprint').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const tickets = await getActiveTickets();
      const ticket = tickets.find(t => t.id === id);
      if (ticket) {
        printReceipt(ticket, ticket.qrDataUrl);
        toast('Reprinting ticket...', 'success');
      }
    });
  });
}
