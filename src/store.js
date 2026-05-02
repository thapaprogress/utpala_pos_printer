/**
 * Utpala POS — Persistent Store (IndexedDB via simple wrapper)
 * v0.4.0 — Enhanced with rate engine, payment tracking, shift association.
 * Offline-first data layer for tickets, settings, shifts, and history.
 */

const DB_NAME = 'utpala_pos';
const DB_VERSION = 2;
let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('tickets')) {
        const store = d.createObjectStore('tickets', { keyPath: 'id' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('entryTime', 'entryTime', { unique: false });
        store.createIndex('shiftId', 'shiftId', { unique: false });
      }
      if (!d.objectStoreNames.contains('settings')) {
        d.createObjectStore('settings', { keyPath: 'key' });
      }
      if (!d.objectStoreNames.contains('shifts')) {
        d.createObjectStore('shifts', { keyPath: 'id' });
      }
    };

    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

async function tx(storeName, mode, callback) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const result = callback(store);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
  });
}

// ---- Default Rate Configuration ----
const DEFAULT_RATES = [
  { name: 'Bike', rate: 20, icon: 'bike' },
  { name: 'Car', rate: 50, icon: 'car' },
  { name: 'Auto', rate: 30, icon: 'auto' },
  { name: 'Bus', rate: 80, icon: 'bus' },
  { name: 'Truck', rate: 100, icon: 'truck' },
  { name: 'Cycle', rate: 10, icon: 'cycle' },
];

// ---- Ticket Operations ----
export async function addTicket(ticket) {
  // Associate with active shift if available
  const activeShift = await getActiveShift();
  if (activeShift && !ticket.shiftId) {
    ticket.shiftId = activeShift.id;
    ticket.operatorName = activeShift.operatorName;
  }

  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('tickets', 'readwrite');
    t.objectStore('tickets').put(ticket);
    t.oncomplete = () => resolve(ticket);
    t.onerror = () => reject(t.error);
  });
}

export async function getTicket(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('tickets', 'readonly');
    const req = t.objectStore('tickets').get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllTickets() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('tickets', 'readonly');
    const req = t.objectStore('tickets').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function getActiveTickets() {
  const all = await getAllTickets();
  return all.filter(t => t.status === 'Active').sort((a, b) => b.entryTime - a.entryTime);
}

export async function getHistoryTickets() {
  const all = await getAllTickets();
  return all.filter(t => t.status === 'Exited').sort((a, b) => b.exitTime - a.exitTime);
}

export async function exitTicket(id, paymentMode = null) {
  const ticket = await getTicket(id);
  if (!ticket) return null;
  const now = Date.now();
  const durationMs = now - ticket.entryTime;
  const durationHours = Math.max(1, Math.ceil(durationMs / (1000 * 60 * 60)));

  // Use rate from the rate engine
  const rates = await getRates();
  const rateConfig = rates.find(r => r.name === ticket.type);
  const hourlyRate = rateConfig ? rateConfig.rate : ticket.rate;
  const charge = ticket.payment === 'Free' ? 0 : durationHours * hourlyRate;

  const updated = {
    ...ticket,
    status: 'Exited',
    exitTime: now,
    durationHours,
    charge,
    rate: hourlyRate,
    payment: paymentMode || ticket.payment || 'Cash',
  };
  await addTicket(updated);
  return updated;
}

// ---- Rate Engine ----
export async function getRates() {
  return await getSetting('vehicle_rates', DEFAULT_RATES);
}

export async function saveRates(rates) {
  await setSetting('vehicle_rates', rates);
}

export async function getRateForType(vehicleType) {
  const rates = await getRates();
  const found = rates.find(r => r.name === vehicleType);
  return found ? found.rate : 50; // default to 50 if not found
}

// ---- Settings Operations ----
export async function getSetting(key, defaultValue = null) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('settings', 'readonly');
    const req = t.objectStore('settings').get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : defaultValue);
    req.onerror = () => reject(req.error);
  });
}

export async function setSetting(key, value) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('settings', 'readwrite');
    t.objectStore('settings').put({ key, value });
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

// ---- Shift Operations ----
export async function openShift(operatorName) {
  const activeShift = await getActiveShift();
  if (activeShift) throw new Error("A shift is already active");
  
  const shift = {
    id: 'SHF-' + Date.now().toString(36).toUpperCase(),
    operatorName,
    startTime: Date.now(),
    endTime: null,
    status: 'Open',
    ticketCount: 0,
    totalRevenue: 0,
  };
  
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('shifts', 'readwrite');
    t.objectStore('shifts').put(shift);
    t.oncomplete = () => resolve(shift);
    t.onerror = () => reject(t.error);
  });
}

