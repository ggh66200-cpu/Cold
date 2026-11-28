(function (global) {
  'use strict';

  const DEFAULT_SUPABASE_URL = global.ARAMKY_SUPABASE_URL || '';
  const DEFAULT_SUPABASE_ANON_KEY = global.ARAMKY_SUPABASE_ANON_KEY || '';
  const SUPPORT_PHONE = '07766083622';
  const SUPPORT_WHATSAPP = '9647766083622';
  const MASTER_CARD_NUMBER = '910400201646';
  const DEFAULT_ADMIN_PASSWORDS = ['waadsdsd', 'waad sdsd', 'ARAMKY-ADMIN-2026', 'ARAMKY2026', 'ADMIN123'];

  const KEYS = {
    activeTenant: 'aramky_active_tenant',
    adminSession: 'aramky_admin_session_v28',
    subscriberSession: 'aramky_subscriber_session_v28',
    tenantsRegistry: 'aramky_tenants_registry_v28',
    subscribersMaster: 'aramky_tenants_registry_v28',
    supportTickets: 'aramky_support_tickets_v28',
    cloudConfig: 'aramky_cloud_config_v28',
    adminConfig: 'aramky_admin_config_v28',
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
      if (!key) return fallback;
      const raw = global.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return safeJsonParse(raw, fallback);
    } catch (_) {
      return fallback;
    }
  }

  function writeSecureStorage(key, value, _salt) {
    try {
      if (!key) return false;
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getCloudConfig() {
    const saved = readSecureStorage(KEYS.cloudConfig, 'CLOUD_CFG', {});
    return {
      supabaseUrl: (saved && saved.supabaseUrl) || DEFAULT_SUPABASE_URL || '',
      supabaseTable: (saved && saved.supabaseTable) || 'aramky_stores_data',
      supabaseKey: (saved && saved.supabaseKey) || DEFAULT_SUPABASE_ANON_KEY || '',
      renderApiBase: (saved && saved.renderApiBase) || ''
    };
  }

  function saveCloudConfig(cfg) {
    const clean = {
      supabaseUrl: String((cfg && cfg.supabaseUrl) || '').trim().replace(/\/+$/, ''),
      supabaseTable: String((cfg && cfg.supabaseTable) || 'aramky_stores_data').trim(),
      supabaseKey: String((cfg && cfg.supabaseKey) || '').trim(),
      renderApiBase: String((cfg && cfg.renderApiBase) || '').trim().replace(/\/+$/, '')
    };
    return writeSecureStorage(KEYS.cloudConfig, clean, 'CLOUD_CFG');
  }

  function getAdminConfig() {
    const saved = readSecureStorage(KEYS.adminConfig, 'ADMIN_CFG', {});
    return {
      password: (saved && saved.password) || 'ARAMKY-ADMIN-2026'
    };
  }

  function saveAdminConfig(cfg) {
    const clean = {
      password: String((cfg && cfg.password) || 'ARAMKY-ADMIN-2026').trim()
    };
    return writeSecureStorage(KEYS.adminConfig, clean, 'ADMIN_CFG');
  }

  async function hydrateCloudConfigFromServer() {
    const cfg = getCloudConfig();
    if (!cfg.renderApiBase) return cfg;
    try {
      const res = await fetch(`${cfg.renderApiBase}/api/config`, { method: 'GET' });
      if (res.ok) {
        const remote = await res.json();
        if (remote && (remote.supabaseUrl || remote.supabaseKey)) {
          saveCloudConfig(Object.assign({}, cfg, remote));
        }
      }
    } catch (_) {}
    return getCloudConfig();
  }

  function isSupabaseReady() {
    const cfg = getCloudConfig();
    return Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  }

  async function testSupabaseConnection() {
    const cfg = getCloudConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseKey) {
      return { ok: false, message: 'يرجى إدخال رابط Supabase والمفتاح (Anon Key) أولاً' };
    }
    try {
      const table = encodeURIComponent(cfg.supabaseTable || 'aramky_stores_data');
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}?select=code&limit=1`, {
        method: 'GET',
        headers: {
          'apikey': cfg.supabaseKey,
          'Authorization': `Bearer ${cfg.supabaseKey}`
        }
      });
      if (res.ok) {
        return { ok: true, message: 'تم الاتصال بقاعدة بيانات Supabase بنجاح' };
      }
      return { ok: false, message: `فشل الاتصال (رمز الخطأ: ${res.status}) — تأكد من اسم الجدول والصلاحيات` };
    } catch (err) {
      return { ok: false, message: 'تعذر الوصول إلى سيرفر Supabase، تحقق من الرابط والإنترنت' };
    }
  }

  async function syncTenantToSupabase(code, payload) {
    const cfg = getCloudConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return false;
    try {
      const cleanCode = String(code || 'ARAMKY').trim().toUpperCase();
      const table = encodeURIComponent(cfg.supabaseTable || 'aramky_stores_data');
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}?on_conflict=code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': cfg.supabaseKey,
          'Authorization': `Bearer ${cfg.supabaseKey}`,
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          code: cleanCode,
          data: payload,
          updated_at: new Date().toISOString()
        })
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function pullTenantFromSupabase(code) {
    const cfg = getCloudConfig();
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return null;
    try {
      const cleanCode = encodeURIComponent(String(code || 'ARAMKY').trim().toUpperCase());
      const table = encodeURIComponent(cfg.supabaseTable || 'aramky_stores_data');
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}?code=eq.${cleanCode}&select=data&limit=1`, {
        method: 'GET',
        headers: {
          'apikey': cfg.supabaseKey,
          'Authorization': `Bearer ${cfg.supabaseKey}`
        }
      });
      if (!res.ok) return null;
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0] && rows[0].data) {
        return rows[0].data;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function getTenantDataKey(code) {
    const clean = String(code || 'ARAMKY').trim().toUpperCase();
    return `aramky_gold_data_${clean}`;
  }

  function getCustomerLedgerKey(tenantCode, custKey) {
    const cleanTenant = String(tenantCode || 'ARAMKY').trim().toUpperCase();
    const cleanCust = String(custKey || 'GENERAL').trim();
    return `aramky_cust_ledger_${cleanTenant}_${cleanCust}`;
  }

  function encodeCatalogRef(code) {
    const str = String(code || 'ARAMKY').trim().toUpperCase();
    try {
      return btoa(unescape(encodeURIComponent(str))).replace(/=/g, '');
    } catch (_) {
      return str;
    }
  }

  function normalizeTenantPayload(data, code) {
    const cleanCode = String(code || (data && data.code) || 'ARAMKY').trim().toUpperCase();
    const base = {
      code: cleanCode,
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
      logs: [],
      supportTickets: [],
      store: {
        name: 'ARAMKY | أرامكي للحلول الرقمية — فرع نواة الذهب',
        phone: SUPPORT_PHONE,
        address: 'بغداد — سوق الكاظمية',
        openTime: '09:00 صباحاً',
        closeTime: '09:00 مساءً',
        bio: 'نظام إدارة صياغة الذهب والمعرض الرقمي الذكي',
        logo: 'icon.png',
        cover: 'icon.png'
      },
      updatedAt: new Date().toISOString()
    };

    const merged = Object.assign({}, base, data || {});
    merged.code = cleanCode;
    merged.prices = Object.assign({}, base.prices, (data && data.prices) || {});
    merged.store = Object.assign({}, base.store, (data && data.store) || {});
    merged.inventory = Array.isArray(merged.inventory) ? merged.inventory : [];
    merged.debts = Array.isArray(merged.debts) ? merged.debts : [];
    merged.logs = Array.isArray(merged.logs) ? merged.logs : [];
    merged.supportTickets = Array.isArray(merged.supportTickets) ? merged.supportTickets : [];
    return merged;
  }

  function verifyAdminPassword(pass) {
    const clean = String(pass || '').trim();
    if (!clean) return false;
    const savedPass = getAdminConfig().password;
    return clean === savedPass || DEFAULT_ADMIN_PASSWORDS.includes(clean);
  }

  function setAdminSession(active) {
    try {
      if (active) {
        global.localStorage.setItem(KEYS.adminSession, '1');
        global.sessionStorage.setItem('ARAMKY_ADMIN_AUTH_V28_3', '1');
      } else {
        global.localStorage.removeItem(KEYS.adminSession);
        global.sessionStorage.removeItem('ARAMKY_ADMIN_AUTH_V28_3');
      }
    } catch (_) {}
    syncAdminUiVisibility();
  }

  function hasAdminSession() {
    try {
      return global.localStorage.getItem(KEYS.adminSession) === '1'
        || global.sessionStorage.getItem('ARAMKY_ADMIN_AUTH_V28_3') === '1';
    } catch (_) {
      return false;
    }
  }

  function setActiveSubscriberSession(code) {
    try {
      const clean = String(code || 'ARAMKY').trim().toUpperCase();
      global.localStorage.setItem(KEYS.subscriberSession, clean);
      global.localStorage.setItem(KEYS.activeTenant, clean);
    } catch (_) {}
  }

  function syncAdminUiVisibility() {
    const container = global.document && global.document.getElementById('admin-btn-container');
    const btn = global.document && global.document.getElementById('header-admin-btn');
    if (container) {
      container.classList.remove('hidden');
      container.style.display = 'flex';
    }
    if (btn) {
      btn.classList.remove('hidden');
      btn.style.display = 'inline-flex';
    }
  }

  function normalizeSubscriberRecord(item) {
    if (!item || typeof item !== 'object') return null;
    const code = String(item.code || '').trim().toUpperCase();
    if (!code) return null;
    const name = String(item.name || item.storeName || `معرض ${code}`).trim();
    const pass = String(item.pass || item.password || '1234').trim();
    const expiresAt = String(item.expiresAt || item.expiryDate || item.expiry || '').trim();
    const isExpired = expiresAt ? Date.now() > Date.parse(`${expiresAt.slice(0, 10)}T23:59:59`) : false;
    const disabled = Boolean(item.disabled) || String(item.status || '').trim() === 'متوقف';
    return Object.assign({}, item, {
      code,
      name,
      storeName: name,
      phone: String(item.phone || '').trim(),
      pass,
      password: pass,
      planType: item.planType || 'monthly',
      expiresAt,
      disabled,
      status: (disabled || isExpired) ? 'متوقف' : 'نشط'
    });
  }

  function getTenantsRegistry() {
    const list = readSecureStorage(KEYS.tenantsRegistry, 'REG', []);
    if (!Array.isArray(list)) return [];
    return list.map(normalizeSubscriberRecord).filter(Boolean);
  }

  function saveTenantsRegistry(list) {
    const normalized = (Array.isArray(list) ? list : []).map(normalizeSubscriberRecord).filter(Boolean);
    return writeSecureStorage(KEYS.tenantsRegistry, normalized, 'REG');
  }

  function authenticateSubscriber(code, phone, pass) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanPhone = String(phone || '').replace(/\D+/g, '').replace(/^964/, '0');
    const cleanPass = String(pass || '').trim();
    const reg = getTenantsRegistry();
    const found = reg.find(t => String(t.code || '').toUpperCase() === cleanCode);
    if (!found) {
      return { ok: false, message: 'الحساب غير مسجل في قائمة المشتركين المعتمدة من الأدمن' };
    }
    const foundPhone = String(found.phone || '').replace(/\D+/g, '').replace(/^964/, '0');
    if (foundPhone && cleanPhone && foundPhone !== cleanPhone) {
      return { ok: false, message: 'رقم الهاتف لا يطابق رقم الحساب المسجل' };
    }
    const savedPass = String(found.pass || found.password || '').trim();
    if (savedPass && cleanPass !== savedPass) {
      return { ok: false, message: 'كلمة المرور غير صحيحة' };
    }
    return { ok: true, tenant: found };
  }

  function isSubscriptionExpired(obj) {
    if (!obj) return false;
    if (obj.disabled || String(obj.status || '').trim() === 'متوقف') return true;
    const expStr = obj.expiresAt || obj.expiryDate || obj.expiry || '';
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

  function pushSupportTicketToAdmin(ticket) {
    const current = readSecureStorage(KEYS.supportTickets, 'SUP', []);
    const arr = Array.isArray(current) ? current : [];
    arr.unshift(ticket);
    writeSecureStorage(KEYS.supportTickets, arr, 'SUP');
    return true;
  }

  function getAdminSupportTickets() {
    const current = readSecureStorage(KEYS.supportTickets, 'SUP', []);
    return Array.isArray(current) ? current : [];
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
    let modal = global.document.getElementById('image-lightbox-modal');
    if (!modal) {
      modal = global.document.createElement('div');
      modal.id = 'image-lightbox-modal';
      modal.className = 'fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[340] flex items-center justify-center hidden p-4';
      modal.onclick = () => closeLightbox('image-lightbox-modal');
      modal.innerHTML = `
        <div class="max-w-3xl w-full space-y-3 text-center" onclick="event.stopPropagation()">
          <div class="flex justify-between items-center text-xs text-slate-300">
            <span id="lightbox-title" class="font-bold text-amber-300">معاينة الصورة</span>
            <button type="button" onclick="window.ARAMKY_CORE.closeLightbox('image-lightbox-modal')" class="bg-slate-800 text-white px-3.5 py-1.5 rounded-xl font-bold">إغلاق ✕</button>
          </div>
          <img id="lightbox-img" src="" class="w-full max-h-[75vh] object-contain rounded-3xl border border-amber-400/40 bg-slate-900 mx-auto shadow-2xl">
        </div>
      `;
      global.document.body.appendChild(modal);
    }
    const img = global.document.getElementById('lightbox-img');
    const lbl = global.document.getElementById('lightbox-title');
    if (!img) return;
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

  global.openAdminDashboard = function () {
    setAdminSession(true);
    global.location.href = './admin.html';
  };

  global.openAdminModal = global.openAdminDashboard;

  global.ARAMKY_CORE = {
    keys: KEYS,
    supportPhone: SUPPORT_PHONE,
    whatsappNumber: SUPPORT_WHATSAPP,
    masterCardNumber: MASTER_CARD_NUMBER,
    safeJsonParse,
    readSecureStorage,
    writeSecureStorage,
    getCloudConfig,
    saveCloudConfig,
    getAdminConfig,
    saveAdminConfig,
    hydrateCloudConfigFromServer,
    isSupabaseReady,
    testSupabaseConnection,
    syncTenantToSupabase,
    pullTenantFromSupabase,
    getTenantDataKey,
    getCustomerLedgerKey,
    encodeCatalogRef,
    normalizeTenantPayload,
    verifyAdminPassword,
    setAdminSession,
    setAdminSessionActive: setAdminSession,
    hasAdminSession,
    isAdminSessionActive: hasAdminSession,
    setActiveSubscriberSession,
    syncAdminUiVisibility,
    getTenantsRegistry,
    saveTenantsRegistry,
    getSubscribersMaster: getTenantsRegistry,
    saveSubscribersMaster: saveTenantsRegistry,
    authenticateSubscriber,
    isSubscriptionExpired,
    getContactInfo,
    pushSupportTicketToAdmin,
    getAdminSupportTickets,
    applyImageFallback,
    filesToDataUrls,
    renderGalleryThumbnails,
    openLightbox,
    closeLightbox,
    printReceiptOnly
  };
})(window);
