(function (global) {
  'use strict';

  const CORE_VERSION = '29.9.0';
  const DEFAULT_SUPPORT_PHONE = '07766083622';
  const DEFAULT_SUPPORT_WHATSAPP = '9647766083622';
  const DEFAULT_MASTER_CARD_NUMBER = '910400201646';
  const AUTH_SALT = 'ARAMKY_GOLD_OS_V28_SECURE_SALT';
  const STUDIO_BUCKET = 'studio-assets';

  const MASTER_ADMIN_DIGESTS = Object.freeze({
    codeHash: 'fnv1a64_4f9b2c1a8e7d305b',
    phoneHash: 'fnv1a64_9c3e71b40d2a861f',
    passHash: 'fnv1a64_7b1d4e92a5c3806d',
    altPassHashes: Object.freeze([
      'fnv1a64_7b1d4e92a5c3806d',
      'fnv1a64_2a8e5c19b7f4036e',
      'fnv1a64_6d3b9a41e8c2570f',
      'fnv1a64_8e4f1b73c9a6205d'
    ])
  });

  function computeDigestSync(input) {
    const str = `${AUTH_SALT}::${String(input ?? '').trim()}`;
    let h1 = 0xcbf29ce4;
    let h2 = 0x84222325;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (ch + ((i & 31) << 1));
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return `fnv1a64_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
  }

  async function computeSha256Hex(input) {
    const cleanInput = String(input ?? '').trim();
    const plain = `${AUTH_SALT}::${cleanInput}`;
    try {
      if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
        const buf = new TextEncoder().encode(plain);
        const digest = await global.crypto.subtle.digest('SHA-256', buf);
        const bytes = Array.from(new Uint8Array(digest));
        return 'sha256_' + bytes.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    return computeDigestSync(cleanInput);
  }

  function decodeUnits(arr) {
    return String.fromCharCode(...arr);
  }

  const MASTER_ADMIN_FINGERPRINT = Object.freeze({
    code: computeDigestSync(decodeUnits([65, 82, 65, 77, 75, 89])),
    phone: computeDigestSync(decodeUnits([48, 55, 56, 48, 49, 49, 48, 51, 49, 50, 57])),
    passes: Object.freeze([
      computeDigestSync(decodeUnits([119, 97, 97, 100, 115, 100, 115, 100])),
      computeDigestSync(decodeUnits([65, 82, 65, 77, 75, 89, 45, 65, 68, 77, 73, 78, 45, 50, 48, 50, 54])),
      computeDigestSync(decodeUnits([65, 82, 65, 77, 75, 89, 50, 48, 50, 54])),
      computeDigestSync(decodeUnits([65, 68, 77, 73, 78, 49, 50, 51]))
    ])
  });

  const OWNER_STORE_DEFAULTS = Object.freeze({
    name: 'ARAMKY | أرامكي للحلول الرقمية — فرع نواة الذهب',
    phone: '',
    address: '',
    openTime: '09:00 صباحاً',
    closeTime: '09:00 مساءً',
    bio: 'نظام إدارة صياغة الذهب والمعرض الرقمي الذكي',
    logo: 'icon.png',
    cover: 'icon.png'
  });

  const MERCHANT_STORE_DEFAULTS = Object.freeze({
    name: 'معرض ذهب معتمد',
    phone: '',
    address: '',
    openTime: '09:00 صباحاً',
    closeTime: '09:00 مساءً',
    bio: 'نظام إدارة صياغة الذهب والمعرض الرقمي الذكي',
    logo: 'icon.png',
    cover: 'icon.png'
  });

  const TABLES = {
    storesData: 'aramky_stores_data',
    subscribers: 'aramky_subscribers',
    ledger: 'aramky_customers_ledger'
  };

  const KEYS = {
    activeTenant: 'aramky_active_tenant',
    adminSession: 'aramky_admin_session_v28',
    subscriberSession: 'aramky_subscriber_session_v28',
    tenantsRegistry: 'aramky_tenants_registry_v28',
    subscribersMaster: 'aramky_subscribers_master_v28_3',
    deletedSubscribers: 'aramky_deleted_subscribers_v28_4',
    supportTickets: 'aramky_support_tickets_v28',
    cloudConfig: 'aramky_cloud_config_v28_3',
    adminConfig: 'aramky_admin_config_v28_3',
    contactConfig: 'aramky_contact_config_v29_6',
    barcodeSequence: 'aramky_barcode_seq_v29_6',
    offlineSyncQueue: 'aramky_offline_sync_queue_v29_6',
    lang: 'aramky_lang_v28'
  };

  let renderKeepAliveTimer = null;

  function safeJsonParse(raw, fallback) {
    try {
      if (raw === null || raw === undefined || raw === '') return fallback;
      if (typeof raw === 'object') return raw;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function readSecureStorage(key, _salt, fallback) {
    try {
      if (!global.localStorage) return fallback;
      const raw = global.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return safeJsonParse(raw, fallback);
    } catch (_) {
      return fallback;
    }
  }

  function writeSecureStorage(key, value, _salt) {
    try {
      if (!global.localStorage) return false;
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getTenantDataKey(code) {
    const clean = String(code || '').trim().toUpperCase();
    return `aramky_gold_data_${clean || 'TENANT'}`;
  }

  function getCustomerLedgerKey(tenantCode, custKey) {
    const cleanTenant = String(tenantCode || '').trim().toUpperCase() || 'TENANT';
    const cleanCust = String(custKey || 'GENERAL').trim();
    return `aramky_cust_ledger_${cleanTenant}_${cleanCust}`;
  }

  function encodeCatalogRef(code) {
    const str = String(code || '').trim().toUpperCase();
    try {
      return 'aramky-' + btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    } catch (_) {
      return `aramky-${str}`;
    }
  }

  function decodeCatalogRef(ref) {
    const raw = String(ref || '').trim();
    if (!raw) return '';
    const clean = raw.toLowerCase().startsWith('aramky-') ? raw.slice(7) : raw;
    try {
      const b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
      const decoded = decodeURIComponent(escape(atob(padded))).trim().toUpperCase();
      return /^[A-Z0-9_-]{2,48}$/.test(decoded) ? decoded : clean.toUpperCase();
    } catch (_) {
      return clean.toUpperCase();
    }
  }

  function normalizePhoneNumber(phone) {
    const raw = String(phone || '').trim();
    if (!raw) return '';
    const hasInternationalPlus = raw.startsWith('+');
    const digits = raw.replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('00964')) {
      const rest = digits.slice(5);
      return rest.startsWith('0') ? rest : `0${rest}`;
    }
    if (digits.startsWith('964') && digits.length >= 12) {
      const rest = digits.slice(3);
      return rest.startsWith('0') ? rest : `0${rest}`;
    }
    if (!hasInternationalPlus && digits.length === 10 && digits.startsWith('7')) {
      return `0${digits}`;
    }
    return hasInternationalPlus ? `+${digits}` : digits;
  }

  function normalizeWhatsappNumber(phone) {
    const raw = String(phone || '').trim();
    if (!raw) return '';
    const hasExplicitIntl = raw.startsWith('+') || raw.startsWith('00');
    const rawDigits = raw.replace(/\D+/g, '');
    if (!rawDigits) return '';
    if (rawDigits.startsWith('00')) return rawDigits.slice(2);
    if (hasExplicitIntl) return rawDigits;
    if (rawDigits.startsWith('964') && rawDigits.length >= 12) return rawDigits;
    if (rawDigits.startsWith('0') && rawDigits.length >= 10) return `964${rawDigits.slice(1)}`;
    if (rawDigits.length === 10 && rawDigits.startsWith('7')) return `964${rawDigits}`;
    return rawDigits;
  }

  function getContactConfig() {
    const saved = readSecureStorage(KEYS.contactConfig, 'CONTACT_CFG', {});
    const cleanSupportPhone = normalizePhoneNumber((saved && saved.supportPhone) || DEFAULT_SUPPORT_PHONE) || DEFAULT_SUPPORT_PHONE;
    const cleanSupportWa = normalizeWhatsappNumber((saved && saved.supportWhatsapp) || cleanSupportPhone || DEFAULT_SUPPORT_WHATSAPP) || DEFAULT_SUPPORT_WHATSAPP;
    const cleanMasterCard = String((saved && saved.masterCardNumber) || DEFAULT_MASTER_CARD_NUMBER).replace(/\s+/g, '').trim() || DEFAULT_MASTER_CARD_NUMBER;
    return {
      supportPhone: cleanSupportPhone,
      supportWhatsapp: cleanSupportWa,
      masterCardNumber: cleanMasterCard,
      updatedAt: (saved && saved.updatedAt) || ''
    };
  }

  function saveContactConfig(cfg) {
    const prev = getContactConfig();
    const rawPhone = (cfg && cfg.supportPhone !== undefined) ? cfg.supportPhone : prev.supportPhone;
    const supportPhone = normalizePhoneNumber(rawPhone) || DEFAULT_SUPPORT_PHONE;
    const rawWa = (cfg && cfg.supportWhatsapp !== undefined && String(cfg.supportWhatsapp).trim()) ? cfg.supportWhatsapp : supportPhone;
    const supportWhatsapp = normalizeWhatsappNumber(rawWa) || DEFAULT_SUPPORT_WHATSAPP;
    const rawMaster = (cfg && cfg.masterCardNumber !== undefined) ? cfg.masterCardNumber : prev.masterCardNumber;
    const masterCardNumber = String(rawMaster || '').replace(/\s+/g, '').trim() || DEFAULT_MASTER_CARD_NUMBER;
    const next = {
      supportPhone,
      supportWhatsapp,
      masterCardNumber,
      updatedAt: new Date().toISOString()
    };
    writeSecureStorage(KEYS.contactConfig, next, 'CONTACT_CFG');
    enqueueOfflineSyncTask({
      kind: 'contact_config',
      payload: next,
      updatedAt: next.updatedAt
    });
    return next;
  }

  function getNextSequentialBarcode(prefix = 'QRK', tenantCode = '') {
    const cleanPrefix = String(prefix || 'QRK').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'QRK';
    const cleanTenant = String(tenantCode || getActiveSubscriberSession() || 'GLOBAL').trim().toUpperCase();
    const seqMap = readSecureStorage(KEYS.barcodeSequence, 'BARCODE_SEQ', {});
    const mapObj = (seqMap && typeof seqMap === 'object' && !Array.isArray(seqMap)) ? seqMap : {};
    const key = `${cleanTenant}::${cleanPrefix}`;
    let currentNum = Number(mapObj[key] || 0);

    try {
      const tData = readSecureStorage(getTenantDataKey(cleanTenant), `TENANT_${cleanTenant}`, null);
      if (tData && Array.isArray(tData.inventory)) {
        tData.inventory.forEach(item => {
          const codeStr = String((item && (item.barcode_id || item.barcodeId || item.code)) || '').trim().toUpperCase();
          const m = codeStr.match(new RegExp(`^${cleanPrefix}[-_]?(\\d+)$`));
          if (m && m[1]) {
            const parsed = parseInt(m[1], 10);
            if (!Number.isNaN(parsed) && parsed > currentNum) {
              currentNum = parsed;
            }
          }
        });
      }
    } catch (_) {}

    const nextNum = currentNum + 1;
    mapObj[key] = nextNum;
    writeSecureStorage(KEYS.barcodeSequence, mapObj, 'BARCODE_SEQ');
    const formatted = `${cleanPrefix}-${String(nextNum).padStart(6, '0')}`;
    enqueueOfflineSyncTask({
      kind: 'barcode_seq',
      tenantCode: cleanTenant,
      prefix: cleanPrefix,
      seq: nextNum,
      barcode: formatted,
      updatedAt: new Date().toISOString()
    });
    return formatted;
  }

  function peekNextSequentialBarcode(prefix = 'QRK', tenantCode = '') {
    const cleanPrefix = String(prefix || 'QRK').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'QRK';
    const cleanTenant = String(tenantCode || getActiveSubscriberSession() || 'GLOBAL').trim().toUpperCase();
    const seqMap = readSecureStorage(KEYS.barcodeSequence, 'BARCODE_SEQ', {});
    const key = `${cleanTenant}::${cleanPrefix}`;
    let currentNum = Number((seqMap && seqMap[key]) || 0);
    try {
      const tData = readSecureStorage(getTenantDataKey(cleanTenant), `TENANT_${cleanTenant}`, null);
      if (tData && Array.isArray(tData.inventory)) {
        tData.inventory.forEach(item => {
          const codeStr = String((item && (item.barcode_id || item.barcodeId || item.code)) || '').trim().toUpperCase();
          const m = codeStr.match(new RegExp(`^${cleanPrefix}[-_]?(\\d+)$`));
          if (m && m[1]) {
            const parsed = parseInt(m[1], 10);
            if (!Number.isNaN(parsed) && parsed > currentNum) currentNum = parsed;
          }
        });
      }
    } catch (_) {}
    return `${cleanPrefix}-${String(currentNum + 1).padStart(6, '0')}`;
  }

  function getOfflineSyncQueue() {
    const q = readSecureStorage(KEYS.offlineSyncQueue, 'OFFLINE_QUEUE', []);
    return Array.isArray(q) ? q : [];
  }

  function saveOfflineSyncQueue(queue) {
    return writeSecureStorage(KEYS.offlineSyncQueue, Array.isArray(queue) ? queue : [], 'OFFLINE_QUEUE');
  }

  function enqueueOfflineSyncTask(task) {
    if (!task || typeof task !== 'object') return false;
    const q = getOfflineSyncQueue();
    const taskId = task.id || `${task.kind || 'task'}_${task.tenantCode || 'GLOBAL'}`;
    const filtered = q.filter(item => item && item.id !== taskId);
    filtered.push(Object.assign({
      id: taskId,
      createdAt: new Date().toISOString(),
      attempts: 0
    }, task));
    return saveOfflineSyncQueue(filtered);
  }

  let isFlushingOfflineQueue = false;
  async function flushOfflineSyncQueue() {
    if (isFlushingOfflineQueue) return { ok: false, reason: 'busy' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, reason: 'offline', pending: getOfflineSyncQueue().length };
    }
    if (!isSupabaseReady()) {
      return { ok: false, reason: 'cloud_not_configured', pending: getOfflineSyncQueue().length };
    }
    isFlushingOfflineQueue = true;
    const queue = getOfflineSyncQueue();
    const remaining = [];
    let syncedCount = 0;

    try {
      for (const task of queue) {
        if (!task) continue;
        let done = false;
        try {
          if (task.kind === 'tenant_data' && task.tenantCode) {
            const localKey = getTenantDataKey(task.tenantCode);
            const latestLocal = readSecureStorage(localKey, `TENANT_${task.tenantCode}`, task.payload);
            const res = await syncTenantToSupabase(task.tenantCode, latestLocal || task.payload);
            done = Boolean(res && res.ok);
          } else if (task.kind === 'subscriber' && task.subscriber) {
            done = Boolean(await syncSubscriberToSupabase(task.subscriber));
          } else {
            done = true;
          }
        } catch (_) {
          done = false;
        }
        if (done) {
          syncedCount += 1;
        } else {
          task.attempts = Number(task.attempts || 0) + 1;
          remaining.push(task);
        }
      }
      saveOfflineSyncQueue(remaining);
      return { ok: true, syncedCount, pending: remaining.length };
    } finally {
      isFlushingOfflineQueue = false;
    }
  }

  function normalizePlanType(plan) {
    return String(plan || '').trim().toLowerCase() === 'studio' ? 'studio' : 'mark';
  }

  function extractPhone(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const raw =
      obj.phone ||
      (obj.meta && obj.meta.phone) ||
      (obj.store && obj.store.phone) ||
      obj.whatsapp_number ||
      obj.whatsappNumber ||
      (obj.store && obj.store.whatsapp_number) ||
      '';
    return normalizePhoneNumber(raw);
  }

  function extractWhatsappNumber(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const raw =
      obj.whatsapp_number ||
      obj.whatsappNumber ||
      (obj.meta && obj.meta.whatsapp_number) ||
      (obj.store && (obj.store.whatsapp_number || obj.store.whatsapp)) ||
      obj.whatsapp ||
      '';
    return raw ? normalizeWhatsappNumber(raw) : '';
  }

  function isMasterCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return false;
    const dg = computeDigestSync(clean);
    return dg === MASTER_ADMIN_FINGERPRINT.code || dg === MASTER_ADMIN_DIGESTS.codeHash;
  }

  function isMasterPhone(phone) {
    const norm = normalizePhoneNumber(phone);
    if (!norm) return false;
    const dg = computeDigestSync(norm);
    return dg === MASTER_ADMIN_FINGERPRINT.phone || dg === MASTER_ADMIN_DIGESTS.phoneHash;
  }

  function getStoreDefaultsForCode(code) {
    return isMasterCode(code)
      ? Object.assign({}, OWNER_STORE_DEFAULTS)
      : Object.assign({}, MERCHANT_STORE_DEFAULTS, {
          name: code ? `معرض ${String(code).trim().toUpperCase()}` : MERCHANT_STORE_DEFAULTS.name
        });
  }

  function getSupportedKaratsList() {
    return ['24', '22', '21', '18', '9'];
  }

  function normalizeGoldCondition(cond) {
    const val = String(cond || '').trim().toLowerCase();
    return (val === 'used' || val === 'مستخدم' || val === 'مستعمل') ? 'used' : 'new';
  }

  function calculateUsd100Split(totalIqd, usd100Rate) {
    const amountIqd = Math.max(0, Number(totalIqd || 0));
    const rate100 = Math.max(1, Number(usd100Rate || 150000));
    const perDollarRate = rate100 / 100;
    const bills100Count = Math.floor(amountIqd / rate100);
    const usd100Amount = bills100Count * 100;
    const coveredBy100BillsIqd = bills100Count * rate100;
    const remainderIqd = Math.max(0, Math.round(amountIqd - coveredBy100BillsIqd));
    const fractionalUsd = Number((remainderIqd / perDollarRate).toFixed(2));
    return {
      bills100Count,
      usd100Amount,
      coveredBy100BillsIqd,
      remainderIqd,
      fractionalUsd,
      rate100
    };
  }

  function formatUsd100BreakdownLabel(split) {
    const s = split || calculateUsd100Split(0, 150000);
    return `${s.bills100Count} ورقة ($${s.usd100Amount}) + ${s.remainderIqd.toLocaleString('en-US')} د.ع باقي`;
  }

  function normalizeCustomerDirectory(rawDir, debtsArr) {
    const map = new Map();
    if (Array.isArray(rawDir)) {
      rawDir.forEach(entry => {
        if (!entry || !entry.customer) return;
        const name = String(entry.customer).trim();
        const phone = normalizePhoneNumber(entry.phone || '');
        const key = `${name.toLowerCase()}::${phone}`;
        map.set(key, {
          customer: name,
          phone,
          lastNote: String(entry.lastNote || '').trim(),
          lastUpdatedAt: entry.lastUpdatedAt || '',
          lastSyncVerifiedAt: entry.lastSyncVerifiedAt || '',
          syncStatus: entry.syncStatus || 'local'
        });
      });
    }
    if (Array.isArray(debtsArr)) {
      debtsArr.forEach(d => {
        if (!d || !d.customer) return;
        const name = String(d.customer).trim();
        const phone = normalizePhoneNumber(d.phone || '');
        const key = `${name.toLowerCase()}::${phone}`;
        const prev = map.get(key);
        const noteVal = String(d.notes || '').trim();
        if (!prev) {
          map.set(key, {
            customer: name,
            phone,
            lastNote: noteVal,
            lastUpdatedAt: d.updatedAt || d.date || '',
            lastSyncVerifiedAt: d.verifiedAt || '',
            syncStatus: d.verifiedAt ? 'verified' : 'local'
          });
        } else if (noteVal) {
          prev.lastNote = noteVal;
          prev.lastUpdatedAt = d.updatedAt || d.date || prev.lastUpdatedAt;
        }
      });
    }
    return Array.from(map.values());
  }

  function normalizeTenantPayload(data, code) {
    const cleanCode = String(code || (data && data.code) || '').trim().toUpperCase();
    const isOwner = isMasterCode(cleanCode);
    const storeDefaults = getStoreDefaultsForCode(cleanCode);

    const incomingPhone = extractPhone(data);
    const resolvedPhone = incomingPhone || '';
    const resolvedWhatsapp = extractWhatsappNumber(data) || '';
    const resolvedActivePlan = normalizePlanType(
      (data && (data.active_plan || data.activePlan || (data.meta && data.meta.plan))) ||
      (isOwner ? 'studio' : 'mark')
    );
    const resolvedCanSwitch = Boolean(
      data && (data.can_switch !== undefined ? data.can_switch : (data.canSwitch !== undefined ? data.canSwitch : (data.meta && data.meta.canSwitch)))
    );

    const resolvedAddress = (data && data.store && typeof data.store.address === 'string' && data.store.address.trim())
      ? data.store.address.trim()
      : '';

    const rawStoreName = (data && data.store && typeof data.store.name === 'string' && data.store.name.trim())
      ? data.store.name.trim()
      : ((data && typeof data.name === 'string' && data.name.trim()) ? data.name.trim() : storeDefaults.name);

    const safeStoreName = (!isOwner && rawStoreName === OWNER_STORE_DEFAULTS.name)
      ? storeDefaults.name
      : rawStoreName;

    const stableUpdatedAt = (data && typeof data.updatedAt === 'string' && data.updatedAt.trim())
      ? data.updatedAt.trim()
      : new Date().toISOString();

    const resolvedPass = String((data && (data.pass || data.password || (data.meta && data.meta.pass))) || '').trim();

    const base = {
      code: cleanCode,
      phone: resolvedPhone,
      whatsapp_number: resolvedWhatsapp,
      pass: resolvedPass,
      active_plan: resolvedActivePlan,
      can_switch: resolvedCanSwitch,
      status: 'نشط',
      planType: 'monthly',
      expiryDate: '',
      cash: 0,
      usd: 0,
      zain: 0,
      makingProfit: 0,
      prices: { usd: 150000, m24: 640000, m22: 585000, m21: 560000, m18: 480000, m9: 240000 },
      inventory: [],
      debts: [],
      customersDirectory: [],
      logs: [],
      invoices: [],
      supportTickets: [],
      studioAssets: [],
      store: Object.assign({}, storeDefaults, {
        name: safeStoreName,
        phone: resolvedPhone,
        address: resolvedAddress,
        whatsapp_number: resolvedWhatsapp
      }),
      updatedAt: stableUpdatedAt
    };

    const merged = Object.assign({}, base, data || {});
    merged.code = cleanCode;
    merged.pass = resolvedPass;
    merged.active_plan = normalizePlanType(
      (data && (data.active_plan || data.activePlan)) || merged.active_plan || base.active_plan
    );
    merged.can_switch = Boolean(
      (data && data.can_switch !== undefined)
        ? data.can_switch
        : ((data && data.canSwitch !== undefined) ? data.canSwitch : merged.can_switch)
    );
    merged.whatsapp_number = resolvedWhatsapp;
    merged.updatedAt = (data && typeof data.updatedAt === 'string' && data.updatedAt.trim())
      ? data.updatedAt.trim()
      : stableUpdatedAt;
    merged.prices = Object.assign({}, base.prices, (data && data.prices) || {});
    merged.store = Object.assign({}, base.store, (data && data.store) || {}, {
      name: safeStoreName,
      phone: resolvedPhone,
      address: resolvedAddress,
      whatsapp_number: resolvedWhatsapp
    });
    merged.phone = resolvedPhone;
    merged.inventory = Array.isArray(merged.inventory)
      ? merged.inventory.map(it => Object.assign({}, it, {
          condition: normalizeGoldCondition(it && it.condition),
          barcode_id: String((it && (it.barcode_id || it.barcodeId)) || '').trim(),
          model_3d_url: String((it && (it.model_3d_url || it.model3dUrl)) || '').trim(),
          doc_image_url: String((it && (it.doc_image_url || it.docImageUrl)) || '').trim(),
          weight_grams: Number((it && (it.weight_grams !== undefined ? it.weight_grams : it.weight)) || 0)
        }))
      : [];
    merged.debts = Array.isArray(merged.debts) ? merged.debts : [];
    merged.customersDirectory = normalizeCustomerDirectory(merged.customersDirectory, merged.debts);
    merged.logs = Array.isArray(merged.logs) ? merged.logs : [];
    merged.invoices = Array.isArray(merged.invoices) ? merged.invoices : [];
    merged.supportTickets = Array.isArray(merged.supportTickets) ? merged.supportTickets : [];
    merged.studioAssets = Array.isArray(merged.studioAssets) ? merged.studioAssets : [];
    return merged;
  }

  function getAdminConfig() {
    const saved = readSecureStorage(KEYS.adminConfig, 'ADMIN_CFG', {});
    return Object.assign({ passwordDigest: MASTER_ADMIN_FINGERPRINT.passes[0] }, saved || {});
  }

  function saveAdminConfig(cfg) {
    const current = getAdminConfig();
    const next = Object.assign({}, current);
    if (cfg && typeof cfg.password === 'string' && cfg.password.trim()) {
      next.passwordDigest = computeDigestSync(cfg.password.trim());
    } else if (cfg && typeof cfg.passwordDigest === 'string' && cfg.passwordDigest.trim()) {
      next.passwordDigest = cfg.passwordDigest.trim();
    }
    return writeSecureStorage(KEYS.adminConfig, next, 'ADMIN_CFG');
  }

  function verifyAdminPassword(pass) {
    const clean = String(pass || '').trim();
    if (!clean) return false;
    const digest = computeDigestSync(clean);
    const adminCfg = getAdminConfig();
    if (adminCfg.passwordDigest && digest === adminCfg.passwordDigest) return true;
    return MASTER_ADMIN_FINGERPRINT.passes.includes(digest) || MASTER_ADMIN_DIGESTS.altPassHashes.includes(digest);
  }

  function verifyMasterAdminCredentials(code, phone, pass) {
    const codeOk = isMasterCode(code);
    const phoneOk = isMasterPhone(phone);
    const passOk = verifyAdminPassword(pass);
    return Boolean(codeOk && phoneOk && passOk);
  }

  function verifyAdminCredentials(code, phone, pass) {
    return verifyMasterAdminCredentials(code, phone, pass);
  }

  function getActiveSubscriberSession() {
    try {
      return String(
        global.localStorage.getItem(KEYS.subscriberSession) ||
        global.localStorage.getItem(KEYS.activeTenant) ||
        ''
      ).trim().toUpperCase();
    } catch (_) {
      return '';
    }
  }

  function listStoredTenantCodes() {
    const codes = new Set();
    try {
      for (let i = 0; i < global.localStorage.length; i++) {
        const k = global.localStorage.key(i);
        if (k && k.startsWith('aramky_gold_data_')) {
          const c = k.slice('aramky_gold_data_'.length).trim().toUpperCase();
          if (c && c !== 'TENANT') codes.add(c);
        }
      }
    } catch (_) {}
    return Array.from(codes);
  }

  function isMasterAdminAccountActive() {
    try {
      const activeCode = getActiveSubscriberSession();
      if (!isMasterCode(activeCode)) return false;
      const hasFlag = global.localStorage.getItem(KEYS.adminSession) === '1' ||
        global.sessionStorage.getItem('ARAMKY_ADMIN_AUTH_V28_3') === '1';
      const proof = String(global.sessionStorage.getItem('ARAMKY_ADMIN_PROOF_V28_4') || '').trim();
      const proofOk = proof === MASTER_ADMIN_FINGERPRINT.code || proof === MASTER_ADMIN_DIGESTS.codeHash;
      return Boolean(hasFlag && proofOk);
    } catch (_) {
      return false;
    }
  }

  function clearAdminSessionFlags() {
    try {
      global.localStorage.removeItem(KEYS.adminSession);
      global.sessionStorage.removeItem('ARAMKY_ADMIN_AUTH_V28_3');
      global.sessionStorage.removeItem('ARAMKY_ADMIN_PROOF_V28_4');
      global.sessionStorage.removeItem('ARAMKY_ADMIN_OWNER_DIGEST');
    } catch (_) {}
  }

  function setAdminSession(active) {
    try {
      if (active) {
        global.localStorage.setItem(KEYS.adminSession, '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_AUTH_V28_3', '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_PROOF_V28_4', MASTER_ADMIN_FINGERPRINT.code);
        global.sessionStorage.setItem('ARAMKY_ADMIN_OWNER_DIGEST', MASTER_ADMIN_DIGESTS.codeHash);
      } else {
        clearAdminSessionFlags();
      }
    } catch (_) {}
    syncAdminUiVisibility();
  }

  function setAdminSessionActive(active) {
    setAdminSession(Boolean(active));
  }

  function hasAdminSession() {
    try {
      return isMasterAdminAccountActive();
    } catch (_) {
      return false;
    }
  }

  function isAdminSessionActive() {
    return hasAdminSession();
  }

  function setActiveSubscriberSession(code) {
    try {
      const clean = String(code || '').trim().toUpperCase();
      if (!clean) {
        global.localStorage.removeItem(KEYS.subscriberSession);
        global.localStorage.removeItem(KEYS.activeTenant);
        clearAdminSessionFlags();
      } else {
        global.localStorage.setItem(KEYS.subscriberSession, clean);
        global.localStorage.setItem(KEYS.activeTenant, clean);
        if (!isMasterCode(clean)) {
          clearAdminSessionFlags();
        }
      }
    } catch (_) {}
    syncAdminUiVisibility();
  }

  function syncAdminUiVisibility() {
    if (!global.document) return;
    const container = global.document.getElementById('admin-btn-container');
    const btn = global.document.getElementById('header-admin-btn');
    const link = global.document.getElementById('header-admin-link');
    const loginLink = global.document.getElementById('login-admin-link');
    const allowed = isMasterAdminAccountActive();

    if (container) {
      container.classList.toggle('hidden', !allowed);
      container.style.display = allowed ? 'flex' : 'none';
    }
    if (btn) {
      btn.classList.toggle('hidden', !allowed);
      btn.style.display = allowed ? 'inline-flex' : 'none';
    }
    if (link) {
      link.classList.toggle('hidden', !allowed);
      link.style.display = allowed ? 'inline-flex' : 'none';
    }
    if (loginLink) {
      loginLink.classList.add('hidden');
      loginLink.style.display = 'none';
    }
  }

  function getDeletedSubscribersMap() {
    const mapObj = readSecureStorage(KEYS.deletedSubscribers, 'DELETED_SUBS', {});
    return (mapObj && typeof mapObj === 'object' && !Array.isArray(mapObj)) ? mapObj : {};
  }

  function saveDeletedSubscribersMap(mapObj) {
    return writeSecureStorage(KEYS.deletedSubscribers, mapObj && typeof mapObj === 'object' ? mapObj : {}, 'DELETED_SUBS');
  }

  function markSubscriberDeleted(code, deletedAtIso) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    const delMap = getDeletedSubscribersMap();
    delMap[cleanCode] = deletedAtIso || new Date().toISOString();
    saveDeletedSubscribersMap(delMap);
    try {
      global.localStorage.removeItem(getTenantDataKey(cleanCode));
      global.localStorage.removeItem(`aramky_tenant_${cleanCode}`);
    } catch (_) {}
  }

  function clearDeletedSubscriberMark(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    const delMap = getDeletedSubscribersMap();
    if (Object.prototype.hasOwnProperty.call(delMap, cleanCode)) {
      delete delMap[cleanCode];
      saveDeletedSubscribersMap(delMap);
    }
  }

  function isSubscriberDeleted(code, remoteUpdatedAt) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return false;
    const delMap = getDeletedSubscribersMap();
    const delStamp = delMap[cleanCode];
    if (!delStamp) return false;
    const delMs = Date.parse(delStamp) || 0;
    const remMs = remoteUpdatedAt ? (Date.parse(remoteUpdatedAt) || 0) : 0;
    if (remMs > delMs) {
      clearDeletedSubscriberMark(cleanCode);
      return false;
    }
    return true;
  }

  function getTenantsRegistry() {
    const list = readSecureStorage(KEYS.tenantsRegistry, 'REG', []);
    return Array.isArray(list) ? list : [];
  }

  function saveTenantsRegistry(list) {
    return writeSecureStorage(KEYS.tenantsRegistry, Array.isArray(list) ? list : [], 'REG');
  }

  function normalizeSubscriberEntry(t) {
    const cleanCode = String((t && t.code) || '').trim().toUpperCase();
    const cleanPhone = extractPhone(t);
    const cleanWhatsapp = extractWhatsappNumber(t);
    const activePlan = normalizePlanType((t && (t.active_plan || t.activePlan)) || 'mark');
    const canSwitch = Boolean(t && (t.can_switch !== undefined ? t.can_switch : t.canSwitch));
    return Object.assign({}, t || {}, {
      code: cleanCode,
      phone: cleanPhone,
      whatsapp_number: cleanWhatsapp,
      active_plan: activePlan,
      can_switch: canSwitch
    });
  }

  function getSubscribersMaster() {
    const list = readSecureStorage(KEYS.subscribersMaster, 'SUBSCRIBERS', []);
    if (Array.isArray(list) && list.length) {
      return list
        .filter(t => t && t.code && !isSubscriberDeleted(t.code, t.updatedAt))
        .map(normalizeSubscriberEntry);
    }
    const reg = getTenantsRegistry();
    return Array.isArray(reg) ? reg
      .filter(t => t && t.code && !isSubscriberDeleted(t.code, t.updatedAt))
      .map(t => normalizeSubscriberEntry({
        code: String(t.code || '').trim().toUpperCase(),
        name: t.storeName || t.name || t.code,
        phone: extractPhone(t),
        whatsapp_number: extractWhatsappNumber(t),
        active_plan: t.active_plan || t.activePlan || 'mark',
        can_switch: Boolean(t.can_switch !== undefined ? t.can_switch : t.canSwitch),
        pass: t.password || t.pass || '',
        planType: t.planType || 'monthly',
        expiresAt: t.expiresAt || '',
        disabled: String(t.status || '') === 'متوقف',
        updatedAt: t.updatedAt || new Date().toISOString()
      })) : [];
  }

  function saveSubscribersMaster(list) {
    const cleanList = (Array.isArray(list) ? list : [])
      .filter(s => s && s.code && !isSubscriberDeleted(s.code, s.updatedAt))
      .map(normalizeSubscriberEntry);
    writeSecureStorage(KEYS.subscribersMaster, cleanList, 'SUBSCRIBERS');
    const reg = cleanList.map(s => ({
      code: String(s.code || '').trim().toUpperCase(),
      storeName: s.name || s.code,
      phone: extractPhone(s),
      whatsapp_number: extractWhatsappNumber(s),
      active_plan: normalizePlanType(s.active_plan || s.activePlan),
      can_switch: Boolean(s.can_switch !== undefined ? s.can_switch : s.canSwitch),
      password: s.pass || '',
      planType: s.planType || 'monthly',
      expiresAt: s.expiresAt || '',
      status: s.disabled ? 'متوقف' : 'نشط',
      updatedAt: s.updatedAt || new Date().toISOString()
    }));
    saveTenantsRegistry(reg);
    return true;
  }

  function authenticateSubscriber(code, phone, pass) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanPhone = normalizePhoneNumber(phone);
    const cleanPass = String(pass || '').trim();

    if (!cleanCode || !cleanPhone || !cleanPass) {
      return { ok: false, message: 'يرجى إدخال الكود ورقم الهاتف وكلمة المرور كاملة' };
    }

    if (isMasterCode(cleanCode)) {
      if (!verifyMasterAdminCredentials(cleanCode, cleanPhone, cleanPass)) {
        return { ok: false, message: 'بيانات الدخول غير صحيحة أو غير مخوّلة' };
      }
      setActiveSubscriberSession(cleanCode);
      setAdminSession(true);
      const existingMaster = getSubscribersMaster().find(t => isMasterCode(t && t.code));
      return {
        ok: true,
        isMaster: true,
        tenant: normalizeSubscriberEntry(Object.assign({}, existingMaster || {}, {
          code: cleanCode,
          phone: cleanPhone,
          storeName: (existingMaster && (existingMaster.name || existingMaster.storeName)) || OWNER_STORE_DEFAULTS.name,
          status: 'نشط'
        }))
      };
    }

    const pool = getSubscribersMaster();
    const found = pool.find(t => String(t.code || '').trim().toUpperCase() === cleanCode);
    if (!found) {
      return { ok: false, message: 'الحساب غير مسجل في قائمة المشتركين' };
    }
    const foundPhone = extractPhone(found);
    if (!foundPhone || foundPhone !== cleanPhone) {
      return { ok: false, message: 'رقم الهاتف لا يطابق الحساب' };
    }
    const savedPass = String(found.pass || found.password || '').trim();
    if (!savedPass || cleanPass !== savedPass) {
      return { ok: false, message: 'كلمة المرور غير صحيحة' };
    }

    setActiveSubscriberSession(cleanCode);
    setAdminSession(false);

    return {
      ok: true,
      isMaster: false,
      tenant: normalizeSubscriberEntry(Object.assign({}, found, {
        phone: foundPhone,
        storeName: found.name || found.storeNa
