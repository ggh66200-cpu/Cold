(function (global) {
  'use strict';

  const CORE_VERSION = '28.6.0';
  const SUPPORT_PHONE = '07766083622';
  const SUPPORT_WHATSAPP = '9647766083622';
  const MASTER_CARD_NUMBER = '910400201646';
  const AUTH_SALT = 'ARAMKY_GOLD_OS_V28_SECURE_SALT';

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
      return btoa(unescape(encodeURIComponent(str))).replace(/=/g, '');
    } catch (_) {
      return str;
    }
  }

  function decodeCatalogRef(ref) {
    const clean = String(ref || '').trim();
    if (!clean) return '';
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

  function extractPhone(obj) {
    if (!obj || typeof obj !== 'object') return '';
    const raw =
      obj.phone ||
      (obj.store && obj.store.phone) ||
      obj.whatsapp ||
      (obj.store && obj.store.whatsapp) ||
      '';
    return normalizePhoneNumber(raw);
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
      store: Object.assign({}, storeDefaults, {
        name: safeStoreName,
        phone: resolvedPhone,
        address: safeAddress
      }),
      updatedAt: stableUpdatedAt
    };

    const merged = Object.assign({}, base, data || {});
    merged.code = cleanCode;
    merged.updatedAt = (data && typeof data.updatedAt === 'string' && data.updatedAt.trim())
      ? data.updatedAt.trim()
      : stableUpdatedAt;
    merged.prices = Object.assign({}, base.prices, (data && data.prices) || {});
    merged.store = Object.assign({}, base.store, (data && data.store) || {}, {
      name: safeStoreName,
      phone: resolvedPhone,
      address: safeAddress
    });
    merged.phone = resolvedPhone;
    merged.inventory = Array.isArray(merged.inventory)
      ? merged.inventory.map(it => Object.assign({}, it, { condition: normalizeGoldCondition(it && it.condition) }))
      : [];
    merged.debts = Array.isArray(merged.debts) ? merged.debts : [];
    merged.customersDirectory = normalizeCustomerDirectory(merged.customersDirectory, merged.debts);
    merged.logs = Array.isArray(merged.logs) ? merged.logs : [];
    merged.invoices = Array.isArray(merged.invoices) ? merged.invoices : [];
    merged.supportTickets = Array.isArray(merged.supportTickets) ? merged.supportTickets : [];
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
      return Boolean(found || tenantData);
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
    const allowed = isMasterAdminAccountActive() && hasAdminSession();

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

  function getSubscribersMaster() {
    const list = readSecureStorage(KEYS.subscribersMaster, 'SUBSCRIBERS', []);
    if (Array.isArray(list) && list.length) {
      return list
        .filter(t => t && t.code && !isSubscriberDeleted(t.code, t.updatedAt))
        .map(t => Object.assign({}, t, {
          code: String(t.code || '').trim().toUpperCase(),
          phone: extractPhone(t)
        }));
    }
    const reg = getTenantsRegistry();
    return Array.isArray(reg) ? reg
      .filter(t => t && t.code && !isSubscriberDeleted(t.code, t.updatedAt))
      .map(t => ({
        code: String(t.code || '').trim().toUpperCase(),
        name: t.storeName || t.name || t.code,
        phone: extractPhone(t),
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
      .map(s => Object.assign({}, s, {
        code: String(s.code || '').trim().toUpperCase(),
        phone: extractPhone(s)
      }));
    writeSecureStorage(KEYS.subscribersMaster, cleanList, 'SUBSCRIBERS');
    const reg = cleanList.map(s => ({
      code: String(s.code || '').trim().toUpperCase(),
      storeName: s.name || s.code,
      phone: extractPhone(s),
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
        tenant: Object.assign({}, existingMaster || {}, {
          code: cleanCode,
          phone: cleanPhone,
          storeName: (existingMaster && (existingMaster.name || existingMaster.storeName)) || OWNER_STORE_DEFAULTS.name,
          status: 'نشط'
        })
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
      tenant: Object.assign({}, found, {
        phone: foundPhone || cleanPhone,
        storeName: found.name || found.storeName || found.code,
        status: found.disabled ? 'متوقف' : 'نشط'
      })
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
    if (ticket) {
      const sig = getTicketSignature(ticket);
      mergedMap.delete(sig);
    }
    const arr = [ticket, ...Array.from(mergedMap.values())].filter(Boolean);
    writeSecureStorage(KEYS.supportTickets, arr, 'SUP');
    writeSecureStorage(KEYS.supportTickets, arr, 'GLOBAL_TICKETS');
    return true;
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

  function getCloudConfig() {
    const saved = readSecureStorage(KEYS.cloudConfig, 'CLOUD_CFG', {});
    const envUrl = String(global.ARAMKY_SUPABASE_URL || global.SUPABASE_URL || '').trim();
    const envKey = String(global.ARAMKY_SUPABASE_ANON_KEY || global.SUPABASE_ANON_KEY || '').trim();
    const envTable = String(global.ARAMKY_SUPABASE_TABLE || TABLES.storesData).trim();
    const envRender = String(global.ARAMKY_RENDER_URL || '').trim();

    return {
      supabaseUrl: String((saved && saved.supabaseUrl) || envUrl || '').trim().replace(/\/+$/, ''),
      supabaseKey: String((saved && saved.supabaseKey) || envKey || '').trim(),
      supabaseTable: String((saved && saved.supabaseTable) || envTable || TABLES.storesData).trim() || TABLES.storesData,
      renderApiBase: String((saved && saved.renderApiBase) || envRender || '').trim().replace(/\/+$/, '')
    };
  }

  function saveCloudConfig(cfg) {
    const prev = getCloudConfig();
    const next = {
      supabaseUrl: String((cfg && cfg.supabaseUrl) !== undefined ? cfg.supabaseUrl : prev.supabaseUrl).trim().replace(/\/+$/, ''),
      supabaseKey: String((cfg && cfg.supabaseKey) !== undefined ? cfg.supabaseKey : prev.supabaseKey).trim(),
      supabaseTable: String((cfg && cfg.supabaseTable) || prev.supabaseTable || TABLES.storesData).trim() || TABLES.storesData,
      renderApiBase: String((cfg && cfg.renderApiBase) !== undefined ? cfg.renderApiBase : prev.renderApiBase).trim().replace(/\/+$/, '')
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
      renderApiBase: cfg.renderApiBase || base
    };

    if (merged.supabaseUrl || merged.supabaseKey) {
      saveCloudConfig(merged);
    }
    return merged;
  }

  async function syncSubscriberToSupabase(subscriber) {
    if (!subscriber || !subscriber.code) return false;
    const cleanCode = String(subscriber.code).trim().toUpperCase();
    const stamp = subscriber.updatedAt || new Date().toISOString();
    clearDeletedSubscriberMark(cleanCode);

    if (!isSupabaseReady()) return false;
    const cfg = getCloudConfig();
    const tableName = cfg.supabaseTable || TABLES.storesData;
    const isActive = !subscriber.disabled && !isSubscriptionExpired(subscriber);
    const localKey = getTenantDataKey(cleanCode);
    const existingTenant = readSecureStorage(localKey, `TENANT_${cleanCode}`, {});
    const subPhone = extractPhone(subscriber) || extractPhone(existingTenant) || '';
    const normalized = normalizeTenantPayload(Object.assign({}, existingTenant || {}, {
      code: cleanCode,
      phone: subPhone,
      status: isActive ? 'نشط' : 'متوقف',
      planType: subscriber.planType || 'monthly',
      expiryDate: subscriber.expiresAt || subscriber.expiryDate || (existingTenant && existingTenant.expiryDate) || '',
      store: Object.assign({}, (existingTenant && existingTenant.store) || {}, {
        name: subscriber.name || (existingTenant && existingTenant.store && existingTenant.store.name) || cleanCode,
        phone: subPhone
      }),
      updatedAt: stamp
    }), cleanCode);

    writeSecureStorage(localKey, normalized, `TENANT_${cleanCode}`);

    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?on_conflict=tenant_code`, {
        method: 'POST',
        headers: getSupabaseHeaders(cfg, { 'Prefer': 'resolution=merge-duplicates,return=representation' }),
        body: JSON.stringify({
          tenant_code: cleanCode,
          payload: normalized,
          updated_at: stamp
        })
      });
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
          byCode.set(cleanCode, Object.assign({}, item, { code: cleanCode }));
        }
      }
    });

    try {
      const res = await fetch(
        `${cfg.supabaseUrl}/rest/v1/${encodeURIComponent(tableName)}?select=tenant_code,payload,updated_at&order=updated_at.desc`,
        { method: 'GET', headers: getSupabaseHeaders(cfg) }
      );
      if (!res.ok) return Array.from(byCode.values());
      const rows = await res.json();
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
        const stableStamp = remoteStamp || prev.updatedAt || new Date().toISOString();

        byCode.set(code, Object.assign({}, prev, {
          code,
          name: (p.store && p.store.name) || p.name || prev.name || code,
          phone: resolvedPhone,
          pass: p.pass || p.password || prev.pass || '',
          planType: p.planType || prev.planType || 'monthly',
          expiresAt: expStr ? String(expStr).slice(0, 10) : '',
          disabled: isDisabled,
          created_at: prev.created_at || stableStamp,
          updatedAt: stableStamp
        }));

        const localKey = getTenantDataKey(code);
        const existingTenant = readSecureStorage(localKey, `TENANT_${code}`, null);
        if (!existingTenant || (Date.parse(remoteStamp || 0) || 0) >= (Date.parse((existingTenant && existingTenant.updatedAt) || 0) || 0)) {
          const cleanPayload = normalizeTenantPayload(Object.assign({}, existingTenant || {}, p, {
            phone: resolvedPhone,
            updatedAt: (existingTenant && existingTenant.updatedAt) || stableStamp,
            store: Object.assign({}, (existingTenant && existingTenant.store) || {}, (p && p.store) || {}, { phone: resolvedPhone })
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

      if (tableName === TABLES.storesData) {
        const res = await fetch(
          `${cfg.supabaseUrl}/rest/v1/${encodedTable}?tenant_code=eq.${encodeURIComponent(cleanCode)}&select=tenant_code,payload,updated_at&limit=1`,
          { method: 'GET', headers: getSupabaseHeaders(cfg) }
        );
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows[0]) {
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
        baseObj.phone = bestPhone;
        baseObj.store = Object.assign({}, baseObj.store || {}, { phone: bestPhone });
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
    const table = encodeURIComponent(tableName);
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { ok: false, reason: 'missing_code' };
    const normalized = normalizeTenantPayload(payload, cleanCode);
    const stamp = normalized.updatedAt || new Date().toISOString();
    const isStoresDataTable = tableName === TABLES.storesData;
    const isSubscribersTable = tableName === TABLES.subscribers;
    const isLedgerTable = tableName === TABLES.ledger;

    let conflictCol = 'code';
    let bodyPayload = {
      code: cleanCode,
      data: normalized,
      updated_at: stamp
    };

    if (isStoresDataTable) {
      conflictCol = 'tenant_code';
      bodyPayload = {
        tenant_code: cleanCode,
        payload: normalized,
        updated_at: stamp
      };
    } else if (isSubscribersTable) {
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
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}?on_conflict=${conflictCol}`, {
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
        <img src="${src}" class="w-full h-full object-cover">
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
    modal.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[330] flex items-center justify-center hidden p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-400/50 rounded-3xl w-full max-w-3xl p-6 space-y-5 text-right shadow-2xl max-h-[88vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-lg font-black text-amber-300"><i class="fa-solid fa-crown"></i> لوحة إدارة الأدمن — ARAMKY Gold OS</h3>
            <p class="text-[11px] text-slate-400">إدارة الحسابات، حالة الاشتراك، ورسائل الدعم الفني الواردة</p>
          </div>
          <button type="button" onclick="closeAdminDashboard()" class="bg-slate-800 text-slate-300 px-3.5 py-1.5 rounded-xl text-xs font-bold">إغلاق ✕</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
          <input type="text" id="adm-new-code" placeholder="كود المعرض" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-amber-300 font-mono uppercase outline-none">
          <input type="text" id="adm-new-name" placeholder="اسم المعرض" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 outline-none">
          <input type="tel" id="adm-new-phone" placeholder="رقم الهاتف" class="bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-mono outline-none">
          <button type="button" onclick="aramkyAdminCreateSubscriber()" class="bg-amber-400 text-slate-950 font-black rounded-xl p-2.5">إضافة / تحديث حساب</button>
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
    if (!global.document || !hasAdminSession()) return;
    const subsEl = global.document.getElementById('adm-subscribers-list');
    const tixEl = global.document.getElementById('adm-tickets-list');
    const reg = getSubscribersMaster();

    if (subsEl) {
      if (!reg.length) {
        subsEl.innerHTML = '<div class="bg-slate-950/60 border border-slate-800 p-3 rounded-xl text-slate-400">لا توجد حسابات مشتركين مسجلة حالياً. يمكنك إضافة حساب جديد من الأعلى.</div>';
      } else {
        subsEl.innerHTML = reg.map((t, idx) => {
          const isLocked = Boolean(t.disabled);
          return `
            <div class="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong class="text-amber-300 font-mono">${t.code}</strong>
                <span class="text-slate-200 mr-2">${t.name || t.storeName || '--'}</span>
                <span class="text-[11px] text-slate-400 font-mono mr-2">${t.phone || ''}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isLocked ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}">${isLocked ? 'متوقف' : 'نشط'}</span>
                <button type="button" onclick="aramkyAdminToggleTenantStatus(${idx})" class="bg-slate-800 text-amber-300 px-2.5 py-1 rounded-lg font-bold">${isLocked ? 'تفعيل' : 'إيقاف'}</button>
                <button type="button" onclick="aramkyAdminLoadTenant('${String(t.code || '').replace(/'/g, "\\'")}')" class="bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-lg font-bold">فتح الحساب</button>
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
        tixEl.innerHTML = tickets.slice(0, 20).map(tk => `
          <div class="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl space-y-1">
            <div class="flex justify-between">
              <strong class="text-sky-300">${tk.method || 'رسالة'} — <span class="font-mono text-amber-300">${tk.tenant || ''}</span></strong>
              <span class="text-[10px] text-slate-400 font-mono">${tk.time || ''}</span>
            </div>
            ${tk.msg ? `<p class="text-slate-200">${tk.msg}</p>` : ''}
          </div>
        `).join('');
      }
    }
  }

  global.aramkyAdminCreateSubscriber = function () {
    if (!global.document || !hasAdminSession()) return;
    const codeInp = global.document.getElementById('adm-new-code');
    const nameInp = global.document.getElementById('adm-new-name');
    const phoneInp = global.document.getElementById('adm-new-phone');
    const code = (codeInp && codeInp.value || '').trim().toUpperCase();
    const storeName = (nameInp && nameInp.value || '').trim() || `معرض ${code}`;
    const phone = normalizePhoneNumber(phoneInp && phoneInp.value || '');
    if (!code) {
      if (typeof global.showToast === 'function') global.showToast('أدخل كود المعرض أولاً', 'warning');
      return;
    }
    const nowIso = new Date().toISOString();
    clearDeletedSubscriberMark(code);
    const list = getSubscribersMaster();
    const idx = list.findIndex(t => String(t.code || '').trim().toUpperCase() === code);
    const record = {
      code,
      name: storeName,
      phone,
      pass: '',
      planType: 'monthly',
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      disabled: false,
      updatedAt: nowIso
    };
    if (idx !== -1) list[idx] = Object.assign({}, list[idx], record);
    else list.unshift(record);
    saveSubscribersMaster(list);

    const tKey = getTenantDataKey(code);
    const existingTenant = readSecureStorage(tKey, `TENANT_${code}`, {});
    const updatedTenant = normalizeTenantPayload(Object.assign({}, existingTenant || {}, {
      code,
      phone,
      updatedAt: nowIso,
      store: Object.assign({}, (existingTenant && existingTenant.store) || {}, {
        name: storeName,
        phone
      })
    }), code);
    writeSecureStorage(tKey, updatedTenant, `TENANT_${code}`);

    syncSubscriberToSupabase(record).catch(() => {});
    if (codeInp) codeInp.value = '';
    if (nameInp) nameInp.value = '';
    if (phoneInp) phoneInp.value = '';
    renderAdminDashboardContent();
    if (typeof global.showToast === 'function') global.showToast('تم حفظ بيانات المشترك بنجاح', 'success');
  };

  global.aramkyAdminToggleTenantStatus = function (idx) {
    if (!hasAdminSession()) return;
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
    if (!code || !hasAdminSession()) return;
    const cleanCode = String(code).trim().toUpperCase();
    setActiveSubscriberSession(cleanCode);
    if (typeof global.loadTenantData === 'function') global.loadTenantData(cleanCode);
    if (typeof global.renderAll === 'function') global.renderAll();
    global.closeAdminDashboard();
    if (typeof global.showToast === 'function') global.showToast(`تم تحميل الحساب ${cleanCode}`, 'success');
  };

  global.openAdminDashboard = function () {
    if (!isMasterAdminAccountActive() || !hasAdminSession()) {
      if (typeof global.showToast === 'function') global.showToast('لوحة الأدمن متاحة للحساب المعتمد فقط', 'warning');
      return;
    }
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
    pushSupportTicketToAdmin,
    getAdminSupportTickets,
    getCloudConfig,
    saveCloudConfig,
    isSupabaseReady,
    hydrateCloudConfigFromServer,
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