export async function closeShift() {
  const activeShift = await getActiveShift();
  if (!activeShift) throw new Error("No active shift to close");
  
  // Calculate shift stats
  const allTickets = await getAllTickets();
  const shiftTickets = allTickets.filter(t => t.shiftId === activeShift.id);
  const exitedInShift = shiftTickets.filter(t => t.status === 'Exited');

  activeShift.endTime = Date.now();
  activeShift.status = 'Closed';
  activeShift.ticketCount = shiftTickets.length;
  activeShift.totalRevenue = exitedInShift.reduce((s, t) => s + (t.charge || 0), 0);
  activeShift.cashRevenue = exitedInShift.filter(t => t.payment === 'Cash').reduce((s, t) => s + (t.charge || 0), 0);
  activeShift.upiRevenue = exitedInShift.filter(t => t.payment === 'UPI').reduce((s, t) => s + (t.charge || 0), 0);
  activeShift.freeCount = exitedInShift.filter(t => t.payment === 'Free').length;
  
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('shifts', 'readwrite');
    t.objectStore('shifts').put(activeShift);
    t.oncomplete = () => resolve(activeShift);
    t.onerror = () => reject(t.error);
  });
}

export async function getActiveShift() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('shifts', 'readonly');
    const req = t.objectStore('shifts').getAll();
    req.onsuccess = () => {
      const shifts = req.result || [];
      const open = shifts.find(s => s.status === 'Open');
      resolve(open || null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getAllShifts() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const t = database.transaction('shifts', 'readonly');
    const req = t.objectStore('shifts').getAll();
    req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.startTime - a.startTime));
    req.onerror = () => reject(req.error);
  });
}

// ---- Enhanced Stats ----
export async function getDayStats() {
  const all = await getAllTickets();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const ts = todayStart.getTime();

  const todayTickets = all.filter(t => t.entryTime >= ts);
  const active = all.filter(t => t.status === 'Active');
  
  const exitedToday = todayTickets.filter(t => t.status === 'Exited');
  
  const revenue = exitedToday.reduce((sum, t) => sum + (t.charge || 0), 0);
  const cash = exitedToday.filter(t => t.payment === 'Cash').reduce((sum, t) => sum + (t.charge || 0), 0);
  const upi = exitedToday.filter(t => t.payment === 'UPI').reduce((sum, t) => sum + (t.charge || 0), 0);
  const free = exitedToday.filter(t => t.payment === 'Free').length;
  const freeAmount = exitedToday.filter(t => t.payment === 'Free').reduce((sum, t) => sum + (t.charge || 0), 0);

  // Type breakdown
  const typeBreakdown = {};
  todayTickets.forEach(t => {
    if (!typeBreakdown[t.type]) typeBreakdown[t.type] = 0;
    typeBreakdown[t.type]++;
  });

  return {
    todayCount: todayTickets.length,
    activeCount: active.length,
    revenue,
    cash,
    upi,
    free,
    freeAmount,
    totalAllTime: all.length,
    typeBreakdown,
  };
}

// ---- Seed Demo Data ----
export async function seedDemoData() {
  const existing = await getAllTickets();
  if (existing.length > 0) return; // Already seeded

  const now = Date.now();
  const demos = [
    { id: 'TKT-1001', vehicleNo: 'BA 12 PA 4567', type: 'Car', rate: 50, payment: 'Cash', entryTime: now - 3600000, status: 'Active' },
    { id: 'TKT-1002', vehicleNo: 'GA 5 CHA 1234', type: 'Bike', rate: 20, payment: 'Cash', entryTime: now - 7200000, status: 'Active' },
    { id: 'TKT-1003', vehicleNo: 'BAG 2 KH 9988', type: 'Truck', rate: 100, payment: 'Cash', entryTime: now - 5400000, status: 'Active' },
    { id: 'TKT-1004', vehicleNo: 'LU 3 PA 7722', type: 'Bus', rate: 80, payment: 'UPI', entryTime: now - 10800000, status: 'Exited', exitTime: now - 3600000, durationHours: 2, charge: 160 },
    { id: 'TKT-1005', vehicleNo: 'BA 1 JA 5511', type: 'Car', rate: 50, payment: 'Cash', entryTime: now - 14400000, status: 'Exited', exitTime: now - 7200000, durationHours: 2, charge: 100 },
    { id: 'TKT-1006', vehicleNo: 'GA 1 PA 3322', type: 'Bike', rate: 20, payment: 'Free', entryTime: now - 18000000, status: 'Exited', exitTime: now - 14400000, durationHours: 1, charge: 0 },
    { id: 'TKT-1007', vehicleNo: 'BA 6 KH 8899', type: 'Auto', rate: 30, payment: 'UPI', entryTime: now - 21600000, status: 'Exited', exitTime: now - 18000000, durationHours: 1, charge: 30 },
  ];

  for (const d of demos) {
    await addTicket(d);
  }
}

export default {
  addTicket, getTicket, getAllTickets, getActiveTickets,
  getHistoryTickets, exitTicket, getSetting, setSetting,
  getRates, saveRates, getRateForType,
  openShift, closeShift, getActiveShift, getAllShifts,
  getDayStats, seedDemoData,
};
