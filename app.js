
function getNextSequentialDocCode(prefix = 'DOC') {
  const cleanPfx = String(prefix || 'DOC').trim().toUpperCase();
  if (!tenantDb.studioConfig) tenantDb.studioConfig = {};
  if (!tenantDb.studioConfig.docSeqs || typeof tenantDb.studioConfig.docSeqs !== 'object') {
    tenantDb.studioConfig.docSeqs = {};
  }
  const cur = Math.max(0, Number(tenantDb.studioConfig.docSeqs[cleanPfx]) || 0) + 1;
  tenantDb.studioConfig.docSeqs[cleanPfx] = cur;
  return `${cleanPfx}-${String(cur).padStart(3, '0')}`;
}

var CORE = window.CORE || window.ARAMKY_CORE || {}; window.CORE = CORE;
var I18N = window.I18N || window.ARAMKY_I18N || {}; window.I18N = I18N;
var STUDIO = window.STUDIO || window.ARAMKY_STUDIO || {}; window.STUDIO = STUDIO;

var OFFLINE_QUEUE_KEY = (CORE.KEYS && CORE.KEYS.offlineSyncQueue) || 'aramky_offline_sync_queue_v29_6';
var AUTH_SESSION_KEY = 'aramky_authenticated_session_v1';
var SYNC_CHANNEL_NAME = 'aramky_gold_os_sync_v1';
var KEEP_ALIVE_STORAGE_KEY = 'aramky_render_keepalive_url_v1';

var MITHQAL_GRAMS = 5;
var PERMANENT_KARATS = ['24', '22', '21', '18', '14', '12', '10', '9', '8', '6'];
var KARAT_FACTOR = {
  '24': 1,
  '22': 22 / 24,
  '21': 21 / 24,
  '18': 18 / 24,
  '14': 14 / 24,
  '12': 12 / 24,
  '10': 10 / 24,
  '9': 9 / 24,
  '8': 8 / 24,
  '6': 6 / 24
};

var DEFAULT_PRICES = { usd: 147000, m24: 1050000, m22: 962500, m21: 918750, m18: 787500, m9: 393750 };
var DEFAULT_STORE_SETTINGS = {
  showMakingDetails: false,
  name: 'ENKIMOR',
  phone: '',
  address: '',
  bio: 'ENKIMOR Gold OS',
  openTime: '09:00',
  closeTime: '22:00',
  logo: '/icon.png',
  cover: '/icon.png',
  renderUrl: ''
};

var currentTenant = '';
var activeMainTab = 'dashboard';
var isAuthenticatedUser = false;
var publicStorefrontMode = false;
var publicStorefrontView = 'mark';
var tenantDb = createEmptyTenantDb();
var cart = [];
var tempImages = [];
var currentLogCategory = 'all';
var currentDayFilter = 'الكل';
var customDateFilter = '';
var currentDebtFilter = 'all';
var currentInventoryConditionFilter = 'all';
var currentInventoryKaratFilter = 'all';
var currentStorefrontConditionFilter = 'all';
var currentStorefrontKaratFilter = 'all';
var currencyMode = 'iqd';
var invoiceType = 'aramky';
var activeKaratPickerTarget = { inputId: 'inv-karat', labelId: 'inv-karat-label', onSelectFn: null };
var activeCardModalState = { id: '', side: 'on_them', name: '', phone: '' };
var deferredPwaPrompt = null;
var splashDismissed = false;
var aramkySyncChannel = null;
var lastInvoiceModel = null;
var keepAliveIntervalId = null;

function createEmptyTenantDb() {
  return {
    meta: {
      code: '',
      name: 'ENKIMOR',
      phone: '',
      whatsapp_number: '',
      pass: '',
      plan: 'mark',
      activeMode: 'mark',
      canSwitch: true,
      status: 'active',
      expiresAt: Date.now() + 365 * 86400000,
      blockReason: ''
    },
    prices: { ...DEFAULT_PRICES },
    vault: { cash: 0, usd: 0, zain: 0, making_profit: 0, usdRemainderMethod: 'cash', scrapUsdRemainderMethod: 'cash' },
    inventory: [],
    debts: [],
    logs: [],
    tickets: [],
    storeSettings: { ...DEFAULT_STORE_SETTINGS },
    studioConfig: { barcodeSeq: 1, linkedStorefront: true, customerDisplay: true, scalePort: '' }
  };
}

function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const colors = {
    success: 'border-emerald-500/60 bg-emerald-950/90 text-emerald-200',
    error: 'border-rose-500/60 bg-rose-950/90 text-rose-200',
    warning: 'border-amber-500/60 bg-amber-950/90 text-amber-200',
    info: 'border-gold/50 bg-cardbg/95 text-gold'
  };
  const el = document.createElement('div');
  el.className = `px-4 py-3 rounded-2xl border text-xs font-bold shadow-2xl pointer-events-auto transition ${colors[type] || colors.info}`;
  el.textContent = String(msg || '');
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function formatIQD(num) {
  const n = Math.round(Number(num) || 0);
  return `${n.toLocaleString('en-US')} د.ع`;
}

function formatUSD100Breakdown(totalIqd, usdRate) {
  const rate = Math.max(1, Number(usdRate) || Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd);
  const amt = Math.round(Number(totalIqd) || 0);
  const sign = amt < 0 ? '-' : '';
  const absAmt = Math.abs(amt);
  const bills = Math.floor(absAmt / rate);
  const remainderIqd = absAmt % rate;
  const usdExact = Number(((amt / rate) * 100).toFixed(2));
  return {
    bills,
    remainderIqd,
    usdExact,
    shortText: `${sign}${bills} ورقة (${sign}$${(bills * 100).toLocaleString('en-US')}) + ${sign}${remainderIqd.toLocaleString('en-US')} د.ع`,
    fullText: `${sign}${bills} ورقة (${sign}$${(bills * 100).toLocaleString('en-US')}) + ${sign}${remainderIqd.toLocaleString('en-US')} د.ع باقي`
  };
}

function getMithqalPriceByKarat(karat, pricesObj) {
  const kStr = String(karat || '21').trim();
  const p = pricesObj || tenantDb?.prices || DEFAULT_PRICES;
  if (p.customMithqals && Number(p.customMithqals[kStr]) > 0) {
    return Number(p.customMithqals[kStr]);
  }
  const directKey = 'm' + kStr;
  if (Number(p[directKey]) > 0) return Number(p[directKey]);
  const base24 = Number(p.m24) || DEFAULT_PRICES.m24;
  const kNum = Number(kStr);
  const factor = KARAT_FACTOR[kStr] || ((Number.isFinite(kNum) && kNum > 0 && kNum <= 24) ? (kNum / 24) : KARAT_FACTOR['21']);
  return Math.round(base24 * factor);
}

function getGramPriceByKarat(karat, pricesObj) {
  return getMithqalPriceByKarat(karat, pricesObj) / MITHQAL_GRAMS;
}

function computePiecePricing(item) {
  const weight = Math.max(0, Number(item.weight) || 0);
  const qty = Math.max(1, Number(item.qty) || 1);
  const makingPerGram = Math.max(0, Number(item.making) || 0);
  const karat = String(item.karat || '21');
  const gramPrice = getGramPriceByKarat(karat);
  const isNonGoldCat = item.category && item.category !== 'gold';
  const fixedUnitPriceCheck = Math.max(0, Number(item.fixedPriceIqd) || 0);
  const priceMode = (item.priceMode === 'fixed' || (isNonGoldCat && fixedUnitPriceCheck > 0)) ? 'fixed' : 'variable';
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd);
  const hasUsdAnchor = item.usdAutoSync !== false && Number(item.baseUsdPrice) > 0;
  const dynamicUsdUnitIqd = hasUsdAnchor ? Math.round((Number(item.baseUsdPrice) * usdRate) / 100) : 0;
  const fixedUnitPrice = dynamicUsdUnitIqd > 0 ? dynamicUsdUnitIqd : Math.max(0, Number(item.fixedPriceIqd) || 0);
  const zirconDeductGrams = item.category === 'gold_diamond' ? Math.max(0, Number(item.zirconDeductGrams) || 0) : 0;
  const effectiveGoldWeight = Math.max(0, weight - zirconDeductGrams);
  const netGoldIqd = Math.round(effectiveGoldWeight * gramPrice) * qty;
  const makingTotalIqd = priceMode === 'fixed' && fixedUnitPrice > 0 ? 0 : Math.round(effectiveGoldWeight * makingPerGram) * qty;
  const diamondValueIqd = (item.category === 'gold_diamond' && priceMode !== 'fixed')
    ? Math.max(0, Math.round(Number(item.diamondValueIqd) || 0)) * qty
    : 0;
  const makingPerMithqal = Math.round(makingPerGram * MITHQAL_GRAMS);
  const totalIqd = priceMode === 'fixed' && fixedUnitPrice > 0
    ? Math.round(fixedUnitPrice * qty)
    : (netGoldIqd + makingTotalIqd + diamondValueIqd);
  const usdBreakdown = formatUSD100Breakdown(totalIqd, usdRate);
  return { weight, effectiveGoldWeight, zirconDeductGrams, qty, makingPerGram, karat, gramPrice, priceMode, fixedUnitPrice, diamondValueIqd, netGoldIqd, makingTotalIqd, makingPerMithqal, totalIqd, usdBreakdown };
}

function parseExpiryTimestamp(val) {
  if (!val) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const ms = Date.parse(`${str}T23:59:59`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(str);
  return Number.isNaN(ms) ? null : ms;
}

function readSubscribersMasterList() {
  try {
    if (typeof CORE.getSubscribersMaster === 'function') {
      const list = CORE.getSubscribersMaster();
      if (Array.isArray(list)) return list;
    }
    if (CORE.readSecureStorage && CORE.KEYS?.subscribersMaster) {
      const list = CORE.readSecureStorage(CORE.KEYS.subscribersMaster, 'SUBSCRIBERS', []);
      if (Array.isArray(list)) return list;
    }
  } catch (_) {}
  try {
    const raw = localStorage.getItem('aramky_subscribers_master_v28_3');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function readGlobalSupportTickets() {
  try {
    if (typeof CORE.getAdminSupportTickets === 'function') {
      const list = CORE.getAdminSupportTickets();
      if (Array.isArray(list)) return list;
    }
    if (CORE.readSecureStorage && CORE.KEYS?.supportTickets) {
      const list = CORE.readSecureStorage(CORE.KEYS.supportTickets, 'GLOBAL_TICKETS', []);
      if (Array.isArray(list)) return list;
    }
  } catch (_) {}
  return [];
}

function writeGlobalSupportTickets(tickets) {
  const safeList = Array.isArray(tickets) ? tickets : [];
  try {
    if (typeof CORE.saveAdminSupportTickets === 'function') {
      CORE.saveAdminSupportTickets(safeList);
      return;
    }
    if (CORE.writeSecureStorage && CORE.KEYS?.supportTickets) {
      CORE.writeSecureStorage(CORE.KEYS.supportTickets, safeList, 'GLOBAL_TICKETS');
      CORE.writeSecureStorage(CORE.KEYS.supportTickets, safeList, 'SUP');
    }
  } catch (_) {}
}

function updateLiveSyncIndicator(customState = '') {
  const el = document.getElementById('live-sync-indicator');
  if (!el) return;
  if (!navigator.onLine) {
    el.textContent = '● أوفلاين (محفوظ محلياً)';
    el.className = 'text-[10px] text-amber-300 font-mono';
    return;
  }
  if (customState === 'syncing') {
    el.textContent = '● جاري المزامنة...';
    el.className = 'text-[10px] text-cyan-300 font-mono';
    return;
  }
  let pendingCount = 0;
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    pendingCount = Array.isArray(arr) ? arr.length : 0;
  } catch (_) {}
  if (pendingCount > 0) {
    el.textContent = `● متصل (${pendingCount} بانتظار الرفع)`;
    el.className = 'text-[10px] text-amber-300 font-mono';
  } else {
    el.textContent = '● متصل ومزامن';
    el.className = 'text-[10px] text-emerald-300 font-mono';
  }
}

function pushOfflineQueueItem(task) {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(list) ? list : [];
    arr.push(Object.assign({ id: `Q-${Date.now()}-${Math.floor(Math.random() * 1000)}`, queuedAt: new Date().toISOString() }, task));
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(arr));
  } catch (_) {}
  updateLiveSyncIndicator();
}

async function flushLocalOfflineQueue() {
  try {
    if (!navigator.onLine) {
      updateLiveSyncIndicator();
      return;
    }
    updateLiveSyncIndicator('syncing');
    if (typeof CORE.flushOfflineSyncQueue === 'function') {
      await CORE.flushOfflineSyncQueue();
    }
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch (_) {
  } finally {
    updateLiveSyncIndicator();
  }
}

function broadcastBridgeEvent(payload = {}) {
  const msg = Object.assign({ source: 'index.html', tenantCode: currentTenant, ts: Date.now() }, payload);
  try {
    if (!aramkySyncChannel && typeof BroadcastChannel !== 'undefined') {
      aramkySyncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    }
    aramkySyncChannel?.postMessage(msg);
  } catch (_) {}
  try {
    localStorage.setItem('aramky_bridge_last_event_v1', JSON.stringify(msg));
  } catch (_) {}
}

function isCurrentUserAdminPrivileged() {
  try {
    return Boolean(
      isAuthenticatedUser &&
      currentTenant &&
      typeof CORE.isMasterCode === 'function' &&
      CORE.isMasterCode(currentTenant) &&
      typeof CORE.hasAdminSession === 'function' &&
      CORE.hasAdminSession() &&
      typeof CORE.isMasterAdminAccountActive === 'function' &&
      CORE.isMasterAdminAccountActive()
    );
  } catch (_) {
    return false;
  }
}

function syncAdminAccessElements() {
  const privileged = isCurrentUserAdminPrivileged();
  const headerAdmin = document.getElementById('header-admin-link');
  const supportAdminCard = document.getElementById('support-admin-info-card');

  if (headerAdmin) {
    headerAdmin.classList.toggle('hidden', !privileged);
    headerAdmin.style.display = privileged ? 'inline-flex' : 'none';
  }
  if (supportAdminCard) {
    supportAdminCard.classList.toggle('hidden', !privileged);
  }
}

function reconcileTenantWithSubscriberAndTickets(code, rawDb) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const db = normalizeTenantDb(rawDb);
  db.meta.code = cleanCode;

  const subs = readSubscribersMasterList();
  const matchedSub = subs.find((s) => String(s?.code || '').trim().toUpperCase() === cleanCode);

  if (matchedSub) {
    const rawPlanStr = String(matchedSub.active_plan || matchedSub.activePlan || matchedSub.plan || db.meta.plan || 'mark').toLowerCase();
    const planVal = typeof CORE?.normalizePlanType === 'function'
      ? CORE.normalizePlanType(rawPlanStr)
      : (['mark', 'aidel', 'trader', 'studio'].includes(rawPlanStr) ? rawPlanStr : 'mark');
    const canSw = matchedSub.can_switch !== undefined ? Boolean(matchedSub.can_switch) : (matchedSub.canSwitch !== undefined ? Boolean(matchedSub.canSwitch) : false);
    const expMs = parseExpiryTimestamp(matchedSub.expiresAt || matchedSub.expiryDate || matchedSub.expiry || db.meta.expiresAt);
    const isExpired = expMs !== null && Date.now() > expMs;
    const isDisabled = Boolean(matchedSub.disabled) || String(matchedSub.status || '').toLowerCase() === 'suspended' || String(matchedSub.status || '') === 'متوقف';

    db.meta.name = matchedSub.name || db.meta.name || cleanCode;
    db.meta.phone = matchedSub.phone || db.meta.phone || '';
    db.meta.whatsapp_number = matchedSub.whatsapp_number !== undefined ? matchedSub.whatsapp_number : (db.meta.whatsapp_number || '');
    if (matchedSub.pass) db.meta.pass = matchedSub.pass;
    db.meta.plan = planVal;
    db.meta.canSwitch = canSw;
    db.active_plan = planVal;
    db.can_switch = canSw;
    const _subAllowed = matchedSub.allowed_plans || matchedSub.allowedPlans || db.allowed_plans || db.meta.allowedPlans;
    if (Array.isArray(_subAllowed) && _subAllowed.length) {
      db.meta.allowedPlans = _subAllowed;
      db.meta.allowed_plans = _subAllowed;
      db.allowed_plans = _subAllowed;
    } else if (canSw) {
      const _all8 = ['mark', 'aidel', 'trader', 'trader_elite', 'jewelry', 'quality', 'pro', 'studio'];
      db.meta.allowedPlans = _all8;
      db.meta.allowed_plans = _all8;
      db.allowed_plans = _all8;
    }
    if (!canSw) {
      db.meta.activeMode = planVal;
    } else if (!db.meta.activeMode) {
      db.meta.activeMode = planVal;
    }
    if (expMs !== null) db.meta.expiresAt = expMs;

    if (isDisabled) {
      db.meta.status = 'suspended';
      db.meta.blockReason = matchedSub.blockReason || 'تم إيقاف الاشتراك من لوحة الإدارة.';
    } else if (isExpired) {
      db.meta.status = 'expired';
      db.meta.blockReason = matchedSub.blockReason || 'انتهت مدة الاشتراك المحددة.';
    } else {
      db.meta.status = 'active';
      db.meta.blockReason = '';
    }

    if (matchedSub.name && (!db.storeSettings.name || db.storeSettings.name === 'ENKIMOR' || db.storeSettings.name === cleanCode)) {
      db.storeSettings.name = matchedSub.name;
    }
    if (matchedSub.phone && !db.storeSettings.phone) db.storeSettings.phone = matchedSub.phone;
  } else {
    const expMs = parseExpiryTimestamp(db.meta.expiresAt);
    if (expMs !== null && Date.now() > expMs && db.meta.status === 'active') {
      db.meta.status = 'expired';
      db.meta.blockReason = db.meta.blockReason || 'انتهت مدة الاشتراك.';
    }
  }

  const globalTickets = readGlobalSupportTickets().filter((tk) => String(tk?.tenant || tk?.tenantCode || '').trim().toUpperCase() === cleanCode);
  if (globalTickets.length) {
    const mergedMap = new Map();
    globalTickets.forEach((tk, i) => {
      const k = String(tk.id || `${tk.time || tk.date || ''}_${tk.ref || ''}_${tk.msg || tk.message || ''}_${i}`);
      mergedMap.set(k, {
        id: tk.id || `TKT-${i}`,
        method: tk.method || 'رسالة دعم',
        ref: tk.ref || '',
        message: tk.msg || tk.message || '',
        status: tk.status || 'pending',
        adminReason: tk.adminReason || tk.reason || '',
        decidedAt: tk.resolvedAt || tk.decidedAt || tk.updatedAt || '',
        createdAt: tk.time || tk.date || tk.createdAt || ''
      });
    });
    (db.tickets || []).forEach((localTk) => {
      const matchExisting = Array.from(mergedMap.values()).some((m) =>
        (localTk.id && m.id === localTk.id) ||
        (localTk.ref && m.ref && localTk.ref === localTk.ref && m.message === localTk.message)
      );
      if (!matchExisting) {
        mergedMap.set(localTk.id || `LOCAL-${Math.random()}`, localTk);
      }
    });
    db.tickets = Array.from(mergedMap.values());
  }

  return db;
}

function normalizeTenantDb(raw) {
  const base = createEmptyTenantDb();
  if (!raw || typeof raw !== 'object') return base;
  const merged = {
    ...base,
    ...raw,
    meta: { ...base.meta, ...(raw.meta || {}) },
    prices: { ...base.prices, ...(raw.prices || {}) },
    vault: { ...base.vault, ...(raw.vault || {}) },
    inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
    debts: Array.isArray(raw.debts) ? raw.debts : [],
    logs: Array.isArray(raw.logs) ? raw.logs : [],
    tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
    storeSettings: { ...base.storeSettings, ...(raw.storeSettings || {}) },
    studioConfig: { ...base.studioConfig, ...(raw.studioConfig || {}) }
  };
  if (raw.expiryDate && !raw.meta?.expiresAt) {
    const ms = parseExpiryTimestamp(raw.expiryDate);
    if (ms) merged.meta.expiresAt = ms;
  }
  if (raw.active_plan) {
    merged.active_plan = String(raw.active_plan).trim().toLowerCase();
    merged.meta.plan = merged.active_plan;
  }
  if (raw.can_switch !== undefined) {
    merged.can_switch = Boolean(raw.can_switch);
    merged.meta.canSwitch = Boolean(raw.can_switch);
  }
  const _rawAllowed = raw.allowed_plans || raw.allowedPlans || raw.meta?.allowedPlans || raw.meta?.allowed_plans;
  if (Array.isArray(_rawAllowed) && _rawAllowed.length) {
    merged.allowed_plans = _rawAllowed;
    merged.meta.allowedPlans = _rawAllowed;
    merged.meta.allowed_plans = _rawAllowed;
  }
  if (raw.pass && !merged.meta.pass) merged.meta.pass = raw.pass;
  if (raw.phone && !merged.meta.phone) merged.meta.phone = raw.phone;
  if (raw.whatsapp_number && !merged.meta.whatsapp_number) merged.meta.whatsapp_number = raw.whatsapp_number;
  if (raw.status && !raw.meta?.status) {
    merged.meta.status = (raw.status === 'متوقف' || raw.status === 'suspended') ? 'suspended' : 'active';
  }
  if (raw.store && typeof raw.store === 'object') {
    merged.storeSettings = { ...merged.storeSettings, ...raw.store };
  }
  if (raw.cash !== undefined && raw.vault?.cash === undefined) merged.vault.cash = Number(raw.cash) || 0;
  if (raw.usd !== undefined && raw.vault?.usd === undefined) merged.vault.usd = Number(raw.usd) || 0;
  if (raw.zain !== undefined && raw.vault?.zain === undefined) merged.vault.zain = Number(raw.zain) || 0;
  if (raw.makingProfit !== undefined && raw.vault?.making_profit === undefined) merged.vault.making_profit = Number(raw.makingProfit) || 0;
  if (Array.isArray(raw.supportTickets) && !merged.tickets.length) {
    merged.tickets = raw.supportTickets.map((t, idx) => ({
      id: t.id || `SUP-${idx}`,
      method: t.method || 'رسالة دعم',
      ref: t.ref || '',
      message: t.msg || t.message || '',
      status: t.status || 'pending',
      adminReason: t.adminReason || '',
      createdAt: t.time || t.date || ''
    }));
  }
  return merged;
}

function syncStudioGlobalRefs() {
  window.activeTenantCode = currentTenant;
  window.tenantData = Object.assign({}, tenantDb, {
    active_plan: getEffectivePlanMode(),
    store: tenantDb.storeSettings
  });
}

function loadTenantDb(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return createEmptyTenantDb();
  currentTenant = cleanCode;
  let loaded = null;

  if (typeof CORE.loadTenantData === 'function') {
    try { loaded = CORE.loadTenantData(cleanCode); } catch (_) {}
  }

  if (!loaded && CORE.readSecureStorage && typeof CORE.getTenantDataKey === 'function') {
    try { loaded = CORE.readSecureStorage(CORE.getTenantDataKey(cleanCode), `TENANT_${cleanCode}`, null); } catch (_) {}
  }

  if (!loaded) {
    try {
      const saved = localStorage.getItem(`aramky_tenant_${cleanCode}`);
      if (saved) loaded = JSON.parse(saved);
    } catch (_) {}
  }

  tenantDb = reconcileTenantWithSubscriberAndTickets(cleanCode, loaded || { meta: { code: cleanCode, name: cleanCode } });
  if (!tenantDb.meta.activeMode) tenantDb.meta.activeMode = tenantDb.meta.plan || 'mark';
  syncStudioGlobalRefs();
  return tenantDb;
}

function saveTenantDb(syncCloud = true) {
  if (!currentTenant || publicStorefrontMode) return;
  tenantDb.meta.code = currentTenant;
  tenantDb = reconcileTenantWithSubscriberAndTickets(currentTenant, tenantDb);
  syncStudioGlobalRefs();

  if (typeof CORE.saveTenantData === 'function') {
    try { CORE.saveTenantData(currentTenant, tenantDb); } catch (_) {}
  }
  try {
    localStorage.setItem(`aramky_tenant_${currentTenant}`, JSON.stringify(tenantDb));
  } catch (_) {}

  if (CORE.writeSecureStorage && typeof CORE.getTenantDataKey === 'function') {
    try {
      const payload = typeof CORE.normalizeTenantPayload === 'function'
        ? CORE.normalizeTenantPayload(Object.assign({}, tenantDb, {
            code: currentTenant,
            pass: tenantDb.meta.pass || '',
            phone: tenantDb.meta.phone || '',
            whatsapp_number: tenantDb.meta.whatsapp_number || '',
            active_plan: tenantDb.meta.plan,
            can_switch: Boolean(tenantDb.meta.canSwitch),
            status: tenantDb.meta.status === 'active' ? 'نشط' : 'متوقف',
            expiryDate: tenantDb.meta.expiresAt ? new Date(tenantDb.meta.expiresAt).toISOString().slice(0, 10) : '',
            cash: tenantDb.vault.cash,
            usd: tenantDb.vault.usd,
            zain: tenantDb.vault.zain,
            makingProfit: tenantDb.vault.making_profit,
            store: tenantDb.storeSettings
          }), currentTenant)
        : tenantDb;
      CORE.writeSecureStorage(CORE.getTenantDataKey(currentTenant), payload, `TENANT_${currentTenant}`);
    } catch (_) {}
  }

  if (syncCloud) {
    pushOfflineQueueItem({ kind: 'tenant_state', tenantCode: currentTenant });
    if (typeof CORE.queueOrSyncTenant === 'function') {
      try { CORE.queueOrSyncTenant(currentTenant, tenantDb); } catch (_) {}
    }
    if (navigator.onLine && typeof CORE.isSupabaseReady === 'function' && CORE.isSupabaseReady() && typeof CORE.syncTenantToSupabase === 'function') {
      CORE.syncTenantToSupabase(currentTenant, tenantDb)
        .then((r) => { if (r && r.ok) localStorage.removeItem(OFFLINE_QUEUE_KEY); })
        .catch(() => {})
        .finally(() => updateLiveSyncIndicator());
    }
  }

  broadcastBridgeEvent({ action: 'tenant_saved', status: tenantDb.meta.status, plan: tenantDb.meta.plan });
}

var PERSISTENT_SESSION_BACKUP_KEY = 'aramky_persistent_tenant_session_v1';

function setAuthSessionState(code, authenticated) {
  const cleanCode = String(code || '').trim().toUpperCase();
  isAuthenticatedUser = Boolean(authenticated && cleanCode);
  try {
    if (isAuthenticatedUser) {
      sessionStorage.setItem(AUTH_SESSION_KEY, cleanCode);
      localStorage.setItem(AUTH_SESSION_KEY, cleanCode);
      localStorage.setItem(PERSISTENT_SESSION_BACKUP_KEY, JSON.stringify({ code: cleanCode, savedAt: Date.now() }));
    } else {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      localStorage.removeItem(AUTH_SESSION_KEY);
      localStorage.removeItem(PERSISTENT_SESSION_BACKUP_KEY);
    }
  } catch (_) {}
  if (typeof CORE.setActiveSubscriberSession === 'function') {
    try { CORE.setActiveSubscriberSession(isAuthenticatedUser ? cleanCode : ''); } catch (_) {}
  }
}

function restoreAuthSessionIfValid() {
  let savedCode = '';
  try {
    savedCode = String(sessionStorage.getItem(AUTH_SESSION_KEY) || localStorage.getItem(AUTH_SESSION_KEY) || '').trim().toUpperCase();
    if (!savedCode) {
      const rawBackup = localStorage.getItem(PERSISTENT_SESSION_BACKUP_KEY);
      if (rawBackup) {
        const parsed = JSON.parse(rawBackup);
        if (parsed && parsed.code) savedCode = String(parsed.code).trim().toUpperCase();
      }
    }
  } catch (_) {}
  if (!savedCode && typeof CORE.getActiveSubscriberSession === 'function') {
    try { savedCode = String(CORE.getActiveSubscriberSession() || '').trim().toUpperCase(); } catch (_) {}
  }
  if (!savedCode) return false;

  const isMaster = typeof CORE.isMasterCode === 'function' && CORE.isMasterCode(savedCode);
  if (isMaster) {
    if (typeof CORE.setAdminSession === 'function') {
      try { CORE.setAdminSession(true); } catch (_) {}
    }
  } else {
    if (typeof CORE.setAdminSession === 'function') {
      try { CORE.setAdminSession(false); } catch (_) {}
    }
  }

  try {
    sessionStorage.setItem(AUTH_SESSION_KEY, savedCode);
    localStorage.setItem(AUTH_SESSION_KEY, savedCode);
  } catch (_) {}

  loadTenantDb(savedCode);
  isAuthenticatedUser = true;
  syncAdminAccessElements();
  return true;
}

function showLoginScreen() {
  document.documentElement.classList.remove('aramky-has-session');
  setAuthSessionState('', false);
  if (typeof CORE.setAdminSession === 'function') CORE.setAdminSession(false);
  syncAdminAccessElements();
  const loginEl = document.getElementById('tenant-login-screen');
  if (loginEl) loginEl.classList.remove('hidden');
}

function hideLoginScreen() {
  document.documentElement.classList.add('aramky-has-session');
  const loginEl = document.getElementById('tenant-login-screen');
  if (loginEl) loginEl.classList.add('hidden');
  const ov = document.getElementById('login-sheet-overlay');
  if (ov) ov.classList.remove('open');
  const sh = document.getElementById('login-bottom-sheet');
  if (sh) sh.classList.remove('open');
}

async function loginTenant() {
  const code = String(document.getElementById('login-tenant-code')?.value || '').trim().toUpperCase();
  const phone = String(document.getElementById('login-tenant-phone')?.value || '').trim();
  const pass = String(document.getElementById('login-tenant-pass')?.value || '').trim();

  if (!code || !phone || !pass) {
    showToast('يرجى إدخال معرف الحساب ورقم الهاتف وكلمة المرور كاملة', 'warning');
    return;
  }

  const loginBtn = document.getElementById('login-submit-btn');
  const loginLbl = document.getElementById('i18n-login-submit-btn');
  const prevLoginHtml = loginLbl ? loginLbl.innerHTML : (loginBtn ? loginBtn.innerHTML : '');
  const setLoginLoading = (isLoading) => {
    if (loginBtn) {
      loginBtn.disabled = isLoading;
      loginBtn.classList.toggle('opacity-75', isLoading);
      loginBtn.classList.toggle('cursor-wait', isLoading);
    }
    if (loginLbl) {
      loginLbl.innerHTML = isLoading
        ? '<i class="fa-solid fa-spinner fa-spin ml-1"></i> جاري التحميل...'
        : prevLoginHtml;
    } else if (loginBtn) {
      loginBtn.innerHTML = isLoading
        ? '<i class="fa-solid fa-spinner fa-spin ml-1"></i> جاري التحميل...'
        : prevLoginHtml;
    }
  };
  setLoginLoading(true);
  try {
  var _pulledTenant = null;
  var _cloudSubs = null;
  var _cloudOk = false;
  if (navigator.onLine) {
    try {
      if (typeof CORE.hydrateCloudConfigFromServer === 'function') {
        await CORE.hydrateCloudConfigFromServer();
      }
      if (typeof CORE.pullSubscribersFromSupabase === 'function') {
        _cloudSubs = await CORE.pullSubscribersFromSupabase();
        if (Array.isArray(_cloudSubs) && _cloudSubs.length > 0) _cloudOk = true;
      }
      if (typeof CORE.pullTenantFromSupabase === 'function') {
        _pulledTenant = await CORE.pullTenantFromSupabase(code);
        if (_pulledTenant) _cloudOk = true;
      }
    } catch (_) {}
  }

  if (typeof CORE.isMasterCode === 'function' && CORE.isMasterCode(code)) {
    const validMaster = typeof CORE.verifyMasterAdminCredentials === 'function' && CORE.verifyMasterAdminCredentials(code, phone, pass);
    if (!validMaster) {
      showToast('خطأ في بيانات الدخول للحساب المعتمد', 'error');
      return;
    }
    loadTenantDb(code);
    tenantDb.meta.phone = typeof CORE.normalizePhoneNumber === 'function' ? CORE.normalizePhoneNumber(phone) : phone;
    tenantDb.meta.pass = pass;
    tenantDb.meta.plan = 'studio';
    tenantDb.meta.activeMode = 'studio';
    tenantDb.meta.canSwitch = true;
    tenantDb.meta.status = 'active';
    setAuthSessionState(code, true);
    if (typeof CORE.setAdminSession === 'function') CORE.setAdminSession(true);
    saveTenantDb(false);
    hideLoginScreen();
    syncAdminAccessElements();
    renderAll();
    updateSubscriptionLockUI();
    try { const today = new Date().toISOString().slice(0,10); if (localStorage.getItem('aramky_last_backup_date') !== today) runFullCloudBackupNow(true); } catch(_) {}
    startRenderKeepAlive();
    showToast(`مرحباً بك في ${tenantDb.meta.name || code}`, 'success');
    return;
  }

  const subs = (Array.isArray(_cloudSubs) && _cloudSubs.length) ? _cloudSubs : readSubscribersMasterList();
  const subRecord = subs.find((s) => String(s?.code || s?.tenant_code || '').trim().toUpperCase() === code);

  let localRaw = (_pulledTenant && typeof _pulledTenant === 'object') ? _pulledTenant : null;
  if (!localRaw && CORE.readSecureStorage && typeof CORE.getTenantDataKey === 'function') {
    try { localRaw = CORE.readSecureStorage(CORE.getTenantDataKey(code), `TENANT_${code}`, null); } catch (_) {}
  }
  if (!localRaw) {
    try {
      const rawStr = localStorage.getItem(`aramky_tenant_${code}`);
      if (rawStr) localRaw = JSON.parse(rawStr);
    } catch (_) {}
  }

  if (!subRecord && (!localRaw || !(localRaw.pass || localRaw.password || localRaw.meta?.pass))) {
    if (!navigator.onLine) {
      showToast('لا يوجد اتصال بالإنترنت لسحب بيانات الحساب من السحابة', 'error');
    } else if (typeof CORE.isSupabaseReady === 'function' && !CORE.isSupabaseReady()) {
      showToast('إعدادات السحابة غير محمّلة على هذا الجهاز — حدّث الصفحة وأعد المحاولة', 'error');
    } else if (!_cloudOk) {
      showToast('تعذر الاتصال بخادم الحسابات (Supabase) — تحقق من الإنترنت وأعد المحاولة', 'error');
    } else {
      showToast('الكود غير موجود في السحابة — تأكد من رفع الحساب من لوحة الإدارة', 'error');
    }
    return;
  }

  const expectedPass = String((subRecord && (subRecord.pass || subRecord.password)) || (localRaw && (localRaw.pass || localRaw.password || localRaw.meta?.pass)) || '').trim();
  const expectedPhone = String((subRecord && subRecord.phone) || (localRaw && (localRaw.phone || localRaw.meta?.phone)) || '').trim();

  if (!expectedPass || pass !== expectedPass) {
    showToast('كلمة المرور غير صحيحة', 'error');
    return;
  }

  const normInputPhone = typeof CORE.normalizePhoneNumber === 'function' ? CORE.normalizePhoneNumber(phone) : phone.replace(/\D/g, '');
  const normExpectedPhone = typeof CORE.normalizePhoneNumber === 'function' ? CORE.normalizePhoneNumber(expectedPhone) : expectedPhone.replace(/\D/g, '');
  if (!normExpectedPhone || normInputPhone !== normExpectedPhone) {
    showToast('رقم الهاتف غير مطابق للحساب', 'error');
    return;
  }

  loadTenantDb(code);
  tenantDb.meta.phone = normExpectedPhone;
  tenantDb.meta.pass = expectedPass;
  setAuthSessionState(code, true);
  if (typeof CORE.setAdminSession === 'function') CORE.setAdminSession(false);
  saveTenantDb(false);
  hideLoginScreen();
  syncAdminAccessElements();
  renderAll();
  updateSubscriptionLockUI();
  startRenderKeepAlive();
  showToast(`مرحباً بك في ${tenantDb.meta.name || code}`, 'success');
  } finally {
    setLoginLoading(false);
  }
}

function switchTenantPrompt() {
  setAuthSessionState('', false);
  if (typeof CORE.setAdminSession === 'function') CORE.setAdminSession(false);
  const lockScreen = document.getElementById('subscription-lock-screen');
  if (lockScreen) lockScreen.classList.add('hidden');
  const codeInp = document.getElementById('login-tenant-code');
  const phoneInp = document.getElementById('login-tenant-phone');
  const passInp = document.getElementById('login-tenant-pass');
  if (codeInp) codeInp.value = currentTenant || '';
  if (phoneInp) phoneInp.value = '';
  if (passInp) passInp.value = '';
  showLoginScreen();
}

function updateSubscriptionLockUI() {
  const lockScreen = document.getElementById('subscription-lock-screen');
  const reasonBox = document.getElementById('locked-admin-reason-box');
  const infoEl = document.getElementById('locked-tenant-info');
  const headerStatus = document.getElementById('header-sub-status');

  const isBlocked = !publicStorefrontMode && (tenantDb.meta.status === 'suspended' || tenantDb.meta.status === 'expired');
  document.body.classList.toggle('aramky-expired-locked', Boolean(isBlocked && isAuthenticatedUser));

  if (infoEl) infoEl.textContent = `رقم المعرض: ${currentTenant || '--'}`;
  if (headerStatus) {
    if (tenantDb.meta.status === 'suspended') {
      headerStatus.textContent = 'متوقف';
      headerStatus.className = 'text-rose-400 font-bold';
    } else if (tenantDb.meta.status === 'expired') {
      headerStatus.textContent = 'منتهي';
      headerStatus.className = 'text-amber-400 font-bold';
    } else {
      headerStatus.textContent = 'نشط';
      headerStatus.className = 'text-emerald-400 font-bold';
    }
  }

  if (reasonBox) {
    if (tenantDb.meta.blockReason) {
      reasonBox.textContent = tenantDb.meta.blockReason;
      reasonBox.classList.remove('hidden');
    } else {
      reasonBox.classList.add('hidden');
    }
  }

  if (lockScreen) {
    lockScreen.classList.toggle('hidden', !(isBlocked && isAuthenticatedUser));
  }
}

function openSupportFromLock() {
  const lockScreen = document.getElementById('subscription-lock-screen');
  if (lockScreen) lockScreen.classList.add('hidden');
  switchTab('support');
}

function normalizeAramkyImgSrc(rawSrc) {
  const s = String(rawSrc || '').trim();
  if (!s) return '/icon.png';
  if (/^(https?:|data:|blob:|\/)/i.test(s)) return s;
  return '/' + s.replace(/^\.\//, '');
}
window.normalizeAramkyImgSrc = normalizeAramkyImgSrc;

function handleSplashLogoFallback(img) {
  if (!img) return;
  const nextSrc = img.getAttribute('data-next-src') || '/icon.png';
  img.removeAttribute('data-next-src');
  img.onerror = function () {
    this.onerror = null;
    this.src = '/icon.png';
  };
  img.alt = 'ENKIMOR';
  img.src = nextSrc;
}

function handleBrandImageError(img) {
  if (!img) return;
  img.onerror = null;
  img.src = '/icon.png';
}

function dismissSplashScreen() {
  if (splashDismissed) return;
  splashDismissed = true;
  const splash = document.getElementById('aramky-splash-screen');
  if (!splash) return;
  splash.style.opacity = '0';
  setTimeout(() => {
    splash.classList.add('hidden');
    splash.style.display = 'none';
  }, 260);
}

window.switchTab = switchTab;
try {
  if (window.__pendingSwitchTab) {
    const _pt = window.__pendingSwitchTab;
    window.__pendingSwitchTab = '';
    setTimeout(() => { try { switchTab(_pt); } catch (_) {} }, 120);
  }
} catch (_) {}
function switchTab(tabName) {
  const _impView = document.getElementById('view-import-calc');
  if (_impView) _impView.classList.toggle('hidden', tabName !== 'import-calc');
  const isExpOrSusp = !publicStorefrontMode && isAuthenticatedUser && (tenantDb?.meta?.status === 'expired' || tenantDb?.meta?.status === 'suspended');
  if (isExpOrSusp && tabName !== 'support') {
    tabName = 'support';
    showToast('الاشتراك منتهي أو متوقف — تم قفل جميع الأقسام وفتح الدعم فقط', 'warning');
  }
  if (tenantDb?.meta?.activeMode === 'trader' && ['dashboard', 'pos', 'scrap', 'inventory', 'store-settings', 'studio3d'].includes(tabName)) {
    tabName = 'trader';
  }
  activeMainTab = tabName || 'dashboard';
  if (typeof syncPrimaryJewelerTabs === 'function') syncPrimaryJewelerTabs(activeMainTab);
  const tabs = ['dashboard', 'trader', 'pos', 'scrap', 'studio3d', 'inventory', 'store-settings', 'debts', 'logs', 'support'];
  tabs.forEach((t) => {
    const view = document.getElementById(`view-${t}`);
    const btn = document.getElementById(`btn-tab-${t}`);
    if (view) view.classList.toggle('hidden', t !== tabName);
    if (btn) {
      const active = t === tabName;
      btn.classList.toggle('bg-gold', active);
      btn.classList.toggle('text-darkbg', active);
      btn.classList.toggle('font-bold', active);
      btn.classList.toggle('shadow-lg', active);
      btn.classList.toggle('text-slate-300', !active);
    }
  });
  if (tabName === 'pos') {
    renderCart();
    updatePosPreview();
  } else if (tabName === 'inventory') {
    renderInventoryTable();
  } else if (tabName === 'store-settings') {
    populateStoreSettingsForm();
  } else if (tabName === 'debts') {
    renderDebtsSection();
    updateDebtLivePreview();
  } else if (tabName === 'logs') {
    renderMithqalMakingAudit();
    filterLogs();
    renderAuditAndWaxSections();
  } else if (tabName === 'trader') {
    if (typeof renderTraderVaultSummary === 'function') renderTraderVaultSummary();
    if (typeof computeTrader21kLive === 'function') computeTrader21kLive();
    if (typeof updateTraderInvoicePreview === 'function') updateTraderInvoicePreview();
  } else if (tabName === 'support') {
    renderSupportSection();
  }
}

function getAllowedPlansForCurrentTenant() {
  const _all8 = ['mark', 'aidel', 'trader', 'trader_elite', 'jewelry', 'quality', 'pro', 'studio'];
  const basePlan = String(tenantDb?.active_plan || tenantDb?.meta?.plan || 'mark').trim().toLowerCase();
  const canSw = Boolean(tenantDb?.can_switch || tenantDb?.meta?.canSwitch) || (typeof isCurrentUserAdminPrivileged === 'function' && isCurrentUserAdminPrivileged());
  if (typeof isCurrentUserAdminPrivileged === 'function' && isCurrentUserAdminPrivileged()) {
    return _all8;
  }
  const rawAllowed = tenantDb?.allowed_plans || tenantDb?.allowedPlans || tenantDb?.meta?.allowedPlans || tenantDb?.meta?.allowed_plans;
  if (canSw && (!Array.isArray(rawAllowed) || rawAllowed.length <= 1)) {
    return _all8;
  }
  if (typeof CORE?.normalizeAllowedPlans === 'function') {
    return CORE.normalizeAllowedPlans(rawAllowed, basePlan, canSw);
  }
  return canSw ? _all8 : [basePlan];
}

function switchWorkspacePlanMode(mode) {
  const targetMode = ['studio', 'aidel', 'trader', 'trader_elite', 'jewelry', 'quality', 'pro', 'mark'].includes(mode) ? mode : 'mark';
  const effPlan = targetMode === 'studio' ? 'studio' : 'mark';
  const allowedList = getAllowedPlansForCurrentTenant();
  if (!allowedList.includes(targetMode)) {
    showToast('غير مسموح بالتبديل: هذه الباقة غير مفعلة لحسابك من الإدارة', 'error');
    return;
  }
  tenantDb.meta.activeMode = targetMode;
  tenantDb.meta._userPickedMode = true;
  syncStudioGlobalRefs();
  if (typeof STUDIO.setPlanMode === 'function') {
    STUDIO.setPlanMode(effPlan);
  }
  saveUiPref('activeMode', targetMode);
  try {
    if (currentTenant) localStorage.setItem('aramky_locked_mode_' + currentTenant, targetMode);
  } catch (_) {}
  saveTenantDb(true);
  renderAll();
  if (targetMode === 'trader') {
    switchTab('trader');
  } else if (activeMainTab === 'trader') {
    switchTab('dashboard');
  }
  const labels = {
    studio: 'Studio 3D',
    aidel: 'ايدل (Aidel)',
    trader: 'التاجر (جملة)',
    trader_elite: 'تاجر نخبة',
    jewelry: 'باقة المجوهرات والألماس',
    quality: 'باقة كوالتي للمجوهرات',
    pro: 'إنكيمور برو',
    mark: 'Mark'
  };
  showToast(`تم التبديل إلى باقة ${labels[targetMode] || 'Mark'}`, 'success');
}

function getEffectivePlanMode() {
  return tenantDb?.meta?.activeMode === 'studio' ? 'studio' : 'mark';
}

function getUiPrefsStorageKey() {
  return `aramky_ui_prefs_${currentTenant || 'default'}`;
}

function getUiPrefs() {
  if (!tenantDb) return {};
  if (!tenantDb.uiPrefs || typeof tenantDb.uiPrefs !== 'object') {
    try {
      const cached = localStorage.getItem(getUiPrefsStorageKey());
      tenantDb.uiPrefs = cached ? JSON.parse(cached) : {};
    } catch (_) {
      tenantDb.uiPrefs = {};
    }
  }
  return tenantDb.uiPrefs;
}

function saveUiPref(key, value) {
  const prefs = getUiPrefs();
  if (prefs[key] === value) return;
  prefs[key] = value;
  try { localStorage.setItem(getUiPrefsStorageKey(), JSON.stringify(prefs)); } catch (_) {}
  if (typeof saveTenantDb === 'function') saveTenantDb(true);
}

var uiPrefsApplying = false;
function applySavedUiPrefs() {
  if (uiPrefsApplying || !tenantDb) return;
  uiPrefsApplying = true;
  try {
    const p = getUiPrefs();
    if (p.posCustomerMode) setPosCustomerInfoMode(p.posCustomerMode, true);
    if (p.scrapCustomerMode) setScrapCustomerInfoMode(p.scrapCustomerMode, true);
    if (p.printCopies) setPrintCopiesPreference(p.printCopies, true);
    if (p.usdRemainderMethod) setUsdRemainderMethod(p.usdRemainderMethod, true);
    if (p.scrapUsdRemainderMethod) setScrapUsdRemainderMethod(p.scrapUsdRemainderMethod, true);
    if (p.scrapPayMethod) selectScrapPayMethod(p.scrapPayMethod, true);
    if (typeof p.posWholesaleMode === 'boolean' && p.posWholesaleMode !== posWholesaleMode) {
      posWholesaleMode = p.posWholesaleMode;
      invoiceGroupedMode = posWholesaleMode;
      const wBtn = document.getElementById('btn-pos-wholesale-mode');
      if (wBtn) {
        wBtn.className = posWholesaleMode
          ? 'bg-emerald-500 text-darkbg font-black px-3 py-2 rounded-xl text-xs shadow cursor-pointer'
          : 'bg-cardbg text-amber-300 border border-gold/40 font-black px-3 py-2 rounded-xl text-xs cursor-pointer';
        wBtn.textContent = posWholesaleMode ? 'تاجر جملة (مفعل ✓)' : 'تاجر جملة';
      }
    }
    if (p.traderSourceKarat) setTraderSourceKarat(p.traderSourceKarat, true);
    if (p.traderTargetKarat) setTraderTargetKarat(p.traderTargetKarat, true);
    if (p.traderDeductMode) setTraderDeductMode(p.traderDeductMode, true);
    let lockedManualMode = '';
    try { if (currentTenant) lockedManualMode = String(localStorage.getItem('aramky_locked_mode_' + currentTenant) || '').trim(); } catch (_) {}
    const preferredMode = lockedManualMode || p.activeMode;
    if (preferredMode && tenantDb?.meta?.canSwitch && ['mark', 'aidel', 'trader', 'trader_elite', 'jewelry', 'pro', 'quality', 'studio'].includes(preferredMode) && tenantDb.meta.activeMode !== preferredMode) {
      tenantDb.meta.activeMode = preferredMode;
    }
  } finally {
    uiPrefsApplying = false;
  }
}

function setPosCustomerInfoMode(mode, skipSave) {
  const clean = mode === 'piece_only' ? 'piece_only' : 'with_customer';
  const inp = document.getElementById('pos-customer-mode');
  const box = document.getElementById('pos-customer-fields-box');
  const debtBtn = document.getElementById('btn-pos-debt-sale');
  const bWith = document.getElementById('btn-pos-cust-with');
  const bPiece = document.getElementById('btn-pos-cust-piece');
  if (inp) inp.value = clean;
  if (box) box.classList.toggle('hidden', clean === 'piece_only');
  if (debtBtn) debtBtn.classList.toggle('hidden', clean === 'piece_only');
  if (bWith) bWith.className = clean === 'with_customer' ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl text-xs cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer';
  if (bPiece) bPiece.className = clean === 'piece_only' ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl text-xs cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer';
  if (!skipSave) saveUiPref('posCustomerMode', clean);
}

function setScrapCustomerInfoMode(mode, skipSave) {
  const clean = mode === 'piece_only' ? 'piece_only' : 'with_customer';
  const inp = document.getElementById('scrap-customer-mode');
  const box = document.getElementById('scrap-customer-fields-box');
  const bWith = document.getElementById('btn-scrap-cust-with');
  const bPiece = document.getElementById('btn-scrap-cust-piece');
  if (inp) inp.value = clean;
  if (box) box.classList.toggle('hidden', clean === 'piece_only');
  if (bWith) bWith.className = clean === 'with_customer' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/40 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  if (bPiece) bPiece.className = clean === 'piece_only' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/40 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  if (!skipSave) saveUiPref('scrapCustomerMode', clean);
}

function setPrintCopiesPreference(copies, skipSave) {
  const val = Number(copies) === 2 ? 2 : 1;
  const inp = document.getElementById('pos-print-copies');
  if (inp) inp.value = String(val);
  const b1 = document.getElementById('btn-print-copies-1');
  const b2 = document.getElementById('btn-print-copies-2');
  if (b1) b1.className = val === 1 ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl text-xs cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer';
  if (b2) b2.className = val === 2 ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl text-xs cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer';
  if (!skipSave) saveUiPref('printCopies', val);
}

function setUsdRemainderMethod(method, skipSave) {
  const m = method === 'electronic' ? 'electronic' : 'cash';
  tenantDb.vault.usdRemainderMethod = m;
  const inp = document.getElementById('usd-remainder-method');
  if (inp) inp.value = m;
  const bCash = document.getElementById('btn-usd-rem-cash');
  const bElec = document.getElementById('btn-usd-rem-electronic');
  if (bCash) bCash.className = m === 'cash' ? 'bg-gold text-darkbg font-black px-3 py-1 rounded-xl text-[11px]' : 'bg-darkbg text-amber-300 border border-gold/40 font-black px-3 py-1 rounded-xl text-[11px]';
  if (bElec) bElec.className = m === 'electronic' ? 'bg-blue-500 text-white font-black px-3 py-1 rounded-xl text-[11px]' : 'bg-darkbg text-blue-300 border border-blue-500/40 font-black px-3 py-1 rounded-xl text-[11px]';
  if (!skipSave) saveUiPref('usdRemainderMethod', m);
  updateMixedUsd100Preview();
}

function setScrapUsdRemainderMethod(method, skipSave) {
  const m = method === 'electronic' ? 'electronic' : 'cash';
  tenantDb.vault.scrapUsdRemainderMethod = m;
  const inp = document.getElementById('scrap-usd-remainder-method');
  if (inp) inp.value = m;
  const bCash = document.getElementById('btn-scrap-usd-rem-cash');
  const bElec = document.getElementById('btn-scrap-usd-rem-electronic');
  if (bCash) bCash.className = m === 'cash' ? 'bg-gold text-darkbg font-black px-3 py-1 rounded-xl text-[11px] cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/40 font-black px-3 py-1 rounded-xl text-[11px] cursor-pointer';
  if (bElec) bElec.className = m === 'electronic' ? 'bg-blue-500 text-white font-black px-3 py-1 rounded-xl text-[11px] cursor-pointer' : 'bg-darkbg text-blue-300 border border-blue-500/40 font-black px-3 py-1 rounded-xl text-[11px] cursor-pointer';
  if (!skipSave) saveUiPref('scrapUsdRemainderMethod', m);
  updateScrapPreview();
}

function selectScrapPayMethod(method, skipSave) {
  const clean = ['cash', 'usd', 'card'].includes(method) ? method : 'cash';
  const inp = document.getElementById('scrap-pay-method');
  if (inp) inp.value = clean;
  const map = {
    cash: 'scrap-method-btn-cash',
    usd: 'scrap-method-btn-usd',
    card: 'scrap-method-btn-card'
  };
  Object.entries(map).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (key === clean) {
      el.className = 'bg-gold text-darkbg border border-gold rounded-2xl p-2.5 font-black flex items-center justify-center gap-1.5 shadow transition cursor-pointer';
    } else if (key === 'usd') {
      el.className = 'bg-cardbg text-emerald-300 border border-emerald-500/40 hover:border-emerald-400 rounded-2xl p-2.5 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer';
    } else if (key === 'card') {
      el.className = 'bg-cardbg text-blue-300 border border-blue-500/40 hover:border-blue-400 rounded-2xl p-2.5 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer';
    } else {
      el.className = 'bg-cardbg text-gold border border-gold/40 hover:border-gold rounded-2xl p-2.5 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer';
    }
  });
  updateScrapPreview();
  if (!skipSave) saveUiPref('scrapPayMethod', clean);
}

function setScrapInvoiceCopies(copies) {
  const val = ['none', '1', '2'].includes(String(copies)) ? String(copies) : '1';
  const inp = document.getElementById('scrap-invoice-copies');
  if (inp) inp.value = val;
  ['none', '1', '2'].forEach((k) => {
    const btn = document.getElementById(`btn-scrap-inv-${k}`);
    if (!btn) return;
    btn.className = val === k
      ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl text-xs cursor-pointer'
      : 'bg-cardbg text-slate-300 border border-slate-700 font-bold px-3.5 py-1.5 rounded-xl text-xs cursor-pointer';
  });
}

function getCartTotals() {
  let totalIqd = 0;
  let totalMaking = 0;
  let totalWeight = 0;
  cart.forEach((entry) => {
    const item = tenantDb.inventory[entry.invIndex];
    if (!item) return;
    const qty = Math.max(1, Number(entry.qty) || 1);
    const unitW = Number(entry.unitWeight) > 0 ? Number(entry.unitWeight) : (Number(item.weight) || 0);
    const p = computePiecePricing({ ...item, weight: unitW, qty });
    totalWeight += (Number(p.weight) || 0) * qty;
    totalMaking += Number(p.makingTotalIqd) || 0;
    totalIqd += Number(p.totalIqd) || 0;
  });
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);
  const usdBreakdown = formatUSD100Breakdown(totalIqd, usdRate);
  return { totalIqd, totalMaking, totalWeight, usdRate, usdBreakdown };
}

function setPosDiscountMode(mode) {
  const m = mode === 'pct' ? 'pct' : 'iqd';
  const inp = document.getElementById('pos-discount-mode');
  if (inp) inp.value = m;
  const bI = document.getElementById('btn-pos-disc-iqd');
  const bP = document.getElementById('btn-pos-disc-pct');
  if (bI) bI.className = m === 'iqd' ? 'bg-rose-500 text-white px-2.5 py-1.5 rounded-xl font-black text-[11px] cursor-pointer' : 'bg-cardbg text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-xl font-black text-[11px] cursor-pointer';
  if (bP) bP.className = m === 'pct' ? 'bg-rose-500 text-white px-2.5 py-1.5 rounded-xl font-black text-[11px] cursor-pointer' : 'bg-cardbg text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-xl font-black text-[11px] cursor-pointer';
  updateMixedUsd100Preview();
}

function getPosDiscountIqd(grossIqd) {
  const raw = Math.max(0, Number(document.getElementById('pos-discount-val')?.value) || 0);
  const mode = document.getElementById('pos-discount-mode')?.value === 'pct' ? 'pct' : 'iqd';
  if (raw <= 0 || grossIqd <= 0) return 0;
  return mode === 'pct' ? Math.min(grossIqd, Math.round(grossIqd * Math.min(100, raw) / 100)) : Math.min(grossIqd, Math.round(raw));
}

function updateMixedUsd100Preview() {
  const { totalIqd: grossIqd, usdRate: baseUsdRate } = getCartTotals();
  const fxInp = document.getElementById('pos-fx-rate-input');
  const usdRate = Math.max(1, Number(fxInp?.value) || baseUsdRate);
  if (fxInp && !fxInp.value) fxInp.value = String(baseUsdRate);
  const ex = getPosScrapExchangeTotals();
  const discIqd = getPosDiscountIqd(grossIqd);
  const discPrevEl = document.getElementById('pos-discount-preview');
  if (discPrevEl) discPrevEl.textContent = discIqd > 0 ? `خصم مطبّق: -${formatIQD(discIqd)}` : 'بدون خصم (0 د.ع)';
  const totalIqd = Math.max(0, grossIqd - discIqd - ex.valueIqd);
  const totPriceEl = document.getElementById('cart-total-price');
  const totGrossStrikeEl = document.getElementById('cart-total-gross-strike');
  const totLblEl = document.getElementById('cart-total-label');
  const totDiscRowEl = document.getElementById('cart-total-discount-row');
  const totDiscLblEl = document.getElementById('cart-total-discount-label');
  const totDiscValEl = document.getElementById('cart-total-discount-val');
  const totAltEl = document.getElementById('cart-total-alt');
  const hasAdj = discIqd > 0 || (ex.valueIqd || 0) > 0;
  if (totPriceEl) totPriceEl.textContent = formatIQD(totalIqd);
  if (totLblEl) totLblEl.textContent = hasAdj ? 'صافي الفاتورة بعد الخصم:' : 'إجمالي الفاتورة:';
  if (totGrossStrikeEl) {
    totGrossStrikeEl.classList.toggle('hidden', !hasAdj);
    totGrossStrikeEl.textContent = formatIQD(grossIqd);
  }
  if (totDiscRowEl) {
    totDiscRowEl.classList.toggle('hidden', !hasAdj);
    const parts = [];
    if (discIqd > 0) parts.push(`خصم: -${formatIQD(discIqd)}`);
    if ((ex.valueIqd || 0) > 0) parts.push(`استبدال كسر: -${formatIQD(ex.valueIqd)}`);
    if (totDiscLblEl) totDiscLblEl.innerHTML = `<i class="fa-solid fa-tag"></i> ${parts.join(' • ')}`;
    if (totDiscValEl) totDiscValEl.textContent = `-${formatIQD(discIqd + (ex.valueIqd || 0))}`;
  }
  if (totAltEl && usdRate > 0) {
    const billsNet = Math.floor(totalIqd / usdRate);
    const remNet = Math.round(totalIqd - (billsNet * usdRate));
    totAltEl.textContent = `${billsNet} ورقة ($${(billsNet * 100).toLocaleString()}) + ${formatIQD(remNet)} باقي`;
  }
  const exValEl = document.getElementById('pos-ex-scrap-value');
  const exNetEl = document.getElementById('pos-ex-net-label');
  if (exValEl) exValEl.textContent = formatIQD(ex.valueIqd);
  if (exNetEl) {
    const diffRaw = grossIqd - ex.valueIqd;
    exNetEl.textContent = diffRaw >= 0 ? `صافي المطلوب من الزبون: ${formatIQD(diffRaw)}` : `المتبقي للزبون (يردّ له): ${formatIQD(Math.abs(diffRaw))}`;
  }
  const payIqd = Math.max(0, Number(document.getElementById('pay-iqd')?.value) || 0);
  const rawPayUsd = Math.max(0, Number(document.getElementById('pay-usd')?.value) || 0);
  const payCard = Math.max(0, Number(document.getElementById('pay-card')?.value) || 0);
  const remMethod = document.getElementById('usd-remainder-method')?.value === 'electronic' ? 'electronic' : 'cash';

  const bills = Math.floor(rawPayUsd / 100);
  const validUsdAmount = bills * 100;
  const usdInIqd = validUsdAmount * (usdRate / 100);
  const paidTotalIqd = payIqd + usdInIqd + payCard;
  const diff = totalIqd - paidTotalIqd;

  const remLiveEl = document.getElementById('pos-remaining-live');
  if (remLiveEl) {
    remLiveEl.textContent = diff >= 0 ? formatIQD(Math.round(diff)) : `باقي للزبون: ${formatIQD(Math.round(Math.abs(diff)))}`;
  }
  const summaryEl = document.getElementById('usd-100-breakdown-summary');
  if (summaryEl) {
    summaryEl.textContent = `أوراق 100$: ${bills} ورقة ($${validUsdAmount.toLocaleString('en-US')}) • الباقي بالدينار: ${Math.max(0, Math.round(diff)).toLocaleString('en-US')} د.ع (${remMethod === 'electronic' ? 'إلكتروني' : 'كاش'})`;
  }

  const warnEl = document.getElementById('pos-payment-warning');
  if (warnEl) {
    if (rawPayUsd > 0 && rawPayUsd % 100 !== 0) {
      warnEl.textContent = 'تنبيه: يُعتمد الدولار بورقات 100$ فقط (أي مضاعفات 100).';
      warnEl.classList.remove('hidden');
    } else if (totalIqd > 0 && paidTotalIqd > 0 && paidTotalIqd < totalIqd) {
      warnEl.textContent = `المتبقي من الفاتورة: ${formatIQD(totalIqd - paidTotalIqd)} (يمكن إتمامه كاش أو تسجيله آجل).`;
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }
  }
  if (typeof syncPosBarcodePlanVisibility === 'function') syncPosBarcodePlanVisibility();
  if (typeof updateLivePosInvoicePreview === 'function') updateLivePosInvoicePreview();
}

function payFullAction(method) {
  const { totalIqd: grossIqd, usdRate } = getCartTotals();
  const ex = getPosScrapExchangeTotals();
  const discIqd = getPosDiscountIqd(grossIqd);
  const totalIqd = Math.max(0, grossIqd - discIqd - ex.valueIqd);
  if (totalIqd <= 0) {
    showToast('السلة فارغة', 'warning');
    return;
  }
  const iqdInp = document.getElementById('pay-iqd');
  const usdInp = document.getElementById('pay-usd');
  const cardInp = document.getElementById('pay-card');

  if (method === 'iqd') {
    if (iqdInp) iqdInp.value = String(totalIqd);
    if (usdInp) usdInp.value = '0';
    if (cardInp) cardInp.value = '0';
  } else if (method === 'usd') {
    const billRate = usdRate / 100;
    const bills = Math.floor(totalIqd / (100 * billRate));
    const usdAmount = bills * 100;
    const remIqd = Math.max(0, Math.round(totalIqd - usdAmount * billRate));
    if (usdInp) usdInp.value = String(usdAmount);
    if (iqdInp) iqdInp.value = String(remIqd);
    if (cardInp) cardInp.value = '0';
  } else if (method === 'card') {
    if (cardInp) cardInp.value = String(totalIqd);
    if (iqdInp) iqdInp.value = '0';
    if (usdInp) usdInp.value = '0';
  }
  updateMixedUsd100Preview();
}


function getAvailableItemUnits(item) {
  if (!item) return [];
  const units = Array.isArray(item.units) ? item.units.filter((u) => u && u.status !== 'sold' && Number(u.weight) > 0) : [];
  if (units.length) return units;
  const baseW = Number(item.weight) || 0;
  return baseW > 0 ? [{ barcode: item.barcode_id || '', weight: baseW, status: 'available' }] : [];
}

function addToCart(invIndex, unitBarcode = '', chosenWeight = 0) {
  if (invIndex === '' || invIndex === null || invIndex === undefined || Number.isNaN(Number(invIndex)) || Number(invIndex) < 0) {
    showToast('اختر قطعة من القائمة أولاً قبل الإضافة', 'warning');
    return;
  }
  const item = tenantDb.inventory[Number(invIndex)];
  if (!item) {
    showToast('اختر قطعة من القائمة أولاً قبل الإضافة', 'warning');
    return;
  }
  const maxQty = Math.max(0, Number(item.qty) || 0);
  if (maxQty <= 0) {
    showToast('القطعة غير متوفرة في المخزن', 'warning');
    return;
  }
  const cleanUnitCode = String(unitBarcode || '').trim().toUpperCase();
  let unitObj = null;
  if (cleanUnitCode && Array.isArray(item.units)) {
    unitObj = item.units.find((u) => String(u.barcode || '').trim().toUpperCase() === cleanUnitCode);
    if (unitObj && unitObj.status === 'sold') {
      showToast(`الباركود ${cleanUnitCode} مباع مسبقاً`, 'warning');
      return;
    }
  }
  const cw = Number(chosenWeight) || 0;
  let unitWeight = cw > 0 ? cw : (unitObj && Number(unitObj.weight) > 0 ? Number(unitObj.weight) : 0);
  if (unitWeight <= 0) {
    const availUnits = getAvailableItemUnits(item);
    unitWeight = availUnits.length ? Number(availUnits[0].weight) : (Number(item.weight) || 0);
  }
  const existing = cleanUnitCode
    ? cart.find((c) => c.invIndex === invIndex && c.unitBarcode === cleanUnitCode)
    : cart.find((c) => c.invIndex === invIndex && !c.unitBarcode);
  if (existing) {
    if (cleanUnitCode) {
      showToast(`الباركود ${cleanUnitCode} مضاف بالفعل في السلة`, 'info');
      return;
    }
    if (existing.qty + 1 > maxQty) {
      showToast('الكمية المطلوبة تتجاوز المتوفر في المخزن', 'warning');
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ invIndex, qty: 1, unitBarcode: cleanUnitCode || '', unitWeight });
  }
  const pricing = computePiecePricing({ ...item, weight: unitWeight, qty: 1 });
  if (typeof STUDIO.syncSharedValues === 'function') {
    STUDIO.syncSharedValues({
      itemName: item.name,
      weight: unitWeight,
      karat: item.karat,
      barcode: cleanUnitCode || item.barcode_id || item.code || '',
      priceIqd: pricing.totalIqd,
      priceUsd: pricing.usdBreakdown.usdExact
    }, 'pos_cart');
  }
  renderCart();
  updateCustomerDisplayScreen();
  showToast(`تمت إضافة ${item.name}${cleanUnitCode ? ` (${cleanUnitCode})` : ''} إلى السلة`, 'success');
}

function addQuickSelectedToCart() {
  const idx = Number(document.getElementById('selected-preview-index')?.value);
  if (!Number.isInteger(idx) || idx < 0 || !tenantDb.inventory[idx]) {
    showToast('اختر قطعة أولاً', 'warning');
    return;
  }
  addToCart(idx);
}

function openMarkBarcodePickerModal() {
  renderMarkBarcodePickerList();
  document.getElementById('mark-barcode-picker-modal')?.classList.remove('hidden');
}

function closeMarkBarcodePickerModal() {
  document.getElementById('mark-barcode-picker-modal')?.classList.add('hidden');
}

function renderMarkBarcodePickerList() {
  const listEl = document.getElementById('mark-barcode-picker-list');
  if (!listEl) return;
  const q = String(document.getElementById('mark-barcode-picker-search')?.value || '').trim().toLowerCase();
  const rows = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if ((Number(item.qty) || 0) <= 0) return false;
    if (!q) return true;
    return String(item.name || '').toLowerCase().includes(q) ||
      String(item.karat || '').toLowerCase().includes(q) ||
      String(item.barcode_id || '').toLowerCase().includes(q);
  });

  listEl.innerHTML = rows.length
    ? rows.map(({ item, idx }) => {
        const code = item.barcode_id || item.code || `#${idx + 1}`;
        const p = computePiecePricing(item);
        return `
          <div class="bg-darkbg border border-gold/30 hover:border-gold rounded-2xl p-3 flex items-center justify-between gap-2 transition">
            <div class="min-w-0">
              <strong class="text-gold block truncate">${escapeHtml(item.name || 'قطعة')}</strong>
              <span class="text-[11px] text-slate-300">عيار ${escapeHtml(item.karat || '21')} • ${item.weight} غ • باركود: <span class="font-mono text-amber-200">${escapeHtml(code)}</span> • المتوفر: ${item.qty}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="font-black text-emerald-400">${formatIQD(p.totalIqd)}</span>
              <button type="button" onclick="selectMarkBarcodeItem(${idx})" class="gold-gradient text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer">اختيار</button>
            </div>
          </div>
        `;
      }).join('')
    : '<p class="text-center text-slate-500 p-4">لا توجد قطع متوفرة في المخزن.</p>';
}

function selectMarkBarcodeItem(idx) {
  const item = tenantDb.inventory[idx];
  if (!item) return;
  const code = item.barcode_id || item.code || '';
  const manualInp = document.getElementById('mark-manual-barcode-input');
  const idxInp = document.getElementById('mark-inventory-selected-idx');
  const lbl = document.getElementById('mark-inventory-picker-label');
  const prevIdx = document.getElementById('selected-preview-index');
  const prevLbl = document.getElementById('selected-preview-label');

  if (manualInp && code) manualInp.value = code;
  if (idxInp) idxInp.value = String(idx);
  if (lbl) lbl.textContent = `${item.name} (${code || item.karat + 'K'})`;
  if (prevIdx) prevIdx.value = String(idx);
  if (prevLbl) prevLbl.innerHTML = `<i class="fa-solid fa-gem text-gold"></i> ${escapeHtml(item.name)} (${escapeHtml(code || 'عيار ' + item.karat)})`;

  closeMarkBarcodePickerModal();
  updatePosPreview();
}

function lookupMarkBarcodeAndAdd() {
  const manualInp = document.getElementById('mark-manual-barcode-input');
  const idxInp = document.getElementById('mark-inventory-selected-idx');
  let rawCode = String(manualInp?.value || '').trim().toUpperCase();
  if (rawCode && /^\d+$/.test(rawCode)) {
    const pfx = String(window.__posActiveBarcodePrefix || 'QRK21').trim().toUpperCase();
    const padded = rawCode.padStart(3, '0');
    const candidates = [`${pfx}-${padded}`, `${pfx}${padded}`, `${pfx}-${rawCode}`, `${pfx}${rawCode}`, rawCode];
    let hit = { foundIdx: -1, matchedUnitCode: '' };
    if (typeof findInventoryByBarcodeFlexible === 'function') {
      for (const c of candidates) {
        const res = findInventoryByBarcodeFlexible(c);
        if (res && res.foundIdx >= 0) { hit = res; break; }
      }
    }
    if (hit.foundIdx >= 0) rawCode = candidates[0] && ((tenantDb.inventory[hit.foundIdx]?.barcode_id) || rawCode);
    else rawCode = `${pfx}-${padded}`;
  }

  if (rawCode) {
    const { foundIdx, matchedUnitCode } = typeof findInventoryByBarcodeFlexible === 'function'
      ? findInventoryByBarcodeFlexible(rawCode)
      : { foundIdx: (tenantDb.inventory || []).findIndex((it) => [it.barcode_id, it.code, it.id].some((v) => String(v || '').trim().toUpperCase() === rawCode)), matchedUnitCode: '' };
    if (foundIdx >= 0) {
      const matchedItem = tenantDb.inventory[foundIdx];
      if (matchedItem && Number(matchedItem.qty || 0) <= 0) {
        showToast('هذه القطعة مباعة بالكامل (المتبقي 0)', 'warning');
        return;
      }
      addToCart(foundIdx, matchedUnitCode);
      if (manualInp) manualInp.value = '';
      if (idxInp) idxInp.value = '';
      const lbl = document.getElementById('mark-inventory-picker-label');
      if (lbl) lbl.textContent = '-- اختر قطعة من المخزن --';
      return;
    }
    showToast('لم يتم العثور على قطعة بهذا الباركود في المخزن', 'warning');
    return;
  }

  if (idxInp && idxInp.value !== '') {
    addToCart(Number(idxInp.value));
  } else {
    showToast('أدخل باركود القطعة أو اختر قطعة من المخزن', 'warning');
  }
}

function findInventoryByBarcodeFlexible(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { foundIdx: -1, matchedUnitCode: '' };
  const isDigitsOnly = /^\d+$/.test(code);
  const paddedNum = isDigitsOnly ? code.padStart(3, '0') : '';
  let matchedUnitCode = '';

  const matchStr = (candidate) => {
    const c = String(candidate || '').trim().toUpperCase();
    if (!c) return false;
    if (c === code) return true;
    if (isDigitsOnly && (c.endsWith(`-${paddedNum}`) || c.endsWith(`-${code}`) || c.replace(/^0+/, '') === code.replace(/^0+/, ''))) {
      return true;
    }
    return false;
  };

  const foundIdx = (tenantDb.inventory || []).findIndex((it) => {
    if (matchStr(it.barcode_id) || matchStr(it.code) || matchStr(it.id)) return true;
    if (Array.isArray(it.units)) {
      const u = it.units.find((x) => x && x.status !== 'sold' && matchStr(x.barcode));
      if (u) {
        matchedUnitCode = String(u.barcode || '').trim().toUpperCase();
        return true;
      }
    }
    return false;
  });
  return { foundIdx, matchedUnitCode };
}

function previewPosBarcodeMatch(val) {
  const box = document.getElementById('pos-barcode-live-match');
  if (!box) return;
  const q = String(val || '').trim();
  if (!q) {
    box.classList.add('hidden');
    box.textContent = '';
    return;
  }
  const { foundIdx, matchedUnitCode } = findInventoryByBarcodeFlexible(q);
  if (foundIdx >= 0) {
    const it = tenantDb.inventory[foundIdx];
    const activeUser = (tenantDb?.storeSettings?.name || currentTenant || 'ENKIMOR');
    const codeShown = matchedUnitCode || it.barcode_id || it.id || q;
    box.className = 'mt-2 text-[11px] bg-emerald-500/10 border border-emerald-500/35 text-emerald-300 rounded-xl px-3 py-2 font-bold';
    box.textContent = `✓ ${it.name || 'قطعة'} • عيار ${it.karat || '21'}K • ${Number(it.weight || 0)}غ • رمز: ${codeShown} • المستخدم: ${activeUser}`;
    box.classList.remove('hidden');
  } else {
    box.className = 'mt-2 text-[11px] bg-amber-500/10 border border-amber-500/35 text-amber-300 rounded-xl px-3 py-2 font-bold';
    box.textContent = `جاري البحث عن الرقم: ${q}...`;
    box.classList.remove('hidden');
  }
}

function lookupAndAddBarcodeToCart(overrideCode) {
  const inp = document.getElementById('pos-barcode-scan-input');
  const code = String(overrideCode || inp?.value || '').trim().toUpperCase();
  if (!code) {
    showToast('أدخل أو امسح رمز الباركود', 'warning');
    return;
  }
  const { foundIdx, matchedUnitCode } = findInventoryByBarcodeFlexible(code);
  if (foundIdx >= 0) {
    addToCart(foundIdx, matchedUnitCode);
    if (inp) inp.value = '';
    previewPosBarcodeMatch('');
  } else {
    showToast(`الباركود ${code} غير موجود في المخزن`, 'error');
  }
}

function scanBarcodeForPosCart() {
  if (getEffectivePlanMode() !== 'studio') {
    showToast('الكاميرا والماسح متاحان حصراً في وضع Studio', 'warning');
    return;
  }
  if (typeof STUDIO.scanBarcodeForPosCart === 'function') {
    STUDIO.scanBarcodeForPosCart();
  }
}

function openCameraBarcodeScanner(target = 'inventory') {
  if (getEffectivePlanMode() !== 'studio') {
    showToast('الكاميرا والماسح متاحان حصراً في وضع Studio', 'warning');
    return;
  }
  if (target === 'pos' && typeof STUDIO.scanBarcodeForPosCart === 'function') {
    STUDIO.scanBarcodeForPosCart();
  } else if (typeof STUDIO.scanBarcodeIntoInventory === 'function') {
    STUDIO.scanBarcodeIntoInventory();
  }
}

function closeCameraScannerModal() {
  if (typeof STUDIO.stopCameraScanner === 'function') {
    STUDIO.stopCameraScanner();
  }
  const modal = document.getElementById('camera-scanner-modal');
  if (modal) modal.classList.add('hidden');
}

function updatePosPreview() {
  const idxInput = document.getElementById('selected-preview-index');
  const rawVal = idxInput ? String(idxInput.value || '').trim() : '';
  const idx = rawVal !== '' ? Number(rawVal) : -1;
  const candidate = Number.isInteger(idx) && idx >= 0 ? tenantDb.inventory[idx] : null;
  const item = (candidate && Number(candidate.qty || 0) > 0) ? candidate : null;
  const photoCard = document.getElementById('pos-preview-photo-card');
  if (!item) {
    if (idxInput) idxInput.value = '';
    const prevLbl = document.getElementById('selected-preview-label');
    if (prevLbl) prevLbl.innerHTML = '<i class="fa-solid fa-gem text-gold"></i> -- اختر قطعة --';
    if (photoCard) photoCard.classList.add('hidden');
    ['prev-gram-net', 'prev-gram-with-making', 'prev-making-mithqal', 'prev-making-total', 'prev-piece-iqd'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = '0 د.ع';
    });
    const altEl = document.getElementById('prev-piece-alt');
    if (altEl) altEl.textContent = '0';
    if (typeof renderDynamicKaratFilterBars === 'function') renderDynamicKaratFilterBars();
  if (typeof updateLivePosInvoicePreview === 'function') updateLivePosInvoicePreview();
    return;
  }
  const posMeta = getNonGoldItemMeta(item);
  const isNonGoldPos = posMeta.isNonGoldRow;
  if (photoCard) {
    photoCard.classList.remove('hidden');
    const pImg = document.getElementById('pos-preview-img');
    const pName = document.getElementById('pos-preview-name');
    const pMeta = document.getElementById('pos-preview-meta');
    const thumb = normalizeAramkyImgSrc((Array.isArray(item.images) && item.images[0]) || item.doc_image_url || '/icon.png');
    if (pImg) pImg.src = thumb;
    if (pName) pName.textContent = isNonGoldPos ? `${item.name || 'قطعة'} • ${posMeta.badgeText}` : `${item.name || 'قطعة'} • عيار ${item.karat || '21'}K`;
    if (pMeta) pMeta.textContent = isNonGoldPos
      ? `${posMeta.specsText ? posMeta.specsText + ' • ' : ''}سعر ثابت • المتبقي: ${Number(item.qty || 0)} قطعة • رمز: ${item.barcode_id || item.id || '--'}`
      : `الوزن: ${Number(item.weight || 0).toFixed(2)} غ • المتبقي: ${Number(item.qty || 0)} قطعة • رمز: ${item.barcode_id || item.id || '--'}`;
  }
  ['pos-preview-gold-box-1', 'pos-preview-gold-box-2', 'pos-preview-gold-box-3', 'pos-preview-gold-box-4'].forEach((bid) => {
    document.getElementById(bid)?.classList.toggle('hidden', isNonGoldPos);
  });
  const p = computePiecePricing(item);
  const gNet = document.getElementById('prev-gram-net');
  const gWithM = document.getElementById('prev-gram-with-making');
  const mMq = document.getElementById('prev-making-mithqal');
  const mTot = document.getElementById('prev-making-total');
  const pIqd = document.getElementById('prev-piece-iqd');
  const pAlt = document.getElementById('prev-piece-alt');
  if (gNet) gNet.textContent = formatIQD(p.gramPrice);
  if (gWithM) gWithM.textContent = formatIQD(Math.round(p.gramPrice + p.makingPerGram));
  if (mMq) mMq.textContent = formatIQD(p.makingPerMithqal);
  if (mTot) mTot.textContent = formatIQD(p.makingTotalIqd);
  if (pIqd) pIqd.textContent = formatIQD(p.totalIqd);
  if (pAlt) pAlt.textContent = p.usdBreakdown.shortText;
  if (typeof renderDynamicKaratFilterBars === 'function') renderDynamicKaratFilterBars();
  if (typeof updateLivePosInvoicePreview === 'function') updateLivePosInvoicePreview();
}

function updateCustomerDisplayScreen() {
  const isStudio = getEffectivePlanMode() === 'studio';
  const liveBox = document.getElementById('pos-customer-live-screen');
  if (liveBox) liveBox.classList.toggle('hidden', !isStudio);
  if (!isStudio) return;

  const firstEntry = cart[0];
  const item = firstEntry ? tenantDb.inventory[firstEntry.invIndex] : null;
  const nameEl = document.getElementById('cdisp-name');
  const weightEl = document.getElementById('cdisp-weight');
  const karatEl = document.getElementById('cdisp-karat');
  const iqdEl = document.getElementById('cdisp-iqd');
  const usdEl = document.getElementById('cdisp-usd');

  if (!item) {
    if (nameEl) nameEl.textContent = '--';
    if (weightEl) weightEl.textContent = '0 غ';
    if (karatEl) karatEl.textContent = '--';
    if (iqdEl) iqdEl.textContent = '0 د.ع';
    if (usdEl) usdEl.textContent = '$0';
    return;
  }
  const p = computePiecePricing({ ...item, qty: firstEntry.qty });
  if (nameEl) nameEl.textContent = item.name || '--';
  if (weightEl) weightEl.textContent = `${p.weight * p.qty} غ`;
  if (karatEl) karatEl.textContent = `عيار ${p.karat}`;
  if (iqdEl) iqdEl.textContent = formatIQD(p.totalIqd);
  if (usdEl) usdEl.textContent = `$${p.usdBreakdown.bills * 100}`;
}

function openCustomerDisplayWindow() {
  const w = window.open('', 'ARAMKY_CUSTOMER_DISPLAY', 'width=800,height=520');
  if (!w) {
    showToast('يرجى السماح بفتح النوافذ المنبثقة لشاشة الزبون', 'warning');
    return;
  }
  const { totalIqd, usdBreakdown } = getCartTotals();
  w.document.write(`<html dir="rtl"><head><title>شاشة الزبون — ENKIMOR</title><style>body{background:#070a12;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}.card{border:2px solid #d4af37;padding:40px;border-radius:24px;background:#111827}.gold{color:#d4af37;font-size:2.5rem;font-weight:900}.em{color:#34d399;font-size:1.2rem;margin-top:10px}</style></head><body><div class="card"><div>${escapeHtml(tenantDb.storeSettings.name || 'ENKIMOR')}</div><div class="gold">${formatIQD(totalIqd)}</div><div class="em">${escapeHtml(usdBreakdown.fullText)}</div></div></body></html>`);
}


function updateCartItemWeight(cartIdx, newWeight) {
  const entry = cart[cartIdx];
  if (!entry) return;
  const w = Math.max(0.01, Number(newWeight) || 0);
  entry.unitWeight = w;
  renderCart();
  if (typeof updateCustomerDisplayScreen === 'function') updateCustomerDisplayScreen();
}
window.updateCartItemWeight = updateCartItemWeight;

function openPosExploreInventoryModal() {
  const m = document.getElementById('pos-explore-inventory-modal');
  if (!m) return;
  m.style.zIndex = '330';
  m.classList.remove('hidden');
  renderPosExploreInventory();
}
function closePosExploreInventoryModal() {
  document.getElementById('pos-explore-inventory-modal')?.classList.add('hidden');
}
function renderPosExploreInventory() {
  const grid = document.getElementById('pos-explore-grid');
  if (!grid) return;
  const q = String(document.getElementById('pos-explore-search')?.value || '').trim().toLowerCase();
  const list = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if (!item || (Number(item.qty) || 0) <= 0) return false;
    if (!q) return true;
    const unitCodes = Array.isArray(item.units) ? item.units.map((u) => u.barcode || '').join(' ') : '';
    return `${item.name || ''} ${item.karat || ''} ${item.barcode_id || ''} ${unitCodes}`.toLowerCase().includes(q);
  });
  if (!list.length) {
    grid.innerHTML = '<div class="col-span-full text-center text-xs text-slate-400 py-8">لا توجد قطع مطابقة في المخزن.</div>';
    return;
  }
  grid.innerHTML = list.map(({ item, idx }) => {
    const thumb = normalizeAramkyImgSrc((Array.isArray(item.images) && item.images[0]) || item.doc_image_url || '/icon.png');
    const units = getAvailableItemUnits(item);
    const unitBtns = units.map((u) => {
      const p = computePiecePricing({ ...item, weight: u.weight, qty: 1 });
      const bCode = escapeHtml(u.barcode || '');
      return `<button type="button" onclick="addToCart(${idx}, '${bCode}', ${Number(u.weight)}); showToast('تمت إضافة وزن ${Number(u.weight).toFixed(2)}غ للسلة', 'success');" class="bg-darkbg hover:border-gold border border-emerald-500/40 rounded-xl px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 cursor-pointer transition">
        <strong class="text-amber-300">${Number(u.weight).toFixed(2)} غ</strong>${u.barcode ? ` <span class="text-[9px] text-slate-400 font-mono">(${escapeHtml(u.barcode)})</span>` : ''}
        <span class="text-slate-500">•</span>
        <span class="text-emerald-400 font-bold">${formatIQD(p.totalIqd)}</span>
      </button>`;
    }).join('');
    return `
      <div class="bg-cardbg border border-gold/30 rounded-2xl p-3 space-y-2.5 flex flex-col justify-between">
        <div class="flex items-center gap-3">
          <img src="${escapeHtml(thumb)}" onerror="handleBrandImageError(this)" class="w-14 h-14 rounded-xl object-contain bg-[#04060c] border border-slate-800 shrink-0">
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <strong class="text-gold text-xs truncate">${escapeHtml(item.name || 'قطعة الذهب')}</strong>
              <span class="text-[10px] bg-gold/15 text-gold px-2 py-0.5 rounded-full font-bold shrink-0">${escapeHtml(item.karat || '21')}K</span>
            </div>
            <div class="text-[11px] text-slate-400 mt-0.5">المتوفر: <strong class="text-white">${Number(item.qty) || 0}</strong> قطعة</div>
          </div>
        </div>
        <div class="space-y-1">
          <span class="text-[10px] text-slate-400 block">الأوزان المتوفرة (اضغط للإضافة للسلة):</span>
          <div class="flex flex-wrap gap-1.5">${unitBtns}</div>
        </div>
        <div class="flex items-center gap-1.5 pt-1 border-t border-slate-800">
          <input type="number" step="0.01" min="0.01" id="exp-custom-w-${idx}" placeholder="أو وزن مخصص (غ)" class="flex-1 bg-darkbg border border-slate-700 rounded-xl px-2.5 py-1 text-[11px] text-white outline-none">
          <button type="button" onclick="addToCart(${idx}, '', Number(document.getElementById('exp-custom-w-${idx}')?.value)||0); showToast('تمت الإضافة للسلة', 'success');" class="bg-gold text-darkbg px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer">إضافة</button>
        </div>
      </div>
    `;
  }).join('');
}
window.openPosExploreInventoryModal = openPosExploreInventoryModal;
window.closePosExploreInventoryModal = closePosExploreInventoryModal;
window.renderPosExploreInventory = renderPosExploreInventory;

function renderCart() {
  const container = document.getElementById('cart-items-container');
  const q = String(document.getElementById('cart-search-input')?.value || '').trim().toLowerCase();
  if (!container) return;

  const filtered = cart.map((entry, idx) => ({ entry, idx })).filter(({ entry }) => {
    const item = tenantDb.inventory[entry.invIndex];
    if (!item) return false;
    if (!q) return true;
    return String(item.name || '').toLowerCase().includes(q) || String(item.karat || '').toLowerCase().includes(q);
  });

  if (!filtered.length) {
    container.innerHTML = '<p class="text-center text-slate-500 text-xs p-3">السلة فارغة.</p>';
  } else {
    container.innerHTML = filtered.map(({ entry, idx }) => {
      const item = tenantDb.inventory[entry.invIndex];
      const cartMeta = getNonGoldItemMeta(item);
      const isNonGoldCart = cartMeta.isNonGoldRow;
      const curW = isNonGoldCart ? 0 : (Number(entry.unitWeight) || Number(item.weight) || 0);
      const p = computePiecePricing({ ...item, weight: curW, qty: entry.qty });
      const availUnits = isNonGoldCart ? [] : getAvailableItemUnits(item);
      const uniqueWeights = isNonGoldCart ? [] : [...new Set(availUnits.map((u) => Number(u.weight).toFixed(2)))];
      const weightSelectHtml = uniqueWeights.length > 1
        ? `<select onchange="updateCartItemWeight(${idx}, this.value)" class="bg-darkbg border border-gold/40 text-amber-200 rounded-lg px-1.5 py-0.5 text-[10px] font-bold outline-none">
            ${uniqueWeights.map((wStr) => `<option value="${wStr}" ${Number(wStr) === Number(curW.toFixed(2)) ? 'selected' : ''}>${wStr} غ</option>`).join('')}
          </select>`
        : '';
      const cartTitleBadge = isNonGoldCart
        ? `<span class="text-[10px] ${cartMeta.badgeClass} px-2 py-0.5 rounded-full font-bold">${escapeHtml(cartMeta.badgeText)}</span> <span class="text-[10px] text-slate-400">(عدد: ${entry.qty})</span>`
        : `<span class="text-[10px] text-slate-400">(${escapeHtml(item.karat)}K • عدد: ${entry.qty})</span>`;
      const cartSubRow = isNonGoldCart
        ? `<div class="flex flex-wrap items-center gap-1.5 text-[11px] text-sky-300 font-bold"><span>${escapeHtml(cartMeta.specsText || 'سعر ثابت حسب المواصفات')}</span></div>`
        : `<div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
              <span>الوزن:</span>
              <input type="number" step="0.01" min="0.01" value="${curW}" onchange="updateCartItemWeight(${idx}, this.value)" class="w-20 bg-darkbg border border-slate-700 focus:border-gold rounded-lg px-2 py-0.5 text-white font-bold text-center outline-none">
              <span>غ</span>
              ${weightSelectHtml}
            </div>`;
      return `
        <div class="bg-cardbg border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="min-w-0 flex-1 space-y-1">
            <strong class="text-gold block truncate">${escapeHtml(item.name)} ${cartTitleBadge}</strong>
            ${cartSubRow}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="font-black text-emerald-400">${formatIQD(p.totalIqd)}</span>
            <button type="button" onclick="removeCartItem(${idx})" class="bg-rose-600/20 text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-xl font-bold cursor-pointer">✕</button>
          </div>
        </div>
      `;
    }).join('');
  }

  const { totalIqd, usdBreakdown } = getCartTotals();
  const totPrice = document.getElementById('cart-total-price');
  const totAlt = document.getElementById('cart-total-alt');
  if (totPrice) totPrice.textContent = formatIQD(totalIqd);
  if (totAlt) totAlt.textContent = usdBreakdown.fullText;
  if (cart.length > 0) {
    const allNonGoldCart = cart.every((e) => {
      const it = tenantDb.inventory[e.invIndex];
      return it ? getNonGoldItemMeta(it).isNonGoldRow : false;
    });
    ['pos-preview-gold-box-1', 'pos-preview-gold-box-2', 'pos-preview-gold-box-3', 'pos-preview-gold-box-4'].forEach((bid) => {
      document.getElementById(bid)?.classList.toggle('hidden', allNonGoldCart);
    });
    let sumMaking = 0;
    let lastP = null;
    cart.forEach((entry) => {
      const it = tenantDb.inventory[entry.invIndex];
      if (!it) return;
      const cp = computePiecePricing({ ...it, weight: entry.unitWeight || it.weight, qty: entry.qty });
      sumMaking += Number(cp.makingTotalIqd) || 0;
      lastP = cp;
    });
    if (lastP) {
      if (document.getElementById('prev-gram-net')) document.getElementById('prev-gram-net').textContent = formatIQD(lastP.gramPrice);
      if (document.getElementById('prev-gram-with-making')) document.getElementById('prev-gram-with-making').textContent = formatIQD(Math.round(lastP.gramPrice + lastP.makingPerGram));
      if (document.getElementById('prev-making-mithqal')) document.getElementById('prev-making-mithqal').textContent = formatIQD(lastP.makingPerMithqal);
    }
    if (document.getElementById('prev-making-total')) document.getElementById('prev-making-total').textContent = formatIQD(sumMaking);
    if (document.getElementById('prev-piece-iqd')) document.getElementById('prev-piece-iqd').textContent = formatIQD(totalIqd);
    if (document.getElementById('prev-piece-alt')) document.getElementById('prev-piece-alt').textContent = usdBreakdown.shortText;
  }
  updateMixedUsd100Preview();
  if (typeof updateLivePosInvoicePreview === 'function') updateLivePosInvoicePreview();
  updateCustomerDisplayScreen();
}

function removeCartItem(cartIdx) {
  cart.splice(cartIdx, 1);
  renderCart();
}

function completeSale(mode = 'cash') {
  if (!cart.length) {
    showToast('السلة فارغة', 'warning');
    return;
  }
  const custMode = document.getElementById('pos-customer-mode')?.value === 'piece_only' ? 'piece_only' : 'with_customer';
  if (mode === 'debt' && custMode === 'piece_only') {
    showToast('يرجى تفعيل خيار (معلومات الزبون) لتسجيل بيع آجل', 'warning');
    return;
  }

  const { totalIqd: grossTotalIqd, totalMaking, totalWeight, usdRate: baseUsdRate } = getCartTotals();
  const usdRate = Math.max(1, Number(document.getElementById('pos-fx-rate-input')?.value) || baseUsdRate);
  const ex = getPosScrapExchangeTotals();
  const discIqd = getPosDiscountIqd(grossTotalIqd);
  const totalIqd = Math.max(0, grossTotalIqd - discIqd - ex.valueIqd);
  const customer = custMode === 'piece_only'
    ? 'بيع قطعة مباشر'
    : (String(document.getElementById('pos-customer')?.value || '').trim() || 'زبون نقدي');
  const phone = custMode === 'piece_only' ? '' : String(document.getElementById('pos-phone')?.value || '').trim();
  const notes = custMode === 'piece_only' ? 'قطعة فقط بدون معلومات الزبون' : String(document.getElementById('pos-notes')?.value || '').trim();
  const payIqd = Math.max(0, Number(document.getElementById('pay-iqd')?.value) || 0);
  const rawPayUsd = Math.max(0, Number(document.getElementById('pay-usd')?.value) || 0);
  const payCard = Math.max(0, Number(document.getElementById('pay-card')?.value) || 0);
  const remMethod = document.getElementById('usd-remainder-method')?.value === 'electronic' ? 'electronic' : 'cash';
  const copies = Number(document.getElementById('pos-print-copies')?.value) === 2 ? 2 : 1;

  const usdBills = Math.floor(rawPayUsd / 100);
  const validUsd = usdBills * 100;
  const usdInIqd = validUsd * (usdRate / 100);
  const paidTotal = payIqd + usdInIqd + payCard;

  const soldItems = [];
  const newlySoldOutIndices = [];
  cart.forEach((entry) => {
    const item = tenantDb.inventory[entry.invIndex];
    if (!item) return;
    const qty = Math.max(1, Number(entry.qty) || 1);
    const effWeight = Number(entry.unitWeight) > 0 ? Number(entry.unitWeight) : (Number(item.weight) || 0);
    const p = computePiecePricing({ ...item, weight: effWeight, qty });
    const prevQty = Number(item.qty) || 0;
    item.qty = Math.max(0, prevQty - qty);
    if (prevQty > 0 && item.qty === 0 && !newlySoldOutIndices.includes(entry.invIndex)) {
      newlySoldOutIndices.push(entry.invIndex);
    }
    if (Array.isArray(item.units)) {
      if (entry.unitBarcode) {
        const u = item.units.find((x) => String(x.barcode || '').trim().toUpperCase() === entry.unitBarcode);
        if (u) u.status = 'sold';
      } else {
        let rem = qty;
        for (const u of item.units) {
          if (rem <= 0) break;
          if (u.status !== 'sold' && Math.abs((Number(u.weight) || 0) - effWeight) < 0.015) {
            u.status = 'sold';
            rem--;
          }
        }
        for (const u of item.units) {
          if (rem <= 0) break;
          if (u.status !== 'sold') { u.status = 'sold'; rem--; }
        }
      }
    }
    soldItems.push({
      name: entry.unitBarcode ? `${item.name} (${entry.unitBarcode})` : item.name,
      karat: item.karat || '21',
      weight: effWeight * qty,
      qty,
      makingPerGram: Number(item.making) || 0,
      makingProfit: p.makingTotalIqd,
      totalIqd: p.totalIqd,
      category: item.category || 'gold',
      diamondCarat: Number(item.diamondCarat) || 0,
      diamondClarity: item.diamondClarity || '',
      diamondCert: item.diamondCert || ''
    });
  });

  if (mode === 'cash') {
    const remIqdNeeded = Math.max(0, totalIqd - (payIqd + usdInIqd + payCard));
    tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) + payIqd + (remMethod === 'cash' ? remIqdNeeded : 0);
    tenantDb.vault.usd = (Number(tenantDb.vault.usd) || 0) + validUsd;
    tenantDb.vault.zain = (Number(tenantDb.vault.zain) || 0) + payCard + (remMethod === 'electronic' ? remIqdNeeded : 0);
  } else {
    const remDebtIqd = Math.max(0, totalIqd - paidTotal);
    if (remDebtIqd > 0) {
      upsertDebtMovementRecord(customer, phone, remDebtIqd, 'يطلبهم أموال زيادة (+)', `فاتورة آجلة - ${notes || customer}`);
    }
    tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) + payIqd;
    tenantDb.vault.usd = (Number(tenantDb.vault.usd) || 0) + validUsd;
    tenantDb.vault.zain = (Number(tenantDb.vault.zain) || 0) + payCard;
  }

  tenantDb.vault.making_profit = (Number(tenantDb.vault.making_profit) || 0) + totalMaking;

  const invCode = getNextSequentialDocCode('INV');
  const logEntry = {
    id: invCode,
    date: new Date().toISOString(),
    type: 'عملية بيع',
    customer,
    phone,
    totalIqd,
    discountIqd: discIqd,
    makingProfit: Math.max(0, totalMaking - discIqd),
    weight: totalWeight,
    mode,
    notes,
    items: soldItems
  };
  if (ex.valueIqd > 0) { logEntry.scrapExchangeWeight = ex.weight; logEntry.scrapExchangeIqd = ex.valueIqd; logEntry.notes = `${logEntry.notes ? logEntry.notes + ' | ' : ''}تبديل كسر ${ex.weight}غ عيار ${ex.karat} (${formatIQD(ex.valueIqd)})`; }
  tenantDb.logs.unshift(logEntry);
  recordAuditLog('إتمام فاتورة', `${invCode} - ${customer} - ${formatIQD(totalIqd)}`);
  clearPosScrapExchange();
  lastInvoiceModel = Object.assign({}, logEntry, { copies, pieceOnly: custMode === 'piece_only' });

  cart = [];
  if (document.getElementById('pay-iqd')) document.getElementById('pay-iqd').value = '';
  if (document.getElementById('pay-usd')) document.getElementById('pay-usd').value = '';
  if (document.getElementById('pay-card')) document.getElementById('pay-card').value = '';
  if (document.getElementById('pos-notes')) document.getElementById('pos-notes').value = '';
  if (document.getElementById('pos-discount-val')) document.getElementById('pos-discount-val').value = '';

  saveTenantDb(true);
  renderAll();
  if (newlySoldOutIndices.length) queueSoldOutChoices(newlySoldOutIndices);
  const invOutMode = document.getElementById('pos-invoice-mode')?.value || tenantDb?.storeSettings?.invoiceMode || 'print';
  if (invOutMode === 'manual') {
    showToast(`تم تسجيل الفاتورة (${invCode}) في السجلات بدون طباعة (فاتورة يدوية)`, 'success');
  } else if (invOutMode === 'whatsapp') {
    showToast(`تم تسجيل الفاتورة (${invCode}) — جاري فتح واتساب للزبون`, 'success');
    if (typeof shareInvoiceViaWhatsApp === 'function') {
      try { shareInvoiceViaWhatsApp(lastInvoiceModel); } catch (_) { openInvoiceModalWithData(lastInvoiceModel); }
    } else {
      openInvoiceModalWithData(lastInvoiceModel);
    }
  } else {
    openInvoiceModalWithData(lastInvoiceModel);
    showToast('تم إتمام العملية بنجاح', 'success');
  }
}

var currentInvoicePrintFormat = 'a5';

function setInvoicePrintFormat(fmt) {
  currentInvoicePrintFormat = fmt === '80mm' ? '80mm' : 'a5';
  const bA5 = document.getElementById('btn-inv-fmt-a5');
  const b80 = document.getElementById('btn-inv-fmt-80mm');
  if (bA5) bA5.className = currentInvoicePrintFormat === 'a5' ? 'bg-slate-900 text-amber-400 font-black px-3 py-1.5 rounded-xl' : 'bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-xl';
  if (b80) b80.className = currentInvoicePrintFormat === '80mm' ? 'bg-slate-900 text-amber-400 font-black px-3 py-1.5 rounded-xl' : 'bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-xl';
  if (lastInvoiceModel) openInvoiceModalWithData(lastInvoiceModel);
}

function getNonGoldItemMeta(item) {
  const cat = item?.category || 'gold';
  const isPureNonGold = ['diamond', 'luxury_jewelry', 'rosary_gem', 'luxury_watch'].includes(cat);
  const isNonGoldRow = isPureNonGold || (cat === 'gold_diamond' && item?.priceMode === 'fixed' && !(Number(item?.weight) > 0)) || String(item?.karat || '') === '--';
  let badgeText = '🥇 الذهب';
  let badgeClass = 'bg-gold/15 text-gold';
  if (cat === 'diamond') { badgeText = '💎 ألماس'; badgeClass = 'bg-sky-500/20 text-sky-300 border border-sky-400/40'; }
  else if (cat === 'gold_diamond') { badgeText = '💎 الذهب والألماس'; badgeClass = 'bg-sky-500/20 text-sky-300 border border-sky-400/40'; }
  else if (cat === 'luxury_jewelry') { badgeText = '✨ مجوهرات'; badgeClass = 'bg-purple-500/20 text-purple-300 border border-purple-400/40'; }
  else if (cat === 'rosary_gem') { badgeText = '📿 سبحة / حجر'; badgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-400/40'; }
  else if (cat === 'luxury_watch') { badgeText = '⌚ ساعة فاخرة'; badgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'; }
  else if (cat === 'silver') { badgeText = '🥈 فضة 925'; badgeClass = 'bg-slate-400/20 text-slate-200 border border-slate-400/40'; }

  const parts = [];
  if (Number(item?.diamondCarat) > 0) parts.push(`${item.diamondCarat} ct`);
  if (item?.diamondClarity) parts.push(item.diamondClarity);
  if (item?.diamondCert) parts.push(item.diamondCert);
  if (item?.rosaryStone) parts.push(item.rosaryStone);
  if (item?.rosaryBeads) parts.push(`${item.rosaryBeads} خرزة`);
  if (item?.rosarySize) parts.push(item.rosarySize);
  if (item?.rosaryCap) parts.push(item.rosaryCap);
  if (item?.watchBrand) parts.push(item.watchBrand);
  if (item?.watchSerial) parts.push(`SN: ${item.watchSerial}`);
  if (item?.watchMovement) parts.push(item.watchMovement);
  if (item?.watchCondition) parts.push(item.watchCondition);
  if (!parts.length && item?.specsText) parts.push(item.specsText);
  return { cat, isPureNonGold, isNonGoldRow, badgeText, badgeClass, specsText: parts.join(' • ') };
}

function openInvoiceModalWithData(model) {
  const modal = document.getElementById('invoice-modal');
  const content = document.getElementById('invoice-content');
  if (!modal || !content || !model) return;
  lastInvoiceModel = model;

  const is80 = currentInvoicePrintFormat === '80mm';
  const storeName = tenantDb.storeSettings.name || 'ENKIMOR Gold';
  const storeAddr = tenantDb.storeSettings.address || '';
  const storePhone = tenantDb.storeSettings.phone || tenantDb.meta.phone || '';
  const storeLogo = tenantDb.storeSettings.logo || '/icon.png';
  const isScrap = String(model.id || '').startsWith('SCR-');
  const isPurchase = String(model.id || '').startsWith('PUR-') || Boolean(model.isPurchaseReceipt);
  const _preItems = groupInvoiceItemsIfEnabled(model.items || []);
  const _hasNonGold = _preItems.some((it) => getNonGoldItemMeta(it).isNonGoldRow || (it.priceMode === 'fixed' && !(Number(it.weight) > 0)));
  const _hasGold = _preItems.some((it) => !getNonGoldItemMeta(it).isNonGoldRow && !(it.priceMode === 'fixed' && !(Number(it.weight) > 0)));
  const _salesDocTitle = (_hasNonGold && !_hasGold)
    ? 'فاتورة مبيعات مجوهرات وأحجار كريمة وساعات'
    : ((_hasNonGold && _hasGold) ? 'فاتورة مبيعات الذهب ومجوهرات معتمدة' : 'فاتورة مبيعات الذهب المصاغ المعتمدة');
  const docTitle = isScrap ? 'وصل شراء كسر' : (isPurchase ? 'وصل شراء / تقييم مقتنيات' : _salesDocTitle);
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);
  const usdBd = formatUSD100Breakdown(Number(model.totalIqd) || 0, usdRate);

  const displayItems = groupInvoiceItemsIfEnabled(model.items || []);
  const allNonGoldInvoice = displayItems.length > 0 && displayItems.every((it) => isPurchase || getNonGoldItemMeta(it).isNonGoldRow || (it.priceMode === 'fixed' && !(Number(it.weight) > 0)));
  const rowsHtml = displayItems.map((it, i) => {
    const meta = getNonGoldItemMeta(it);
    const isNonGoldRow = isPurchase || meta.isNonGoldRow || (it.priceMode === 'fixed' && !(Number(it.weight) > 0));
    if (isNonGoldRow) {
      const specsHtml = meta.specsText
        ? `<div style="font-size:${is80 ? '9px' : '10px'};font-weight:700;color:#0369a1;margin-top:2px;">${escapeHtml(meta.specsText)}</div>`
        : `<div style="font-size:${is80 ? '9px' : '10px'};font-weight:600;color:#475569;margin-top:2px;">سعر ثابت حسب المواصفات</div>`;
      const weightCol = Number(it.weight || 0) > 0 ? `${Number(it.weight).toFixed(2)} غ` : 'سعر ثابت';
      return `
      <tr style="border-bottom:1px solid #e2e8f0;${i % 2 === 1 ? 'background:#fffdf7;' : ''}">
        <td style="padding:${is80 ? '4px 2px' : '8px 6px'};font-weight:700;color:#0f172a;">
          <div>${escapeHtml(it.name)}${it.origin ? ` <span style="font-size:${is80 ? '8px' : '9px'};color:#0369a1;background:#e0f2fe;padding:1px 5px;border-radius:4px;">${escapeHtml(it.origin)}</span>` : ''}</div>
          ${specsHtml}
        </td>
        <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:center;color:#0369a1;font-weight:800;font-size:${is80 ? '9px' : '11px'};">${escapeHtml(meta.badgeText)}</td>
        <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:center;font-weight:700;color:#475569;">${weightCol}</td>
        <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:left;font-weight:900;color:#0f172a;">${formatIQD(it.totalIqd)}</td>
      </tr>`;
    }
    const w = Math.max(0.01, Number(it.weight || 0));
    const tot = Math.round(Number(it.totalIqd || 0));
    const gramNet = Math.round(Number(it.gramPrice) || getGramPriceByKarat(String(it.karat || '21')));
    const makingPerG = it.makingPerGram !== undefined ? Math.round(Number(it.makingPerGram) || 0) : Math.max(0, Math.round((tot / w) - gramNet));
    const makingTot = it.makingTotalIqd !== undefined ? Math.round(Number(it.makingTotalIqd) || 0) : Math.max(0, Math.round(makingPerG * w));
    const gramWithMaking = gramNet + makingPerG;
    return `
    <tr style="border-bottom:1px solid #e2e8f0;${i % 2 === 1 ? 'background:#fffdf7;' : ''}">
      <td style="padding:${is80 ? '4px 2px' : '8px 6px'};font-weight:700;color:#0f172a;">
        <div>${escapeHtml(it.name)}${it.origin ? ` <span style="font-size:${is80 ? '8px' : '9px'};color:#92400e;background:#fef3c7;padding:1px 5px;border-radius:4px;">${escapeHtml(it.origin)}</span>` : ''}</div>
        ${(it.diamondCarat > 0 || it.diamondClarity || it.diamondCert || Number(it.diamondValueIqd) > 0 || Number(it.zirconDeductGrams) > 0) ? `<div style="font-size:${is80 ? '9px' : '10px'};font-weight:700;color:#0369a1;margin-top:1px;">💎 ${it.diamondCarat > 0 ? `قيراط: ${it.diamondCarat} ct` : ''} ${it.diamondClarity ? `• نقاوة: ${escapeHtml(it.diamondClarity)}` : ''} ${it.diamondCert ? `• شهادة: ${escapeHtml(it.diamondCert)}` : ''} ${Number(it.zirconDeductGrams) > 0 ? `• ترك زاركون: ${Number(it.zirconDeductGrams).toFixed(2)} غ` : ''} ${Number(it.diamondValueIqd) > 0 ? `• قيمة الألماس: ${formatIQD(it.diamondValueIqd)}` : ''}</div>` : ''}
        <div style="font-size:${is80 ? '9px' : '10px'};font-weight:600;color:#475569;margin-top:2px;">
          غرام صافي: <span style="color:#0f172a;">${formatIQD(gramNet)}</span> • أجور الصياغة: <span style="color:#b45309;">${formatIQD(makingTot)}</span> (${formatIQD(makingPerG)}/غ) • غرام مع الصياغة: <span style="color:#0369a1;">${formatIQD(gramWithMaking)}</span>
        </div>
      </td>
      <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:center;color:#92400e;font-weight:700;">${escapeHtml(it.karat)}K</td>
      <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:center;font-weight:700;">${Number(it.weight || 0).toFixed(2)} غ</td>
      <td style="padding:${is80 ? '4px 2px' : '8px 6px'};text-align:left;font-weight:900;color:#0f172a;">${formatIQD(it.totalIqd)}</td>
    </tr>`;
  }).join('');

  const customerLine = model.pieceOnly
    ? `<span>${isPurchase || isScrap ? 'نوع الوصل' : 'نوع الفاتورة'}: <strong>${isPurchase ? 'شراء مقتنيات مباشر' : (isScrap ? 'شراء كسر مباشر' : 'مبيع قطعة مباشر')}</strong></span>`
    : `<span>العميل: <strong>${escapeHtml(model.customer || '-')}</strong>${model.phone ? ` &nbsp;|&nbsp; الهاتف: <span dir="ltr">${escapeHtml(model.phone)}</span>` : ''}</span>`;

  const copiesCount = Math.max(1, Number(model.copies) || 1);
  const singleCopyHtml = is80
    ? `
      <div style="width:74mm;margin:0 auto;padding:4px 0;font-family:'Cairo',sans-serif;${copiesCount > 1 ? 'border-bottom:2px dashed #64748b;margin-bottom:10px;padding-bottom:10px;' : ''}">
        <div style="text-align:center;border-bottom:2px solid ${allNonGoldInvoice ? '#0284c7' : '#92400e'};padding-bottom:6px;margin-bottom:6px;">
          <strong style="font-size:14px;color:#0f172a;">${escapeHtml(storeName)}</strong>
          ${storeAddr ? `<div style="font-size:10px;color:#475569;">${escapeHtml(storeAddr)}</div>` : ''}
          ${storePhone ? `<div style="font-size:10px;color:#475569;" dir="ltr">${escapeHtml(storePhone)}</div>` : ''}
          <div style="font-size:10px;font-weight:900;margin-top:4px;background:${allNonGoldInvoice ? '#0b132b' : '#451a03'};color:${allNonGoldInvoice ? '#7dd3fc' : '#fde68a'};border:1px solid ${allNonGoldInvoice ? '#38bdf8' : '#d4af37'};padding:2px 7px;border-radius:4px;display:inline-block;">${allNonGoldInvoice ? '💎 ' + docTitle : '🥇 ' + docTitle}</div>
        </div>
        <div style="font-size:10px;display:flex;justify-content:space-between;margin-bottom:4px;">
          <span>رقم: <strong dir="ltr">${escapeHtml(model.id)}</strong></span>
          <span>${new Date(model.date || Date.now()).toLocaleDateString('ar-IQ')}</span>
        </div>
        <div style="font-size:10px;margin-bottom:6px;">${customerLine}</div>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead><tr style="background:${allNonGoldInvoice ? '#e0f2fe' : '#fef3c7'};border-top:1px solid ${allNonGoldInvoice ? '#0284c7' : '#92400e'};border-bottom:1px solid ${allNonGoldInvoice ? '#0284c7' : '#92400e'};"><th style="padding:4px 2px;text-align:right;">${allNonGoldInvoice ? 'القطعة' : 'الصنف'}</th><th style="padding:4px 2px;">${allNonGoldInvoice ? 'التخصص' : 'عيار'}</th><th style="padding:4px 2px;">${allNonGoldInvoice ? 'السعر' : 'وزن'}</th><th style="padding:4px 2px;text-align:left;">المبلغ</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="margin-top:6px;padding-top:6px;border-top:2px solid ${allNonGoldInvoice ? '#0284c7' : '#92400e'};display:flex;justify-content:space-between;font-size:13px;font-weight:900;">
          <span>الإجمالي:</span>
          <span>${formatIQD(model.totalIqd)}</span>
        </div>
        <div style="font-size:10px;color:#475569;text-align:left;">${escapeHtml(usdBd.shortText)}</div>
        <div style="margin-top:5px;padding-top:4px;border-top:1px dashed #cbd5e1;text-align:center;font-size:9px;color:${allNonGoldInvoice ? '#0369a1' : '#92400e'};font-weight:700;">
          ${allNonGoldInvoice ? '💎 شهادة أصالة وضمان القطعة الفاخرة معتمدة' : '🥇 فاتورة الذهب الصافي وأجور الصياغة المعتمدة'}
        </div>
      </div>
    `
    : `
      <div style="border:2px solid #d4af37;border-radius:14px;padding:16px 18px;background:#ffffff;position:relative;font-family:'Cairo',sans-serif;${copiesCount > 1 ? 'margin-bottom:14px;page-break-after:always;' : ''}">
        <div style="border:1px solid #e5c96d;border-radius:10px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${allNonGoldInvoice ? '#0284c7' : '#d4af37'};padding-bottom:10px;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${escapeHtml(storeLogo)}" onerror="this.style.display='none'" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1.5px solid ${allNonGoldInvoice ? '#0284c7' : '#d4af37'};">
              <div>
                <div style="font-size:18px;font-weight:900;color:#0f172a;letter-spacing:0.3px;">${escapeHtml(storeName)}</div>
                ${storeAddr ? `<div style="font-size:11px;color:#475569;">${escapeHtml(storeAddr)}</div>` : ''}
                ${storePhone ? `<div style="font-size:11px;color:${allNonGoldInvoice ? '#0369a1' : '#92400e'};font-weight:700;" dir="ltr">${escapeHtml(storePhone)}</div>` : ''}
              </div>
            </div>
            <div style="text-align:left;">
              <div style="background:${allNonGoldInvoice ? '#0b132b' : '#451a03'};color:${allNonGoldInvoice ? '#7dd3fc' : '#fde68a'};font-size:11px;font-weight:900;padding:4px 12px;border-radius:8px;border:1px solid ${allNonGoldInvoice ? '#38bdf8' : '#d4af37'};margin-bottom:4px;">${allNonGoldInvoice ? '💎 ' + docTitle : '🥇 ' + docTitle}</div>
              <div style="font-family:monospace;font-size:11px;color:#334155;font-weight:700;">${escapeHtml(model.id)}</div>
              <div style="font-size:10px;color:#64748b;">${new Date(model.date || Date.now()).toLocaleString('ar-IQ')}</div>
            </div>
          </div>

          <div style="background:${allNonGoldInvoice ? '#f0f9ff' : '#fefce8'};border:1px solid ${allNonGoldInvoice ? '#bae6fd' : '#fde68a'};border-radius:8px;padding:7px 10px;font-size:11px;color:#1e293b;margin-bottom:10px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
            ${customerLine}
            <span>${allNonGoldInvoice ? 'شهادة أصالة وضمان معتمدة' : `سعر الصرف: <strong>${usdRate.toLocaleString('en-US')} د.ع / 100$</strong>`}</span>
          </div>

          <table style="width:100%;border-collapse:collapse;font-size:12px;border:1px solid #e2e8f0;">
            <thead>
              <tr style="background:${allNonGoldInvoice ? '#0b132b' : '#451a03'};color:${allNonGoldInvoice ? '#bae6fd' : '#fde68a'};">
                <th style="padding:8px 6px;text-align:right;">${allNonGoldInvoice ? 'القطعة والمواصفات الفنية' : 'تفاصيل القطعة وأجور الصياغة'}</th>
                <th style="padding:8px 6px;text-align:center;">${allNonGoldInvoice ? 'التصنيف / الشهادة' : 'العيار'}</th>
                <th style="padding:8px 6px;text-align:center;">${allNonGoldInvoice ? 'نوع التسعير' : 'الوزن (غ)'}</th>
                <th style="padding:8px 6px;text-align:left;">المبلغ (د.ع)</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;background:${allNonGoldInvoice ? '#0b132b' : '#451a03'};color:#ffffff;padding:10px 14px;border-radius:10px;border:1px solid ${allNonGoldInvoice ? '#38bdf8' : '#d4af37'};">
            <div>
              <span style="font-size:12px;color:#cbd5e1;display:block;">${allNonGoldInvoice ? 'القيمة النهائية المعتمدة' : 'صافي مبلغ الذهب والصياغة'}</span>
              <span style="font-size:11px;color:${allNonGoldInvoice ? '#7dd3fc' : '#fde68a'};">ما يعادله: ${escapeHtml(usdBd.fullText)}</span>
            </div>
            <strong style="font-size:18px;font-weight:900;color:${allNonGoldInvoice ? '#7dd3fc' : '#fde68a'};">${formatIQD(model.totalIqd)}</strong>
          </div>

          ${(tenantDb?.storeSettings?.diamondPolicy && (tenantDb?.meta?.activeMode === 'quality' || (model.items || []).some((x) => x.diamondCarat > 0 || (x.category && x.category !== 'gold')))) ? `<div style="margin-top:8px;padding:6px 10px;background:#f0f9ff;border:1px solid #7dd3fc;border-radius:8px;font-size:10px;color:#0c4a6e;"><strong>💎 شروط ضمان واستبدال الألماس والمجوهرات:</strong> ${escapeHtml(tenantDb.storeSettings.diamondPolicy)}</div>` : ''}
          <div style="margin-top:16px;display:flex;justify-content:space-between;font-size:10px;color:#64748b;padding-top:10px;border-top:1px dashed #cbd5e1;">
            <div>توقيع المستلم: ........................</div>
            <div>ختم وتوقيع الصائغ: ........................</div>
          </div>
        </div>
      </div>
    
    ${model.discountIqd > 0 ? `<div style="margin-top:6px;font-size:11px;color:#be123c;font-weight:700;text-align:center;">خصم الفاتورة: -${formatIQD(model.discountIqd)}</div>` : ''}
    ${(typeof buildInvoiceVerifyQrBlock === 'function' ? buildInvoiceVerifyQrBlock(model) : '')}
    <div style="margin-top:14px;padding-top:8px;border-top:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;gap:6px;font-size:10px;color:#64748b;font-weight:700;">
      <img src="/icon.png" alt="ENKIMOR" style="width:16px;height:16px;border-radius:4px;object-fit:contain;">
      <span>تم الإصدار عبر نظام <strong style="color:#9a7418;">ENKIMOR Gold OS</strong> لإدارة الذهب والمجوهرات</span>
    </div>
    ${is80 ? '<div style="margin-top:10px;padding-top:6px;border-top:2px dashed #0f172a;text-align:center;font-size:10px;color:#475569;letter-spacing:1px;">✂️ -------- خط القص -------- ✂️</div>' : ''}`;
  content.innerHTML = singleCopyHtml.repeat(copiesCount);
  modal.classList.remove('hidden');
  if (typeof I18N.translateFullDom === 'function' && typeof I18N.getCurrentLanguage === 'function') { const cl = I18N.getCurrentLanguage(); if (cl && cl !== 'ar') I18N.translateFullDom(cl); }
}

function printInvoiceNow() {
  document.body.removeAttribute('data-print-mode');
  const pageStyle = document.getElementById('aramky-dynamic-page-style');
  if (pageStyle) {
    pageStyle.textContent = currentInvoicePrintFormat === '80mm'
      ? '@page { size: 80mm auto; margin: 2mm; } html, body { height: fit-content !important; min-height: 0 !important; }'
      : '@page { size: A5 portrait; margin: 6mm; }';
  }
  window.print();
}

function closeInvoiceModal() {
  document.getElementById('invoice-modal')?.classList.add('hidden');
}

function updateScrapPreview() {
  const scrapCat = document.getElementById('scrap-category-mode')?.value || 'gold';
  const isNonGold = scrapCat !== 'gold';
  const karat = String(document.getElementById('scrap-karat')?.value || '21');
  const mqInput = document.getElementById('scrap-mithqal-price');
  if (mqInput && mqInput.dataset.manual !== '1' && !mqInput.value) {
    mqInput.value = String(getMithqalPriceByKarat(karat));
  }
  const mqPrice = Math.max(0, Number(mqInput?.value) || getMithqalPriceByKarat(karat));
  const weight = Math.max(0, Number(document.getElementById('scrap-weight')?.value) || 0);
  const deductPerGram = Math.max(0, Number(document.getElementById('scrap-deduct')?.value) || 0);
  const baseGram = mqPrice / MITHQAL_GRAMS;
  const netGram = Math.max(0, baseGram - deductPerGram);
  const evalIqd = Math.max(0, Math.round(Number(document.getElementById('scrap-eval-price')?.value) || 0));
  const totalIqd = isNonGold ? evalIqd : Math.round(weight * netGram);
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);
  const usdBd = formatUSD100Breakdown(totalIqd, usdRate);

  const catLabels = { jewelry: '💎 ألماس ومجوهرات', rosary_gem: '📿 سبح وأحجار', luxury_watch: '⌚ ساعة فاخرة' };
  const gEl = document.getElementById('scrap-prev-gram');
  const wEl = document.getElementById('scrap-prev-net-weight');
  const iqdEl = document.getElementById('scrap-prev-iqd');
  const usdEl = document.getElementById('scrap-prev-usd');
  const rateEl = document.getElementById('scrap-current-usd-rate');
  if (gEl) gEl.textContent = isNonGold ? 'تقييم قطعة ثابت' : formatIQD(netGram);
  if (wEl) wEl.textContent = isNonGold ? (catLabels[scrapCat] || 'قطعة فاخرة') : `${weight} غرام`;
  if (iqdEl) iqdEl.textContent = formatIQD(totalIqd);
  if (usdEl) usdEl.textContent = usdBd.shortText;
  if (rateEl) rateEl.textContent = usdRate.toLocaleString('en-US');

  const rawUsd = Math.max(0, Number(document.getElementById('scrap-pay-usd')?.value) || 0);
  const bills = Math.floor(rawUsd / 100);
  const validUsd = bills * 100;
  const remMethod = document.getElementById('scrap-usd-remainder-method')?.value === 'electronic' ? 'electronic' : 'cash';
  const payIqd = Math.max(0, Number(document.getElementById('scrap-pay-iqd')?.value) || 0);
  const payCard = Math.max(0, Number(document.getElementById('scrap-pay-card')?.value) || 0);
  const remIqd = Math.max(0, totalIqd - (payIqd + validUsd * (usdRate / 100) + payCard));
  const sumEl = document.getElementById('scrap-usd-100-breakdown-summary');
  if (sumEl) {
    sumEl.textContent = `أوراق 100$: ${bills} ورقة ($${validUsd.toLocaleString('en-US')}) • الباقي بالدينار: ${remIqd.toLocaleString('en-US')} د.ع (${remMethod === 'electronic' ? 'إلكتروني' : 'كاش'})`;
  }
}

function payFullScrapAction(method) {
  const karat = String(document.getElementById('scrap-karat')?.value || '21');
  const mqPrice = Math.max(0, Number(document.getElementById('scrap-mithqal-price')?.value) || getMithqalPriceByKarat(karat));
  const weight = Math.max(0, Number(document.getElementById('scrap-weight')?.value) || 0);
  const deductPerGram = Math.max(0, Number(document.getElementById('scrap-deduct')?.value) || 0);
  const scrapCat = document.getElementById('scrap-category-mode')?.value || 'gold';
  const totalIqd = scrapCat !== 'gold'
    ? Math.max(0, Math.round(Number(document.getElementById('scrap-eval-price')?.value) || 0))
    : Math.round(weight * Math.max(0, mqPrice / MITHQAL_GRAMS - deductPerGram));
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);

  const iqdInp = document.getElementById('scrap-pay-iqd');
  const usdInp = document.getElementById('scrap-pay-usd');
  const cardInp = document.getElementById('scrap-pay-card');

  if (method === 'iqd') {
    if (iqdInp) iqdInp.value = String(totalIqd);
    if (usdInp) usdInp.value = '0';
    if (cardInp) cardInp.value = '0';
  } else if (method === 'usd') {
    const billRate = usdRate / 100;
    const bills = Math.floor(totalIqd / (100 * billRate));
    const usdAmt = bills * 100;
    if (usdInp) usdInp.value = String(usdAmt);
    if (iqdInp) iqdInp.value = String(Math.max(0, Math.round(totalIqd - usdAmt * billRate)));
    if (cardInp) cardInp.value = '0';
  } else if (method === 'card') {
    if (cardInp) cardInp.value = String(totalIqd);
    if (iqdInp) iqdInp.value = '0';
    if (usdInp) usdInp.value = '0';
  }
  selectScrapPayMethod(method);
  updateScrapPreview();
}

function buyScrapGold() {
  const custMode = document.getElementById('scrap-customer-mode')?.value === 'piece_only' ? 'piece_only' : 'with_customer';
  const seller = custMode === 'piece_only'
    ? 'شراء قطعة كسر مباشر'
    : (String(document.getElementById('scrap-customer')?.value || '').trim() || 'بائع الذهب كسر');
  const phone = custMode === 'piece_only' ? '' : String(document.getElementById('scrap-phone')?.value || '').trim();
  const karat = String(document.getElementById('scrap-karat')?.value || '21');
  const mqPrice = Math.max(0, Number(document.getElementById('scrap-mithqal-price')?.value) || getMithqalPriceByKarat(karat));
  const weight = Math.max(0, Number(document.getElementById('scrap-weight')?.value) || 0);
  const deductPerGram = Math.max(0, Number(document.getElementById('scrap-deduct')?.value) || 0);
  const notes = String(document.getElementById('scrap-notes')?.value || '').trim();
  const invCopies = String(document.getElementById('scrap-invoice-copies')?.value || '1');

  const scrapCat = document.getElementById('scrap-category-mode')?.value || 'gold';
  const isNonGold = scrapCat !== 'gold';
  const evalIqd = Math.max(0, Math.round(Number(document.getElementById('scrap-eval-price')?.value) || 0));
  const specTxt = String(document.getElementById('scrap-diamond-specs')?.value || '').trim();
  const jNotes = String(document.getElementById('scrap-jewelry-notes')?.value || '').trim();

  if (!isNonGold && weight <= 0) {
    showToast('أدخل وزن الذهب الكسر بالغرام', 'warning');
    return;
  }
  if (isNonGold && evalIqd <= 0) {
    showToast('أدخل السعر المتفق عليه للقطعة', 'warning');
    return;
  }

  const netGram = Math.max(0, mqPrice / MITHQAL_GRAMS - deductPerGram);
  const totalIqd = isNonGold ? evalIqd : Math.round(weight * netGram);
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);

  const payIqd = Math.max(0, Number(document.getElementById('scrap-pay-iqd')?.value) || 0);
  const rawUsd = Math.max(0, Number(document.getElementById('scrap-pay-usd')?.value) || 0);
  const payCard = Math.max(0, Number(document.getElementById('scrap-pay-card')?.value) || 0);
  const validUsd = Math.floor(rawUsd / 100) * 100;
  const remMethod = document.getElementById('scrap-usd-remainder-method')?.value === 'electronic' ? 'electronic' : 'cash';
  const remIqd = Math.max(0, totalIqd - (payIqd + validUsd * (usdRate / 100) + payCard));

  tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) - (payIqd + (remMethod === 'cash' ? remIqd : 0));
  tenantDb.vault.usd = (Number(tenantDb.vault.usd) || 0) - validUsd;
  tenantDb.vault.zain = (Number(tenantDb.vault.zain) || 0) - (payCard + (remMethod === 'electronic' ? remIqd : 0));

  const code = getNextSequentialDocCode(isNonGold ? 'PUR' : 'SCR');
  const catNames = { jewelry: 'شراء ألماس ومجوهرات', rosary_gem: 'شراء سبح وأحجار', luxury_watch: 'شراء ساعات فاخرة' };
  const mergedNotes = isNonGold ? [specTxt, jNotes, notes].filter(Boolean).join(' • ') : notes;
  const entry = {
    id: code,
    date: new Date().toISOString(),
    type: isNonGold ? (catNames[scrapCat] || 'شراء مقتنيات فاخرة') : 'شراء كسر',
    category: scrapCat,
    customer: seller,
    phone,
    karat: isNonGold ? '--' : karat,
    weight: isNonGold ? 0 : weight,
    totalIqd,
    notes: mergedNotes
  };
  tenantDb.logs.unshift(entry);
  saveTenantDb(true);
  renderAll();
  showToast(isNonGold ? 'تم تسجيل وصل شراء المقتنيات بنجاح' : 'تم تسجيل شراء الذهب الكسر', 'success');

  if (invCopies !== 'none') {
    const purItemCat = scrapCat === 'jewelry' ? 'diamond' : scrapCat;
    const purLabel = catNames[scrapCat] || 'شراء مقتنيات فاخرة';
    openInvoiceModalWithData({
      id: code,
      date: entry.date,
      customer: seller,
      phone,
      pieceOnly: custMode === 'piece_only',
      isPurchaseReceipt: isNonGold,
      totalIqd,
      copies: Number(invCopies) || 1,
      items: [isNonGold
        ? {
            name: `${purLabel}${specTxt || jNotes || notes ? ` (${specTxt || jNotes || notes})` : ''}`,
            category: purItemCat,
            karat: '--',
            weight: 0,
            priceMode: 'fixed',
            specsText: mergedNotes,
            totalIqd
          }
        : { name: `الذهب كسر (${notes || seller})`, category: 'gold', karat, weight, totalIqd }]
    });
  }
}

function setInventoryCondition(cond) {
  const c = cond === 'used' ? 'used' : 'new';
  const inp = document.getElementById('inv-condition');
  if (inp) inp.value = c;
  const bNew = document.getElementById('btn-inv-cond-new');
  const bUsed = document.getElementById('btn-inv-cond-used');
  if (bNew) bNew.className = c === 'new' ? 'bg-gold text-darkbg font-black px-4 py-2 rounded-xl text-xs shadow' : 'bg-cardbg text-gold border border-gold/40 font-black px-4 py-2 rounded-xl text-xs';
  if (bUsed) bUsed.className = c === 'used' ? 'bg-gold text-darkbg font-black px-4 py-2 rounded-xl text-xs shadow' : 'bg-cardbg text-amber-300 border border-amber-500/40 font-black px-4 py-2 rounded-xl text-xs';
}

function getKaratBarcodePrefix(explicitCat, explicitKarat) {
  const cat = explicitCat || document.getElementById('inv-category')?.value || 'gold';
  if (cat === 'gold_diamond') {
    const k = String(explicitKarat || document.getElementById('inv-karat')?.value || '21').replace(/[^0-9]/g, '') || '21';
    return `GD${k}`;
  }
  if (cat === 'diamond') return 'DIA';
  if (cat === 'luxury_jewelry') return 'JWL';
  if (cat === 'rosary_gem') return 'RSR';
  if (cat === 'luxury_watch') return 'WTC';
  if (cat === 'silver') {
    const sp = String(explicitKarat || document.getElementById('inv-silver-purity')?.value || document.getElementById('inv-karat')?.value || '925').replace(/[^0-9]/g, '') || '925';
    return `SLV${sp}`;
  }
  const k = String(explicitKarat || document.getElementById('inv-karat')?.value || '21').replace(/[^0-9]/g, '') || '21';
  return `QRK${k}`;
}

function setPosBarcodePrefix(pfx, subBtn) {
  const clean = String(pfx || 'QRK21').trim().toUpperCase();
  window.__posActiveBarcodePrefix = clean;
  const badge = document.getElementById('pos-barcode-prefix-badge');
  if (badge) badge.textContent = `${clean}-`;
  if (subBtn === 'diamond' || subBtn === 'luxury_jewelry') {
    const bd = document.getElementById('btn-pos-sub-diamond');
    const bj = document.getElementById('btn-pos-sub-luxury');
    if (bd) bd.className = subBtn === 'diamond'
      ? 'px-3 py-1 rounded-lg text-[11px] font-black bg-sky-500 text-white cursor-pointer shadow'
      : 'px-3 py-1 rounded-lg text-[11px] font-bold bg-darkbg text-sky-300 border border-sky-400/40 cursor-pointer';
    if (bj) bj.className = subBtn === 'luxury_jewelry'
      ? 'px-3 py-1 rounded-lg text-[11px] font-black bg-gold text-darkbg cursor-pointer shadow'
      : 'px-3 py-1 rounded-lg text-[11px] font-bold bg-darkbg text-gold border border-gold/40 cursor-pointer';
  }
}
window.setPosBarcodePrefix = setPosBarcodePrefix;

function openPosLuxuryPrefixModal() {
  const modal = document.getElementById('pos-luxury-prefix-modal');
  const body = document.getElementById('pos-luxury-prefix-body');
  if (!modal || !body) return;
  const plan = String(
    (typeof getEffectivePlanMode === 'function' ? getEffectivePlanMode() : '')
    || document.getElementById('unified-plan-select')?.value
    || tenantDb?.meta?.activeMode
    || tenantDb?.active_plan
    || tenantDb?.meta?.plan
    || 'mark'
  ).trim().toLowerCase();
  const isGoldOnly = ['mark', 'trader'].includes(plan);
  const posCat = String(document.getElementById('pos-category-mode')?.value || window.__posCategoryMode || (isGoldOnly ? 'gold' : 'gold')).trim().toLowerCase();
  const pick = (code, label, cls) => `<button type="button" onclick="setPosBarcodePrefix('${code}','');document.getElementById('pos-luxury-prefix-modal')?.classList.add('hidden');" class="px-3 py-2.5 rounded-xl text-xs font-black border cursor-pointer transition text-center ${cls}">${label}</button>`;

  let out = '';
  if (posCat === 'gold_diamond') {
    const gdKarats = ['24','22','21','20','18','17','16','14','12','10','8'];
    out += `<div class="space-y-2"><div class="text-xs font-black text-amber-300">👑 الذهب + الألماس (معزول عن الذهب الصافي — اختر العيار)</div><div class="grid grid-cols-3 gap-2">${gdKarats.map(k => pick('GD'+k, `${k}K • GD${k}`, 'bg-darkbg border-amber-400/60 text-amber-200 hover:bg-amber-400 hover:text-darkbg')).join('')}</div></div>`;
  } else if (isGoldOnly || posCat === 'gold') {
    const karats = ['24','22','21','20','18','17','16','14','12','10','8'];
    out += `<div class="space-y-2"><div class="text-xs font-black text-amber-300">🥇 عيارات الذهب الصافي فقط (متغير)</div><div class="grid grid-cols-3 gap-2">${karats.map(k => pick('QRK'+k, `${k}K • QRK${k}`, 'bg-darkbg border-gold/40 text-gold hover:bg-gold hover:text-darkbg')).join('')}</div></div>`;
  } else if (posCat === 'silver') {
    const purities = ['999','950','925','900','800'];
    out += `<div class="space-y-2"><div class="text-xs font-black text-slate-200">🥈 عيارات الفضة فقط (متغير)</div><div class="grid grid-cols-3 gap-2">${purities.map(p => pick('SLV'+p, `${p} • SLV${p}`, 'bg-darkbg border-slate-400/45 text-slate-200 hover:bg-slate-200 hover:text-slate-950')).join('')}</div></div>`;
  } else if (posCat === 'rosary_gem') {
    out += `<div class="space-y-2"><div class="text-xs font-black text-amber-300">📿 باركود السبح والأحجار الكريمة</div><div class="grid grid-cols-1 gap-2">${pick('RSR', '📿 سبح وأحجار (RSR)', 'bg-darkbg border-amber-500/50 text-amber-300 hover:bg-amber-500 hover:text-darkbg')}</div></div>`;
  } else if (posCat === 'luxury_watch') {
    out += `<div class="space-y-2"><div class="text-xs font-black text-emerald-300">⌚ باركود الساعات الفاخرة</div><div class="grid grid-cols-1 gap-2">${pick('WTC', '⌚ ساعات فاخرة (WTC)', 'bg-darkbg border-emerald-400/50 text-emerald-300 hover:bg-emerald-500 hover:text-darkbg')}</div></div>`;
  } else {
    out += `<div class="space-y-2"><div class="text-xs font-black text-sky-300">💎 الألماس والمجوهرات (خياران معزولان)</div><div class="grid grid-cols-2 gap-2">
      ${pick('DIA', '💎 ألماس حر (DIA)', 'bg-darkbg border-sky-400/50 text-sky-300 hover:bg-sky-500 hover:text-white')}
      ${pick('JWL', '✨ مجوهرات فاخرة (JWL)', 'bg-darkbg border-gold/50 text-gold hover:bg-gold hover:text-darkbg')}
    </div></div>`;
  }
  body.innerHTML = out;
  modal.classList.remove('hidden');
}
window.openPosLuxuryPrefixModal = openPosLuxuryPrefixModal;

function syncPosBarcodePlanVisibility(overrideMode) {
  const _eff = overrideMode
    || (typeof getEffectivePlanMode === 'function' ? getEffectivePlanMode() : '')
    || document.getElementById('unified-plan-select')?.value
    || tenantDb?.meta?.activeMode
    || tenantDb?.active_plan
    || tenantDb?.meta?.plan
    || 'mark';
  const plan = String(_eff).trim().toLowerCase();
  const isGoldOnly = ['mark', 'trader'].includes(plan);
  const el = document.getElementById('pos-non-gold-quick-btns');
  if (el) el.classList.toggle('hidden', isGoldOnly);

  // Scrap plan isolation: hide non-gold scrap buttons on mark/trader (gold-only plans)
  ['btn-scrap-cat-jewelry', 'btn-scrap-cat-rosary', 'btn-scrap-cat-watch'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.classList.toggle('hidden', isGoldOnly);
  });
  if (isGoldOnly) {
    const sMode = document.getElementById('scrap-category-mode');
    if (sMode && sMode.value !== 'gold' && typeof setScrapCategoryMode === 'function') {
      setScrapCategoryMode('gold');
    }
  }
  const impBtn = document.getElementById('ptab-add-item');
  if (impBtn) impBtn.classList.toggle('hidden', plan === 'mark');

  // Inventory quick category isolation for gold-only plans (mark / trader)
  ['btn-inv-quick-gold-diamond', 'btn-inv-quick-jewelry', 'btn-inv-quick-silver', 'btn-inv-quick-rosary', 'btn-inv-quick-watch'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.classList.toggle('hidden', isGoldOnly);
  });
  const invPickBtn = document.getElementById('inv-category-picker-btn');
  if (invPickBtn && isGoldOnly) {
    invPickBtn.classList.add('hidden');
    if (typeof setInvQuickCategory === 'function' && window.__invQuickSpecialty && window.__invQuickSpecialty !== 'gold') {
      setInvQuickCategory('gold');
    }
  } else if (invPickBtn) {
    invPickBtn.classList.remove('hidden');
  }
}
window.syncPosBarcodePlanVisibility = syncPosBarcodePlanVisibility;



function fillSuggestedManualBarcode() {
  const inp = document.getElementById('inv-manual-barcode');
  const pfx = getKaratBarcodePrefix();
  const nextCode = typeof CORE.getNextSequentialBarcode === 'function'
    ? CORE.getNextSequentialBarcode(pfx, currentTenant)
    : getNextSequentialDocCode(pfx);
  if (inp) inp.value = nextCode;
}

function assignNextSequentialBarcode() {
  const inp = document.getElementById('studio-barcode-id');
  const _pfx = typeof getKaratBarcodePrefix === 'function' ? getKaratBarcodePrefix() : 'QRK';
  const nextCode = typeof CORE.getNextSequentialBarcode === 'function'
    ? CORE.getNextSequentialBarcode(_pfx, currentTenant)
    : getNextSequentialDocCode(_pfx);
  if (inp) inp.value = nextCode;
  if (typeof STUDIO.syncSharedValues === 'function') {
    STUDIO.syncSharedValues({ barcode: nextCode }, 'sequential_barcode');
  }
}

function connectStudioScaleSafe() {
  if (typeof STUDIO.connectElectronicScale === 'function') {
    STUDIO.connectElectronicScale();
  }
}

function setInventoryPriceMode(mode) {
  const m = mode === 'fixed' ? 'fixed' : 'variable';
  const inp = document.getElementById('inv-price-mode');
  const fixedBox = document.getElementById('inv-fixed-price');
  const bVar = document.getElementById('btn-inv-price-variable');
  const bFix = document.getElementById('btn-inv-price-fixed');
  if (inp) inp.value = m;
  if (fixedBox) fixedBox.classList.toggle('hidden', m !== 'fixed');
  if (bVar) bVar.className = m === 'variable' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-xs' : 'bg-cardbg text-gold border border-gold/40 font-bold px-3 py-1.5 rounded-xl text-xs';
  if (bFix) bFix.className = m === 'fixed' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-xs' : 'bg-cardbg text-gold border border-gold/40 font-bold px-3 py-1.5 rounded-xl text-xs';
}

function compressImageDataUrl(rawDataUrl, maxDim = 900, quality = 0.78) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.width || maxDim;
        let h = img.height || maxDim;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (_) {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function handleInventoryImagesSelect(fileList) {
  tempImages = [];
  const preview = document.getElementById('inv-images-preview');
  if (preview) preview.innerHTML = '';
  if (!fileList || !fileList.length) return;
  Array.from(fileList).slice(0, 6).forEach((file) => {
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const rawUrl = String(ev.target?.result || '');
      if (!rawUrl) return;
      const compressed = await compressImageDataUrl(rawUrl, 900, 0.78);
      tempImages.push(compressed);
      if (preview) {
        const img = document.createElement('img');
        img.src = compressed;
        img.className = 'w-16 h-16 rounded-xl object-cover border border-gold/40';
        preview.appendChild(img);
      }
    };
    reader.readAsDataURL(file);
  });
}


var currentStorefrontCategoryFilter = 'all';
function setStorefrontCategoryFilter(cat) {
  currentStorefrontCategoryFilter = cat || 'all';
  const isNonGoldSf = ['diamond', 'luxury_jewelry', 'rosary_gem', 'luxury_watch'].includes(currentStorefrontCategoryFilter);
  const sfKaratBar = document.getElementById('sf-karat-filter-bar');
  if (sfKaratBar) sfKaratBar.classList.toggle('hidden', isNonGoldSf);
  if (isNonGoldSf && currentStorefrontKaratFilter !== 'all') {
    currentStorefrontKaratFilter = 'all';
    ['all', '24', '22', '21', '18', '9'].forEach((k) => {
      const b = document.getElementById(`sf-karat-${k}`);
      if (b) b.className = k === 'all' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl shadow' : 'bg-darkbg text-gold border border-gold/40 font-bold px-3 py-1.5 rounded-xl';
    });
  }
  const map = {
    all: 'sf-cat-all',
    gold: 'sf-cat-gold',
    diamond: 'sf-cat-diamond',
    luxury_jewelry: 'sf-cat-luxury',
    rosary_gem: 'sf-cat-rosary',
    luxury_watch: 'sf-cat-watch'
  };
  Object.entries(map).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) {
      el.className = currentStorefrontCategoryFilter === k
        ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer shadow'
        : 'bg-darkbg text-slate-300 border border-slate-700 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
    }
  });
  renderStorefrontItems();
}
window.setStorefrontCategoryFilter = setStorefrontCategoryFilter;


function setInvSilverPurity(val) {
  const clean = String(val || '925 إيطالي');
  const inp = document.getElementById('inv-silver-purity');
  if (inp) inp.value = clean;
  document.querySelectorAll('[data-silver-purity]').forEach((btn) => {
    const active = btn.getAttribute('data-silver-purity') === clean;
    btn.className = active
      ? 'bg-slate-200 text-slate-950 font-black py-2 px-2 rounded-xl shadow cursor-pointer transition'
      : 'bg-cardbg text-slate-200 border border-slate-600 font-bold py-2 px-2 rounded-xl cursor-pointer transition';
  });
}
window.setInvSilverPurity = setInvSilverPurity;

function toggleInvDiamondFields() {
  const cat = document.getElementById('inv-category')?.value || 'gold';
  const isPureNonGold = ['diamond', 'luxury_jewelry', 'silver', 'rosary_gem', 'luxury_watch'].includes(cat);
  const dBox = document.getElementById('inv-diamond-fields');
  const sBox = document.getElementById('inv-silver-fields');
  const rBox = document.getElementById('inv-rosary-fields');
  const wBox = document.getElementById('inv-watch-fields');
  if (dBox) dBox.classList.toggle('hidden', !['gold_diamond', 'diamond', 'luxury_jewelry'].includes(cat));
  if (sBox) sBox.classList.toggle('hidden', cat !== 'silver');
  if (rBox) rBox.classList.toggle('hidden', cat !== 'rosary_gem');
  if (wBox) wBox.classList.toggle('hidden', cat !== 'luxury_watch');
  const diaValInp = document.getElementById('inv-diamond-value-iqd');
  if (diaValInp) diaValInp.classList.toggle('hidden', cat !== 'gold_diamond');
  const zirconInp = document.getElementById('inv-zircon-deduct');
  if (zirconInp) zirconInp.classList.toggle('hidden', cat !== 'gold_diamond');
  const catLblMap = {
    gold: '🥇 الذهب صافي',
    gold_diamond: '💎 الذهب والألماس',
    diamond: '💠 ألماس حر / سوليتير',
    luxury_jewelry: '✨ مجوهرات فاخرة',
    silver: '🥈 فضة 925',
    rosary_gem: '📿 سبح وأحجار كريمة',
    luxury_watch: '⌚ ساعات فاخرة'
  };
  const catLblEl = document.getElementById('inv-category-picker-label');
  if (catLblEl) catLblEl.textContent = catLblMap[cat] || '🥇 الذهب صافي';
  const jSubBar = document.getElementById('inv-jewelry-subtype-bar');
  if (jSubBar) {
    const showSub = cat === 'diamond' || cat === 'luxury_jewelry';
    jSubBar.classList.toggle('hidden', !showSub);
    const bDia = document.getElementById('btn-inv-sub-diamond');
    const bLux = document.getElementById('btn-inv-sub-luxury');
    if (bDia) bDia.className = cat === 'diamond'
      ? 'flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs font-black border-2 border-sky-400 bg-sky-500 text-white cursor-pointer shadow transition flex items-center justify-center gap-1.5'
      : 'flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs font-bold border border-sky-400/40 bg-darkbg text-sky-300 cursor-pointer transition flex items-center justify-center gap-1.5';
    if (bLux) bLux.className = cat === 'luxury_jewelry'
      ? 'flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs font-black border-2 border-gold bg-gold text-darkbg cursor-pointer shadow transition flex items-center justify-center gap-1.5'
      : 'flex-1 min-w-[130px] px-3 py-2 rounded-xl text-xs font-bold border border-gold/40 bg-darkbg text-gold cursor-pointer transition flex items-center justify-center gap-1.5';
  }

  if (cat === 'gold_diamond') {
    const _kEl = document.getElementById('inv-karat');
    const _curK = String((_kEl && _kEl.value) || '21').replace(/[^0-9]/g, '') || '21';
    if (_kEl && !_kEl.value) _kEl.value = _curK;
    if (document.getElementById('inv-karat-label')) document.getElementById('inv-karat-label').textContent = `عيار ${_curK}`;
  }
  const karatBtn = document.getElementById('inv-karat-btn');
  const weightInp = document.getElementById('inv-weight');
  const weightModeBox = document.getElementById('inv-weight-mode-box');
  const makingInp = document.getElementById('inv-making');
  const goldCondBox = document.getElementById('inv-gold-condition-box');
  const varPriceBtn = document.getElementById('btn-inv-price-variable');
  if (karatBtn) karatBtn.classList.toggle('hidden', isPureNonGold);
  const originBox = document.getElementById('inv-gold-origin-box');
  if (originBox) originBox.classList.toggle('hidden', isPureNonGold);
  if (weightInp) weightInp.classList.toggle('hidden', isPureNonGold);
  if (weightModeBox) weightModeBox.classList.toggle('hidden', isPureNonGold);
  if (makingInp) makingInp.classList.toggle('hidden', isPureNonGold);
  if (goldCondBox) goldCondBox.classList.toggle('hidden', isPureNonGold);
  if (varPriceBtn) varPriceBtn.classList.toggle('hidden', isPureNonGold);
  if (isPureNonGold && typeof setInventoryPriceMode === 'function') {
    setInventoryPriceMode('fixed');
  }
}
window.toggleInvDiamondFields = toggleInvDiamondFields;

async function addNewInventoryItem() {
  const name = String(document.getElementById('inv-name')?.value || '').trim();
  const karat = String(document.getElementById('inv-karat')?.value || '21');
  const condition = document.getElementById('inv-condition')?.value === 'used' ? 'used' : 'new';
  const goldOrigin = String(document.getElementById('inv-gold-origin')?.value || 'عراقي').trim();
  const weightMode = document.getElementById('inv-weight-mode')?.value === 'per_unit' ? 'per_unit' : 'uniform';
  let weight = Math.max(0, Number(document.getElementById('inv-weight')?.value) || 0);
  const qty = Math.max(1, Math.floor(Number(document.getElementById('inv-qty')?.value) || 1));
  const perUnitInputs = weightMode === 'per_unit'
    ? Array.from(document.querySelectorAll('.inv-unit-weight-input')).map((el) => Math.max(0, Number(el.value) || 0))
    : [];
  if (weightMode === 'per_unit' && perUnitInputs.length === qty) {
    if (perUnitInputs.some((w) => w <= 0)) {
      showToast('أدخل وزن كل قطعة على حدة بشكل صحيح', 'warning');
      return;
    }
    weight = perUnitInputs[0] || weight;
  }
  const making = Math.max(0, Number(document.getElementById('inv-making')?.value) || 0);
  const priceMode = document.getElementById('inv-price-mode')?.value === 'fixed' ? 'fixed' : 'variable';
  const fixedPriceIqd = Math.max(0, Number(document.getElementById('inv-fixed-price')?.value) || 0);
  const publish = Boolean(document.getElementById('inv-publish')?.checked);
  const notes = String(document.getElementById('inv-notes')?.value || '').trim();
  const category = String(document.getElementById('inv-category')?.value || 'gold');
  const diamondCarat = Math.max(0, Number(document.getElementById('inv-diamond-carat')?.value) || 0);
  const diamondClarity = String(document.getElementById('inv-diamond-clarity')?.value || '').trim();
  const diamondCert = String(document.getElementById('inv-diamond-cert')?.value || '').trim();
  const diamondValueIqd = category === 'gold_diamond' ? Math.max(0, Math.round(Number(document.getElementById('inv-diamond-value-iqd')?.value) || 0)) : 0;
  const zirconDeductGrams = category === 'gold_diamond' ? Math.max(0, Number(document.getElementById('inv-zircon-deduct')?.value) || 0) : 0;
  const origin = String(document.getElementById('inv-origin')?.value || '').trim();
  const rosaryStone = String(document.getElementById('inv-rosary-stone')?.value || '').trim();
  const rosaryBeads = String(document.getElementById('inv-rosary-beads')?.value || '').trim();
  const rosarySize = String(document.getElementById('inv-rosary-size')?.value || '').trim();
  const rosaryCap = String(document.getElementById('inv-rosary-cap')?.value || '').trim();
  const watchBrand = String(document.getElementById('inv-watch-brand')?.value || '').trim();
  const watchSerial = String(document.getElementById('inv-watch-serial')?.value || '').trim();
  const watchCondition = String(document.getElementById('inv-watch-condition')?.value || '').trim();
  const watchMovement = String(document.getElementById('inv-watch-movement')?.value || '').trim();
  let manualBarcode = String(document.getElementById('inv-manual-barcode')?.value || '').trim();

  const isPureNonGoldInv = ['diamond', 'luxury_jewelry', 'silver', 'rosary_gem', 'luxury_watch'].includes(category);
  const effectiveKarat = isPureNonGoldInv ? '--' : karat;
  if (!name || (!isPureNonGoldInv && priceMode !== 'fixed' && weight <= 0)) {
    showToast(isPureNonGoldInv ? 'أدخل اسم القطعة' : 'أدخل اسم القطعة ووزنها بالغرام', 'warning');
    return;
  }
  if (priceMode === 'fixed' && fixedPriceIqd <= 0) {
    showToast('أدخل السعر الثابت للقطعة بالدينار', 'warning');
    return;
  }

  let studioAssets = { barcode_id: '', doc_image_url: '', model_3d_url: '', video_url: '' };
  if (getEffectivePlanMode() === 'studio' && typeof STUDIO.captureOrUploadStudioAssets === 'function') {
    studioAssets = await STUDIO.captureOrUploadStudioAssets(currentTenant);
  }
  const docImgFile = document.getElementById('studio-doc-image')?.files?.[0];
  if (docImgFile && !studioAssets.doc_image_url) {
    try {
      if (typeof CORE.uploadAssetToStudioBucket === 'function' && CORE.isSupabaseReady && CORE.isSupabaseReady()) {
        const upDoc = await CORE.uploadAssetToStudioBucket(docImgFile, currentTenant, 'doc_image');
        if (upDoc && upDoc.url) studioAssets.doc_image_url = upDoc.url;
      }
      if (!studioAssets.doc_image_url) {
        studioAssets.doc_image_url = await compressImageFile(docImgFile);
      }
    } catch (_) {}
  }
  const vidFile = document.getElementById('studio-video-file')?.files?.[0];
  if (vidFile) {
    try {
      if (typeof CORE.uploadAssetToStudioBucket === 'function' && CORE.isSupabaseReady && CORE.isSupabaseReady()) {
        const up = await CORE.uploadAssetToStudioBucket(vidFile, currentTenant, 'video');
        if (up && up.url) studioAssets.video_url = up.url;
      } else if (vidFile.size <= 4 * 1024 * 1024) {
        studioAssets.video_url = await new Promise((res) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result || ''));
          r.onerror = () => res('');
          r.readAsDataURL(vidFile);
        });
      } else {
        showToast('حجم الفيديو كبير جداً بدون سحابة؛ يُفضل أقل من 4MB', 'warning');
      }
    } catch (_) {}
  }

  let unitBarcodes = [];
  const _pfx = getKaratBarcodePrefix();
  if (manualBarcode && qty > 1) {
    const _m = manualBarcode.match(/^(.*?)(\d+)$/);
    if (_m) {
      const _head = _m[1];
      const _start = parseInt(_m[2], 10);
      const _pad = Math.max(3, _m[2].length);
      for (let i = 0; i < qty; i++) unitBarcodes.push(`${_head}${String(_start + i).padStart(_pad, '0')}`);
    } else {
      for (let i = 0; i < qty; i++) unitBarcodes.push(`${manualBarcode}-${String(i + 1).padStart(2, '0')}`);
    }
  } else if (qty > 1) {
    if (typeof CORE.allocateSequentialBarcodes === 'function') {
      unitBarcodes = CORE.allocateSequentialBarcodes(qty, _pfx, currentTenant);
    } else {
      const _inv = Array.isArray(tenantDb?.inventory) ? tenantDb.inventory : [];
      const _rx = new RegExp(`^${_pfx}[-_]?(\\d+)`, 'i');
      let _maxN = 0;
      _inv.forEach((it) => {
        [it?.barcode_id, it?.code].forEach((c) => {
          const m = String(c || '').trim().match(_rx);
          if (m && parseInt(m[1], 10) > _maxN) _maxN = parseInt(m[1], 10);
        });
      });
      for (let i = 1; i <= qty; i++) unitBarcodes.push(`${_pfx}-${String(_maxN + i).padStart(3, '0')}`);
    }
  } else {
    const singleCode = manualBarcode || studioAssets.barcode_id || (typeof CORE.getNextSequentialBarcode === 'function' ? CORE.getNextSequentialBarcode(_pfx, currentTenant) : getNextSequentialDocCode(_pfx));
    unitBarcodes = [singleCode];
  }

  const units = unitBarcodes.map((code, uIdx) => ({
    barcode: code,
    weight: (weightMode === 'per_unit' && perUnitInputs[uIdx] > 0) ? perUnitInputs[uIdx] : weight,
    status: 'available'
  }));

  const itemObj = {
    id: getNextSequentialDocCode('ITM'),
    barcode_id: unitBarcodes[0],
    units,
    name,
    karat: effectiveKarat,
    condition,
    category,
    diamondCarat,
    diamondClarity,
    diamondCert,
    diamondValueIqd,
    zirconDeductGrams,
    origin,
    rosaryStone,
    rosaryBeads,
    rosarySize,
    rosaryCap,
    watchBrand,
    watchSerial,
    watchCondition,
    watchMovement,
    weight,
    qty,
    making,
    priceMode,
    fixedPriceIqd: priceMode === 'fixed' ? fixedPriceIqd : 0,
    initialPriceIqd: 0,
    publish,
    notes,
    images: tempImages.slice(),
    doc_image_url: studioAssets.doc_image_url || '',
    model_3d_url: studioAssets.model_3d_url || '',
    video_url: studioAssets.video_url || ''
  };

  itemObj.initialPriceIqd = computePiecePricing({ ...itemObj, qty: 1 }).totalIqd;
  tenantDb.inventory.unshift(itemObj);
  tenantDb.logs.unshift({
    id: itemObj.id,
    date: new Date().toISOString(),
    type: 'تعديل مخزن',
    details: isPureNonGoldInv
      ? `إضافة قطعة: ${name} (${getNonGoldItemMeta({ category }).badgeText} - عدد ${qty} - سعر ثابت)`
      : `إضافة قطعة: ${name} (${effectiveKarat}K - ${weight} غ - عدد ${qty} - ${priceMode === 'fixed' ? 'سعر ثابت' : 'سعر متغير'})`,
    totalIqd: computePiecePricing(itemObj).totalIqd
  });

  if (document.getElementById('inv-name')) document.getElementById('inv-name').value = '';
  if (document.getElementById('inv-weight')) document.getElementById('inv-weight').value = '';
  setInventoryWeightMode('uniform');
  if (document.getElementById('inv-qty')) document.getElementById('inv-qty').value = '';
  if (document.getElementById('inv-making')) document.getElementById('inv-making').value = '';
  if (document.getElementById('inv-fixed-price')) document.getElementById('inv-fixed-price').value = '';
  if (document.getElementById('inv-diamond-value-iqd')) document.getElementById('inv-diamond-value-iqd').value = '';
  if (document.getElementById('inv-zircon-deduct')) document.getElementById('inv-zircon-deduct').value = '';
  if (document.getElementById('inv-origin')) document.getElementById('inv-origin').value = '';
  setInventoryPriceMode(isPureNonGoldInv ? 'fixed' : 'variable');
  if (document.getElementById('inv-manual-barcode')) document.getElementById('inv-manual-barcode').value = '';
  if (document.getElementById('inv-notes')) document.getElementById('inv-notes').value = '';
  if (document.getElementById('studio-video-file')) document.getElementById('studio-video-file').value = '';
  if (document.getElementById('inv-images')) document.getElementById('inv-images').value = '';
  if (document.getElementById('inv-images-preview')) document.getElementById('inv-images-preview').innerHTML = '';
  if (typeof syncInventoryHeroPreview === 'function') syncInventoryHeroPreview([]);
  const _heroImg = document.getElementById('inv-hero-preview-img');
  const _heroPh = document.getElementById('inv-hero-preview-placeholder');
  if (_heroImg) { _heroImg.removeAttribute('src'); _heroImg.style.display = 'none'; }
  if (_heroPh) { _heroPh.style.display = 'flex'; }
  tempImages = [];
  if (typeof STUDIO.clearStudioFormInputs === 'function') STUDIO.clearStudioFormInputs();

  saveTenantDb(true);
  renderAll();
  showToast(`تمت إضافة ${qty} قطعة بباركودات متسلسلة للمخزن`, 'success');
}

function setInventoryConditionFilter(cond) {
  currentInventoryConditionFilter = cond;
  ['all', 'new', 'used'].forEach((k) => {
    const b = document.getElementById(`inv-cond-filter-${k}`);
    if (b) b.className = cond === k ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl border border-gold shadow' : 'bg-cardbg text-gold border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl';
  });
  renderInventoryTable();
}

function setInventoryKaratFilter(karat) {
  currentInventoryKaratFilter = karat;
  ['all', '24', '22', '21', '18', '9'].forEach((k) => {
    const b = document.getElementById(`inv-karat-filter-${k}`);
    if (b) b.className = karat === k ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl border border-gold shadow' : 'bg-cardbg text-gold border border-gold/40 font-bold px-3 py-1.5 rounded-xl';
  });
  renderInventoryTable();
}

function deleteInventoryItem(index) {
  const item = tenantDb.inventory[index];
  if (!item) return;
  tenantDb.inventory.splice(index, 1);
  tenantDb.logs.unshift({
    id: getNextSequentialDocCode('DEL'),
    date: new Date().toISOString(),
    type: 'حذف مخزن',
    details: `حذف قطعة: ${item.name} (${item.karat}K - ${item.weight} غ)`,
    totalIqd: 0
  });
  saveTenantDb(true);
  renderAll();
  showToast('تم حذف القطعة من المخزن', 'info');
}

function renderInventoryTable() {
  const grid = document.getElementById('inventory-cards-grid');
  const countBadge = document.getElementById('inv-filtered-count');
  const q = String(document.getElementById('inv-search-input')?.value || '').trim().toLowerCase();

  const invSpec = window.__invQuickSpecialty || 'all';
  const list = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).filter(({ item }) => {
    const cat = item.category || 'gold';
    if (invSpec === 'gold' && cat !== 'gold') return false;
    if (invSpec === 'jewelry' && !['gold_diamond', 'diamond', 'luxury_jewelry'].includes(cat)) return false;
    if (invSpec === 'rosary_gem' && cat !== 'rosary_gem') return false;
    if (invSpec === 'luxury_watch' && cat !== 'luxury_watch') return false;
    if (currentInventoryConditionFilter !== 'all' && (item.condition || 'new') !== currentInventoryConditionFilter) return false;
    if (currentInventoryKaratFilter !== 'all' && String(item.karat || '21') !== currentInventoryKaratFilter) return false;
    if (!q) return true;
    return (
      String(item.name || '').toLowerCase().includes(q) ||
      String(item.karat || '').toLowerCase().includes(q) ||
      String(item.barcode_id || '').toLowerCase().includes(q)
    );
  });

  if (countBadge) countBadge.textContent = `${list.length} قطعة`;
  if (!grid) return;

  if (!list.length) {
    grid.innerHTML = '<div class="col-span-full text-center text-slate-500 text-xs p-6">لا توجد قطع مطابقة.</div>';
    return;
  }

  grid.innerHTML = list.map(({ item, idx }) => {
    const p = computePiecePricing({ ...item, qty: 1 });
    const thumb = normalizeAramkyImgSrc((Array.isArray(item.images) && item.images[0]) || item.doc_image_url || '/icon.png');
    const unitsCount = Array.isArray(item.units) && item.units.length ? item.units.length : Number(item.qty || 1);
    const barcodeLabel = Array.isArray(item.units) && item.units.length > 1
      ? `${item.units[0].barcode} .. ${item.units[item.units.length - 1].barcode}`
      : (item.barcode_id || item.id || '');
    const priceBadge = item.priceMode === 'fixed'
      ? '<span class="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">ثابت</span>'
      : '<span class="text-[10px] bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded-full font-bold">متغير</span>';
    const glbBtn = (item.model_3d_url || (getEffectivePlanMode() === 'studio' && (item.images?.length || item.doc_image_url)))
      ? `<button type="button" onclick="openItem3dShowcase(${idx})" class="bg-blue-600/20 border border-blue-400/50 text-blue-200 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer"><i class="fa-solid fa-cube"></i> 3D</button>`
      : '';
    return `
      <div class="bg-darkbg/95 border border-gold/30 rounded-2xl p-4 space-y-3 shadow-lg flex flex-col justify-between min-w-0">
        <div class="flex items-start gap-3">
          <img src="${escapeHtml(thumb)}" onerror="handleBrandImageError(this)" loading="lazy" decoding="async" class="w-16 h-16 rounded-xl object-cover border border-gold/40 bg-cardbg shrink-0">
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-gold text-sm truncate">${escapeHtml(item.name)}</strong>
              <div class="flex items-center gap-1 shrink-0">
                ${priceBadge}
                ${(() => {
                  const m = getNonGoldItemMeta(item);
                  return m.isNonGoldRow
                    ? `<span class="text-[10px] ${m.badgeClass} px-2 py-0.5 rounded-full font-bold">${escapeHtml(m.badgeText)}</span>`
                    : `<span class="text-[10px] bg-gold/15 text-gold px-2 py-0.5 rounded-full font-bold">${escapeHtml(item.karat || '21')}K</span>`;
                })()}
              </div>
            </div>
            ${(() => {
              const m = getNonGoldItemMeta(item);
              if (m.isNonGoldRow) {
                return `<p class="text-[11px] text-slate-400 mt-0.5">${m.specsText ? `<span class="text-sky-300 font-bold">${escapeHtml(m.specsText)}</span> • ` : ''}المتبقي: <strong class="text-emerald-300">${item.qty}</strong> / ${unitsCount}</p>`;
              }
              return `<p class="text-[11px] text-slate-400 mt-0.5">الوزن: <strong class="text-white">${item.weight} غ</strong> • المتبقي: <strong class="text-emerald-300">${item.qty}</strong> / ${unitsCount}</p>`;
            })()}
            <p class="text-[10px] font-mono text-amber-200/80 mt-0.5 truncate">${escapeHtml(barcodeLabel)}</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-xs">
          <span class="font-black text-gold">${formatIQD(p.totalIqd)}</span>
          <div class="flex flex-wrap items-center gap-1.5">
            ${glbBtn}
            <button type="button" onclick="openEditInventoryItemModal(${idx})" class="bg-sky-500/20 border border-sky-400/50 text-sky-200 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer" title="تعديل السعر والتفاصيل"><i class="fa-solid fa-pen"></i> تعديل السعر</button>
            <button type="button" onclick="openItemLabelModal(${idx})" class="bg-slate-800 border border-gold/40 text-gold px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer" title="تعديل الأوزان وطباعة ليبل 13×100mm"><i class="fa-solid fa-barcode"></i> ليبل</button>
            <button type="button" onclick="addToCart(${idx})" class="gold-gradient text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer">للسلة</button>
            <button type="button" onclick="deleteInventoryItem(${idx})" class="bg-rose-600/20 text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer">حذف</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

var activeLabelModalInvIndex = -1;

var CODE39_MAP = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw',
  '5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
  'A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn',
  'F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
  'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn',
  'P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
  'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn',
  'Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn'
};

function renderCode39Svg(rawText) {
  const clean = String(rawText || 'QRK-000001').toUpperCase().replace(/[^A-Z0-9\-\. ]/g, '');
  const full = `*${clean}*`;
  let x = 0;
  const rects = [];
  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]] || CODE39_MAP['-'];
    for (let j = 0; j < 9; j++) {
      const w = pattern[j] === 'w' ? 3 : 1;
      if (j % 2 === 0) {
        rects.push(`<rect x="${x}" y="0" width="${w}" height="24" fill="#000"/>`);
      }
      x += w;
    }
    x += 1;
  }
  return `<svg viewBox="0 0 ${x} 24" preserveAspectRatio="none" style="width:100%;height:7mm;display:block;">${rects.join('')}</svg>`;
}

var currentLabelSizeKey = '13x100';
var LABEL_SIZE_DIMS = {
  '13x100': { w: 100, h: 13, bcW: 40, infoW: 52, font: '7.5pt' },
  '13x75':  { w: 75,  h: 13, bcW: 32, infoW: 38, font: '7pt' },
  '13x70':  { w: 70,  h: 13, bcW: 30, infoW: 35, font: '6.8pt' },
  '12x55':  { w: 55,  h: 12, bcW: 24, infoW: 27, font: '6pt' }
};

function changeLabelPrintSize(sz) {
  currentLabelSizeKey = LABEL_SIZE_DIMS[sz] ? sz : '13x100';
  const item = tenantDb.inventory[activeLabelModalInvIndex];
  const printArea = document.getElementById('label-print-area');
  if (item && Array.isArray(item.units) && printArea) {
    printArea.innerHTML = item.units.map((u) => build13x100TagHtml(item, u)).join('');
  }
}

function build13x100TagHtml(item, unitObj) {
  const dim = LABEL_SIZE_DIMS[currentLabelSizeKey] || LABEL_SIZE_DIMS['13x100'];
  const storeName = tenantDb.storeSettings.name || 'ENKIMOR';
  const weightVal = Number(unitObj.weight || item.weight || 0).toFixed(2);
  const code = String(unitObj.barcode || item.barcode_id || item.id || '');
  return `
    <div class="aramky-gold-tag-13x100" style="width:${dim.w}mm;height:${dim.h}mm;display:flex;align-items:center;justify-content:space-between;padding:0.6mm 1.5mm;background:#fff;color:#000;border:1px dashed #cbd5e1;box-sizing:border-box;font-family:'Cairo',sans-serif;direction:rtl;">
      <div style="width:${dim.bcW}mm;display:flex;flex-direction:column;justify-content:center;align-items:center;overflow:hidden;">
        ${renderCode39Svg(code)}
        <div style="font-family:monospace;font-size:6.5pt;font-weight:900;line-height:1;margin-top:0.3mm;letter-spacing:0.3px;">${escapeHtml(code)}</div>
      </div>
      <div style="width:${dim.infoW}mm;display:flex;flex-direction:column;justify-content:center;padding-right:1.5mm;border-right:1px solid #94a3b8;line-height:1.15;overflow:hidden;">
        <div style="font-size:${dim.font};font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(storeName)} • ${escapeHtml(item.name)}</div>
        <div style="font-size:${dim.font};font-weight:900;display:flex;justify-content:space-between;margin-top:0.4mm;">
          <span>عيار ${escapeHtml(item.karat || '21')}</span>
          <span>${weightVal} غ</span>
        </div>
      </div>
    </div>
  `;
}

function openItemLabelModal(idx) {
  const item = tenantDb.inventory[idx];
  if (!item) return;
  activeLabelModalInvIndex = idx;
  if (!Array.isArray(item.units) || !item.units.length) {
    const qty = Math.max(1, Number(item.qty) || 1);
    item.units = [];
    for (let i = 0; i < qty; i++) {
      item.units.push({
        barcode: i === 0 ? (item.barcode_id || getNextSequentialDocCode('QRK')) : `${item.barcode_id || 'QRK'}-${i + 1}`,
        weight: Number(item.weight) || 0,
        status: 'available'
      });
    }
  }
  const editor = document.getElementById('label-units-editor');
  const printArea = document.getElementById('label-print-area');
  if (editor) {
    editor.innerHTML = item.units.map((u, uIdx) => `
      <div class="flex flex-wrap items-center justify-between gap-2 bg-darkbg p-2.5 rounded-xl border border-slate-800 text-xs">
        <span class="font-mono text-gold font-bold">${escapeHtml(u.barcode)}</span>
        <div class="flex items-center gap-2">
          <label class="text-slate-400 text-[11px]">الوزن (غ):</label>
          <input type="number" step="0.001" data-unit-idx="${uIdx}" value="${Number(u.weight || item.weight || 0)}" class="label-unit-weight-input w-24 bg-cardbg border border-gold/40 rounded-lg px-2 py-1 text-white font-bold outline-none">
          <button type="button" onclick="printSingleLabel(${uIdx})" class="bg-gold/20 border border-gold/50 text-gold px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer">طباعة 1</button>
        </div>
      </div>
    `).join('');
  }
  if (printArea) {
    printArea.innerHTML = item.units.map((u) => build13x100TagHtml(item, u)).join('');
  }
  document.getElementById('label-print-modal')?.classList.remove('hidden');
}

function closeLabelPrintModal() {
  document.body.removeAttribute('data-print-mode');
  document.getElementById('label-print-modal')?.classList.add('hidden');
}

function saveLabelUnitsWeights() {
  const item = tenantDb.inventory[activeLabelModalInvIndex];
  if (!item || !Array.isArray(item.units)) return;
  const inputs = document.querySelectorAll('.label-unit-weight-input');
  inputs.forEach((inp) => {
    const uIdx = Number(inp.getAttribute('data-unit-idx'));
    const w = Math.max(0, Number(inp.value) || 0);
    if (item.units[uIdx] && w > 0) item.units[uIdx].weight = w;
  });
  const printArea = document.getElementById('label-print-area');
  if (printArea) {
    printArea.innerHTML = item.units.map((u) => build13x100TagHtml(item, u)).join('');
  }
  saveTenantDb(true);
  renderAll();
  showToast('تم حفظ أوزان الباركودات بنجاح', 'success');
}

function printSingleLabel(uIdx) {
  const item = tenantDb.inventory[activeLabelModalInvIndex];
  if (!item || !Array.isArray(item.units) || !item.units[uIdx]) return;
  saveLabelUnitsWeights();
  const printArea = document.getElementById('label-print-area');
  if (printArea) printArea.innerHTML = build13x100TagHtml(item, item.units[uIdx]);
  document.body.setAttribute('data-print-mode', 'label');
  const pageStyle = document.getElementById('aramky-dynamic-page-style');
  if (pageStyle) pageStyle.textContent = '@page { size: 100mm 13mm; margin: 0; }';
  window.print();
  setTimeout(() => document.body.removeAttribute('data-print-mode'), 500);
}

function printAllItemLabels() {
  const item = tenantDb.inventory[activeLabelModalInvIndex];
  if (!item || !Array.isArray(item.units)) return;
  saveLabelUnitsWeights();
  document.body.setAttribute('data-print-mode', 'label');
  const pageStyle = document.getElementById('aramky-dynamic-page-style');
  if (pageStyle) pageStyle.textContent = '@page { size: 100mm 13mm; margin: 0; }';
  window.print();
  setTimeout(() => document.body.removeAttribute('data-print-mode'), 500);
}

function buildCustomerStorefrontDisplayRef(overrideCode) {
  const variant = getEffectivePlanMode() === 'studio' ? '3d' : 'mark';
  const code = String(overrideCode || window.__activePublicStoreCode || currentTenant || '').trim().toUpperCase();
  const enc = typeof CORE.encodeCatalogRef === 'function' ? CORE.encodeCatalogRef(code) : code;
  return `ENKIMOR/${variant}/${enc}`;
}

function buildCustomerStorefrontUrl(overrideCode) {
  const variant = getEffectivePlanMode() === 'studio' ? '3d' : 'mark';
  const code = String(overrideCode || window.__activePublicStoreCode || currentTenant || '').trim().toUpperCase();
  const enc = typeof CORE.encodeCatalogRef === 'function' ? CORE.encodeCatalogRef(code) : code;
  const baseOrigin = /^https?:/.test(window.location.protocol) ? window.location.origin : '';
  return `${baseOrigin}/ENKIMOR/${variant}/${encodeURIComponent(enc)}`;
}

function populateStoreSettingsForm() {
  const s = tenantDb.storeSettings || DEFAULT_STORE_SETTINGS;
  if (document.getElementById('store-name')) document.getElementById('store-name').value = s.name || tenantDb.meta.name || 'ENKIMOR';
  if (document.getElementById('store-phone')) document.getElementById('store-phone').value = s.phone || tenantDb.meta.phone || '';
  if (document.getElementById('store-address')) document.getElementById('store-address').value = s.address || '';
  if (document.getElementById('store-open-time')) document.getElementById('store-open-time').value = s.openTime || '09:00';
  if (document.getElementById('store-close-time')) document.getElementById('store-close-time').value = s.closeTime || '22:00';
  if (document.getElementById('store-bio')) document.getElementById('store-bio').value = s.bio || '';
  if (document.getElementById('store-diamond-policy')) document.getElementById('store-diamond-policy').value = s.diamondPolicy || '';

  const logoPrev = document.getElementById('settings-logo-preview');
  const coverPrev = document.getElementById('settings-cover-preview');
  if (logoPrev) logoPrev.src = s.logo || '/icon.png';
  if (coverPrev) coverPrev.src = s.cover || '/icon.png';

  const linkInput = document.getElementById('store-share-link');
  if (linkInput) linkInput.value = buildCustomerStorefrontDisplayRef();
  if (document.getElementById('active-staff-name')) document.getElementById('active-staff-name').value = tenantDb.security?.staffName || 'الإدارة';
  if (document.getElementById('backup-tg-token')) document.getElementById('backup-tg-token').value = tenantDb.security?.tgToken || '';
  if (document.getElementById('backup-tg-chat')) document.getElementById('backup-tg-chat').value = tenantDb.security?.tgChatId || '';
  const chkMk = document.getElementById('store-show-making-details');
  if (chkMk) chkMk.checked = Boolean(s.showMakingDetails);
  if (typeof selectStoreInvoiceModeCard === 'function') {
    selectStoreInvoiceModeCard(s.invoiceMode || 'print', true);
  }
}

function selectStoreInvoiceModeCard(mode, silent) {
  const clean = ['print', 'manual', 'whatsapp'].includes(mode) ? mode : 'print';
  const hid = document.getElementById('store-invoice-mode');
  if (hid) hid.value = clean;
  const cards = {
    print: ['btn-store-inv-print', 'bg-gradient-to-b from-amber-500/25 to-darkbg border-2 border-gold rounded-2xl p-3 text-right space-y-1 cursor-pointer shadow-lg transition', 'bg-darkbg border border-slate-700 hover:border-gold/60 rounded-2xl p-3 text-right space-y-1 cursor-pointer transition'],
    manual: ['btn-store-inv-manual', 'bg-gradient-to-b from-amber-500/25 to-darkbg border-2 border-gold rounded-2xl p-3 text-right space-y-1 cursor-pointer shadow-lg transition', 'bg-darkbg border border-slate-700 hover:border-gold/60 rounded-2xl p-3 text-right space-y-1 cursor-pointer transition'],
    whatsapp: ['btn-store-inv-whatsapp', 'bg-gradient-to-b from-emerald-500/25 to-darkbg border-2 border-emerald-400 rounded-2xl p-3 text-right space-y-1 cursor-pointer shadow-lg transition', 'bg-darkbg border border-slate-700 hover:border-emerald-400/60 rounded-2xl p-3 text-right space-y-1 cursor-pointer transition']
  };
  Object.entries(cards).forEach(([k, [id, act, inact]]) => {
    const el = document.getElementById(id);
    if (el) el.className = k === clean ? act : inact;
  });
  const s = tenantDb?.storeSettings || {};
  const logoEl = document.getElementById('ss-inv-prev-logo');
  const nameEl = document.getElementById('ss-inv-prev-name');
  const metaEl = document.getElementById('ss-inv-prev-meta');
  const badgeEl = document.getElementById('ss-inv-prev-badge');
  const polEl = document.getElementById('ss-inv-prev-policy');
  if (logoEl) logoEl.src = s.logo || '/icon.png';
  if (nameEl) nameEl.textContent = document.getElementById('store-name')?.value || s.name || 'ENKIMOR';
  if (metaEl) metaEl.textContent = `${document.getElementById('store-address')?.value || s.address || 'بغداد'} • ${document.getElementById('store-phone')?.value || s.phone || '--'}`;
  if (badgeEl) {
    badgeEl.textContent = clean === 'whatsapp' ? '💬 فاتورة واتساب معتمدة' : (clean === 'manual' ? '✍️ فاتورة رقمية محفوظة' : '🖨️ فاتورة معتمدة (A5 / 80mm)');
  }
  if (polEl) {
    const polText = document.getElementById('store-diamond-policy')?.value || s.diamondPolicy || 'شروط الضمان والأصالة المعتمدة للمحل تظهر أسفل كل فاتورة';
    polEl.textContent = polText;
  }
  if (!silent && typeof setPosInvoiceOutputMode === 'function') {
    setPosInvoiceOutputMode(clean);
  }
}
window.selectStoreInvoiceModeCard = selectStoreInvoiceModeCard;

function handleStoreLogoUpload(ev) {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = async (e) => {
    const raw = String(e.target?.result || '');
    if (!raw) return;
    const url = await compressImageDataUrl(raw, 420, 0.8);
    tenantDb.storeSettings.logo = url;
    const prev = document.getElementById('settings-logo-preview');
    if (prev) prev.src = url;
  };
  r.readAsDataURL(file);
}

function handleStoreCoverUpload(ev) {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = async (e) => {
    const raw = String(e.target?.result || '');
    if (!raw) return;
    const url = await compressImageDataUrl(raw, 1000, 0.78);
    tenantDb.storeSettings.cover = url;
    const prev = document.getElementById('settings-cover-preview');
    if (prev) prev.src = url;
  };
  r.readAsDataURL(file);
}

function saveStoreSettings() {
  tenantDb.storeSettings.name = String(document.getElementById('store-name')?.value || '').trim() || 'ENKIMOR';
  tenantDb.storeSettings.phone = String(document.getElementById('store-phone')?.value || '').trim();
  tenantDb.storeSettings.address = String(document.getElementById('store-address')?.value || '').trim();
  tenantDb.storeSettings.openTime = String(document.getElementById('store-open-time')?.value || '09:00').trim();
  tenantDb.storeSettings.closeTime = String(document.getElementById('store-close-time')?.value || '22:00').trim();
  tenantDb.storeSettings.bio = String(document.getElementById('store-bio')?.value || '').trim();
  tenantDb.storeSettings.diamondPolicy = String(document.getElementById('store-diamond-policy')?.value || '').trim();
  const renderUrl = String(document.getElementById('store-render-url')?.value || '').trim();
  tenantDb.storeSettings.renderUrl = renderUrl;

  if (renderUrl) {
    try { localStorage.setItem(KEEP_ALIVE_STORAGE_KEY, renderUrl); } catch (_) {}
  } else {
    try { localStorage.removeItem(KEEP_ALIVE_STORAGE_KEY); } catch (_) {}
  }

  tenantDb.meta.name = tenantDb.storeSettings.name;
  tenantDb.storeSettings.showMakingDetails = Boolean(document.getElementById('store-show-making-details')?.checked);
  const savedInvMode = document.getElementById('store-invoice-mode')?.value || 'print';
  tenantDb.storeSettings.invoiceMode = savedInvMode;
  if (typeof setPosInvoiceOutputMode === 'function') setPosInvoiceOutputMode(savedInvMode);
  saveTenantDb(true);
  renderAll();
  startRenderKeepAlive();
  showToast('تم حفظ إعدادات المعرض', 'success');
}

function copyStoreLink() {
  const inp = document.getElementById('store-share-link');
  const displayRef = typeof buildCustomerStorefrontDisplayRef === 'function' ? buildCustomerStorefrontDisplayRef() : buildCustomerStorefrontUrl();
  const val = buildCustomerStorefrontUrl();
  if (inp) inp.value = displayRef;
  navigator.clipboard?.writeText(val).catch(() => {});
  showToast('تم نسخ رابط المعرض المشفر', 'success');
}

function openStorefrontView() {
  const modal = document.getElementById('storefront-modal');
  if (!modal) return;
  const s = tenantDb.storeSettings || DEFAULT_STORE_SETTINGS;
  const variant = publicStorefrontMode ? publicStorefrontView : (getEffectivePlanMode() === 'studio' ? '3d' : 'mark');

  if (document.getElementById('sf-cover-img')) document.getElementById('sf-cover-img').src = normalizeAramkyImgSrc(s.cover);
  if (document.getElementById('sf-logo-img')) document.getElementById('sf-logo-img').src = normalizeAramkyImgSrc(s.logo);
  if (document.getElementById('sf-store-name')) document.getElementById('sf-store-name').textContent = s.name || 'ENKIMOR';
  if (document.getElementById('sf-store-bio')) document.getElementById('sf-store-bio').textContent = s.bio || '';
  if (document.getElementById('sf-store-address')) document.getElementById('sf-store-address').textContent = s.address || '--';
  if (document.getElementById('sf-store-phone')) document.getElementById('sf-store-phone').textContent = s.phone || '--';
  if (document.getElementById('sf-store-hours')) document.getElementById('sf-store-hours').textContent = `${s.openTime || '09:00'} - ${s.closeTime || '22:00'}`;
  const sfUsdEl = document.getElementById('sf-store-usd-rate'); if (sfUsdEl) sfUsdEl.textContent = `${Number((__activePublicStorePrices?.usd || tenantDb?.prices?.usd || DEFAULT_PRICES.usd || 150000)).toLocaleString()} د.ع / 100$`;

  const badge = document.getElementById('sf-view-mode-badge');
  if (badge && typeof classifyStoreSpecialtyType === 'function') {
    const stInfo = classifyStoreSpecialtyType(tenantDb?.inventory || [], tenantDb?.meta?.activeMode || tenantDb?.meta?.plan);
    badge.textContent = variant === '3d' ? `${stInfo.label} • 3D` : stInfo.label;
    badge.className = stInfo.badgeClass;
  }

  const closeBtn = document.getElementById('sf-close-btn');
  const shareBox = document.getElementById('sf-share-box');
  if (closeBtn) {
    closeBtn.classList.toggle('hidden', false);
    closeBtn.innerHTML = (__openedFromPublicMarketplace || publicStorefrontMode)
      ? '<i class="fa-solid fa-store"></i> المعارض'
      : '<i class="fa-solid fa-xmark"></i> إغلاق المعرض';
  }
  if (shareBox) shareBox.classList.remove('hidden');

  const sfMode = String(tenantDb?.meta?.activeMode || tenantDb?.meta?.plan || 'mark');
  const isJewStorefront = sfMode === 'jewelry' || sfMode === 'quality';
  const isGoldOnlyStorefront = ['mark', 'aidel', 'pro'].includes(sfMode);
  const hasGoldDiamondInSf = (tenantDb?.inventory || []).some((it) => it && it.category === 'gold_diamond' && it.publish !== false && (Number(it.qty) || 0) > 0);
  if (typeof renderDynamicKaratFilterBars === 'function') renderDynamicKaratFilterBars();
  const sfKaratBar = document.getElementById('sf-karat-filter-bar');
  if (sfKaratBar) sfKaratBar.classList.toggle('hidden', isJewStorefront && !hasGoldDiamondInSf);
  const sfCatGold = document.getElementById('sf-cat-gold');
  if (sfCatGold) sfCatGold.classList.toggle('hidden', isJewStorefront);
  ['sf-cat-diamond', 'sf-cat-luxury', 'sf-cat-rosary', 'sf-cat-watch'].forEach((cid) => {
    const cel = document.getElementById(cid);
    if (cel) cel.classList.toggle('hidden', isGoldOnlyStorefront);
  });
  if (isGoldOnlyStorefront) {
    currentStorefrontCategoryFilter = 'all';
  }
  const sfGoldNote = document.getElementById('sf-gold-fx-note');
  if (sfGoldNote) sfGoldNote.classList.toggle('hidden', isJewStorefront);
  const sfTrustBtn = document.getElementById('sf-trust-calc-btn');
  if (sfTrustBtn) sfTrustBtn.classList.toggle('hidden', isJewStorefront);
  const sfBrowseAllBtn = document.getElementById('sf-browse-all-btn');
  if (sfBrowseAllBtn) {
    sfBrowseAllBtn.innerHTML = isJewStorefront
      ? '<i class="fa-solid fa-gem"></i> تصفح جميع معارض المجوهرات والصاغة'
      : '<i class="fa-solid fa-store"></i> تصفح جميع معارض الصاغة';
  }
  if (isJewStorefront) {
    currentStorefrontKaratFilter = 'all';
    if (currentStorefrontCategoryFilter === 'gold') currentStorefrontCategoryFilter = 'all';
  }

  const shareDisplayRef = typeof buildCustomerStorefrontDisplayRef === 'function' ? buildCustomerStorefrontDisplayRef() : buildCustomerStorefrontUrl();
  if (document.getElementById('sf-share-url-input')) document.getElementById('sf-share-url-input').value = shareDisplayRef;
  renderStorefrontItems();
  modal.style.zIndex = '305';
  modal.classList.remove('hidden');
}

function browseAllStoresFromStorefront() {
  __openedFromPublicMarketplace = false;
  publicStorefrontMode = false;
  __activePublicStorePrices = null;
  window.__activePublicStoreCode = '';
  if (__savedAuthTenantDbBackup) {
    try { tenantDb = JSON.parse(__savedAuthTenantDbBackup); } catch (_) {}
    __savedAuthTenantDbBackup = null;
  }
  const sfModal = document.getElementById('storefront-modal');
  if (sfModal) sfModal.classList.add('hidden');
  const pmModal = document.getElementById('public-marketplace-modal');
  if (pmModal) {
    pmModal.style.zIndex = '310';
    pmModal.classList.remove('hidden');
  }
  if (typeof openPublicMarketplace === 'function') {
    openPublicMarketplace();
  }
}
window.browseAllStoresFromStorefront = browseAllStoresFromStorefront;

function closeStorefrontView(forceToMarketplace) {
  if (publicStorefrontMode && !__openedFromPublicMarketplace) {
    if (forceToMarketplace !== false) {
      browseAllStoresFromStorefront();
    }
    return;
  }
  if (__openedFromPublicMarketplace) {
    __openedFromPublicMarketplace = false;
    publicStorefrontMode = false;
    __activePublicStorePrices = null;
    window.__activePublicStoreCode = '';
    if (__savedAuthTenantDbBackup) {
      try { tenantDb = JSON.parse(__savedAuthTenantDbBackup); } catch (_) {}
      __savedAuthTenantDbBackup = null;
    }
  }
  document.getElementById('storefront-modal')?.classList.add('hidden');
}

function copyStorefrontShareUrl() {
  const inp = document.getElementById('sf-share-url-input');
  const val = buildCustomerStorefrontUrl();
  const displayRef = typeof buildCustomerStorefrontDisplayRef === 'function' ? buildCustomerStorefrontDisplayRef() : val;
  if (inp) {
    inp.value = displayRef;
    inp.select();
    try { inp.setSelectionRange(0, val.length); } catch (_) {}
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).catch(() => { try { document.execCommand('copy'); } catch (_) {} });
  } else {
    try { document.execCommand('copy'); } catch (_) {}
  }
  showToast('تم نسخ رابط المعرض', 'success');
}

function setStorefrontConditionFilter(cond) {
  currentStorefrontConditionFilter = cond;
  ['all', 'new', 'used'].forEach((k) => {
    const b = document.getElementById(`sf-cond-${k}`);
    if (b) b.className = cond === k ? 'bg-gold text-darkbg font-black px-3.5 py-1.5 rounded-xl shadow' : 'bg-darkbg text-gold border border-gold/40 font-bold px-3.5 py-1.5 rounded-xl';
  });
  renderStorefrontItems();
}

function setStorefrontKaratFilter(karat) {
  currentStorefrontKaratFilter = karat;
  ['all', '24', '22', '21', '18', '9'].forEach((k) => {
    const b = document.getElementById(`sf-karat-${k}`);
    if (b) b.className = karat === k ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl shadow' : 'bg-darkbg text-gold border border-gold/40 font-bold px-3 py-1.5 rounded-xl';
  });
  renderStorefrontItems();
}

function renderStorefrontItems() {
  const grid = document.getElementById('sf-items-grid');
  if (!grid) return;
  const q = String(document.getElementById('sf-search-input')?.value || '').trim().toLowerCase();
  const allPublished = (tenantDb.inventory || []).filter((it) => it && it.publish !== false && (Number(it.qty) || 0) > 0);
  const totalPiecesRem = allPublished.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  const remBadge = document.getElementById('sf-total-remaining-badge');
  if (remBadge) remBadge.textContent = `المتوفر بالمعرض: ${totalPiecesRem} قطعة (${allPublished.length} موديل)`;

  const items = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).sort((a, b) => (new Date(b.item?.createdAt || 0).getTime() - new Date(a.item?.createdAt || 0).getTime()) || (b.idx - a.idx)).filter(({ item }) => {
    const qtyNum = Number(item.qty) || 0;
    if (item.publish === false && !(qtyNum <= 0 && item.keepInStorefrontWhenSold)) return false;
    if (qtyNum <= 0 && !item.keepInStorefrontWhenSold) return false;
    if (currentStorefrontConditionFilter !== 'all' && (item.condition || 'new') !== currentStorefrontConditionFilter) return false;
    if (currentStorefrontKaratFilter !== 'all' && String(item.karat || '21') !== currentStorefrontKaratFilter) return false;
    const cat = item.category || 'gold';
    const sfModeNow = String(tenantDb?.meta?.activeMode || tenantDb?.meta?.plan || 'mark');
    if (['mark', 'aidel', 'pro'].includes(sfModeNow) && cat !== 'gold') return false;
    if ((sfModeNow === 'jewelry' || sfModeNow === 'quality') && cat === 'gold') return false;
    if (currentStorefrontCategoryFilter === 'gold' && cat !== 'gold') return false;
    if (currentStorefrontCategoryFilter === 'diamond' && cat !== 'diamond' && cat !== 'gold_diamond') return false;
    if (currentStorefrontCategoryFilter === 'luxury_jewelry' && cat !== 'luxury_jewelry') return false;
    if (currentStorefrontCategoryFilter === 'rosary_gem' && cat !== 'rosary_gem') return false;
    if (currentStorefrontCategoryFilter === 'luxury_watch' && cat !== 'luxury_watch') return false;
    if (!q) return true;
    return String(item.name || '').toLowerCase().includes(q) || String(item.karat || '').toLowerCase().includes(q);
  });

  if (!items.length) {
    grid.innerHTML = '<div class="col-span-full text-center text-slate-400 text-xs p-8">لا توجد قطع معروضة حالياً.</div>';
    return;
  }

  grid.innerHTML = items.map(({ item, idx }) => {
    const units = getAvailableItemUnits(item);
    const weightGroupsMap = new Map();
    units.forEach((u) => {
      const wKey = Number(u.weight || item.weight || 0).toFixed(2);
      weightGroupsMap.set(wKey, (weightGroupsMap.get(wKey) || 0) + 1);
    });
    const weightGroups = Array.from(weightGroupsMap.entries())
      .map(([wStr, cnt]) => ({ w: Number(wStr), cnt }))
      .sort((a, b) => a.w - b.w);
    const baseWeight = weightGroups.length ? weightGroups[0].w : (Number(item.weight) || 0);
    const p = computePiecePricing({ ...item, weight: baseWeight, qty: 1 });
    const m = computeItemUsdAndDelta(item, p);
    const thumb = normalizeAramkyImgSrc((Array.isArray(item.images) && item.images[0]) || item.doc_image_url || '/icon.png');
    const qtyRem = units.length || Number(item.qty) || 0;
    const stockPill = qtyRem > 0
      ? `<span class="bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-black px-2.5 py-0.5 rounded-full">المتوفر: ${qtyRem} قطعة</span>`
      : `<span class="bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-black px-2.5 py-0.5 rounded-full">نفذت الكمية</span>`;
    const badge3d = (item.model_3d_url || getEffectivePlanMode() === 'studio')
      ? '<span class="absolute top-2 left-2 bg-blue-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow">3D</span>'
      : '';
    const itemMeta = getNonGoldItemMeta(item);
    const isNonGoldSfItem = itemMeta.isNonGoldRow;
    const smartWeightsBtn = (!isNonGoldSfItem && (weightGroups.length > 1 || qtyRem > 1))
      ? `<button type="button" onclick="event.stopPropagation(); toggleStorefrontCardWeights(${idx})" class="w-full bg-amber-500/10 hover:bg-amber-500/20 border border-gold/40 text-amber-200 text-[11px] font-black py-1.5 px-2.5 rounded-xl flex items-center justify-between cursor-pointer transition">
          <span><i class="fa-solid fa-scale-balanced text-gold"></i> الأوزان المتوفرة (${weightGroups.length}) وأسعارها</span>
          <i id="sf-card-weights-icon-${idx}" class="fa-solid fa-chevron-down text-[10px]"></i>
        </button>
        <div id="sf-card-weights-${idx}" onclick="event.stopPropagation()" class="hidden bg-[#060912] border border-gold/30 rounded-xl p-2 space-y-1 text-[10px]">
          ${weightGroups.map((g) => {
            const gp = computePiecePricing({ ...item, weight: g.w, qty: 1 });
            const gm = computeItemUsdAndDelta(item, gp);
            return `<div class="flex items-center justify-between gap-1.5 bg-cardbg/80 px-2 py-1 rounded-lg border border-slate-800">
              <span class="text-gold font-black">${g.w.toFixed(2)} غ <small class="text-emerald-300 font-bold">(متوفر ${g.cnt})</small></span>
              <span class="text-slate-100 font-mono font-bold">${formatIQD(gm.totalIqd)} • $${gm.totalUsd}</span>
            </div>`;
          }).join('')}
        </div>`
      : '';
    const sfTopBadge = isNonGoldSfItem
      ? `<span class="text-[10px] ${itemMeta.badgeClass} px-2 py-0.5 rounded-full font-bold shrink-0">${escapeHtml(itemMeta.badgeText)}</span>`
      : `<span class="text-[10px] bg-gold/15 text-gold px-2 py-0.5 rounded-full font-bold shrink-0">${escapeHtml(item.karat || '21')}K</span>`;
    const originTag = item.origin ? ` • <span class="text-amber-300 font-bold">${escapeHtml(item.origin)}</span>` : '';
    const sfSubInfo = isNonGoldSfItem
      ? `<span class="text-sky-200 font-bold truncate">${escapeHtml(itemMeta.specsText || 'قطعة فاخرة بسعر ثابت')}${originTag}</span>`
      : `<span class="text-slate-200 font-bold">${weightGroups.length > 1 ? `من ${weightGroups[0].w.toFixed(2)} إلى ${weightGroups[weightGroups.length - 1].w.toFixed(2)} غ` : `${baseWeight.toFixed(2)} غرام`}${originTag}</span>`;
    const cornerLabel = isNonGoldSfItem ? escapeHtml(itemMeta.badgeText) : `${escapeHtml(item.karat || '21')}K`;
    const weightLine = isNonGoldSfItem
      ? escapeHtml(itemMeta.specsText || 'سعر ثابت')
      : `${baseWeight.toFixed(2)} غ`;
    return `
      <div onclick="openStorefrontItemDetails(${idx})" class="aramky-lux-card">
        <div class="aramky-lux-card-media">
          <img src="${escapeHtml(thumb)}" onerror="handleBrandImageError(this)" loading="lazy" decoding="async" alt="${escapeHtml(item.name || 'قطعة')}">
          <span class="aramky-lux-karat-pill num-ltr">${cornerLabel}</span>
        </div>
        <div class="aramky-lux-card-body">
          <div class="mkt-price-first num-ltr">${formatIQD(m.totalIqd)}</div>
          <div class="mkt-title-line">${escapeHtml(item.name || 'قطعة فاخرة')}</div>
          <div class="mkt-store-line">
            <span class="num-ltr">${weightLine}</span>
            <span><i class="fa-solid fa-circle-check"></i> موثّق</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}


function selectStorefrontItemWeight(idx, weightVal, baseW) {
  const item = tenantDb.inventory[idx];
  if (!item) return;
  const p = computePiecePricing({ ...item, weight: weightVal, qty: 1 });
  const m = computeItemUsdAndDelta(item, p);
  const baseP = computePiecePricing({ ...item, weight: baseW, qty: 1 });
  const diffIqd = Math.round(p.totalIqd - baseP.totalIqd);
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const diffUsd = ((diffIqd / usdRate) * 100).toFixed(2);
  if (document.getElementById('sf-spec-weight')) document.getElementById('sf-spec-weight').textContent = `${(p.effectiveGoldWeight ?? Number(weightVal)).toFixed(2)} غ`;
  if (document.getElementById('sf-spec-iqd')) document.getElementById('sf-spec-iqd').textContent = formatIQD(m.totalIqd);
  if (document.getElementById('sf-spec-usd')) document.getElementById('sf-spec-usd').textContent = `≈ $${m.totalUsd.toLocaleString('en-US')}`;
  const _units = typeof getAvailableItemUnits === 'function' ? getAvailableItemUnits(item) : [];
  const _matchUnit = _units.find((u) => Math.abs(Number(u.weight || 0) - Number(weightVal || 0)) < 0.015);
  const _bcEl = document.getElementById('sf-spec-barcode');
  if (_bcEl) _bcEl.textContent = (_matchUnit && _matchUnit.barcode) ? _matchUnit.barcode : (item.barcode_id || item.code || item.id || '--');
  const _gwEl = document.getElementById('sf-spec-gross-weight');
  if (_gwEl) _gwEl.textContent = `${Number(weightVal).toFixed(2)} غ`;
  document.querySelectorAll('#sf-modal-specs button[data-sf-w]').forEach((b) => {
    const _isAct = Math.abs(Number(b.getAttribute('data-sf-w') || 0) - Number(weightVal || 0)) < 0.015;
    b.style.borderColor = _isAct ? '#D4AF37' : 'rgba(201,168,76,0.24)';
    b.style.backgroundColor = _isAct ? '#1C180E' : '#0B0B0D';
  });
  const diffEl = document.getElementById('sf-spec-diff');
  if (diffEl) {
    diffEl.textContent = diffIqd > 0
      ? `فرق السعر عن أقل وزن: +${diffIqd.toLocaleString()} د.ع (+$${diffUsd})`
      : 'أقل وزن متوفر لهذه القطعة';
  }
}
window.selectStorefrontItemWeight = selectStorefrontItemWeight;

function toggleStorefrontFavorite(itemId) {
  try {
    const key = 'aramky_fav_items_v1';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const id = String(itemId || '');
    const idx = list.indexOf(id);
    let added = false;
    if (idx >= 0) list.splice(idx, 1);
    else { list.push(id); added = true; }
    localStorage.setItem(key, JSON.stringify(list));
    const btn = document.getElementById('sf-fav-icon');
    if (btn) btn.className = added ? 'fa-solid fa-heart text-[#D4AF37]' : 'fa-regular fa-heart text-[#F5F3EE]';
    if (typeof showToast === 'function') showToast(added ? 'تمت إضافة القطعة للمفضلة' : 'تمت إزالة القطعة من المفضلة', 'info');
  } catch (_) {}
}
window.toggleStorefrontFavorite = toggleStorefrontFavorite;

function shareStorefrontItem(title, url) {
  try {
    if (navigator.share) {
      navigator.share({ title: title || 'ENKIMOR', url: url || window.location.href }).catch(() => {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url || window.location.href).then(() => {
        if (typeof showToast === 'function') showToast('تم نسخ رابط القطعة للمشاركة', 'success');
      });
    }
  } catch (_) {}
}
window.shareStorefrontItem = shareStorefrontItem;

function openStorefrontItemDetails(idx) {
  const item = tenantDb.inventory[idx];
  if (!item) return;
  const modal = document.getElementById('storefront-item-modal');
  if (!modal) return;
  const storeName = tenantDb?.storeSettings?.name || tenantDb?.meta?.name || 'ENKIMOR';
  const storeLogo = typeof normalizeAramkyImgSrc === 'function' ? normalizeAramkyImgSrc(tenantDb?.storeSettings?.logo) : (tenantDb?.storeSettings?.logo || '/icon.png');
  const storeAddr = tenantDb?.storeSettings?.address || '';
  const storeHours = `${tenantDb?.storeSettings?.openTime || '09:00'} - ${tenantDb?.storeSettings?.closeTime || '22:00'}`;
  const shareUrl = typeof buildCustomerStorefrontUrl === 'function' ? buildCustomerStorefrontUrl() : window.location.href;
  const favKey = String(item.barcode_id || item.id || idx);
  let isFav = false;
  try { isFav = JSON.parse(localStorage.getItem('aramky_fav_items_v1') || '[]').includes(favKey); } catch (_) {}

  if (document.getElementById('sf-modal-title')) document.getElementById('sf-modal-title').textContent = item.name || '--';

  // Full-width Hero Gallery with translucent top buttons + 360 video option
  const gallery = document.getElementById('sf-modal-gallery');
  if (gallery) {
    window.__sfActiveItemIdx = idx;
    const rawImgs = Array.isArray(item.images) && item.images.length ? item.images : (item.doc_image_url ? [item.doc_image_url] : ['/icon.png']);
    const imgs = rawImgs.map((s) => (typeof normalizeAramkyImgSrc === 'function' ? normalizeAramkyImgSrc(s) : (s || '/icon.png')));
    window.__sfActiveGalleryImgs = imgs;
    window.__sfActiveGalleryPos = 0;
    const mainSrc = imgs[0];
    const hasVideo = Boolean(item.video_url);
    const has3d = Boolean(item.model_3d_url) || getEffectivePlanMode() === 'studio';
    const thumbsHtml = imgs.length > 1
      ? `<div class="flex items-center gap-2 overflow-x-auto px-3 py-2 bg-[#0B0B0D]">${imgs.map((src, i) => `<button type="button" onclick="setStorefrontMainImg('${escapeHtml(src)}')" class="w-12 h-12 rounded-xl overflow-hidden border ${i === 0 ? 'border-[#D4AF37]' : 'border-[rgba(201,168,76,0.2)]'} bg-[#050507] shrink-0 cursor-pointer"><img src="${escapeHtml(src)}" onerror="handleBrandImageError(this)" class="w-full h-full object-cover"></button>`).join('')}</div>`
      : '';
    gallery.innerHTML = `
      <div class="relative w-full bg-[#050507] overflow-hidden" style="aspect-ratio:4/4.2;max-height:54vh;">
        <img id="sf-modal-main-img" src="${escapeHtml(mainSrc)}" onclick="openFullImageZoom(this.src)" onerror="handleBrandImageError(this)" class="w-full h-full object-cover cursor-zoom-in">
        <div class="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/65 to-transparent pointer-events-none"></div>
        <div class="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
          <button type="button" onclick="closeStorefrontItemModal()" aria-label="إغلاق والرجوع للمعرض" title="إغلاق والرجوع للمعرض" style="width:42px;height:42px;border-radius:50%;background:rgba(10,10,12,0.82);border:1.5px solid rgba(201,168,76,0.58);color:#F5F3EE;display:flex;align-items:center;justify-content:center;font-size:18px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.55);backdrop-filter:blur(8px);">
            <i class="fa-solid fa-xmark"></i>
          </button>
          <div class="flex items-center gap-2">
            <button type="button" onclick="toggleStorefrontFavorite('${escapeHtml(favKey)}')" class="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md border border-[rgba(245,243,238,0.22)] flex items-center justify-center cursor-pointer shadow">
              <i id="sf-fav-icon" class="${isFav ? 'fa-solid fa-heart text-[#D4AF37]' : 'fa-regular fa-heart text-[#F5F3EE]'}"></i>
            </button>
            <button type="button" onclick="shareStorefrontItem('${escapeHtml(item.name || 'ENKIMOR')}', '${escapeHtml(shareUrl)}')" class="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md border border-[rgba(245,243,238,0.22)] text-[#F5F3EE] flex items-center justify-center cursor-pointer shadow">
              <i class="fa-solid fa-share-nodes"></i>
            </button>
          </div>
        </div>
        <div class="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
          <button type="button" onclick="openFullImageZoom(typeof normalizeAramkyImgSrc==='function'?normalizeAramkyImgSrc(document.getElementById('sf-modal-main-img')?.src):document.getElementById('sf-modal-main-img')?.src)" class="bg-black/55 backdrop-blur-md border border-[rgba(201,168,76,0.35)] text-[#F5F3EE] text-[11px] font-semibold px-3 py-1.5 rounded-full cursor-pointer">
            <i class="fa-solid fa-expand text-[#C9A84C]"></i> تكبير
          </button>
          ${(hasVideo || has3d) ? `<button type="button" onclick="${has3d ? `openItem3dShowcase(${idx})` : `document.getElementById('sf-modal-3d-slot')?.scrollIntoView({behavior:'smooth'})`}" class="bg-black/60 backdrop-blur-md border border-[rgba(201,168,76,0.5)] text-[#D4AF37] text-[11px] font-bold px-3 py-1.5 rounded-full cursor-pointer flex items-center gap-1.5"><i class="fa-solid fa-play"></i> فيديو 360</button>` : `<span class="bg-black/55 backdrop-blur-md border border-[rgba(201,168,76,0.28)] text-[#9E9B93] text-[10px] font-semibold px-2.5 py-1 rounded-full"><i class="fa-solid fa-rotate text-[#C9A84C]"></i> فيديو 360</span>`}
        </div>
      </div>
      ${thumbsHtml}
    `;
  }

  const slot3d = document.getElementById('sf-modal-3d-slot');
  if (slot3d) {
    slot3d.innerHTML = item.video_url
      ? `<video src="${escapeHtml(item.video_url)}" controls playsinline class="w-full max-h-[40vh] rounded-2xl border border-[rgba(201,168,76,0.28)] bg-black"></video>`
      : '';
  }

  // Compute pricing using existing untouched functions
  const units = getAvailableItemUnits(item);
  const weightsList = [...new Set(units.map((u) => Number(u.weight)))].sort((a, b) => a - b);
  const activeW = weightsList.length ? weightsList[0] : (Number(item.weight) || 0);
  const basePricing = computePiecePricing({ ...item, weight: activeW, qty: 1 });
  const m = computeItemUsdAndDelta(item, basePricing);
  const itemMetaModal = getNonGoldItemMeta(item);
  const isNonGoldModal = itemMetaModal.isNonGoldRow;
  const qtyRem = units.length || Number(item.qty) || 0;

  // Top Badges (Karat + Availability with muted gold dot, NO green!)
  const topBadgesEl = document.getElementById('sf-modal-top-badges');
  if (topBadgesEl) {
    const kBadgeText = isNonGoldModal ? itemMetaModal.badgeText : `${escapeHtml(item.karat || '21')}K`;
    topBadgesEl.innerHTML = `
      <span class="num-ltr bg-[rgba(201,168,76,0.14)] border border-[rgba(201,168,76,0.35)] text-[#D4AF37] px-2.5 py-0.5 rounded-full font-bold">${kBadgeText}</span>
      <span class="inline-flex items-center gap-1.5 bg-[#141418] border border-[rgba(201,168,76,0.2)] text-[#F5F3EE] px-2.5 py-0.5 rounded-full font-semibold">
        <span style="width:7px;height:7px;border-radius:999px;background:${qtyRem > 0 ? '#C9A84C' : '#9E9B93'};display:inline-block;"></span>
        ${qtyRem > 0 ? `متوفر (${qtyRem})` : 'نفذت الكمية'}
      </span>
    `;
  }

  // Verified Jeweler Row
  const storeRowEl = document.getElementById('sf-modal-store-row');
  if (storeRowEl) {
    storeRowEl.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <img src="${escapeHtml(storeLogo)}" onerror="handleBrandImageError(this)" style="width:44px;height:44px;min-width:44px;max-width:44px;max-height:44px;border-radius:50%;object-fit:cover;flex-shrink:0;border:1px solid #C9A84C;background:#0B0B0D;">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <strong class="text-[#F5F3EE] text-xs font-bold truncate">${escapeHtml(storeName)}</strong>
            <i class="fa-solid fa-circle-check text-[#D4AF37] text-[11px] shrink-0" title="صايغ موثّق"></i>
          </div>
          <span class="text-[10px] text-[#9E9B93] block truncate">${escapeHtml(storeAddr || 'معرض موثّق لدى ENKIMOR')}</span>
        </div>
      </div>
      <button type="button" onclick="visitCurrentItemStore()" class="shrink-0 bg-[#0B0B0D] hover:border-[#D4AF37] border border-[rgba(201,168,76,0.3)] text-[#C9A84C] text-[11px] font-bold px-3 py-1.5 rounded-xl cursor-pointer">زيارة المعرض</button>
    `;
  }

  // Transparent Pricing Card (respects showMakingPublic toggle)
  const specs = document.getElementById('sf-modal-specs');
  if (specs) {
    const showMaking = tenantDb?.storeSettings?.showMakingPublic !== false;
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const weightPillsHtml = (weightsList.length >= 1 && (!isNonGoldModal || item.category === 'gold_diamond' || item.category === 'silver'))
      ? `<div class="pt-2 border-t border-[rgba(201,168,76,0.14)] space-y-1.5">
          <span class="text-[11px] text-[#D4AF37] font-bold block">الأوزان المتوفرة (${weightsList.length} وزن • ${qtyRem} قطعة):</span>
          <div class="flex flex-wrap gap-1.5">
            ${weightsList.map((wVal) => {
              const wp = computePiecePricing({ ...item, weight: wVal, qty: 1 });
              const wm = computeItemUsdAndDelta(item, wp);
              const availCnt = (typeof getAvailableItemUnits === 'function'
                ? getAvailableItemUnits(item).filter((u) => Math.abs(Number(u.weight || item.weight || 0) - wVal) < 0.015).length
                : (Number(item.qty) || 0));
              const soldOut = availCnt <= 0;
              return `<button type="button" ${soldOut ? 'disabled' : `data-sf-w="${wVal}" onclick="selectStorefrontItemWeight(${idx}, ${wVal}, ${activeW})"`} class="bg-[#0B0B0D] border ${soldOut ? 'opacity-45 line-through border-slate-700 text-[#9E9B93] cursor-not-allowed' : (wVal === activeW ? 'border-[#D4AF37] bg-[#1C180E] text-[#D4AF37] cursor-pointer' : 'border-[rgba(201,168,76,0.24)] text-[#F5F3EE] cursor-pointer')} px-3 py-2 rounded-xl text-[11px] font-bold num-ltr flex flex-col items-start gap-0.5 text-right"><span>${wVal.toFixed(2)} غ <small style="opacity:0.82;">${soldOut ? '(نفذت)' : `• متوفر ${availCnt}`}</small></span><span style="color:${soldOut ? '#9E9B93' : '#C9A84C'};font-size:10px;">${wm.totalIqd.toLocaleString('en-US')} IQD • $${wm.totalUsd}</span></button>`;
            }).join('')}
          </div>
        </div>`
      : '';
    specs.innerHTML = `
      <div class="flex items-center justify-between border-b border-[rgba(201,168,76,0.14)] pb-2">
        <span class="text-[#D4AF37] font-bold text-xs flex items-center gap-1.5"><i class="fa-solid fa-scale-balanced"></i> تفاصيل التسعير بشفافية</span>
        <span class="px-2 py-0.5 rounded-full border border-[rgba(201,168,76,0.25)] text-[10px] text-[#9E9B93] font-semibold">${m.statusText}</span>
      </div>
      <div class="space-y-1.5 text-[11px]">
        ${!isNonGoldModal ? `
          <div class="flex items-center justify-between"><span class="text-[#9E9B93]">الوزن الصافي</span><strong id="sf-spec-weight" class="text-[#F5F3EE] num-ltr">${(basePricing.effectiveGoldWeight ?? activeW).toFixed(2)} غ</strong></div>
          <div class="flex items-center justify-between"><span class="text-[#9E9B93]">سعر الغرام</span><strong class="text-[#F5F3EE] num-ltr">${Math.round(basePricing.gramPrice || 0).toLocaleString('en-US')} IQD</strong></div>
          <div class="flex items-center justify-between"><span class="text-[#9E9B93]">أجور الصياغة</span><strong class="text-[#C9A84C] num-ltr">${showMaking ? `${Math.round(basePricing.makingTotalIqd || 0).toLocaleString('en-US')} IQD` : 'شامل أجور الصياغة'}</strong></div>
        ` : `
          <div class="flex items-center justify-between"><span class="text-[#9E9B93]">نظام التسعير</span><strong id="sf-spec-weight" class="text-[#F5F3EE]">سعر ثابت للقطعة</strong></div>
        `}
        <div class="flex items-center justify-between pt-2 border-t border-[rgba(201,168,76,0.18)]">
          <span class="text-[#F5F3EE] font-bold">السعر النهائي</span>
          <div class="text-end">
            <strong id="sf-spec-iqd" class="block text-[#D4AF37] text-base font-bold num-ltr">${m.totalIqd.toLocaleString('en-US')} IQD</strong>
            <span id="sf-spec-usd" class="text-[10px] text-[#9E9B93] num-ltr">≈ $${m.totalUsd.toLocaleString('en-US')}</span>
          </div>
        </div>
        <div id="sf-spec-diff" class="text-[10px] text-[#C9A84C] font-semibold"></div>
      </div>
      ${weightPillsHtml}
      <div class="pt-2 border-t border-[rgba(201,168,76,0.12)] text-[10px] text-[#9E9B93] text-center num-ltr">
        محدّث اليوم الساعة ${nowTime} • يُثبّت السعر عند تأكيد الفاتورة<br><span style='color:#C9A84C;display:inline-block;margin-top:4px;font-weight:600;'>الحجز يثبت توافر القطعة فقط (خلال المدة المحددة)، والسعر النهائي يُحسب حسب سعر الذهب لحظة الدفع داخل المحل — أما القطع ذات السعر الثابت فيبقى سعرها ثابتاً.</span>
      </div>
    `;
  }

  // Force both spec/delivery accordions OPEN so details are immediately visible
  document.querySelectorAll('#storefront-item-modal details').forEach((d) => { d.open = true; });

  // Accordion 1: Specs & Warranty (auto-hide any empty field!)
  const accSpecs = document.getElementById('sf-modal-acc-specs');
  if (accSpecs) {
    const activeUnitObj = units.find((u) => Math.abs(Number(u.weight || 0) - Number(activeW || 0)) < 0.015) || units[0] || null;
    const shownBarcode = (activeUnitObj && activeUnitObj.barcode) ? activeUnitObj.barcode : (item.barcode_id || item.code || item.id || '');
    const catLabel = item.category === 'gold_diamond' ? '💎 الذهب + الألماس' : (isNonGoldModal ? itemMetaModal.badgeText : '🥇 الذهب صافي');
    const rows = [
      ['الباركود', shownBarcode],
      ['نوع القطعة', catLabel],
      ['العيار والختم', item.silverPurity ? `فضة ${item.silverPurity}` : ((item.karat && item.karat !== '--') ? `${item.karat}K` : itemMetaModal.badgeText)],
      ['الكمية المتوفرة', qtyRem > 0 ? `${qtyRem} قطعة` : 'نفذت الكمية'],
      ['الوزن الكلي', Number(activeW || item.weight) > 0 ? `${Number(activeW || item.weight).toFixed(2)} غ` : ''],
      ['ترك زاركون', Number(item.zirconDeductGrams || item.zirconGrams || 0) > 0 ? `${Number(item.zirconDeductGrams || item.zirconGrams).toFixed(2)} غ` : ''],
      ['الوزن الصافي (بعد الطرح)', (!isNonGoldModal && Number(item.zirconDeductGrams || 0) > 0 && activeW > 0) ? `${(basePricing.effectiveGoldWeight ?? activeW).toFixed(2)} غ` : ''],
      ['القيراط (ألماس)', (item.diamondCarat || item.carat) ? `${item.diamondCarat || item.carat} ct` : ''],
      ['النقاوة (Clarity)', item.diamondClarity || item.clarity || ''],
      ['قيمة الألماس', Number(item.diamondValueIqd || 0) > 0 ? `${Math.round(Number(item.diamondValueIqd)).toLocaleString('en-US')} IQD` : ''],
      ['اللون (Color)', item.diamondColor || item.colorGrade || ''],
      ['القطع (Cut)', item.diamondCut || item.cut || ''],
      ['الشهادة', item.diamondCert || item.certificate || item.certNumber || item.certType || ''],
      ['الماركة', item.watchBrand || item.brand || ''],
      ['الموديل', item.watchModel || item.model || ''],
      ['الرقم التسلسلي', item.watchSerial || ''],
      ['الحركة', item.watchMovement || item.movement || ''],
      ['حالة الساعة', item.watchCondition || ''],
      ['نوع الحجر / الخامة', item.rosaryStone || item.stoneType || item.rosaryMaterial || item.gemType || ''],
      ['عدد الخرز', item.rosaryBeads || item.beadCount || item.rosaryCount || ''],
      ['الكركوشة / الطربوش', item.rosaryCap || ''],
      ['المقاس / الحجم', item.rosarySize || item.watchSize || item.size || ''],
      ['المنشأ / الدمغة', item.origin || item.silverOrigin || ''],
      ['الحالة', item.condition === 'used' ? 'مستخدم (مفحوص)' : 'جديد'],
      ['الضمان والفاتورة', tenantDb?.storeSettings?.warrantyTerms || 'فاتورة رقمية رسمية وضمان أصالة ENKIMOR'],
      ['الاستبدال', tenantDb?.storeSettings?.exchangePolicy || 'متاح حسب شروط المعرض والفاتورة']
    ].filter(([, v]) => String(v || '').trim() !== '');
    accSpecs.innerHTML = rows.map(([k, v]) => `
      <div class="flex items-start justify-between gap-3 py-1 border-b border-[rgba(201,168,76,0.08)] last:border-b-0">
        <span class="text-[#9E9B93] shrink-0">${escapeHtml(k)}</span>
        <strong ${k === 'الباركود' ? 'id="sf-spec-barcode"' : (k === 'الوزن الكلي' ? 'id="sf-spec-gross-weight"' : '')} class="text-[#F5F3EE] text-end num-ltr">${escapeHtml(v)}</strong>
      </div>
    `).join('');
  }

  // Accordion 2: Pickup & Delivery
  const accDel = document.getElementById('sf-modal-acc-delivery');
  if (accDel) {
    const mapsUrl = tenantDb?.storeSettings?.mapsUrl || '';
    accDel.innerHTML = `
      <div class="flex items-start justify-between gap-3 py-1"><span class="text-[#9E9B93]">الفرع</span><strong class="text-[#F5F3EE] text-end">${escapeHtml(storeAddr || 'راجع المعرض للعنوان التفصيلي')}</strong></div>
      <div class="flex items-start justify-between gap-3 py-1"><span class="text-[#9E9B93]">أوقات الدوام</span><strong class="text-[#F5F3EE] num-ltr">${escapeHtml(storeHours)}</strong></div>
      ${mapsUrl ? `<div class="py-1"><a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="text-[#D4AF37] underline font-semibold"><i class="fa-solid fa-location-dot"></i> فتح الموقع على الخريطة</a></div>` : ''}
      <div class="flex items-start justify-between gap-3 py-1"><span class="text-[#9E9B93]">التوصيل والدفع</span><strong class="text-[#F5F3EE] text-end">استلام مباشر أو توصيل مؤمّن • كاش / دولار / إلكتروني</strong></div>
    `;
  }

  // Notes
  const notesEl = document.getElementById('sf-modal-notes');
  if (notesEl) {
    var _rawNotes = String(item.notes || '').split('\n')
      .filter(function(ln){ return ln.trim() && !/استيراد|الكلفة الواصلة|الأساس:|سعر الكلفة|صافي الربح|landed|cost/i.test(ln); })
      .join('\n').trim();
    if (_rawNotes) {
      notesEl.textContent = _rawNotes;
      notesEl.classList.remove('hidden');
    } else {
      notesEl.textContent = '';
      notesEl.classList.add('hidden');
    }
  }

  // Similar Pieces Horizontal Strip
  const simWrap = document.getElementById('sf-modal-similar-wrap');
  const simStrip = document.getElementById('sf-modal-similar-strip');
  if (simWrap && simStrip) {
    let similar = (tenantDb.inventory || []).map((it, i) => ({ it, i, isLocal: true }))
      .filter(({ it, i }) => i !== idx && it && it.publish !== false && (Number(it.qty) || 0) > 0 && ((it.category || 'gold') === (item.category || 'gold') || String(it.karat) === String(item.karat)))
      .slice(0, 6);
    if (similar.length < 3) {
      const moreLocal = (tenantDb.inventory || []).map((it, i) => ({ it, i, isLocal: true }))
        .filter(({ it, i }) => i !== idx && it && it.publish !== false && (Number(it.qty) || 0) > 0 && !similar.some((x) => x.i === i))
        .slice(0, 6 - similar.length);
      similar = similar.concat(moreLocal);
    }
    if (!similar.length && Array.isArray(window.__pubMarketCache || (typeof __pubMarketCache !== 'undefined' ? __pubMarketCache : null))) {
      const cacheRef = (typeof __pubMarketCache !== 'undefined' && Array.isArray(__pubMarketCache)) ? __pubMarketCache : [];
      cacheRef.forEach((s) => {
        if (similar.length >= 6 || !Array.isArray(s.items)) return;
        s.items.forEach((it, pi) => {
          if (similar.length >= 6) return;
          if (it && it.name && it.name !== item.name) {
            similar.push({ it, i: pi, isLocal: false, storeCode: s.code, prices: s.prices });
          }
        });
      });
    }
    if (similar.length) {
      simWrap.classList.remove('hidden');
      simStrip.innerHTML = similar.map(({ it, i, isLocal, storeCode }) => {
        const sThumb = (Array.isArray(it.images) && it.images[0]) || it.doc_image_url || '/icon.png';
        const sp = isLocal ? computePiecePricing({ ...it, qty: 1 }) : { totalIqd: Number(it.fixedPriceIqd || it.fixedPrice || 0) };
        const clickHandler = isLocal ? `openStorefrontItemDetails(${i})` : `openPublicMarketplaceItemDetails('${escapeHtml(storeCode || '')}', ${i})`;
        return `
          <button type="button" onclick="${clickHandler}" class="snap-start shrink-0 w-28 bg-[#141418] border border-[rgba(201,168,76,0.18)] hover:border-[#D4AF37] rounded-xl overflow-hidden text-start cursor-pointer">
            <img src="${escapeHtml(sThumb)}" onerror="handleBrandImageError(this)" class="w-full h-24 object-cover bg-[#050507]">
            <div class="p-1.5 space-y-0.5">
              <strong class="block text-[#F5F3EE] text-[10px] font-bold truncate">${escapeHtml(it.name || 'قطعة')}</strong>
              <span class="block text-[#D4AF37] text-[10px] font-bold num-ltr">${Math.round(sp.totalIqd).toLocaleString('en-US')} IQD</span>
            </div>
          </button>
        `;
      }).join('');
    } else {
      simWrap.classList.add('hidden');
    }
  }

  // WhatsApp Booking CTA with full auto-generated message
  const waLinkEl = document.getElementById('sf-modal-whatsapp');
  if (waLinkEl) {
    const explicitStoreNumber = String(
      tenantDb.meta.whatsapp_number ||
      tenantDb.storeSettings.phone ||
      tenantDb.meta.phone ||
      ''
    ).trim();
    const digitsOnly = explicitStoreNumber.replace(/\D/g, '');
    if (digitsOnly) {
      const normalizedWa = typeof CORE.normalizeWhatsappNumber === 'function'
        ? CORE.normalizeWhatsappNumber(explicitStoreNumber)
        : digitsOnly;
      const waDesc = isNonGoldModal
        ? `${itemMetaModal.badgeText}${itemMetaModal.specsText ? ' - ' + itemMetaModal.specsText : ''}`
        : `${item.karat || '21'}K - ${activeW.toFixed(2)} غ`;
      const codeRef = item.barcode_id || item.id || '';
      const msg = `مرحباً، أود حجز القطعة التالية من معرضكم:\n• القطعة: ${item.name || ''}\n• الكود: ${codeRef}\n• التفاصيل: ${waDesc}\n• السعر التقريبي: ${m.totalIqd.toLocaleString('en-US')} IQD\n• الرابط: ${shareUrl}\n\nتنبيه: الحجز يثبت توافر القطعة فقط (خلال المدة المحددة)، والسعر النهائي يُحسب حسب سعر الذهب لحظة الدفع داخل المحل — أما القطع ذات السعر الثابت فيبقى سعرها ثابتاً.`;
      waLinkEl.href = `https://wa.me/${normalizedWa}?text=${encodeURIComponent(msg)}`;
      waLinkEl.classList.remove('hidden');
    } else {
      waLinkEl.removeAttribute('href');
      waLinkEl.classList.add('hidden');
    }
  }

  modal.style.zIndex = '350';
  modal.classList.remove('hidden');
}
function closeStorefrontItemModal() {
  document.getElementById('storefront-item-modal')?.classList.add('hidden');
}

function formatUSD(v) {
  const n = Number(v) || 0;
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function selectDebtGoldKarat(k) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? String(k) : '21';
  const inp = document.getElementById('debt-gold-karat');
  if (inp) inp.value = val;
  document.querySelectorAll('#debt-karat-btns button[data-debt-k]').forEach((btn) => {
    const active = String(btn.getAttribute('data-debt-k')) === val;
    btn.className = active
      ? 'bg-gold text-darkbg font-black py-2 rounded-xl shadow cursor-pointer'
      : 'bg-darkbg text-amber-300 border border-gold/30 font-black py-2 rounded-xl cursor-pointer';
  });
  updateDebtLivePreview();
}

function upsertDebtMovementRecord(customerName, phoneStr, amountVal, typeLabel, notesStr, goldMeta) {
  const cleanName = String(customerName || '').trim() || 'عميل';
  const cleanPhone = String(phoneStr || '').trim();
  const amt = Math.abs(Number(amountVal) || 0);
  if (amt <= 0) return;

  const isGold = String(typeLabel).includes('الذهب');
  const isUsd = !isGold && String(typeLabel).includes('دولار');
  const isOnUs = String(typeLabel).includes('يطلبوني');
  const isInc = String(typeLabel).includes('زيادة (+)');
  const side = isOnUs ? 'on_us' : 'on_them';
  const karatKey = isGold ? String((goldMeta && goldMeta.karat) || '21') : '';
  const piecesStr = String((goldMeta && goldMeta.pieces) || '').trim();

  let card = (tenantDb.debts || []).find((d) =>
    String(d.name || '').trim() === cleanName &&
    String(d.side || 'on_them') === side
  );
  if (!card) {
    card = {
      id: getNextSequentialDocCode('DBT'),
      name: cleanName,
      phone: cleanPhone,
      side,
      money: 0,
      usd: 0,
      gold: 0,
      goldByKarat: { '24': 0, '22': 0, '21': 0, '18': 0, '9': 0 },
      lastPieces: '',
      incMoney: 0,
      decMoney: 0,
      incUsd: 0,
      decUsd: 0,
      incGold: 0,
      decGold: 0,
      history: []
    };
    tenantDb.debts.unshift(card);
  }
  if (cleanPhone && !card.phone) card.phone = cleanPhone;
  if (!card.goldByKarat || typeof card.goldByKarat !== 'object') {
    card.goldByKarat = { '24': 0, '22': 0, '21': 0, '18': 0, '9': 0 };
  }

  if (isGold) {
    const delta = isInc ? amt : -amt;
    card.gold = Number(((Number(card.gold) || 0) + delta).toFixed(3));
    card.goldByKarat[karatKey] = Number(((Number(card.goldByKarat[karatKey]) || 0) + delta).toFixed(3));
    if (piecesStr) card.lastPieces = piecesStr;
    if (isInc) {
      card.incGold = Number(((Number(card.incGold) || 0) + amt).toFixed(3));
    } else {
      card.decGold = Number(((Number(card.decGold) || 0) + amt).toFixed(3));
    }
  } else if (isUsd) {
    const delta = isInc ? amt : -amt;
    card.usd = Number(((Number(card.usd) || 0) + delta).toFixed(2));
    if (isInc) {
      card.incUsd = Number(((Number(card.incUsd) || 0) + amt).toFixed(2));
    } else {
      card.decUsd = Number(((Number(card.decUsd) || 0) + amt).toFixed(2));
    }
  } else {
    if (isInc) {
      card.money = Math.round((Number(card.money) || 0) + amt);
      card.incMoney = Math.round((Number(card.incMoney) || 0) + amt);
    } else {
      card.money = Math.round((Number(card.money) || 0) - amt);
      card.decMoney = Math.round((Number(card.decMoney) || 0) + amt);
    }
  }

  card.history = Array.isArray(card.history) ? card.history : [];
  card.history.unshift({
    date: new Date().toISOString(),
    type: typeLabel,
    unit: isGold ? 'gold' : (isUsd ? 'usd' : 'money'),
    karat: karatKey,
    pieces: piecesStr,
    dir: isInc ? 'inc' : 'dec',
    amount: amt,
    notes: String(notesStr || '')
  });

  const amountTag = isGold ? `${amt} غ (عيار ${karatKey}${piecesStr ? ` • ${piecesStr}` : ''})` : (isUsd ? formatUSD(amt) : formatIQD(amt));
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd);
  const logTotalIqd = isGold ? 0 : (isUsd ? Math.round(amt * (usdRate / 100)) * (isInc ? 1 : -1) : (isInc ? amt : -amt));
  tenantDb.logs.unshift({
    id: getNextSequentialDocCode('LOG'),
    date: new Date().toISOString(),
    type: 'حركة ديون',
    customer: cleanName,
    phone: cleanPhone,
    details: `${typeLabel} — ${cleanName}: ${amountTag}`,
    totalIqd: logTotalIqd
  });
}

function addDebtMovement() {
  const customer = String(document.getElementById('debt-customer')?.value || '').trim();
  const phone = String(document.getElementById('debt-phone')?.value || '').trim();
  const amount = Number(document.getElementById('debt-amount')?.value) || 0;
  const type = String(document.getElementById('debt-type')?.value || 'يطلبهم أموال زيادة (+)');
  const notes = String(document.getElementById('debt-notes')?.value || '').trim();
  const karat = String(document.getElementById('debt-gold-karat')?.value || '21');
  const pieces = String(document.getElementById('debt-pieces-info')?.value || '').trim();

  if (!customer || amount <= 0) {
    showToast('أدخل الاسم والقيمة بشكل صحيح', 'warning');
    return;
  }
  upsertDebtMovementRecord(customer, phone, amount, type, notes, { karat, pieces });
  if (document.getElementById('debt-amount')) document.getElementById('debt-amount').value = '';
  if (document.getElementById('debt-notes')) document.getElementById('debt-notes').value = '';
  if (document.getElementById('debt-pieces-info')) document.getElementById('debt-pieces-info').value = '';
  saveTenantDb(true);
  renderAll();
  updateDebtLivePreview();
  showToast('تم حفظ حركة الدين', 'success');
}

function setDebtFilter(filter) {
  currentDebtFilter = ['all', 'on_them', 'on_us'].includes(filter) ? filter : 'all';
  const grid = document.getElementById('debt-action-panels-grid');
  const wrapper = document.getElementById('debt-sections-wrapper');
  if (grid) grid.dataset.isolatedSide = currentDebtFilter;
  if (wrapper) wrapper.dataset.activeFilter = currentDebtFilter;

  const bAll = document.getElementById('debt-filter-all');
  const bThem = document.getElementById('debt-filter-them');
  const bUs = document.getElementById('debt-filter-us');
  if (bAll) bAll.className = currentDebtFilter === 'all' ? 'bg-gold text-darkbg px-4 py-2 rounded-2xl text-xs font-black shadow cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/40 px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer';
  if (bThem) bThem.className = currentDebtFilter === 'on_them' ? 'bg-emerald-500 text-darkbg px-4 py-2 rounded-2xl text-xs font-black shadow cursor-pointer' : 'bg-darkbg text-emerald-300 border border-emerald-500/50 px-4 py-2 rounded-2xl text-xs font-black cursor-pointer';
  if (bUs) bUs.className = currentDebtFilter === 'on_us' ? 'bg-rose-500 text-white px-4 py-2 rounded-2xl text-xs font-black shadow cursor-pointer' : 'bg-darkbg text-rose-300 border border-rose-500/50 px-4 py-2 rounded-2xl text-xs font-black cursor-pointer';

  renderDebtsSection();
}

function selectLuxuryDebtType(typeValue, labelText) {
  const inp = document.getElementById('debt-type');
  const lbl = document.getElementById('selected-debt-type-label');
  if (inp) inp.value = typeValue;
  if (lbl) lbl.textContent = labelText;
  const goldBox = document.getElementById('debt-gold-details-box');
  if (goldBox) goldBox.classList.toggle('hidden', !String(typeValue).includes('الذهب'));
  closeLuxuryDebtTypeModal();
  updateDebtLivePreview();
}

function closeLuxuryDebtTypeModal() {
  document.getElementById('luxury-debt-type-modal')?.classList.add('hidden');
}

function updateDebtLivePreview() {
  const amt = Number(document.getElementById('debt-amount')?.value) || 0;
  const type = String(document.getElementById('debt-type')?.value || '');
  const karat = String(document.getElementById('debt-gold-karat')?.value || '21');
  const goldBox = document.getElementById('debt-gold-details-box');
  if (goldBox) goldBox.classList.toggle('hidden', !type.includes('الذهب'));
  const el = document.getElementById('debt-live-preview');
  if (!el) return;
  el.textContent = type.includes('الذهب') ? `${amt} غرام (عيار ${karat})` : (type.includes('دولار') ? formatUSD(amt) : formatIQD(amt));
}

function renderDebtsSection() {
  const gridThem = document.getElementById('grid-debts-them');
  const gridUs = document.getElementById('grid-debts-us');
  const countThem = document.getElementById('count-debts-them');
  const countUs = document.getElementById('count-debts-us');

  const themList = (tenantDb.debts || []).filter((d) => (d.side || 'on_them') === 'on_them');
  const usList = (tenantDb.debts || []).filter((d) => (d.side || 'on_them') === 'on_us');

  let sumThemMoney = 0, sumThemUsd = 0, sumThemGold = 0, sumUsMoney = 0, sumUsUsd = 0, sumUsGold = 0;
  themList.forEach((d) => { sumThemMoney += Number(d.money) || 0; sumThemUsd += Number(d.usd) || 0; sumThemGold += Number(d.gold) || 0; });
  usList.forEach((d) => { sumUsMoney += Number(d.money) || 0; sumUsUsd += Number(d.usd) || 0; sumUsGold += Number(d.gold) || 0; });

  if (document.getElementById('debts-summary-them')) document.getElementById('debts-summary-them').textContent = formatIQD(sumThemMoney);
  if (document.getElementById('debts-summary-usd-plus')) document.getElementById('debts-summary-usd-plus').textContent = `دولار تطلبهم: ${formatUSD(sumThemUsd)}`;
  if (document.getElementById('debts-summary-gold-plus')) document.getElementById('debts-summary-gold-plus').textContent = `الذهب تطلبهم: ${sumThemGold.toFixed(2)} غرام`;
  if (document.getElementById('debts-summary-us')) document.getElementById('debts-summary-us').textContent = formatIQD(sumUsMoney);
  if (document.getElementById('debts-summary-usd-minus')) document.getElementById('debts-summary-usd-minus').textContent = `دولار يطلبوك: ${formatUSD(sumUsUsd)}`;
  if (document.getElementById('debts-summary-gold-minus')) document.getElementById('debts-summary-gold-minus').textContent = `الذهب يطلبوك: ${sumUsGold.toFixed(2)} غرام`;
  if (document.getElementById('debts-summary-net')) document.getElementById('debts-summary-net').textContent = formatIQD(sumThemMoney - sumUsMoney);
  if (document.getElementById('debts-summary-usd-net')) document.getElementById('debts-summary-usd-net').textContent = `صافي الدولار: ${formatUSD(sumThemUsd - sumUsUsd)}`;
  if (document.getElementById('debts-summary-gold-net')) document.getElementById('debts-summary-gold-net').textContent = `صافي الذهب: ${(sumThemGold - sumUsGold).toFixed(3)} غرام`;

  if (countThem) countThem.textContent = `${themList.length} كارت`;
  if (countUs) countUs.textContent = `${usList.length} كارت`;

  const renderCard = (d) => {
    const isUs = d.side === 'on_us';
    const karatPills = d.goldByKarat
      ? Object.entries(d.goldByKarat)
          .filter(([, val]) => Math.abs(Number(val) || 0) > 0.0001)
          .map(([k, val]) => `<span class="bg-gold/15 border border-gold/35 text-amber-200 px-2 py-0.5 rounded-lg font-mono text-[10px] font-bold">${escapeHtml(k)}K: ${Number(val).toFixed(2)}غ</span>`)
          .join('')
      : '';
    return `
      <div onclick="openDebtCardDetails('${escapeHtml(d.id)}')" class="bg-gradient-to-br from-darkbg via-cardbg/90 to-darkbg border ${isUs ? 'border-rose-500/40 hover:border-rose-400' : 'border-gold/35 hover:border-gold'} rounded-2xl p-4 space-y-2.5 cursor-pointer transition shadow-xl">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-xl ${isUs ? 'bg-rose-500/20 text-rose-300' : 'bg-gold/20 text-gold'} flex items-center justify-center text-xs shrink-0"><i class="fa-solid ${isUs ? 'fa-file-signature' : 'fa-crown'}"></i></span>
            <strong class="text-white text-sm font-black truncate">${escapeHtml(d.name)}</strong>
          </div>
          <span class="text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-lg shrink-0">${escapeHtml(d.id)}</span>
        </div>
        ${d.phone ? `<div class="text-[11px] font-mono text-emerald-400"><i class="fa-brands fa-whatsapp ml-1"></i>${escapeHtml(d.phone)}</div>` : ''}
        ${(() => {
          const isJewOnly = tenantDb?.meta?.activeMode === 'jewelry';
          return `
            <div class="grid ${isJewOnly ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 pt-2 border-t border-slate-800/90 text-[11px]">
              <div class="bg-darkbg/80 p-2 rounded-xl border border-emerald-500/25">
                <span class="text-[10px] text-slate-400 block">ذمة د.ع</span>
                <strong class="text-emerald-400 font-black truncate block">${formatIQD(d.money || 0)}</strong>
              </div>
              <div class="bg-darkbg/80 p-2 rounded-xl border border-sky-500/25">
                <span class="text-[10px] text-slate-400 block">ذمة دولار</span>
                <strong class="text-sky-300 font-black font-mono truncate block">${formatUSD(d.usd || 0)}</strong>
              </div>
              ${isJewOnly ? '' : `<div class="bg-darkbg/80 p-2 rounded-xl border border-gold/25">
                <span class="text-[10px] text-slate-400 block">ذمة الذهب</span>
                <strong class="text-gold font-black truncate block">${Number(d.gold || 0).toFixed(2)} غ</strong>
              </div>`}
            </div>
          `;
        })()}
        ${karatPills || d.lastPieces ? `<div class="flex flex-wrap items-center gap-1.5 pt-1">${karatPills}${d.lastPieces ? `<span class="text-[10px] text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded-lg truncate">${escapeHtml(d.lastPieces)}</span>` : ''}</div>` : ''}
      </div>
    `;
  };

  if (gridThem) gridThem.innerHTML = themList.length ? themList.map(renderCard).join('') : '<p class="text-xs text-slate-500 col-span-full">لا توجد حسابات.</p>';
  if (gridUs) gridUs.innerHTML = usList.length ? usList.map(renderCard).join('') : '<p class="text-xs text-slate-500 col-span-full">لا توجد حسابات.</p>';
}

function openDebtCardDetails(debtId) {
  const card = (tenantDb.debts || []).find((d) => d.id === debtId);
  if (!card) return;
  activeCardModalState = { id: card.id, side: card.side || 'on_them', name: card.name, phone: card.phone || '' };
  if (document.getElementById('dcm-customer-name')) document.getElementById('dcm-customer-name').textContent = card.name;
  if (document.getElementById('dcm-side-badge')) document.getElementById('dcm-side-badge').textContent = card.side === 'on_us' ? 'يطلبوك (-)' : 'يطلبهم (+)';
  if (document.getElementById('dcm-customer-meta')) document.getElementById('dcm-customer-meta').textContent = `${card.phone || 'بدون هاتف'} • ${card.id}`;

  const balBox = document.getElementById('dcm-balances-summary');
  if (balBox) {
    const kPills = card.goldByKarat
      ? Object.entries(card.goldByKarat)
          .filter(([, v]) => Math.abs(Number(v) || 0) > 0.001)
          .map(([k, v]) => `<span class="bg-gold/15 border border-gold/35 text-amber-200 px-2 py-0.5 rounded-lg font-mono text-[10px] font-bold">${escapeHtml(k)}K: ${Number(v).toFixed(2)}غ</span>`)
          .join('')
      : '';
    balBox.innerHTML = `
      <div class="bg-darkbg p-3 rounded-2xl border border-emerald-500/30"><span class="text-[10px] text-slate-400 block">الرصيد المالي (د.ع)</span><strong class="text-emerald-400 text-base font-black">${formatIQD(card.money || 0)}</strong></div>
      <div class="bg-darkbg p-3 rounded-2xl border border-sky-500/30"><span class="text-[10px] text-slate-400 block">رصيد الدولار ($)</span><strong class="text-sky-300 text-base font-black font-mono">${formatUSD(card.usd || 0)}</strong></div>
      <div class="bg-darkbg p-3 rounded-2xl border border-amber-500/30 space-y-1.5"><span class="text-[10px] text-slate-400 block">رصيد الذهب</span><strong class="text-amber-300 text-base font-black block">${Number(card.gold || 0).toFixed(2)} غرام</strong>${kPills ? `<div class="flex flex-wrap gap-1">${kPills}</div>` : ''}</div>
    `;
  }

  const incDecBox = document.getElementById('dcm-inc-dec-summary');
  if (incDecBox) {
    incDecBox.innerHTML = `
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">+ أموال</span><strong class="text-emerald-300">${formatIQD(card.incMoney || 0)}</strong></div>
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">- أموال</span><strong class="text-rose-300">${formatIQD(card.decMoney || 0)}</strong></div>
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">+ دولار</span><strong class="text-sky-300 font-mono">${formatUSD(card.incUsd || 0)}</strong></div>
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">- دولار</span><strong class="text-rose-300 font-mono">${formatUSD(card.decUsd || 0)}</strong></div>
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">+ الذهب</span><strong class="text-amber-300">${Number(card.incGold || 0)} غ</strong></div>
      <div class="bg-darkbg p-2.5 rounded-xl border border-slate-800"><span class="text-[10px] text-slate-400 block">- الذهب</span><strong class="text-rose-300">${Number(card.decGold || 0)} غ</strong></div>
    `;
  }

  const histBox = document.getElementById('dcm-history-list');
  if (histBox) {
    const hist = Array.isArray(card.history) ? card.history : [];
    histBox.innerHTML = hist.length
      ? hist.map((h) => {
          const isGold = h.unit === 'gold';
          const isUsd = h.unit === 'usd';
          const isInc = h.dir === 'inc' || String(h.type || '').includes('زيادة');
          const dStr = h.date ? new Date(h.date).toLocaleString('ar-IQ', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
          const valText = isGold ? `${isInc ? '+' : '-'}${Number(h.amount || 0)} غ` : (isUsd ? `${isInc ? '+' : '-'}${formatUSD(h.amount || 0)}` : `${isInc ? '+' : '-'}${formatIQD(h.amount || 0)}`);
          const iconClass = isGold ? 'bg-gold/15 text-gold border border-gold/30' : (isUsd ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30' : (isInc ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'));
          const iconGlyph = isGold ? 'fa-coins' : (isUsd ? 'fa-dollar-sign' : (isInc ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'));
          const valColor = isGold ? 'text-gold' : (isUsd ? 'text-sky-300' : (isInc ? 'text-emerald-400' : 'text-rose-400'));
          return `
            <div class="bg-gradient-to-l from-darkbg via-cardbg/80 to-darkbg p-3 rounded-2xl border ${isInc ? 'border-emerald-500/30' : 'border-rose-500/30'} flex items-center justify-between gap-3 shadow">
              <div class="flex items-start gap-2.5 min-w-0">
                <span class="w-8 h-8 rounded-xl ${iconClass} flex items-center justify-center shrink-0">
                  <i class="fa-solid ${iconGlyph}"></i>
                </span>
                <div class="min-w-0 space-y-0.5">
                  <div class="font-bold text-slate-100 flex items-center gap-1.5 flex-wrap">
                    <span>${escapeHtml(h.type || 'حركة')}</span>
                    ${h.karat ? `<span class="bg-gold/15 text-amber-200 border border-gold/30 px-1.5 py-0.5 rounded text-[10px] font-mono">${escapeHtml(h.karat)}K</span>` : ''}
                  </div>
                  <div class="text-[11px] text-slate-400 truncate">${h.pieces ? `${escapeHtml(h.pieces)} • ` : ''}${escapeHtml(h.notes || 'بدون ملاحظة')}${dStr ? ` • ${escapeHtml(dStr)}` : ''}</div>
                </div>
              </div>
              <strong class="font-mono text-xs font-black shrink-0 ${valColor}">${valText}</strong>
            </div>`;
        }).join('')
      : '<p class="text-slate-500 text-center p-3">لا توجد حركات مسجلة.</p>';
  }

  document.getElementById('debt-card-details-modal')?.classList.remove('hidden');
}

function toggleDebtCardEditBox() {
  const box = document.getElementById('dcm-edit-info-box');
  if (!box) return;
  const card = (tenantDb.debts || []).find((d) => d.id === activeCardModalState?.id);
  if (card) {
    if (document.getElementById('dcm-edit-name')) document.getElementById('dcm-edit-name').value = card.name || '';
    if (document.getElementById('dcm-edit-phone')) document.getElementById('dcm-edit-phone').value = card.phone || '';
  }
  box.classList.toggle('hidden');
}

function saveDebtCardEditedInfo() {
  const card = (tenantDb.debts || []).find((d) => d.id === activeCardModalState?.id);
  if (!card) return;
  const newName = String(document.getElementById('dcm-edit-name')?.value || '').trim();
  const newPhone = String(document.getElementById('dcm-edit-phone')?.value || '').trim();
  if (!newName) {
    showToast('أدخل الاسم الجديد', 'warning');
    return;
  }
  card.name = newName;
  card.phone = newPhone;
  activeCardModalState.name = newName;
  activeCardModalState.phone = newPhone;
  saveTenantDb(true);
  renderAll();
  openDebtCardDetails(card.id);
  document.getElementById('dcm-edit-info-box')?.classList.add('hidden');
  showToast('تم تحديث بيانات الكارت بنجاح ✓', 'success');
}

function formatWaIraqNumber(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('07')) d = '964' + d.slice(1);
  else if (d.startsWith('7') && d.length === 10) d = '964' + d;
  return d;
}

function shareActiveDebtCardWhatsApp() {
  const card = (tenantDb.debts || []).find((d) => d.id === activeCardModalState?.id);
  if (!card) return;
  const waNum = formatWaIraqNumber(card.phone);
  if (!waNum) {
    showToast('أضف رقم واتساب للعميل أولاً عبر زر (تعديل الاسم/الهاتف)', 'warning');
    toggleDebtCardEditBox();
    return;
  }
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const karatLines = card.goldByKarat
    ? Object.entries(card.goldByKarat)
        .filter(([, v]) => Math.abs(Number(v) || 0) > 0.001)
        .map(([k, v]) => `• عيار ${k}: ${Number(v).toFixed(2)} غرام`)
        .join('\n')
    : '';
  const lastHist = (card.history && card.history[0])
    ? `آخر حركة: ${card.history[0].type} (${card.history[0].unit === 'gold' ? card.history[0].amount + ' غ' : (card.history[0].unit === 'usd' ? formatUSD(card.history[0].amount) : formatIQD(card.history[0].amount))})`
    : '';
  const msg = [
    `*${storeName}*`,
    `كشف حساب: *${card.name}* (${card.id})`,
    `الحالة: ${card.side === 'on_us' ? 'يطلبوك (-)' : 'يطلبهم (+)'}`,
    `ذمة الأموال (د.ع): ${formatIQD(card.money || 0)}`,
    `ذمة الدولار ($): ${formatUSD(card.usd || 0)}`,
    `إجمالي ذمة الذهب: ${Number(card.gold || 0).toFixed(2)} غرام`,
    karatLines,
    lastHist,
    `_بواسطة نظام ENKIMOR Gold OS_`
  ].filter(Boolean).join('\n');
  window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

function printActiveDebtCard() {
  const card = (tenantDb.debts || []).find((d) => d.id === activeCardModalState?.id);
  if (!card) return;
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const rows = (card.history || []).slice(0, 25).map((h) => `
    <tr>
      <td style="padding:6px;border-bottom:1px solid #ddd;">${escapeHtml(h.type)}${h.karat ? ` (${escapeHtml(h.karat)}K)` : ''}</td>
      <td style="padding:6px;border-bottom:1px solid #ddd;">${escapeHtml(h.pieces || h.notes || '-')}</td>
      <td style="padding:6px;border-bottom:1px solid #ddd;font-weight:bold;">${h.unit === 'gold' ? `${h.amount} غ` : (h.unit === 'usd' ? formatUSD(h.amount) : formatIQD(h.amount))}</td>
    </tr>`).join('');
  const win = window.open('', '_blank', 'width=700,height=850');
  if (!win) { showToast('اسمح بفتح النوافذ المنبثقة للطباعة', 'warning'); return; }
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>كشف حساب ${escapeHtml(card.name)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#111;} .hdr{border-bottom:2px solid #b58928;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;} .box{background:#f9f6ee;border:1px solid #d4af37;padding:12px;border-radius:10px;margin-bottom:14px;} table{width:100%;border-collapse:collapse;font-size:12px;} th{background:#111;color:#d4af37;padding:8px;text-align:right;} .ftr{margin-top:24px;padding-top:10px;border-top:1px dashed #ccc;text-align:center;font-size:11px;color:#666;}</style></head><body><div class="hdr"><div><h2 style="margin:0;color:#9a7418;">${escapeHtml(storeName)}</h2><small>كشف ذمة مالي وذهبي • ${escapeHtml(card.id)}</small></div><div>${new Date().toLocaleDateString('ar-IQ')}</div></div><div class="box"><strong>العميل / الصائغ:</strong> ${escapeHtml(card.name)} ${card.phone ? `(${escapeHtml(card.phone)})` : ''}<br><strong>ذمة الأموال:</strong> ${formatIQD(card.money || 0)} &nbsp;|&nbsp; <strong>ذمة الدولار:</strong> ${formatUSD(card.usd || 0)} &nbsp;|&nbsp; <strong>ذمة الذهب:</strong> ${Number(card.gold || 0).toFixed(2)} غرام</div><table><thead><tr><th>الحركة</th><th>التفاصيل</th><th>القيمة</th></tr></thead><tbody>${rows || '<tr><td colspan="3">لا توجد حركات</td></tr>'}</tbody></table><div class="ftr">تم الإصدار بواسطة نظام <strong>ENKIMOR Gold OS</strong> لإدارة الذهب والمجوهرات</div><script>window.onload=function(){window.print();}</script></body></html>`);
  win.document.close();
}

function closeDebtCardDetailsModal() {
  document.getElementById('debt-card-details-modal')?.classList.add('hidden');
}

function setCardModalDirection(dir) {
  const d = dir === 'dec' ? 'dec' : 'inc';
  const inp = document.getElementById('dcm-action-dir');
  if (inp) inp.value = d;
  const bInc = document.getElementById('dcm-dir-btn-inc');
  const bDec = document.getElementById('dcm-dir-btn-dec');
  if (bInc) bInc.className = d === 'inc' ? 'bg-emerald-600 text-white font-black py-2 rounded-xl text-xs shadow cursor-pointer' : 'bg-darkbg text-emerald-300 border border-emerald-500/40 font-bold py-2 rounded-xl text-xs cursor-pointer';
  if (bDec) bDec.className = d === 'dec' ? 'bg-rose-600 text-white font-black py-2 rounded-xl text-xs shadow cursor-pointer' : 'bg-darkbg text-rose-300 border border-rose-500/40 font-bold py-2 rounded-xl text-xs cursor-pointer';
  const badge = document.getElementById('dcm-mode-badge');
  const rawU = document.getElementById('dcm-action-unit')?.value;
  const unit = rawU === 'gold' ? 'الذهب' : (rawU === 'usd' ? 'دولار' : 'أموال');
  if (badge) badge.textContent = `${unit} • ${d === 'inc' ? 'زيادة (+)' : 'نقصان (-)'}`;
}

function selectCardModalKarat(k) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? String(k) : '21';
  const inp = document.getElementById('dcm-action-karat');
  if (inp) inp.value = val;
  document.querySelectorAll('#dcm-karat-btns button[data-dcm-k]').forEach((btn) => {
    const active = String(btn.getAttribute('data-dcm-k')) === val;
    btn.className = active
      ? 'bg-gold text-darkbg font-black py-1.5 rounded-xl text-[11px] shadow cursor-pointer'
      : 'bg-darkbg text-amber-300 border border-gold/30 font-black py-1.5 rounded-xl text-[11px] cursor-pointer';
  });
}

function setCardModalUnit(unit) {
  const u = ['gold', 'usd'].includes(unit) ? unit : 'money';
  const inp = document.getElementById('dcm-action-unit');
  if (inp) inp.value = u;
  const bMoney = document.getElementById('dcm-unit-btn-money');
  const bUsd = document.getElementById('dcm-unit-btn-usd');
  const bGold = document.getElementById('dcm-unit-btn-gold');
  if (bMoney) bMoney.className = u === 'money' ? 'gold-gradient text-darkbg font-black py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow transition cursor-pointer' : 'bg-darkbg border border-gold/40 text-gold font-bold py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 transition cursor-pointer';
  if (bUsd) bUsd.className = u === 'usd' ? 'bg-sky-500 text-darkbg font-black py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow transition cursor-pointer' : 'bg-darkbg border border-sky-400/40 text-sky-300 font-bold py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 transition cursor-pointer';
  if (bGold) bGold.className = u === 'gold' ? 'gold-gradient text-darkbg font-black py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow transition cursor-pointer' : 'bg-darkbg border border-amber-400/40 text-amber-300 font-bold py-2 px-1.5 rounded-xl text-[11px] flex items-center justify-center gap-1 transition cursor-pointer';
  const karatBox = document.getElementById('dcm-gold-karat-box');
  if (karatBox) karatBox.classList.toggle('hidden', u !== 'gold');
  const badge = document.getElementById('dcm-mode-badge');
  const dir = document.getElementById('dcm-action-dir')?.value === 'dec' ? 'نقصان (-)' : 'زيادة (+)';
  const uLabel = u === 'gold' ? 'الذهب' : (u === 'usd' ? 'دولار' : 'أموال');
  if (badge) badge.textContent = `${uLabel} • ${dir}`;
}

function presetCardModalAction(dir, unit) {
  setCardModalDirection(dir);
  setCardModalUnit(unit);
}

function applyQuickCardAdjustment() {
  const card = (tenantDb.debts || []).find((d) => d.id === activeCardModalState.id);
  if (!card) return;
  const amt = Number(document.getElementById('dcm-action-amount')?.value) || 0;
  if (amt <= 0) {
    showToast('أدخل قيمة صحيحة', 'warning');
    return;
  }
  const dir = document.getElementById('dcm-action-dir')?.value === 'dec' ? 'dec' : 'inc';
  const rawU = document.getElementById('dcm-action-unit')?.value;
  const unit = ['gold', 'usd'].includes(rawU) ? rawU : 'money';
  const karat = String(document.getElementById('dcm-action-karat')?.value || '21');
  const notes = String(document.getElementById('dcm-action-notes')?.value || '').trim();
  const sidePrefix = card.side === 'on_us' ? 'يطلبوني' : 'يطلبهم';
  const uWord = unit === 'gold' ? 'الذهب' : (unit === 'usd' ? 'دولار' : 'أموال');
  const typeLabel = `${sidePrefix} ${uWord} ${dir === 'inc' ? 'زيادة (+)' : 'نقصان (-)'}`;
  upsertDebtMovementRecord(card.name, card.phone, amt, typeLabel, notes, unit === 'gold' ? { karat } : undefined);
  if (document.getElementById('dcm-action-amount')) document.getElementById('dcm-action-amount').value = '';
  if (document.getElementById('dcm-action-notes')) document.getElementById('dcm-action-notes').value = '';
  saveTenantDb(true);
  renderAll();
  openDebtCardDetails(card.id);
  showToast('تم تحديث الرصيد', 'success');
}

function verifyActiveCustomerCardFromServer() {
  if (activeCardModalState.id) openDebtCardDetails(activeCardModalState.id);
}

function addExpense() {
  const reason = String(document.getElementById('exp-reason')?.value || '').trim();
  const amount = Math.max(0, Number(document.getElementById('exp-amount')?.value) || 0);
  const notes = String(document.getElementById('exp-notes')?.value || '').trim();
  if (!reason || amount <= 0) {
    showToast('أدخل سبب المصروف والمبلغ', 'warning');
    return;
  }
  tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) - amount;
  tenantDb.logs.unshift({
    id: getNextSequentialDocCode('EXP'),
    date: new Date().toISOString(),
    type: 'صرف مصروف',
    details: `${reason}${notes ? ` (${notes})` : ''}`,
    totalIqd: -amount
  });
  if (document.getElementById('exp-reason')) document.getElementById('exp-reason').value = '';
  if (document.getElementById('exp-amount')) document.getElementById('exp-amount').value = '';
  if (document.getElementById('exp-notes')) document.getElementById('exp-notes').value = '';
  saveTenantDb(true);
  renderAll();
  showToast('تم تسجيل المصروف', 'success');
}

function addExpenseFromStudioVault() {
  const reason = String(document.getElementById('studio-exp-reason')?.value || '').trim();
  const amount = Math.max(0, Number(document.getElementById('studio-exp-amount')?.value) || 0);
  const notes = String(document.getElementById('studio-exp-notes')?.value || '').trim();
  if (!reason || amount <= 0) {
    showToast('أدخل سبب المصروف والمبلغ', 'warning');
    return;
  }
  tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) - amount;
  tenantDb.logs.unshift({
    id: getNextSequentialDocCode('EXP'),
    date: new Date().toISOString(),
    type: 'صرف مصروف',
    details: `[Studio] ${reason}${notes ? ` (${notes})` : ''}`,
    totalIqd: -amount
  });
  if (document.getElementById('studio-exp-reason')) document.getElementById('studio-exp-reason').value = '';
  if (document.getElementById('studio-exp-amount')) document.getElementById('studio-exp-amount').value = '';
  if (document.getElementById('studio-exp-notes')) document.getElementById('studio-exp-notes').value = '';
  saveTenantDb(true);
  renderAll();
  showToast('تم تسجيل المصروف في خزنة Studio', 'success');
}


function renderDynamicTickerBar() {
  const wrap = document.getElementById('app-ticker-inner');
  if (!wrap) return;
  const p = tenantDb?.prices || DEFAULT_PRICES;
  const usdVal = Number(p.usd || DEFAULT_PRICES.usd).toLocaleString('en-US');
  const rawMode = String(tenantDb?.meta?.activeMode || tenantDb?.meta?.plan || 'mark');
  const isJewTicker = rawMode === 'jewelry' || rawMode === 'quality';
  const karats = isJewTicker
    ? ['21']
    : (typeof getActiveSystemKarats === 'function' ? getActiveSystemKarats() : PERMANENT_KARATS);
  const pills = [
    `<span class="text-gold font-bold flex items-center gap-1.5"><i class="fa-solid fa-chart-line"></i> <span id="i18n-ticker-title">الأسعار:</span></span>`,
    `<div class="bg-darkbg px-3 py-1 rounded-lg border border-slate-700"><span id="i18n-ticker-usd">الورقة (100$):</span> <span id="ticker-usd" class="text-emerald-400 font-bold">${usdVal}</span> د.ع</div>`,
    ...karats.map((k) => {
      const mq = typeof getMithqalPriceByKarat === 'function' ? Number(getMithqalPriceByKarat(k) || 0) : Number(p['m' + k] || 0);
      return `<div class="bg-darkbg px-3 py-1 rounded-lg border border-slate-700"><span>عيار ${escapeHtml(k)}:</span> <span id="ticker-g${escapeHtml(k)}" class="text-gold font-bold">${mq.toLocaleString('en-US')}</span></div>`;
    })
  ];
  wrap.innerHTML = pills.join('');
}
window.renderDynamicTickerBar = renderDynamicTickerBar;

function updatePricesButtonLabel() {
  const el = document.getElementById('i18n-prices-label');
  if (!el) return;
  const isJew = ['jewelry', 'quality'].includes(tenantDb?.meta?.activeMode);
  if (isJew) {
    el.textContent = 'الأسعار (2)';
    if (typeof renderDynamicTickerBar === 'function') renderDynamicTickerBar();
    return;
  }
  const karats = typeof getActiveSystemKarats === 'function' ? getActiveSystemKarats() : PERMANENT_KARATS;
  el.textContent = `الأسعار (${karats.length})`;
  if (typeof renderDynamicTickerBar === 'function') renderDynamicTickerBar();
}
window.updatePricesButtonLabel = updatePricesButtonLabel;

function renderPriceModalKaratsGrid() {
  const grid = document.getElementById('price-modal-karats-grid');
  if (!grid) return;
  const isJew = ['jewelry', 'quality'].includes(tenantDb?.meta?.activeMode);
  const karats = isJew
    ? ['21']
    : (typeof getActiveSystemKarats === 'function' ? getActiveSystemKarats() : PERMANENT_KARATS);
  grid.classList.remove('hidden');
  const addKBox = document.getElementById('price-modal-add-karat-box');
  if (addKBox) addKBox.classList.toggle('hidden', isJew);
  const autoBtn = document.getElementById('btn-price-auto-derive');
  if (autoBtn) autoBtn.classList.toggle('hidden', isJew);
  const customSet = new Set(Array.isArray(tenantDb?.customKarats) ? tenantDb.customKarats.map(String) : []);
  grid.innerHTML = karats.map((k) => {
    const isCustom = customSet.has(k);
    const val = getMithqalPriceByKarat(k);
    return `
      <div class="bg-darkbg p-2.5 rounded-xl border ${isCustom ? 'border-cyan-500/45' : 'border-slate-800'}">
        <div class="flex items-center justify-between mb-1">
          <label class="${isCustom ? 'text-cyan-300' : 'text-gold'} font-bold">مثقال ${escapeHtml(k)}:</label>
          ${isCustom ? `<button type="button" onclick="deleteCustomKaratFromPrices('${escapeHtml(k)}')" class="text-rose-400 font-black text-xs cursor-pointer">×</button>` : ''}
        </div>
        <input type="number" data-price-karat="${escapeHtml(k)}" id="price-m${escapeHtml(k)}" value="${val}" class="w-full bg-cardbg border border-slate-700 p-2 rounded-lg text-white font-bold outline-none">
      </div>
    `;
  }).join('');
}

function autoDeriveAllMithqalsFrom24() {
  const m24 = Math.max(1, Number(document.getElementById('price-m24')?.value) || DEFAULT_PRICES.m24);
  document.querySelectorAll('[data-price-karat]').forEach((inp) => {
    const k = String(inp.getAttribute('data-price-karat') || '');
    if (k === '24') return;
    const kNum = Number(k);
    if (Number.isFinite(kNum) && kNum > 0) {
      inp.value = String(Math.round(m24 * (kNum / 24)));
    }
  });
  showToast('تم احتساب مثاقيل جميع العيارات تلقائياً من عيار 24', 'info');
}

function previewNewKaratMithqalFrom24() {
  const kNum = Number(document.getElementById('new-price-karat-num')?.value);
  const mqInp = document.getElementById('new-price-karat-mq');
  const m24 = Math.max(1, Number(document.getElementById('price-m24')?.value) || tenantDb?.prices?.m24 || DEFAULT_PRICES.m24);
  if (mqInp && Number.isFinite(kNum) && kNum > 0 && kNum <= 24) {
    mqInp.value = String(Math.round(m24 * (kNum / 24)));
  }
}

function addNewKaratAndMithqalFromPrices() {
  const kNum = Number(document.getElementById('new-price-karat-num')?.value);
  const mqVal = Math.max(1, Number(document.getElementById('new-price-karat-mq')?.value) || 0);
  if (!Number.isFinite(kNum) || kNum <= 0 || kNum > 24) {
    showToast('أدخل رقم عيار صحيح بين 1 و 24 (مثلاً: 15)', 'warning');
    return;
  }
  const kStr = String(kNum);
  if (!Array.isArray(tenantDb.customKarats)) tenantDb.customKarats = [];
  if (!PERMANENT_KARATS.includes(kStr) && !tenantDb.customKarats.includes(kStr)) {
    tenantDb.customKarats.push(kStr);
  }
  if (!tenantDb.prices.customMithqals || typeof tenantDb.prices.customMithqals !== 'object') {
    tenantDb.prices.customMithqals = {};
  }
  const m24 = Math.max(1, Number(document.getElementById('price-m24')?.value) || tenantDb?.prices?.m24 || DEFAULT_PRICES.m24);
  tenantDb.prices.customMithqals[kStr] = mqVal > 0 ? mqVal : Math.round(m24 * (kNum / 24));
  if (document.getElementById('new-price-karat-num')) document.getElementById('new-price-karat-num').value = '';
  if (document.getElementById('new-price-karat-mq')) document.getElementById('new-price-karat-mq').value = '';
  saveTenantDb(true);
  renderPriceModalKaratsGrid();
  renderAll();
  showToast(`تمت إضافة عيار ${kStr} ومثقاله (${tenantDb.prices.customMithqals[kStr].toLocaleString('en-US')} د.ع) في كل السستم`, 'success');
}

function deleteCustomKaratFromPrices(kStr) {
  if (Array.isArray(tenantDb.customKarats)) {
    tenantDb.customKarats = tenantDb.customKarats.filter((k) => String(k) !== String(kStr));
  }
  if (tenantDb?.prices?.customMithqals) {
    delete tenantDb.prices.customMithqals[String(kStr)];
  }
  saveTenantDb(true);
  renderPriceModalKaratsGrid();
  renderAll();
  showToast(`تم حذف العيار ${kStr} من السستم`, 'info');
}

function openPriceModal() {
  if (document.getElementById('price-usd')) document.getElementById('price-usd').value = String(tenantDb.prices.usd || DEFAULT_PRICES.usd);
  renderPriceModalKaratsGrid();
  updatePricesButtonLabel();
  document.getElementById('price-modal')?.classList.remove('hidden');
}

function closePriceModal() {
  document.getElementById('price-modal')?.classList.add('hidden');
}

function savePrices() {
  const prevCustom = (tenantDb.prices && tenantDb.prices.customMithqals) ? Object.assign({}, tenantDb.prices.customMithqals) : {};
  const nextPrices = {
    usd: Math.max(1, Number(document.getElementById('price-usd')?.value) || DEFAULT_PRICES.usd),
    m24: Math.max(1, Number(document.getElementById('price-m24')?.value) || DEFAULT_PRICES.m24),
    m22: Math.max(1, Number(document.getElementById('price-m22')?.value) || DEFAULT_PRICES.m22),
    m21: Math.max(1, Number(document.getElementById('price-m21')?.value) || DEFAULT_PRICES.m21),
    m18: Math.max(1, Number(document.getElementById('price-m18')?.value) || DEFAULT_PRICES.m18),
    m9: Math.max(1, Number(document.getElementById('price-m9')?.value) || DEFAULT_PRICES.m9),
    customMithqals: prevCustom
  };
  document.querySelectorAll('[data-price-karat]').forEach((inp) => {
    const k = String(inp.getAttribute('data-price-karat') || '').trim();
    const val = Math.max(1, Number(inp.value) || getMithqalPriceByKarat(k));
    if (['24', '22', '21', '18', '14', '12', '10', '9', '8', '6'].includes(k)) {
      nextPrices['m' + k] = val;
    } else if (k) {
      nextPrices.customMithqals[k] = val;
    }
  });
  tenantDb.prices = nextPrices;
  saveTenantDb(true);
  renderAll();
  closePriceModal();
  showToast('تم حفظ أسعار الصرف والمثاقيل لجميع العيارات', 'success');
}
window.autoDeriveAllMithqalsFrom24 = autoDeriveAllMithqalsFrom24;
window.previewNewKaratMithqalFrom24 = previewNewKaratMithqalFrom24;
window.addNewKaratAndMithqalFromPrices = addNewKaratAndMithqalFromPrices;
window.deleteCustomKaratFromPrices = deleteCustomKaratFromPrices;

var __activePublicStorePrices = null;
var __openedFromPublicMarketplace = false;
var __savedAuthTenantDbBackup = null;

function setCalcPriceMode(mode) {
  const m = mode === 'usd' ? 'usd' : 'iqd';
  const inp = document.getElementById('calc-price-mode');
  if (inp) inp.value = m;
  const bI = document.getElementById('btn-calc-mode-iqd');
  const bU = document.getElementById('btn-calc-mode-usd');
  if (bI) bI.className = m === 'iqd' ? 'bg-gold text-darkbg px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer' : 'bg-cardbg border border-gold/40 text-gold px-3 py-1 rounded-xl text-[11px] font-bold cursor-pointer';
  if (bU) bU.className = m === 'usd' ? 'bg-emerald-500 text-darkbg px-3 py-1 rounded-xl text-[11px] font-black cursor-pointer' : 'bg-cardbg border border-emerald-500/40 text-emerald-300 px-3 py-1 rounded-xl text-[11px] font-bold cursor-pointer';
  calcSmartGold();
}

function toggleCalcModal() {
  const _cm = document.getElementById('calc-modal');
  if (_cm) _cm.style.zIndex = '10080';
  const m = document.getElementById('calc-modal');
  if (!m) return;
  const willOpen = m.classList.contains('hidden');
  m.classList.toggle('hidden');
  if (willOpen) {
    m.style.zIndex = '999';
    m.style.display = 'flex';
    calcSmartGold();
  } else {
    m.style.display = '';
  }
}

function calcSmartGold() {
  const activePrices = __activePublicStorePrices || tenantDb?.prices || DEFAULT_PRICES;
  const karat = String(document.getElementById('calc-karat')?.value || '21');
  const weight = Math.max(0, Number(document.getElementById('calc-weight')?.value) || 0);
  const makingRate = Math.max(0, Number(document.getElementById('calc-making-rate')?.value) || 0);
  const priceMode = document.getElementById('calc-price-mode')?.value === 'usd' ? 'usd' : 'iqd';

  const mqInp = document.getElementById('calc-mithqal-price');
  if (mqInp && mqInp.dataset.manual !== '1') {
    mqInp.value = String(getMithqalPriceByKarat(karat, activePrices));
  }
  const usdInp = document.getElementById('calc-usd-rate');
  const defaultUsd = Number(activePrices?.usd || DEFAULT_PRICES.usd || 150000);
  if (usdInp && usdInp.dataset.manual !== '1') {
    usdInp.value = String(defaultUsd);
  }
  const customUsdRate = Math.max(1, Number(usdInp?.value) || defaultUsd);
  const mqPrice = Math.max(0, Number(mqInp?.value) || getMithqalPriceByKarat(karat, activePrices));
  const netIqd = Math.round(weight * (mqPrice / MITHQAL_GRAMS));
  const makingIqd = Math.round(weight * makingRate);
  const totalIqd = netIqd + makingIqd;
  const usdBd = formatUSD100Breakdown(totalIqd, customUsdRate);
  const totalUsdVal = (totalIqd / customUsdRate) * 100;

  if (document.getElementById('calc-res-net')) document.getElementById('calc-res-net').textContent = formatIQD(netIqd);
  if (document.getElementById('calc-res-making')) document.getElementById('calc-res-making').textContent = formatIQD(makingIqd);
  if (document.getElementById('calc-res-total-iqd')) {
    document.getElementById('calc-res-total-iqd').textContent = priceMode === 'usd'
      ? `$${totalUsdVal.toFixed(2)} (${formatIQD(totalIqd)})`
      : formatIQD(totalIqd);
  }
  if (document.getElementById('calc-res-total-usd')) {
    document.getElementById('calc-res-total-usd').textContent = priceMode === 'usd'
      ? `${usdBd.shortText} — بسعر صرف ${customUsdRate.toLocaleString()} د.ع`
      : usdBd.shortText;
  }

  const quoteInp = document.getElementById('calc-seller-quote');
  const diffEl = document.getElementById('calc-quote-diff');
  if (quoteInp && diffEl) {
    const q = Math.max(0, Number(quoteInp.value) || 0);
    if (q > 0 && totalIqd > 0) {
      const diff = q - totalIqd;
      diffEl.classList.remove('hidden', 'text-emerald-400', 'text-rose-400', 'text-amber-300');
      if (Math.abs(diff) <= 5000) {
        diffEl.classList.add('text-emerald-400');
        diffEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> السعر مطابق وعادل جداً (الفرق ${Math.abs(diff).toLocaleString()} د.ع فقط).`;
      } else if (diff > 0) {
        diffEl.classList.add('text-rose-400');
        diffEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> السعر المطلوب أعلى من الحسبة العادلة بـ <strong>${diff.toLocaleString()} د.ع</strong> — اسأل عن سبب الفرق بالأجور.`;
      } else {
        diffEl.classList.add('text-amber-300');
        diffEl.innerHTML = `<i class="fa-solid fa-tag"></i> السعر المطلوب أقل من الحسبة بـ <strong>${Math.abs(diff).toLocaleString()} د.ع</strong> (تأكد من العيار والوزن الصافي).`;
      }
    } else {
      diffEl.classList.add('hidden');
      diffEl.textContent = '';
    }
  }
}


window.toggleCalcModal = toggleCalcModal;
window.calcSmartGold = calcSmartGold;
window.setCalcPriceMode = setCalcPriceMode;
function getActiveSystemKarats() {
  const fromList = Array.isArray(tenantDb?.customKarats) ? tenantDb.customKarats.map((k) => String(k).trim()) : [];
  const fromPrices = (tenantDb?.prices?.customMithqals && typeof tenantDb.prices.customMithqals === 'object')
    ? Object.keys(tenantDb.prices.customMithqals).map((k) => String(k).trim())
    : [];
  const activeCustom = Array.from(new Set([...fromList, ...fromPrices])).filter((k) => k && !PERMANENT_KARATS.includes(k));
  const merged = Array.from(new Set([...PERMANENT_KARATS, ...activeCustom]));
  return merged.sort((a, b) => Number(b) - Number(a));
}

function renderLuxuryKaratPickerList() {
  const listEl = document.getElementById('luxury-karat-options-list');
  if (!listEl) return;
  const karats = getActiveSystemKarats();
  const customSet = new Set(Array.isArray(tenantDb?.customKarats) ? tenantDb.customKarats.map(String) : []);
  listEl.innerHTML = karats.map((k) => {
    const isCustom = customSet.has(k);
    const mqPrice = getMithqalPriceByKarat(k);
    return `
      <div class="flex items-center gap-1">
        <button type="button" onclick="selectLuxuryKaratValue('${escapeHtml(k)}', 'عيار ${escapeHtml(k)}')" class="flex-1 bg-darkbg/90 border ${isCustom ? 'border-cyan-400/50 text-cyan-200' : 'border-gold/40 text-gold'} hover:border-gold p-2.5 rounded-2xl font-bold flex items-center justify-between transition cursor-pointer">
          <span class="flex items-center gap-1.5"><i class="fa-solid ${isCustom ? 'fa-wand-magic-sparkles text-cyan-300' : 'fa-crown text-amber-300'} text-xs"></i> عيار ${escapeHtml(k)}</span>
          <span class="text-[10px] bg-gold/15 text-amber-200 px-2 py-0.5 rounded-full font-mono">${k}K</span>
        </button>
        ${isCustom ? `<button type="button" onclick="deleteCustomSystemKarat('${escapeHtml(k)}')" title="حذف العيار المخصص" class="bg-rose-500/20 border border-rose-500/40 text-rose-300 px-2.5 py-2.5 rounded-xl font-black text-xs cursor-pointer">×</button>` : ''}
      </div>
    `;
  }).join('');
}

function addCustomSystemKarat() {
  const inp = document.getElementById('custom-karat-input');
  const num = Number(inp?.value);
  if (!Number.isFinite(num) || num <= 0 || num > 24) {
    showToast('أدخل رقم عيار صحيح بين 1 و 24 (مثلاً: 15)', 'warning');
    return;
  }
  const kStr = String(num);
  if (!Array.isArray(tenantDb.customKarats)) tenantDb.customKarats = [];
  if (!PERMANENT_KARATS.includes(kStr) && !tenantDb.customKarats.includes(kStr)) {
    tenantDb.customKarats.push(kStr);
  }
  if (!tenantDb.prices.customMithqals || typeof tenantDb.prices.customMithqals !== 'object') {
    tenantDb.prices.customMithqals = {};
  }
  if (!PERMANENT_KARATS.includes(kStr) && !tenantDb.prices.customMithqals[kStr]) {
    const m24 = Math.max(1, Number(tenantDb?.prices?.m24) || DEFAULT_PRICES.m24);
    tenantDb.prices.customMithqals[kStr] = Math.round(m24 * (num / 24));
  }
  saveTenantDb(true);
  if (inp) inp.value = '';
  renderLuxuryKaratPickerList();
  selectLuxuryKaratValue(kStr, `عيار ${kStr}`);
  renderAll();
  showToast(`تمت إضافة عيار ${kStr} وتحديث الأسعار والمخزن والمعرض تلقائياً`, 'success');
}

function deleteCustomSystemKarat(kStr) {
  if (Array.isArray(tenantDb.customKarats)) {
    tenantDb.customKarats = tenantDb.customKarats.filter((k) => String(k) !== String(kStr));
  }
  if (tenantDb?.prices?.customMithqals) {
    delete tenantDb.prices.customMithqals[String(kStr)];
  }
  saveTenantDb(true);
  renderLuxuryKaratPickerList();
  renderAll();
  showToast(`تم حذف العيار المخصص ${kStr} من السستم`, 'info');
}

function openLuxuryKaratPicker(inputId, labelId, onSelectFn) {
  activeKaratPickerTarget = { inputId, labelId, onSelectFn: onSelectFn || null };
  renderLuxuryKaratPickerList();
  document.getElementById('luxury-karat-picker-modal')?.classList.remove('hidden');
}

function selectLuxuryKaratValue(val, label) {
  const { inputId, labelId, onSelectFn } = activeKaratPickerTarget;
  const inp = document.getElementById(inputId);
  const lbl = document.getElementById(labelId);
  if (inp) inp.value = String(val);
  if (lbl) lbl.textContent = String(label);
  closeLuxuryKaratPickerModal();
  if (inputId === 'scrap-karat') {
    const mqInp = document.getElementById('scrap-mithqal-price');
    if (mqInp) { mqInp.dataset.manual = ''; mqInp.value = String(getMithqalPriceByKarat(val)); }
    updateScrapPreview();
  }
  if (onSelectFn && typeof window[onSelectFn] === 'function') {
    window[onSelectFn]();
  }
}

function closeLuxuryKaratPickerModal() {
  document.getElementById('luxury-karat-picker-modal')?.classList.add('hidden');
}

function openLuxuryTransferMethodModal() {
  document.getElementById('luxury-transfer-method-modal')?.classList.remove('hidden');
}

function closeLuxuryTransferMethodModal() {
  document.getElementById('luxury-transfer-method-modal')?.classList.add('hidden');
}

function selectLuxuryTransferMethod(val, label) {
  const inp = document.getElementById('sup-pay-method');
  const lbl = document.getElementById('selected-transfer-method-label');
  if (inp) inp.value = val;
  if (lbl) lbl.textContent = label;
  closeLuxuryTransferMethodModal();
}

function previewSupportReceipt(ev) {
  const file = ev.target?.files?.[0];
  const img = document.getElementById('sup-receipt-preview');
  if (!file || !img) return;
  const r = new FileReader();
  r.onload = (e) => {
    img.src = String(e.target?.result || '');
    img.classList.remove('hidden');
  };
  r.readAsDataURL(file);
}

function submitSupportTransfer() {
  if (!currentTenant) return;
  const method = String(document.getElementById('sup-pay-method')?.value || 'رسالة عامة / استفسار للإدارة');
  const ref = String(document.getElementById('sup-trans-ref')?.value || '').trim();
  const msg = String(document.getElementById('sup-message')?.value || '').trim();
  const imgSrc = document.getElementById('sup-receipt-preview')?.src || '';

  if (!msg && !ref && !imgSrc) {
    showToast('اكتب رسالة أو رقم مرجع أو أرفق صورة', 'warning');
    return;
  }

  const ticket = {
    id: getNextSequentialDocCode('TKT'),
    tenant: currentTenant,
    method,
    ref,
    msg,
    message: msg,
    receipt: imgSrc.startsWith('data:') ? imgSrc : '',
    status: 'pending',
    time: new Date().toISOString()
  };

  tenantDb.tickets.unshift(ticket);
  const globalList = readGlobalSupportTickets();
  globalList.unshift(ticket);
  writeGlobalSupportTickets(globalList);

  if (document.getElementById('sup-trans-ref')) document.getElementById('sup-trans-ref').value = '';
  if (document.getElementById('sup-message')) document.getElementById('sup-message').value = '';
  if (document.getElementById('sup-receipt-img')) document.getElementById('sup-receipt-img').value = '';
  const prev = document.getElementById('sup-receipt-preview');
  if (prev) { prev.src = ''; prev.classList.add('hidden'); }

  saveTenantDb(true);
  renderSupportSection();
  showToast('تم إرسال الرسالة بنجاح', 'success');
}

function renderSupportSection() {
  const badge = document.getElementById('sup-tenant-badge');
  if (badge) badge.textContent = currentTenant || '--';

  const contactInfo = typeof CORE.getContactInfo === 'function' ? CORE.getContactInfo() : null;
  const privileged = isCurrentUserAdminPrivileged();
  const adminCard = document.getElementById('support-admin-info-card');
  if (adminCard) adminCard.classList.toggle('hidden', !privileged);

  if (privileged && contactInfo) {
    const masterEl = document.getElementById('support-master-number');
    const waNumEl = document.getElementById('support-whatsapp-number');
    if (masterEl) masterEl.textContent = contactInfo.masterCardNumber || '--';
    if (waNumEl) waNumEl.textContent = contactInfo.supportPhone || '--';
  }

  const waBtn = document.getElementById('sup-whatsapp-btn');
  if (waBtn) {
    const supportWa = (contactInfo && contactInfo.whatsappNumber) || '';
    if (supportWa) {
      waBtn.href = `https://wa.me/${encodeURIComponent(supportWa)}?text=${encodeURIComponent(`مرحباً، طلب دعم لحساب: ${currentTenant || 'ENKIMOR'}`)}`;
      waBtn.classList.remove('hidden');
    } else {
      waBtn.classList.add('hidden');
    }
  }

  const listEl = document.getElementById('support-tickets-list');
  if (listEl) {
    const tickets = tenantDb.tickets || [];
    listEl.innerHTML = tickets.length
      ? tickets.map((t) => `<div class="bg-darkbg p-3 rounded-2xl border border-slate-800 text-xs flex justify-between gap-2"><div><strong class="text-gold">${escapeHtml(t.method || 'رسالة')}</strong><p class="text-slate-300 mt-0.5">${escapeHtml(t.message || t.msg || '')}</p>${t.adminReason ? `<p class="text-[11px] text-amber-300 mt-1">رد الإدارة: ${escapeHtml(t.adminReason)}</p>` : ''}</div><span class="text-[11px] font-bold text-amber-300">${escapeHtml(t.status || 'pending')}</span></div>`).join('')
      : '<p class="text-xs text-slate-500">لا توجد رسائل سابقة.</p>';
  }
}

function openResetSystemModal() {
  document.getElementById('reset-system-modal')?.classList.remove('hidden');
}

function closeResetSystemModal() {
  document.getElementById('reset-system-modal')?.classList.add('hidden');
}

function confirmSystemReset() {
  const opts = Array.from(document.querySelectorAll('.reset-opt:checked')).map((el) => el.value);
  if (!opts.length) {
    showToast('اختر عنصراً واحداً على الأقل للتصفير', 'warning');
    return;
  }
  opts.forEach((opt) => {
    if (opt === 'cash') { tenantDb.vault.cash = 0; tenantDb.cash = 0; }
    if (opt === 'usd') { tenantDb.vault.usd = 0; tenantDb.usd = 0; }
    if (opt === 'zain') { tenantDb.vault.zain = 0; tenantDb.zain = 0; }
    if (opt === 'making_profit') { tenantDb.vault.making_profit = 0; tenantDb.makingProfit = 0; }
    if (opt === 'inventory') tenantDb.inventory = [];
    if (opt === 'debts') tenantDb.debts = [];
    if (opt === 'logs') tenantDb.logs = [];
  });
  saveTenantDb(true);
  renderAll();
  closeResetSystemModal();
  showToast('تم تنفيذ التصفير المحدد', 'success');
}

function openDailyProfitResetModal() {
  document.getElementById('daily-profit-reset-modal')?.classList.remove('hidden');
}

function closeDailyProfitResetModal() {
  document.getElementById('daily-profit-reset-modal')?.classList.add('hidden');
}

function confirmDailyProfitReset() {
  const resetProfit = Boolean(document.getElementById('dpr-opt-profit')?.checked);
  const resetCash = Boolean(document.getElementById('dpr-opt-cash')?.checked);
  const resetUsd = Boolean(document.getElementById('dpr-opt-usd')?.checked);
  const resetZain = Boolean(document.getElementById('dpr-opt-zain')?.checked);

  if (!resetProfit && !resetCash && !resetUsd && !resetZain) {
    showToast('اختر خياراً واحداً على الأقل للتصفية', 'warning');
    return;
  }

  if (resetProfit) {
    tenantDb.vault.making_profit = 0;
    tenantDb.vault.lastProfitResetAt = new Date().toISOString();
    (tenantDb.logs || []).forEach((l) => {
      if (l && l.type === 'عملية بيع') l.profitReset = true;
    });
  }
  if (resetCash) tenantDb.vault.cash = 0;
  if (resetUsd) tenantDb.vault.usd = 0;
  if (resetZain) tenantDb.vault.zain = 0;

  if (typeof appendAuditLog === 'function') {
    const parts = [];
    if (resetProfit) parts.push('أرباح الصياغة اليومية');
    if (resetCash) parts.push('صندوق الكاش');
    if (resetUsd) parts.push('صندوق الدولار');
    if (resetZain) parts.push('زين كاش/الماستر');
    appendAuditLog('تصفية أرباح/أموال اليوم', `تم تصفير: ${parts.join('، ')}`);
  }

  saveTenantDb(true);
  renderAll();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
  if (typeof filterLogs === 'function') filterLogs();
  closeDailyProfitResetModal();
  showToast('تمت التصفية بنجاح وتصفير العداد ✅', 'success');
}

function openReturnModal() {
  const badge = document.getElementById('return-modal-user-badge');
  const activeUser = `${currentTenant || 'ENKIMOR'}${tenantDb?.storeSettings?.name ? ' • ' + tenantDb.storeSettings.name : ''}`;
  if (badge) badge.textContent = `المستخدم: ${activeUser}`;
  const searchInp = document.getElementById('return-invoice-search');
  if (searchInp) searchInp.value = '';
  const codeInp = document.getElementById('return-invoice-code');
  if (codeInp) codeInp.value = '';
  renderReturnInvoiceCards();
  document.getElementById('return-modal')?.classList.remove('hidden');
}

function renderReturnInvoiceCards() {
  const container = document.getElementById('return-invoice-cards-list');
  if (!container) return;
  const q = String(document.getElementById('return-invoice-search')?.value || '').trim().toLowerCase();
  const selectedCode = String(document.getElementById('return-invoice-code')?.value || '').trim().toUpperCase();
  const sales = (tenantDb.logs || [])
    .filter((l) => l && l.type === 'عملية بيع' && String(l.id || '').trim() !== '')
    .filter((s) => {
      if (!q) return true;
      return String(s.id || '').toLowerCase().includes(q)
        || String(s.customer || '').toLowerCase().includes(q)
        || String(s.details || '').toLowerCase().includes(q);
    })
    .slice(0, q ? 100 : 60);

  if (!sales.length) {
    container.innerHTML = `<div class="p-5 rounded-2xl bg-darkbg/70 border border-slate-800 text-center text-slate-400">لا توجد فواتير مبيعات مطابقة حالياً</div>`;
    return;
  }

  container.innerHTML = sales.map((s) => {
    const code = String(s.id || '').trim().toUpperCase();
    const isSel = selectedCode && selectedCode === code;
    const dStr = s.date ? new Date(s.date).toLocaleString('ar-IQ', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const itemsSummary = Array.isArray(s.items) && s.items.length
      ? `${s.items.slice(0, 2).map((it) => escapeHtml(it.name || 'قطعة')).join('، ')}${s.items.length > 2 ? ` (+${s.items.length - 2})` : ''}`
      : (s.details ? escapeHtml(String(s.details).slice(0, 45)) : 'فاتورة مبيعات');
    return `
      <button type="button" data-ret-code="${escapeHtml(code)}" onclick="selectReturnInvoiceCard('${escapeHtml(code)}')" class="w-full text-right p-3 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${isSel ? 'bg-rose-500/15 border-rose-400 shadow-lg' : 'bg-darkbg/85 border-slate-800 hover:border-gold/50'}">
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono font-black text-gold bg-gold/10 border border-gold/30 px-2 py-0.5 rounded-lg text-[11px]">${escapeHtml(code)}</span>
            <span class="font-bold text-slate-100 truncate">${escapeHtml(s.customer || 'زبون نقدي')}</span>
          </div>
          <div class="text-[11px] text-slate-400 truncate">${itemsSummary}${dStr ? ` • ${escapeHtml(dStr)}` : ''}</div>
        </div>
        <div class="text-left shrink-0">
          <div class="font-black text-emerald-300 text-xs">${formatIQD(s.totalIqd || 0)}</div>
          <div class="text-[10px] ${isSel ? 'text-rose-300 font-bold' : 'text-slate-500'}">${isSel ? 'محددة للإرجاع ✓' : 'اضغط للاختيار'}</div>
        </div>
      </button>`;
  }).join('');
}

function selectReturnInvoiceCard(code) {
  const inp = document.getElementById('return-invoice-code');
  if (inp) inp.value = String(code || '').trim().toUpperCase();
  renderReturnInvoiceCards();
}

function highlightSelectedReturnCard(val) {
  renderReturnInvoiceCards();
}

function onReturnInvoiceSelectChange(val) {
  selectReturnInvoiceCard(val);
}

function closeReturnModal() {
  document.getElementById('return-modal')?.classList.add('hidden');
}

function confirmReturnInvoice() {
  const code = String(document.getElementById('return-invoice-code')?.value || document.getElementById('return-invoice-select')?.value || '').trim().toUpperCase();
  if (!code) {
    showToast('أدخل أو اختر رمز الفاتورة', 'warning');
    return;
  }
  const target = (tenantDb.logs || []).find((l) => String(l.id || '').toUpperCase() === code && l.type === 'عملية بيع');
  if (!target) {
    showToast('لم يتم العثور على فاتورة بيع بهذا الرمز', 'error');
    return;
  }
  (target.items || []).forEach((sold) => {
    const invItem = (tenantDb.inventory || []).find((it) => it.name === sold.name && String(it.karat) === String(sold.karat));
    if (invItem) {
      invItem.qty = (Number(invItem.qty) || 0) + (Number(sold.qty) || 1);
    } else {
      tenantDb.inventory = tenantDb.inventory || [];
      tenantDb.inventory.unshift({
        name: sold.name || 'قطعة مرجعة',
        karat: String(sold.karat || '21'),
        weight: Number(sold.weight) || 0,
        qty: Number(sold.qty) || 1,
        makingType: 'per_gram',
        makingVal: Number(sold.makingPerGram) || 0,
        condition: 'new',
        publish: true,
        barcode: sold.barcode || ''
      });
    }
  });
  tenantDb.vault.cash = (Number(tenantDb.vault.cash) || 0) - (Number(target.totalIqd) || 0);
  tenantDb.vault.making_profit = (Number(tenantDb.vault.making_profit) || 0) - (Number(target.makingProfit) || 0);
  const custLabel = target.customer || 'زبون نقدي';
  const userLabel = currentTenant || 'ENKIMOR';
  tenantDb.logs.unshift({
    id: getNextSequentialDocCode('RET'),
    date: new Date().toISOString(),
    type: 'إرجاع فاتورة',
    customer: custLabel,
    returnedBy: userLabel,
    details: `إرجاع الفاتورة ${code} (الزبون: ${custLabel} • بواسطة: ${userLabel})`,
    totalIqd: -(Number(target.totalIqd) || 0)
  });
  if (typeof appendAuditLog === 'function') {
    appendAuditLog('إرجاع فاتورة', `الفاتورة ${code} للزبون ${custLabel} بواسطة ${userLabel}`);
  }
  if (document.getElementById('return-invoice-code')) document.getElementById('return-invoice-code').value = '';
  saveTenantDb(true);
  renderAll();
  closeReturnModal();
  showToast(`تم إرجاع الفاتورة ${code} بنجاح`, 'success');
}

function closeFullImageZoom() {
  document.getElementById('full-image-zoom-modal')?.classList.add('hidden');
}

function openLuxuryItemModal() {
  renderModalInventoryList();
  document.getElementById('item-modal')?.classList.remove('hidden');
}

function closeLuxuryItemModal() {
  document.getElementById('item-modal')?.classList.add('hidden');
}

function renderModalInventoryList() {
  const box = document.getElementById('modal-inventory-list');
  if (!box) return;
  const q = String(document.getElementById('modal-item-search')?.value || '').trim().toLowerCase();
  const rows = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if ((Number(item.qty) || 0) <= 0) return false;
    if (!q) return true;
    return String(item.name || '').toLowerCase().includes(q) || String(item.barcode_id || '').toLowerCase().includes(q);
  });
  box.innerHTML = rows.length
    ? rows.map(({ item, idx }) => {
        const p = computePiecePricing(item);
        return `<div class="bg-darkbg p-3 rounded-2xl border border-slate-800 flex items-center justify-between gap-2"><div><strong class="text-gold block">${escapeHtml(item.name)}</strong><span class="text-slate-400">${escapeHtml(item.karat)}K • ${item.weight} غ • متوفر: ${item.qty}</span></div><div class="flex items-center gap-2"><span class="text-emerald-400 font-bold">${formatIQD(p.totalIqd)}</span><button type="button" onclick="addToCart(${idx}); closeLuxuryItemModal();" class="gold-gradient text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer">إضافة</button></div></div>`;
      }).join('')
    : '<p class="text-center text-slate-500 p-4">لا توجد قطع متوفرة.</p>';
}

function openLuxuryPreviewModal() {
  renderLuxuryPreviewList();
  document.getElementById('luxury-preview-modal')?.classList.remove('hidden');
}

function closeLuxuryPreviewModal() {
  document.getElementById('luxury-preview-modal')?.classList.add('hidden');
}

function renderLuxuryPreviewList() {
  const box = document.getElementById('luxury-preview-list');
  if (!box) return;
  const q = String(document.getElementById('luxury-preview-search')?.value || '').trim().toLowerCase();
  const posDept = document.getElementById('pos-category-mode')?.value || 'gold';
  const rows = (tenantDb.inventory || []).map((item, idx) => ({ item, idx })).filter(({ item }) => {
    if (Number(item.qty || 0) <= 0) return false;
    if (typeof matchesPosDepartmentCategory === 'function' && !matchesPosDepartmentCategory(item, posDept)) return false;
    if (!q) return true;
    return String(item.name || '').toLowerCase().includes(q) || String(item.karat || '').toLowerCase().includes(q) || String(item.barcode_id || item.code || '').toLowerCase().includes(q);
  });
  box.innerHTML = rows.map(({ item, idx }) => `<button type="button" onclick="selectPreviewPiece(${idx})" class="w-full text-right bg-darkbg hover:bg-cardbg border border-slate-800 hover:border-gold p-3 rounded-2xl flex items-center justify-between"><span class="font-bold text-gold">${escapeHtml(item.name)}</span><span class="text-slate-300">${escapeHtml(item.karat)}K • ${item.weight} غ</span></button>`).join('');
}

function selectPreviewPiece(idx) {
  const item = tenantDb.inventory[idx];
  if (!item) return;
  document.getElementById('selected-preview-index').value = String(idx);
  document.getElementById('selected-preview-label').innerHTML = `<i class="fa-solid fa-gem text-gold"></i> ${escapeHtml(item.name)} (${escapeHtml(item.karat)}K - ${item.weight} غ)`;
  closeLuxuryPreviewModal();
  updatePosPreview();
}

function openSystemCurrencyModal() {
  document.getElementById('system-currency-modal')?.classList.remove('hidden');
}

function closeSystemCurrencyModal() {
  document.getElementById('system-currency-modal')?.classList.add('hidden');
}

function chooseSystemCurrency(mode) {
  currencyMode = mode === 'usd' ? 'usd' : 'iqd';
  const lbl = document.getElementById('currency-mode-text');
  if (lbl) lbl.textContent = currencyMode === 'usd' ? 'دولار ($)' : 'عراقي (ورق ودينار)';
  closeSystemCurrencyModal();
  renderCart();
}

function openSystemInvoiceTypeModal() {
  document.getElementById('system-invoice-type-modal')?.classList.remove('hidden');
}

function closeSystemInvoiceTypeModal() {
  document.getElementById('system-invoice-type-modal')?.classList.add('hidden');
}

function chooseSystemInvoiceType(type) {
  invoiceType = type === 'market' ? 'market' : 'aramky';
  const lbl = document.getElementById('invoice-type-text');
  if (lbl) lbl.textContent = invoiceType === 'market' ? 'فاتورة صياغ / سوق' : 'فاتورة ENKIMOR';
  closeSystemInvoiceTypeModal();
}

function openLuxuryMithqalFilterModal() {
  document.getElementById('luxury-mithqal-filter-modal')?.classList.remove('hidden');
}

function closeLuxuryMithqalFilterModal() {
  document.getElementById('luxury-mithqal-filter-modal')?.classList.add('hidden');
}

function selectLuxuryMithqalFilter(val, label) {
  if (document.getElementById('mithqal-audit-karat')) document.getElementById('mithqal-audit-karat').value = val;
  if (document.getElementById('selected-mithqal-filter-label')) document.getElementById('selected-mithqal-filter-label').textContent = label;
  closeLuxuryMithqalFilterModal();
  renderMithqalMakingAudit();
}

function openLuxuryMithqalTestModal() {
  syncTestMithqalDefault();
  calculateLuxuryMithqalTest();
  document.getElementById('luxury-mithqal-test-modal')?.classList.remove('hidden');
}

function closeLuxuryMithqalTestModal() {
  document.getElementById('luxury-mithqal-test-modal')?.classList.add('hidden');
}

function syncTestMithqalDefault() {
  const k = String(document.getElementById('test-mq-karat')?.value || '21');
  const pInp = document.getElementById('test-mq-price');
  if (pInp) pInp.value = String(getMithqalPriceByKarat(k));
}

function syncAndCalcTestMithqal() {
  syncTestMithqalDefault();
  calculateLuxuryMithqalTest();
}

function calculateLuxuryMithqalTest() {
  const mqPrice = Math.max(0, Number(document.getElementById('test-mq-price')?.value) || 0);
  const weight = Math.max(0, Number(document.getElementById('test-mq-weight')?.value) || 0);
  const gramAdj = Number(document.getElementById('test-mq-gram-adj')?.value) || 0;
  const baseGram = mqPrice / MITHQAL_GRAMS;
  const adjGram = Math.max(0, baseGram + gramAdj);
  const mqCount = weight / MITHQAL_GRAMS;
  const totalAdj = Math.round(weight * gramAdj);
  const grandTotal = Math.round(weight * adjGram);

  if (document.getElementById('test-mq-base-gram')) document.getElementById('test-mq-base-gram').textContent = formatIQD(baseGram);
  if (document.getElementById('test-mq-adj-gram')) document.getElementById('test-mq-adj-gram').textContent = formatIQD(adjGram);
  if (document.getElementById('test-mq-count')) document.getElementById('test-mq-count').textContent = `${mqCount.toFixed(2)} مثقال`;
  if (document.getElementById('test-mq-total-adj')) document.getElementById('test-mq-total-adj').textContent = formatIQD(totalAdj);
  if (document.getElementById('test-mq-grand-total')) document.getElementById('test-mq-grand-total').textContent = formatIQD(grandTotal);
}

function applyTestMithqalToAudit() {
  const mqPrice = Math.max(0, Number(document.getElementById('test-mq-price')?.value) || 0);
  const k = String(document.getElementById('test-mq-karat')?.value || '21');
  if (document.getElementById('mithqal-audit-custom-price')) document.getElementById('mithqal-audit-custom-price').value = String(mqPrice || '');
  selectLuxuryMithqalFilter(k, `مثقال عيار ${k}`);
  closeLuxuryMithqalTestModal();
}

function renderMithqalMakingAudit() {
  const karatFilter = String(document.getElementById('mithqal-audit-karat')?.value || 'all');
  const tbody = document.getElementById('mithqal-audit-tbody');
  let soldCount = 0;
  let soldWeight = 0;
  let totalMaking = 0;
  const rows = [];

  (tenantDb.logs || []).filter((l) => l.type === 'عملية بيع' && !l.profitReset && isLogInSelectedPeriod(l)).forEach((log) => {
    (log.items || []).forEach((it) => {
      const k = String(it.karat || '21');
      if (karatFilter !== 'all' && k !== karatFilter) return;
      const w = Number(it.weight) || 0;
      const mq = w / MITHQAL_GRAMS;
      const mk = Number(it.makingProfit) || 0;
      const mqMaking = mq > 0 ? Math.round(mk / mq) : 0;
      soldCount += Number(it.qty) || 1;
      soldWeight += w;
      totalMaking += mk;
      rows.push(`<tr><td class="p-2.5">${escapeHtml(it.name || log.id)}</td><td class="p-2.5">${k}K</td><td class="p-2.5">${w} غ</td><td class="p-2.5">${mq.toFixed(2)}</td><td class="p-2.5">${formatIQD(mqMaking)}</td><td class="p-2.5 text-emerald-400 font-bold">${formatIQD(mk)}</td></tr>`);
    });
  });

  if (document.getElementById('audit-sold-count')) document.getElementById('audit-sold-count').textContent = String(soldCount);
  if (document.getElementById('audit-sold-weight')) document.getElementById('audit-sold-weight').textContent = `${soldWeight.toFixed(2)} غ (${(soldWeight / MITHQAL_GRAMS).toFixed(2)} مثقال)`;
  if (document.getElementById('audit-making-total')) document.getElementById('audit-making-total').textContent = formatIQD(totalMaking);
  if (document.getElementById('audit-making-per-mithqal')) {
    const customMq = Number(document.getElementById('mithqal-audit-custom-price')?.value) || 0;
    const totalMq = soldWeight / MITHQAL_GRAMS;
    document.getElementById('audit-making-per-mithqal').textContent = formatIQD(customMq > 0 ? customMq : (totalMq > 0 ? Math.round(totalMaking / totalMq) : 0));
  }
  if (tbody) tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="6" class="p-4 text-center text-slate-500">لا توجد بيانات مبيعات مطابقة.</td></tr>';
}

function setDayFilter(dayLabel) {
  currentDayFilter = dayLabel;
  customDateFilter = '';
  if (document.getElementById('search-date')) document.getElementById('search-date').value = '';
  document.querySelectorAll('.day-filter-btn').forEach((btn) => {
    const active = btn.id === `day-btn-${dayLabel}`;
    btn.className = active ? 'day-filter-btn bg-gold text-darkbg font-bold px-3 py-1.5 rounded-xl' : 'day-filter-btn bg-cardbg text-slate-300 border border-slate-700 px-3 py-1.5 rounded-xl';
  });
  filterLogs();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}

function setCustomDateFilter() {
  customDateFilter = String(document.getElementById('search-date')?.value || '').trim();
  if (customDateFilter) currentDayFilter = 'مخصص';
  filterLogs();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}

function switchLogCategory(cat) {
  currentLogCategory = cat;
  document.querySelectorAll('.cat-btn').forEach((btn) => {
    const active = btn.id === `log-cat-${cat}`;
    btn.className = active ? 'cat-btn bg-gold text-darkbg px-3.5 py-1.5 rounded-xl font-bold' : 'cat-btn bg-darkbg text-slate-300 px-3.5 py-1.5 rounded-xl border border-slate-700';
  });
  filterLogs();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}

function applyManualYmdFilter() {
  if (document.getElementById('search-date')) document.getElementById('search-date').value = '';
  customDateFilter = '';
  filterLogs();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}

function clearManualYmdFilter() {
  ['search-date', 'log-filter-year', 'log-filter-month', 'log-filter-day'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  customDateFilter = '';
  filterLogs();
  if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}

function isLogInSelectedPeriod(log) {
  const ts = Date.parse(log.date || '') || Date.now();
  const dObj = new Date(ts);
  const fy = String(document.getElementById('log-filter-year')?.value || '').trim();
  const fm = String(document.getElementById('log-filter-month')?.value || '').trim();
  const fd = String(document.getElementById('log-filter-day')?.value || '').trim();
  if (fy || fm || fd) {
    if (fy && String(dObj.getFullYear()) !== fy) return false;
    if (fm && String(dObj.getMonth() + 1) !== String(parseInt(fm, 10))) return false;
    if (fd && String(dObj.getDate()) !== String(parseInt(fd, 10))) return false;
    return true;
  }
  if (customDateFilter) {
    return dObj.toISOString().slice(0, 10) === customDateFilter;
  }
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (currentDayFilter === 'اليوم') return ts >= startOfToday;
  if (currentDayFilter === 'البارحة') return ts >= startOfToday - 86400000 && ts < startOfToday;
  if (currentDayFilter === 'الأسبوع') return ts >= startOfToday - 7 * 86400000;
  if (currentDayFilter === 'الشهر') return ts >= startOfToday - 30 * 86400000;
  return true;
}

function filterLogs() {
  const q = String(document.getElementById('search-input')?.value || '').trim().toLowerCase();
  const tbody = document.getElementById('logs-table-body');
  const periodLogs = (tenantDb.logs || []).filter(isLogInSelectedPeriod);

  let salesSum = 0, profitSum = 0, scrapSum = 0, expSum = 0;
  periodLogs.forEach((l) => {
    if (l.type === 'عملية بيع') {
      salesSum += Number(l.totalIqd) || 0;
      if (!l.profitReset) profitSum += Number(l.makingProfit) || 0;
    } else if (l.type === 'شراء كسر') {
      scrapSum += Math.abs(Number(l.totalIqd) || 0);
    } else if (l.type === 'صرف مصروف') {
      expSum += Math.abs(Number(l.totalIqd) || 0);
    }
  });

  if (document.getElementById('period-sales-total')) document.getElementById('period-sales-total').textContent = formatIQD(salesSum);
  if (document.getElementById('period-profit-total')) document.getElementById('period-profit-total').textContent = formatIQD(profitSum);
  if (document.getElementById('period-scrap-total')) document.getElementById('period-scrap-total').textContent = formatIQD(scrapSum);
  if (document.getElementById('period-exp-total')) document.getElementById('period-exp-total').textContent = formatIQD(expSum);

  const visible = periodLogs.filter((l) => {
    if (currentLogCategory !== 'all' && l.type !== currentLogCategory) return false;
    if (!q) return true;
    return `${l.id || ''} ${l.type || ''} ${l.customer || ''} ${l.details || ''}`.toLowerCase().includes(q);
  });

  if (!tbody) return;
  tbody.innerHTML = visible.length
    ? visible.map((l) => `<tr><td class="p-3 font-mono text-[11px] text-slate-400">${escapeHtml(l.date && !isNaN(Date.parse(l.date)) ? new Date(l.date).toLocaleDateString('ar-IQ') : '—')}</td><td class="p-3 font-mono text-gold">${escapeHtml(l.id || '')}</td><td class="p-3 font-bold">${escapeHtml(l.type || '')}</td><td class="p-3 text-slate-200">${escapeHtml(l.details || l.customer || '')}</td><td class="p-3 font-bold text-emerald-400">${formatIQD(l.totalIqd || 0)}</td></tr>`).join('')
    : '<tr><td colspan="5" class="p-4 text-center text-slate-500">لا توجد سجلات مطابقة.</td></tr>';
}

function exportLogsToExcel() {
  const rows = [['التاريخ', 'الرمز', 'النوع', 'التفاصيل', 'المبلغ']];
  (tenantDb.logs || []).forEach((l) => rows.push([l.date || '', l.id || '', l.type || '', l.details || l.customer || '', String(l.totalIqd || 0)]));
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ARAMKY_Logs_${currentTenant || 'export'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function handleGlobalZeroKey(ev) {
  if (ev.altKey && ev.key === '0') {
    ev.preventDefault();
    openResetSystemModal();
  }
}

function cycleSystemLanguage() {
  if (typeof I18N.cycleLanguage === 'function') {
    I18N.cycleLanguage();
    return;
  }
  const html = document.documentElement;
  const isAr = (html.getAttribute('lang') || 'ar') === 'ar';
  const nextLang = isAr ? 'en' : 'ar';
  html.setAttribute('lang', nextLang);
  html.setAttribute('dir', nextLang === 'ar' ? 'rtl' : 'ltr');
  const lbl = document.getElementById('i18n-lang-label');
  if (lbl) lbl.textContent = nextLang === 'ar' ? 'العربية (AR)' : 'English (EN)';
}

function installPWA() {
  const promptEvt = deferredPwaPrompt || window.__aramkyInstallPrompt;
  if (promptEvt && typeof promptEvt.prompt === 'function') {
    promptEvt.prompt();
    if (promptEvt.userChoice && typeof promptEvt.userChoice.finally === 'function') {
      promptEvt.userChoice.finally(() => {
        deferredPwaPrompt = null;
        window.__aramkyInstallPrompt = null;
      });
    }
  } else {
    const guide = document.getElementById('pwa-install-guide-modal');
    if (guide) {
      guide.style.zIndex = '999';
      guide.classList.remove('hidden');
    } else {
      showToast('لتثبيت التطبيق: اضغط على قائمة المتصفح (⋮) واختر إضافة إلى الشاشة الرئيسية', 'info');
    }
  }
}
window.installPWA = installPWA;
window.installAramkyPwa = installPWA;
(function ensurePwaBtnVisible() {
  const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const btn = document.getElementById('pwa-install-btn');
  if (btn) btn.classList.toggle('hidden', isStandalone);
})();

async function refreshAppAndClearCache() {
  try { saveTenantDb(navigator.onLine); } catch (_) {}
  try {
    if (!document.getElementById('aramky-refresh-loading-overlay')) {
      const ov = document.createElement('div');
      ov.id = 'aramky-refresh-loading-overlay';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(4,6,12,0.88);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#FDE68A;font-family:Cairo,sans-serif;';
      ov.innerHTML = '<div style="width:42px;height:42px;border:3px solid rgba(212,175,55,0.25);border-top-color:#D4AF37;border-radius:50%;animation:spin 0.8s linear infinite;"></div><div style="font-size:15px;font-weight:900;">جاري التحميل وتحديث النظام...</div><div style="font-size:11px;color:#94a3b8;">سيتم الحفاظ على باقتك المختارة تلقائياً</div>';
      document.body.appendChild(ov);
    }
  } catch (_) {}
  if (typeof showToast === 'function') {
    showToast(navigator.onLine ? 'جاري التحميل وجلب أحدث نسخة...' : 'جاري تحديث الواجهة محلياً...', 'info');
  }
  if (!navigator.onLine) {
    if (typeof renderAll === 'function') renderAll();
    setTimeout(() => { window.location.reload(); }, 250);
    return;
  }
  const cleanupPromise = (async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(async (reg) => {
          try {
            if (reg.waiting) reg.waiting.postMessage({ type: 'ARAMKY_SW_SKIP_WAITING' });
            await reg.update();
            await reg.unregister();
          } catch (_) {}
        }));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (_) {}
  })();
  await Promise.race([
    cleanupPromise,
    new Promise((resolve) => setTimeout(resolve, 1400))
  ]);
  const cleanUrl = window.location.href.split('#')[0].replace(/([?&])_r=\d+/, '$1').replace(/[?&]$/, '');
  const sep = cleanUrl.includes('?') ? '&' : '?';
  window.location.replace(`${cleanUrl}${sep}_r=${Date.now()}`);
}

function startRenderKeepAlive() {
  if (keepAliveIntervalId) {
    clearInterval(keepAliveIntervalId);
    keepAliveIntervalId = null;
  }
  const targetUrl = /^https?:$/i.test(window.location.protocol) ? window.location.origin : '';
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) return;

  const base = targetUrl.replace(/\/+$/, '');
  const ping = () => {
    if (!navigator.onLine || document.hidden) return;
    fetch(`${base}/api/health?_keepalive=${Date.now()}`, { method: 'GET', cache: 'no-store' }).catch(() => {
      fetch(`${base}/healthz?_keepalive=${Date.now()}`, { method: 'GET', mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    });
  };

  ping();
  keepAliveIntervalId = setInterval(ping, 4 * 60 * 1000);
}

function parsePublicStorefrontRoute() {
  const pathMatch = window.location.pathname.match(/^\/ENKIMOR\/(?:(mark|3d)\/)?([A-Za-z0-9_-]{4,128})$/i);
  if (pathMatch) {
    return {
      token: pathMatch[2],
      view: (pathMatch[1] || 'mark').toLowerCase() === '3d' ? '3d' : 'mark'
    };
  }
  const params = new URLSearchParams(window.location.search);
  const qToken = params.get('aramky');
  if (qToken) {
    return {
      token: qToken,
      view: (params.get('view') || 'mark').toLowerCase() === '3d' ? '3d' : 'mark'
    };
  }
  return null;
}

function renderAll() {
  if (typeof renderSilverInventorySummary === 'function') renderSilverInventorySummary();
  const basePlan = String(tenantDb?.active_plan || tenantDb?.activePlan || tenantDb?.meta?.plan || 'mark').trim().toLowerCase();
  if (tenantDb && tenantDb.meta) {
    tenantDb.meta.plan = basePlan;
    if (!tenantDb.meta.canSwitch) {
      tenantDb.meta.activeMode = basePlan;
    } else if (!tenantDb.meta.activeMode || (tenantDb.meta.activeMode === 'mark' && basePlan !== 'mark' && !tenantDb.meta._userPickedMode)) {
      tenantDb.meta.activeMode = basePlan;
    }
  }
  const rawMode = (!tenantDb?.meta?.canSwitch)
    ? basePlan
    : String(tenantDb?.meta?.activeMode || basePlan || 'mark').trim().toLowerCase();
  const mode = getEffectivePlanMode();
  const isStudio = mode === 'studio';
  const isAidel = rawMode === 'aidel';
  const isTraderElite = rawMode === 'trader_elite';
  const isTrader = rawMode === 'trader';
  const isQuality = rawMode === 'quality';
  const eliteBadge = document.getElementById('trd-elite-badge');
  if (eliteBadge) eliteBadge.classList.toggle('hidden', !isTraderElite);
  const bQual = document.getElementById('btn-mode-quality');
  if (bQual) bQual.className = isQuality ? 'bg-sky-400 text-slate-950 font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-sky-300 border border-sky-400/50 font-black px-4 py-2 rounded-xl cursor-pointer';
  const bElite = document.getElementById('btn-mode-trader-elite');
  if (bElite) bElite.className = isTraderElite ? 'bg-amber-400 text-slate-950 font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-amber-300 border border-amber-400/60 font-black px-4 py-2 rounded-xl cursor-pointer';
  document.body.classList.toggle('aramky-aidel-ipad', isAidel);
  const lockBtn = document.getElementById('btn-aidel-lock-screen');
  if (lockBtn) lockBtn.classList.toggle('hidden', !isAidel);
  const waxCard = document.getElementById('wax-goldsmith-card');
  if (waxCard) waxCard.classList.toggle('hidden', !isStudio);
  const hideMc = typeof CORE.getHideMastercardFlag === 'function' ? CORE.getHideMastercardFlag() : false;
  document.querySelectorAll('[data-mastercard-option="true"]').forEach((el) => el.classList.toggle('hidden', hideMc));

  syncAdminAccessElements();
  syncStudioGlobalRefs();
  applySavedUiPrefs();

  if (document.getElementById('header-store-name')) document.getElementById('header-store-name').textContent = tenantDb.storeSettings.name || tenantDb.meta.name || 'ENKIMOR';
  if (document.getElementById('header-store-logo')) document.getElementById('header-store-logo').src = tenantDb.storeSettings.logo || '/icon.png';
  if (document.getElementById('header-tenant-id')) document.getElementById('header-tenant-id').textContent = `REF: ${currentTenant || '--'}`;
  const planLabelsMap = {
    mark: 'باقة Mark (للصايغ فقط)',
    aidel: 'باقة ايدل',
    trader: 'باقة تاجر جملة',
    jewelry: '💎 باقة المجوهرات والألماس',
    quality: '✨ باقة كواليتي للذهب والمجوهرات',
    trader_elite: '👑 تاجر نخبة (Mark + المجوهرات + التاجر)',
    pro: 'ENKIMOR PRO',
    studio: 'وضع Studio 3D'
  };
  const _resolvedPlanLabel = planLabelsMap[rawMode] || planLabelsMap[basePlan] || 'باقة Mark';
  const _activeLblEl = document.getElementById('active-plan-mode-label');
  if (_activeLblEl) _activeLblEl.textContent = _resolvedPlanLabel;
  const _hdrBadgeEl = document.getElementById('header-active-plan-badge');
  if (_hdrBadgeEl) _hdrBadgeEl.textContent = _resolvedPlanLabel;
  const _sfModeBadgeEl = document.getElementById('sf-view-mode-badge');
  if (_sfModeBadgeEl) _sfModeBadgeEl.textContent = rawMode.toUpperCase();
  if (typeof syncPrimaryJewelerTabs === 'function') syncPrimaryJewelerTabs(activeMainTab, rawMode);
  if (typeof syncPosBarcodePlanVisibility === 'function') syncPosBarcodePlanVisibility(rawMode);
  const uSel = document.getElementById('unified-plan-select');
  if (uSel) {
    const canSw = Boolean(tenantDb?.can_switch || tenantDb?.meta?.canSwitch) || (typeof isCurrentUserAdminPrivileged === 'function' && isCurrentUserAdminPrivileged());
    if (!canSw) {
      uSel.innerHTML = `<option value="${escapeHtml(rawMode)}" class="bg-darkbg text-white">${escapeHtml(planLabelsMap[rawMode] || rawMode)}</option>`;
      uSel.disabled = true;
      uSel.classList.add('opacity-80', 'cursor-not-allowed');
    } else {
      if (uSel.options.length < 8) {
        uSel.innerHTML = Object.entries(planLabelsMap).map(([k, lbl]) => `<option value="${k}" class="bg-darkbg text-white">${lbl}</option>`).join('');
      }
      uSel.disabled = false;
      uSel.classList.remove('opacity-80', 'cursor-not-allowed');
    }
    uSel.value = rawMode;
    const pLbl = document.getElementById('unified-plan-picker-label');
    if (pLbl) pLbl.textContent = planLabelsMap[rawMode] || '⚜️ باقة Mark الفاخرة';
    const pBtn = document.getElementById('unified-plan-picker-btn');
    if (pBtn) {
      pBtn.classList.toggle('opacity-80', !canSw);
    }
  }
  const wPosBtn = document.getElementById('btn-pos-wholesale-mode');
  if (wPosBtn) {
    const allowPosWholesale = (rawMode === 'pro' || rawMode === 'trader' || rawMode === 'trader_elite') || (typeof isCurrentUserAdminPrivileged === 'function' && isCurrentUserAdminPrivileged());
    wPosBtn.classList.toggle('hidden', !allowPosWholesale);
    if (!allowPosWholesale && posWholesaleMode) {
      posWholesaleMode = false;
      invoiceGroupedMode = false;
    }
  }

  const bMark = document.getElementById('btn-mode-mark');
  const bStudio = document.getElementById('btn-mode-studio');
  if (bMark) bMark.className = (!isStudio && !isAidel && !isTrader) ? 'bg-gold text-darkbg font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-black px-4 py-2 rounded-xl cursor-pointer';
  const bAidel = document.getElementById('btn-mode-aidel');
  const bTrader = document.getElementById('btn-mode-trader');
  if (bTrader) bTrader.className = isTrader ? 'bg-emerald-500 text-darkbg font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-emerald-300 border border-emerald-500/40 font-black px-4 py-2 rounded-xl cursor-pointer';
  const isPro = rawMode === 'pro';
  const showTraderTab = isTrader || isTraderElite || isPro;
  const dashTrdCard = document.getElementById('dashboard-trader-karats-card');
  if (dashTrdCard) dashTrdCard.classList.toggle('hidden', !showTraderTab);
  const showJewelerTabs = !isTrader; // In pure Trader mode, hide retail jeweler tabs & dashboard
  const tabTrader = document.getElementById('btn-tab-trader');
  if (tabTrader) tabTrader.classList.toggle('hidden', !showTraderTab);
  ['btn-tab-dashboard', 'btn-tab-pos', 'btn-tab-scrap', 'btn-tab-inventory', 'btn-tab-store-settings', 'header-storefront-btn'].forEach((tid) => {
    const el = document.getElementById(tid);
    if (el) el.classList.toggle('hidden', !showJewelerTabs);
  });
  if (isTrader && ['dashboard', 'pos', 'scrap', 'inventory', 'store-settings', 'studio3d'].includes(activeMainTab)) {
    activeMainTab = 'trader';
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.add('hidden'));
    document.getElementById('tab-trader')?.classList.remove('hidden');
  }
  const bPro = document.getElementById('btn-mode-pro');
  if (bPro) bPro.className = isPro ? 'gold-gradient text-darkbg font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-gold border border-gold/50 font-black px-4 py-2 rounded-xl cursor-pointer';
  if (bAidel) bAidel.className = isAidel ? 'bg-cyan-500 text-darkbg font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-cyan-300 border border-cyan-500/40 font-black px-4 py-2 rounded-xl cursor-pointer';
  if (bStudio) bStudio.className = isStudio ? 'bg-amber-400 text-darkbg font-black px-4 py-2 rounded-xl shadow cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/40 font-black px-4 py-2 rounded-xl cursor-pointer';

  const markBar = document.getElementById('pos-mark-barcode-bar');
  const studioBar = document.getElementById('pos-studio-barcode-bar');
  if (markBar) markBar.classList.toggle('hidden', isStudio);
  if (studioBar) studioBar.classList.toggle('hidden', !isStudio);
  document.getElementById('btn-tab-studio3d')?.classList.toggle('hidden', !isStudio || isTrader);
  const scToggleBtn = document.getElementById('btn-pos-toggle-scrap-exchange');
  if (scToggleBtn) {
    scToggleBtn.classList.toggle('hidden', !isStudio);
    scToggleBtn.classList.toggle('flex', isStudio);
  }
  if (!isStudio) document.getElementById('pos-scrap-exchange-box')?.classList.add('hidden');

  if (typeof STUDIO.renderStudioToolbox === 'function') STUDIO.renderStudioToolbox();
  if (typeof renderTraderVaultSummary === 'function') renderTraderVaultSummary();

  const cash = Number(tenantDb.vault.cash) || 0;
  const usd = Number(tenantDb.vault.usd) || 0;
  const zain = Number(tenantDb.vault.zain) || 0;
  const profit = Number(tenantDb.vault.making_profit) || 0;
  const usdRate = Math.max(1, Number(tenantDb.prices.usd) || DEFAULT_PRICES.usd);
  const usdBreak = formatUSD100Breakdown(usd * (usdRate / 100), usdRate);

  const dashVaultSec = document.getElementById('dashboard-vault-section');
  const studioVaultSec = document.getElementById('studio-vault-section');
  const importCalcCard = document.getElementById('import-landed-cost-card');
  const showImportCalc = ['jewelry', 'quality', 'trader', 'trader_elite', 'pro', 'studio'].includes(rawMode);
  if (dashVaultSec) dashVaultSec.classList.toggle('hidden', isStudio);
  if (studioVaultSec) studioVaultSec.classList.toggle('hidden', !isStudio);
  if (importCalcCard) {
    importCalcCard.classList.remove('hidden');
    if (showImportCalc && typeof initImportCalcIfEmpty === 'function') initImportCalcIfEmpty();
  }

  const activePlanObj = (typeof LUXURY_PLAN_OPTIONS !== 'undefined' ? LUXURY_PLAN_OPTIONS : []).find((x) => x.id === rawMode);
  const pickerLbl = document.getElementById('unified-plan-picker-label');
  if (pickerLbl && activePlanObj) pickerLbl.textContent = activePlanObj.title;
  const planSelEl = document.getElementById('unified-plan-select');
  if (planSelEl && planSelEl.value !== rawMode) planSelEl.value = rawMode;

  const isJewelryOnly = rawMode === 'jewelry' || rawMode === 'quality';
  const isGoldOnlyPlan = ['mark', 'aidel', 'pro'].includes(rawMode);
  const posCatSwitcher = document.getElementById('pos-cat-switcher');
  if (posCatSwitcher) posCatSwitcher.classList.toggle('hidden', isGoldOnlyPlan);
  const invQuickCatBar = document.getElementById('inv-quick-cat-bar');
  if (invQuickCatBar) invQuickCatBar.classList.toggle('hidden', isGoldOnlyPlan);
  if (isGoldOnlyPlan) {
    const curPosCat = document.getElementById('pos-category-mode')?.value || 'gold';
    if (curPosCat !== 'gold' && typeof setPosCategoryMode === 'function') setPosCategoryMode('gold');
    const curInvCat = document.getElementById('inv-category')?.value || 'gold';
    if (curInvCat !== 'gold' && typeof setInvQuickCategory === 'function') setInvQuickCategory('gold');
  }
  const lblDashProfit = document.getElementById('lbl-dash-making-profit');
  if (lblDashProfit) lblDashProfit.textContent = isJewelryOnly ? 'صافي أرباح المبيعات' : 'صافي أرباح الصياغة';
  const lblStudioProfit = document.getElementById('lbl-studio-vault-profit');
  if (lblStudioProfit) lblStudioProfit.textContent = isJewelryOnly ? 'صافي أرباح المبيعات' : 'صافي أرباح الصياغة';
  document.querySelectorAll('#app-ticker [id^="ticker-g"]').forEach((el) => {
    const pill = el.closest('div');
    if (pill) pill.classList.toggle('hidden', isJewelryOnly);
  });
  document.querySelectorAll('[data-gold-debt-only="1"], [data-gold-only-ui="1"]').forEach((el) => {
    if (el.id === 'price-modal-karats-grid') {
      el.classList.remove('hidden');
      return;
    }
    el.classList.toggle('hidden', isJewelryOnly);
  });
  if (typeof updatePricesButtonLabel === 'function') updatePricesButtonLabel();
  const debtAmtInp = document.getElementById('debt-amount');
  if (debtAmtInp) {
    debtAmtInp.placeholder = isJewelryOnly
      ? 'المبلغ بالدينار العراقي (د.ع) أو الدولار ($)'
      : 'المبلغ (د.ع أو $) أو الوزن (غرام)';
  }
  const btnTabScrap = document.getElementById('btn-tab-scrap');
  if (btnTabScrap) btnTabScrap.classList.toggle('hidden', isTrader);
  ['pos-preview-gold-box-1', 'pos-preview-gold-box-2', 'pos-preview-gold-box-3', 'pos-preview-gold-box-4'].forEach((bid) => {
    const bel = document.getElementById(bid);
    if (bel) bel.classList.toggle('hidden', isJewelryOnly);
  });
  const btnPosGold = document.getElementById('btn-pos-cat-gold');
  if (btnPosGold) btnPosGold.classList.toggle('hidden', isJewelryOnly);
  ['btn-pos-cat-jewelry', 'btn-pos-cat-silver', 'btn-pos-cat-rosary', 'btn-pos-cat-watch'].forEach((bid) => {
    const bel = document.getElementById(bid);
    if (bel) bel.classList.toggle('hidden', isGoldOnlyPlan);
  });
  const btnInvGold = document.getElementById('btn-inv-quick-gold');
  if (btnInvGold) btnInvGold.classList.toggle('hidden', isJewelryOnly);
  ['btn-inv-quick-gold-diamond', 'btn-inv-quick-jewelry', 'btn-inv-quick-silver', 'btn-inv-quick-rosary', 'btn-inv-quick-watch'].forEach((bid) => {
    const bel = document.getElementById(bid);
    if (bel) bel.classList.toggle('hidden', isGoldOnlyPlan);
  });
  const btnPubGold = document.getElementById('pub-cat-gold');
  if (btnPubGold) btnPubGold.classList.remove('hidden');
  const btnSfGold = document.getElementById('sf-cat-gold');
  if (btnSfGold) btnSfGold.classList.toggle('hidden', isJewelryOnly);
  document.body.classList.toggle('aramky-jewelry-only', Boolean(isJewelryOnly));
  if (isJewelryOnly) {
    const curInvCatJ = document.getElementById('inv-category')?.value || 'gold';
    if (curInvCatJ === 'gold' && typeof setInvQuickCategory === 'function') setInvQuickCategory('gold_diamond');
  }
  if (isGoldOnlyPlan) {
    const curPosCatG = document.getElementById('pos-category-mode')?.value || 'gold';
    if (curPosCatG !== 'gold' && typeof setPosCategoryMode === 'function') setPosCategoryMode('gold');
    const curInvCatG = document.getElementById('inv-category')?.value || 'gold';
    if (curInvCatG !== 'gold' && typeof setInvQuickCategory === 'function') setInvQuickCategory('gold');
  }
  const btnCondNew = document.getElementById('btn-inv-cond-new');
  const btnCondUsed = document.getElementById('btn-inv-cond-used');
  if (btnCondNew) btnCondNew.textContent = isJewelryOnly ? 'قطعة جديدة' : 'الذهب جديد';
  if (btnCondUsed) btnCondUsed.textContent = isJewelryOnly ? 'قطعة مستخدمة' : 'الذهب مستخدم';
  const invKaratBtnEl = document.getElementById('inv-karat-btn');
  const curInvCategoryForJew = document.getElementById('inv-category')?.value || 'diamond';
  if (invKaratBtnEl && isJewelryOnly) {
    invKaratBtnEl.classList.toggle('hidden', curInvCategoryForJew !== 'gold_diamond');
    if (curInvCategoryForJew === 'gold_diamond') {
      const _kElJ = document.getElementById('inv-karat');
      const _curKJ = String((_kElJ && _kElJ.value) || '21').replace(/[^0-9]/g, '') || '21';
      if (_kElJ && !_kElJ.value) _kElJ.value = _curKJ;
      if (document.getElementById('inv-karat-label')) document.getElementById('inv-karat-label').textContent = `عيار ${_curKJ}`;
    }
  }
  if (isJewelryOnly) {
    const curPosCat = document.getElementById('pos-category-mode')?.value || 'gold';
    if (curPosCat === 'gold' && typeof setPosCategoryMode === 'function') setPosCategoryMode('jewelry');
    const curInvCat = document.getElementById('inv-category')?.value || 'gold';
    if (curInvCat === 'gold' && typeof setInvQuickCategory === 'function') setInvQuickCategory('diamond');
  }
  if (typeof renderDynamicKaratFilterBars === 'function') renderDynamicKaratFilterBars();
  if (typeof updateLivePosInvoicePreview === 'function') updateLivePosInvoicePreview();

  if (document.getElementById('dash-cash')) document.getElementById('dash-cash').textContent = formatIQD(cash);
  if (document.getElementById('dash-usd')) document.getElementById('dash-usd').textContent = `$${usd.toLocaleString('en-US')}`;
  if (document.getElementById('dash-usd-100-breakdown')) document.getElementById('dash-usd-100-breakdown').textContent = usdBreak.fullText;
  if (document.getElementById('dash-zain')) document.getElementById('dash-zain').textContent = formatIQD(zain);
  if (document.getElementById('dash-making-profit')) document.getElementById('dash-making-profit').textContent = formatIQD(profit);

  if (document.getElementById('studio-vault-cash')) document.getElementById('studio-vault-cash').textContent = formatIQD(cash);
  if (document.getElementById('studio-vault-usd')) document.getElementById('studio-vault-usd').textContent = `$${usd.toLocaleString('en-US')}`;
  if (document.getElementById('studio-vault-usd-100')) document.getElementById('studio-vault-usd-100').textContent = usdBreak.fullText;
  if (document.getElementById('studio-vault-zain')) document.getElementById('studio-vault-zain').textContent = formatIQD(zain);
  if (document.getElementById('studio-vault-profit')) document.getElementById('studio-vault-profit').textContent = formatIQD(profit);

  const p = tenantDb.prices || DEFAULT_PRICES;
  if (document.getElementById('ticker-usd')) document.getElementById('ticker-usd').textContent = Number(p.usd || DEFAULT_PRICES.usd).toLocaleString('en-US');
  if (document.getElementById('ticker-g24')) document.getElementById('ticker-g24').textContent = Number(p.m24 || DEFAULT_PRICES.m24).toLocaleString('en-US');
  if (document.getElementById('ticker-g22')) document.getElementById('ticker-g22').textContent = Number(p.m22 || DEFAULT_PRICES.m22).toLocaleString('en-US');
  if (document.getElementById('ticker-g21')) document.getElementById('ticker-g21').textContent = Number(p.m21 || DEFAULT_PRICES.m21).toLocaleString('en-US');
  if (document.getElementById('ticker-g18')) document.getElementById('ticker-g18').textContent = Number(p.m18 || DEFAULT_PRICES.m18).toLocaleString('en-US');
  if (document.getElementById('ticker-g9')) document.getElementById('ticker-g9').textContent = Number(p.m9 || DEFAULT_PRICES.m9).toLocaleString('en-US');
  if (document.getElementById('current-usd-rate')) document.getElementById('current-usd-rate').textContent = Number(p.usd || DEFAULT_PRICES.usd).toLocaleString('en-US');

  if (activeMainTab === 'inventory') {
    renderInventoryTable();
  } else if (activeMainTab === 'debts') {
    renderDebtsSection();
  } else if (activeMainTab === 'logs') {
    renderMithqalMakingAudit();
    filterLogs();
    renderAuditAndWaxSections();
  } else if (activeMainTab === 'support') {
    renderSupportSection();
  } else if (activeMainTab === 'store-settings') {
    populateStoreSettingsForm();
  }
  updateSubscriptionLockUI();
  updateCustomerDisplayScreen();
  updateLiveSyncIndicator();
}

window.getCurrentActivePlan = getEffectivePlanMode;
window.persistTenantData = () => saveTenantDb(true);
window.renderAll = renderAll;
window.showToast = showToast;
window.lookupAndAddBarcodeToCart = lookupAndAddBarcodeToCart;
window.calcSmartGold = calcSmartGold;
window.updateScrapPreview = updateScrapPreview;
window.updateCustomerDisplayScreen = updateCustomerDisplayScreen;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  window.__aramkyInstallPrompt = e;
  document.getElementById('pwa-install-btn')?.classList.remove('hidden');
});

window.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey) e.preventDefault();
}, { passive: false });

window.addEventListener('touchmove', (e) => {
  if (e.touches && e.touches.length > 1) e.preventDefault();
}, { passive: false });

window.addEventListener('gesturestart', (e) => e.preventDefault());
window.addEventListener('gesturechange', (e) => e.preventDefault());
window.addEventListener('gestureend', (e) => e.preventDefault());

window.addEventListener('online', () => {
  flushLocalOfflineQueue();
  if (currentTenant && typeof CORE.pullTenantFromSupabase === 'function') {
    CORE.pullTenantFromSupabase(currentTenant).then(() => {
      loadTenantDb(currentTenant);
      renderAll();
    }).catch(() => {});
  }
});

window.addEventListener('offline', () => {
  updateLiveSyncIndicator();
});

window.addEventListener('DOMContentLoaded', async () => {
  setTimeout(() => dismissSplashScreen(), 1800);

  if ('serviceWorker' in navigator && /^https?:$/i.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
    }).catch(() => {});
  }

  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    setInterval(() => {
      clockEl.textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
    }, 1000);
  }

  updateLiveSyncIndicator();

  const showcaseRoute = parsePublicStorefrontRoute();
  if (showcaseRoute && showcaseRoute.token) {
    const decodedCode = typeof CORE.decodeCatalogRef === 'function'
      ? CORE.decodeCatalogRef(showcaseRoute.token)
      : String(showcaseRoute.token).toUpperCase();
    publicStorefrontMode = true;
    publicStorefrontView = showcaseRoute.view;
    loadTenantDb(decodedCode);
    hideLoginScreen();
    document.getElementById('app-header')?.classList.add('hidden');
    document.getElementById('app-ticker')?.classList.add('hidden');
    document.getElementById('app-main')?.classList.add('hidden');
    openStorefrontView();
    if (navigator.onLine && typeof CORE.hydrateCloudConfigFromServer === 'function') {
      CORE.hydrateCloudConfigFromServer().then(() => {
        if (typeof CORE.pullTenantFromSupabase === 'function') {
          return CORE.pullTenantFromSupabase(decodedCode).then(() => { loadTenantDb(decodedCode); openStorefrontView(); });
        }
      }).catch(() => {});
    }
    return;
  }

  if (restoreAuthSessionIfValid()) {
    dismissSplashScreen();
    hideLoginScreen();
    renderAll();
    if (navigator.onLine && typeof CORE.hydrateCloudConfigFromServer === 'function') {
      CORE.hydrateCloudConfigFromServer().catch(() => {});
    }
    updateSubscriptionLockUI();
    startRenderKeepAlive();
  } else {
    showLoginScreen();
  }

  setTimeout(() => dismissSplashScreen(), 1800);

  if (typeof I18N.translateFullDom === 'function' && typeof I18N.getCurrentLanguage === 'function') {
    const curLang = I18N.getCurrentLanguage();
    if (curLang && curLang !== 'ar') I18N.translateFullDom(curLang);
  }
});

var ARAMKY_WINDOWS_MODE_KEY = 'aramky_windows_smart_mode_v1';

function toggleLoginPasswordVisibility() {
  const inp = document.getElementById('login-tenant-pass');
  const ico = document.getElementById('login-pass-eye-icon');
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  if (ico) ico.className = show ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
}

function applyAramkyWindowsMode(enabled) {
  const isWin = !!enabled;
  document.body.classList.toggle('aramky-windows-mode', isWin);
  const btn = document.getElementById('btn-aramky-windows-mode');
  const lbl = document.getElementById('aramky-windows-mode-label');
  if (btn) {
    btn.className = isWin
      ? 'gold-gradient text-darkbg text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-black shadow cursor-pointer'
      : 'bg-amber-500/15 border border-gold/50 text-amber-200 text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-black shadow cursor-pointer';
  }
  if (lbl) lbl.textContent = isWin ? 'إنكيمور ويندوز ⚡ (ذكي)' : 'إنكيمور ويندوز';
}

function toggleAramkyWindowsMode() {
  const next = !document.body.classList.contains('aramky-windows-mode');
  try { localStorage.setItem(ARAMKY_WINDOWS_MODE_KEY, next ? '1' : '0'); } catch (_) {}
  applyAramkyWindowsMode(next);
  if (next) {
    if (tenantDb?.meta?.canSwitch && tenantDb?.meta?.plan === 'studio' && tenantDb?.meta?.activeMode !== 'studio') {
      switchWorkspacePlanMode('studio');
    }
    showToast('تم تفعيل وضع إنكيمور ويندوز والنظام الذكي ⚡', 'success');
  } else {
    showToast('تم التبديل إلى الوضع السلس المتأقلم 📱', 'info');
  }
}

document.addEventListener('keydown', function(e) {
  if (!document.body.classList.contains('aramky-windows-mode')) return;
  const loginEl = document.getElementById('tenant-login-screen');
  if (loginEl && !loginEl.classList.contains('hidden')) return;
  if (e.key === 'F1') { e.preventDefault(); switchTab('dashboard'); }
  else if (e.key === 'F2') { e.preventDefault(); switchTab('pos'); }
  else if (e.key === 'F3') { e.preventDefault(); switchTab('inventory'); }
  else if (e.key === 'F4') { e.preventDefault(); toggleCalcModal(); }
});

(function initAramkyWindowsMode() {
  let saved = null;
  try { saved = localStorage.getItem(ARAMKY_WINDOWS_MODE_KEY); } catch (_) {}
  const isWinDevice = /Windows NT|Electron/i.test(navigator.userAgent || '') && window.innerWidth >= 1024;
  const enable = saved !== null ? saved === '1' : isWinDevice;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyAramkyWindowsMode(enable));
  } else {
    applyAramkyWindowsMode(enable);
  }
})();

window.toggleLoginPasswordVisibility = toggleLoginPasswordVisibility;
window.toggleAramkyWindowsMode = toggleAramkyWindowsMode;

function setInventoryWeightMode(mode) {
  const m = mode === 'per_unit' ? 'per_unit' : 'uniform';
  const inp = document.getElementById('inv-weight-mode');
  const wrap = document.getElementById('inv-per-unit-weights-wrap');
  const bUni = document.getElementById('btn-inv-weight-uniform');
  const bPer = document.getElementById('btn-inv-weight-per-unit');
  if (inp) inp.value = m;
  if (wrap) wrap.classList.toggle('hidden', m !== 'per_unit');
  if (bUni) bUni.className = m === 'uniform' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-xs' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3 py-1.5 rounded-xl text-xs';
  if (bPer) bPer.className = m === 'per_unit' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-xs' : 'bg-cardbg text-amber-300 border border-gold/40 font-bold px-3 py-1.5 rounded-xl text-xs';
  if (m === 'per_unit') renderInvPerUnitWeightsInputs();
}

function renderInvPerUnitWeightsInputs() {
  const mode = document.getElementById('inv-weight-mode')?.value || 'uniform';
  const grid = document.getElementById('inv-per-unit-weights-grid');
  if (mode !== 'per_unit' || !grid) return;
  const qty = Math.min(200, Math.max(1, Math.floor(Number(document.getElementById('inv-qty')?.value) || 1)));
  const baseWeight = Number(document.getElementById('inv-weight')?.value) || 0;
  const existing = Array.from(grid.querySelectorAll('.inv-unit-weight-input')).map((el) => el.value);
  const rows = [];
  for (let i = 0; i < qty; i++) {
    const val = existing[i] !== undefined && existing[i] !== '' ? existing[i] : (baseWeight > 0 ? String(baseWeight) : '');
    rows.push(`
      <div class="bg-cardbg border border-slate-700 rounded-xl p-2 flex items-center gap-1.5">
        <span class="text-[10px] font-mono text-gold font-bold shrink-0">#${i + 1}</span>
        <input type="number" step="0.001" min="0" value="${val}" oninput="updateInvPerUnitTotalLabel()" placeholder="غ" class="inv-unit-weight-input w-full bg-darkbg border border-slate-700 focus:border-gold rounded-lg px-2 py-1 text-xs text-white font-bold outline-none">
      </div>
    `);
  }
  grid.innerHTML = rows.join('');
  updateInvPerUnitTotalLabel();
}

function syncPerUnitWeightsFromBase() {
  const mode = document.getElementById('inv-weight-mode')?.value || 'uniform';
  if (mode !== 'per_unit') return;
  const baseWeight = Number(document.getElementById('inv-weight')?.value) || 0;
  if (baseWeight <= 0) return;
  document.querySelectorAll('.inv-unit-weight-input').forEach((el) => {
    if (!el.value) el.value = String(baseWeight);
  });
  updateInvPerUnitTotalLabel();
}

function updateInvPerUnitTotalLabel() {
  const lbl = document.getElementById('inv-per-unit-total-label');
  if (!lbl) return;
  let total = 0;
  document.querySelectorAll('.inv-unit-weight-input').forEach((el) => {
    total += Math.max(0, Number(el.value) || 0);
  });
  lbl.textContent = `الإجمالي: ${total.toFixed(3)} غ`;
}

window.setInventoryWeightMode = setInventoryWeightMode;
window.renderInvPerUnitWeightsInputs = renderInvPerUnitWeightsInputs;
window.syncPerUnitWeightsFromBase = syncPerUnitWeightsFromBase;
window.updateInvPerUnitTotalLabel = updateInvPerUnitTotalLabel;

function openStudioLabelPrinter() {
  if (!tenantDb?.inventory?.length) {
    showToast('أضف قطعة للمخزن أولاً لطباعة الليبل', 'warning');
    return;
  }
  openItemLabelModal(0);
}
window.openStudioLabelPrinter = openStudioLabelPrinter;

function setStorefrontMainImg(src) {
  const el = document.getElementById('sf-modal-main-img');
  if (el && src) el.src = src;
}

function openFullImageZoom(src) {
  if (!src) return;
  if (typeof CORE?.openLightbox === 'function') {
    CORE.openLightbox(src, '');
    return;
  }
  window.open(src, '_blank');
}

var __pubMarketCache = [];
var __pubSelectedJeweler = 'ALL';

function hydratePublicMarketFromLocal() {
  if (__pubMarketCache && __pubMarketCache.length) return __pubMarketCache;
  try {
    const cachedRaw = localStorage.getItem('aramky_public_market_cache');
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed) && parsed.length) {
        __pubMarketCache = parsed;
        return parsed;
      }
    }
  } catch (_) {}
  const localStores = [];
  try {
    const subs = typeof CORE?.getSubscribersMaster === 'function' ? CORE.getSubscribersMaster() : [];
    (subs || []).slice(0, 30).forEach((sub) => {
      const code = String(sub.code || sub.tenant_code || '').trim().toUpperCase();
      if (!code) return;
      try {
        const raw = localStorage.getItem('aramky_tenant_' + code);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.inventory)) {
          const storeName = data.storeSettings?.name || sub.storeName || code;
          const published = data.inventory.filter((it) => it && it.publish !== false);
          localStores.push({ code, storeName, phone: data.storeSettings?.phone || sub.phone || '', storeSettings: data.storeSettings || null, prices: data.prices || DEFAULT_PRICES, items: published });
        }
      } catch (_) {}
    });
  } catch (_) {}
  if (localStores.length) __pubMarketCache = localStores;
  return __pubMarketCache;
}

async function refreshPublicMarketplaceInBackground(shouldRender) {
  try {
    if (typeof CORE?.hydrateCloudConfigFromServer === 'function') {
      await CORE.hydrateCloudConfigFromServer();
    }
    let subs = typeof CORE?.getSubscribersMaster === 'function' ? CORE.getSubscribersMaster() : [];
    if (typeof CORE?.pullSubscribersFromSupabase === 'function' && navigator.onLine) {
      const cloudSubs = await CORE.pullSubscribersFromSupabase().catch(() => null);
      if (Array.isArray(cloudSubs) && cloudSubs.length) subs = cloudSubs;
    }
    const targetSubs = (subs || []).slice(0, 30).map((sub) => ({
      sub,
      code: String(sub.code || sub.tenant_code || '').trim().toUpperCase()
    })).filter((x) => x.code);

    const results = await Promise.allSettled(targetSubs.map(async ({ sub, code }) => {
      let data = null;
      if (typeof CORE?.pullTenantFromSupabase === 'function' && navigator.onLine) {
        try { data = await CORE.pullTenantFromSupabase(code); } catch (_) {}
      }
      if (!data) {
        try {
          const raw = localStorage.getItem('aramky_tenant_' + code);
          if (raw) data = JSON.parse(raw);
        } catch (_) {}
      }
      if (data && Array.isArray(data.inventory)) {
        const storeName = data.storeSettings?.name || sub.storeName || code;
        const published = data.inventory.filter((it) => it && it.publish !== false);
        return { code, storeName, phone: data.storeSettings?.phone || sub.phone || '', storeSettings: data.storeSettings || null, prices: data.prices || DEFAULT_PRICES, items: published };
      }
      return null;
    }));
    const stores = results.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value);
    if (stores.length) {
      __pubMarketCache = stores;
      try { localStorage.setItem('aramky_public_market_cache', JSON.stringify(stores)); } catch (_) {}
      if (shouldRender) renderPublicMarketplace();
    }
  } catch (_) {}
}

async function openPublicMarketplace() {
  const modal = document.getElementById('public-marketplace-modal');
  const statusEl = document.getElementById('pub-mkt-status');
  if (!modal) return;
  modal.style.zIndex = '310';
  modal.classList.remove('hidden');
  hydratePublicMarketFromLocal();
  if (__pubMarketCache.length) {
    __pubSelectedJeweler = 'ALL';
    renderPublicMarketplace();
    refreshPublicMarketplaceInBackground(true);
    return;
  }
  if (statusEl) statusEl.textContent = 'جاري تحميل المعارض والقطع...';
  await refreshPublicMarketplaceInBackground(true);
  if (!__pubMarketCache.length && statusEl) {
    statusEl.textContent = 'لا توجد معارض منشورة حالياً أو تأكد من الاتصال بالإنترنت.';
  }
}

setTimeout(() => { refreshPublicMarketplaceInBackground(false); }, 600);

function closePublicMarketplace() {
  document.getElementById('public-marketplace-modal')?.classList.add('hidden');
}

function selectPublicJeweler(code) {
  __pubSelectedJeweler = code || 'ALL';
  renderPublicMarketplace();
}

function renderPublicMarketplace() {
  const jQuery = String(document.getElementById('pub-mkt-search-jeweler')?.value || '').trim().toLowerCase();
  const iQuery = String(document.getElementById('pub-mkt-search-item')?.value || '').trim().toLowerCase();
  const bar = document.getElementById('pub-mkt-jewelers-bar');
  const grid = document.getElementById('pub-mkt-items-grid');
  const statusEl = document.getElementById('pub-mkt-status');

  const matchingStores = __pubMarketCache.filter((s) => {
    if (!Array.isArray(s.items) || s.items.length === 0) return false;
    const nameMatch = !jQuery || s.storeName.toLowerCase().includes(jQuery) || s.code.toLowerCase().includes(jQuery);
    if (!nameMatch) return false;
    if (window.__pubSelectedStoreType && window.__pubSelectedStoreType !== 'all' && typeof classifyStoreSpecialtyType === 'function') {
      const st = classifyStoreSpecialtyType(s.items || [], s.activePlan || s.plan);
      if (st.type !== window.__pubSelectedStoreType) return false;
    }
    return true;
  });

  if (bar) {
    bar.innerHTML = [
      `<button type="button" onclick="selectPublicJeweler('ALL')" style="${__pubSelectedJeweler === 'ALL' ? 'background:#C9A84C;color:#0B0B0D;border-color:#C9A84C;' : 'background:#0B0B0D;color:#C9A84C;border-color:rgba(201,168,76,0.28);'}" class="border px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer">كل الصاغة (${matchingStores.length})</button>`,
      ...matchingStores.map((s) => `<button type="button" onclick="openPublicJewelerStorefront('${escapeHtml(s.code)}')" style="background:#0B0B0D;color:#F5F3EE;border-color:rgba(201,168,76,0.22);" class="border px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"><i class="fa-solid fa-store text-[#C9A84C] text-[10px]"></i><span>${escapeHtml(s.storeName)}</span><span class="text-[#C9A84C] text-[10px]">(${s.items.length})</span></button>`)
    ].join('');
  }

  const storesCardsEl = document.getElementById('pub-mkt-stores-cards');
  if (storesCardsEl) {
    if (!matchingStores.length) {
      storesCardsEl.innerHTML = '<div class="col-span-full text-center text-xs text-slate-400 py-4 bg-cardbg/50 border border-slate-800 rounded-2xl">لا يوجد صايغ مطابق للبحث حالياً.</div>';
    } else {
      const topUsdEl = document.getElementById('pub-mkt-usd-val');
      if (topUsdEl) {
        const refUsd = Number(matchingStores[0]?.prices?.usd || DEFAULT_PRICES.usd || 150000);
        topUsdEl.textContent = `${refUsd.toLocaleString('en-US')} IQD`;
      }
      storesCardsEl.innerHTML = matchingStores.map((s) => {
        const sLogo = normalizeAramkyImgSrc(s.logo || s.storeSettings?.logo || '/icon.png');
        const shortName = String(s.storeName || s.code || '').split('—')[0].split('|')[0].trim().slice(0, 18);
        return `
          <button type="button" onclick="openPublicJewelerStorefront('${escapeHtml(s.code)}')" class="pm-store-chip">
            <img src="${escapeHtml(sLogo)}" onerror="handleBrandImageError(this)" alt="${escapeHtml(shortName)}">
            <strong style="color:#F5F3EE;font-size:11px;font-weight:700;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(shortName)}</strong>
            <span class="num-ltr" style="color:#C9A84C;font-size:10px;font-weight:600;">${s.items.length} قطعة</span>
          </button>
        `;
      }).join('');
    }
  }

  const allCards = [];
  matchingStores.forEach((s) => {
    if (__pubSelectedJeweler !== 'ALL' && s.code !== __pubSelectedJeweler) return;
    const _orderedPmItems = s.items.map((it, itemIdx) => ({ it, itemIdx })).sort((a, b) => (new Date(b.it?.createdAt || 0).getTime() - new Date(a.it?.createdAt || 0).getTime()) || (b.itemIdx - a.itemIdx));
    _orderedPmItems.forEach(({ it, itemIdx }) => {
      const itCat = it.category || 'gold';
      if (window.__pubSelectedCategory && window.__pubSelectedCategory !== 'all') {
        if (window.__pubSelectedCategory === 'diamond') {
          if (itCat !== 'diamond' && itCat !== 'gold_diamond') return;
        } else if (itCat !== window.__pubSelectedCategory) return;
      }
      if (window.__pubSelectedCategory !== 'silver' && window.__pubSelectedKarat && window.__pubSelectedKarat !== 'all') {
        if (String(it.karat || '21') !== String(window.__pubSelectedKarat)) return;
      }
      if (window.__pubSelectedCategory === 'silver' && window.__pubSelectedKarat && window.__pubSelectedKarat !== 'all') {
        const sp = String(it.silverPurity || it.karat || '');
        if (!sp.includes(String(window.__pubSelectedKarat).split(' ')[0])) return;
      }
      const hay = `${s.storeName || ''} ${it.name || ''} ${it.karat || ''} ${it.origin || ''} ${it.notes || ''} ${it.diamondClarity || ''} ${it.rosaryStone || ''} ${it.watchBrand || ''}`.toLowerCase();
      if (iQuery && !hay.includes(iQuery)) return;
      const thumb = normalizeAramkyImgSrc((Array.isArray(it.images) && it.images[0]) || it.doc_image_url || '/icon.png');
      const sp = s.prices || DEFAULT_PRICES;
      const kStr = String(it.karat || '21');
      const mqP = Number(sp['m' + kStr] || (kStr === '24' ? sp.m24 : kStr === '22' ? sp.m22 : kStr === '18' ? sp.m18 : kStr === '9' ? sp.m9 : sp.m21) || DEFAULT_PRICES.m21);
      const wNum = Number(it.weight || 0);
      const mkNum = Number(it.making || 0);
      const fixedVal = Number(it.fixedPriceIqd || it.fixedPrice || 0);
      const pieceIqd = (it.priceMode === 'fixed' && fixedVal > 0)
        ? Math.round(fixedVal)
        : Math.round(wNum * (mqP / 5) + wNum * mkNum);
      const usdRate = Math.max(1, Number(sp.usd || DEFAULT_PRICES.usd || 150000));
      const pieceUsd = Math.round((pieceIqd / usdRate) * 100);
      const pubMeta = getNonGoldItemMeta(it);
      const pubBadge = pubMeta.isNonGoldRow
        ? `<span class="text-[10px] ${pubMeta.badgeClass} px-2 py-0.5 rounded-full font-bold shrink-0">${escapeHtml(pubMeta.badgeText)}</span>`
        : `<span class="text-[10px] bg-gold/15 text-gold px-2 py-0.5 rounded-full font-bold shrink-0">${escapeHtml(it.karat || '21')}K</span>`;
      const pubRightMeta = pubMeta.isNonGoldRow
        ? `<span class="shrink-0 font-bold text-sky-300 text-[11px] truncate max-w-[130px]">${escapeHtml(pubMeta.specsText || 'سعر ثابت')}</span>`
        : `<span class="shrink-0 font-bold text-slate-200">${Number(it.weight || 0)} غرام</span>`;
      const cornerBadge = pubMeta.isNonGoldRow
        ? escapeHtml(pubMeta.badgeText)
        : `${escapeHtml(it.karat || '21')}K`;
      const weightText = pubMeta.isNonGoldRow
        ? escapeHtml(pubMeta.specsText || 'سعر ثابت')
        : `${Number(it.weight || 0)} غ`;
      allCards.push(`
        <div onclick="openPublicMarketplaceItemDetails('${escapeHtml(s.code)}', ${itemIdx})" class="pm-item-card">
          <div class="pm-item-media">
            <img src="${escapeHtml(thumb)}" onerror="handleBrandImageError(this)" loading="lazy" alt="${escapeHtml(it.name || 'قطعة فاخرة')}">
            <span class="pm-karat-badge num-ltr">${cornerBadge}</span>
          </div>
          <div class="pm-item-body">
            <div class="mkt-price-first num-ltr">${pieceIqd.toLocaleString('en-US')} IQD</div>
            <div class="mkt-title-line">${escapeHtml(it.name || 'قطعة فاخرة')}</div>
            <div class="mkt-store-line">
              <span class="num-ltr">${weightText}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;"><i class="fa-solid fa-circle-check"></i> ${escapeHtml(String(s.storeName || '').split('—')[0].split('|')[0].trim().slice(0, 14))}</span>
            </div>
          </div>
        </div>
      `);
    });
  });

  if (statusEl) statusEl.textContent = `${allCards.length} قطعة`;
  if (grid) {
    grid.innerHTML = allCards.length
      ? allCards.join('')
      : '<div class="col-span-full text-center text-slate-400 text-xs py-10">لا توجد قطع مطابقة للبحث حالياً.</div>';
  }
}

(function detectMobileDesktopModeMismatch() {
  if (window.screen && window.screen.width <= 640 && window.innerWidth > window.screen.width + 120) {
    document.addEventListener('DOMContentLoaded', () => {
      if (typeof showToast === 'function') {
        setTimeout(() => showToast('ملاحظة: أوقف خيار (الموقع الإلكتروني المخصص للكمبيوتر) من قائمة المتصفح لعرض الهاتف الكامل', 'warning'), 1200);
      }
    });
  }
})();

window.setStorefrontMainImg = setStorefrontMainImg;
window.openFullImageZoom = openFullImageZoom;
async function openPublicJewelerStorefront(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return;
  const store = __pubMarketCache.find((s) => String(s?.code || '').trim().toUpperCase() === clean);
  if (!store) return;
  if (isAuthenticatedUser && tenantDb && !__savedAuthTenantDbBackup) {
    try { __savedAuthTenantDbBackup = JSON.stringify(tenantDb); } catch (_) { __savedAuthTenantDbBackup = null; }
  }
  __activePublicStorePrices = store.prices || DEFAULT_PRICES;
  const mqCalcInp = document.getElementById('calc-mithqal-price');
  if (mqCalcInp) mqCalcInp.dataset.manual = '0';
  const usdCalcInp = document.getElementById('calc-usd-rate');
  if (usdCalcInp) usdCalcInp.dataset.manual = '0';
  if (!tenantDb) tenantDb = JSON.parse(JSON.stringify(DEFAULT_DB || {}));
  tenantDb.storeSettings = store.storeSettings || { name: store.storeName, phone: store.phone, address: store.address || '--', bio: store.bio || '', openTime: store.openTime || '09:00', closeTime: store.closeTime || '21:00', cover: store.cover || '/icon.png', logo: store.logo || '/icon.png' };
  tenantDb.inventory = Array.isArray(store.items) ? store.items : [];
  tenantDb.prices = store.prices || DEFAULT_PRICES;
  window.__activePublicStoreCode = clean;
  publicStorefrontMode = true;
  __openedFromPublicMarketplace = true;
  openStorefrontView();
  const _sfModalEl = document.getElementById('storefront-modal');
  if (_sfModalEl) {
    _sfModalEl.style.zIndex = '330';
    _sfModalEl.classList.remove('hidden');
    _sfModalEl.scrollTop = 0;
  }
}
window.openPublicJewelerStorefront = openPublicJewelerStorefront;
window.openPublicMarketplace = openPublicMarketplace;
window.closePublicMarketplace = closePublicMarketplace;
window.selectPublicJeweler = selectPublicJeweler;
window.renderPublicMarketplace = renderPublicMarketplace;

function computeItemUsdAndDelta(item, unitPricing) {
  const totalIqd = Math.max(0, Number(unitPricing?.totalIqd || 0));
  const usd100 = Math.max(1, Number(tenantDb?.prices?.usd) || 150000);
  const perDollar = usd100 / 100;
  const totalUsd = Number((totalIqd / perDollar).toFixed(2));
  const baseIqd = Number(item?.initialPriceIqd || item?.basePriceIqd || 0);
  const diff = baseIqd > 0 ? Math.round(totalIqd - baseIqd) : 0;
  let statusText = '● ثابت';
  let statusClass = 'bg-slate-800 text-slate-300 border-slate-600';
  if (item?.priceMode === 'fixed') {
    statusText = '● سعر ثابت';
    statusClass = 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40';
  } else if (diff > 500) {
    statusText = `▲ زاد +${diff.toLocaleString('en-US')} د.ع`;
    statusClass = 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  } else if (diff < -500) {
    statusText = `▼ نقص ${diff.toLocaleString('en-US')} د.ع`;
    statusClass = 'bg-rose-500/15 text-rose-300 border-rose-500/40';
  }
  return { totalIqd, totalUsd, diff, statusText, statusClass };
}
window.computeItemUsdAndDelta = computeItemUsdAndDelta;

var ARAMKY_FIXED_SCALE_KEY = 'aramky_fixed_scale_mode_v2';

function applyFixedScaleMode(enabled) {
  const isFixed = !!enabled;
  const vp = document.querySelector('meta[name="viewport"]');
  const lbl = document.getElementById('fixed-scale-label');
  const btn = document.getElementById('btn-fixed-scale-mode');
  document.body.classList.remove('aramky-mobile-template');
  if (vp) {
    if (isFixed) {
      const sw = Math.max(320, (window.screen && window.screen.width) || 390);
      const scale = Math.min(1, Math.max(0.32, Number((sw / 980).toFixed(2))));
      vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
    } else {
      vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
    }
  }
  if (lbl) lbl.textContent = isFixed ? '📱 قالب الهاتف' : '🖥️ قالب الشاشة';
  if (btn) {
    btn.className = isFixed
      ? 'gold-gradient text-darkbg text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 font-black shadow cursor-pointer'
      : 'bg-slate-800 border border-gold/40 text-gold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 font-bold shadow cursor-pointer';
  }
}

function toggleFixedScaleMode() {
  const cur = typeof shouldUseFixedPhoneMode === 'function' ? shouldUseFixedPhoneMode() : false;
  const next = !cur;
  try { localStorage.setItem(ARAMKY_FIXED_SCALE_KEY, next ? '1' : '0'); } catch (_) {}
  applyFixedScaleMode(next);
  showToast(next ? 'تم تفعيل القالب الثابت المتناسق 📐' : 'تم التبديل لقالب الهاتف المريح 📱', 'success');
}

function shouldUseFixedPhoneMode() {
  try {
    const pref = localStorage.getItem(ARAMKY_FIXED_SCALE_KEY);
    if (pref === '1') return true;
    if (pref === '0') return false;
  } catch (_) {}
  const sw = Math.max(320, (window.screen && window.screen.width) || window.innerWidth || 390);
  return sw <= 640;
}

(function initFixedScaleMode() {
  const autoPhone = shouldUseFixedPhoneMode();
  applyFixedScaleMode(autoPhone);
})();

window.toggleFixedScaleMode = toggleFixedScaleMode;

(function initAntiZoomOnInputBlur() {
  if (window.__aramkyBlurAntiZoomInit) return;
  window.__aramkyBlurAntiZoomInit = true;
  document.addEventListener('focusout', (e) => {
    if (e && e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) {
      setTimeout(() => {
        let saved = false;
        saved = typeof shouldUseFixedPhoneMode === 'function' ? shouldUseFixedPhoneMode() : false;
        applyFixedScaleMode(saved);
      }, 60);
    }
  }, true);
})();


function autoFillPosScrapGramPrice() {
  const karat = String(document.getElementById('pos-ex-scrap-karat')?.value || '21');
  const inp = document.getElementById('pos-ex-scrap-gram-price');
  if (!inp || inp.dataset.manual === '1') return;
  const mq = Number(tenantDb?.prices?.['m' + karat]) || 0;
  inp.value = mq > 0 ? Math.round(mq / 5) : 0;
}

function clearPosScrapExchange() {
  const w = document.getElementById('pos-ex-scrap-weight');
  const p = document.getElementById('pos-ex-scrap-gram-price');
  if (w) w.value = '';
  if (p) { delete p.dataset.manual; p.value = ''; }
  updateMixedUsd100Preview();
}

function getPosScrapExchangeTotals() {
  const weight = Math.max(0, Number(document.getElementById('pos-ex-scrap-weight')?.value) || 0);
  const karat = String(document.getElementById('pos-ex-scrap-karat')?.value || '21');
  const gramPrice = Math.max(0, Number(document.getElementById('pos-ex-scrap-gram-price')?.value) || 0);
  const valueIqd = Math.round(weight * gramPrice);
  return { weight, karat, gramPrice, valueIqd };
}

function recordAuditLog(action, details) {
  if (!tenantDb) return;
  if (!Array.isArray(tenantDb.auditLogs)) tenantDb.auditLogs = [];
  const staff = String(document.getElementById('active-staff-name')?.value || tenantDb.security?.staffName || 'الإدارة').trim();
  tenantDb.auditLogs.unshift({
    id: getNextSequentialDocCode('AUD'),
    staff,
    action: String(action || ''),
    details: String(details || ''),
    at: new Date().toLocaleString('ar-IQ')
  });
  if (tenantDb.auditLogs.length > 200) tenantDb.auditLogs.length = 200;
}

function renderAuditAndWaxSections() {
  const waxEl = document.getElementById('wax-tree-orders-list');
  if (waxEl) {
    const orders = Array.isArray(tenantDb?.waxOrders) ? tenantDb.waxOrders : [];
    waxEl.innerHTML = orders.length
      ? orders.map((o, idx) => {
          const diff = o.actualWeight > 0 ? (o.actualWeight - o.expectedWeight).toFixed(2) : '--';
          return `
            <div class="bg-darkbg border border-gold/25 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong class="text-gold">${escapeHtml(o.title)}</strong> (${escapeHtml(o.karat)}K) — الصائغ: <strong class="text-amber-200">${escapeHtml(o.goldsmith)}</strong>
                <div class="text-[11px] text-slate-400">المتوقع: <strong class="text-white">${Number(o.expectedWeight).toFixed(2)} غ</strong> • الشمع: ${Number(o.waxMl).toFixed(2)} ml • الفرق: <strong class="${Number(diff) > 0.5 ? 'text-rose-400' : 'text-emerald-400'}">${diff} غ</strong></div>
              </div>
              <div class="flex items-center gap-1.5">
                <input type="number" step="0.01" value="${o.actualWeight || ''}" onchange="updateWaxActualWeight(${idx}, this.value)" placeholder="الوزن الفعلي غ" class="w-28 bg-cardbg border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-bold outline-none">
              </div>
            </div>
          `;
        }).join('')
      : '<p class="text-slate-500">لا توجد أوامر شجرة شمع مسجلة بعد.</p>';
  }
  const scSumEl = document.getElementById('logs-scrap-exchange-summary');
  if (scSumEl) {
    const exLogs = (tenantDb?.logs || []).filter((x) => String(x?.notes || '').includes('تبديل كسر'));
    const exTotal = exLogs.reduce((a, b) => a + (Number(b.scrapExchangeIqd) || 0), 0);
    const exWeight = exLogs.reduce((a, b) => a + (Number(b.scrapExchangeWeight) || 0), 0);
    scSumEl.textContent = `تبديل الذهب الكسر في الفواتير: ${exLogs.length} عملية • الوزن المستلم: ${exWeight.toFixed(2)} غ • القيمة المخصومة: ${formatIQD(exTotal)}`;
  }
  const audEl = document.getElementById('audit-logs-list');
  if (audEl) {
    const logs = Array.isArray(tenantDb?.auditLogs) ? tenantDb.auditLogs : [];
    audEl.innerHTML = logs.length
      ? logs.map((l) => `<div class="bg-darkbg border border-slate-800 rounded-xl p-2.5 flex flex-wrap justify-between gap-2"><span><strong class="text-rose-300">[${escapeHtml(l.staff)}]</strong> <strong class="text-gold">${escapeHtml(l.action)}</strong>: ${escapeHtml(l.details)}</span><span class="font-mono text-[10px] text-slate-400">${escapeHtml(l.at)}</span></div>`).join('')
      : '<p class="text-slate-500">لا توجد حركات مسجلة في سجل المراقبة بعد.</p>';
  }
}

function updateWaxActualWeight(idx, val) {
  if (!tenantDb?.waxOrders?.[idx]) return;
  const w = Math.max(0, Number(val) || 0);
  tenantDb.waxOrders[idx].actualWeight = w;
  recordAuditLog('تحديث ذمة صائغ', `${tenantDb.waxOrders[idx].goldsmith}: الوزن الفعلي ${w} غ`);
  saveTenantDb(true);
  renderAuditAndWaxSections();
}

function send3dDesignToWaxTree() {
  if (!window.ARAMKY_3D_STUDIO) return;
  const calc = window.ARAMKY_3D_STUDIO.getLastCalculation();
  if (!calc || calc.goldGrams <= 0) {
    showToast('ولّد المجسم أولاً لحساب الوزن', 'warning');
    return;
  }
  const goldsmith = String(document.getElementById('s3d-goldsmith-name')?.value || '').trim() || 'ورشة الصياغة';
  if (!Array.isArray(tenantDb.waxOrders)) tenantDb.waxOrders = [];
  tenantDb.waxOrders.unshift({
    id: getNextSequentialDocCode('WAX'),
    title: calc.title || 'تصميم 3D',
    karat: calc.karat || '21',
    goldsmith,
    expectedWeight: Number(calc.goldGrams.toFixed(2)),
    waxMl: Number(calc.waxMl.toFixed(2)),
    actualWeight: 0,
    createdAt: new Date().toISOString()
  });
  recordAuditLog('أمر شجرة شمع', `إرسال ${calc.title} (${calc.goldGrams.toFixed(2)}غ) إلى ${goldsmith}`);
  saveTenantDb(true);
  showToast('تم إرسال التصميم لشجرة الشمع وذمة الصائغ ✅', 'success');
}

function saveBackupSecuritySettings() {
  if (!tenantDb.security) tenantDb.security = {};
  tenantDb.security.staffName = String(document.getElementById('active-staff-name')?.value || 'الإدارة').trim();
  saveTenantDb(true);
  showToast('تم حفظ اسم الموظف وإعدادات الأمان ✅', 'success');
}

async function runFullCloudBackupNow(isAuto = false) {
  if (!tenantDb) return;
  saveTenantDb(true);
  try { localStorage.setItem('aramky_last_backup_date', new Date().toISOString().slice(0, 10)); } catch (_) {}
  if (!isAuto) {
    const payload = JSON.stringify({ tenant: currentTenant, exportedAt: new Date().toISOString(), data: tenantDb }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ARAMKY_${currentTenant || 'BACKUP'}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    showToast('تم الحفظ السحابي على Supabase وتنزيل النسخة الاحتياطية ✅', 'success');
  }
}

window.saveBackupSecuritySettings = saveBackupSecuritySettings;
window.runFullCloudBackupNow = runFullCloudBackupNow;

function sendCurrentInvoiceWhatsapp() {
  const inv = lastInvoiceModel;
  if (!inv) {
    showToast('لا توجد فاتورة حالية للإرسال', 'warning');
    return;
  }
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const itemsLines = (Array.isArray(inv.items) ? inv.items : []).map((it, i) =>
    `${i + 1}. ${it.name} (${it.karat}K | ${Number(it.weight || 0).toFixed(2)}غ) — ${formatIQD(it.totalIqd)}`
  ).join('\n');
  const msg = [
    `⚜️ *${storeName}*`,
    `فاتورة رقم: ${inv.id || '--'}`,
    `الزبون: ${inv.customer || 'زبون نقدي'}`,
    itemsLines ? `\n*التفاصيل:*\n${itemsLines}` : '',
    inv.notes ? `\nملاحظة: ${inv.notes}` : '',
    `\n*الإجمالي:* ${formatIQD(inv.totalIqd || 0)}`,
    `التاريخ: ${new Date(inv.date || Date.now()).toLocaleString('ar-IQ')}`
  ].filter(Boolean).join('\n');

  const rawPhone = String(inv.phone || '').trim();
  const waNum = rawPhone && typeof CORE?.normalizeWhatsappNumber === 'function'
    ? CORE.normalizeWhatsappNumber(rawPhone)
    : rawPhone.replace(/\D/g, '');
  const url = waNum
    ? `https://wa.me/${encodeURIComponent(waNum)}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
window.sendCurrentInvoiceWhatsapp = sendCurrentInvoiceWhatsapp;

function togglePosScrapExchangePanel() {
  const box = document.getElementById('pos-scrap-exchange-box');
  if (!box) return;
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden') && typeof autoFillPosScrapGramPrice === 'function') {
    autoFillPosScrapGramPrice();
  }
}
window.togglePosScrapExchangePanel = togglePosScrapExchangePanel;


function selectAllDailyResetOptions() {
  ['dpr-opt-profit', 'dpr-opt-cash', 'dpr-opt-usd', 'dpr-opt-zain'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.checked = true;
  });
}

function lockAidelScreen() {
  const overlay = document.getElementById('aidel-lock-overlay');
  const lbl = document.getElementById('aidel-lock-user-label');
  if (lbl) lbl.textContent = `الحساب: ${currentTenant || 'ENKIMOR'} — أدخل كلمة المرور لفتح الشاشة`;
  const inp = document.getElementById('aidel-unlock-pass');
  if (inp) inp.value = '';
  if (overlay) overlay.classList.remove('hidden');
}

function unlockAidelScreen() {
  const entered = String(document.getElementById('aidel-unlock-pass')?.value || '').trim();
  const expected = String(tenantDb?.meta?.pass || '').trim();
  if (expected && entered !== expected) {
    showToast('كلمة المرور غير صحيحة', 'error');
    return;
  }
  document.getElementById('aidel-lock-overlay')?.classList.add('hidden');
  showToast('تم فتح القفل بنجاح', 'success');
}


var pendingSoldOutQueue = [];
function queueSoldOutChoices(indices) {
  pendingSoldOutQueue = Array.isArray(indices) ? indices.slice() : [];
  showNextSoldOutChoiceModal();
}

function showNextSoldOutChoiceModal() {
  const modal = document.getElementById('soldout-choice-modal');
  if (!modal) return;
  if (!pendingSoldOutQueue.length) {
    modal.classList.add('hidden');
    return;
  }
  const idx = pendingSoldOutQueue[0];
  const item = tenantDb?.inventory?.[idx];
  if (!item) {
    pendingSoldOutQueue.shift();
    showNextSoldOutChoiceModal();
    return;
  }
  const txt = document.getElementById('soldout-choice-text');
  if (txt) txt.textContent = `نفذت كمية "${item.name || 'القطعة'}" من المخزن. هل تود إبقاء صورتها في المعرض مع علامة "نفذت الكمية" أم حذفها من المعرض؟`;
  modal.classList.remove('hidden');
}

function resolveSoldOutItemChoice(keepImage) {
  const idx = pendingSoldOutQueue.shift();
  const item = tenantDb?.inventory?.[idx];
  if (item) {
    if (keepImage) {
      item.keepInStorefrontWhenSold = true;
      item.publish = true;
      showToast(`تم إبقاء "${item.name}" في المعرض (نفذت الكمية)`, 'info');
    } else {
      item.keepInStorefrontWhenSold = false;
      item.publish = false;
      showToast(`تم إخفاء "${item.name}" من المعرض`, 'success');
    }
    saveTenantDb(true);
    renderAll();
  }
  showNextSoldOutChoiceModal();
}


function addSelectedItemAllQtyToCart() {
  const idx = Number(document.getElementById('selected-preview-index')?.value);
  const item = Number.isInteger(idx) && idx >= 0 ? tenantDb.inventory[idx] : null;
  if (!item) {
    showToast('اختر قطعة من المخزن أولاً', 'warning');
    return;
  }
  const availQty = Math.max(0, Number(item.qty) || 0);
  if (availQty <= 0) {
    showToast('لا توجد كمية متبقية من هذه القطعة', 'warning');
    return;
  }
  let added = 0;
  if (Array.isArray(item.units) && item.units.length) {
    item.units.forEach((u) => {
      if (u && u.status !== 'sold') {
        const already = cart.some((c) => c.invIndex === idx && c.unitBarcode && c.unitBarcode === u.barcode);
        if (!already) {
          addToCart(idx, u.barcode);
          added++;
        }
      }
    });
  }
  if (added === 0) {
    const existing = cart.find((c) => c.invIndex === idx && !c.unitBarcode);
    const curQ = existing ? (Number(existing.qty) || 0) : 0;
    const rem = Math.max(0, availQty - curQ);
    for (let i = 0; i < rem; i++) {
      addToCart(idx);
      added++;
    }
  }
  showToast(added > 0 ? `تمت إضافة ${added} قطعة من "${item.name}" إلى السلة` : 'كل الكمية موجودة في السلة بالفعل', 'success');
}

function addAllInventoryToCart() {
  const inv = tenantDb.inventory || [];
  let addedTotal = 0;
  inv.forEach((item, idx) => {
    const availQty = Math.max(0, Number(item?.qty) || 0);
    if (!item || availQty <= 0) return;
    if (Array.isArray(item.units) && item.units.length) {
      item.units.forEach((u) => {
        if (u && u.status !== 'sold') {
          const already = cart.some((c) => c.invIndex === idx && c.unitBarcode && c.unitBarcode === u.barcode);
          if (!already) {
            addToCart(idx, u.barcode);
            addedTotal++;
          }
        }
      });
    } else {
      const existing = cart.find((c) => c.invIndex === idx && !c.unitBarcode);
      const curQ = existing ? (Number(existing.qty) || 0) : 0;
      const rem = Math.max(0, availQty - curQ);
      for (let i = 0; i < rem; i++) {
        addToCart(idx);
        addedTotal++;
      }
    }
  });
  showToast(addedTotal > 0 ? `تمت إضافة جميع القطع المتوفرة (${addedTotal} قطعة) في فاتورة واحدة ✅` : 'كل المخزن مضاف للسلة أو لا توجد قطع متوفرة', addedTotal > 0 ? 'success' : 'warning');
}


var scrapCart = [];

function addPieceToScrapCart() {
  const karat = String(document.getElementById('scrap-karat')?.value || '21');
  const mithqalPrice = Math.max(0, Number(document.getElementById('scrap-mithqal-price')?.value) || 0);
  const rawWeight = Math.max(0, Number(document.getElementById('scrap-weight')?.value) || 0);
  const zirconDeduct = Math.max(0, Number(document.getElementById('scrap-zircon-deduct')?.value) || 0);
  const weight = Math.max(0, Number((rawWeight - zirconDeduct).toFixed(3)));
  const deduct = Math.max(0, Number(document.getElementById('scrap-deduct')?.value) || 0);
  if (weight <= 0 || mithqalPrice <= 0) {
    showToast('أدخل الوزن وسعر المثقال أولاً لإضافة قطعة الكسر', 'warning');
    return;
  }
  const gramPrice = Math.max(0, (mithqalPrice / MITHQAL_GRAMS) - deduct);
  const currentPieceIqd = Math.round(weight * gramPrice);
  const cartIqd = scrapCart.reduce((a, c) => a + (Number(c.totalIqd) || 0), 0);
  const totalIqd = currentPieceIqd + cartIqd;
  scrapCart.push({ karat, mithqalPrice, weight, deduct, gramPrice, totalIqd });
  if (document.getElementById('scrap-weight')) document.getElementById('scrap-weight').value = '';
  renderScrapCart();
  updateScrapPreview();
  showToast(`تمت إضافة قطعة عيار ${karat}K (${weight}غ) لقائمة الكسر`, 'success');
}

function removePieceFromScrapCart(idx) {
  scrapCart.splice(idx, 1);
  renderScrapCart();
  updateScrapPreview();
}

function clearScrapCart() {
  scrapCart = [];
  renderScrapCart();
  updateScrapPreview();
}

function renderScrapCart() {
  const box = document.getElementById('scrap-cart-list');
  if (!box) return;
  if (!scrapCart.length) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  box.classList.remove('hidden');
  const sumW = scrapCart.reduce((a, c) => a + (Number(c.weight) || 0), 0);
  const sumP = scrapCart.reduce((a, c) => a + (Number(c.totalIqd) || 0), 0);
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const sumUsd = ((sumP / usdRate) * 100).toFixed(2);
  box.innerHTML = `
    <div class="flex flex-wrap justify-between items-center gap-2 font-black text-gold border-b border-slate-800 pb-2">
      <span>قطع الكسر المضافة (${scrapCart.length} قطعة • ${sumW.toFixed(2)} غ)</span>
      <span class="text-emerald-400">${formatIQD(sumP)} <span class="text-cyan-300 text-[11px]">($${sumUsd})</span></span>
    </div>
    ${scrapCart.map((c, i) => {
      const itemUsd = (((Number(c.totalIqd) || 0) / usdRate) * 100).toFixed(2);
      return `
      <div class="flex items-center justify-between gap-2 bg-cardbg px-3 py-2 rounded-xl border border-slate-800">
        <span class="flex flex-wrap items-center gap-1.5">
          <span>العيار: <strong class="text-gold" dir="ltr">${escapeHtml(c.karat)}K</strong></span>
          <span class="text-slate-600">|</span>
          <span>الوزن: <strong class="text-white">${Number(c.weight).toFixed(2)} غ</strong></span>
          <span class="text-slate-600">|</span>
          <strong class="text-emerald-300">${formatIQD(c.totalIqd)}</strong>
          <strong class="text-cyan-300" dir="ltr">($${itemUsd})</strong>
        </span>
        <button type="button" onclick="removePieceFromScrapCart(${i})" class="text-rose-400 font-black px-2 cursor-pointer">✕</button>
      </div>`;
    }).join('')}
  `;
}



var __aramkyConfirmCb = null;
function openAramkyConfirm(title, message, onConfirm) {
  const modal = document.getElementById('aramky-luxury-confirm-modal');
  if (!modal) {
    if (typeof onConfirm === 'function') onConfirm();
    return;
  }
  if (document.getElementById('aramky-confirm-title')) document.getElementById('aramky-confirm-title').textContent = title || 'تأكيد الإجراء';
  if (document.getElementById('aramky-confirm-msg')) document.getElementById('aramky-confirm-msg').textContent = message || '';
  __aramkyConfirmCb = typeof onConfirm === 'function' ? onConfirm : null;
  const yesBtn = document.getElementById('aramky-confirm-yes-btn');
  if (yesBtn) {
    yesBtn.onclick = () => {
      const cb = __aramkyConfirmCb;
      closeAramkyConfirm();
      if (cb) cb();
    };
  }
  modal.style.zIndex = '1020';
  modal.classList.remove('hidden');
}
function closeAramkyConfirm() {
  __aramkyConfirmCb = null;
  document.getElementById('aramky-luxury-confirm-modal')?.classList.add('hidden');
}
window.openAramkyConfirm = openAramkyConfirm;
window.closeAramkyConfirm = closeAramkyConfirm;

function quickResetDashboardVault() {
  openAramkyConfirm('تصفير الخزنة والصناديق', 'هل تريد تصفير جميع صناديق الخزنة (الكاش والدولار وزين كاش وأرباح الصياغة) إلى صفر؟', () => {
  tenantDb.vault.cash = 0;
  tenantDb.vault.usd = 0;
  tenantDb.vault.zain = 0;
  tenantDb.vault.making_profit = 0;
  tenantDb.cash = 0;
  tenantDb.usd = 0;
  tenantDb.zain = 0;
  tenantDb.makingProfit = 0;
  tenantDb.vault.lastProfitResetAt = new Date().toISOString();
  (tenantDb.logs || []).forEach((l) => {
    if (l && l.type === 'عملية بيع') l.profitReset = true;
  });
  if (typeof appendAuditLog === 'function') {
    appendAuditLog('تصفير الخزنة المباشر', 'تم تصفير جميع صناديق الخزنة وأرباح اليوم');
  }
  saveTenantDb(true);
  renderAll();
  showToast('تم تصفير الخزنة بالكامل إلى 0 ✅', 'success');
  });
}

var posWholesaleMode = false;
var invoiceGroupedMode = false;
function togglePosWholesaleMode() {
  posWholesaleMode = !posWholesaleMode;
  invoiceGroupedMode = posWholesaleMode;
  const btn = document.getElementById('btn-pos-wholesale-mode');
  if (btn) {
    btn.className = posWholesaleMode
      ? 'bg-gold text-darkbg font-black px-3 py-2 rounded-xl text-xs shadow cursor-pointer'
      : 'bg-cardbg text-amber-300 border border-gold/40 font-black px-3 py-2 rounded-xl text-xs cursor-pointer';
    btn.textContent = posWholesaleMode ? 'تاجر جملة (مفعل ✓)' : 'تاجر جملة';
  }
  saveUiPref('posWholesaleMode', posWholesaleMode);
  showToast(posWholesaleMode ? 'تم تفعيل وضع التاجر (تجميع الكميات بالفاتورة)' : 'تم الرجوع لوضع الصائغ المفرد', 'info');
}

function toggleInvoiceGroupMode() {
  invoiceGroupedMode = !invoiceGroupedMode;
  const btn = document.getElementById('btn-inv-group-mode');
  if (btn) {
    btn.className = invoiceGroupedMode
      ? 'bg-slate-900 text-amber-400 font-black px-3 py-1.5 rounded-xl cursor-pointer'
      : 'bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  }
  if (lastInvoiceModel) openInvoiceModalWithData(lastInvoiceModel);
}

function groupInvoiceItemsIfEnabled(items) {
  if (!invoiceGroupedMode || !Array.isArray(items)) return items || [];
  const map = new Map();
  items.forEach((it) => {
    const baseName = String(it.name || '').replace(/\s*\([^)]*\)$/, '').trim();
    const k = `${baseName}::${it.karat || '21'}`;
    if (!map.has(k)) {
      map.set(k, Object.assign({}, it, { name: baseName, qty: Number(it.qty) || 1, weight: Number(it.weight) || 0, makingProfit: Number(it.makingProfit) || 0, totalIqd: Number(it.totalIqd) || 0 }));
    } else {
      const prev = map.get(k);
      prev.qty += Number(it.qty) || 1;
      prev.weight += Number(it.weight) || 0;
      prev.makingProfit += Number(it.makingProfit) || 0;
      prev.totalIqd += Number(it.totalIqd) || 0;
    }
  });
  return Array.from(map.values()).map((g) => Object.assign({}, g, { name: `${g.name} (${g.qty} قطعة)` }));
}


function setTraderSourceKarat(k, skipSave) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? Number(k) : 18;
  const inp = document.getElementById('trd-conv-karat');
  if (inp) inp.value = String(val);
  document.querySelectorAll('#trd-source-karat-btns button[data-trd-src]').forEach((btn) => {
    const active = Number(btn.getAttribute('data-trd-src')) === val;
    btn.className = active
      ? 'bg-gold text-darkbg font-black py-2 rounded-xl shadow cursor-pointer'
      : 'bg-cardbg text-amber-300 border border-gold/30 font-black py-2 rounded-xl cursor-pointer';
  });
  if (!skipSave) saveUiPref('traderSourceKarat', val);
  computeTrader21kLive();
}

function setTraderTargetKarat(k, skipSave) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? Number(k) : 21;
  const inp = document.getElementById('trd-target-karat');
  if (inp) inp.value = String(val);
  document.querySelectorAll('#trd-target-karat-btns button[data-trd-tgt]').forEach((btn) => {
    const active = Number(btn.getAttribute('data-trd-tgt')) === val;
    btn.className = active
      ? 'bg-emerald-500 text-darkbg font-black py-2 rounded-xl shadow cursor-pointer'
      : 'bg-cardbg text-emerald-300 border border-emerald-500/30 font-black py-2 rounded-xl cursor-pointer';
  });
  const badge = document.getElementById('trd-formula-badge');
  if (badge) badge.textContent = `التحويل إلى عيار ${val}`;
  const resLbl = document.getElementById('trd-conv-result-label');
  if (resLbl) resLbl.textContent = `الصافي بعيار ${val}:`;
  const saleLbl = document.getElementById('trd-lbl-sale-w');
  if (saleLbl) saleLbl.textContent = `الذهب انطيته للصائغ (عيار ${val}):`;
  const recvLbl = document.getElementById('trd-lbl-recv-w');
  if (recvLbl) recvLbl.textContent = `الذهب استلمته من الصائغ (${val}K سداد):`;
  const dueLbl = document.getElementById('trd-lbl-due-w');
  if (dueLbl) dueLbl.textContent = `الباقي اللي تطلبه الذهب (${val}K على الصائغ):`;
  if (!skipSave) saveUiPref('traderTargetKarat', val);
  computeTrader21kLive();
}

function applyTraderConvertedToInvoice() {
  const net = computeTrader21kLive();
  const inp = document.getElementById('trd-sale-weight21');
  if (inp) inp.value = net.toFixed(2);
  updateTraderInvoicePreview();
  showToast('تم نقل الوزن المحوّل إلى الفاتورة ✓', 'success');
}

function toggleTraderStockAdjustBox() {
  document.getElementById('trd-stock-adjust-box')?.classList.toggle('hidden');
}

var __traderStockSplitRows = [
  { label: 'محابس', weight: '', makingUsd: '' },
  { label: 'كلادة / سلاسل', weight: '', makingUsd: '' }
];

function setTraderStockUnit(unit) {
  const u = unit === 'kg' ? 'kg' : 'gram';
  const inp = document.getElementById('trd-stock-unit');
  if (inp) inp.value = u;
  const bG = document.getElementById('btn-trd-stk-unit-g');
  const bK = document.getElementById('btn-trd-stk-unit-kg');
  if (bG) bG.className = u === 'gram' ? 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg text-[11px] cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/35 font-bold px-2.5 py-1 rounded-lg text-[11px] cursor-pointer';
  if (bK) bK.className = u === 'kg' ? 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg text-[11px] cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/35 font-bold px-2.5 py-1 rounded-lg text-[11px] cursor-pointer';
  renderTraderStockSplitRows();
  updateTraderSplitBalanceHint();
}

function addTraderStockSplitRow() {
  __traderStockSplitRows.push({ label: '', weight: '', makingUsd: '' });
  renderTraderStockSplitRows();
}

function removeTraderStockSplitRow(idx) {
  if (__traderStockSplitRows.length <= 1) {
    __traderStockSplitRows = [{ label: '', weight: '', makingUsd: '' }];
  } else {
    __traderStockSplitRows.splice(idx, 1);
  }
  renderTraderStockSplitRows();
  updateTraderSplitBalanceHint();
}

function updateTraderStockSplitField(idx, field, val) {
  if (!__traderStockSplitRows[idx]) return;
  __traderStockSplitRows[idx][field] = val;
  updateTraderSplitBalanceHint();
}

function updateTraderSplitBalanceHint() {
  const hint = document.getElementById('trd-split-balance-hint');
  if (!hint) return;
  const unit = document.getElementById('trd-stock-unit')?.value === 'kg' ? 'kg' : 'gram';
  const mult = unit === 'kg' ? 1000 : 1;
  const masterRaw = Math.max(0, Number(document.getElementById('trd-stock-master-total')?.value) || 0);
  const masterGrams = masterRaw * mult;
  const splitGrams = __traderStockSplitRows.reduce((s, r) => s + (Math.max(0, Number(r.weight) || 0) * mult), 0);
  if (masterGrams > 0) {
    const remGrams = Number((masterGrams - splitGrams).toFixed(3));
    const remLabel = unit === 'kg' ? `${(remGrams / 1000).toFixed(3)} كيلو (${remGrams.toFixed(1)} غ)` : `${remGrams.toFixed(2)} غ`;
    hint.innerHTML = remGrams >= 0
      ? `الإجمالي الكلي: <strong class="text-gold">${masterGrams.toFixed(2)} غ</strong> • الموزّع بالخانات: <strong class="text-white">${splitGrams.toFixed(2)} غ</strong> • المتبقي غير الموزّع: <strong class="text-emerald-300">${remLabel}</strong>`
      : `<span class="text-rose-300">تنبيه: مجموع الخانات (${splitGrams.toFixed(2)} غ) أكبر من الكمية الكلية (${masterGrams.toFixed(2)} غ)!</span>`;
  } else {
    hint.innerHTML = splitGrams > 0
      ? `مجموع الأوزان المقسمة بالخانات: <strong class="text-gold">${splitGrams.toFixed(2)} غ</strong> (${(splitGrams / 1000).toFixed(3)} كيلو) — كل صنف سيُحفظ بأجرته داخل العيار`
      : 'أضف خانات التقسيم أدناه (مثلاً: 500 غ محابس بأجرة 4$ + 500 غ كلادة بأجرة 5$) وسيتم حفظ كل صنف وأجرته داخل العيار';
  }
}

function renderTraderStockSplitRows() {
  const host = document.getElementById('trd-stock-split-rows');
  if (!host) return;
  const unit = document.getElementById('trd-stock-unit')?.value === 'kg' ? 'kg' : 'gram';
  const unitPlaceholder = unit === 'kg' ? 'الوزن بالكيلو (مثلاً 0.5)' : 'الوزن بالغرام (مثلاً 500)';
  host.innerHTML = __traderStockSplitRows.map((r, i) => `
    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-darkbg/90 p-2.5 rounded-xl border border-slate-800">
      <div class="sm:col-span-5">
        <input type="text" value="${escapeHtml(r.label || '')}" oninput="updateTraderStockSplitField(${i}, 'label', this.value)" placeholder="اسم الصنف (مثلاً: محابس، كلادة، أساور)" class="w-full bg-cardbg border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-bold outline-none">
      </div>
      <div class="sm:col-span-3">
        <input type="number" step="0.001" value="${escapeHtml(r.weight || '')}" oninput="updateTraderStockSplitField(${i}, 'weight', this.value)" placeholder="${unitPlaceholder}" class="w-full bg-cardbg border border-gold/40 rounded-lg px-2.5 py-1.5 text-gold font-black outline-none">
      </div>
      <div class="sm:col-span-3">
        <input type="number" step="0.1" value="${escapeHtml(r.makingUsd || '')}" oninput="updateTraderStockSplitField(${i}, 'makingUsd', this.value)" placeholder="أجور الصياغة للغرام ($)" class="w-full bg-cardbg border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold outline-none">
      </div>
      <div class="sm:col-span-1 flex justify-end">
        <button type="button" onclick="removeTraderStockSplitRow(${i})" class="bg-rose-500/15 text-rose-300 border border-rose-500/35 px-2.5 py-1.5 rounded-lg font-black cursor-pointer">×</button>
      </div>
    </div>
  `).join('');
}

function selectTraderStockAddKarat(k) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? String(k) : '21';
  const inp = document.getElementById('trd-stock-add-karat');
  if (inp) inp.value = val;
  document.querySelectorAll('#trd-stock-karat-btns button[data-trd-stk]').forEach((btn) => {
    const active = String(btn.getAttribute('data-trd-stk')) === val;
    btn.className = active
      ? 'bg-gold text-darkbg px-2.5 py-1 rounded-lg font-black text-[11px] shadow cursor-pointer'
      : 'bg-darkbg text-amber-300 border border-gold/30 px-2.5 py-1 rounded-lg font-black text-[11px] cursor-pointer';
  });
  renderTraderStockSplitRows();
}

function addManualTraderGoldStock() {
  const k = String(document.getElementById('trd-stock-add-karat')?.value || '21');
  const unit = document.getElementById('trd-stock-unit')?.value === 'kg' ? 'kg' : 'gram';
  const mult = unit === 'kg' ? 1000 : 1;
  const masterRaw = Math.max(0, Number(document.getElementById('trd-stock-master-total')?.value) || 0);
  const masterGrams = masterRaw * mult;

  if (!tenantDb.vault.traderGoldByKarat || typeof tenantDb.vault.traderGoldByKarat !== 'object') {
    tenantDb.vault.traderGoldByKarat = { '24': 0, '22': 0, '21': 0, '18': 0, '14': 0, '9': 0 };
  }
  if (!tenantDb.vault.traderKaratBuckets || typeof tenantDb.vault.traderKaratBuckets !== 'object') {
    tenantDb.vault.traderKaratBuckets = {};
  }
  if (!Array.isArray(tenantDb.vault.traderKaratBuckets[k])) {
    tenantDb.vault.traderKaratBuckets[k] = [];
  }

  let splitSumGrams = 0;
  let validLinesCount = 0;
  __traderStockSplitRows.forEach((r) => {
    const wG = Math.max(0, Number(r.weight) || 0) * mult;
    if (wG <= 0) return;
    const lbl = String(r.label || '').trim() || `صنف عيار ${k}`;
    const mkUsd = Math.max(0, Number(r.makingUsd) || 0);
    splitSumGrams += wG;
    validLinesCount++;
    const existing = tenantDb.vault.traderKaratBuckets[k].find((b) => b.label === lbl && Number(b.makingUsd || 0) === mkUsd);
    if (existing) {
      existing.weightGrams = Number((Number(existing.weightGrams || 0) + wG).toFixed(3));
    } else {
      tenantDb.vault.traderKaratBuckets[k].push({
        id: 'BKT-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(),
        label: lbl,
        weightGrams: Number(wG.toFixed(3)),
        makingUsd: mkUsd
      });
    }
  });

  if (masterGrams > 0 && splitSumGrams > masterGrams + 0.001) {
    showToast('مجموع الأوزان المقسمة أكبر من الإجمالي الكلي المدخل!', 'warning');
    return;
  }

  const unallocatedGrams = masterGrams > splitSumGrams ? Number((masterGrams - splitSumGrams).toFixed(3)) : 0;
  if (unallocatedGrams > 0) {
    const existingBase = tenantDb.vault.traderKaratBuckets[k].find((b) => b.label === 'رصيد عام غير مقسّم');
    if (existingBase) {
      existingBase.weightGrams = Number((Number(existingBase.weightGrams || 0) + unallocatedGrams).toFixed(3));
    } else {
      tenantDb.vault.traderKaratBuckets[k].push({
        id: 'BKT-' + Date.now().toString(36).toUpperCase(),
        label: 'رصيد عام غير مقسّم',
        weightGrams: unallocatedGrams,
        makingUsd: 0
      });
    }
  }

  const totalAddedGrams = Number((splitSumGrams + unallocatedGrams).toFixed(3));
  if (totalAddedGrams <= 0) {
    showToast('أدخل وزن واحد على الأقل في خانات التقسيم أو في الكمية الكلية', 'warning');
    return;
  }

  tenantDb.vault.traderGoldByKarat[k] = Number(((Number(tenantDb.vault.traderGoldByKarat[k]) || 0) + totalAddedGrams).toFixed(3));
  tenantDb.vault.traderGoldTotal = Number(Object.values(tenantDb.vault.traderGoldByKarat).reduce((a, b) => a + (Number(b) || 0), 0).toFixed(3));

  if (document.getElementById('trd-stock-master-total')) document.getElementById('trd-stock-master-total').value = '';
  __traderStockSplitRows = [{ label: 'محابس', weight: '', makingUsd: '' }, { label: 'كلادة / سلاسل', weight: '', makingUsd: '' }];
  renderTraderStockSplitRows();
  updateTraderSplitBalanceHint();
  saveTenantDb(true);
  renderAll();
  showToast(`تمت إضافة ${totalAddedGrams.toFixed(2)} غ عيار ${k} (${validLinesCount} تقسيمات) إلى خزنة التاجر ✓`, 'success');
}

function renderTraderPricesStrip() {
  const el = document.getElementById('trd-prices-strip');
  if (!el) return;
  const p = tenantDb?.prices || DEFAULT_PRICES;
  const karats = [
    { k: '24', m: p.m24 || DEFAULT_PRICES.m24 },
    { k: '22', m: p.m22 || DEFAULT_PRICES.m22 },
    { k: '21', m: p.m21 || DEFAULT_PRICES.m21 },
    { k: '18', m: p.m18 || DEFAULT_PRICES.m18 },
    { k: '9', m: p.m9 || DEFAULT_PRICES.m9 }
  ];
  el.innerHTML = karats.map(({ k, m }) => {
    const gramIqd = Math.round((Number(m) || 0) / 5);
    return `
      <div class="bg-darkbg p-2 rounded-xl border border-gold/25 text-center">
        <span class="text-[10px] text-amber-300 font-black block">عيار ${k}</span>
        <strong class="text-white text-[11px] block">مثقال: ${formatIQD(m)}</strong>
        <span class="text-[10px] text-emerald-400 font-mono">غرام: ${formatIQD(gramIqd)}</span>
      </div>`;
  }).join('');
}

function setTraderDeductMode(mode, skipSave) {
  const m = mode === 'gram' ? 'gram' : 'pct';
  const inp = document.getElementById('trd-deduct-mode');
  if (inp) inp.value = m;
  const bPct = document.getElementById('btn-trd-ded-pct');
  const bGram = document.getElementById('btn-trd-ded-gram');
  if (bPct) bPct.className = m === 'pct' ? 'bg-gold text-darkbg px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/30 px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer';
  if (bGram) bGram.className = m === 'gram' ? 'bg-gold text-darkbg px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer' : 'bg-cardbg text-amber-300 border border-gold/30 px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer';
  if (!skipSave) saveUiPref('traderDeductMode', m);
  computeTrader21kLive();
}

function renderTraderVaultSummary() {
  const gEl = document.getElementById('trd-vault-gold-total');
  const pillsEl = document.getElementById('trd-vault-karat-pills');
  const uEl = document.getElementById('trd-vault-usd');
  const iEl = document.getElementById('trd-vault-iqd');
  const eEl = document.getElementById('trd-vault-electronic');
  const byK = (tenantDb?.vault?.traderGoldByKarat) || {};
  const totalG = Number(tenantDb?.vault?.traderGoldTotal || Object.values(byK).reduce((a, b) => a + (Number(b) || 0), 0)) || 0;
  if (gEl) gEl.textContent = `${totalG.toFixed(2)} غ`;
  if (uEl) uEl.textContent = `$${(Number(tenantDb?.vault?.usd) || 0).toFixed(2)}`;
  if (iEl) iEl.textContent = formatIQD(Number(tenantDb?.vault?.iqd) || 0);
  if (eEl) eEl.textContent = formatIQD(Number(tenantDb?.vault?.electronic) || 0);
  renderTraderPricesStrip();
  if (typeof renderTraderStockSplitRows === "function" && !document.getElementById("trd-stock-split-rows")?.children.length) renderTraderStockSplitRows();
  if (typeof renderTraderInvoiceLines === "function" && !document.getElementById("trd-invoice-lines-list")?.children.length) renderTraderInvoiceLines();
  if (pillsEl) {
    const entries = Object.entries(byK).filter(([, v]) => Math.abs(Number(v) || 0) > 0.001);
    pillsEl.innerHTML = entries.length
      ? entries.map(([k, v]) => `<button type="button" onclick="openTraderKaratDetailModal('${escapeHtml(k)}')" class="bg-gold/15 hover:bg-gold/25 border border-gold/40 text-amber-200 px-2.5 py-1 rounded-lg font-mono cursor-pointer transition">${escapeHtml(k)}K: ${Number(v).toFixed(2)}غ ▾</button>`).join('')
      : '<span class="text-slate-500">لا توجد حركة الذهب مسجلة بعد</span>';
  }
  const dashTrdCards = document.getElementById('dash-trader-karat-cards');
  if (dashTrdCards) {
    const bucketsMap = tenantDb?.vault?.traderKaratBuckets || {};
    const displayKarats = ['24', '22', '21', '18', '14', '9'];
    dashTrdCards.innerHTML = displayKarats.map((k) => {
      const wG = Number(byK[k] || 0);
      const bList = Array.isArray(bucketsMap[k]) ? bucketsMap[k].filter((b) => Number(b.weightGrams || 0) > 0.001) : [];
      const subBadge = bList.length
        ? `<span class="text-[10px] text-emerald-300 font-bold block mt-0.5">${bList.length} أصناف مقسمة • اضغط للتفاصيل</span>`
        : `<span class="text-[10px] text-slate-400 block mt-0.5">${(wG / 1000).toFixed(3)} كيلو</span>`;
      return `
        <button type="button" onclick="openTraderKaratDetailModal('${k}')" class="text-right bg-darkbg/95 hover:border-gold border ${wG > 0 ? 'border-gold/50' : 'border-slate-800'} p-3 rounded-2xl transition cursor-pointer shadow">
          <div class="flex items-center justify-between">
            <span class="text-gold font-black">عيار ${k}</span>
            <i class="fa-solid fa-chevron-left text-[10px] text-amber-300"></i>
          </div>
          <strong class="text-white text-sm font-black font-mono block mt-1">${wG.toFixed(2)} غ</strong>
          ${subBadge}
        </button>`;
    }).join('');
  }
}

function resetTraderGoldVault() {
  if (!tenantDb?.vault) return;
  tenantDb.vault.traderGoldByKarat = { '24': 0, '22': 0, '21': 0, '18': 0, '9': 0 };
  tenantDb.vault.traderGoldTotal = 0;
  saveTenantDb(true);
  renderTraderVaultSummary();
  showToast('تم تصفير خزنة الذهب التاجر بنجاح', 'success');
}

function computeTrader21kLive() {
  const w = Math.max(0, Number(document.getElementById('trd-conv-weight')?.value) || 0);
  const srcK = Math.max(1, Number(document.getElementById('trd-conv-karat')?.value) || 18);
  const tgtK = Math.max(1, Number(document.getElementById('trd-target-karat')?.value) || 21);
  const dedMode = document.getElementById('trd-deduct-mode')?.value === 'gram' ? 'gram' : 'pct';
  const rawDed = Math.max(0, Number(document.getElementById('trd-conv-deduct')?.value) || 0);
  let netTarget = 0;
  if (dedMode === 'gram') {
    const effW = Math.max(0, w - rawDed);
    netTarget = effW * srcK / tgtK;
  } else {
    const pct = Math.min(50, rawDed);
    netTarget = (w * srcK / tgtK) * (1 - pct / 100);
  }
  const out = document.getElementById('trd-conv-result');
  if (out) out.textContent = `${netTarget.toFixed(2)} غ`;
  return netTarget;
}

function setTraderPayMode(mode) {
  const m = mode === 'cash' ? 'cash' : 'debt';
  const inp = document.getElementById('trd-pay-mode');
  if (inp) inp.value = m;
  const bD = document.getElementById('btn-trd-pay-debt');
  const bC = document.getElementById('btn-trd-pay-cash');
  if (bD) bD.className = m === 'debt' ? 'bg-amber-500 text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-amber-500/40 text-amber-300 font-bold px-3 py-1.5 rounded-xl text-[11px] cursor-pointer';
  if (bC) bC.className = m === 'cash' ? 'bg-emerald-500 text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-emerald-500/40 text-emerald-300 font-bold px-3 py-1.5 rounded-xl text-[11px] cursor-pointer';
  updateTraderInvoicePreview();
}

function setTraderRecvKarat(k) {
  const val = [24, 22, 21, 18, 14, 9].includes(Number(k)) ? String(k) : '21';
  const inp = document.getElementById('trd-recv-karat');
  if (inp) inp.value = val;
  document.querySelectorAll('#trd-recv-karat-btns button[data-trd-rk]').forEach((btn) => {
    const active = String(btn.getAttribute('data-trd-rk')) === val;
    btn.className = active
      ? 'bg-gold text-darkbg py-1 rounded-lg text-[10px] font-black shadow cursor-pointer'
      : 'bg-cardbg text-amber-300 border border-gold/30 py-1 rounded-lg text-[10px] font-black cursor-pointer';
  });
  updateTraderInvoicePreview();
}

function setTraderFeeDiscMode(mode) {
  const m = mode === 'pct' ? 'pct' : 'usd';
  const inp = document.getElementById('trd-fee-disc-mode');
  if (inp) inp.value = m;
  const bU = document.getElementById('btn-trd-fdisc-usd');
  const bP = document.getElementById('btn-trd-fdisc-pct');
  if (bU) bU.className = m === 'usd' ? 'bg-rose-500 text-white px-2 py-0.5 rounded text-[10px] font-black cursor-pointer' : 'bg-cardbg text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded text-[10px] font-black cursor-pointer';
  if (bP) bP.className = m === 'pct' ? 'bg-rose-500 text-white px-2 py-0.5 rounded text-[10px] font-black cursor-pointer' : 'bg-cardbg text-rose-300 border border-rose-500/40 px-2 py-0.5 rounded text-[10px] font-black cursor-pointer';
  updateTraderInvoicePreview();
}

function setTraderPrintSize(sz) {
  const s = sz === 'a5' ? 'a5' : '80mm';
  const inp = document.getElementById('trd-print-size');
  if (inp) inp.value = s;
  const b80 = document.getElementById('btn-trd-psize-80');
  const bA5 = document.getElementById('btn-trd-psize-a5');
  if (b80) b80.className = s === '80mm' ? 'bg-gold text-darkbg font-black px-3 py-1 rounded-lg text-[11px] cursor-pointer' : 'bg-darkbg text-slate-300 border border-slate-700 font-bold px-3 py-1 rounded-lg text-[11px] cursor-pointer';
  if (bA5) bA5.className = s === 'a5' ? 'bg-gold text-darkbg font-black px-3 py-1 rounded-lg text-[11px] cursor-pointer' : 'bg-darkbg text-slate-300 border border-slate-700 font-bold px-3 py-1 rounded-lg text-[11px] cursor-pointer';
}

function setTraderCurrencyMode(mode) {
  const m = mode === 'iqd' ? 'iqd' : 'usd';
  const inp = document.getElementById('trd-currency-mode');
  if (inp) inp.value = m;
  const bU = document.getElementById('btn-trd-curr-usd');
  const bI = document.getElementById('btn-trd-curr-iqd');
  if (bU) bU.className = m === 'usd' ? 'bg-emerald-500 text-darkbg font-black px-2.5 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-emerald-500/40 text-emerald-300 font-bold px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer';
  if (bI) bI.className = m === 'iqd' ? 'bg-cyan-400 text-darkbg font-black px-2.5 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-cyan-500/40 text-cyan-300 font-bold px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer';
  const lblF = document.getElementById('trd-lbl-fee-curr');
  const lblR = document.getElementById('trd-lbl-recv-curr');
  if (lblF) lblF.textContent = m === 'iqd' ? 'الأجرة للغرام (د.ع):' : 'الأجرة للغرام ($):';
  if (lblR) lblR.textContent = m === 'iqd' ? 'فلوس أجرة استلمتها (د.ع):' : 'فلوس أجرة استلمتها ($):';
  updateTraderInvoicePreview();
}

function setTraderPayMethod(method) {
  const m = method === 'electronic' ? 'electronic' : 'cash';
  const inp = document.getElementById('trd-pay-method');
  if (inp) inp.value = m;
  const bC = document.getElementById('btn-trd-method-cash');
  const bE = document.getElementById('btn-trd-method-elec');
  if (bC) bC.className = m === 'cash' ? 'bg-gold text-darkbg font-black px-2.5 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-gold/40 text-gold font-bold px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer';
  if (bE) bE.className = m === 'electronic' ? 'bg-cyan-400 text-darkbg font-black px-2.5 py-1.5 rounded-xl text-[11px] shadow cursor-pointer' : 'bg-cardbg border border-cyan-500/40 text-cyan-300 font-bold px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer';
  updateTraderInvoicePreview();
}

function updateTraderInvoicePreview() {
  const tgtK = Math.max(1, Number(document.getElementById('trd-target-karat')?.value) || 21);
  const recvK = Math.max(1, Number(document.getElementById('trd-recv-karat')?.value) || tgtK);
  const payMode = document.getElementById('trd-pay-mode')?.value === 'cash' ? 'cash' : 'debt';
  const currMode = document.getElementById('trd-currency-mode')?.value === 'iqd' ? 'iqd' : 'usd';
  const payMethod = document.getElementById('trd-pay-method')?.value === 'electronic' ? 'electronic' : 'cash';
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd || DEFAULT_PRICES.usd || 150000));
  const iqdPerDollar = usdRate / 100;

  const saleW = Math.max(0, Number(document.getElementById('trd-sale-weight21')?.value) || 0);
  const rawFeeG = Math.max(0, Number(document.getElementById('trd-fee-per-gram-usd')?.value) || 0);
  const feeG = currMode === 'iqd' ? Number((rawFeeG / iqdPerDollar).toFixed(4)) : rawFeeG;
  const recvW = Math.max(0, Number(document.getElementById('trd-recv-gold21')?.value) || 0);
  const recvEquivW = Number((recvW * recvK / tgtK).toFixed(3));
  const rawFeeDisc = Math.max(0, Number(document.getElementById('trd-fee-discount')?.value) || 0);
  const feeDiscMode = document.getElementById('trd-fee-disc-mode')?.value === 'pct' ? 'pct' : 'usd';
  const grossFeeUsd = saleW * feeG;
  const discValUsd = (currMode === 'iqd' && feeDiscMode !== 'pct') ? (rawFeeDisc / iqdPerDollar) : rawFeeDisc;
  const discountUsd = feeDiscMode === 'pct'
    ? Math.min(grossFeeUsd, Number((grossFeeUsd * Math.min(100, rawFeeDisc) / 100).toFixed(2)))
    : Math.min(grossFeeUsd, discValUsd);
  const totalFeeUsd = Math.max(0, Number((grossFeeUsd - discountUsd).toFixed(2)));
  const rawRecvMoney = Math.max(0, Number(document.getElementById('trd-recv-usd')?.value) || 0);
  const recvUsd = currMode === 'iqd' ? Number((rawRecvMoney / iqdPerDollar).toFixed(2)) : rawRecvMoney;
  const netGold = payMode === 'cash' ? 0 : Number((saleW - recvEquivW).toFixed(3));
  const netUsd = payMode === 'cash' ? 0 : Number((totalFeeUsd - recvUsd).toFixed(2));
  const netIqd = Math.round(netUsd * iqdPerDollar);

  const gEl = document.getElementById('trd-net-gold-due');
  const uEl = document.getElementById('trd-net-usd-due');
  const methodLabel = payMethod === 'electronic' ? 'دفع إلكتروني' : 'كاش';
  if (gEl) gEl.textContent = payMode === 'cash' ? '0.00 غ (سداد كامل)' : `${netGold.toFixed(2)} غ`;
  if (uEl) {
    uEl.textContent = payMode === 'cash'
      ? `مدفوعة (${methodLabel})`
      : (currMode === 'iqd' ? `${netIqd.toLocaleString()} د.ع ($${netUsd.toFixed(2)})` : `$${netUsd.toFixed(2)} (${netIqd.toLocaleString()} د.ع)`);
  }

  const exBd = document.getElementById('trd-exchange-breakdown');
  if (exBd) {
    exBd.innerHTML = `<span>المتفق عليه: <strong class="text-gold">${saleW.toFixed(2)} غ (${tgtK}K)</strong></span>
      <span>المراوسة المستلمة: <strong class="text-amber-300">${recvW.toFixed(2)} غ (${recvK}K) = ${recvEquivW.toFixed(2)} غ بعيار ${tgtK}K</strong></span>
      <span>صافي الأجرة: <strong class="text-emerald-300">$${totalFeeUsd.toFixed(2)}</strong>${discountUsd > 0 ? ` <small class="text-rose-300">(خصم -$${discountUsd.toFixed(2)})</small>` : ''}</span>
      <span>الحساب: <strong class="${payMode === 'cash' ? 'text-emerald-300' : 'text-amber-300'}">${payMode === 'cash' ? 'نقداً' : 'دين بعيار ' + tgtK + 'K'}</strong></span>`;
  }

  const cashEqEl = document.getElementById('trd-net-gold-cash-eq');
  if (cashEqEl) {
    const p = tenantDb?.prices || DEFAULT_PRICES;
    const mithqal = Number(p[`m${tgtK}`] || DEFAULT_PRICES[`m${tgtK}`] || DEFAULT_PRICES.m21) || 0;
    const gramIqd = mithqal / 5;
    const eqIqd = Math.round(netGold * gramIqd);
    const usdRate = Math.max(1, Number(p.usd) || DEFAULT_PRICES.usd);
    const eqUsd = eqIqd / (usdRate / 100);
    cashEqEl.textContent = `قيمته نقداً لو أراد سداده فلوس: ${formatIQD(eqIqd)} ($${eqUsd.toFixed(2)})`;
  }
  const trdJewelerName = String(document.getElementById('trd-jeweler-name')?.value || '').trim();
  const trdDesc = String(document.getElementById('trd-desc')?.value || '').trim();
  const trdNextSeq = Math.max(0, Number(tenantDb?.studioConfig?.docSeqs?.TRD) || 0) + 1;
  if (document.getElementById('trd-live-inv-code')) document.getElementById('trd-live-inv-code').textContent = `TRD-${String(trdNextSeq).padStart(3, '0')}`;
  if (document.getElementById('trd-live-inv-jeweler')) document.getElementById('trd-live-inv-jeweler').textContent = trdJewelerName || '--';
  if (document.getElementById('trd-live-inv-weight')) document.getElementById('trd-live-inv-weight').textContent = `${saleW.toFixed(2)} غ (${tgtK}K)`;
  if (document.getElementById('trd-live-inv-fee')) document.getElementById('trd-live-inv-fee').textContent = `$${totalFeeUsd.toFixed(2)}`;
  if (document.getElementById('trd-live-inv-due')) document.getElementById('trd-live-inv-due').textContent = `${netGold.toFixed(2)} غ • $${netUsd.toFixed(2)}`;
  const trdStatusEl = document.getElementById('trd-live-inv-status');
  const trdBodyEl = document.getElementById('trd-live-inv-body');
  const hasTrdData = Boolean(trdJewelerName || saleW > 0 || recvW > 0 || totalFeeUsd > 0);
  if (trdStatusEl) {
    trdStatusEl.textContent = hasTrdData ? 'جاهزة للتثبيت' : 'مصفّرة / جاهزة';
    trdStatusEl.className = hasTrdData
      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 px-2.5 py-1 rounded-lg font-black'
      : 'bg-slate-800 text-slate-300 px-2.5 py-1 rounded-lg font-bold';
  }
  if (trdBodyEl) {
    trdBodyEl.innerHTML = hasTrdData
      ? `<div class="flex flex-wrap items-center justify-between gap-2 text-right"><span>الصنف: <strong class="text-white">${escapeHtml(trdDesc || 'صفقة جملة')}</strong></span><span>المراوسة: <strong class="text-amber-300">${recvEquivW.toFixed(2)} غ (${tgtK}K)</strong></span><span>المدفوع أجرة: <strong class="text-emerald-300">$${recvUsd.toFixed(2)}</strong></span></div>`
      : 'الفاتورة مصفّرة حالياً — أدخل تفاصيل صفقة الجملة لعرض ملخصها قبل التثبيت';
  }

  return { tgtK, recvK, payMode, currMode, payMethod, saleW, feeG, recvW, recvEquivW, grossFeeUsd, discountUsd, totalFeeUsd, recvUsd, netGold, netUsd, netIqd };
}

var lastSavedTraderInvoice = null;

function printLastTraderInvoice() {
  const inv = lastSavedTraderInvoice;
  if (!inv) {
    showToast('سجل فاتورة جملة أولاً أو املأ الحقول للطباعة', 'warning');
    return;
  }
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const is80 = (document.getElementById('trd-print-size')?.value || '80mm') === '80mm';
  const win = window.open('', '_blank', is80 ? 'width=360,height=680' : 'width=700,height=820');
  if (!win) { showToast('اسمح بفتح النوافذ المنبثقة للطباعة', 'warning'); return; }
  const pageCss = is80
    ? '@page{size:80mm auto;margin:2mm;} html,body{width:76mm;margin:0;padding:4px;font-size:11px;height:fit-content;} .grid{display:block;} .card{margin-bottom:6px;padding:6px;}'
    : '@page{size:A5 portrait;margin:8mm;} body{padding:20px;font-size:12px;} .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0;} .card{padding:12px;}';
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>فاتورة جملة ${escapeHtml(inv.id)}</title><style>body{font-family:Tahoma,Arial,sans-serif;color:#111;} ${pageCss} .hdr{border-bottom:2px solid #10b981;padding-bottom:8px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;} .card{border:1px solid #ddd;border-radius:8px;background:#fafafa;} .ftr{margin-top:14px;padding-top:8px;border-top:1px dashed #ccc;text-align:center;font-size:10px;color:#666;} .tear{margin-top:10px;padding-top:6px;border-top:2px dashed #000;text-align:center;font-size:10px;color:#444;}</style></head><body><div class="hdr"><div><h3 style="margin:0;color:#047857;">${escapeHtml(storeName)}</h3><small>فاتورة جملة • ${escapeHtml(inv.id)} (${inv.payMode === 'cash' ? 'نقداً' : 'آجل/دين'})</small></div><div>${new Date(inv.date).toLocaleString('ar-IQ')}</div></div><p style="margin:4px 0;"><strong>الصائغ:</strong> ${escapeHtml(inv.jeweler)} ${inv.phone ? `(${escapeHtml(inv.phone)})` : ''}</p><p style="margin:4px 0;"><strong>الصنف:</strong> ${escapeHtml(inv.desc)}</p><div class="grid"><div class="card"><strong>حساب الذهب (اتفاق ${escapeHtml(inv.karat)}K):</strong><br>المسلّم: ${inv.saleW.toFixed(2)} غ (${escapeHtml(inv.karat)}K)<br>المراوسة المستلمة: ${inv.recvW.toFixed(2)} غ (${escapeHtml(inv.recvKarat || inv.karat)}K = ${(inv.recvEquivW ?? inv.recvW).toFixed(2)} غ)<br><strong style="color:#b45309;">المتبقي ذمة (${escapeHtml(inv.karat)}K): ${inv.netGold.toFixed(2)} غ</strong></div><div class="card"><strong>حساب الأجرة ($):</strong><br>الأجرة الأساسية: $${(inv.grossFeeUsd ?? inv.totalFeeUsd).toFixed(2)}${inv.discountUsd > 0 ? `<br>الخصم: -$${inv.discountUsd.toFixed(2)}` : ''}<br>الصافي: $${inv.totalFeeUsd.toFixed(2)} | المدفوع: $${inv.recvUsd.toFixed(2)}<br><strong style="color:#047857;">المتبقي أجرة: $${inv.netUsd.toFixed(2)}</strong></div></div><div class="ftr">تم الإصدار بواسطة نظام <strong>ENKIMOR Gold OS</strong></div>${is80 ? '<div class="tear">✂️ -------- خط القص -------- ✂️</div>' : ''}<script>window.onload=function(){window.print();}</script></body></html>`);
  win.document.close();
}

function shareLastTraderInvoiceWhatsApp() {
  const inv = lastSavedTraderInvoice;
  if (!inv) {
    showToast('ثبّت فاتورة الجملة أولاً ثم اضغط إرسال واتساب', 'warning');
    return;
  }
  const waNum = formatWaIraqNumber(inv.phone);
  if (!waNum) {
    showToast('أدخل رقم واتساب الصائغ في الفاتورة أولاً', 'warning');
    return;
  }
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const msg = [
    `*${storeName}*`,
    `فاتورة جملة رقم: *${inv.id}* (${inv.payMode === 'cash' ? 'نقداً' : 'آجل'})`,
    `الصائغ: ${inv.jeweler}`,
    `الصنف: ${inv.desc}`,
    `الذهب المسلّم (${inv.karat}K): ${inv.saleW.toFixed(2)} غ`,
    `المراوسة المستلمة: ${inv.recvW.toFixed(2)} غ (${inv.recvKarat || inv.karat}K = ${(inv.recvEquivW ?? inv.recvW).toFixed(2)} غ)`,
    `*المتبقي الذهب (${inv.karat}K): ${inv.netGold.toFixed(2)} غ*`,
    inv.discountUsd > 0 ? `الخصم على الأجرة: -$${inv.discountUsd.toFixed(2)}` : '',
    `الأجرة المستلمة: $${inv.recvUsd.toFixed(2)}`,
    `*المتبقي أجرة: $${inv.netUsd.toFixed(2)}*`,
    `_بواسطة نظام ENKIMOR Gold OS_`
  ].filter(Boolean).join('\n');
  window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
}

function completeTraderWholesaleInvoice() {
  const jName = String(document.getElementById('trd-jeweler-name')?.value || '').trim();
  const jPhone = String(document.getElementById('trd-jeweler-phone')?.value || '').trim();
  const desc = String(document.getElementById('trd-item-desc')?.value || 'بضاعة جملة').trim();
  const calc = updateTraderInvoicePreview();
  if (!jName || calc.saleW <= 0) {
    showToast('أدخل اسم الصائغ ووزن التسليم أولاً', 'warning');
    return;
  }
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd);
  if (calc.payMode === 'debt' && calc.netGold > 0) {
    upsertDebtMovementRecord(jName, jPhone, calc.netGold, 'يطلبهم الذهب زيادة (+)', `جملة ${desc}`, { karat: String(calc.tgtK), pieces: desc });
  }
  if (!tenantDb.vault.traderGoldByKarat || typeof tenantDb.vault.traderGoldByKarat !== 'object') {
    tenantDb.vault.traderGoldByKarat = { '24': 0, '22': 0, '21': 0, '18': 0, '9': 0 };
  }
  const sKey = String(calc.tgtK);
  const rKey = String(calc.recvK);
  tenantDb.vault.traderGoldByKarat[sKey] = Number(((Number(tenantDb.vault.traderGoldByKarat[sKey]) || 0) - calc.saleW).toFixed(3));
  if (Array.isArray(tenantDb.vault.traderKaratBuckets?.[sKey]) && calc.saleW > 0) {
    let remToDeduct = calc.saleW;
    tenantDb.vault.traderKaratBuckets[sKey].forEach((b) => {
      if (remToDeduct <= 0) return;
      const bw = Number(b.weightGrams || 0);
      if (bw > 0) {
        const take = Math.min(bw, remToDeduct);
        b.weightGrams = Number((bw - take).toFixed(3));
        remToDeduct = Number((remToDeduct - take).toFixed(3));
      }
    });
  }
  __traderInvoiceLines = [];
  if (typeof renderTraderInvoiceLines === 'function') renderTraderInvoiceLines();
  if (calc.recvW > 0) {
    tenantDb.vault.traderGoldByKarat[rKey] = Number(((Number(tenantDb.vault.traderGoldByKarat[rKey]) || 0) + calc.recvW).toFixed(3));
  }
  tenantDb.vault.traderGoldTotal = Number(Object.values(tenantDb.vault.traderGoldByKarat).reduce((a, b) => a + (Number(b) || 0), 0).toFixed(3));
  const debtCurrPref = document.getElementById('trd-debt-currency')?.value || 'auto';
  const iqdPerDollar = usdRate / 100;
  if (calc.payMode === 'debt') {
    if (debtCurrPref === 'gold_only') {
      const p = tenantDb?.prices || DEFAULT_PRICES;
      const mithqal = Number(p[`m${calc.tgtK}`] || DEFAULT_PRICES[`m${calc.tgtK}`] || DEFAULT_PRICES.m21) || 1;
      const gramIqd = Math.max(1, mithqal / 5);
      const extraGoldFromFee = calc.netUsd > 0 ? Number(((calc.netUsd * iqdPerDollar) / gramIqd).toFixed(3)) : 0;
      const totalGoldDebt = Number((calc.netGold + extraGoldFromFee).toFixed(3));
      if (totalGoldDebt > 0) {
        upsertDebtMovementRecord(jName, jPhone, totalGoldDebt, 'يطلبهم الذهب زيادة (+)', `جملة (الذهب شامل الأجرة) ${desc}`, { karat: String(calc.tgtK), pieces: desc });
      }
    } else if (debtCurrPref === 'iqd') {
      const iqdDue = Math.round(calc.netUsd * iqdPerDollar);
      if (iqdDue > 0) {
        upsertDebtMovementRecord(jName, jPhone, iqdDue, 'يطلبهم أموال زيادة (+)', `أجرة جملة ${desc}`);
      }
    } else if (debtCurrPref === 'usd') {
      if (calc.netUsd > 0) {
        upsertDebtMovementRecord(jName, jPhone, calc.netUsd, 'يطلبهم دولار زيادة (+)', `أجرة جملة ${desc}`);
      }
    } else {
      if (calc.netUsd > 0) {
        if (calc.currMode === 'iqd') {
          upsertDebtMovementRecord(jName, jPhone, Math.round(calc.netUsd * iqdPerDollar), 'يطلبهم أموال زيادة (+)', `أجرة جملة ${desc}`);
        } else {
          upsertDebtMovementRecord(jName, jPhone, calc.netUsd, 'يطلبهم دولار زيادة (+)', `أجرة جملة ${desc}`);
        }
      }
    }
  }
  const paidFeeUsd = calc.payMode === 'cash' ? calc.totalFeeUsd : calc.recvUsd;
  const paidFeeIqd = Math.round(paidFeeUsd * iqdPerDollar);
  const trdCode = getNextSequentialDocCode('TRD');
  const totalIqd = Math.round(calc.totalFeeUsd * iqdPerDollar);
  const methodTxt = calc.payMethod === 'electronic' ? 'محفظة إلكترونية' : (calc.currMode === 'iqd' ? 'كاش دينار' : 'كاش دولار');
  tenantDb.logs.unshift({
    id: trdCode,
    date: new Date().toISOString(),
    type: 'فاتورة جملة',
    customer: jName,
    phone: jPhone,
    details: `${desc} • ${calc.payMode === 'cash' ? 'نقداً' : 'آجل'} (${methodTxt}) • ذمة الذهب ${calc.tgtK}K: ${calc.netGold.toFixed(2)}غ • صافي أجرة: ${calc.currMode === 'iqd' ? formatIQD(calc.netIqd) : '$' + calc.netUsd.toFixed(2)}`,
    totalIqd,
    makingProfit: totalIqd,
    items: [{ name: `${desc} (${calc.tgtK}K)`, karat: String(calc.tgtK), weight: calc.saleW, qty: 1, makingPerGram: Math.round(calc.feeG * iqdPerDollar), makingProfit: totalIqd, totalIqd }]
  });
  lastSavedTraderInvoice = {
    id: trdCode,
    date: new Date().toISOString(),
    jeweler: jName,
    phone: jPhone,
    desc,
    payMode: calc.payMode,
    currMode: calc.currMode,
    payMethod: calc.payMethod,
    karat: String(calc.tgtK),
    recvKarat: String(calc.recvK),
    saleW: calc.saleW,
    recvW: calc.recvW,
    recvEquivW: calc.recvEquivW,
    netGold: calc.netGold,
    grossFeeUsd: calc.grossFeeUsd,
    discountUsd: calc.discountUsd,
    totalFeeUsd: calc.totalFeeUsd,
    recvUsd: paidFeeUsd,
    recvIqd: paidFeeIqd,
    netUsd: calc.netUsd,
    netIqd: calc.netIqd
  };
  if (paidFeeUsd > 0) {
    if (calc.payMethod === 'electronic') {
      tenantDb.vault.electronic = (Number(tenantDb.vault.electronic) || 0) + paidFeeIqd;
    } else if (calc.currMode === 'iqd') {
      tenantDb.vault.iqd = (Number(tenantDb.vault.iqd) || 0) + paidFeeIqd;
    } else {
      tenantDb.vault.usd = Number(((Number(tenantDb.vault.usd) || 0) + paidFeeUsd).toFixed(2));
    }
  }
  saveTenantDb(true);
  renderAll();
  ['trd-item-desc', 'trd-sale-weight21', 'trd-recv-gold21', 'trd-fee-discount', 'trd-recv-usd'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  updateTraderInvoicePreview();
  showToast(`تم تسجيل فاتورة الجملة ${trdCode} (${calc.payMode === 'cash' ? 'نقداً' : 'آجل'}) ✅`, 'success');
}


function openAramkyAboutModal(tab) {
  const modal = document.getElementById('aramky-about-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  switchAramkyAboutTab(tab || 'why');
}

function closeAramkyAboutModal() {
  document.getElementById('aramky-about-modal')?.classList.add('hidden');
}

function switchAramkyAboutTab(tab) {
  const tabs = ['why', 'mark', 'aidel', 'trader', 'trader_elite', 'pro', 'quality', 'customer'];
  const active = tabs.includes(tab) ? tab : 'why';
  for (const t of tabs) {
    const btn = document.getElementById(`about-tab-${t}`);
    const panel = document.getElementById(`about-panel-${t}`);
    if (panel) panel.classList.toggle('hidden', t !== active);
    if (btn) {
      if (t === active) {
        btn.classList.add('bg-gold', 'text-darkbg', 'font-black');
        btn.classList.remove('bg-darkbg', 'font-bold');
      } else {
        btn.classList.remove('bg-gold', 'text-darkbg', 'font-black');
        btn.classList.add('bg-darkbg', 'font-bold');
      }
    }
  }
}


function toggleStorefrontCardWeights(idx) {
  const box = document.getElementById(`sf-card-weights-${idx}`);
  const icon = document.getElementById(`sf-card-weights-icon-${idx}`);
  if (!box) return;
  const isHidden = box.classList.toggle('hidden');
  if (icon) icon.className = isHidden ? 'fa-solid fa-chevron-down text-[10px]' : 'fa-solid fa-chevron-up text-[10px]';
}
window.toggleStorefrontCardWeights = toggleStorefrontCardWeights;

function setTraderDebtCurrency(mode) {
  const allowed = ['auto', 'gold_only', 'usd', 'iqd'];
  const m = allowed.includes(mode) ? mode : 'auto';
  const inp = document.getElementById('trd-debt-currency');
  if (inp) inp.value = m;
  const map = {
    auto: 'btn-trd-dcurr-auto',
    gold_only: 'btn-trd-dcurr-gold',
    usd: 'btn-trd-dcurr-usd',
    iqd: 'btn-trd-dcurr-iqd'
  };
  Object.entries(map).forEach(([k, id]) => {
    const b = document.getElementById(id);
    if (!b) return;
    if (k === m) {
      b.className = 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow';
    } else {
      b.className = 'bg-darkbg border border-slate-700 text-slate-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer';
    }
  });
}
window.setTraderDebtCurrency = setTraderDebtCurrency;

function matchesPosDepartmentCategory(item, dept) {
  const cat = String(item?.category || 'gold').trim().toLowerCase();
  if (dept === 'gold') return cat === 'gold' || cat === 'gold_diamond';
  if (dept === 'jewelry') return ['diamond', 'luxury_jewelry', 'gold_diamond'].includes(cat);
  if (dept === 'silver') return cat === 'silver';
  if (dept === 'rosary_gem') return cat === 'rosary_gem';
  if (dept === 'luxury_watch') return cat === 'luxury_watch';
  return true;
}

function setPosCategoryMode(mode) {
  const isJewelryPlan = tenantDb?.meta?.activeMode === 'jewelry';
  let m = ['gold_diamond', 'jewelry', 'silver', 'rosary_gem', 'luxury_watch'].includes(mode) ? mode : 'gold';
  if (isJewelryPlan && m === 'gold') m = 'jewelry';
  const inp = document.getElementById('pos-category-mode');
  if (inp) inp.value = m;
  const map = {
    gold: ['btn-pos-cat-gold', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    gold_diamond: ['btn-pos-cat-gold-diamond', 'bg-amber-400 text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-200 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    jewelry: ['btn-pos-cat-jewelry', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    silver: ['btn-pos-cat-silver', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    rosary_gem: ['btn-pos-cat-rosary', 'bg-amber-500 text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    luxury_watch: ['btn-pos-cat-watch', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer']
  };
  Object.entries(map).forEach(([k, [id, actCls, inactCls]]) => {
    const el = document.getElementById(id);
    if (el) el.className = k === m ? actCls : inactCls;
  });
  if (typeof setPosBarcodePrefix === 'function') {
    if (m === 'gold_diamond') { const curK = String(document.getElementById('inv-karat')?.value || document.getElementById('pos-karat')?.value || '21').replace(/[^0-9]/g, '') || '21'; setPosBarcodePrefix(`GD${curK}`, ''); }
    else if (m === 'jewelry') setPosBarcodePrefix('DIA', 'diamond');
    else if (m === 'silver') setPosBarcodePrefix('SLV925', '');
    else if (m === 'rosary_gem') setPosBarcodePrefix('RSR', '');
    else if (m === 'luxury_watch') setPosBarcodePrefix('WTC', '');
    else setPosBarcodePrefix('QRK21', '');
  }
  const placeholders = {
    gold_diamond: 'اكتب رقم باركود الذهب + الألماس (مثل 001)...',
    gold: 'اكتب باركود قطعة الذهب يدوياً...',
    jewelry: 'اكتب باركود قطعة الألماس أو المجوهرات...',
    silver: 'اكتب باركود قطعة الفضة 925 يدوياً...',
    rosary_gem: 'اكتب باركود السبحة أو الحجر الكريم...',
    luxury_watch: 'اكتب باركود الساعة أو الرقم التسلسلي...'
  };
  const scanInp = document.getElementById('mark-manual-barcode-input') || document.getElementById('pos-barcode-scan-input');
  if (scanInp) scanInp.placeholder = placeholders[m];
  const prevIdx = document.getElementById('selected-preview-index');
  if (prevIdx) prevIdx.value = '';
  const markIdx = document.getElementById('mark-inventory-selected-idx');
  if (markIdx) markIdx.value = '';
  const markLbl = document.getElementById('mark-inventory-picker-label');
  if (markLbl) markLbl.textContent = '-- اختر قطعة من المخزن --';
  if (typeof updatePosPreview === 'function') updatePosPreview();
}
window.setPosCategoryMode = setPosCategoryMode;

function setScrapCategoryMode(mode) {
  const m = ['jewelry', 'rosary_gem', 'luxury_watch'].includes(mode) ? mode : 'gold';
  const inp = document.getElementById('scrap-category-mode');
  if (inp) inp.value = m;
  const map = {
    gold: ['btn-scrap-cat-gold', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    jewelry: ['btn-scrap-cat-jewelry', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    rosary_gem: ['btn-scrap-cat-rosary', 'bg-amber-500 text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer'],
    luxury_watch: ['btn-scrap-cat-watch', 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1 rounded-lg cursor-pointer']
  };
  Object.entries(map).forEach(([k, [id, actCls, inactCls]]) => {
    const el = document.getElementById(id);
    if (el) el.className = k === m ? actCls : inactCls;
  });
  const jFields = document.getElementById('scrap-jewelry-fields');
  const gFields = document.getElementById('scrap-gold-only-fields');
  const kBtn = document.getElementById('scrap-karat-btn');
  const isNonGold = m !== 'gold';
  const hideGoldFields = (m === 'rosary_gem' || m === 'luxury_watch');
  if (jFields) jFields.classList.toggle('hidden', !isNonGold);
  if (gFields) gFields.classList.toggle('hidden', hideGoldFields);
  if (kBtn) kBtn.classList.toggle('hidden', hideGoldFields);
  const specInp = document.getElementById('scrap-diamond-specs');
  if (specInp) {
    specInp.placeholder = m === 'rosary_gem'
      ? 'مواصفات السبحة / الحجر (النوع، عدد الخرزات، المقاس)...'
      : (m === 'luxury_watch' ? 'مواصفات الساعة (الماركة، الموديل، الرقم التسلسلي، العلبة)...' : 'مواصفات الذهب والألماس (قيراط، نقاوة، شهادة)...');
  }
}
window.setScrapCategoryMode = setScrapCategoryMode;

function setInvQuickCategory(cat) {
  const norm = cat === 'gold_diamond' ? 'gold_diamond' : (cat === 'rosary_gem' ? 'rosary_gem' : (cat === 'luxury_watch' ? 'luxury_watch' : (cat === 'silver' ? 'silver' : (cat === 'gold' ? 'gold' : 'jewelry'))));
  window.__invQuickSpecialty = norm;
  const isNonGold = norm !== 'gold' && norm !== 'gold_diamond';
  const sel = document.getElementById('inv-category');
  if (sel) {
    sel.value = norm === 'gold' ? 'gold' : (norm === 'gold_diamond' ? 'gold_diamond' : (norm === 'silver' ? 'silver' : (norm === 'rosary_gem' ? 'rosary_gem' : (norm === 'luxury_watch' ? 'luxury_watch' : (['diamond', 'luxury_jewelry'].includes(cat) ? cat : 'diamond')))));
  }
  const map = {
    gold: ['btn-inv-quick-gold', 'bg-gold text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer'],
    gold_diamond: ['btn-inv-quick-gold-diamond', 'bg-amber-400 text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow border border-gold', 'text-amber-200 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer border border-gold/30'],
    jewelry: ['btn-inv-quick-jewelry', 'bg-gold text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer'],
    silver: ['btn-inv-quick-silver', 'bg-gold text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer'],
    rosary_gem: ['btn-inv-quick-rosary', 'bg-amber-500 text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer'],
    luxury_watch: ['btn-inv-quick-watch', 'bg-gold text-darkbg font-black px-2.5 py-1.5 rounded-lg cursor-pointer shadow', 'text-amber-300 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer']
  };
  Object.entries(map).forEach(([k, [id, actCls, inactCls]]) => {
    const el = document.getElementById(id);
    if (el) el.className = k === norm ? actCls : inactCls;
  });
  const invKaratBar = document.getElementById('inv-karat-filter-bar');
  if (invKaratBar) invKaratBar.classList.toggle('hidden', isNonGold);
  if (isNonGold && typeof currentInventoryKaratFilter !== 'undefined' && currentInventoryKaratFilter !== 'all') {
    currentInventoryKaratFilter = 'all';
  }
  if (typeof setInventoryPriceMode === 'function') {
    setInventoryPriceMode(isNonGold ? 'fixed' : 'variable');
  }
  if (typeof toggleInvDiamondFields === 'function') toggleInvDiamondFields();
  if (typeof renderInventoryTable === 'function') renderInventoryTable();
}
window.setInvQuickCategory = setInvQuickCategory;

function setInventoryGoldOrigin(origin) {
  const val = String(origin || 'عراقي').trim();
  const inp = document.getElementById('inv-gold-origin');
  if (inp) inp.value = val;
  document.querySelectorAll('[data-gold-origin]').forEach((btn) => {
    const isAct = btn.getAttribute('data-gold-origin') === val;
    btn.className = isAct
      ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-xs shadow cursor-pointer'
      : 'bg-cardbg text-amber-200 border border-gold/35 font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer';
  });
}
window.setInventoryGoldOrigin = setInventoryGoldOrigin;


function renderJewelryAudit(specFilter) {
  const mode = specFilter || document.getElementById('logs-audit-specialty')?.value || 'jewelry';
  const tbody = document.getElementById('jwl-audit-tbody');
  let soldCount = 0;
  let soldCarats = 0;
  let totalSales = 0;
  let totalProfit = 0;
  const rows = [];

  const matchesSpec = (cat, it) => {
    if (mode === 'rosary_gem') return cat === 'rosary_gem';
    if (mode === 'luxury_watch') return cat === 'luxury_watch';
    return ['gold_diamond', 'diamond', 'luxury_jewelry'].includes(cat) || (cat === 'gold' && (Number(it?.diamondCarat) > 0 || Boolean(it?.diamondCert)));
  };

  (tenantDb.logs || []).filter((l) => l.type === 'عملية بيع' && !l.profitReset && isLogInSelectedPeriod(l)).forEach((log) => {
    (log.items || []).forEach((it) => {
      const cat = it.category || 'gold';
      if (!matchesSpec(cat, it)) return;
      const qty = Number(it.qty) || 1;
      const carat = Number(it.diamondCarat) || 0;
      const saleVal = Number(it.totalIqd) || Number(log.totalIqd) || 0;
      const profitVal = Number(it.makingProfit) || 0;
      soldCount += qty;
      soldCarats += carat * qty;
      totalSales += saleVal;
      totalProfit += profitVal;
      const catLbl = cat === 'rosary_gem' ? 'سبحة / حجر' : (cat === 'luxury_watch' ? 'ساعة فاخرة' : (cat === 'diamond' ? 'ألماس حر' : 'مجوهرات / ألماس'));
      const specTxt = cat === 'rosary_gem'
        ? ([it.rosaryStone, it.rosaryBeads ? `${it.rosaryBeads} خرزة` : '', it.rosarySize].filter(Boolean).join(' • ') || '--')
        : (cat === 'luxury_watch' ? ([it.watchBrand, it.watchSerial].filter(Boolean).join(' • ') || '--') : ([it.diamondClarity, it.diamondCert].filter(Boolean).join(' • ') || '--'));
      rows.push(`<tr><td class="p-2.5 font-bold text-white">${escapeHtml(it.name || log.id)}</td><td class="p-2.5 text-sky-300">${catLbl}</td><td class="p-2.5 font-mono text-amber-300">${carat > 0 ? carat.toFixed(2) + ' ct' : '--'}</td><td class="p-2.5 text-slate-300">${escapeHtml(specTxt)}</td><td class="p-2.5 text-emerald-400 font-bold">${formatIQD(saleVal)}</td><td class="p-2.5 text-gold font-bold">${formatIQD(profitVal)}</td></tr>`);
    });
  });

  const remPieces = (tenantDb.inventory || []).filter((it) => it && matchesSpec(it.category || 'gold', it) && (Number(it.qty) || 0) > 0).reduce((s, it) => s + (Number(it.qty) || 0), 0);
  if (document.getElementById('jwl-audit-stock-rem')) document.getElementById('jwl-audit-stock-rem').textContent = `المتوفر بالمخزن: ${remPieces} قطعة`;
  if (document.getElementById('jwl-audit-sold-count')) document.getElementById('jwl-audit-sold-count').textContent = String(soldCount);
  if (document.getElementById('jwl-audit-sold-carat')) document.getElementById('jwl-audit-sold-carat').textContent = `${soldCarats.toFixed(2)} ct`;
  if (document.getElementById('jwl-audit-sales-total')) document.getElementById('jwl-audit-sales-total').textContent = formatIQD(totalSales);
  if (document.getElementById('jwl-audit-profit-total')) document.getElementById('jwl-audit-profit-total').textContent = formatIQD(totalProfit);
  if (tbody) tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="6" class="p-4 text-center text-slate-500">لا توجد مبيعات مطابقة لهذا التخصص بعد.</td></tr>';
}
window.renderJewelryAudit = renderJewelryAudit;

function setLogsAuditSpecialty(mode) {
  const m = ['jewelry', 'rosary_gem', 'luxury_watch'].includes(mode) ? mode : 'gold';
  const inp = document.getElementById('logs-audit-specialty');
  if (inp) inp.value = m;
  const map = {
    gold: ['btn-logs-spec-gold', 'bg-gold text-darkbg font-black px-3 py-2 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-gold/40 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer'],
    jewelry: ['btn-logs-spec-jewelry', 'bg-gold text-darkbg font-black px-3 py-2 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-gold/40 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer'],
    rosary_gem: ['btn-logs-spec-rosary', 'bg-amber-500 text-darkbg font-black px-3 py-2 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-amber-400/40 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer'],
    luxury_watch: ['btn-logs-spec-watch', 'bg-gold text-darkbg font-black px-3 py-2 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-gold/40 text-amber-300 font-bold px-3 py-2 rounded-xl cursor-pointer']
  };
  Object.entries(map).forEach(([k, [id, actCls, inactCls]]) => {
    const el = document.getElementById(id);
    if (el) el.className = k === m ? actCls : inactCls;
  });
  document.getElementById('logs-gold-audit-card')?.classList.toggle('hidden', m !== 'gold');
  document.getElementById('logs-jewelry-audit-card')?.classList.toggle('hidden', m === 'gold');
  if (m !== 'gold') renderJewelryAudit(m);
  else if (typeof renderMithqalMakingAudit === 'function') renderMithqalMakingAudit();
}
window.setLogsAuditSpecialty = setLogsAuditSpecialty;


var LUXURY_PLAN_OPTIONS = [
  { id: 'mark', icon: '⚜️', title: 'باقة Mark الفاخرة', desc: 'الذهب، المخزن، الكاشير، الديون، والمعرض' },
  { id: 'aidel', icon: '🛡️', title: 'باقة ايدل (Aidel)', desc: 'إدارة متوازنة مع تحليلات ومزامنة ذكية' },
  { id: 'trader', icon: '⚖️', title: 'باقة تاجر الجملة', desc: 'مبيعات التجار، ذمم الذهب والدولار، والختم' },
  { id: 'trader_elite', icon: '👑', title: 'باقة تاجر نخبة (Mark + المجوهرات + التاجر)', desc: 'تجمع باقة Mark + باقة المجوهرات + باقة تاجر الجملة في نظام واحد' },
  { id: 'jewelry', icon: '💎', title: 'باقة المجوهرات', desc: 'معزولة للمجوهرات والألماس والساعات — ديون دينار ودولار فقط' },
  { id: 'quality', icon: '✨', title: 'باقة كواليتي للذهب والمجوهرات', desc: 'إدارة متكاملة للذهب والألماس والمجوهرات الفاخرة' },
  { id: 'pro', icon: '🌟', title: 'باقة ENKIMOR PRO', desc: 'النظام المتكامل للذهب والمجوهرات والجملة' },
  { id: 'studio', icon: '🧊', title: 'باقة Studio 3D', desc: 'كل المميزات + مجسمات 3D وباركود متسلسل' }
];

function openLuxuryPlanPicker() {
  const canSw = Boolean(tenantDb?.can_switch || tenantDb?.meta?.canSwitch) || (typeof isCurrentUserAdminPrivileged === 'function' && isCurrentUserAdminPrivileged());
  if (!canSw) {
    showToast('تغيير الباقة متاح للمشتركين المصرح لهم فقط', 'warning');
    return;
  }
  const modal = document.getElementById('luxury-plan-picker-modal');
  const list = document.getElementById('luxury-plan-picker-list');
  const current = String(tenantDb?.meta?.activeMode || tenantDb?.active_plan || tenantDb?.meta?.plan || document.getElementById('unified-plan-select')?.value || 'mark').trim().toLowerCase();
  if (list) {
    const allowedPlans = getAllowedPlansForCurrentTenant();
    const visiblePlans = LUXURY_PLAN_OPTIONS.filter((p) => allowedPlans.includes(p.id));
    list.innerHTML = (visiblePlans.length ? visiblePlans : LUXURY_PLAN_OPTIONS).map((p) => {
      const active = p.id === current;
      return `
        <button type="button" onclick="selectLuxuryPlanOption('${p.id}')" class="w-full text-right p-3 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${active ? 'bg-gradient-to-l from-amber-500/20 to-darkbg border-gold shadow-lg' : 'bg-darkbg/90 border-slate-800 hover:border-gold/60'}">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-9 h-9 rounded-xl ${active ? 'gold-gradient text-darkbg' : 'bg-cardbg border border-gold/35 text-gold'} flex items-center justify-center text-base shrink-0">${p.icon}</span>
            <div class="min-w-0">
              <div class="text-xs font-black ${active ? 'text-gold' : 'text-white'} truncate">${p.title}</div>
              <div class="text-[10px] text-slate-400 truncate">${p.desc}</div>
            </div>
          </div>
          ${active ? '<span class="text-[10px] bg-gold text-darkbg font-black px-2 py-0.5 rounded-full shrink-0">مفعّلة</span>' : '<i class="fa-solid fa-chevron-left text-[10px] text-slate-500"></i>'}
        </button>
      `;
    }).join('');
  }
  if (modal) {
    modal.style.zIndex = '10150';
    modal.classList.remove('hidden');
  }
}
function closeLuxuryPlanPicker() {
  document.getElementById('luxury-plan-picker-modal')?.classList.add('hidden');
}
function selectLuxuryPlanOption(planId) {
  closeLuxuryPlanPicker();
  const sel = document.getElementById('unified-plan-select');
  if (sel) sel.value = planId;
  if (typeof switchWorkspacePlanMode === 'function') switchWorkspacePlanMode(planId);
}
window.openLuxuryPlanPicker = openLuxuryPlanPicker;
window.closeLuxuryPlanPicker = closeLuxuryPlanPicker;
window.selectLuxuryPlanOption = selectLuxuryPlanOption;

var LUXURY_CATEGORY_OPTIONS = [
  { id: 'gold', icon: '🥇', title: 'الذهب صافي', desc: 'وزن غرام + عيار + سعر متغير حسب السوق أو ثابت' },
  { id: 'gold_diamond', icon: '💎', title: 'الذهب والألماس', desc: 'وزن الذهب متغير + قيمة ألماس ثابتة، أو سعر قطعة ثابت' },
  { id: 'diamond', icon: '💠', title: 'ألماس حر / سوليتير', desc: 'سعر ثابت حسب القيراط والنقاوة والشهادة — بدون عيار الذهب' },
  { id: 'luxury_jewelry', icon: '✨', title: 'مجوهرات فاخرة', desc: 'أطقم وتصاميم فاخرة بسعر ثابت — بدون عيار الذهب' },
  { id: 'silver', icon: '🥈', title: 'فضة إيطالية 925 / خام', desc: 'سعر ثابت للقطعة أو وزن × غرام الفضة — معزولة عن الذهب' },
  { id: 'rosary_gem', icon: '📿', title: 'سبح وأحجار كريمة', desc: 'سعر ثابت حسب نوع الحجر والخرزات والمقاس' },
  { id: 'luxury_watch', icon: '⌚', title: 'ساعات فاخرة', desc: 'سعر ثابت حسب الماركة والموديل والرقم التسلسلي' }
];

function openLuxuryCategoryPicker() {
  const modal = document.getElementById('luxury-category-picker-modal');
  const list = document.getElementById('luxury-category-picker-list');
  const current = document.getElementById('inv-category')?.value || 'gold';
  if (list) {
    const isJewOnlyPlan = tenantDb?.meta?.activeMode === 'jewelry';
    const visibleCats = isJewOnlyPlan
      ? LUXURY_CATEGORY_OPTIONS.filter((c) => c.id !== 'gold')
      : LUXURY_CATEGORY_OPTIONS;
    list.innerHTML = visibleCats.map((c) => {
      const active = c.id === current;
      return `
        <button type="button" onclick="selectLuxuryCategoryOption('${c.id}')" class="w-full text-right p-3 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${active ? 'bg-gradient-to-l from-sky-500/20 to-darkbg border-gold shadow-lg' : 'bg-darkbg/90 border-slate-800 hover:border-gold/60'}">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-9 h-9 rounded-xl ${active ? 'bg-gold text-darkbg' : 'bg-cardbg border border-gold/35 text-gold'} flex items-center justify-center text-base shrink-0">${c.icon}</span>
            <div class="min-w-0">
              <div class="text-xs font-black ${active ? 'text-gold' : 'text-white'} truncate">${c.title}</div>
              <div class="text-[10px] text-slate-400">${c.desc}</div>
            </div>
          </div>
          ${active ? '<span class="text-[10px] bg-gold text-darkbg font-black px-2 py-0.5 rounded-full shrink-0">مختار</span>' : '<i class="fa-solid fa-chevron-left text-[10px] text-slate-500"></i>'}
        </button>
      `;
    }).join('');
  }
  if (modal) modal.classList.remove('hidden');
}
function closeLuxuryCategoryPicker() {
  document.getElementById('luxury-category-picker-modal')?.classList.add('hidden');
}
function selectLuxuryCategoryOption(catId) {
  closeLuxuryCategoryPicker();
  const sel = document.getElementById('inv-category');
  if (sel) sel.value = catId;
  if (typeof toggleInvDiamondFields === 'function') toggleInvDiamondFields();
}
window.openLuxuryCategoryPicker = openLuxuryCategoryPicker;
window.closeLuxuryCategoryPicker = closeLuxuryCategoryPicker;
window.selectLuxuryCategoryOption = selectLuxuryCategoryOption;

function quickResetInventoryAll() {
  const cnt = Array.isArray(tenantDb?.inventory) ? tenantDb.inventory.length : 0;
  if (!cnt) {
    showToast('المخزن فارغ بالفعل', 'warning');
    return;
  }
  const doClear = () => {
    tenantDb.inventory = [];
    if (typeof cart !== 'undefined' && Array.isArray(cart) && cart.length) cart = [];
    saveTenantDb(true);
    renderAll();
    showToast('تم تصفير المخزن بالكامل إلى 0 ✅', 'success');
  };
  if (typeof openAramkyConfirm === 'function') {
    openAramkyConfirm('تصفير المخزن بالكامل', `هل تريد حذف جميع قطع المخزن (${cnt} موديل) وتصفير المخزن إلى 0؟`, doClear);
  } else {
    doClear();
  }
}
window.quickResetInventoryAll = quickResetInventoryAll;
window.openResetSystemModal = openResetSystemModal;
window.closeResetSystemModal = closeResetSystemModal;
window.confirmSystemReset = confirmSystemReset;

window.__pubSelectedCategory = 'all';
window.__pubSelectedKarat = 'all';
function openPublicMarketplaceFilterSheet() {
  if (typeof renderPublicMarketplaceKaratBar === 'function') renderPublicMarketplaceKaratBar();
  document.getElementById('pub-mkt-filter-sheet')?.classList.remove('hidden');
}
window.openPublicMarketplaceFilterSheet = openPublicMarketplaceFilterSheet;

function closePublicMarketplaceFilterSheet() {
  document.getElementById('pub-mkt-filter-sheet')?.classList.add('hidden');
}
window.closePublicMarketplaceFilterSheet = closePublicMarketplaceFilterSheet;

function renderPublicMarketplaceKaratBar() {
  const bar = document.getElementById('pub-karat-filter-bar');
  if (!bar) return;
  bar.classList.remove('hidden');
  const curK = String(window.__pubSelectedKarat || 'all');
  const goldKarats = ['24', '22', '21', '18', '14', '12', '10', '9', '8', '6'];
  const silverPurities = ['999', '950', '925', '900', '800'];
  const btnStyle = (active) => active
    ? 'background:#C9A84C;color:#0B0B0D;font-weight:700;border:1px solid #C9A84C;'
    : 'background:#0B0B0D;color:#F5F3EE;font-weight:600;border:1px solid rgba(201,168,76,0.22);';
  bar.innerHTML = `
    <div style="width:100%;" class="space-y-3">
      <div>
        <span class="pm-karat-group-label">عيارات الذهب</span>
        <div class="pm-karat-grid">
          <button type="button" onclick="setPublicMarketplaceKarat('all')" style="${btnStyle(curK === 'all')}" class="cursor-pointer">الكل</button>
          ${goldKarats.map((k) => `<button type="button" onclick="setPublicMarketplaceKarat('${k}')" style="${btnStyle(curK === k)}" class="cursor-pointer num-ltr">${k}K</button>`).join('')}
        </div>
      </div>
      <div>
        <span class="pm-karat-group-label">عيارات الفضة</span>
        <div class="pm-karat-grid">
          ${silverPurities.map((p) => `<button type="button" onclick="setPublicMarketplaceCategory('silver');setPublicMarketplaceKarat('${p}')" style="${btnStyle(curK === p)}" class="cursor-pointer num-ltr">${p}</button>`).join('')}
        </div>
      </div>
    </div>
  `;
}
window.renderPublicMarketplaceKaratBar = renderPublicMarketplaceKaratBar;

function setPublicMarketplaceKarat(k) {
  window.__pubSelectedKarat = String(k || 'all');
  renderPublicMarketplaceKaratBar();
  if (typeof renderPublicMarketplace === 'function') renderPublicMarketplace();
}
window.setPublicMarketplaceKarat = setPublicMarketplaceKarat;

function setPublicMarketplaceCategory(cat) {
  window.__pubSelectedCategory = cat || 'all'; if (typeof window.syncPubKaratStrip === 'function') window.syncPubKaratStrip(window.__pubSelectedCategory);
  if (window.__pubSelectedCategory !== 'gold' && window.__pubSelectedCategory !== 'silver') {
    window.__pubSelectedKarat = 'all';
  }
  const map = {
    all: 'pub-cat-all',
    gold: 'pub-cat-gold',
    diamond: 'pub-cat-diamond',
    luxury_jewelry: 'pub-cat-luxury',
    silver: 'pub-cat-silver',
    rosary_gem: 'pub-cat-rosary',
    luxury_watch: 'pub-cat-watch'
  };
  Object.entries(map).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('pub-cat-tab');
      el.classList.toggle('active', window.__pubSelectedCategory === k);
    }
  });
  renderPublicMarketplaceKaratBar();
  if (typeof renderPublicMarketplace === 'function') renderPublicMarketplace();
}
window.setPublicMarketplaceCategory = setPublicMarketplaceCategory;

function openPublicMarketplaceItemDetails(storeCode, itemIdx) {
  const clean = String(storeCode || '').trim().toUpperCase();
  const store = __pubMarketCache.find((s) => String(s?.code || '').trim().toUpperCase() === clean);
  if (!store || !Array.isArray(store.items) || !store.items[itemIdx]) return;
  if (isAuthenticatedUser && tenantDb && !__savedAuthTenantDbBackup) {
    try { __savedAuthTenantDbBackup = JSON.stringify(tenantDb); } catch (_) { __savedAuthTenantDbBackup = null; }
  }
  __activePublicStorePrices = store.prices || DEFAULT_PRICES;
  if (!tenantDb) tenantDb = JSON.parse(JSON.stringify(DEFAULT_DB || {}));
  tenantDb.storeSettings = store.storeSettings || { name: store.storeName, phone: store.phone, address: store.address || '--', bio: store.bio || '' };
  tenantDb.inventory = store.items;
  tenantDb.prices = store.prices || DEFAULT_PRICES;
  window.__activePublicStoreCode = clean;
  window.__openedFromPublicMarketplace = true;
  publicStorefrontMode = true;
  openStorefrontItemDetails(itemIdx);
}
window.openPublicMarketplaceItemDetails = openPublicMarketplaceItemDetails;


// =========================================================
// v113: INVOICE OUTPUT MODE, STORE SPECIALTY BADGES, & IMPORT CALCULATOR
// =========================================================
function setPosInvoiceOutputMode(mode) {
  const clean = ['print', 'manual', 'whatsapp'].includes(mode) ? mode : 'print';
  const hid = document.getElementById('pos-invoice-mode');
  if (hid) hid.value = clean;
  const map = {
    print: ['btn-pos-inv-print', 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-gold/40 text-gold font-bold px-3 py-1.5 rounded-xl cursor-pointer'],
    manual: ['btn-pos-inv-manual', 'bg-amber-400 text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-amber-400/45 text-amber-200 font-bold px-3 py-1.5 rounded-xl cursor-pointer'],
    whatsapp: ['btn-pos-inv-whatsapp', 'bg-[#C9A84C] text-[#0B0B0D] font-black px-3 py-1.5 rounded-xl cursor-pointer shadow', 'bg-cardbg border border-emerald-400/45 text-emerald-300 font-bold px-3 py-1.5 rounded-xl cursor-pointer']
  };
  Object.entries(map).forEach(([k, [id, act, inact]]) => {
    const el = document.getElementById(id);
    if (el) el.className = clean === k ? act : inact;
  });
  const cashBtn = document.getElementById('btn-pos-cash-sale');
  if (cashBtn) {
    if (clean === 'manual') cashBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> إتمام البيع (فاتورة يدوية بدون طباعة)';
    else if (clean === 'whatsapp') cashBtn.innerHTML = '<i class="fa-brands fa-whatsapp"></i> إتمام البيع وإرسال واتساب';
    else cashBtn.innerHTML = '<i class="fa-solid fa-money-bill-wave"></i> إتمام البيع وطباعة الفاتورة';
  }
}
window.setPosInvoiceOutputMode = setPosInvoiceOutputMode;

function classifyStoreSpecialtyType(items, planHint) {
  const p = String(planHint || '').trim().toLowerCase();
  const list = Array.isArray(items) ? items : [];
  let hasGold = false;
  let hasJewelry = false;
  list.forEach((it) => {
    const cat = String(it?.category || 'gold').trim().toLowerCase();
    if (cat === 'gold') hasGold = true;
    else if (cat === 'gold_diamond') { hasGold = true; hasJewelry = true; }
    else if (['diamond', 'luxury_jewelry', 'rosary_gem', 'luxury_watch'].includes(cat)) hasJewelry = true;
  });
  if (p === 'jewelry' && !hasGold) {
    return {
      type: 'jewelry_showroom',
      label: '💎 معرض مجوهرات وألماس',
      badgeClass: 'text-[10px] bg-sky-500/20 text-sky-300 border border-sky-400/50 px-2.5 py-0.5 rounded-full font-black shrink-0'
    };
  }
  if ((hasGold && hasJewelry) || p === 'quality') {
    return {
      type: 'gold_and_jewelry',
      label: '👑 الذهب ومجوهرات',
      badgeClass: 'text-[10px] bg-purple-500/20 text-purple-200 border border-purple-400/50 px-2.5 py-0.5 rounded-full font-black shrink-0'
    };
  }
  if (hasJewelry && !hasGold) {
    return {
      type: 'jewelry_showroom',
      label: '💎 معرض مجوهرات وألماس',
      badgeClass: 'text-[10px] bg-sky-500/20 text-sky-300 border border-sky-400/50 px-2.5 py-0.5 rounded-full font-black shrink-0'
    };
  }
  return {
    type: 'goldsmith',
    label: '🥇 صايغ الذهب',
    badgeClass: 'text-[10px] bg-gold/20 text-gold border border-gold/45 px-2.5 py-0.5 rounded-full font-black shrink-0'
  };
}
window.classifyStoreSpecialtyType = classifyStoreSpecialtyType;

function setPublicMarketplaceStoreType(stype) {
  window.__pubSelectedStoreType = stype || 'all';
  const btns = {
    all: 'pub-stype-all',
    goldsmith: 'pub-stype-goldsmith',
    jewelry_showroom: 'pub-stype-jewelry',
    gold_and_jewelry: 'pub-stype-hybrid'
  };
  Object.entries(btns).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = window.__pubSelectedStoreType === k
      ? 'bg-amber-400 text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer shadow'
      : 'bg-darkbg text-slate-200 border border-slate-700 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  });
  if (typeof renderPublicMarketplace === 'function') renderPublicMarketplace();
}
window.setPublicMarketplaceStoreType = setPublicMarketplaceStoreType;

var __importCalcRows = [];

var IMPORT_LUXURY_CATEGORIES = [
  { id: 'diamond', label: '💎 ألماس' },
  { id: 'luxury_jewelry', label: '✨ مجوهرات' },
  { id: 'silver', label: '🥈 فضة 925' },
  { id: 'gold_diamond', label: '👑 الذهب + الألماس' },
  { id: 'rosary_gem', label: '📿 سبح' },
  { id: 'luxury_watch', label: '⌚ ساعات' }
];

function createEmptyImportCalcRow() {
  return {
    name: '',
    category: 'luxury_jewelry',
    specs: '',
    barcode: '',
    condition: 'new',
    image: '',
    qty: 1,
    unitBuy: 0,
    itemExtra: 0,
    profitPct: 25,
    manualFinalPrice: '',
    diamondCarat: '',
    diamondClarity: '',
    diamondCert: '',
    silverPurity: '925 إيطالي',
    silverWeight: '',
    silverOrigin: '',
    silverStyle: '',
    rosaryStone: '',
    rosaryBeads: '',
    rosarySize: '',
    rosaryCap: '',
    watchBrand: '',
    watchSerial: '',
    watchCondition: '',
    watchMovement: '',
    goldWeight: '',
    goldKarat: '21'
  };
}

function initImportCalcIfEmpty() {
  if (!__importCalcRows.length) {
    __importCalcRows = [createEmptyImportCalcRow()];
    renderImportCalcRows();
  }
}

function handleImportRowImageUpload(idx, ev) {
  const file = ev?.target?.files?.[0];
  if (!file || !__importCalcRows[idx]) return;
  const r = new FileReader();
  r.onload = async (e) => {
    const raw = String(e.target?.result || '');
    if (!raw) return;
    const compressed = typeof compressImageDataUrl === 'function' ? await compressImageDataUrl(raw, 650, 0.8) : raw;
    __importCalcRows[idx].image = compressed;
    renderImportCalcRows();
  };
  r.readAsDataURL(file);
}
window.handleImportRowImageUpload = handleImportRowImageUpload;

function setImportCalcCurrency(curr) {
  const c = curr === 'iqd' ? 'iqd' : 'usd';
  const inp = document.getElementById('imp-currency');
  if (inp) inp.value = c;
  const bUsd = document.getElementById('btn-imp-curr-usd');
  const bIqd = document.getElementById('btn-imp-curr-iqd');
  if (bUsd) bUsd.className = c === 'usd' ? 'bg-[#C9A84C] text-[#0B0B0D] font-black px-3 py-1.5 rounded-xl cursor-pointer shadow' : 'bg-darkbg border border-emerald-500/40 text-emerald-300 font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  if (bIqd) bIqd.className = c === 'iqd' ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl cursor-pointer shadow' : 'bg-darkbg border border-gold/40 text-gold font-bold px-3 py-1.5 rounded-xl cursor-pointer';
  recalcImportLandedCosts();
}

function addImportCalcRow() {
  __importCalcRows.push(createEmptyImportCalcRow());
  renderImportCalcRows();
}

function removeImportCalcRow(idx) {
  if (__importCalcRows.length <= 1) {
    __importCalcRows = [createEmptyImportCalcRow()];
  } else {
    __importCalcRows.splice(idx, 1);
  }
  renderImportCalcRows();
}

function resetImportCalcRows() {
  if (document.getElementById('imp-fee-transfer')) document.getElementById('imp-fee-transfer').value = '';
  if (document.getElementById('imp-fee-shipping')) document.getElementById('imp-fee-shipping').value = '';
  if (document.getElementById('imp-fee-customs')) document.getElementById('imp-fee-customs').value = '';
  __importCalcRows = [createEmptyImportCalcRow()];
  renderImportCalcRows();
}

function setImportRowCategory(idx, cat) {
  if (!__importCalcRows[idx]) return;
  __importCalcRows[idx].category = cat;
  renderImportCalcRows();
}

function setImportRowCondition(idx, cond) {
  if (!__importCalcRows[idx]) return;
  __importCalcRows[idx].condition = cond === 'used' ? 'used' : 'new';
  renderImportCalcRows();
}

function updateImportCalcField(idx, field, val) {
  if (!__importCalcRows[idx]) return;
  if (field === 'manualFinalPrice') {
    const raw = String(val ?? '').trim();
    __importCalcRows[idx].manualFinalPrice = raw === '' ? '' : Math.max(0, Number(raw) || 0);
  } else if (['qty', 'unitBuy', 'itemExtra', 'profitPct'].includes(field)) {
    __importCalcRows[idx][field] = Math.max(0, Number(val) || 0);
    if (field === 'profitPct') __importCalcRows[idx].manualFinalPrice = '';
  } else {
    __importCalcRows[idx][field] = String(val || '');
  }
  recalcImportLandedCosts();
}

function renderImportCalcRows() {
  const host = document.getElementById('imp-items-rows');
  if (!host) return;
  const activeM = tenantDb?.meta?.activeMode || 'mark';
  const isJewModeImp = activeM === 'jewelry' || activeM === 'quality';
  const allowGoldDiamond = ['jewelry', 'quality', 'trader', 'trader_elite', 'studio'].includes(activeM);
  const cats = allowGoldDiamond ? IMPORT_LUXURY_CATEGORIES : IMPORT_LUXURY_CATEGORIES.filter((c) => c.id !== 'gold_diamond');

  host.innerHTML = __importCalcRows.map((r, i) => {
    if (!allowGoldDiamond && r.category === 'gold_diamond') r.category = 'luxury_jewelry';
    const pfx = getOrganizedImportCategoryPrefix(r.category);
    const catPills = cats.map((c) => {
      const act = r.category === c.id;
      return `<button type="button" onclick="setImportRowCategory(${i}, '${c.id}')" class="${act ? 'gold-gradient text-darkbg font-black shadow' : 'bg-cardbg text-slate-300 border border-slate-700 hover:border-[#D4AF37]/60 font-bold'} px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer transition">${c.label}</button>`;
    }).join('');
    const isNew = (r.condition || 'new') !== 'used';
    const isSilver = r.category === 'silver';
    const isGoldDiamond = r.category === 'gold_diamond' && allowGoldDiamond;
    const isDiamondOrJwl = ['diamond', 'luxury_jewelry'].includes(r.category);
    const isRosary = r.category === 'rosary_gem';
    const isWatch = r.category === 'luxury_watch';

    const customDutyLabel = isSilver
      ? 'كمرك الفضة الخاص (للقطعة):'
      : (isGoldDiamond ? 'كمرك الأحجار والصياغة:' : 'كمرك / فحص خاص بالقطعة:');

    let specialtyFieldsHtml = '';
    if (isDiamondOrJwl) {
      specialtyFieldsHtml = `
        <div class="bg-sky-950/25 border border-sky-400/35 rounded-xl p-2.5 space-y-2">
          <span class="text-[11px] text-sky-300 font-black block"><i class="fa-solid fa-gem"></i> تفاصيل الألماس والمجوهرات (تُحفظ بالمخزن):</span>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="number" step="0.01" value="${escapeHtml(r.diamondCarat || '')}" oninput="updateImportCalcField(${i}, 'diamondCarat', this.value)" placeholder="وزن الألماس (قيراط مثلاً 0.85)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.diamondClarity || '')}" oninput="updateImportCalcField(${i}, 'diamondClarity', this.value)" placeholder="النقاوة واللون (مثلاً VVS1 / D-F)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.diamondCert || '')}" oninput="updateImportCalcField(${i}, 'diamondCert', this.value)" placeholder="رقم الشهادة (GIA / IGI)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
          </div>
        </div>`;
    } else if (isSilver) {
      specialtyFieldsHtml = `
        <div class="bg-slate-900/90 border border-slate-500/45 rounded-xl p-2.5 space-y-2">
          <span class="text-[11px] text-slate-200 font-black block"><i class="fa-solid fa-coins"></i> تفاصيل الفضة 925 وكمركها المستقل (تُحفظ بالمخزن):</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <div class="col-span-full grid grid-cols-3 gap-1.5 text-[11px]">
              ${['925 إيطالي', '999 خام', '800 فضة'].map((sp) => {
                const active = (r.silverPurity || '925 إيطالي') === sp;
                return `<button type="button" onclick="updateImportCalcField(${i}, 'silverPurity', '${sp}'); renderImportCalcRows();" class="${active ? 'bg-slate-200 text-slate-950 font-black shadow' : 'bg-cardbg text-slate-200 border border-slate-600 font-bold'} py-2 px-2 rounded-xl cursor-pointer transition">🥈 ${sp}</button>`;
              }).join('')}
            </div>
            <input type="number" step="0.01" value="${escapeHtml(r.silverWeight || '')}" oninput="updateImportCalcField(${i}, 'silverWeight', this.value)" placeholder="وزن الفضة (غرام)" class="bg-cardbg border border-slate-500/45 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.silverOrigin || '')}" oninput="updateImportCalcField(${i}, 'silverOrigin', this.value)" placeholder="المنشأ / الدمغة (إيطالي، تركي...)" class="bg-cardbg border border-slate-500/45 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.silverStyle || '')}" oninput="updateImportCalcField(${i}, 'silverStyle', this.value)" placeholder="نوع القطعة (محبس، سلسلة، سوار)" class="bg-cardbg border border-slate-500/45 rounded-xl p-2 text-xs text-white outline-none">
          </div>
        </div>`;
    } else if (isRosary) {
      specialtyFieldsHtml = `
        <div class="bg-amber-950/25 border border-amber-500/35 rounded-xl p-2.5 space-y-2">
          <span class="text-[11px] text-amber-300 font-black block"><i class="fa-solid fa-spa"></i> تفاصيل السبحة / الحجر الكريم (تُحفظ بالمخزن):</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <input type="text" value="${escapeHtml(r.rosaryStone || '')}" oninput="updateImportCalcField(${i}, 'rosaryStone', this.value)" placeholder="نوع الحجر (كهرب، عقيق، فيروز)" class="bg-cardbg border border-amber-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="number" value="${escapeHtml(r.rosaryBeads || '')}" oninput="updateImportCalcField(${i}, 'rosaryBeads', this.value)" placeholder="عدد الخرزات (33 / 45 / 99)" class="bg-cardbg border border-amber-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.rosarySize || '')}" oninput="updateImportCalcField(${i}, 'rosarySize', this.value)" placeholder="مقاس الخرزة (مثلاً 10mm)" class="bg-cardbg border border-amber-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.rosaryCap || '')}" oninput="updateImportCalcField(${i}, 'rosaryCap', this.value)" placeholder="الطربوش / الصياغة (فضة 925 / الذهب)" class="bg-cardbg border border-amber-500/35 rounded-xl p-2 text-xs text-white outline-none">
          </div>
        </div>`;
    } else if (isWatch) {
      specialtyFieldsHtml = `
        <div class="bg-emerald-950/25 border border-emerald-500/35 rounded-xl p-2.5 space-y-2">
          <span class="text-[11px] text-emerald-300 font-black block"><i class="fa-solid fa-clock"></i> تفاصيل الساعة الفاخرة (تُحفظ بالمخزن):</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <input type="text" value="${escapeHtml(r.watchBrand || '')}" oninput="updateImportCalcField(${i}, 'watchBrand', this.value)" placeholder="الماركة والموديل (Rolex Datejust)" class="bg-cardbg border border-emerald-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.watchSerial || '')}" oninput="updateImportCalcField(${i}, 'watchSerial', this.value)" placeholder="الرقم التسلسلي (Serial No.)" class="bg-cardbg border border-emerald-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.watchCondition || '')}" oninput="updateImportCalcField(${i}, 'watchCondition', this.value)" placeholder="الحالة (جديد/مستخدم + العلبة)" class="bg-cardbg border border-emerald-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.watchMovement || '')}" oninput="updateImportCalcField(${i}, 'watchMovement', this.value)" placeholder="الحركة (أوتوماتيك / كوارتز)" class="bg-cardbg border border-emerald-500/35 rounded-xl p-2 text-xs text-white outline-none">
          </div>
        </div>`;
    } else if (isGoldDiamond) {
      const karatSelectHtml = `<select onchange="updateImportCalcField(${i}, 'goldKarat', this.value)" class="bg-cardbg border border-gold/40 rounded-xl p-2 text-xs text-gold font-bold outline-none">
              ${['24','22','21','20','18','16','14','12','10','9','8'].map((k) => `<option value="${k}" ${String(r.goldKarat || '21') === k ? 'selected' : ''}>عيار ${k}</option>`).join('')}
            </select>`;
      specialtyFieldsHtml = `
        <div class="bg-amber-950/30 border border-gold/45 rounded-xl p-2.5 space-y-2">
          <span class="text-[11px] text-amber-200 font-black block"><i class="fa-solid fa-crown text-gold"></i> الذهب والألماس (معزول عن الذهب الصافي — اختر العيار):</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input type="number" step="0.01" value="${escapeHtml(r.goldWeight || '')}" oninput="updateImportCalcField(${i}, 'goldWeight', this.value)" placeholder="وزن الذهب (غ)" class="bg-cardbg border border-gold/40 rounded-xl p-2 text-xs text-gold font-bold outline-none">
            ${karatSelectHtml}
            <input type="number" step="0.01" value="${escapeHtml(r.diamondCarat || '')}" oninput="updateImportCalcField(${i}, 'diamondCarat', this.value)" placeholder="وزن الألماس (قيراط)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.diamondClarity || '')}" oninput="updateImportCalcField(${i}, 'diamondClarity', this.value)" placeholder="النقاوة واللون (VVS1)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="text" value="${escapeHtml(r.diamondCert || '')}" oninput="updateImportCalcField(${i}, 'diamondCert', this.value)" placeholder="الشهادة (GIA / IGI)" class="bg-cardbg border border-sky-500/35 rounded-xl p-2 text-xs text-white outline-none">
            <input type="number" step="0.01" value="${escapeHtml(r.zirconDeductGrams || '')}" oninput="updateImportCalcField(${i}, 'zirconDeductGrams', this.value)" placeholder="ترك زاركون / فصوص (غرام)" class="bg-cardbg border border-rose-400/45 rounded-xl p-2 text-xs text-rose-200 font-bold outline-none">
          </div>
        </div>`;
    }

    return `
    <div class="bg-[#080d1a] border border-[#D4AF37]/40 rounded-2xl p-3.5 sm:p-4 space-y-3 text-xs shadow-lg">
      <div class="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] font-black">قطعة #${i + 1}</span>
          ${r.image ? `<img src="${escapeHtml(r.image)}" class="w-9 h-9 rounded-xl object-cover border border-[#D4AF37]/70 shadow">` : ''}
        </div>
        <button type="button" onclick="removeImportCalcRow(${i})" class="bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer"><i class="fa-solid fa-trash-can"></i> حذف</button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-[11px] text-slate-400 font-bold ml-1">التخصص:</span>
        ${catPills}
      </div>

      ${specialtyFieldsHtml}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div>
          <label class="text-[11px] text-slate-300 font-bold block mb-1 leading-snug">اسم القطعة (للمخزن والمعرض):</label>
          <input type="text" value="${escapeHtml(r.name)}" oninput="updateImportCalcField(${i}, 'name', this.value)" placeholder="مثلاً: خاتم سوليتير 1.2ct" class="w-full bg-cardbg border border-slate-700 focus:border-[#D4AF37] rounded-xl p-2.5 text-white font-bold outline-none">
        </div>
        <div>
          <label class="text-[11px] text-slate-300 font-bold block mb-1 leading-snug">ملاحظات إضافية / مواصفات عامة:</label>
          <input type="text" value="${escapeHtml(r.specs)}" oninput="updateImportCalcField(${i}, 'specs', this.value)" placeholder="أي ملاحظات إضافية عن القطعة..." class="w-full bg-cardbg border border-slate-700 focus:border-[#D4AF37] rounded-xl p-2.5 text-slate-200 outline-none">
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-end">
        <div>
          <label class="text-[11px] text-[#D4AF37] font-bold block mb-1 leading-snug">الباركود المنظم مع المخزن:</label>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
            <input type="text" value="${escapeHtml(r.barcode || '')}" oninput="updateImportCalcField(${i}, 'barcode', this.value)" placeholder="${pfx}-001" class="w-full min-w-0 flex-1 bg-cardbg border border-slate-700 focus:border-[#D4AF37] rounded-xl p-2.5 text-[#D4AF37] font-mono font-bold outline-none">
            <button type="button" onclick="generateOrganizedImportBarcodeForRow(${i})" class="shrink-0 bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/50 text-[#D4AF37] font-black px-3.5 py-2.5 rounded-xl text-[11px] whitespace-nowrap cursor-pointer">توليد باركود</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex items-center gap-1 bg-cardbg border border-slate-700 p-1 rounded-xl">
            <button type="button" onclick="setImportRowCondition(${i}, 'new')" class="${isNew ? 'bg-emerald-500 text-darkbg font-black shadow' : 'text-slate-300 font-bold'} px-3 py-1.5 rounded-lg text-[11px] cursor-pointer">✨ جديد</button>
            <button type="button" onclick="setImportRowCondition(${i}, 'used')" class="${!isNew ? 'bg-amber-400 text-darkbg font-black shadow' : 'text-slate-300 font-bold'} px-3 py-1.5 rounded-lg text-[11px] cursor-pointer">♻️ مستخدم</button>
          </div>
          <label class="flex-1 min-w-[140px] flex items-center justify-center gap-2 bg-cardbg border border-[#D4AF37]/45 hover:border-[#D4AF37] rounded-xl px-3 py-2 text-[#D4AF37] font-black cursor-pointer">
            <i class="fa-solid fa-camera"></i>
            <span>${r.image ? 'تم إرفاق الصورة ✓' : 'صورة القطعة'}</span>
            <input type="file" accept="image/*" onchange="handleImportRowImageUpload(${i}, event)" class="hidden">
          </label>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div><label class="text-[11px] text-slate-300 font-bold block mb-1 leading-snug">الكمية:</label><input type="number" min="1" value="${r.qty || 1}" oninput="updateImportCalcField(${i}, 'qty', this.value)" class="w-full bg-cardbg border border-slate-700 rounded-xl p-2.5 text-white font-bold outline-none"></div>
        <div><label class="text-[11px] text-slate-300 font-bold block mb-1 leading-snug">سعر شراء القطعة:</label><input type="number" step="0.01" value="${r.unitBuy || ''}" oninput="updateImportCalcField(${i}, 'unitBuy', this.value)" placeholder="0" class="w-full bg-cardbg border border-slate-700 rounded-xl p-2.5 text-[#D4AF37] font-bold outline-none"></div>
        <div><label class="text-[11px] text-amber-200 font-bold block mb-1 leading-snug">${customDutyLabel}</label><input type="number" step="0.01" value="${r.itemExtra || ''}" oninput="updateImportCalcField(${i}, 'itemExtra', this.value)" placeholder="0" class="w-full bg-cardbg border border-amber-500/40 rounded-xl p-2.5 text-amber-300 font-bold outline-none"></div>
        <div><label class="text-[11px] text-cyan-200 font-bold block mb-1 leading-snug">نسبة الربح %:</label><input type="number" step="0.5" value="${r.profitPct ?? 25}" oninput="updateImportCalcField(${i}, 'profitPct', this.value)" class="w-full bg-cardbg border border-slate-700 rounded-xl p-2.5 text-cyan-300 font-bold outline-none"></div>
        <div><label class="text-[11px] text-emerald-300 font-black block mb-1 leading-snug">السعر النهائي (تحديدك):</label><input type="number" step="0.01" id="imp-row-final-inp-${i}" value="${r.manualFinalPrice !== '' && r.manualFinalPrice !== undefined ? r.manualFinalPrice : ''}" oninput="updateImportCalcField(${i}, 'manualFinalPrice', this.value)" placeholder="تلقائي أو سعرك" class="w-full bg-cardbg border border-emerald-500/50 focus:border-emerald-400 rounded-xl p-2.5 text-emerald-300 font-black outline-none"></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-cardbg/95 px-3 py-2.5 rounded-xl border border-[#D4AF37]/35 text-[11px]">
        <div class="flex items-center justify-between sm:block"><span class="text-slate-400 block">حصة الشحن والكمرك:</span><strong id="imp-row-alloc-${i}" class="text-amber-300 font-mono">0</strong></div>
        <div class="flex items-center justify-between sm:block"><span class="text-slate-400 block">الكلفة الواصلة للقطعة:</span><strong id="imp-row-landed-${i}" class="text-[#D4AF37] font-black font-mono">0</strong></div>
        <div class="flex items-center justify-between sm:block"><span class="text-slate-400 block">سعر البيع المعتمد:</span><strong id="imp-row-sell-${i}" class="text-emerald-400 font-black font-mono">0</strong></div>
      </div>
    </div>
  `;
  }).join('');
  recalcImportLandedCosts();
}

function recalcImportLandedCosts() {
  if (typeof CORE?.calculateImportLandedCost !== 'function') return;
  const curr = document.getElementById('imp-currency')?.value === 'iqd' ? 'iqd' : 'usd';
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const fmt = (v) => curr === 'usd'
    ? `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${Math.round(Number(v || 0)).toLocaleString('en-US')} د.ع`;
  const fmtDual = (v) => {
    if (curr === 'usd') {
      const iqdEq = Math.round(Number(v || 0) * (usdRate / 100));
      return `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${iqdEq.toLocaleString('en-US')} د.ع)`;
    }
    const usdEq = (Number(v || 0) / (usdRate / 100)).toFixed(2);
    return `${Math.round(Number(v || 0)).toLocaleString('en-US')} د.ع ($${usdEq})`;
  };
  const res = CORE.calculateImportLandedCost({
    transferFee: Number(document.getElementById('imp-fee-transfer')?.value) || 0,
    shippingFee: Number(document.getElementById('imp-fee-shipping')?.value) || 0,
    customsFee: Number(document.getElementById('imp-fee-customs')?.value) || 0,
    items: __importCalcRows
  });

  let customGrandSell = 0;
  let customGrandProfit = 0;
  res.items.forEach((row, i) => {
    const src = __importCalcRows[i] || {};
    const hasManualFinal = src.manualFinalPrice !== '' && src.manualFinalPrice !== undefined && Number(src.manualFinalPrice) > 0;
    const finalUnitSell = hasManualFinal ? Number(src.manualFinalPrice) : row.unitSuggestedSell;
    const lineSell = finalUnitSell * row.qty;
    const lineProfit = lineSell - row.lineLandedTotal;
    row.finalUnitSell = finalUnitSell;
    row.lineFinalSell = lineSell;
    customGrandSell += lineSell;
    customGrandProfit += lineProfit;

    const aEl = document.getElementById(`imp-row-alloc-${i}`);
    const lEl = document.getElementById(`imp-row-landed-${i}`);
    const sEl = document.getElementById(`imp-row-sell-${i}`);
    const fInp = document.getElementById(`imp-row-final-inp-${i}`);
    if (aEl) aEl.textContent = fmt(row.allocatedShared);
    if (lEl) lEl.textContent = fmt(row.unitLandedCost);
    if (sEl) sEl.textContent = fmtDual(finalUnitSell);
    if (fInp && !hasManualFinal && document.activeElement !== fInp) {
      fInp.placeholder = curr === 'usd' ? String(row.unitSuggestedSell) : String(Math.round(row.unitSuggestedSell));
    }
  });
  if (document.getElementById('imp-sum-fees')) document.getElementById('imp-sum-fees').textContent = fmt(res.sharedTotal);
  if (document.getElementById('imp-sum-landed')) document.getElementById('imp-sum-landed').textContent = fmt(res.grandLandedTotal);
  if (document.getElementById('imp-sum-sell')) document.getElementById('imp-sum-sell').textContent = fmt(customGrandSell);
  if (document.getElementById('imp-sum-profit')) document.getElementById('imp-sum-profit').textContent = fmt(customGrandProfit);
  return res;
}

function pushImportItemsToInventory() {
  const res = recalcImportLandedCosts();
  if (!res || !res.items.length) return;
  const curr = document.getElementById('imp-currency')?.value === 'iqd' ? 'iqd' : 'usd';
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const toIqd = (val) => curr === 'usd' ? Math.round(val * (usdRate / 100)) : Math.round(val);
  const toUsd = (val) => curr === 'usd' ? Number(Number(val || 0).toFixed(2)) : Number((Number(val || 0) / (usdRate / 100)).toFixed(2));

  let added = 0;
  res.items.forEach((row, idx) => {
    if (!row.name || row.unitBuy <= 0) return;
    const srcRow = __importCalcRows[idx] || {};
    const chosenUnitSell = Number(row.finalUnitSell) > 0 ? Number(row.finalUnitSell) : row.unitSuggestedSell;
    const landedIqd = toIqd(row.unitLandedCost);
    const sellIqd = toIqd(chosenUnitSell);
    const baseUsdPrice = toUsd(chosenUnitSell);
    const costUsd = toUsd(row.unitLandedCost);
    const pfx = getOrganizedImportCategoryPrefix(row.category);
    const cleanCustomCode = String(srcRow.barcode || '').trim().toUpperCase();
    const seqCode = cleanCustomCode || (typeof CORE?.getNextSequentialBarcode === 'function'
      ? CORE.getNextSequentialBarcode(pfx, currentTenant)
      : `${pfx}-${Date.now().toString().slice(-5)}`);
    const imgs = srcRow.image ? [srcRow.image] : [];
    const cat = row.category || 'luxury_jewelry';
    const isGoldDiamond = cat === 'gold_diamond';
    const isSilver = cat === 'silver';
    const silverW = isSilver ? Math.max(0, Number(srcRow.silverWeight) || 0) : 0;
    const goldW = isGoldDiamond ? Math.max(0, Number(srcRow.goldWeight) || 0) : 0;
    const goldK = isGoldDiamond ? (tenantDb?.meta?.activeMode === 'jewelry' ? '21' : String(srcRow.goldKarat || '21')) : '--';
    const itemObj = {
      id: seqCode,
      code: seqCode,
      barcode_id: seqCode,
      name: row.name,
      category: cat,
      karat: goldK,
      weight: isGoldDiamond ? goldW : silverW,
      making: 0,
      priceMode: 'fixed',
      fixedPriceIqd: sellIqd,
      costPriceIqd: landedIqd,
      baseUsdPrice,
      costUsd,
      usdAutoSync: true,
      initialPriceIqd: sellIqd,
      qty: Math.max(1, row.qty || 1),
      condition: srcRow.condition === 'used' ? 'used' : 'new',
      diamondCarat: ['diamond', 'luxury_jewelry', 'gold_diamond'].includes(cat) ? Math.max(0, Number(srcRow.diamondCarat) || 0) : 0,
      diamondClarity: ['diamond', 'luxury_jewelry', 'gold_diamond'].includes(cat) ? String(srcRow.diamondClarity || '').trim() : '',
      diamondCert: ['diamond', 'luxury_jewelry', 'gold_diamond'].includes(cat) ? String(srcRow.diamondCert || '').trim() : '',
      silverPurity: isSilver ? String(srcRow.silverPurity || '925 إيطالي').trim() : '',
      silverWeight: silverW,
      silverOrigin: isSilver ? String(srcRow.silverOrigin || '').trim() : '',
      silverStyle: isSilver ? String(srcRow.silverStyle || '').trim() : '',
      rosaryStone: cat === 'rosary_gem' ? String(srcRow.rosaryStone || '').trim() : '',
      rosaryBeads: cat === 'rosary_gem' ? String(srcRow.rosaryBeads || '').trim() : '',
      rosarySize: cat === 'rosary_gem' ? String(srcRow.rosarySize || '').trim() : '',
      rosaryCap: cat === 'rosary_gem' ? String(srcRow.rosaryCap || '').trim() : '',
      watchBrand: cat === 'luxury_watch' ? String(srcRow.watchBrand || '').trim() : '',
      watchSerial: cat === 'luxury_watch' ? String(srcRow.watchSerial || '').trim() : '',
      watchCondition: cat === 'luxury_watch' ? String(srcRow.watchCondition || '').trim() : '',
      watchMovement: cat === 'luxury_watch' ? String(srcRow.watchMovement || '').trim() : '',
      notes: row.specs ? String(row.specs).trim() : '',
      publish: false,
      images: imgs
    };
    tenantDb.inventory.unshift(itemObj);
    added++;
  });

  if (!added) {
    showToast('يرجى إدخال اسم القطعة وسعر الشراء الأساسي أولاً', 'warning');
    return;
  }
  saveTenantDb(true);
  renderAll();
  showToast(`تم اعتماد الكلفة وإضافة ${added} صنف للمخزن بكامل تفاصيل التخصص والسعر المربوط بالدولار`, 'success');
}
window.setImportRowCategory = setImportRowCategory;
window.setImportRowCondition = setImportRowCondition;
window.pushImportItemsToInventory = pushImportItemsToInventory;

function saveIsolatedImportCalculation() {
  const res = typeof recalcImportLandedCosts === 'function' ? recalcImportLandedCosts() : null;
  if (!res || !res.items || !res.items.length) {
    showToast('أدخل قطعة واحدة على الأقل في حاسبة الاستيراد', 'warning');
    return;
  }
  const key = 'aramky_isolated_import_calc_' + (currentTenant || 'global');
  try {
    const payload = {
      savedAt: new Date().toISOString(),
      currency: document.getElementById('imp-currency')?.value === 'iqd' ? 'iqd' : 'usd',
      rows: __importCalcRows,
      summary: res
    };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (_) {}
  showToast('تم حفظ حساب كلفة الاستيراد والكمرك محلياً (معزول تماماً عن المخزن والمعرض)', 'success');
}
window.saveIsolatedImportCalculation = saveIsolatedImportCalculation;

function openIsolatedImportCalcView() {
  document.querySelectorAll('[id^="view-"]').forEach((el) => el.classList.add('hidden'));
  const view = document.getElementById('view-import-calc');
  if (view) view.classList.remove('hidden');
  document.querySelectorAll('#jeweler-primary-tabs .aramky-ptab').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-ptab') === 'import-calc');
  });
  if (typeof initImportCalcIfEmpty === 'function') initImportCalcIfEmpty();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.openIsolatedImportCalcView = openIsolatedImportCalcView;

async function syncLiveFromPhoneToCashier() {
  if (!currentTenant) {
    showToast('سجّل الدخول أولاً للمزامنة', 'warning');
    return;
  }
  showToast('جاري سحب آخر الصور والقطع المضافة من الهاتف...', 'info');
  try {
    if (typeof CORE?.pullTenantFromSupabase === 'function' && CORE.isSupabaseReady && CORE.isSupabaseReady()) {
      const fresh = await CORE.pullTenantFromSupabase(currentTenant);
      if (fresh && typeof fresh === 'object') {
        tenantDb = normalizeDbShape(fresh);
        saveTenantDb(false);
        renderAll();
        showToast('تمت المزامنة الفورية بنجاح — الصور والقطع الجديدة جاهزة بالكاشير', 'success');
        return;
      }
    }
    showToast('لا توجد تغييرات جديدة بالسحابة حالياً أو تحقق من الإنترنت', 'warning');
  } catch (err) {
    console.error('syncLiveFromPhoneToCashier error:', err);
    showToast('تعذّرت المزامنة الفورية — تحقّق من الاتصال', 'error');
  }
}
window.syncLiveFromPhoneToCashier = syncLiveFromPhoneToCashier;

async function saveInventoryFormDraftToCloud() {
  if (!tenantDb) return;
  const name = String(document.getElementById('inv-name')?.value || '').trim();
  const category = String(document.getElementById('inv-category')?.value || 'gold');
  const karat = String(document.getElementById('inv-karat')?.value || '21');
  const weight = Number(document.getElementById('inv-weight')?.value || 0);
  const making = Number(document.getElementById('inv-making')?.value || 0);
  const qty = Number(document.getElementById('inv-qty')?.value || 1);
  const notes = String(document.getElementById('inv-notes')?.value || '').trim();
  const manualBarcode = String(document.getElementById('inv-manual-barcode')?.value || '').trim();
  const zircon = Number(document.getElementById('inv-zircon-deduct')?.value || 0);
  const imgs = [];
  try {
    if (Array.isArray(window.__invPendingImages) && window.__invPendingImages.length) {
      imgs.push(...window.__invPendingImages);
    } else if (typeof pendingInvImages !== 'undefined' && Array.isArray(pendingInvImages)) {
      imgs.push(...pendingInvImages);
    }
  } catch (_) {}
  if (!name && !imgs.length) {
    showToast('أضف صورة أو اسم القطعة على الأقل قبل حفظ المسودة', 'warning');
    return;
  }
  if (!Array.isArray(tenantDb.invDrafts)) tenantDb.invDrafts = [];
  const draft = {
    id: 'DRF-' + Date.now().toString(36).toUpperCase(),
    name: name || 'مسودة قطعة (بانتظار الإكمال)',
    category,
    karat,
    weight,
    making,
    qty,
    notes,
    manualBarcode,
    zirconDeductGrams: zircon,
    images: imgs.slice(0, 5),
    savedAt: new Date().toISOString()
  };
  tenantDb.invDrafts.unshift(draft);
  saveTenantDb(true);
  renderInventoryCloudDrafts();
  showToast('تم حفظ المسودة مع الصور بالسحابة — تگدر تكملها الآن من أي جهاز آخر', 'success');
}
window.saveInventoryFormDraftToCloud = saveInventoryFormDraftToCloud;

function renderInventoryCloudDrafts() {
  const host = document.getElementById('inv-cloud-drafts-strip');
  if (!host) return;
  const list = Array.isArray(tenantDb?.invDrafts) ? tenantDb.invDrafts : [];
  if (!list.length) {
    host.innerHTML = '<div class="text-[11px] text-slate-400">لا توجد مسودات محفوظة حالياً. صوّر القطعة من الهاتف واضغط «حفظ كمسودة» لإكمال بياناتها من الحاسوب أو الكاشير.</div>';
    return;
  }
  host.innerHTML = list.map((d, i) => {
    const thumb = (Array.isArray(d.images) && d.images[0]) ? normalizeAramkyImgSrc(d.images[0]) : '/icon.png';
    return `
      <div class="flex items-center justify-between gap-2 bg-darkbg/90 border border-gold/25 rounded-2xl p-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="${escapeHtml(thumb)}" onerror="handleBrandImageError(this)" class="w-10 h-10 rounded-xl object-cover border border-gold/30 shrink-0">
          <div class="min-w-0">
            <div class="text-white font-bold text-[11px] truncate">${escapeHtml(d.name || 'مسودة')}</div>
            <div class="text-[10px] text-slate-400">${escapeHtml(d.karat || '')} • ${d.weight ? Number(d.weight).toFixed(2) + ' غ' : 'بدون وزن بعد'} • ${new Date(d.savedAt || Date.now()).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="loadInventoryCloudDraft(${i})" class="bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg text-[10px] cursor-pointer">إكمال</button>
          <button type="button" onclick="deleteInventoryCloudDraft(${i})" class="bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold px-2 py-1 rounded-lg text-[10px] cursor-pointer">حذف</button>
        </div>
      </div>`;
  }).join('');
}
window.renderInventoryCloudDrafts = renderInventoryCloudDrafts;

function loadInventoryCloudDraft(idx) {
  const list = Array.isArray(tenantDb?.invDrafts) ? tenantDb.invDrafts : [];
  const d = list[idx];
  if (!d) return;
  if (document.getElementById('inv-name')) document.getElementById('inv-name').value = d.name || '';
  if (document.getElementById('inv-category') && d.category) document.getElementById('inv-category').value = d.category;
  if (document.getElementById('inv-karat') && d.karat) document.getElementById('inv-karat').value = d.karat;
  if (document.getElementById('inv-weight')) document.getElementById('inv-weight').value = d.weight || '';
  if (document.getElementById('inv-making')) document.getElementById('inv-making').value = d.making || '';
  if (document.getElementById('inv-qty')) document.getElementById('inv-qty').value = d.qty || 1;
  if (document.getElementById('inv-notes')) document.getElementById('inv-notes').value = d.notes || '';
  if (document.getElementById('inv-manual-barcode')) document.getElementById('inv-manual-barcode').value = d.manualBarcode || '';
  if (document.getElementById('inv-zircon-deduct')) document.getElementById('inv-zircon-deduct').value = d.zirconDeductGrams || '';
  if (Array.isArray(d.images) && d.images.length) {
    window.__invPendingImages = d.images.slice();
    try { if (typeof pendingInvImages !== 'undefined') pendingInvImages = d.images.slice(); } catch (_) {}
    if (typeof renderInvImagePreviews === 'function') renderInvImagePreviews();
  }
  showToast('تم تحميل بيانات وصور المسودة — كمّل الحقول واضغط إضافة للمخزن', 'success');
  document.getElementById('inv-name')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
window.loadInventoryCloudDraft = loadInventoryCloudDraft;

function deleteInventoryCloudDraft(idx) {
  if (!Array.isArray(tenantDb?.invDrafts)) return;
  tenantDb.invDrafts.splice(idx, 1);
  saveTenantDb(true);
  renderInventoryCloudDrafts();
}
window.deleteInventoryCloudDraft = deleteInventoryCloudDraft;






// =========================================================
// v114: ALWAYS-VISIBLE ZEROED LIVE POS INVOICE PREVIEW
// =========================================================
function updateLivePosInvoicePreview() {
  const card = document.getElementById('pos-live-invoice-preview');
  if (!card) return;
  const storeName = tenantDb?.storeSettings?.name || 'ENKIMOR';
  const subEl = document.getElementById('live-inv-store-sub');
  if (subEl) subEl.textContent = `${storeName} • معاينة فورية للفاتورة`;

  const nextSeq = Math.max(0, Number(tenantDb?.studioConfig?.docSeqs?.INV) || 0) + 1;
  const codeEl = document.getElementById('live-inv-code');
  if (codeEl) codeEl.textContent = `INV-${String(nextSeq).padStart(3, '0')}`;

  const custMode = document.getElementById('pos-customer-mode')?.value === 'piece_only' ? 'piece_only' : 'with_customer';
  const custName = custMode === 'piece_only'
    ? 'بيع قطعة مباشر'
    : (String(document.getElementById('pos-customer')?.value || '').trim() || '--');
  const custEl = document.getElementById('live-inv-cust');
  if (custEl) custEl.textContent = custName;

  const { totalIqd: grossTotal, totalWeight } = typeof getCartTotals === 'function' ? getCartTotals() : { totalIqd: 0, totalWeight: 0 };
  const discIqd = typeof getPosDiscountIqd === 'function' ? getPosDiscountIqd(grossTotal) : 0;
  const ex = typeof getPosScrapExchangeTotals === 'function' ? getPosScrapExchangeTotals() : { valueIqd: 0 };
  const netTotal = Math.max(0, grossTotal - discIqd - (ex.valueIqd || 0));
  const totalQty = (cart || []).reduce((acc, c) => acc + Math.max(1, Number(c.qty) || 1), 0);

  const countEl = document.getElementById('live-inv-count');
  const weightEl = document.getElementById('live-inv-weight');
  const totalEl = document.getElementById('live-inv-total');
  const pillEl = document.getElementById('live-inv-status-pill');
  const bodyEl = document.getElementById('live-inv-items-body');

  if (countEl) countEl.textContent = `${totalQty} قطعة`;
  if (weightEl) weightEl.textContent = `${Number(totalWeight || 0).toFixed(2)} غ`;
  if (totalEl) totalEl.textContent = formatIQD(netTotal);

  if (!cart || !cart.length) {
    if (pillEl) {
      pillEl.textContent = 'مصفّرة / جاهزة';
      pillEl.className = 'bg-slate-800 text-slate-300 px-2.5 py-1 rounded-lg font-bold';
    }
    if (bodyEl) {
      bodyEl.innerHTML = '<div class="text-center text-slate-500 py-2">الفاتورة مصفّرة حالياً — أضف قطعاً لتظهر تفاصيلها هنا مباشرة</div>';
    }
    return;
  }

  if (pillEl) {
    pillEl.textContent = 'نشطة • قيد التجهيز';
    pillEl.className = 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 px-2.5 py-1 rounded-lg font-black';
  }
  if (bodyEl) {
    bodyEl.innerHTML = cart.map((entry, idx) => {
      const it = tenantDb?.inventory?.[entry.invIndex];
      if (!it) return '';
      const qty = Math.max(1, Number(entry.qty) || 1);
      const effW = Number(entry.unitWeight) > 0 ? Number(entry.unitWeight) : (Number(it.weight) || 0);
      const p = computePiecePricing({ ...it, weight: effW, qty });
      const kBadge = (it.category && it.category !== 'gold') ? 'سعر ثابت' : `${escapeHtml(it.karat || '21')}K • ${(effW * qty).toFixed(2)}غ`;
      return `
        <div class="flex items-center justify-between gap-2 bg-cardbg/90 px-2.5 py-1.5 rounded-xl border border-slate-800">
          <div class="min-w-0">
            <span class="text-white font-bold truncate block">${idx + 1}. ${escapeHtml(it.name || 'قطعة')} (×${qty})</span>
            <span class="text-[10px] text-slate-400">${kBadge}</span>
          </div>
          <strong class="text-gold font-mono shrink-0">${formatIQD(p.totalIqd)}</strong>
        </div>
      `;
    }).join('') + (discIqd > 0 ? `
      <div class="flex items-center justify-between gap-2 bg-rose-500/10 px-2.5 py-1.5 rounded-xl border border-rose-500/35 mt-1">
        <span class="text-rose-300 font-bold text-[11px]"><i class="fa-solid fa-tag"></i> خصم مطبّق</span>
        <strong class="text-rose-300 font-mono text-[11px]">-${formatIQD(discIqd)}</strong>
      </div>` : '');
  }
}
window.updateLivePosInvoicePreview = updateLivePosInvoicePreview;
window.addCustomSystemKarat = addCustomSystemKarat;
window.deleteCustomSystemKarat = deleteCustomSystemKarat;
window.getActiveSystemKarats = getActiveSystemKarats;


// =========================================================
// v115: DYNAMIC KARAT FILTER BARS (INVENTORY + STOREFRONT) & ORGANIZED IMPORT BARCODES
// =========================================================
function renderDynamicKaratFilterBars() {
  const karats = typeof getActiveSystemKarats === 'function' ? getActiveSystemKarats() : PERMANENT_KARATS;
  const invBar = document.getElementById('inv-karat-filter-bar');
  if (invBar) {
    const curInvK = typeof currentInventoryKaratFilter !== 'undefined' ? String(currentInventoryKaratFilter) : 'all';
    invBar.innerHTML = [
      `<button type="button" onclick="setInventoryKaratFilter('all')" id="inv-karat-filter-all" class="${curInvK === 'all' ? 'bg-gold text-darkbg font-black shadow' : 'bg-cardbg text-gold border border-gold/40 font-bold'} px-3 py-1.5 rounded-xl cursor-pointer">كل العيارات</button>`,
      ...karats.map((k) => `<button type="button" onclick="setInventoryKaratFilter('${escapeHtml(k)}')" id="inv-karat-filter-${escapeHtml(k)}" class="${curInvK === k ? 'bg-gold text-darkbg font-black shadow' : 'bg-cardbg text-gold border border-gold/40 font-bold'} px-2.5 py-1.5 rounded-xl cursor-pointer">${escapeHtml(k)}</button>`)
    ].join('');
  }
  const sfBar = document.getElementById('sf-karat-filter-bar');
  if (sfBar) {
    const isJewSf = ['jewelry', 'quality'].includes(tenantDb?.meta?.activeMode);
    const sfKarats = isJewSf ? ['21'] : karats;
    const curSfK = typeof currentStorefrontKaratFilter !== 'undefined' ? String(currentStorefrontKaratFilter) : 'all';
    sfBar.innerHTML = [
      `<button type="button" onclick="setStorefrontKaratFilter('all')" id="sf-karat-all" class="${curSfK === 'all' ? 'bg-gold text-darkbg font-black shadow' : 'bg-darkbg text-gold border border-gold/40 font-bold'} px-3 py-1.5 rounded-xl cursor-pointer">كل العيارات</button>`,
      ...sfKarats.map((k) => `<button type="button" onclick="setStorefrontKaratFilter('${escapeHtml(k)}')" id="sf-karat-${escapeHtml(k)}" class="${curSfK === k ? 'bg-gold text-darkbg font-black shadow' : 'bg-darkbg text-gold border border-gold/40 font-bold'} px-2.5 py-1.5 rounded-xl cursor-pointer">${escapeHtml(k)}</button>`)
    ].join('');
  }
  if (typeof updatePricesButtonLabel === 'function') updatePricesButtonLabel();
}
window.renderDynamicKaratFilterBars = renderDynamicKaratFilterBars;

function getOrganizedImportCategoryPrefix(cat) {
  const map = {
    diamond: 'DIA',
    luxury_jewelry: 'JWL',
    silver: 'SLV',
    gold_diamond: 'GD',
    rosary_gem: 'RSR',
    luxury_watch: 'WTC'
  };
  return map[String(cat || '').trim()] || 'IMP';
}

function generateOrganizedImportBarcodeForRow(idx) {
  if (!__importCalcRows[idx]) return;
  const pfx = getOrganizedImportCategoryPrefix(__importCalcRows[idx].category);
  const existingCodes = new Set(
    (tenantDb?.inventory || []).flatMap((it) => [it.code, it.barcode_id, it.id].filter(Boolean).map((c) => String(c).trim().toUpperCase()))
  );
  __importCalcRows.forEach((r, rIdx) => {
    if (rIdx !== idx && r.barcode) existingCodes.add(String(r.barcode).trim().toUpperCase());
  });
  let seq = Math.max(0, Number(tenantDb?.studioConfig?.docSeqs?.[pfx]) || 0) + 1;
  let candidate = `${pfx}-${String(seq).padStart(3, '0')}`;
  while (existingCodes.has(candidate)) {
    seq++;
    candidate = `${pfx}-${String(seq).padStart(3, '0')}`;
  }
  __importCalcRows[idx].barcode = candidate;
  renderImportCalcRows();
}
window.generateOrganizedImportBarcodeForRow = generateOrganizedImportBarcodeForRow;


// =========================================================
// v122: TRADER SPLIT BUCKETS, MULTI-LINE WHOLESALE & ITEM PRICE EDITOR
// =========================================================
var __traderInvoiceLines = [];

function setTraderInvoiceWeightUnit(unit) {
  const u = unit === 'kg' ? 'kg' : 'gram';
  const inp = document.getElementById('trd-inv-weight-unit');
  if (inp) inp.value = u;
  const bG = document.getElementById('btn-trd-inv-unit-g');
  const bK = document.getElementById('btn-trd-inv-unit-kg');
  if (bG) bG.className = u === 'gram' ? 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg text-[10px] cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/35 font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer';
  if (bK) bK.className = u === 'kg' ? 'bg-gold text-darkbg font-black px-2.5 py-1 rounded-lg text-[10px] cursor-pointer' : 'bg-darkbg text-amber-300 border border-gold/35 font-bold px-2.5 py-1 rounded-lg text-[10px] cursor-pointer';
  renderTraderInvoiceLines();
  syncTraderLinesToTotals();
}

function addTraderInvoiceLineRow(prefill) {
  __traderInvoiceLines.push(prefill || { label: '', weight: '', feePerGram: '' });
  renderTraderInvoiceLines();
  syncTraderLinesToTotals();
}

function removeTraderInvoiceLineRow(idx) {
  __traderInvoiceLines.splice(idx, 1);
  renderTraderInvoiceLines();
  syncTraderLinesToTotals();
}

function updateTraderInvoiceLineField(idx, field, val) {
  if (!__traderInvoiceLines[idx]) return;
  __traderInvoiceLines[idx][field] = val;
  syncTraderLinesToTotals();
}

function syncTraderLinesToTotals() {
  if (!__traderInvoiceLines.length) return;
  const unit = document.getElementById('trd-inv-weight-unit')?.value === 'kg' ? 'kg' : 'gram';
  const mult = unit === 'kg' ? 1000 : 1;
  let totalGrams = 0;
  let totalMaking = 0;
  const descParts = [];
  __traderInvoiceLines.forEach((l) => {
    const wG = Math.max(0, Number(l.weight) || 0) * mult;
    const fG = Math.max(0, Number(l.feePerGram) || 0);
    if (wG > 0) {
      totalGrams += wG;
      totalMaking += wG * fG;
      const lbl = String(l.label || '').trim() || 'صنف';
      descParts.push(`${lbl} (${wG.toFixed(2)}غ × ${fG})`);
    }
  });
  const saleInp = document.getElementById('trd-sale-weight21');
  const feeInp = document.getElementById('trd-fee-per-gram-usd');
  const descInp = document.getElementById('trd-item-desc');
  if (saleInp && totalGrams > 0) saleInp.value = Number(totalGrams.toFixed(3));
  if (feeInp && totalGrams > 0) feeInp.value = Number((totalMaking / totalGrams).toFixed(4));
  if (descInp && descParts.length) descInp.value = descParts.join(' + ');
  if (typeof updateTraderInvoicePreview === 'function') updateTraderInvoicePreview();
}

function renderTraderInvoiceLines() {
  const host = document.getElementById('trd-invoice-lines-list');
  if (!host) return;
  if (!__traderInvoiceLines.length) {
    host.innerHTML = '<div class="text-[10px] text-slate-400">اضغط "+ إضافة خانة صنف" لتقسيم الفاتورة إلى أصناف مختلفة الأجرة لنفس العيار (مثلاً: 500غ محابس بأجرة 4$ + 150غ كلادة بأجرة 5$)</div>';
    return;
  }
  const unit = document.getElementById('trd-inv-weight-unit')?.value === 'kg' ? 'kg' : 'gram';
  const wPh = unit === 'kg' ? 'الوزن (كيلو)' : 'الوزن (غرام)';
  host.innerHTML = __traderInvoiceLines.map((l, i) => `
    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-darkbg/90 p-2 rounded-xl border border-slate-800">
      <div class="sm:col-span-5">
        <input type="text" value="${escapeHtml(l.label || '')}" oninput="updateTraderInvoiceLineField(${i}, 'label', this.value)" placeholder="اسم الصنف (محابس، كلادة، أساور...)" class="w-full bg-cardbg border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-bold outline-none">
      </div>
      <div class="sm:col-span-3">
        <input type="number" step="0.001" value="${escapeHtml(l.weight || '')}" oninput="updateTraderInvoiceLineField(${i}, 'weight', this.value)" placeholder="${wPh}" class="w-full bg-cardbg border border-gold/40 rounded-lg px-2.5 py-1.5 text-gold font-black outline-none">
      </div>
      <div class="sm:col-span-3">
        <input type="number" step="0.1" value="${escapeHtml(l.feePerGram || '')}" oninput="updateTraderInvoiceLineField(${i}, 'feePerGram', this.value)" placeholder="أجرة الغرام" class="w-full bg-cardbg border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold outline-none">
      </div>
      <div class="sm:col-span-1 flex justify-end">
        <button type="button" onclick="removeTraderInvoiceLineRow(${i})" class="bg-rose-500/15 text-rose-300 border border-rose-500/35 px-2.5 py-1.5 rounded-lg font-black cursor-pointer">×</button>
      </div>
    </div>
  `).join('');
}

function openTraderKaratDetailModal(karat) {
  const k = String(karat || '21');
  const modal = document.getElementById('trader-karat-detail-modal');
  const titleEl = document.getElementById('trd-kdet-title');
  const bodyEl = document.getElementById('trd-kdet-body');
  if (!modal || !bodyEl) return;
  const totalG = Number(tenantDb?.vault?.traderGoldByKarat?.[k] || 0);
  const gramIqd = Math.round(getGramPriceByKarat(k));
  if (titleEl) titleEl.textContent = `تفاصيل عيار ${k} — الرصيد: ${totalG.toFixed(2)} غ (${(totalG / 1000).toFixed(3)} كيلو)`;
  const buckets = Array.isArray(tenantDb?.vault?.traderKaratBuckets?.[k])
    ? tenantDb.vault.traderKaratBuckets[k].filter((b) => Number(b.weightGrams || 0) > 0.001)
    : [];
  const headerCard = `
    <div class="bg-darkbg p-3 rounded-2xl border border-gold/35 flex flex-wrap items-center justify-between gap-2">
      <div><span class="text-slate-400 text-[10px] block">سعر الغرام الحالي لعيار ${k}:</span><strong class="text-gold font-black">${formatIQD(gramIqd)} / غرام</strong></div>
      <div><span class="text-slate-400 text-[10px] block">إجمالي الرصيد بالعيار:</span><strong class="text-emerald-300 font-black font-mono">${totalG.toFixed(2)} غ (${(totalG / 1000).toFixed(3)} كغم)</strong></div>
    </div>`;
  if (!buckets.length) {
    bodyEl.innerHTML = headerCard + `
      <div class="bg-darkbg/90 p-4 rounded-2xl border border-slate-800 text-center space-y-2">
        <p class="text-slate-300">لا توجد تقسيمات أصناف مسجلة داخل عيار ${k} بعد.</p>
        <p class="text-[11px] text-slate-400">يمكنك من واجهة التاجر الضغط على "إضافة الذهب" وتقسيم الوزن إلى أصناف (مثلاً: محابس 500غ بأجرة 4$ + كلادة 250غ بأجرة 5$).</p>
      </div>`;
  } else {
    bodyEl.innerHTML = headerCard + buckets.map((b, bIdx) => `
      <div class="bg-darkbg/95 border border-gold/35 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong class="text-white text-sm block">${escapeHtml(b.label)}</strong>
          <span class="text-[11px] text-amber-300 font-mono">الوزن: ${Number(b.weightGrams).toFixed(2)} غ (${(Number(b.weightGrams) / 1000).toFixed(3)} كغم)</span>
          <span class="text-[11px] text-emerald-300 font-bold mr-2">• أجرة الصياغة: $${Number(b.makingUsd || 0)} / غرام</span>
        </div>
        <button type="button" onclick="pickTraderBucketToInvoice('${k}', ${bIdx})" class="gold-gradient text-darkbg font-black px-3 py-2 rounded-xl text-[11px] cursor-pointer shadow">اختيار للفاتورة ←</button>
      </div>
    `).join('');
  }
  modal.classList.remove('hidden');
}

function closeTraderKaratDetailModal() {
  document.getElementById('trader-karat-detail-modal')?.classList.add('hidden');
}

function pickTraderBucketToInvoice(karat, bucketIdx) {
  const b = tenantDb?.vault?.traderKaratBuckets?.[String(karat)]?.[bucketIdx];
  if (!b) return;
  closeTraderKaratDetailModal();
  switchTab('trader');
  if (typeof setTraderTargetKarat === 'function') setTraderTargetKarat(Number(karat));
  setTraderInvoiceWeightUnit('gram');
  addTraderInvoiceLineRow({
    label: b.label,
    weight: Number(b.weightGrams || 0),
    feePerGram: Number(b.makingUsd || 0)
  });
  showToast(`تمت إضافة "${b.label}" (${Number(b.weightGrams).toFixed(2)}غ) إلى فاتورة الجملة`, 'success');
}

function openEditInventoryItemModal(idx) {
  const item = tenantDb?.inventory?.[idx];
  if (!item) return;
  const modal = document.getElementById('edit-inventory-item-modal');
  if (!modal) return;
  document.getElementById('edit-inv-index').value = String(idx);
  document.getElementById('edit-inv-name').value = item.name || '';
  document.getElementById('edit-inv-qty').value = String(Number(item.qty) || 0);
  document.getElementById('edit-inv-weight').value = String(Number(item.weight) || 0);
  document.getElementById('edit-inv-making').value = String(Number(item.making) || 0);
  document.getElementById('edit-inv-dia-val').value = String(Number(item.diamondValueIqd) || 0);
  if (document.getElementById('edit-inv-zircon')) document.getElementById('edit-inv-zircon').value = String(Number(item.zirconDeductGrams) || 0);
  if (document.getElementById('edit-inv-origin')) document.getElementById('edit-inv-origin').value = String(item.origin || '');
  const p = computePiecePricing({ ...item, qty: 1 });
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  document.getElementById('edit-inv-fixed-iqd').value = String(Math.round(p.totalIqd));
  document.getElementById('edit-inv-base-usd').value = String(Number((p.totalIqd / (usdRate / 100)).toFixed(2)));
  document.getElementById('edit-inv-notes').value = item.notes || '';
  const isPureNonGold = ['diamond', 'luxury_jewelry', 'silver', 'rosary_gem', 'luxury_watch'].includes(item.category);
  document.getElementById('edit-inv-weight-wrap')?.classList.toggle('hidden', isPureNonGold && item.category !== 'silver');
  document.getElementById('edit-inv-making-wrap')?.classList.toggle('hidden', isPureNonGold);
  document.getElementById('edit-inv-dia-val-wrap')?.classList.toggle('hidden', item.category !== 'gold_diamond');
  document.getElementById('edit-inv-zircon-wrap')?.classList.toggle('hidden', item.category !== 'gold_diamond');
  modal.classList.remove('hidden');
}

function closeEditInventoryItemModal() {
  document.getElementById('edit-inventory-item-modal')?.classList.add('hidden');
}

function syncEditInvPriceFromIqd() {
  const iqd = Math.max(0, Number(document.getElementById('edit-inv-fixed-iqd')?.value) || 0);
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const usdEl = document.getElementById('edit-inv-base-usd');
  if (usdEl) usdEl.value = String(Number((iqd / (usdRate / 100)).toFixed(2)));
}

function syncEditInvPriceFromUsd() {
  const usd = Math.max(0, Number(document.getElementById('edit-inv-base-usd')?.value) || 0);
  const usdRate = Math.max(1, Number(tenantDb?.prices?.usd) || DEFAULT_PRICES.usd || 150000);
  const iqdEl = document.getElementById('edit-inv-fixed-iqd');
  if (iqdEl) iqdEl.value = String(Math.round(usd * (usdRate / 100)));
}

function saveEditedInventoryItem() {
  const idx = Number(document.getElementById('edit-inv-index')?.value);
  const item = tenantDb?.inventory?.[idx];
  if (!item) return;
  const newName = String(document.getElementById('edit-inv-name')?.value || '').trim();
  if (!newName) {
    showToast('أدخل اسم القطعة', 'warning');
    return;
  }
  const newQty = Math.max(0, Math.floor(Number(document.getElementById('edit-inv-qty')?.value) || 0));
  const newWeight = Math.max(0, Number(document.getElementById('edit-inv-weight')?.value) || 0);
  const newMaking = Math.max(0, Number(document.getElementById('edit-inv-making')?.value) || 0);
  const newDiaVal = Math.max(0, Math.round(Number(document.getElementById('edit-inv-dia-val')?.value) || 0));
  const newZircon = Math.max(0, Number(document.getElementById('edit-inv-zircon')?.value) || 0);
  const newOrigin = String(document.getElementById('edit-inv-origin')?.value || '').trim();
  const newFixedIqd = Math.max(0, Math.round(Number(document.getElementById('edit-inv-fixed-iqd')?.value) || 0));
  const newBaseUsd = Math.max(0, Number(document.getElementById('edit-inv-base-usd')?.value) || 0);
  const newNotes = String(document.getElementById('edit-inv-notes')?.value || '').trim();

  item.name = newName;
  item.qty = newQty;
  if (newWeight > 0) item.weight = newWeight;
  item.making = newMaking;
  if (item.category === 'gold_diamond') {
    item.diamondValueIqd = newDiaVal;
    item.zirconDeductGrams = newZircon;
  }
  item.origin = newOrigin;
  if (item.priceMode === 'fixed' || ['diamond', 'luxury_jewelry', 'silver', 'rosary_gem', 'luxury_watch'].includes(item.category)) {
    item.priceMode = 'fixed';
    item.fixedPriceIqd = newFixedIqd;
    item.baseUsdPrice = newBaseUsd;
    item.usdAutoSync = true;
  } else if (newFixedIqd > 0 && newMaking === 0 && newWeight === 0) {
    item.priceMode = 'fixed';
    item.fixedPriceIqd = newFixedIqd;
    item.baseUsdPrice = newBaseUsd;
  }
  item.notes = newNotes;
  item.initialPriceIqd = computePiecePricing({ ...item, qty: 1 }).totalIqd;

  saveTenantDb(true);
  renderAll();
  closeEditInventoryItemModal();
  showToast(`تم تحديث سعر وبيانات "${item.name}" في المخزن والمعرض ✅`, 'success');
}

window.setTraderStockUnit = setTraderStockUnit;
window.addTraderStockSplitRow = addTraderStockSplitRow;
window.removeTraderStockSplitRow = removeTraderStockSplitRow;
window.updateTraderStockSplitField = updateTraderStockSplitField;
window.updateTraderSplitBalanceHint = updateTraderSplitBalanceHint;
window.setTraderInvoiceWeightUnit = setTraderInvoiceWeightUnit;
window.addTraderInvoiceLineRow = addTraderInvoiceLineRow;
window.removeTraderInvoiceLineRow = removeTraderInvoiceLineRow;
window.updateTraderInvoiceLineField = updateTraderInvoiceLineField;
window.openTraderKaratDetailModal = openTraderKaratDetailModal;
window.closeTraderKaratDetailModal = closeTraderKaratDetailModal;
window.pickTraderBucketToInvoice = pickTraderBucketToInvoice;
window.openEditInventoryItemModal = openEditInventoryItemModal;
window.closeEditInventoryItemModal = closeEditInventoryItemModal;
window.syncEditInvPriceFromIqd = syncEditInvPriceFromIqd;
window.syncEditInvPriceFromUsd = syncEditInvPriceFromUsd;
window.saveEditedInventoryItem = saveEditedInventoryItem;


// ====== v137 Royal Glassmorphic Jeweler Dashboard Helpers ======
function toggleAramkyHeaderMenu() {
  const dr = document.getElementById('aramky-header-menu-drawer');
  const bd = document.getElementById('aramky-header-menu-backdrop');
  if (!dr || !bd) return;
  const isOpen = dr.classList.toggle('open');
  bd.classList.toggle('open', isOpen);
}
function closeAramkyHeaderMenu() {
  document.getElementById('aramky-header-menu-drawer')?.classList.remove('open');
  document.getElementById('aramky-header-menu-backdrop')?.classList.remove('open');
}
function toggleDashMoreMenu() {
  document.getElementById('dash-more-menu')?.classList.toggle('open');
}
function closeDashMoreMenu() {
  document.getElementById('dash-more-menu')?.classList.remove('open');
}
function openExpenseBottomSheet() {
  document.getElementById('aramky-expense-sheet-backdrop')?.classList.add('open');
}
function closeExpenseBottomSheet() {
  document.getElementById('aramky-expense-sheet-backdrop')?.classList.remove('open');
}
function applyDashboardTheme(mode) {
  const isDay = mode === 'day';
  document.body.classList.toggle('aramky-day-mode', isDay);
  const icon = document.getElementById('dashboard-theme-icon');
  const lbl = document.getElementById('dashboard-theme-label');
  const pill = document.getElementById('dashboard-theme-pill');
  if (icon) icon.className = isDay ? 'fa-solid fa-moon text-gold' : 'fa-solid fa-sun text-gold';
  if (lbl) lbl.textContent = isDay ? 'الوضع الليلي الملكي' : 'الوضع النهاري العاجي';
  if (pill) pill.textContent = isDay ? 'نهاري' : 'ليلي';
  try { localStorage.setItem('aramky_dashboard_theme', isDay ? 'day' : 'night'); } catch (_) {}
}
function toggleDashboardDayNightTheme() {
  const next = document.body.classList.contains('aramky-day-mode') ? 'night' : 'day';
  applyDashboardTheme(next);
}
function syncPrimaryJewelerTabs(tabName, rawMode) {
  document.querySelectorAll('#jeweler-primary-tabs .aramky-ptab').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-ptab') === tabName);
  });
  const mode = rawMode || (typeof tenantDb !== 'undefined' && tenantDb?.meta?.activeMode) || 'mark';
  const isTraderOnly = mode === 'trader';
  const pVault = document.getElementById('ptab-vault');
  const pAdd = document.getElementById('ptab-add-item');
  if (pVault) pVault.classList.toggle('hidden', isTraderOnly);
  if (pAdd) pAdd.classList.toggle('hidden', isTraderOnly);
}
function syncInventoryHeroPreview(files) {
  const img = document.getElementById('inv-hero-preview-img');
  const ph = document.getElementById('inv-hero-preview-placeholder');
  if (!img || !ph) return;
  if (files && files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      img.src = e.target.result;
      img.style.display = 'block';
      ph.style.display = 'none';
    };
    reader.readAsDataURL(files[0]);
  } else {
    img.style.display = 'none';
    ph.style.display = 'flex';
  }
}
function syncInvStickyResultBar() {
  const lEl = document.getElementById('inv-sticky-landed');
  const sEl = document.getElementById('inv-sticky-sell');
  if (!lEl || !sEl) return;
  const impLanded = document.getElementById('imp-sum-landed')?.textContent?.trim();
  const impSell = document.getElementById('imp-sum-sell')?.textContent?.trim();
  const fixedPrice = Number(document.getElementById('inv-fixed-price')?.value || 0);
  const weight = Number(document.getElementById('inv-weight')?.value || 0);
  const making = Number(document.getElementById('inv-making')?.value || 0);
  const karat = String(document.getElementById('inv-karat')?.value || '21');
  if (impLanded && impLanded !== '$0.00' && impLanded !== '0 د.ع') {
    lEl.textContent = impLanded;
  } else if (weight > 0) {
    lEl.textContent = weight.toFixed(2) + ' غ';
  } else {
    lEl.textContent = '--';
  }
  if (fixedPrice > 0) {
    sEl.textContent = Math.round(fixedPrice).toLocaleString('en-US') + ' د.ع';
  } else if (impSell && impSell !== '$0.00' && impSell !== '0 د.ع') {
    sEl.textContent = impSell;
  } else if (weight > 0 && typeof tenantDb !== 'undefined') {
    const gp = Number(tenantDb?.prices?.['g' + karat] || 0);
    if (gp > 0) {
      const est = Math.round(weight * (gp + making));
      sEl.textContent = est.toLocaleString('en-US') + ' د.ع';
    } else {
      sEl.textContent = '--';
    }
  } else {
    sEl.textContent = '--';
  }
}
window.toggleAramkyHeaderMenu = toggleAramkyHeaderMenu;
window.closeAramkyHeaderMenu = closeAramkyHeaderMenu;
window.toggleDashMoreMenu = toggleDashMoreMenu;
window.closeDashMoreMenu = closeDashMoreMenu;
window.openExpenseBottomSheet = openExpenseBottomSheet;
window.closeExpenseBottomSheet = closeExpenseBottomSheet;
window.toggleDashboardDayNightTheme = toggleDashboardDayNightTheme;
window.applyDashboardTheme = applyDashboardTheme;
window.syncPrimaryJewelerTabs = syncPrimaryJewelerTabs;
window.syncInventoryHeroPreview = syncInventoryHeroPreview;
window.syncInvStickyResultBar = syncInvStickyResultBar;

document.addEventListener('DOMContentLoaded', () => {
  try {
    const savedTheme = localStorage.getItem('aramky_dashboard_theme') || 'night';
    applyDashboardTheme(savedTheme);
  } catch (_) {}
  const invImgInput = document.getElementById('inv-images');
  if (invImgInput) {
    invImgInput.addEventListener('change', (e) => syncInventoryHeroPreview(e.target.files));
  }
  ['inv-weight', 'inv-making', 'inv-fixed-price', 'inv-qty'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', syncInvStickyResultBar);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.aramky-more-wrap')) closeDashMoreMenu();
  });
});


// ====== v141 Helpers: Collapsible Stores, Geolocation, Silver Inventory ======
function togglePubStoresCollapse() {
  const wrap = document.getElementById('pub-stores-collapse-wrap');
  const icon = document.getElementById('pub-stores-collapse-icon');
  if (!wrap) return;
  const collapsed = wrap.classList.toggle('collapsed');
  if (icon) icon.style.transform = collapsed ? 'rotate(180deg)' : 'rotate(0deg)';
}
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
function requestUserLocationAndSortNearest() {
  const btn = document.getElementById('pub-sort-nearest-btn');
  if (!navigator.geolocation) {
    if (typeof showToast === 'function') showToast('الموقع الجغرافي غير مدعوم على هذا الجهاز', 'warning');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      window.__pubUserCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      window.__pubSortNearest = true;
      if (Array.isArray(__pubMarketCache)) {
        __pubMarketCache.sort((a, b) => {
          const da = (a.lat && a.lng) ? haversineKm(pos.coords.latitude, pos.coords.longitude, Number(a.lat), Number(a.lng)) : 99999;
          const db = (b.lat && b.lng) ? haversineKm(pos.coords.latitude, pos.coords.longitude, Number(b.lat), Number(b.lng)) : 99999;
          return da - db;
        });
      }
      if (btn) {
        btn.style.background = '#C9A84C';
        btn.style.color = '#0B0B0D';
        btn.innerHTML = '<i class="fa-solid fa-location-dot"></i><span>مرتّب حسب الأقرب إليك</span>';
      }
      if (typeof renderPublicMarketplace === 'function') renderPublicMarketplace();
    },
    () => {
      if (typeof showToast === 'function') showToast('لم يتم تفعيل الموقع — سيتم عرض اسم المدينة فقط', 'info');
    },
    { enableHighAccuracy: false, timeout: 7000 }
  );
}
function getStoreDistanceLabel(store) {
  const city = String(store?.city || store?.address || '').split('—')[0].split(',')[0].trim();
  if (window.__pubUserCoords && store?.lat && store?.lng) {
    const km = haversineKm(window.__pubUserCoords.lat, window.__pubUserCoords.lng, Number(store.lat), Number(store.lng));
    const rounded = km < 10 ? km.toFixed(1) : Math.round(km);
    if (km <= 5) return `قريب منك • ${rounded} كم`;
    return city ? `يبعد ${rounded} كم • ${city}` : `يبعد ${rounded} كم`;
  }
  return city || '';
}
function renderSilverInventorySummary() {
  const cntEl = document.getElementById('silver-inv-count');
  const wtEl = document.getElementById('silver-inv-total-weight');
  const valEl = document.getElementById('silver-inv-total-val');
  const purEl = document.getElementById('silver-inv-purities');
  if (!cntEl || !wtEl || !valEl || !purEl) return;
  const inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb?.inventory)) ? tenantDb.inventory : [];
  const silverItems = inv.filter((it) => it && it.category === 'silver' && (Number(it.qty) || 0) > 0);
  let totalQty = 0, totalWeight = 0, totalVal = 0;
  const byPurity = {};
  silverItems.forEach((it) => {
    const q = Math.max(0, Number(it.qty) || 0);
    const w = Math.max(0, Number(it.silverWeight || it.weight || 0));
    const p = Math.max(0, Number(it.fixedPriceIqd || it.fixedPrice || 0));
    const purKey = String(it.silverPurity || it.karat || '925').split(' ')[0];
    totalQty += q;
    totalWeight += w * q;
    totalVal += p > 0 ? p * q : 0;
    byPurity[purKey] = (byPurity[purKey] || 0) + q;
  });
  cntEl.textContent = `${totalQty} قطعة`;
  wtEl.textContent = `${totalWeight.toFixed(2)} غ`;
  valEl.textContent = `${Math.round(totalVal).toLocaleString('en-US')} د.ع`;
  const pEntries = Object.entries(byPurity).map(([k, v]) => `${k}: ${v}`).join(' • ');
  purEl.textContent = pEntries || '--';
}
window.togglePubStoresCollapse = togglePubStoresCollapse;
window.requestUserLocationAndSortNearest = requestUserLocationAndSortNearest;
window.getStoreDistanceLabel = getStoreDistanceLabel;
window.renderSilverInventorySummary = renderSilverInventorySummary;
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(renderSilverInventorySummary, 600);
});


// ====== v142 Fixes: Store Visit, Preload Stub Replay, Swipeable Full-Screen Lightbox ======
window.__realOpenPublicMarketplace = openPublicMarketplace;
if (window.__pendingOpenPublicMarketplace) {
  window.__pendingOpenPublicMarketplace = false;
  setTimeout(() => { try { openPublicMarketplace(); } catch (_) {} }, 50);
}

function visitCurrentItemStore() {
  const code = String(window.__activePublicStoreCode || '').trim().toUpperCase();
  if (typeof closeStorefrontItemModal === 'function') closeStorefrontItemModal();
  const pmModal = document.getElementById('public-marketplace-modal');
  if (code && typeof openPublicJewelerStorefront === 'function') {
    if (pmModal && !pmModal.classList.contains('hidden')) pmModal.classList.add('hidden');
    openPublicJewelerStorefront(code);
    return;
  }
  const sfModal = document.getElementById('storefront-modal');
  if (sfModal) sfModal.classList.remove('hidden');
}
window.visitCurrentItemStore = visitCurrentItemStore;

window.__aramkyLbSlides = [];
window.__aramkyLbIndex = 0;

function openAramkyLightbox(slides, startIdx) {
  if (!Array.isArray(slides) || !slides.length) return;
  window.__aramkyLbSlides = slides;
  window.__aramkyLbIndex = Math.max(0, Math.min(slides.length - 1, Number(startIdx) || 0));
  const modal = document.getElementById('aramky-lightbox');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  renderAramkyLightboxSlide();
}
function closeAramkyLightbox() {
  const modal = document.getElementById('aramky-lightbox');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.style.display = 'none';
}
function stepAramkyLightbox(delta) {
  const len = window.__aramkyLbSlides.length;
  if (len <= 1) return;
  window.__aramkyLbIndex = (window.__aramkyLbIndex + delta + len) % len;
  renderAramkyLightboxSlide();
}
function renderAramkyLightboxSlide() {
  const slide = window.__aramkyLbSlides[window.__aramkyLbIndex];
  if (!slide) return;
  const img = document.getElementById('aramky-lb-img');
  const cnt = document.getElementById('aramky-lb-counter');
  const ttl = document.getElementById('aramky-lb-title');
  if (img) img.src = slide.src || '/icon.png';
  if (cnt) cnt.textContent = `${window.__aramkyLbIndex + 1} / ${window.__aramkyLbSlides.length}`;
  if (ttl) ttl.textContent = slide.title || '';
}
window.openAramkyLightbox = openAramkyLightbox;
window.closeAramkyLightbox = closeAramkyLightbox;
window.stepAramkyLightbox = stepAramkyLightbox;

// Hook tap on hero image in #storefront-item-modal -> open swipeable full-screen lightbox
document.addEventListener('click', (e) => {
  const heroImg = e.target.closest('#sf-modal-gallery img');
  if (!heroImg) return;
  const curSrc = heroImg.getAttribute('src') || '/icon.png';
  const curTitle = document.getElementById('sf-modal-title')?.textContent?.trim() || '';
  const inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb?.inventory)) ? tenantDb.inventory : [];
  const slides = [];
  const activeItem = inv.find((it) => it && it.name === curTitle);
  if (activeItem && Array.isArray(activeItem.images) && activeItem.images.length > 1) {
    activeItem.images.forEach((src) => slides.push({ src, title: activeItem.name || '' }));
  } else {
    inv.filter((it) => it && it.publish !== false && (Number(it.qty) || 0) > 0).forEach((it) => {
      const src = (Array.isArray(it.images) && it.images[0]) || it.doc_image_url || '/icon.png';
      slides.push({ src, title: it.name || '' });
    });
  }
  if (!slides.length) slides.push({ src: curSrc, title: curTitle });
  let start = slides.findIndex((s) => s.src === curSrc);
  if (start < 0) {
    slides.unshift({ src: curSrc, title: curTitle });
    start = 0;
  }
  openAramkyLightbox(slides, start);
});

// Touch swipe left / right inside lightbox
(function bindLightboxSwipe() {
  let startX = 0;
  document.addEventListener('touchstart', (e) => {
    const lb = document.getElementById('aramky-lightbox');
    if (!lb || lb.classList.contains('hidden')) return;
    startX = e.touches && e.touches[0] ? e.touches[0].clientX : 0;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const lb = document.getElementById('aramky-lightbox');
    if (!lb || lb.classList.contains('hidden')) return;
    const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : 0;
    const diff = endX - startX;
    if (Math.abs(diff) > 45) {
      stepAramkyLightbox(diff > 0 ? -1 : 1);
    }
  }, { passive: true });
})();


// ====== v143 Helpers: Silver Logs Audit Tab & Full-Screen Swipe Polish ======
(function wrapSetLogsAuditSpecialty() {
  const orig = window.setLogsAuditSpecialty;
  window.setLogsAuditSpecialty = function(spec) {
    const silverCard = document.getElementById('logs-silver-audit-card');
    const silverBtn = document.getElementById('btn-logs-spec-silver');
    if (spec === 'silver') {
      ['logs-gold-audit-card', 'logs-jewelry-audit-card', 'logs-rosary-audit-card', 'logs-watch-audit-card'].forEach((id) => {
        document.getElementById(id)?.classList.add('hidden');
      });
      if (silverCard) silverCard.classList.remove('hidden');
      if (silverBtn) silverBtn.style.cssText = 'background:#C9A84C;color:#0B0B0D;font-weight:800;border-color:#C9A84C;';
      renderLogsSilverAuditCard();
      return;
    }
    if (silverCard) silverCard.classList.add('hidden');
    if (silverBtn) silverBtn.style.cssText = 'background:#141418;color:#F5F3EE;font-weight:700;border-color:rgba(201,168,76,0.3);';
    if (typeof orig === 'function') orig(spec);
  };
})();
function renderLogsSilverAuditCard() {
  const inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb?.inventory)) ? tenantDb.inventory : [];
  const list = inv.filter((it) => it && it.category === 'silver' && (Number(it.qty) || 0) > 0);
  let qtySum = 0, wSum = 0, vSum = 0;
  const pur = {};
  list.forEach((it) => {
    const q = Math.max(0, Number(it.qty) || 0);
    const w = Math.max(0, Number(it.silverWeight || it.weight || 0));
    const p = Math.max(0, Number(it.fixedPriceIqd || it.fixedPrice || 0));
    const k = String(it.silverPurity || it.karat || '925').split(' ')[0];
    qtySum += q;
    wSum += w * q;
    vSum += p * q;
    pur[k] = (pur[k] || 0) + q;
  });
  const elCnt = document.getElementById('logs-silver-stock-rem');
  const elW = document.getElementById('logs-silver-weight');
  const elV = document.getElementById('logs-silver-val');
  const elP = document.getElementById('logs-silver-purities');
  if (elCnt) elCnt.textContent = `${qtySum} قطعة`;
  if (elW) elW.textContent = `${wSum.toFixed(2)} غ`;
  if (elV) elV.textContent = `${Math.round(vSum).toLocaleString('en-US')} د.ع`;
  if (elP) elP.textContent = Object.entries(pur).map(([k, v]) => `${k}: ${v}`).join(' • ') || '--';
}
window.renderLogsSilverAuditCard = renderLogsSilverAuditCard;


// ====== v144 Helpers: Luxury Geo Pre-Prompt + Free Pointer/Touch Swipe ======
function closeAramkyGeoPreprompt() {
  const m = document.getElementById('aramky-geo-preprompt');
  if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
}
function confirmAramkyGeoRequest() {
  closeAramkyGeoPreprompt();
  if (typeof window.__runRealAramkyGeo === 'function') window.__runRealAramkyGeo();
}
window.closeAramkyGeoPreprompt = closeAramkyGeoPreprompt;
window.confirmAramkyGeoRequest = confirmAramkyGeoRequest;

(function wrapGeoRequest() {
  const origGeo = window.requestUserLocationAndSortNearest;
  window.__runRealAramkyGeo = origGeo;
  window.requestUserLocationAndSortNearest = function() {
    const m = document.getElementById('aramky-geo-preprompt');
    if (m) {
      m.classList.remove('hidden');
      m.style.display = 'flex';
    } else if (typeof origGeo === 'function') {
      origGeo();
    }
  };
})();

(function bindPointerSwipeLightbox() {
  let px0 = null;
  document.addEventListener('pointerdown', (e) => {
    const stage = e.target.closest('#aramky-lb-stage');
    if (!stage || e.target.closest('button')) return;
    px0 = e.clientX;
  });
  document.addEventListener('pointerup', (e) => {
    if (px0 === null) return;
    const dx = e.clientX - px0;
    px0 = null;
    if (Math.abs(dx) > 40 && typeof stepAramkyLightbox === 'function') {
      stepAramkyLightbox(dx > 0 ? -1 : 1);
    }
  });
})();


// ====== v145 Direct Left/Right Piece Switching on Item Details Hero ======
window.__sfCurrentItemIdx = 0;

(function wrapOpenItemDetailsForIdx() {
  const orig = window.openStorefrontItemDetails;
  if (typeof orig !== 'function') return;
  window.openStorefrontItemDetails = function(idx) {
    window.__sfCurrentItemIdx = Number(idx) || 0;
    orig(idx);
    injectHeroPieceNavArrows();
  };
})();

function stepStorefrontItem(delta) {
  const inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb?.inventory)) ? tenantDb.inventory : [];
  const validIndices = inv
    .map((it, i) => ({ it, i }))
    .filter(({ it }) => it && it.publish !== false && (Number(it.qty) || 0) > 0)
    .map(({ i }) => i);
  if (validIndices.length <= 1) return;
  let pos = validIndices.indexOf(window.__sfCurrentItemIdx);
  if (pos < 0) pos = 0;
  const nextPos = (pos + delta + validIndices.length) % validIndices.length;
  const nextIdx = validIndices[nextPos];
  window.__sfCurrentItemIdx = nextIdx;
  if (typeof openStorefrontItemDetails === 'function') openStorefrontItemDetails(nextIdx);
}
window.stepStorefrontItem = stepStorefrontItem;

function injectHeroPieceNavArrows() {
  const gal = document.getElementById('sf-modal-gallery');
  if (!gal) return;
  if (!document.getElementById('sf-hero-nav-prev')) {
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.id = 'sf-hero-nav-prev';
    prev.innerHTML = '‹';
    prev.setAttribute('aria-label', 'القطعة السابقة');
    prev.onclick = (e) => { e.stopPropagation(); stepStorefrontItem(-1); };
    gal.appendChild(prev);
  }
  if (!document.getElementById('sf-hero-nav-next')) {
    const next = document.createElement('button');
    next.type = 'button';
    next.id = 'sf-hero-nav-next';
    next.innerHTML = '›';
    next.setAttribute('aria-label', 'القطعة التالية');
    next.onclick = (e) => { e.stopPropagation(); stepStorefrontItem(1); };
    gal.appendChild(next);
  }
}

(function bindItemDetailsHeroSwipe() {
  let sx = 0, sy = 0, active = false;
  document.addEventListener('touchstart', (e) => {
    const gal = e.target.closest('#sf-modal-gallery');
    if (!gal || e.target.closest('button')) { active = false; return; }
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    active = true;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!active) return;
    active = false;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      stepStorefrontItem(dx > 0 ? -1 : 1);
    }
  }, { passive: true });
})();


// ====== v146 Dynamic Per-View Viewport (Dashboard vs E-Commerce Storefronts) ======
function setViewportForMobileMode(isStorefrontView) {
  const vp = document.querySelector('meta[name="viewport"]');
  if (!vp) return;
  if (isStorefrontView) {
    vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover');
    document.body.classList.add('aramky-native-storefront-vp');
  } else {
    document.body.classList.remove('aramky-native-storefront-vp');
    const sw = Math.max(320, (window.screen && window.screen.width) || 390);
    if (sw <= 640) {
      const pref = (() => { try { return localStorage.getItem('aramky_fixed_scale_mode_v2'); } catch (_) { return null; } })();
      const useFixed = pref !== '0';
      if (useFixed) {
        const scale = Math.min(1, Math.max(0.32, Number((sw / 980).toFixed(2))));
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
      } else {
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover');
      }
    } else {
      vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover');
    }
  }
}
window.setViewportForMobileMode = setViewportForMobileMode;

function syncViewportWithActiveModals() {
  const pm = document.getElementById('public-marketplace-modal');
  const sf = document.getElementById('storefront-modal');
  const itm = document.getElementById('storefront-item-modal');
  const lb = document.getElementById('aramky-lightbox');
  const loginEl = document.getElementById('tenant-login-screen');
  const loginVisible = loginEl && !loginEl.classList.contains('hidden') && !document.documentElement.classList.contains('aramky-has-session');
  const anyNativeMobileOpen = Boolean(loginVisible) || [pm, sf, itm, lb].some((el) => el && !el.classList.contains('hidden'));
  setViewportForMobileMode(anyNativeMobileOpen);
}
window.syncViewportWithActiveModals = syncViewportWithActiveModals;

// Auto-sync viewport whenever storefront/marketplace/item modals open or close
document.addEventListener('DOMContentLoaded', () => {
  syncViewportWithActiveModals();
  const obs = new MutationObserver(() => syncViewportWithActiveModals());
  ['tenant-login-screen', 'public-marketplace-modal', 'storefront-modal', 'storefront-item-modal', 'aramky-lightbox'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) obs.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
  });
});


// ====== v150: Auto-Update on New Deploy (No Manual Hard Refresh) ======
(function initAramkyAutoUpdate() {
  if (!('serviceWorker' in navigator)) return;
  let reloadedOnce = false;
  function safeReloadForUpdate(ver) {
    if (reloadedOnce) return;
    try {
      const last = sessionStorage.getItem('aramky_auto_reloaded_ver') || '';
      if (ver && last === ver) return;
      if (ver) sessionStorage.setItem('aramky_auto_reloaded_ver', ver);
    } catch (_) {}
    reloadedOnce = true;
    window.location.reload();
  }
  navigator.serviceWorker.addEventListener('message', (ev) => {
    if (ev && ev.data && ev.data.type === 'ARAMKY_SW_UPDATED') {
      safeReloadForUpdate(ev.data.version || 'v150');
    }
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    safeReloadForUpdate('ctrl-' + Date.now().toString().slice(0, -4));
  });
  const checkUpdate = () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
    }).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkUpdate();
  });
  setInterval(checkUpdate, 10 * 60 * 1000);
})();

// ====== v150: Smart Back Button Handling (Close Modals Before Exiting Site) ======
window.__aramkyHistoryGuard = false;
function pushAramkyHistoryState(name) {
  try {
    if (!window.history || typeof window.history.pushState !== 'function') return;
    if (window.history.state && window.history.state.aramkyLayer === name) return;
    window.history.pushState({ aramkyLayer: name, ts: Date.now() }, '', window.location.href);
  } catch (_) {}
}
window.pushAramkyHistoryState = pushAramkyHistoryState;

window.addEventListener('popstate', () => {
  const calc = document.getElementById('calc-modal');
  if (calc && !calc.classList.contains('hidden')) {
    calc.classList.add('hidden');
    return;
  }
  const lb = document.getElementById('aramky-lightbox');
  if (lb && !lb.classList.contains('hidden')) {
    if (typeof closeAramkyLightbox === 'function') closeAramkyLightbox();
    else lb.classList.add('hidden');
    return;
  }
  const itm = document.getElementById('storefront-item-modal');
  if (itm && !itm.classList.contains('hidden')) {
    if (typeof closeStorefrontItemModal === 'function') closeStorefrontItemModal();
    else itm.classList.add('hidden');
    return;
  }
  const sf = document.getElementById('storefront-modal');
  if (sf && !sf.classList.contains('hidden')) {
    if (typeof browseAllStoresFromStorefront === 'function') {
      browseAllStoresFromStorefront();
    } else {
      sf.classList.add('hidden');
    }
    return;
  }
});

// Hook marketplace / storefront modal reveals to push a history entry
(function hookModalHistory() {
  const origOpenSf = window.openStorefrontView;
  if (typeof origOpenSf === 'function') {
    window.openStorefrontView = function() {
      const res = origOpenSf.apply(this, arguments);
      pushAramkyHistoryState('storefront');
      return res;
    };
  }
  const origOpenPm = window.openPublicMarketplace;
  if (typeof origOpenPm === 'function') {
    window.openPublicMarketplace = function() {
      const res = origOpenPm.apply(this, arguments);
      pushAramkyHistoryState('marketplace');
      return res;
    };
  }
})();

// ====== v150: Natural Left/Right Touch Swipe inside Item Details Gallery ======
(function bindHeroGalleryNaturalSwipe() {
  let sx = 0, sy = 0, tracking = false;
  document.addEventListener('touchstart', (e) => {
    const gal = e.target && e.target.closest ? e.target.closest('#sf-modal-gallery') : null;
    if (!gal || !e.touches || !e.touches[0]) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    if (!e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    const imgs = Array.isArray(window.__sfActiveGalleryImgs) ? window.__sfActiveGalleryImgs : [];
    const step = dx > 0 ? -1 : 1;
    if (imgs.length > 1) {
      let nextPos = (Number(window.__sfActiveGalleryPos) || 0) + step;
      if (nextPos < 0) nextPos = imgs.length - 1;
      if (nextPos >= imgs.length) nextPos = 0;
      window.__sfActiveGalleryPos = nextPos;
      if (typeof setStorefrontMainImg === 'function') setStorefrontMainImg(imgs[nextPos]);
      return;
    }
    const inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb?.inventory)) ? tenantDb.inventory : [];
    const pubIdx = inv.map((it, i) => (it && it.publish !== false && (Number(it.qty) || 0) > 0) ? i : -1).filter((i) => i >= 0);
    if (pubIdx.length > 1 && typeof window.__sfActiveItemIdx === 'number') {
      const curPos = pubIdx.indexOf(window.__sfActiveItemIdx);
      if (curPos >= 0) {
        const nextIdx = pubIdx[(curPos + step + pubIdx.length) % pubIdx.length];
        if (typeof openStorefrontItemDetails === 'function') openStorefrontItemDetails(nextIdx);
      }
    }
  }, { passive: true });
})();


// ====== v151: Diamond & Golden Scale Portal, Login Bottom Sheet & Packages Modal ======
function openLoginBottomSheet() {
  const ov = document.getElementById('login-sheet-overlay');
  const sh = document.getElementById('login-bottom-sheet');
  if (ov) ov.classList.add('open');
  if (sh) sh.classList.add('open');
  if (typeof pushAramkyHistoryState === 'function') pushAramkyHistoryState('login-sheet');
  setTimeout(() => {
    const codeEl = document.getElementById('login-tenant-code');
    if (codeEl && !codeEl.value) codeEl.focus();
  }, 240);
}
window.openLoginBottomSheet = openLoginBottomSheet;

function closeLoginBottomSheet() {
  const ov = document.getElementById('login-sheet-overlay');
  const sh = document.getElementById('login-bottom-sheet');
  if (ov) ov.classList.remove('open');
  if (sh) sh.classList.remove('open');
}
window.closeLoginBottomSheet = closeLoginBottomSheet;

function updateLoginPortalGramRate() {
  const el = document.getElementById('ap-portal-gram-rate');
  if (!el) return;
  try {
    const p = (typeof tenantDb !== 'undefined' && tenantDb && tenantDb.prices) ? tenantDb.prices : (typeof DEFAULT_PRICES !== 'undefined' ? DEFAULT_PRICES : null);
    const val = Number((p && (p.p21 || p.k21 || p.gram21)) || 115000);
    if (val > 0) {
      el.textContent = `21K • ${Math.round(val).toLocaleString('en-US')} د.ع`;
    }
  } catch (_) {}
}
window.updateLoginPortalGramRate = updateLoginPortalGramRate;
document.addEventListener('DOMContentLoaded', () => {
  updateLoginPortalGramRate();
  setTimeout(updateLoginPortalGramRate, 900);
});

// Close bottom sheet automatically upon successful login hide
var _origHideLoginV151 = window.hideLoginScreen;
if (typeof _origHideLoginV151 === 'function') {
  window.hideLoginScreen = function() {
    closeLoginBottomSheet();
    return _origHideLoginV151.apply(this, arguments);
  };
}

// Upgraded Packages Modal tab/accordion switching
window.switchAramkyAboutTab = function(tab) {
  const clean = String(tab || 'mark').trim();
  ['mark', 'aidel', 'trader'].forEach((t) => {
    const btn = document.getElementById('about-tab-' + t);
    if (btn) btn.classList.toggle('active', t === clean || (t === 'mark' && clean === 'why'));
  });
  const map = {
    why: 'about-acc-quality',
    quality: 'about-acc-quality',
    trader_elite: 'about-acc-trader_elite',
    pro: 'about-acc-pro',
    mark: 'about-acc-mark',
    aidel: 'about-acc-mark',
    trader: 'about-acc-trader',
    customer: 'about-acc-customer'
  };
  const targetId = map[clean] || 'about-acc-mark';
  document.querySelectorAll('#aramky-about-modal .ap-pkg-acc').forEach((acc) => {
    acc.open = (acc.id === targetId);
  });
  const el = document.getElementById(targetId);
  if (el && typeof el.scrollIntoView === 'function') {
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  }
};

window.openAramkyAboutModal = function(tab) {
  const m = document.getElementById('aramky-about-modal');
  if (!m) return;
  m.classList.remove('hidden');
  if (typeof window.switchAramkyAboutTab === 'function') window.switchAramkyAboutTab(tab || 'mark');
  if (typeof pushAramkyHistoryState === 'function') pushAramkyHistoryState('packages');
};

window.closeAramkyAboutModal = function() {
  document.getElementById('aramky-about-modal')?.classList.add('hidden');
};

window.addEventListener('popstate', () => {
  const sh = document.getElementById('login-bottom-sheet');
  if (sh && sh.classList.contains('open')) {
    closeLoginBottomSheet();
    return;
  }
  const ab = document.getElementById('aramky-about-modal');
  if (ab && !ab.classList.contains('hidden')) {
    closeAramkyAboutModal();
    return;
  }
});


// ====== v152: Sync Public Marketplace Day/Night Toggle Icon ======
function syncPublicMarketplaceThemeIcon() {
  const icon = document.getElementById('pm-theme-toggle-icon');
  if (!icon) return;
  const isDay = document.body.classList.contains('aramky-day-mode');
  icon.className = isDay ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}
window.syncPublicMarketplaceThemeIcon = syncPublicMarketplaceThemeIcon;
(function wrapThemeToggleV152() {
  const orig = window.toggleDashboardDayNightTheme;
  if (typeof orig === 'function') {
    window.toggleDashboardDayNightTheme = function() {
      const r = orig.apply(this, arguments);
      syncPublicMarketplaceThemeIcon();
      return r;
    };
  }
  document.addEventListener('DOMContentLoaded', syncPublicMarketplaceThemeIcon);
})();

// Guarantee login screen forces native mobile viewport on open
(function forceNativeLoginVp() {
  const origShow = window.showLoginScreen;
  if (typeof origShow === 'function') {
    window.showLoginScreen = function() {
      const r = origShow.apply(this, arguments);
      if (typeof setViewportForMobileMode === 'function') setViewportForMobileMode(true);
      return r;
    };
  }
})();

(function hookSettingsFullPageHistory() {
  window.addEventListener('popstate', function() {
    var d = document.getElementById('aramky-header-menu-drawer');
    if (d && d.classList.contains('open')) {
      d.classList.remove('open');
    }
  });
})();

// ====== v161: Free Pointer+Touch Horizontal Swipe Between Pieces & Images ======
(function bindFreeItemSwipeV161() {
  var sx = 0, sy = 0, active = false;
  function onStart(x, y, target) {
    if (!target || !target.closest || !target.closest('#sf-modal-gallery')) return;
    sx = x; sy = y; active = true;
  }
  function onEnd(x, y) {
    if (!active) return;
    active = false;
    var dx = x - sx;
    var dy = y - sy;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    var step = dx > 0 ? -1 : 1;
    var inv = (typeof tenantDb !== 'undefined' && Array.isArray(tenantDb && tenantDb.inventory)) ? tenantDb.inventory : [];
    var pubIdx = inv.map(function(it, i){ return (it && it.publish !== false && (Number(it.qty) || 0) > 0) ? i : -1; }).filter(function(i){ return i >= 0; });
    if (pubIdx.length > 1 && typeof window.__sfActiveItemIdx === 'number') {
      var curPos = pubIdx.indexOf(window.__sfActiveItemIdx);
      if (curPos >= 0) {
        var nextIdx = pubIdx[(curPos + step + pubIdx.length) % pubIdx.length];
        if (typeof openStorefrontItemDetails === 'function') openStorefrontItemDetails(nextIdx);
      }
    }
  }
  document.addEventListener('pointerdown', function(e){ if (e.pointerType === 'mouse') onStart(e.clientX, e.clientY, e.target); }, { passive: true });
  document.addEventListener('pointerup', function(e){ if (e.pointerType === 'mouse') onEnd(e.clientX, e.clientY); }, { passive: true });
})();


// =========================================================
// v174: Quick 00/000 + Thousands Preview (Money ONLY, Never Weights)
// =========================================================
var ARAMKY_MONEY_INPUT_IDS = [
  'exp-amount', 'studio-exp-amount', 'trd-fee-discount', 'pos-discount-val',
  'pay-usd', 'pay-iqd', 'pos-paid-iqd', 'pos-cash-iqd', 'pos-manual-price',
  'scrap-mithqal-price', 'scrap-eval-price', 'scrap-pay-usd', 'scrap-pay-iqd',
  's3d-making', 'inv-making', 'inv-fixed-price', 'inv-diamond-value-iqd',
  'imp-fee-transfer', 'imp-fee-shipping', 'imp-fee-customs',
  'debt-amount', 'mithqal-audit-custom-price',
  'price-usd', 'price-m24', 'price-m22', 'price-m21', 'price-m18', 'price-m14', 'price-m9',
  'new-price-karat-mq',
  'calc-making-rate', 'calc-mithqal-price', 'calc-usd-rate',
  'edit-inv-making', 'edit-inv-dia-val', 'edit-inv-fixed-iqd', 'edit-inv-base-usd',
  'dcm-action-amount', 'test-mq-price'
];

function formatMoneyPreviewText(rawVal) {
  const num = Number(String(rawVal || '').replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) return '';
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function appendQuickZeros(inputId, zerosStr) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const curRaw = String(el.value || '').replace(/,/g, '').trim();
  const nextVal = (!curRaw || Number(curRaw) === 0) ? '' : (curRaw.includes('.') ? String(Number(curRaw) * Math.pow(10, zerosStr.length)) : curRaw + zerosStr);
  if (!nextVal) return;
  el.value = nextVal;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.focus();
}
window.appendQuickZeros = appendQuickZeros;

function attachAramkyMoneyHelpers() {
  ARAMKY_MONEY_INPUT_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (!el || el.dataset.qzeroAttached === '1') return;
    if (el.tagName !== 'INPUT' || el.type === 'hidden') return;
    if (/weight|gram|zircon|carat/i.test(id)) return;
    el.dataset.qzeroAttached = '1';
    const wrap = document.createElement('div');
    wrap.className = 'aramky-qzero-wrap';
    const prev = document.createElement('span');
    prev.className = 'aramky-money-preview num-ltr';
    prev.textContent = formatMoneyPreviewText(el.value);
    const btns = document.createElement('span');
    btns.className = 'aramky-qzero-btns';
    btns.innerHTML = `<button type="button" class="aramky-qzero-btn" onclick="appendQuickZeros('${id}','00')">+00</button><button type="button" class="aramky-qzero-btn" onclick="appendQuickZeros('${id}','000')">+000</button>`;
    wrap.appendChild(btns);
    wrap.appendChild(prev);
    el.insertAdjacentElement('afterend', wrap);
    el.addEventListener('input', () => {
      prev.textContent = formatMoneyPreviewText(el.value);
    });
    el.addEventListener('change', () => {
      prev.textContent = formatMoneyPreviewText(el.value);
    });
  });
}
window.attachAramkyMoneyHelpers = attachAramkyMoneyHelpers;
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(attachAramkyMoneyHelpers, 250);
  setTimeout(checkUrlVerifyToken, 650);
  try {
    let _qzTimer = null;
    const _qzObs = new MutationObserver(() => {
      if (_qzTimer) clearTimeout(_qzTimer);
      _qzTimer = setTimeout(attachAramkyMoneyHelpers, 180);
    });
    _qzObs.observe(document.body, { childList: true, subtree: true });
  } catch (_) {}
});

// =========================================================
// v174: Invoice QR Verification Snapshot & One-Time Rating
// =========================================================
function getOrCreateInvoiceVerifyCode(model) {
  if (!tenantDb) return '';
  if (!tenantDb.verifySnapshots || typeof tenantDb.verifySnapshots !== 'object') {
    tenantDb.verifySnapshots = {};
  }
  const invId = String(model?.id || 'INV').trim();
  const existing = Object.values(tenantDb.verifySnapshots).find((s) => s && s.invoiceId === invId);
  if (existing && existing.code) return existing.code;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tail = String(Date.now()).slice(-3);
  const code = `ARM-${rand}${tail}`;
  const shortCode = `ARK-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const snapshot = {
    code,
    shortCode,
    invoiceId: invId,
    tenantCode: String(currentTenant || '').toUpperCase(),
    storeName: tenantDb?.storeSettings?.name || tenantDb?.meta?.name || 'ENKIMOR',
    createdAt: model?.date || new Date().toISOString(),
    usdRate: Number(tenantDb?.prices?.usd || DEFAULT_PRICES.usd || 150000),
    totalIqd: Math.round(Number(model?.totalIqd || 0)),
    items: Array.isArray(model?.items) ? model.items.map((it) => ({
      name: it.name || 'قطعة',
      karat: it.karat || '',
      weight: Number(it.weight || 0),
      totalIqd: Math.round(Number(it.totalIqd || it.priceIqd || 0))
    })) : [],
    cancelled: false,
    ratingUsed: false,
    rating: null
  };
  tenantDb.verifySnapshots[code] = snapshot;
  try { saveTenantDb(true); } catch (_) {}
  return code;
}

function buildInvoiceVerifyQrBlock(model) {
  try {
    if (!model || !model.id || !tenantDb) return '';
    const vCode = getOrCreateInvoiceVerifyCode(model);
    if (!vCode) return '';
    const origin = (window.location && window.location.origin && window.location.origin.startsWith('http')) ? window.location.origin : 'https://cold-ejtj.onrender.com';
    const verifyUrl = `${origin}/?verify=${encodeURIComponent(vCode)}&t=${encodeURIComponent(currentTenant || '')}`;
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&ecc=M&margin=2&color=000000&bgcolor=ffffff&data=${encodeURIComponent(verifyUrl)}`;
    const safeUrl = verifyUrl.replace(/'/g, '%27');
    const safeTenant = String(currentTenant || '').replace(/'/g, '');
    return `
      <div style="margin-top:10px;padding:10px;border:1.5px solid #cbd5e1;border-radius:12px;background:#ffffff;text-align:right;">
        <div style="display:flex;align-items:center;justify-content:center;gap:12px;">
          <img src="${qrSrc}" alt="QR" style="width:92px;height:92px;border-radius:6px;border:1.5px solid #0f172a;background:#ffffff;padding:2px;flex-shrink:0;image-rendering:pixelated;">
          <div style="font-size:10.5px;color:#334155;line-height:1.5;">
            <strong style="color:#0f172a;display:block;">تحقق من الفاتورة وقيّم الخدمة (مرة واحدة)</strong>
            <span style="font-family:monospace;color:#92400e;font-weight:800;font-size:11px;">${escapeHtml(vCode)}${(tenantDb?.verifySnapshots?.[vCode]?.shortCode) ? ' • ' + escapeHtml(tenantDb.verifySnapshots[vCode].shortCode) : ''}</span><br>
            <span style="color:#64748b;">الأسعار مُثبّتة بسعر يوم الشراء</span>
          </div>
        </div>
        <div class="no-print" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
          <button type="button" onclick="openInvoiceVerifyModal('${escapeHtml(vCode)}','${escapeHtml(safeTenant)}')" style="background:#0f172a;color:#f3df9a;border:1px solid #c9a84c;border-radius:8px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">🔗 فتح رابط التحقق</button>
          <button type="button" onclick="copyInvoiceVerifyUrl('${safeUrl}')" style="background:#f8fafc;color:#0f172a;border:1px solid #94a3b8;border-radius:8px;padding:6px 12px;font-size:11px;font-weight:800;cursor:pointer;">📋 نسخ الرابط</button>
        </div>
      </div>`;
  } catch (_) {
    return '';
  }
}
window.buildInvoiceVerifyQrBlock = buildInvoiceVerifyQrBlock;

function voidInvoiceVerifySnapshot(invoiceId) {
  if (!tenantDb || !tenantDb.verifySnapshots) return;
  const invId = String(invoiceId || '').trim();
  Object.values(tenantDb.verifySnapshots).forEach((s) => {
    if (s && s.invoiceId === invId) {
      s.cancelled = true;
      if (s.rating) s.rating.status = 'cancelled';
    }
  });
}
window.voidInvoiceVerifySnapshot = voidInvoiceVerifySnapshot;

function copyInvoiceVerifyUrl(url) {
  const txt = String(url || '').trim();
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => {
      if (typeof showToast === 'function') showToast('تم نسخ رابط التحقق من الفاتورة', 'success');
    }).catch(() => {
      window.prompt('انسخ رابط التحقق:', txt);
    });
  } else {
    window.prompt('انسخ رابط التحقق:', txt);
  }
}
window.copyInvoiceVerifyUrl = copyInvoiceVerifyUrl;

function openManualVerifyLookup() {
  const modal = document.getElementById('manual-verify-lookup-modal');
  const inp = document.getElementById('manual-verify-code-input');
  const err = document.getElementById('manual-verify-error');
  if (err) { err.textContent = ''; err.classList.add('hidden'); }
  if (inp) inp.value = '';
  if (modal) modal.classList.remove('hidden');
  setTimeout(() => { try { inp?.focus(); } catch (_) {} }, 120);
}
window.openManualVerifyLookup = openManualVerifyLookup;

async function submitManualVerifyLookup() {
  const inp = document.getElementById('manual-verify-code-input');
  const err = document.getElementById('manual-verify-error');
  const vCode = String(inp?.value || '').trim().toUpperCase();
  if (!vCode || vCode.length < 4) {
    if (err) {
      err.textContent = 'اكتب رمز الفاتورة بشكل صحيح (مثال: ARM-FX9I063)';
      err.classList.remove('hidden');
    }
    return;
  }
  if (err) err.classList.add('hidden');
  document.getElementById('manual-verify-lookup-modal')?.classList.add('hidden');
  await openInvoiceVerifyModal(vCode, '');
}
window.submitManualVerifyLookup = submitManualVerifyLookup;



function checkUrlVerifyToken() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const vCode = String(params.get('verify') || '').trim().toUpperCase();
    const tCode = String(params.get('t') || '').trim().toUpperCase();
    if (params.get('tab') === 'logs' && isAuthenticatedUser) {
      if (typeof switchTab === 'function') switchTab('logs');
    }
    if (!vCode) return;
    openInvoiceVerifyModal(vCode, tCode);
  } catch (_) {}
}

async function openInvoiceVerifyModal(vCode, tCode) {
  const modal = document.getElementById('aramky-verify-modal');
  const codeEl = document.getElementById('verify-modal-code');
  const body = document.getElementById('verify-modal-body');
  if (!modal || !body) return;
  if (codeEl) codeEl.textContent = vCode;
  body.innerHTML = '<div class="text-center text-slate-300 py-4">جاري التحقق من بيانات الفاتورة...</div>';
  modal.classList.remove('hidden');

  let snap = (tenantDb && tenantDb.verifySnapshots && tenantDb.verifySnapshots[vCode]) || null;
  if (!snap && tCode && typeof CORE?.pullTenantFromSupabase === 'function' && CORE.isSupabaseReady && CORE.isSupabaseReady()) {
    try {
      const remote = await CORE.pullTenantFromSupabase(tCode);
      if (remote && remote.verifySnapshots && remote.verifySnapshots[vCode]) {
        snap = remote.verifySnapshots[vCode];
      }
    } catch (_) {}
  }
  if (!snap && !tCode && typeof CORE?.pullSubscribersFromSupabase === 'function' && typeof CORE?.pullTenantFromSupabase === 'function' && CORE.isSupabaseReady && CORE.isSupabaseReady()) {
    try {
      const subs = await CORE.pullSubscribersFromSupabase();
      const codes = Array.isArray(subs) ? subs.map((s) => String(s?.code || s?.tenant_code || s?.id || '').trim().toUpperCase()).filter(Boolean) : [];
      for (let i = 0; i < codes.length; i++) {
        try {
          const remote = await CORE.pullTenantFromSupabase(codes[i]);
          if (remote && remote.verifySnapshots && remote.verifySnapshots[vCode]) {
            snap = remote.verifySnapshots[vCode];
            break;
          }
        } catch (_) {}
      }
    } catch (_) {}
  }
  if (!snap) {
    body.innerHTML = '<div class="bg-rose-500/15 border border-rose-400/40 text-rose-200 p-3 rounded-2xl text-center">لم يتم العثور على هذه الفاتورة أو الرمز غير صالح.</div>';
    return;
  }
  const itemsHtml = (snap.items || []).map((it) => `
    <div class="flex items-center justify-between py-1 border-b border-gold/15 last:border-b-0">
      <span>${escapeHtml(it.name || 'قطعة')} ${it.karat ? `(${escapeHtml(it.karat)}K)` : ''} ${it.weight ? `• ${Number(it.weight).toFixed(2)}غ` : ''}</span>
      <strong class="text-gold num-ltr">${Math.round(Number(it.totalIqd || 0)).toLocaleString('en-US')} د.ع</strong>
    </div>`).join('');

  let ratingHtml = '';
  if (snap.cancelled) {
    ratingHtml = '<div class="bg-rose-500/15 border border-rose-400/40 text-rose-200 p-3 rounded-2xl text-center font-bold">هذه الفاتورة ملغاة/مرتجعة — تم إلغاء التقييم تلقائياً.</div>';
  } else if (snap.ratingUsed) {
    const r = snap.rating || {};
    ratingHtml = `<div class="bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 p-3 rounded-2xl text-center font-bold">شكراً لك — تم تسجيل تقييمك (${r.stars || 5} نجوم) ونُشر مباشرة وقُفل هذا الرمز بنجاح.</div>`;
  } else if (typeof isAuthenticatedUser !== 'undefined' && isAuthenticatedUser) {
    ratingHtml = '<div class="bg-amber-500/15 border border-gold/40 text-amber-200 p-3 rounded-2xl text-center font-bold">معاينة الفاتورة فقط — نموذج التقييم مخصّص للزبون عند مسح الـ QR من موبايله الشخصي.</div>';
  } else {
    ratingHtml = `
      <div class="bg-darkbg/90 border border-gold/30 rounded-2xl p-3.5 space-y-3">
        <div class="font-bold text-gold">قيّم تجربتك مع المعرض (مرة واحدة فقط):</div>
        <div id="verify-stars-row" class="flex items-center justify-center gap-2 text-2xl">
          ${[1,2,3,4,5].map((n) => `<button type="button" data-star="${n}" onclick="selectVerifyStar(${n})" class="cursor-pointer text-slate-600 hover:text-gold transition">★</button>`).join('')}
        </div>
        <input type="hidden" id="verify-selected-stars" value="0">
        <div class="flex flex-wrap gap-1.5 justify-center text-[10px]">
          ${['دقة الوزن','جمال القطعة','وضوح السعر','سرعة التعامل','الالتزام بالموعد'].map((rs) => `<button type="button" onclick="this.classList.toggle('bg-gold');this.classList.toggle('text-darkbg');" data-verify-reason="${rs}" class="px-2.5 py-1 rounded-full border border-gold/35 text-slate-200 cursor-pointer">${rs}</button>`).join('')}
        </div>
        <button type="button" onclick="submitInvoiceVerifyRating('${escapeHtml(vCode)}')" class="w-full gold-gradient text-darkbg font-black py-2.5 rounded-xl cursor-pointer">إرسال التقييم وتثبيته</button>
      </div>`;
  }

  body.innerHTML = `
    <div class="bg-darkbg border border-gold/30 rounded-2xl p-3 space-y-1.5">
      <div class="flex justify-between"><span class="text-slate-400">المعرض:</span><strong class="text-white">${escapeHtml(snap.storeName || '')}</strong></div>
      <div class="flex justify-between"><span class="text-slate-400">رقم الفاتورة:</span><strong class="text-gold font-mono">${escapeHtml(snap.invoiceId || '')}</strong></div>
      <div class="flex justify-between"><span class="text-slate-400">تاريخ الشراء:</span><strong class="text-white num-ltr">${new Date(snap.createdAt || Date.now()).toLocaleDateString('ar-IQ')}</strong></div>
      <div class="pt-2 border-t border-gold/15 space-y-1">${itemsHtml}</div>
      <div class="flex justify-between pt-2 border-t border-gold/25"><span class="text-white font-bold">الإجمالي (بسعر يوم الشراء):</span><strong class="text-gold text-sm num-ltr">${Math.round(Number(snap.totalIqd || 0)).toLocaleString('en-US')} د.ع</strong></div>
    </div>
    ${ratingHtml}`;
}
window.openInvoiceVerifyModal = openInvoiceVerifyModal;

function selectVerifyStar(n) {
  const inp = document.getElementById('verify-selected-stars');
  if (inp) inp.value = String(n);
  document.querySelectorAll('#verify-stars-row button[data-star]').forEach((b) => {
    const val = Number(b.getAttribute('data-star') || 0);
    b.className = `cursor-pointer transition ${val <= n ? 'text-gold' : 'text-slate-600'}`;
  });
}
window.selectVerifyStar = selectVerifyStar;

function submitInvoiceVerifyRating(vCode) {
  const stars = Number(document.getElementById('verify-selected-stars')?.value || 0);
  if (stars < 1 || stars > 5) {
    showToast('اختر عدد النجوم من 1 إلى 5 أولاً', 'warning');
    return;
  }
  const reasons = Array.from(document.querySelectorAll('[data-verify-reason].bg-gold')).map((el) => el.getAttribute('data-verify-reason'));
  if (!tenantDb || !tenantDb.verifySnapshots || !tenantDb.verifySnapshots[vCode]) {
    showToast('تعذّر حفظ التقييم محلياً', 'error');
    return;
  }
  if (typeof isAuthenticatedUser !== 'undefined' && isAuthenticatedUser) {
    showToast('التقييم متاح للزبون فقط عند مسح الفاتورة من موبايله', 'warning');
    return;
  }
  const snap = tenantDb.verifySnapshots[vCode];
  if (snap.ratingUsed || snap.cancelled) return;
  snap.ratingUsed = true;
  snap.rating = {
    stars,
    reasons,
    status: 'published',
    submittedAt: new Date().toISOString()
  };
  saveTenantDb(true);
  openInvoiceVerifyModal(vCode, snap.tenantCode || '');
  showToast('شكراً لك! تم تسجيل ونشر تقييمك بنجاح', 'success');
}
window.submitInvoiceVerifyRating = submitInvoiceVerifyRating;

// =========================================================
// v174: Concise Daily Inventory Summary (Hide Zeros + Plan Aware)
// =========================================================
function buildDailySummaryText() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const logs = Array.isArray(tenantDb?.logs) ? tenantDb.logs : [];
  const todayLogs = logs.filter((l) => String(l?.date || l?.createdAt || '').slice(0, 10) === todayStr);

  const plan = String(tenantDb?.active_plan || tenantDb?.meta?.plan || 'mark').toLowerCase();
  const planNames = { mark: 'Mark', trader: 'التاجر', trader_elite: 'تاجر نخبة', jewelry: 'المجوهرات', quality: 'كوالتي', pro: 'Pro', studio: 'Studio 3D', aidel: 'ايدل' };
  const storeName = tenantDb?.storeSettings?.name || currentTenant || 'ENKIMOR';
  let dateLabel = todayStr;
  try {
    dateLabel = new Date().toLocaleDateString('ar-IQ', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
  } catch (_) {}

  const goldByKarat = {}; // { '21': { qty, weight, iqd } }
  const cats = {
    gold_diamond: { lbl: '💎 الذهب + الألماس', qty: 0, iqd: 0 },
    diamond: { lbl: '💠 ألماس حر', qty: 0, iqd: 0 },
    luxury_jewelry: { lbl: '✨ مجوهرات فاخرة', qty: 0, iqd: 0 },
    silver: { lbl: '🥈 فضة 925', qty: 0, iqd: 0 },
    rosary_gem: { lbl: '📿 سبح وأحجار', qty: 0, iqd: 0 },
    luxury_watch: { lbl: '⌚ ساعات فاخرة', qty: 0, iqd: 0 }
  };

  let salesInvoices = 0, salesIqd = 0, estProfitIqd = 0;
  let scrapCnt = 0, scrapWeight = 0, scrapIqd = 0;
  let retCnt = 0, expIqd = 0, debtIqd = 0;

  const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

  todayLogs.forEach((l) => {
    const t = String(l?.type || '');
    const amt = Math.abs(Number(l?.totalIqd || l?.amount || 0));
    const items = Array.isArray(l?.items) ? l.items : [];

    if (/مبيع|بيع|فاتورة/.test(t) && !/إرجاع|مرتجع/.test(t)) {
      salesInvoices++;
      salesIqd += amt;
      estProfitIqd += Math.max(0, Number(l?.profitIqd || l?.makingTotalIqd || l?.netProfit || 0));

      if (items.length > 0) {
        items.forEach((it) => {
          const cat = String(it?.category || '').toLowerCase();
          const qty = Math.max(1, Number(it?.qty) || 1);
          const w = Number(it?.weight) || 0;
          const pIqd = Math.round(Number(it?.totalIqd || it?.priceIqd || 0));
          estProfitIqd += Math.max(0, Number(it?.profitIqd || it?.makingTotalIqd || 0));
          if (cats[cat]) {
            cats[cat].qty += qty;
            cats[cat].iqd += pIqd;
          } else {
            const k = String(it?.karat || '21').replace(/[^\d]/g, '') || '21';
            if (!goldByKarat[k]) goldByKarat[k] = { qty: 0, weight: 0, iqd: 0 };
            goldByKarat[k].qty += qty;
            goldByKarat[k].weight += w * qty;
            goldByKarat[k].iqd += pIqd;
          }
        });
      } else {
        const w = Number(l?.weight) || 0;
        const k = String(l?.karat || '').replace(/[^\d]/g, '');
        if (k) {
          if (!goldByKarat[k]) goldByKarat[k] = { qty: 0, weight: 0, iqd: 0 };
          goldByKarat[k].qty += 1;
          goldByKarat[k].weight += w;
          goldByKarat[k].iqd += amt;
        }
      }
    } else if (/كسر|شراء/.test(t)) {
      scrapCnt++;
      scrapWeight += Number(l?.weight) || 0;
      scrapIqd += amt;
    } else if (/إرجاع|مرتجع/.test(t)) {
      retCnt++;
    } else if (/مصروف|صرف/.test(t)) {
      expIqd += amt;
    } else if (/دين|سداد/.test(t)) {
      debtIqd += amt;
    }
  });

  const lines = [
    `👑 التقرير اليومي التنفيذي — ${storeName}`,
    `باقة: ${planNames[plan] || plan} • ${dateLabel}`,
    `────────────────────`
  ];

  const kKeys = Object.keys(goldByKarat).sort((a, b) => Number(b) - Number(a));
  if (kKeys.length > 0) {
    lines.push('🥇 مبيعات الذهب حسب العيار:');
    kKeys.forEach((k) => {
      const g = goldByKarat[k];
      lines.push(`  • عيار ${k}: ${g.qty} قطعة | ${g.weight.toFixed(2)} غ | ${fmt(g.iqd)} د.ع`);
    });
  }

  const catLines = Object.values(cats).filter((c) => c.qty > 0).map((c) => `  • ${c.lbl}: ${c.qty} قطعة | ${fmt(c.iqd)} د.ع`);
  if (catLines.length > 0) {
    lines.push('💎 مبيعات الأقسام الأخرى:');
    lines.push(...catLines);
  }

  if (salesInvoices > 0) {
    lines.push(`────────────────────`);
    lines.push(`🧾 إجمالي المبيعات: ${salesInvoices} فاتورة | ${fmt(salesIqd)} د.ع`);
    if (estProfitIqd > 0) lines.push(`📈 صافي الربح التقديري: ${fmt(estProfitIqd)} د.ع`);
  }
  if (scrapCnt > 0) lines.push(`♻️ شراء كسر: ${scrapCnt} عملية${scrapWeight > 0 ? ` | ${scrapWeight.toFixed(2)} غ` : ''} | ${fmt(scrapIqd)} د.ع`);
  if (retCnt > 0) lines.push(`↩️ المرتجعات: ${retCnt} فاتورة`);
  if (expIqd > 0) lines.push(`💸 المصروفات: ${fmt(expIqd)} د.ع`);
  if (debtIqd > 0) lines.push(`📒 حركة الديون: ${fmt(debtIqd)} د.ع`);

  if (salesInvoices === 0 && scrapCnt === 0 && retCnt === 0 && expIqd === 0 && debtIqd === 0) {
    lines.push('• لا توجد حركات مسجّلة اليوم حتى الآن.');
  }
  return lines.join('\n');
}

function openDailySummaryModal() {
  const modal = document.getElementById('daily-summary-modal');
  const ta = document.getElementById('daily-summary-textarea');
  const wa = document.getElementById('daily-summary-wa-link');
  const txt = buildDailySummaryText();
  if (ta) ta.value = txt;
  if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(txt)}`;
  const dBadge = document.getElementById('daily-summary-date-badge');
  if (dBadge) {
    try {
      dBadge.textContent = new Date().toLocaleDateString('ar-IQ', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
    } catch (_) {
      dBadge.textContent = new Date().toISOString().slice(0, 10);
    }
  }
  if (modal) modal.classList.remove('hidden');
}
window.openDailySummaryModal = openDailySummaryModal;

function copyDailySummaryText() {
  const ta = document.getElementById('daily-summary-textarea');
  if (!ta) return;
  navigator.clipboard?.writeText(ta.value).then(() => {
    showToast('تم نسخ ملخص اليوم بنجاح', 'success');
  }).catch(() => {
    ta.select();
    document.execCommand('copy');
    showToast('تم نسخ ملخص اليوم بنجاح', 'success');
  });
}
window.copyDailySummaryText = copyDailySummaryText;


/* === ENKIMOR v290: Lightweight Multi-Device & Cashier Session Tracker === */
(function () {
  if (window.__ENKIMOR_DEVICE_TRACKER_INIT__) return;
  window.__ENKIMOR_DEVICE_TRACKER_INIT__ = true;

  function getDeviceId() {
    try {
      let id = localStorage.getItem('enkimor_device_id_v1');
      if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem('enkimor_device_id_v1', id);
      }
      return id;
    } catch (_) {
      return 'dev_temp_' + Math.random().toString(36).slice(2, 10);
    }
  }

  function detectDeviceInfo() {
    const ua = navigator.userAgent || '';
    const isTablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
    const isMobile = /Mobi|iPhone|iPod|Android/i.test(ua) && !isTablet;
    const type = isTablet ? 'tablet' : (isMobile ? 'phone' : 'desktop');
    let os = 'جهاز';
    if (/iPhone/i.test(ua)) os = 'iPhone';
    else if (/iPad/i.test(ua)) os = 'iPad';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac/i.test(ua)) os = 'Mac';
    let br = 'Browser';
    if (/Edg/i.test(ua)) br = 'Edge';
    else if (/Chrome|CriOS/i.test(ua)) br = 'Chrome';
    else if (/Safari/i.test(ua)) br = 'Safari';
    else if (/Firefox/i.test(ua)) br = 'Firefox';
    return { type, name: `${os} • ${br}` };
  }

  function getSupaCfg() {
    try {
      const coreCfg = (window.CORE && typeof window.CORE.getSupabaseConfig === 'function' ? window.CORE.getSupabaseConfig() : null)
        || (window.ARAMKY_CORE && typeof window.ARAMKY_CORE.getSupabaseConfig === 'function' ? window.ARAMKY_CORE.getSupabaseConfig() : null)
        || (window.CORE && window.CORE.supabaseConfig)
        || null;
      const client = window.supabaseClient || window.sb || (window.CORE && window.CORE.supabase) || null;
      let stored = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || '';
          if (k.toLowerCase().includes('supabase') || k.toLowerCase().includes('cfg') || k.toLowerCase().includes('config')) {
            const v = localStorage.getItem(k);
            if (v && v.startsWith('{')) {
              const p = JSON.parse(v);
              if (p.supabaseUrl || p.url) { stored = p; break; }
            }
          }
        }
      } catch (_) {}
      const url = String(
        (coreCfg && (coreCfg.supabaseUrl || coreCfg.url))
        || (client && client.supabaseUrl)
        || stored.supabaseUrl || stored.url
        || window.SUPABASE_URL || localStorage.getItem('aramky_supabase_url') || ''
      ).replace(/\/+$/, '');
      const key = String(
        (coreCfg && (coreCfg.supabaseKey || coreCfg.key || coreCfg.anonKey))
        || (client && client.supabaseKey)
        || stored.supabaseKey || stored.key || stored.anonKey
        || window.SUPABASE_ANON_KEY || localStorage.getItem('aramky_supabase_key') || ''
      );
      return (url && key) ? { url, key } : null;
    } catch (_) {
      return null;
    }
  }

  function getActiveTenant() {
    try {
      return String(localStorage.getItem('aramky_active_tenant') || window.currentTenant || window.activeTenantCode || '').trim().toUpperCase();
    } catch (_) {
      return '';
    }
  }

  function pingSession(isLogout) {
    try {
      const tenant = getActiveTenant();
      const cfg = getSupaCfg();
      if (!tenant || !cfg) return;
      const devId = getDeviceId();
      const info = detectDeviceInfo();
      const nowIso = new Date().toISOString();
      const cashierName = String((window.tenantDb && window.tenantDb.meta && window.tenantDb.meta.cashierName) || localStorage.getItem('enkimor_cashier_name') || 'الرئيسي');
      const role = String(localStorage.getItem('enkimor_device_role') || 'owner');

      const body = isLogout
        ? { status: 'offline', last_logout_at: nowIso, last_seen_at: nowIso }
        : {
            tenant_code: tenant,
            device_id: devId,
            device_type: info.type,
            device_name: info.name,
            cashier_name: cashierName,
            role: role,
            status: 'online',
            last_login_at: nowIso,
            last_seen_at: nowIso
          };

      const endpoint = isLogout
        ? `${cfg.url}/rest/v1/device_sessions?tenant_code=eq.${encodeURIComponent(tenant)}&device_id=eq.${encodeURIComponent(devId)}`
        : `${cfg.url}/rest/v1/device_sessions?on_conflict=tenant_code,device_id`;

      fetch(endpoint, {
        method: isLogout ? 'PATCH' : 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          Prefer: isLogout ? 'return=minimal' : 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(body)
      }).catch(() => {});
    } catch (_) {}
  }

  window.ENKIMOR_DEVICE_TRACKER = {
    login: () => pingSession(false),
    logout: () => pingSession(true),
    getDeviceId
  };

  setTimeout(() => pingSession(false), 1800);
  window.addEventListener('pagehide', () => pingSession(true));
  document.addEventListener('visibilitychange', () => {
    pingSession(document.visibilityState !== 'visible');
  });
})();
