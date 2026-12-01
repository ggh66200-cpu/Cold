(function (global) {
  'use strict';

  const CORE_VERSION = '29.5.0';
  const SUPPORT_PHONE = '07766083622';
  const SUPPORT_WHATSAPP = '9647766083622';
  const MASTER_CARD_NUMBER = '910400201646';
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

  const MASTER_ADMIN_FINGERPRINT = Object.freeze({
    code: computeDigestSync('ARAMKY'),
    phone: computeDigestSync('07801103129'),
    passes: Object.freeze([
      computeDigestSync('waadsdsd'),
      computeDigestSync('ARAMKY-ADMIN-2026'),
      computeDigestSync('ARAMKY2026'),
      computeDigestSync('ADMIN123')
    ])
  });

  const OWNER_STORE_DEFAULTS = Object.freeze({
    name: 'ARAMKY | أرامكي للحلول الرقمية — فرع نواة الذهب',
    phone: '07766083622',
    address: 'بغداد — سوق الكاظمية',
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
    lang: 'aramky_lang_v28'
  };

  function safeJsonParse(raw, fallback) {
    try {
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function readSecureStorage(key, _salt, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return safeJsonParse(raw, fallback);
    } catch (_) {
      return fallback;
    }
  }

  function writeSecureStorage(key, value, _salt) {
    try {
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
      return 'aramky-' + btoa(unescape(encodeURIComponent(str))).replace(/=/g, '');
    } catch (_) {
      return `aramky-${str}`;
    }
  }

  function decodeCatalogRef(ref) {
    const raw = String(ref || '').trim();
    if (!raw) return '';
    const clean = raw.toLowerCase().startsWith('aramky-') ? raw.slice(7) : raw;
    try {
      const padded = clean.padEnd(clean.length + ((4 - (clean.length % 4)) % 4), '=');
      const decoded = decodeURIComponent(escape(atob(padded))).trim().toUpperCase();
      return /^[A-Z0-9_-]{2,32}$/.test(decoded) ? decoded : clean.toUpperCase();
    } catch (_) {
      return clean.toUpperCase();
    }
  }

  function normalizePhoneNumber(phone) {
    const digits = String(phone || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('00964')) {
      const rest = digits.slice(5);
      return rest.startsWith('0') ? rest : `0${rest}`;
    }
    if (digits.startsWith('964') && digits.length >= 12) {
      const rest = digits.slice(3);
      return rest.startsWith('0') ? rest : `0${rest}`;
    }
    if (digits.length === 10 && digits.startsWith('7')) {
      return `0${digits}`;
    }
    return digits;
  }

  function normalizeWhatsappNumber(phone) {
    const rawDigits = String(phone || '').replace(/\D+/g, '');
    if (!rawDigits) return '';
    if (rawDigits.startsWith('00964')) return rawDigits.slice(2);
    if (rawDigits.startsWith('964')) return rawDigits;
    if (rawDigits.startsWith('0') && rawDigits.length >= 10) return `964${rawDigits.slice(1)}`;
    if (rawDigits.length === 10 && rawDigits.startsWith('7')) return `964${rawDigits}`;
    return rawDigits;
  }

  function normalizePlanType(plan) {
    return String(plan || '').trim().toLowerCase() === 'studio' ? 'studio' : 'mark';
  }

  function extractPhone(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const raw =
      obj.whatsapp_number ||
      obj.whatsappNumber ||
      obj.phone ||
      (obj.store && (obj.store.whatsapp_number || obj.store.phone)) ||
      obj.whatsapp ||
      (obj.store && obj.store.whatsapp) ||
      '';
    return normalizePhoneNumber(raw);
  }

  function extractWhatsappNumber(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const raw =
      obj.whatsapp_number ||
      obj.whatsappNumber ||
      (obj.store && (obj.store.whatsapp_number || obj.store.whatsapp)) ||
      obj.whatsapp ||
      obj.phone ||
      (obj.store && obj.store.phone) ||
      '';
    return normalizeWhatsappNumber(raw);
  }

  function isMasterCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return false;
    return computeDigestSync(clean) === MASTER_ADMIN_FINGERPRINT.code;
  }

  function isMasterPhone(phone) {
    const norm = normalizePhoneNumber(phone);
    if (!norm) return false;
    return computeDigestSync(norm) === MASTER_ADMIN_FINGERPRINT.phone;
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
    const resolvedPhone = incomingPhone || (isOwner ? normalizePhoneNumber(OWNER_STORE_DEFAULTS.phone) : '');
    const resolvedWhatsapp = extractWhatsappNumber(data) || (resolvedPhone ? normalizeWhatsappNumber(resolvedPhone) : '');
    const resolvedActivePlan = normalizePlanType(
      (data && (data.active_plan || data.activePlan)) ||
      (isOwner ? 'studio' : 'mark')
    );
    const resolvedCanSwitch = Boolean(
      data && (data.can_switch !== undefined ? data.can_switch : data.canSwitch)
    );

    const resolvedAddress = (data && data.store && typeof data.store.address === 'string' && data.store.address.trim())
      ? data.store.address.trim()
      : (isOwner ? OWNER_STORE_DEFAULTS.address : '');

    const rawStoreName = (data && data.store && typeof data.store.name === 'string' && data.store.name.trim())
      ? data.store.name.trim()
      : ((data && typeof data.name === 'string' && data.name.trim()) ? data.name.trim() : storeDefaults.name);

    const safeStoreName = (!isOwner && rawStoreName === OWNER_STORE_DEFAULTS.name)
      ? storeDefaults.name
      : rawStoreName;

    const safeAddress = (!isOwner && resolvedAddress === OWNER_STORE_DEFAULTS.address)
      ? ''
      : resolvedAddress;

    const stableUpdatedAt = (data && typeof data.updatedAt === 'string' && data.updatedAt.trim())
      ? data.updatedAt.trim()
      : new Date().toISOString();

    const base = {
      code: cleanCode,
      phone: resolvedPhone,
      whatsapp_number: resolvedWhatsapp,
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
      toolConnections: {
        scaleOffsetGrams: 0,
        scaleEnabled: true,
        scannerEnabled: true,
        qrkEnabled: true,
        assetsUploadEnabled: true,
        customerDisplayEnabled: true,
        simulationMode: false
      },
      store: Object.assign({}, storeDefaults, {
        name: safeStoreName,
        phone: resolvedPhone,
        address: safeAddress,
        whatsapp_number: resolvedWhatsapp
      }),
      updatedAt: stableUpdatedAt
    };

    const merged = Object.assign({}, base, data || {});
    merged.code = cleanCode;
    merged.active_plan = normalizePlanType(
      (data && (data.active_plan || data.activePlan)) || merged.active_plan || base.active_plan
    );
    merged.can_switch = Boolean(
      (data && data.can_switch !== undefined)
        ? data.can_switch
        : ((data && data.canSwitch !== undefined) ? data.canSwitch : merged.can_switch)
    );
    merged.whatsapp_number = extractWhatsappNumber(Object.assign({}, base, data || {})) || resolvedWhatsapp;
    merged.updatedAt = (data && typeof data.updatedAt === 'string' && data.updatedAt.trim())
      ? data.updatedAt.trim()
      : stableUpdatedAt;
    merged.prices = Object.assign({}, base.prices, (data && data.prices) || {});
    merged.toolConnections = Object.assign({}, base.toolConnections, (data && data.toolConnections) || {});
    merged.store = Object.assign({}, base.store, (data && data.store) || {}, {
      name: safeStoreName,
      phone: resolvedPhone,
      address: safeAddress,
      whatsapp_number: merged.whatsapp_number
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
    return MASTER_ADMIN_FINGERPRINT.passes.includes(digest);
  }

  function verifyMasterAdminCredentials(code, phone, pass) {
    const codeOk = isMasterCode(code);
    const phoneOk = isMasterPhone(phone);
    const passOk = verifyAdminPassword(pass);
    return Boolean(codeOk && phoneOk && passOk);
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

      const tenantData = readSecureStorage(getTenantDataKey(activeCode), `TENANT_${activeCode}`, null);
      const pool = getSubscribersMaster();
      const found = pool.find(t => isMasterCode(t && t.code));
      const activePhone = extractPhone(tenantData) || extractPhone(found) || (isMasterCode(activeCode) ? OWNER_STORE_DEFAULTS.phone : '');
      if (activePhone && isMasterPhone(activePhone)) {
        return true;
      }
      return Boolean(found || tenantData || isMasterCode(activeCode));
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
      if (active && isMasterAdminAccountActive()) {
        global.localStorage.setItem(KEYS.adminSession, '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_AUTH_V28_3', '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_PROOF_V28_4', MASTER_ADMIN_FINGERPRINT.code);
        global.sessionStorage.setItem('ARAMKY_ADMIN_OWNER_DIGEST', MASTER_ADMIN_FINGERPRINT.code);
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
      const hasFlag =
        global.localStorage.getItem(KEYS.adminSession) === '1' ||
        global.sessionStorage.getItem('ARAMKY_ADMIN_AUTH_V28_3') === '1';
      if (!hasFlag) return false;
      if (!isMasterAdminAccountActive()) {
        clearAdminSessionFlags();
        return false;
      }
      return true;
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
      if (!clean) return;
      global.localStorage.setItem(KEYS.subscriberSession, clean);
      global.localStorage.setItem(KEYS.activeTenant, clean);
      if (isMasterCode(clean)) {
        global.localStorage.setItem(KEYS.adminSession, '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_AUTH_V28_3', '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_PROOF_V28_4', MASTER_ADMIN_FINGERPRINT.code);
        global.sessionStorage.setItem('ARAMKY_ADMIN_OWNER_DIGEST', MASTER_ADMIN_FINGERPRINT.code);
      } else {
        clearAdminSessionFlags();
      }
    } catch (_) {}
    syncAdminUiVisibility();
  }

  function syncAdminUiVisibility() {
    if (!global.document) return;
    const container = global.document.getElementById('admin-btn-container');
    const btn = global.document.getElementById('header-admin-btn');
    const allowed = isMasterAdminAccountActive();

    if (container) {
      container.classList.toggle('hidden', !allowed);
      container.style.display = allowed ? 'flex' : 'none';
    }
    if (btn) {
      btn.classList.toggle('hidden', !allowed);
      btn.style.display = allowed ? 'inline-flex' : 'none';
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
    const cleanWhatsapp = extractWhatsappNumber(t) || (cleanPhone ? normalizeWhatsappNumber(cleanPhone) : '');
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

    if (isMasterCode(cleanCode)) {
      if (!verifyMasterAdminCredentials(cleanCode, cleanPhone, cleanPass)) {
        return { ok: false, message: 'بيانات الدخول غير صحيحة أو غير مخوّلة' };
      }
      setActiveSubscriberSession(cleanCode);
      setAdminSession(true);
      const existingMaster = getSubscribersMaster().find(t => isMasterCode(t && t.code));
      return {
        ok: true,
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
    if (foundPhone && (!cleanPhone || foundPhone !== cleanPhone)) {
      return { ok: false, message: 'رقم الهاتف لا يطابق الحساب' };
    }
    const savedPass = found.pass || found.password;
    if (savedPass && cleanPass !== String(savedPass).trim()) {
      return { ok: false, message: 'كلمة المرور غير صحيحة' };
    }

    setActiveSubscriberSession(cleanCode);
    setAdminSession(false);

    return {
      ok: true,
      tenant: normalizeSubscriberEntry(Object.assign({}, found, {
        phone: foundPhone || cleanPhone,
        storeName: found.name || found.storeName || found.code,
        status: found.disabled ? 'متوقف' : 'نشط'
      }))
    };
  }

  function isSubscriptionExpired(obj) {
    if (!obj) return false;
    if (obj.disabled || String(obj.status || '').trim() === 'متوقف') return true;
    const expStr = obj.expiresAt || obj.expiryDate || obj.expiry || obj.expires_date;
    if (expStr) {
      const exp = Date.parse(`${String(expStr).slice(0, 10)}T23:59:59`);
      if (!isNaN(exp) && Date.now() > exp) return true;
    }
    return false;
  }

  function getContactInfo() {
    return {
      masterCardNumber: MASTER_CARD_NUMBER,
      supportPhone: SUPPORT_PHONE,
      whatsappUrl: `https://wa.me/${SUPPORT_WHATSAPP}`
    };
  }

  function buildStoreWhatsappUrl(phoneOrObj, itemDetails) {
    const rawWa = typeof phoneOrObj === 'string'
      ? normalizeWhatsappNumber(phoneOrObj)
      : extractWhatsappNumber(phoneOrObj);
    const targetWa = rawWa || SUPPORT_WHATSAPP;
    const d = itemDetails || {};
    const lines = [
      'مرحباً، أرغب بالاستفسار عن القطعة التالية:',
      d.name ? `• الاسم: ${d.name}` : '',
      d.code || d.barcode_id ? `• الكود / الباركود: ${d.code || d.barcode_id}` : '',
      d.karat ? `• العيار: ${d.karat}` : '',
      d.weight !== undefined && d.weight !== '' ? `• الوزن: ${d.weight} غرام` : '',
      d.priceLabel ? `• السعر: ${d.priceLabel}` : '',
      d.url ? `• الرابط: ${d.url}` : ''
    ].filter(Boolean).join('\n');
    return `https://wa.me/${encodeURIComponent(targetWa)}?text=${encodeURIComponent(lines)}`;
  }

  function getTicketSignature(item) {
    if (!item || typeof item !== 'object') return '';
    return `${item.tenant || ''}|${item.time || item.date || ''}|${item.ref || ''}|${item.msg || item.message || ''}`;
  }

  function pushSupportTicketToAdmin(ticket) {
    const currentSup = readSecureStorage(KEYS.supportTickets, 'SUP', []);
    const currentGlobal = readSecureStorage(KEYS.supportTickets, 'GLOBAL_TICKETS', []);
    const mergedMap = new Map();
    [...(Array.isArray(currentSup) ? currentSup : []), ...(Array.isArray(currentGlobal) ? currentGlobal : [])].forEach(item => {
      if (!item) return;
      mergedMap.set(getTicketSignature(item), item);
    });
    const normalizedTicket = Object.assign({
      id: `TKT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      status: 'pending',
      adminReason: ''
    }, ticket || {});
    if (ticket) {
      const sig = getTicketSignature(ticket);
      mergedMap.delete(sig);
    }
    const arr = [normalizedTicket, ...Array.from(mergedMap.values())].filter(Boolean);
    writeSecureStorage(KEYS.supportTickets, arr, 'SUP');
    writeSecureStorage(KEYS.supportTickets, arr, 'GLOBAL_TICKETS');
    return normalizedTicket;
  }

  function getAdminSupportTickets() {
    const a = readSecureStorage(KEYS.supportTickets, 'SUP', []);
    const b = readSecureStorage(KEYS.supportTickets, 'GLOBAL_TICKETS', []);
    const seen = new Set();
    const out = [];
    [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].forEach(item => {
      if (!item) return;
      const sig = getTicketSignature(item);
      if (!seen.has(sig)) {
        seen.add(sig);
        out.push(item);
      }
    });
    return out;
  }

  function saveAdminSupportTickets(list) {
    const clean = Array.isArray(list) ? list : [];
    writeSecureStorage(KEYS.supportTickets, clean, 'SUP');
    writeSecureStorage(KEYS.supportTickets, clean, 'GLOBAL_TICKETS');
    return true;
  }

  function resolveTransferTicketDecision(ticketIndexOrId, decision, reasonText = '') {
    const tickets = getAdminSupportTickets();
    const idx = typeof ticketIndexOrId === 'number'
      ? ticketIndexOrId
      : tickets.findIndex(t => t && (t.id === ticketIndexOrId || getTicketSignature(t) === ticketIndexOrId));
    if (idx < 0 || !tickets[idx]) {
      return { ok: false, message: 'لم يتم العثور على طلب التحويل' };
    }

    const ticket = Object.assign({}, tickets[idx]);
    const cleanDecision = decision === 'approve' ? 'approved' : 'rejected';
    const cleanCode = String(ticket.tenant || ticket.tenantCode || '').trim().toUpperCase();
    const nowIso = new Date().toISOString();
    const nowLocale = new Date().toLocaleString('ar-IQ');
    const cleanReason = String(reasonText || '').trim() || (
      cleanDecision === 'rejected'
        ? 'تم رفض التحويل من قِبل الإدارة؛ يرجى مراجعة بيانات التحويل أو التواصل مع الدعم.'
        : 'تم اعتماد التحويل وتفعيل الاشتراك بنجاح.'
    );

    ticket.status = cleanDecision;
    ticket.adminReason = cleanReason;
    ticket.resolvedAt = nowIso;
    ticket.resolvedAtLabel = nowLocale;
    tickets[idx] = ticket;
    saveAdminSupportTickets(tickets);

    let targetSub = null;
    if (cleanCode) {
      const subs = getSubscribersMaster();
      const subIdx = subs.findIndex(s => String(s.code || '').trim().toUpperCase() === cleanCode);
      const nextExpiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

      if (cleanDecision === 'approve') {
        clearDeletedSubscriberMark(cleanCode);
        if (subIdx >= 0) {
          const curExpMs = subs[subIdx].expiresAt ? Date.parse(`${String(subs[subIdx].expiresAt).slice(0, 10)}T23:59:59`) : 0;
          const baseMs = (!isNaN(curExpMs) && curExpMs > Date.now()) ? curExpMs : Date.now();
          const daysToAdd = subs[subIdx].planType === 'yearly' ? 365 : 30;
          subs[subIdx].disabled = false;
          subs[subIdx].expiresAt = new Date(baseMs + daysToAdd * 86400000).toISOString().slice(0, 10);
          subs[subIdx].updatedAt = nowIso;
          targetSub = subs[subIdx];
        } else {
          targetSub = normalizeSubscriberEntry({
            code: cleanCode,
            name: ticket.storeName || cleanCode,
            phone: extractPhone(ticket),
            whatsapp_number: extractWhatsappNumber(ticket),
            active_plan: 'mark',
            can_switch: false,
            pass: '',
            planType: 'monthly',
            expiresAt: nextExpiry,
            disabled: false,
            updatedAt: nowIso
          });
          subs.unshift(targetSub);
        }
        saveSubscribersMaster(subs);
      }

      const tKey = getTenantDataKey(cleanCode);
      const existingTenant = readSecureStorage(tKey, `TENANT_${cleanCode}`, {});
      const baseTickets = Array.isArray(existingTenant && existingTenant.supportTickets)
        ? existingTenant.supportTickets.slice()
        : [];
      const userNotice = {
        id: ticket.id || `MSG-${Date.now()}`,
        time: nowLocale,
        date: nowLocale,
        method: ticket.method || 'تحويل اشتراك',
        ref: ticket.ref || '',
        status: cleanDecision,
        adminReason: cleanReason,
        msg: cleanDecision === 'approve'
          ? `تمت الموافقة وتفعيل الاشتراك (${cleanReason})`
          : `لم يتم تفعيل الاشتراك: ${cleanReason}`
      };
      baseTickets.unshift(userNotice);

      const updatedTenant = normalizeTenantPayload(Object.assign({}, existingTenant || {}, {
        code: cleanCode,
        status: cleanDecision === 'approve' ? 'نشط' : ((existingTenant && existingTenant.status) || 'متوقف'),
        expiryDate: cleanDecision === 'approve'
          ? ((targetSub && targetSub.expiresAt) || (existingTenant && existingTenant.expiryDate) || nextExpiry)
          : ((existingTenant && existingTenant.expiryDate) || ''),
        lastAdminDecision: {
          status: cleanDecision,
          reason: cleanReason,
          ref: ticket.ref || '',
          at: nowIso,
          atLabel: nowLocale
        },
        supportTickets: baseTickets,
        updatedAt: nowIso
      }), cleanCode);

      writeSecureStorage(tKey, updatedTenant, `TENANT_${cleanCode}`);

      if (typeof isSupabaseReady === 'function' && isSupabaseReady()) {
        if (targetSub && typeof syncSubscriberToSupabase === 'function') {
          syncSubscriberToSupabase(targetSub).catch(() => {});
        }
        if (typeof syncTenantToSupabase === 'function') {
          syncTenantToSupabase(cleanCode, updatedTenant).catch(() => {});
        }
      }
    }

    return {
      ok: true,
      decision: cleanDecision,
      reason: cleanReason,
      tenantCode: cleanCode,
      ticket
    };
  }

  function getCloudConfig() {
    const saved = readSecureStorage(KEYS.cloudConfig, 'CLOUD_CFG', {});
    const envUrl = String(global.ARAMKY_SUPABASE_URL || global.SUPABASE_URL || '').trim();
    const envKey = String(global.ARAMKY_SUPABASE_ANON_KEY || global.SUPABASE_ANON_KEY || '').trim();
    const envTable = String(global.ARAMKY_SUPABASE_TABLE || TABLES.storesData).trim();
    const envRender = String(global.ARAMKY_RENDER_URL || '').trim();
    const envBucket = String(global.ARAMKY_STUDIO_BUCKET || STUDIO_BUCKET).trim();

    return {
      supabaseUrl: String((saved && saved.supabaseUrl) || envUrl || '').trim().replace(/\/+$/, ''),
      supabaseKey: String((saved && saved.supabaseKey) || envKey || '').trim(),
      supabaseTable: String((saved && saved.supabaseTable) || envTable || TABLES.storesData).trim() || TABLES.storesData,
      renderApiBase: String((saved && saved.renderApiBase) || envRender || '').trim().replace(/\/+$/, ''),
      studioBucket: String((saved && saved.studioBucket) || envBucket || STUDIO_BUCKET).trim() || STUDIO_BUCKET
    };
  }

  function saveCloudConfig(cfg) {
    const prev = getCloudConfig();
    const next = {
      supabaseUrl: String((cfg && cfg.supabaseUrl) !== undefined ? cfg.supabaseUrl : prev.supabaseUrl).trim().replace(/\/+$/, ''),
      supabaseKey: String((cfg && cfg.supabaseKey) !== undefined ? cfg.supabaseKey : prev.supabaseKey).trim(),
      supabaseTable: String((cfg && cfg.supabaseTable) || prev.supabaseTable || TABLES.storesData).trim() || TABLES.storesData,
      renderApiBase: String((cfg && cfg.renderApiBase) !== undefined ? cfg.renderApiBase : prev.renderApiBase).trim().replace(/\/+$/, ''),
      studioBucket: String((cfg && cfg.studioBucket) || prev.studioBucket || STUDIO_BUCKET).trim() || STUDIO_BUCKET
    };
    return writeSecureStorage(KEYS.cloudConfig, next, 'CLOUD_CFG');
  }

  function isSupabaseReady() {
    const cfg = getCloudConfig();
    return Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  }

  function getSupabaseHeaders(cfg, extra) {
    return Object.assign({
      'Content-Type': 'application/json',
      'apikey': cfg.supabaseKey,
      'Authorization': `Bearer ${cfg.supabaseKey}`
    }, extra || {});
  }

  async function hydrateCloudConfigFromServer() {
    const cfg = getCloudConfig();
    const base = cfg.renderApiBase || (global.location && global.location.origin ? global.location.origin : '');

    const fromWindow = {
      supabaseUrl: String(
        global.ARAMKY_SUPABASE_URL || global.SUPABASE_URL || global.NEXT_PUBLIC_SUPABASE_URL || ''
      ).trim(),
      supabaseKey: String(
        global.ARAMKY_SUPABASE_ANON_KEY || global.SUPABASE_ANON_KEY || global.SUPABASE_KEY || global.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
      ).trim(),
      supabaseTable: String(
        global.ARAMKY_SUPABASE_TABLE || global.SUPABASE_TABLE || ''
      ).trim()
    };

    const endpoints = ['/api/cloud-config', '/api/config', '/api/supabase-config', '/config', '/env.json'];
    let remote = {};

    for (const ep of endpoints) {
      if (!base) break;
      try {
        const res = await fetch(`${base}${ep}`, { method: 'GET', headers: { 'Accept': 'application/json' } });
        if (res && res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object') {
            remote = Object.assign({}, remote, data);
            if (remote.supabaseUrl || remote.supabase_url || remote.url) break;
          }
        }
      } catch (_) {}
    }

    const resolvedUrl = String(
      cfg.supabaseUrl ||
      fromWindow.supabaseUrl ||
      remote.supabaseUrl ||
      remote.supabase_url ||
      remote.SUPABASE_URL ||
      remote.url ||
      ''
    ).trim().replace(/\/+$/, '');

    const resolvedKey = String(
      cfg.supabaseKey ||
      fromWindow.supabaseKey ||
      remote.supabaseKey ||
      remote.supabase_key ||
      remote.supabaseAnonKey ||
      remote.supabase_anon_key ||
      remote.SUPABASE_ANON_KEY ||
      remote.anonKey ||
      remote.key ||
      ''
    ).trim();

    const resolvedTable = String(
      cfg.supabaseTable ||
      fromWindow.supabaseTable ||
      remote.supabaseTable ||
      remote.supabase_table ||
      remote.table ||
      TABLES.storesData
    ).trim() || TABLES.storesData;

    const merged = {
      supabaseUrl: resolvedUrl,
      supabaseKey: resolvedKey,
      supabaseTable: resolvedTable,
      renderApiBase: cfg.renderApiBase || base,
      studioBucket: cfg.studioBucket || STUDIO_BUCKET
    };

    if (merged.supabaseUrl || merged.supabaseKey) {
      saveCloudConfig(merged);
    }
    return merged;
  }

  function buildStoresDataRow(cleanCode, normalizedObj, stamp, explicitColumns = {}) {
    const resolvedPlan = normalizePlanType(
      explicitColumns.active_plan !== undefined
        ? explicitColumns.active_plan
        : (normalizedObj.active_plan || 'mark')
    );
    const resolvedCanSwitch = Boolean(
      explicitColumns.can_switch !== undefined
        ? explicitColumns.can_switch
        : normalizedObj.can_switch
    );
    const resolvedWhatsapp = extractWhatsappNumber(
      Object.assign({}, normalizedObj, { whatsapp_number: explicitColumns.whatsapp_number || normalizedObj.whatsapp_number })
    ) || '';

    const cleanPayload = Object.assign({}, normalizedObj, {
      active_plan: resolvedPlan,
      can_switch: resolvedCanSwitch,
      whatsapp_number: resolvedWhatsapp
    });

    return {
      tenant_code: cleanCode,
      payload: cleanPayload,
      active_plan: resolvedPlan,
      can_switch: resolvedCanSwitch,
      whatsapp_number: resolvedWhatsapp,
      updated_at: stamp
    };
  }

  async function postStoresDataRowWithColumnFallback(cfg, tableName, rowObj) {
    const encodedTable = encodeURIComponent(tableName);
    const headers = getSupabaseHeaders(cfg, { 'Prefer': 'resolution=merge-duplicates,return=representation' });

    let res = await fetch(`${cfg.supabaseUrl}/rest/v1/${encodedTable}?on_conflict=tenant_code`, {
      method: 'POST',
      headers,
      body: JSON.stringify(rowObj)
    });

    if (!res.ok && res.status >= 400 && res.status < 500) {
      const errText = await res.text().catch(() => '');
      if (/column|active_plan|can_switch|whatsapp_number|schema cache/i.test(errText)) {
        const legacyRow = {
          tenant_code: rowObj.tenant_code,
          payload: rowObj.payload,
          updated_at: rowObj.updated_at
        };
        res = await fetch(`${cfg.supabaseUrl}/rest/v1/${encodedTable}?on_conflict=tenant_code`, {
          method: 'POST',
          headers,
          body: JSON.stringify(legacyRow)
        });
      }
    }
    return res;
  }

  async function uploadAssetToStudioBucket(fileOrDataUrl, tenantCode, kind = 'doc') {
    const cleanCode = String(tenantCode || getActiveSubscriberSession() || 'TENANT').trim().toUpperCase();
    const cfg = getCloudConfig();
    const bucket = cfg.studioBucket || STUDIO_BUCKET;

    let blob = null;
    let ext = kind === 'glb' ? 'glb' : 'jpg';
    let contentType = kind === 'glb' ? 'model/gltf-binary' : 'image/jpeg';

    if (typeof File !== 'undefined' && fileOrDataUrl instanceof File) {
      blob = fileOrDataUrl;
      const parts = String(fileOrDataUrl.name || '').split('.');
      if (parts.length > 1) ext = parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') || ext;
      contentType = fileOrDataUrl.type || contentType;
    } else if (typeof Blob !== 'undefined' && fileOrDataUrl instanceof Blob) {
      blob = fileOrDataUrl;
      contentType = fileOrDataUrl.type || contentType;
    } else if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:')) {
      const match = fileOrDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        contentType = match[1] || contentType;
        if (contentType.includes('png')) ext = 'png';
        else if (contentType.includes('webp')) ext = 'webp';
        else if (contentType.includes('gltf') || contentType.includes('glb')) ext = 'glb';
        const byteChars = atob(match[2]);
        const byteNums = new Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) byteNums[i] = byteChars.charCodeAt(i);
        blob = new Uint8Array(byteNums);
      }
    }

    if (!blob) {
      return { ok: false, url: typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '', reason: 'invalid_asset' };
    }

    const filePath = `${cleanCode}/${kind}_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}.${ext}`;

    if (isSupabaseReady()) {
      try {
        const uploadRes = await fetch(
          `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(filePath)}`,
          {
            method: 'POST',
            headers: {
              'apikey': cfg.supabaseKey,
              'Authorization': `Bearer ${cfg.supabaseKey}`,
              'Content-Type': contentType,
              'x-upsert': 'true'
            },
            body: blob
          }
        );
        if (uploadRes.ok) {
          const publicUrl = `${cfg.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${filePath}`;
          return { ok: true, url: publicUrl, path: filePath, bucket, cloud: true };
        }
      } catch (_) {}
    }

    if (typeof fileOrDataUrl === 'string') {
      return { ok: true, url: fileOrDataUrl, path: filePath, bucket, cloud: false };
    }

    return new Promise(resolve => {
      try {
        const reader = new FileReader();
        reader.onload = () => resolve({ ok: true, url: String(reader.result || ''), path: filePath, bucket, cloud: false });
        reader.onerror = () => resolve({ ok: false, url: '', reason: 'read_error' });
        reader.readAsDataURL(blob instanceof Blob ? blob : new Blob([blob], { type: contentType }));
      } catch (_) {
        resolve({ ok: false, url: '', reason: 'fallback_error' });
      }
    });
  }

  async function syncSubscriberToSupabase(subscriber) {
    if (!subscriber || !subscriber.code) return false;
    const cleanCode = String(subscriber.code).trim().toUpperCase();
    const stamp = subscriber.updatedAt || new Date().toISOString();
    clearDeletedSubscriberMark(cleanCode);

    const isActive = !subscriber.disabled && !isSubscriptionExpired(subscriber);
    const localKey = getTenantDataKey(cleanCode);
    const existingTenant = readSecureStorage(localKey, `TENANT_${cleanCode}`, {});
    const subPhone = extractPhone(subscriber) || extractPhone(existingTenant) || '';
    const subWhatsapp = extractWhatsappNumber(subscriber) || extractWhatsappNumber(existingTenant) || (subPhone ? normalizeWhatsappNumber(subPhone) : '');
    const activePlan = normalizePlanType(
      subscriber.active_plan || subscriber.activePlan || (existingTenant && existingTenant.active_plan) || 'mark'
    );
    const canSwitch = Boolean(
      subscriber.can_switch !== undefined
        ? subscriber.can_switch
        : (subscriber.canSwitch !== undefined ? subscriber.canSwitch : (existingTenant && existingTenant.can_switch))
    );

    const normalized = normalizeTenantPayload(Object.assign({}, existingTenant || {}, {
      code: cleanCode,
      phone: subPhone,
      whatsapp_number: subWhatsapp,
      active_plan: activePlan,
      can_switch: canSwitch,
      status: isActive ? 'نشط' : 'متوقف',
      planType: subscriber.planType || 'monthly',
      expiryDate: subscriber.expiresAt || subscriber.expiryDate || (existingTenant && existingTenant.expiryDate) || '',
      store: Object.assign({}, (existingTenant && existingTenant.store) || {}, {
        name: subscriber.name || (existingTenant && existingTenant.store && existingTenant.store.name) || cleanCode,
        phone: subPhone,
        whatsapp_number: subWhatsapp
      }),
      updatedAt: stamp
    }), cleanCode);

    writeSecureStorage(localKey, normalized, `TENANT_${cleanCode}`);

    if (!isSupabaseReady()) return false;
    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;

    try {
      const rowObj = buildStoresDataRow(cleanCode, normalized, stamp, {
        active_plan: activePlan,
        can_switch: canSwitch,
        whatsapp_number: subWhatsapp
      });
      const res = await postStoresDataRowWithColumnFallback(cfg, tableName, rowObj);
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function deleteSubscriberFromSupabase(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return false;
    const nowIso = new Date().toISOString();
    markSubscriberDeleted(cleanCode, nowIso);

    const remaining = getSubscribersMaster().filter(s => String(s.code || '').trim().toUpperCase() !== cleanCode);
    saveSubscribersMaster(remaining);

    if (!isSupabaseReady()) return true;
    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const col = tableName === TABLES.storesData ? 'tenant_code' : (tableName === TABLES.ledger ? 'store_code' : 'code');
    try {
      const res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?${col}=eq.${encodeURIComponent(cleanCode)}`,
        {
          method: 'DELETE',
          headers: getSupabaseHeaders(cfg, { 'Prefer': 'return=minimal' })
        }
      );
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function pullSubscribersFromSupabase() {
    const localList = getSubscribersMaster();
    if (!isSupabaseReady()) return localList;
    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const byCode = new Map();

    localList.forEach(item => {
      if (item && item.code) {
        const cleanCode = String(item.code).trim().toUpperCase();
        if (!isSubscriberDeleted(cleanCode, item.updatedAt)) {
          byCode.set(cleanCode, normalizeSubscriberEntry(Object.assign({}, item, { code: cleanCode })));
        }
      }
    });

    try {
      let rows = null;
      let res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?select=tenant_code,payload,active_plan,can_switch,whatsapp_number,updated_at&order=updated_at.desc`,
        { method: 'GET', headers: getSupabaseHeaders(cfg) }
      );
      if (!res.ok) {
        res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?select=tenant_code,payload,updated_at&order=updated_at.desc`,
          { method: 'GET', headers: getSupabaseHeaders(cfg) }
        );
      }
      if (!res.ok) return Array.from(byCode.values());
      rows = await res.json();
      if (!Array.isArray(rows)) return Array.from(byCode.values());

      rows.forEach(r => {
        const code = String((r && r.tenant_code) || '').trim().toUpperCase();
        if (!code) return;
        const p = (r && r.payload && typeof r.payload === 'object') ? r.payload : {};
        const remoteStamp = r.updated_at || p.updatedAt || '';
        if (isSubscriberDeleted(code, remoteStamp)) return;

        const prev = byCode.get(code) || {};
        const expStr = p.expiryDate || p.expiresAt || prev.expiresAt || '';
        const isDisabled = String(p.status || '').trim() === 'متوقف' || Boolean(prev.disabled);
        const cloudPhone = extractPhone(p);
        const resolvedPhone = cloudPhone || extractPhone(prev) || '';
        const resolvedWhatsapp = extractWhatsappNumber(r) || extractWhatsappNumber(p) || extractWhatsappNumber(prev) || (resolvedPhone ? normalizeWhatsappNumber(resolvedPhone) : '');
        const resolvedPlan = normalizePlanType(
          (r && r.active_plan) || p.active_plan || p.activePlan || prev.active_plan || 'mark'
        );
        const resolvedCanSwitch = Boolean(
          (r && r.can_switch !== undefined)
            ? r.can_switch
            : (p.can_switch !== undefined ? p.can_switch : (p.canSwitch !== undefined ? p.canSwitch : prev.can_switch))
        );
        const stableStamp = remoteStamp || prev.updatedAt || new Date().toISOString();

        byCode.set(code, normalizeSubscriberEntry(Object.assign({}, prev, {
          code,
          name: (p.store && p.store.name) || p.name || prev.name || code,
          phone: resolvedPhone,
          whatsapp_number: resolvedWhatsapp,
          active_plan: resolvedPlan,
          can_switch: resolvedCanSwitch,
          pass: p.pass || p.password || prev.pass || '',
          planType: p.planType || prev.planType || 'monthly',
          expiresAt: expStr ? String(expStr).slice(0, 10) : '',
          disabled: isDisabled,
          created_at: prev.created_at || stableStamp,
          updatedAt: stableStamp
        })));

        const localKey = getTenantDataKey(code);
        const existingTenant = readSecureStorage(localKey, `TENANT_${code}`, null);
        if (!existingTenant || (Date.parse(remoteStamp || 0) || 0) >= (Date.parse((existingTenant && existingTenant.updatedAt) || 0) || 0)) {
          const cleanPayload = normalizeTenantPayload(Object.assign({}, existingTenant || {}, p, {
            phone: resolvedPhone,
            whatsapp_number: resolvedWhatsapp,
            active_plan: resolvedPlan,
            can_switch: resolvedCanSwitch,
            updatedAt: (existingTenant && existingTenant.updatedAt) || stableStamp,
            store: Object.assign({}, (existingTenant && existingTenant.store) || {}, (p && p.store) || {}, {
              phone: resolvedPhone,
              whatsapp_number: resolvedWhatsapp
            })
          }), code);
          writeSecureStorage(localKey, cleanPayload, `TENANT_${code}`);
        }
      });

      const merged = Array.from(byCode.values());
      saveSubscribersMaster(merged);
      syncAdminUiVisibility();
      return merged;
    } catch (_) {
      return Array.from(byCode.values());
    }
  }

  async function syncLedgerEntryToSupabase(storeCode, entry) {
    if (!isSupabaseReady() || !entry) return false;
    const cfg = getCloudConfig();
    const cleanStore = String(storeCode || '').trim().toUpperCase();
    if (!cleanStore) return false;
    const body = {
      store_code: cleanStore,
      customer_name: String(entry.customer || entry.customer_name || '').trim() || 'زبون',
      customer_phone: normalizePhoneNumber(entry.phone || entry.customer_phone || ''),
      tx_type: String(entry.type || entry.tx_type || 'حركة').trim(),
      tx_details: String(entry.notes || entry.tx_details || entry.details || '').trim(),
      total_amount: Number(entry.amount !== undefined ? entry.amount : (entry.total_amount || 0)) || 0,
      created_at: entry.isoDate || new Date().toISOString()
    };
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${TABLES.ledger}`, {
        method: 'POST',
        headers: getSupabaseHeaders(cfg, { 'Prefer': 'return=representation' }),
        body: JSON.stringify(body)
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function pullCustomerLedgerFromSupabase(storeCode) {
    if (!isSupabaseReady()) return [];
    const cfg = getCloudConfig();
    const cleanCode = String(storeCode || '').trim().toUpperCase();
    if (!cleanCode) return [];
    const cleanStore = encodeURIComponent(cleanCode);
    try {
      const res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/${TABLES.ledger}?store_code=eq.${cleanStore}&select=id,store_code,customer_name,customer_phone,tx_type,tx_details,total_amount,created_at&order=created_at.desc`,
        { method: 'GET', headers: getSupabaseHeaders(cfg) }
      );
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch (_) {
      return [];
    }
  }

  async function pullTenantFromSupabase(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return normalizeTenantPayload({}, '');
    const localKey = getTenantDataKey(cleanCode);
    const localPayload = readSecureStorage(localKey, `TENANT_${cleanCode}`, null);
    if (!isSupabaseReady()) {
      return normalizeTenantPayload(localPayload, cleanCode);
    }

    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const encodedTable = encodeURIComponent(tableName);

    try {
      let cloudPayload = null;
      let cloudUpdatedAt = '';
      let cloudRowMeta = null;

      if (tableName === TABLES.storesData) {
        let res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/${encodedTable}?tenant_code=eq.${encodeURIComponent(cleanCode)}&select=tenant_code,payload,active_plan,can_switch,whatsapp_number,updated_at&limit=1`,
          { method: 'GET', headers: getSupabaseHeaders(cfg) }
        );
        if (!res.ok) {
          res = await fetch(
            `${cfg.supabaseUrl}/rest/v1/${encodedTable}?tenant_code=eq.${encodeURIComponent(cleanCode)}&select=tenant_code,payload,updated_at&limit=1`,
            { method: 'GET', headers: getSupabaseHeaders(cfg) }
          );
        }
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows[0]) {
            cloudRowMeta = rows[0];
            cloudPayload = rows[0].payload && typeof rows[0].payload === 'object' ? rows[0].payload : {};
            cloudUpdatedAt = rows[0].updated_at || '';
          }
        }
      } else if (tableName === TABLES.subscribers) {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/${encodedTable}?code=eq.${encodeURIComponent(cleanCode)}&select=code,name,phone,expires_date,active,created_at&limit=1`,
          { method: 'GET', headers: getSupabaseHeaders(cfg) }
        );
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows[0]) {
            const subRow = rows[0];
            const rowPhone = extractPhone(subRow) || extractPhone(localPayload) || '';
            cloudPayload = Object.assign({}, localPayload || {}, {
              code: cleanCode,
              phone: rowPhone,
              status: subRow.active === false ? 'متوقف' : 'نشط',
              expiryDate: subRow.expires_date ? String(subRow.expires_date).slice(0, 10) : ((localPayload && localPayload.expiryDate) || ''),
              store: Object.assign({}, (localPayload && localPayload.store) || {}, {
                name: subRow.name || (localPayload && localPayload.store && localPayload.store.name) || cleanCode,
                phone: rowPhone
              })
            });
          }
        }
      } else if (tableName === TABLES.ledger) {
        const ledgerRows = await pullCustomerLedgerFromSupabase(cleanCode);
        if (ledgerRows.length) {
          cloudPayload = Object.assign({}, localPayload || {}, {
            code: cleanCode,
            debts: ledgerRows.map(r => ({
              id: r.id,
              customer: r.customer_name || 'زبون',
              phone: r.customer_phone || '',
              type: r.tx_type || 'يطلبهم أموال زيادة (+)',
              amount: Number(r.total_amount || 0),
              notes: r.tx_details || '',
              date: r.created_at ? new Date(r.created_at).toLocaleString('ar-IQ') : new Date().toLocaleString('ar-IQ')
            }))
          });
        }
      }

      if (cloudPayload) {
        const localTime = Date.parse((localPayload && localPayload.updatedAt) || 0) || 0;
        const cloudTime = Date.parse(cloudUpdatedAt || (cloudPayload && cloudPayload.updatedAt) || 0) || 0;
        const baseObj = cloudTime >= localTime
          ? Object.assign({}, localPayload || {}, cloudPayload)
          : Object.assign({}, cloudPayload, localPayload || {});

        if (cloudTime >= localTime && Array.isArray(cloudPayload.inventory) && cloudPayload.inventory.length) {
          baseObj.inventory = cloudPayload.inventory;
        }
        if (cloudTime >= localTime && Array.isArray(cloudPayload.debts) && cloudPayload.debts.length) {
          baseObj.debts = cloudPayload.debts;
        }
        if (cloudTime >= localTime && Array.isArray(cloudPayload.logs) && cloudPayload.logs.length) {
          baseObj.logs = cloudPayload.logs;
        }

        const subMatch = getSubscribersMaster().find(s => String(s.code || '').trim().toUpperCase() === cleanCode);
        const bestPhone = extractPhone(cloudPayload) || (subMatch && extractPhone(subMatch)) || extractPhone(localPayload) || '';
        const bestWhatsapp = extractWhatsappNumber(cloudRowMeta) || extractWhatsappNumber(cloudPayload) || (subMatch && extractWhatsappNumber(subMatch)) || extractWhatsappNumber(localPayload) || (bestPhone ? normalizeWhatsappNumber(bestPhone) : '');
        const bestPlan = normalizePlanType(
          (cloudRowMeta && cloudRowMeta.active_plan) || cloudPayload.active_plan || cloudPayload.activePlan || (subMatch && subMatch.active_plan) || (localPayload && localPayload.active_plan) || 'mark'
        );
        const bestCanSwitch = Boolean(
          (cloudRowMeta && cloudRowMeta.can_switch !== undefined)
            ? cloudRowMeta.can_switch
            : (cloudPayload.can_switch !== undefined ? cloudPayload.can_switch : (subMatch && subMatch.can_switch !== undefined ? subMatch.can_switch : (localPayload && localPayload.can_switch)))
        );

        baseObj.phone = bestPhone;
        baseObj.whatsapp_number = bestWhatsapp;
        baseObj.active_plan = bestPlan;
        baseObj.can_switch = bestCanSwitch;
        baseObj.store = Object.assign({}, baseObj.store || {}, {
          phone: bestPhone,
          whatsapp_number: bestWhatsapp
        });
        baseObj.updatedAt = (localPayload && localPayload.updatedAt && localTime > cloudTime)
          ? localPayload.updatedAt
          : (cloudUpdatedAt || (cloudPayload && cloudPayload.updatedAt) || (localPayload && localPayload.updatedAt) || new Date().toISOString());

        const normalized = normalizeTenantPayload(baseObj, cleanCode);
        writeSecureStorage(localKey, normalized, `TENANT_${cleanCode}`);
        syncAdminUiVisibility();
        return normalized;
      }

      return normalizeTenantPayload(localPayload, cleanCode);
    } catch (_) {
      return normalizeTenantPayload(localPayload, cleanCode);
    }
  }

  async function syncTenantToSupabase(code, payload) {
    if (!isSupabaseReady()) return { ok: false, reason: 'cloud_not_configured' };
    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { ok: false, reason: 'missing_code' };
    const normalized = normalizeTenantPayload(payload, cleanCode);
    const stamp = normalized.updatedAt || new Date().toISOString();
    const isStoresDataTable = tableName === TABLES.storesData;
    const isSubscribersTable = tableName === TABLES.subscribers;
    const isLedgerTable = tableName === TABLES.ledger;

    let bodyPayload = {
      code: cleanCode,
      data: normalized,
      updated_at: stamp
    };

    if (isStoresDataTable) {
      bodyPayload = buildStoresDataRow(cleanCode, normalized, stamp, {
        active_plan: normalized.active_plan,
        can_switch: normalized.can_switch,
        whatsapp_number: normalized.whatsapp_number
      });
      try {
        const res = await postStoresDataRowWithColumnFallback(cfg, tableName, bodyPayload);
        if (!res.ok) {
          return { ok: false, status: res.status, reason: 'http_error' };
        }
        const verifiedAt = new Date().toISOString();
        return { ok: true, verifiedAt, updatedAt: stamp };
      } catch (err) {
        return { ok: false, reason: (err && err.message) || 'network_error' };
      }
    }

    let conflictCol = 'code';
    if (isSubscribersTable) {
      conflictCol = 'code';
      bodyPayload = {
        code: cleanCode,
        name: normalized.store && normalized.store.name ? normalized.store.name : cleanCode,
        phone: extractPhone(normalized),
        expires_date: normalized.expiryDate || null,
        active: String(normalized.status || 'نشط') !== 'متوقف',
        created_at: stamp
      };
    } else if (isLedgerTable) {
      const latest = normalized.debts && normalized.debts[0];
      if (!latest) return { ok: true, verifiedAt: stamp };
      const synced = await syncLedgerEntryToSupabase(cleanCode, latest);
      return { ok: synced, verifiedAt: synced ? stamp : '' };
    }

    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?on_conflict=${conflictCol}`, {
        method: 'POST',
        headers: getSupabaseHeaders(cfg, { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
        body: JSON.stringify(bodyPayload)
      });
      if (!res.ok) {
        return { ok: false, status: res.status, reason: 'http_error' };
      }
      const verifiedAt = new Date().toISOString();
      return { ok: true, verifiedAt, updatedAt: stamp };
    } catch (err) {
      return { ok: false, reason: (err && err.message) || 'network_error' };
    }
  }

  async function verifyCustomerRecordOnServer(code, customerName, customerPhone) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(customerName || '').trim();
    const cleanPhone = normalizePhoneNumber(customerPhone || '');
    const localKey = getTenantDataKey(cleanCode);
    const localData = normalizeTenantPayload(readSecureStorage(localKey, `TENANT_${cleanCode}`, {}), cleanCode);

    let remoteVerified = false;
    let pulledData = localData;
    if (isSupabaseReady() && cleanCode) {
      pulledData = await pullTenantFromSupabase(cleanCode);
      remoteVerified = Boolean(pulledData);
    }

    const matchEntry = (pulledData.debts || []).find(d =>
      String(d.customer || '').trim().toLowerCase() === cleanName.toLowerCase() &&
      (!cleanPhone || normalizePhoneNumber(d.phone || '') === cleanPhone)
    );
    const dirEntry = (pulledData.customersDirectory || []).find(c =>
      String(c.customer || '').trim().toLowerCase() === cleanName.toLowerCase() &&
      (!cleanPhone || normalizePhoneNumber(c.phone || '') === cleanPhone)
    );

    const lastNote = (matchEntry && matchEntry.notes) || (dirEntry && dirEntry.lastNote) || '';
    const lastSavedAt = (matchEntry && (matchEntry.updatedAt || matchEntry.date)) || (dirEntry && dirEntry.lastUpdatedAt) || pulledData.updatedAt || '';

    return {
      ok: true,
      remoteVerified,
      customer: cleanName,
      phone: cleanPhone,
      lastNote,
      lastSavedAt,
      verifiedAt: new Date().toISOString(),
      payload: pulledData
    };
  }

  async function testSupabaseConnection() {
    const cfg = getCloudConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseKey) {
      return { ok: false, message: 'يرجى إدخال Supabase URL و Anon Key أولاً' };
    }
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const table = encodeURIComponent(tableName);
    let selectCol = 'code';
    if (tableName === TABLES.storesData) selectCol = 'tenant_code';
    else if (tableName === TABLES.ledger) selectCol = 'store_code';

    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}?select=${selectCol}&limit=1`, {
        method: 'GET',
        headers: getSupabaseHeaders(cfg)
      });
      if (res.ok) {
        return { ok: true, message: `الاتصال بجدول ${tableName} ناجح` };
      }
      const errText = await res.text().catch(() => '');
      return { ok: false, message: `فشل الاتصال (${res.status}): ${errText.slice(0, 140) || 'تحقق من اسم الجدول والصلاحيات'}` };
    } catch (err) {
      return { ok: false, message: `تعذر الوصول إلى Supabase: ${err && err.message ? err.message : 'خطأ شبكة'}` };
    }
  }

  function applyImageFallback(img, _variant) {
    if (!img) return;
    if (img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    img.src = 'icon.png';
  }

  function filesToDataUrls(fileList, options) {
    const opts = Object.assign({ maxWidth: 1024, maxHeight: 1024, quality: 0.78 }, options || {});
    const files = Array.from(fileList || []);
    return Promise.all(files.map(file => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (!rawUrl.startsWith('data:image/')) {
          resolve(rawUrl || null);
          return;
        }
        const img = new Image();
        img.onload = () => {
          let w = img.width || opts.maxWidth;
          let h = img.height || opts.maxHeight;
          const ratio = Math.min(opts.maxWidth / w, opts.maxHeight / h, 1);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
          try {
            const canvas = global.document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', opts.quality));
          } catch (_) {
            resolve(rawUrl);
          }
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    }))).then(list => list.filter(Boolean));
  }

  function renderGalleryThumbnails(container, images, config) {
    if (!container) return;
    const cfg = Object.assign({ onRemoveFn: null }, config || {});
    const arr = Array.isArray(images) ? images : [];
    if (!arr.length) {
      container.innerHTML = '<span class="text-slate-500 text-[11px]">لا توجد صور مرفقة حالياً.</span>';
      return;
    }
    container.innerHTML = arr.map((src, idx) => `
      <div class="relative w-16 h-16 rounded-xl overflow-hidden border border-gold/40 bg-darkbg">
        <img src="${src}" class="w-full h-full object-contain">
        ${cfg.onRemoveFn
          ? `<button type="button" onclick="${cfg.onRemoveFn}(${idx})" class="absolute top-0.5 left-0.5 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center">✕</button>`
          : ''}
      </div>
    `).join('');
  }

  function openLightbox(src, title, opts) {
    const modal = global.document.getElementById('image-lightbox-modal');
    const img = global.document.getElementById('lightbox-img');
    const lbl = global.document.getElementById('lightbox-title');
    if (!modal || !img) return;
    delete img.dataset.fallbackApplied;
    img.onerror = () => applyImageFallback(img, (opts && opts.fallbackVariant) || 'logo');
    img.style.objectFit = 'contain';
    img.src = src || 'icon.png';
    if (lbl) lbl.textContent = title || 'معاينة الصورة';
    modal.classList.remove('hidden');
  }

  function closeLightbox(modalId) {
    const el = global.document.getElementById(modalId || 'image-lightbox-modal');
    if (el) el.classList.add('hidden');
  }

  function printReceiptOnly(widthMm) {
    const modalBox = global.document.querySelector('#invoice-modal > div');
    if (modalBox) {
      modalBox.style.maxWidth = Number(widthMm) === 58 ? '22rem' : '32rem';
    }
    global.print();
  }

  function ensureAdminModalDom() {
    if (!global.document || global.document.getElementById('aramky-admin-dashboard-modal')) return;
    const modal = global.document.createElement('div');
    modal.id = 'aramky-admin-dashboard-modal';
    modal.className = 'fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[330] flex items-stretch justify-center hidden p-0 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border-0 sm:border border-amber-400/50 rounded-none sm:rounded-3xl w-full h-full sm:h-auto max-w-6xl p-4 sm:p-6 space-y-5 text-right shadow-2xl overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-lg font-black text-amber-300"><i class="fa-solid fa-crown"></i> لوحة إدارة الأدمن — ARAMKY Gold OS</h3>
            <p class="text-[11px] text-slate-400">إدارة الحسابات، الباقة، التبديل، واتساب، وحالة الاشتراك</p>
          </div>
          <button type="button" onclick="closeAdminDashboard()" class="bg-slate-800 text-slate-300 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer">إغلاق ✕</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
          <input type="text" id="adm-new-code" placeholder="كود المعرض" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-amber-300 font-mono uppercase outline-none">
          <input type="text" id="adm-new-name" placeholder="اسم المعرض" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 outline-none">
          <input type="tel" id="adm-new-whatsapp" placeholder="واتساب (9647...)" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-mono outline-none">
          <select id="adm-new-plan" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-gold font-bold outline-none">
            <option value="mark">Mark</option>
            <option value="studio">Studio</option>
          </select>
          <button type="button" onclick="aramkyAdminCreateSubscriber()" class="bg-amber-400 text-slate-950 font-black rounded-xl p-2.5 cursor-pointer">إضافة / تحديث</button>
        </div>

        <div class="space-y-2">
          <h4 class="text-xs font-bold text-amber-300">قائمة المشتركين والحسابات:</h4>
          <div id="adm-subscribers-list" class="space-y-2 text-xs"></div>
        </div>

        <div class="space-y-2">
          <h4 class="text-xs font-bold text-sky-300">رسائل وطلبات الدعم الفني الواردة:</h4>
          <div id="adm-tickets-list" class="space-y-2 text-xs"></div>
        </div>
      </div>
    `;
    global.document.body.appendChild(modal);
  }

  function renderAdminDashboardContent() {
    if (!global.document || !isMasterAdminAccountActive()) return;
    const subsEl = global.document.getElementById('adm-subscribers-list');
    const tixEl = global.document.getElementById('adm-tickets-list');
    const reg = getSubscribersMaster();

    if (subsEl) {
      if (!reg.length) {
        subsEl.innerHTML = '<div class="bg-slate-950/60 border border-slate-800 p-3 rounded-xl text-slate-400">لا توجد حسابات مشتركين مسجلة حالياً.</div>';
      } else {
        subsEl.innerHTML = reg.map((t, idx) => {
          const isLocked = Boolean(t.disabled);
          const plan = normalizePlanType(t.active_plan);
          const canSwitch = Boolean(t.can_switch);
          return `
            <div class="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong class="text-amber-300 font-mono">${t.code}</strong>
                <span class="text-slate-200 mr-2">${t.name || t.storeName || '--'}</span>
                <span class="text-[11px] text-emerald-400 font-mono mr-2">${t.whatsapp_number || t.phone || ''}</span>
                <span class="text-[10px] px-2 py-0.5 rounded bg-gold/15 text-gold font-bold">${plan.toUpperCase()}</span>
                <span class="text-[10px] px-2 py-0.5 rounded ${canSwitch ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}">${canSwitch ? 'تبديل مفعل' : 'تبديل مغلق'}</span>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isLocked ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}">${isLocked ? 'متوقف' : 'نشط'}</span>
                <button type="button" onclick="aramkyAdminToggleTenantStatus(${idx})" class="bg-slate-800 text-amber-300 px-2.5 py-1 rounded-lg font-bold cursor-pointer">${isLocked ? 'تفعيل' : 'إيقاف'}</button>
                <button type="button" onclick="aramkyAdminLoadTenant('${String(t.code || '').replace(/'/g, "\\'")}')" class="bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-lg font-bold cursor-pointer">فتح الحساب</button>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    if (tixEl) {
      const tickets = getAdminSupportTickets();
      if (!tickets.length) {
        tixEl.innerHTML = '<div class="bg-slate-950/60 border border-slate-800 p-3 rounded-xl text-slate-500">لا توجد رسائل دعم واردة حالياً.</div>';
      } else {
        tixEl.innerHTML = tickets.slice(0, 20).map((tk, tIdx) => {
          const st = tk.status || 'pending';
          return `
            <div class="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl space-y-2">
              <div class="flex justify-between items-center gap-2">
                <strong class="text-sky-300">${tk.method || 'رسالة'} — <span class="font-mono text-amber-300">${tk.tenant || ''}</span></strong>
                <span class="text-[10px] text-slate-400 font-mono">${tk.time || ''}</span>
              </div>
              ${tk.msg ? `<p class="text-slate-200">${tk.msg}</p>` : ''}
              ${st === 'pending' ? `
                <div class="flex items-center gap-2 pt-1">
                  <button type="button" onclick="aramkyAdminQuickDecision(${tIdx}, 'approve')" class="bg-emerald-600 text-white px-3 py-1 rounded-lg font-bold cursor-pointer">✓ صح (تفعيل)</button>
                  <button type="button" onclick="aramkyAdminQuickDecision(${tIdx}, 'reject')" class="bg-rose-600 text-white px-3 py-1 rounded-lg font-bold cursor-pointer">✕ خطأ (رفض بسبب)</button>
                </div>
              ` : `<div class="text-[11px] font-bold ${st === 'approved' ? 'text-emerald-400' : 'text-rose-400'}">${st === 'approved' ? '✓ مفعّل' : '✕ مرفوض'}${tk.adminReason ? ` — ${tk.adminReason}` : ''}</div>`}
            </div>
          `;
        }).join('');
      }
    }
  }

  global.aramkyAdminQuickDecision = function (idx, action) {
    if (!isMasterAdminAccountActive()) return;
    let reason = '';
    if (action === 'reject') {
      reason = (global.prompt ? global.prompt('اكتب سبب عدم التفعيل / رفض التحويل ليصل للمستخدم:', 'البيانات أو رقم المرجع غير مطابق') : '') || '';
      if (reason === null) return;
    }
    const res = resolveTransferTicketDecision(idx, action, reason);
    if (res && res.ok) {
      renderAdminDashboardContent();
      if (typeof global.showToast === 'function') {
        global.showToast(action === 'approve' ? 'تم تفعيل الاشتراك' : 'تم رفض التحويل وإرسال السبب للمستخدم', action === 'approve' ? 'success' : 'warning');
      }
    }
  };

  global.aramkyAdminCreateSubscriber = function () {
    if (!global.document || !isMasterAdminAccountActive()) return;
    const codeInp = global.document.getElementById('adm-new-code');
    const nameInp = global.document.getElementById('adm-new-name');
    const waInp = global.document.getElementById('adm-new-whatsapp');
    const planSel = global.document.getElementById('adm-new-plan');
    const code = (codeInp && codeInp.value || '').trim().toUpperCase();
    const storeName = (nameInp && nameInp.value || '').trim() || `معرض ${code}`;
    const whatsapp = normalizeWhatsappNumber(waInp && waInp.value || '');
    const phone = normalizePhoneNumber(waInp && waInp.value || '');
    const activePlan = normalizePlanType(planSel && planSel.value || 'mark');
    if (!code) {
      if (typeof global.showToast === 'function') global.showToast('أدخل كود المعرض أولاً', 'warning');
      return;
    }
    const nowIso = new Date().toISOString();
    clearDeletedSubscriberMark(code);
    const list = getSubscribersMaster();
    const idx = list.findIndex(t => String(t.code || '').trim().toUpperCase() === code);
    const record = normalizeSubscriberEntry({
      code,
      name: storeName,
      phone,
      whatsapp_number: whatsapp,
      active_plan: activePlan,
      can_switch: idx !== -1 ? Boolean(list[idx].can_switch) : false,
      pass: '',
      planType: 'monthly',
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      disabled: false,
      updatedAt: nowIso
    });
    if (idx !== -1) list[idx] = Object.assign({}, list[idx], record);
    else list.unshift(record);
    saveSubscribersMaster(list);

    const tKey = getTenantDataKey(code);
    const existingTenant = readSecureStorage(tKey, `TENANT_${code}`, {});
    const updatedTenant = normalizeTenantPayload(Object.assign({}, existingTenant || {}, {
      code,
      phone,
      whatsapp_number: whatsapp,
      active_plan: activePlan,
      can_switch: record.can_switch,
      updatedAt: nowIso,
      store: Object.assign({}, (existingTenant && existingTenant.store) || {}, {
        name: storeName,
        phone,
        whatsapp_number: whatsapp
      })
    }), code);
    writeSecureStorage(tKey, updatedTenant, `TENANT_${code}`);

    syncSubscriberToSupabase(record).catch(() => {});
    if (codeInp) codeInp.value = '';
    if (nameInp) nameInp.value = '';
    if (waInp) waInp.value = '';
    renderAdminDashboardContent();
    if (typeof global.showToast === 'function') global.showToast('تم حفظ بيانات المشترك بنجاح', 'success');
  };

  global.aramkyAdminToggleTenantStatus = function (idx) {
    if (!isMasterAdminAccountActive()) return;
    const list = getSubscribersMaster();
    if (!list[idx]) return;
    const nowIso = new Date().toISOString();
    const nextDisabled = !Boolean(list[idx].disabled);
    const nextStatus = nextDisabled ? 'متوقف' : 'نشط';
    list[idx].disabled = nextDisabled;
    list[idx].updatedAt = nowIso;
    saveSubscribersMaster(list);
    syncSubscriberToSupabase(list[idx]).catch(() => {});
    const tKey = getTenantDataKey(list[idx].code);
    const tData = readSecureStorage(tKey, `TENANT_${list[idx].code}`, null);
    if (tData) {
      tData.status = nextStatus;
      tData.updatedAt = nowIso;
      writeSecureStorage(tKey, tData, `TENANT_${list[idx].code}`);
      syncTenantToSupabase(list[idx].code, tData).catch(() => {});
    }
    renderAdminDashboardContent();
    if (typeof global.loadTenantData === 'function' && typeof global.renderAll === 'function' && global.activeTenantCode) {
      global.loadTenantData(global.activeTenantCode);
      global.renderAll();
    }
  };

  global.aramkyAdminLoadTenant = function (code) {
    if (!code || !isMasterAdminAccountActive()) return;
    const cleanCode = String(code).trim().toUpperCase();
    setActiveSubscriberSession(cleanCode);
    if (typeof global.loadTenantData === 'function') global.loadTenantData(cleanCode);
    if (typeof global.renderAll === 'function') global.renderAll();
    global.closeAdminDashboard();
    if (typeof global.showToast === 'function') global.showToast(`تم تحميل الحساب ${cleanCode}`, 'success');
  };

  global.openAdminDashboard = function () {
    if (!isMasterAdminAccountActive()) {
      if (typeof global.showToast === 'function') global.showToast('لوحة الأدمن متاحة للحساب المعتمد فقط', 'warning');
      return;
    }
    setAdminSession(true);
    ensureAdminModalDom();
    renderAdminDashboardContent();
    const modal = global.document && global.document.getElementById('aramky-admin-dashboard-modal');
    if (modal) modal.classList.remove('hidden');
  };

  global.openAdminModal = global.openAdminDashboard;

  global.closeAdminDashboard = function () {
    const modal = global.document && global.document.getElementById('aramky-admin-dashboard-modal');
    if (modal) modal.classList.add('hidden');
  };

  if (global.document && typeof global.document.addEventListener === 'function') {
    global.document.addEventListener('DOMContentLoaded', syncAdminUiVisibility);
  }

  global.ARAMKY_CORE = {
    version: CORE_VERSION,
    studioBucket: STUDIO_BUCKET,
    keys: KEYS,
    tables: TABLES,
    supportPhone: SUPPORT_PHONE,
    whatsappNumber: SUPPORT_WHATSAPP,
    masterCardNumber: MASTER_CARD_NUMBER,
    adminDigests: MASTER_ADMIN_DIGESTS,
    computeDigestSync,
    computeSha256Hex,
    safeJsonParse,
    readSecureStorage,
    writeSecureStorage,
    getTenantDataKey,
    getCustomerLedgerKey,
    encodeCatalogRef,
    decodeCatalogRef,
    normalizePhoneNumber,
    normalizeWhatsappNumber,
    normalizePlanType,
    extractWhatsappNumber,
    normalizeCustomerDirectory,
    normalizeTenantPayload,
    getSupportedKaratsList,
    normalizeGoldCondition,
    calculateUsd100Split,
    formatUsd100BreakdownLabel,
    getAdminConfig,
    saveAdminConfig,
    verifyAdminPassword,
    verifyMasterAdminCredentials,
    isMasterCode,
    isMasterPhone,
    isMasterAdminAccountActive,
    setAdminSession,
    setAdminSessionActive,
    hasAdminSession,
    isAdminSessionActive,
    getActiveSubscriberSession,
    listStoredTenantCodes,
    setActiveSubscriberSession,
    syncAdminUiVisibility,
    getDeletedSubscribersMap,
    markSubscriberDeleted,
    clearDeletedSubscriberMark,
    isSubscriberDeleted,
    getTenantsRegistry,
    saveTenantsRegistry,
    getSubscribersMaster,
    saveSubscribersMaster,
    authenticateSubscriber,
    isSubscriptionExpired,
    getContactInfo,
    buildStoreWhatsappUrl,
    pushSupportTicketToAdmin,
    getAdminSupportTickets,
    saveAdminSupportTickets,
    resolveTransferTicketDecision,
    getCloudConfig,
    saveCloudConfig,
    isSupabaseReady,
    hydrateCloudConfigFromServer,
    uploadAssetToStudioBucket,
    pullTenantFromSupabase,
    syncTenantToSupabase,
    pullSubscribersFromSupabase,
    syncSubscriberToSupabase,
    deleteSubscriberFromSupabase,
    pullCustomerLedgerFromSupabase,
    syncLedgerEntryToSupabase,
    verifyCustomerRecordOnServer,
    testSupabaseConnection,
    applyImageFallback,
    filesToDataUrls,
    renderGalleryThumbnails,
    openLightbox,
    closeLightbox,
    printReceiptOnly
  };
})(window);
