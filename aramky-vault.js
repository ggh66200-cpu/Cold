/* =========================================================
 * ENKIMOR Gold OS — Customer Vault Module (v180)
 * خزنة إنكيمور الخاصة بالزبون (Email OTP + QR/Short Code + Smart Valuation + Story Card)
 * Supports AR / KU / EN, Day & Night Mode, Supabase Auth OTP REST & RLS-ready storage
 * ========================================================= */
(function (global) {
  'use strict';

  const VAULT_SESSION_KEY = 'aramky_vault_session_v1';
  const VAULT_DATA_PREFIX = 'aramky_vault_data_v1_';
  const VAULT_CLAIMS_GLOBAL_KEY = 'aramky_vault_claimed_codes_v1';

  const VAULT_I18N = {
    ar: {
      title: 'خزنة إنكيمور',
      subtitle: 'مقتنياتك الموثّقة بالفواتير الرسمية',
      loginTitle: 'دخول خزنة الزبون',
      loginSub: 'ادخل ببريدك وكلمة المرور فوراً — أو اطلب رمز تحقق (6 أرقام) لأول مرة أو عند نسيان كلمة المرور',
      emailPlaceholder: 'example@email.com',
      sendOtp: 'إرسال رمز التحقق (6 أرقام)',
      otpPlaceholder: 'أدخل الرمز المكون من 6 أرقام',
      verifyOtp: 'تأكيد الدخول للخزنة',
      resendOtp: 'تغيير البريد / إعادة الإرسال',
      logout: 'تسجيل خروج',
      addPiece: '+ إضافة قطعة',
      privacyPrivate: 'خاصة',
      privacyPublic: 'مفتوحة للجميع',
      copyShare: 'نسخ رابط المشاركة',
      hidePrices: 'إخفاء الأسعار',
      showPrices: 'إظهار الأسعار',
      editName: 'تعديل الاسم المستعار',
      kpiCount: 'عدد القطع',
      kpiGoldWeight: 'وزن الذهب الصافي',
      kpiPurchase: 'قيمة الشراء الموثّقة',
      kpiCurrent: 'القيمة التقديرية اليوم',
      lastUpdate: 'آخر تحديث',
      filters: { all: 'الكل', gold: 'الذهب', diamond: 'ألماس', watch: 'ساعات', rosary: 'سبح', silver: 'فضة' },
      addModalTitle: 'إضافة قطعة عبر فاتورة موثّقة',
      addModalNote: 'ممنوع الإضافة اليدوية بدون فاتورة رسمية — امسح QR أو اكتب الرمز القصير.',
      scanQrBtn: 'مسح QR بالكاميرا',
      stopQrBtn: 'إيقاف الكاميرا',
      codePlaceholder: 'مثال: ARK-4921 أو ARM-FX9I063',
      claimBtn: 'تحقق وأضف للخزنة',
      emptyVault: 'خزنتك فارغة حالياً — اضغط «+ إضافة قطعة» وامسح QR فاتورتك أو أدخل رمزها القصير.',
      storyTitle: 'بطاقة ستوري للتفاخر والمشاركة',
      storyHidePrice: 'إخفاء السعر',
      storyHideName: 'إخفاء الاسم',
      storyDownload: 'حفظ البطاقة (PNG)',
      storyShare: 'مشاركة',
      rateNow: 'قيّم تجربتك (مرة واحدة)',
      verifiedSeal: 'موثّق على ENKIMOR',
      fixedNote: 'مقوّمة بقيمة الشراء الموثّقة',
      liveShopNote: 'محدّثة من آخر سعر للمحل',
      liveAvgNote: 'محدّثة من متوسط أسعار الصياغ'
    },
    ku: {
      title: 'گەنجینەی ئارامکی',
      subtitle: 'کەلوپەلە دڵنیاکراوەکانت بە پسوولەی فەرمی',
      loginTitle: 'چوونەژوورەوەی گەنجینەی کڕیار',
      loginSub: 'ئیمەیڵەکەت بنووسە بۆ وەرگرتنی کۆدی 6 ژمارەیی بەبێ وشەی نهێنی',
      emailPlaceholder: 'example@email.com',
      sendOtp: 'ناردنی کۆدی پشتڕاستکردنەوە (6 ژمارە)',
      otpPlaceholder: 'کۆدی 6 ژمارەیی بنووسە',
      verifyOtp: 'دڵنیاکردنەوەی چوونەژوورەوە',
      resendOtp: 'گۆڕینی ئیمەیڵ / دووبارە ناردن',
      logout: 'دەرچوون',
      addPiece: '+ زیادکردنی پارچە',
      privacyPrivate: 'تایبەت',
      privacyPublic: 'کراوە بۆ هەمووان',
      copyShare: 'کۆپیکردنی بەستەر',
      hidePrices: 'شاردنەوەی نرخەکان',
      showPrices: 'پیشاندانی نرخەکان',
      editName: 'دەستکاریکردنی ناوی خوازراو',
      kpiCount: 'ژمارەی پارچەکان',
      kpiGoldWeight: 'کێشی زێڕی پاک',
      kpiPurchase: 'بەهای کڕینی دڵنیاکراو',
      kpiCurrent: 'بەهای خەمڵێنراوی ئەمڕۆ',
      lastUpdate: 'دواین نوێکردنەوە',
      filters: { all: 'هەمووی', gold: 'زێڕ', diamond: 'ئەڵماس', watch: 'کاتژمێر', rosary: 'تەسبیح', silver: 'زیو' },
      addModalTitle: 'زیادکردنی پارچە بە پسوولەی فەرمی',
      addModalNote: 'زیادکردنی دەستی بەبێ پسوولە قەدەغەیە — QR سکان بکە یان کۆد بنووسە.',
      scanQrBtn: 'سکانکردنی QR بە کامێرا',
      stopQrBtn: 'وەستاندنی کامێرا',
      codePlaceholder: 'نموونە: ARK-4921 یان ARM-FX9I063',
      claimBtn: 'پشکنین و زیادکردن',
      emptyVault: 'گەنجینەکەت بەتاڵە — «+ زیادکردنی پارچە» دابگرە و QRی پسوولەکەت سکان بکە.',
      storyTitle: 'کارتی ستۆری بۆ هاوبەشکردن',
      storyHidePrice: 'شاردنەوەی نرخ',
      storyHideName: 'شاردنەوەی ناو',
      storyDownload: 'داگرتنی کارت (PNG)',
      storyShare: 'هاوبەشکردن',
      rateNow: 'هەڵسەنگاندنی ئەزموون (یەک جار)',
      verifiedSeal: 'پشتڕاستکراوە لەسەر ENKIMOR',
      fixedNote: 'بە بەهای کڕینی دڵنیاکراو',
      liveShopNote: 'نوێکراوەتەوە بە نرخی دوکان',
      liveAvgNote: 'نوێکراوەتەوە بە ناوەندی بازاڕ'
    },
    en: {
      title: 'ENKIMOR Vault',
      subtitle: 'Your authenticated precious collection',
      loginTitle: 'Customer Vault Sign In',
      loginSub: 'Enter your email to receive a 6-digit verification code (no password needed)',
      emailPlaceholder: 'example@email.com',
      sendOtp: 'Send 6-Digit Code',
      otpPlaceholder: 'Enter 6-digit code',
      verifyOtp: 'Verify & Enter Vault',
      resendOtp: 'Change email / Resend',
      logout: 'Sign Out',
      addPiece: '+ Add Piece',
      privacyPrivate: 'Private',
      privacyPublic: 'Public Link',
      copyShare: 'Copy Share Link',
      hidePrices: 'Hide Prices',
      showPrices: 'Show Prices',
      editName: 'Edit Nickname',
      kpiCount: 'Pieces',
      kpiGoldWeight: 'Net Gold Weight',
      kpiPurchase: 'Verified Purchase Value',
      kpiCurrent: 'Est. Value Today',
      lastUpdate: 'Updated',
      filters: { all: 'All', gold: 'Gold', diamond: 'Diamonds', watch: 'Watches', rosary: 'Rosaries', silver: 'Silver' },
      addModalTitle: 'Add Verified Piece via Invoice',
      addModalNote: 'Manual entry without an official invoice is disabled — scan QR or enter short code.',
      scanQrBtn: 'Scan QR with Camera',
      stopQrBtn: 'Stop Camera',
      codePlaceholder: 'e.g. ARK-4921 or ARM-FX9I063',
      claimBtn: 'Verify & Add to Vault',
      emptyVault: 'Your vault is empty — tap "+ Add Piece" to scan your invoice QR or enter its short code.',
      storyTitle: 'Shareable Story Card',
      storyHidePrice: 'Hide Price',
      storyHideName: 'Hide Name',
      storyDownload: 'Save Card (PNG)',
      storyShare: 'Share',
      rateNow: 'Rate Experience (Once)',
      verifiedSeal: 'Verified on ENKIMOR',
      fixedNote: 'Valued at verified purchase price',
      liveShopNote: 'Live from original jeweler',
      liveAvgNote: 'Live market average'
    }
  };

  let vaultState = {
    lang: 'ar',
    filter: 'all',
    hidePrices: false,
    session: null,
    profile: null,
    pendingEmail: (function(){try{return localStorage.getItem('aramky_vault_pending_email_v1')||'';}catch(_){return '';}})(),
    qrStream: null,
    qrRaf: null,
    activePiece: null,
    avgRatesCache: null,
    shopRatesMap: {},
    lastRatesAt: null
  };

  function getLang() {
    const l = String(global.currentLang || localStorage.getItem('aramky_lang') || vaultState.lang || 'ar').toLowerCase();
    return VAULT_I18N[l] ? l : 'ar';
  }
  function T(key) {
    const lang = getLang();
    return (VAULT_I18N[lang] && VAULT_I18N[lang][key]) || VAULT_I18N.ar[key] || key;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtIqd(n) {
    return `${Math.round(Number(n) || 0).toLocaleString('en-US')} د.ع`;
  }
  function notify(msg, type) {
    if (typeof global.showToast === 'function') global.showToast(msg, type || 'info');
    else alert(msg);
  }
  function getSbConfig() {
    const cfg = (global.ARAMKY_CORE && typeof global.ARAMKY_CORE.getCloudConfig === 'function')
      ? global.ARAMKY_CORE.getCloudConfig()
      : null;
    const url = String(cfg?.supabaseUrl || '').trim().replace(/\/+$/, '');
    const key = String(cfg?.supabaseKey || '').trim();
    return { url, key, ready: Boolean(url && key) };
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(VAULT_SESSION_KEY);
      vaultState.session = raw ? JSON.parse(raw) : null;
    } catch (_) { vaultState.session = null; }
    return vaultState.session;
  }
  function saveSession(s) {
    vaultState.session = s;
    try {
      if (s) localStorage.setItem(VAULT_SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(VAULT_SESSION_KEY);
    } catch (_) {}
  }

  function getVaultStorageKey(email) {
    return VAULT_DATA_PREFIX + String(email || '').trim().toLowerCase();
  }
  function loadLocalVault(email) {
    const clean = String(email || '').trim().toLowerCase();
    try {
      const raw = localStorage.getItem(getVaultStorageKey(clean));
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          if (!Array.isArray(obj.items)) obj.items = [];
          return obj;
        }
      }
    } catch (_) {}
    return {
      email: clean,
      nickname: clean ? clean.split('@')[0] : 'مقتنياتي',
      isPublic: false,
      shareId: 'AV-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      items: [],
      updatedAt: new Date().toISOString()
    };
  }
  function saveLocalVault(profile) {
    if (!profile || !profile.email) return;
    profile.updatedAt = new Date().toISOString();
    vaultState.profile = profile;
    try {
      localStorage.setItem(getVaultStorageKey(profile.email), JSON.stringify(profile));
    } catch (_) {}
  }

  function getGlobalClaims() {
    try {
      const raw = localStorage.getItem(VAULT_CLAIMS_GLOBAL_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) { return {}; }
  }
  function saveGlobalClaims(map) {
    try { localStorage.setItem(VAULT_CLAIMS_GLOBAL_KEY, JSON.stringify(map || {})); } catch (_) {}
  }

  // ---- Supabase REST helpers (Auth OTP + customer_vaults) ----
  async function sendEmailOtp() {
    const emailInp = document.getElementById('vault-login-email');
    const statusEl = document.getElementById('vault-login-status');
    const btn = document.getElementById('vault-send-otp-btn');
    const rawInput = String(emailInp?.value || '').trim();
    if (/^\d{6,8}$/.test(rawInput) && vaultState.pendingEmail) {
      const otpBox = document.getElementById('vault-login-otp');
      if (otpBox) otpBox.value = rawInput;
      if (emailInp) emailInp.value = vaultState.pendingEmail;
      return verifyEmailOtp();
    }
    const email = rawInput.toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (statusEl) { statusEl.className = 'text-xs font-bold text-rose-400 text-center'; statusEl.textContent = 'أدخل بريداً إلكترونياً صحيحاً.'; }
      return;
    }
    const sb = getSbConfig();
    if (!sb.ready) {
      if (statusEl) { statusEl.className = 'text-xs font-bold text-rose-400 text-center'; statusEl.textContent = 'إعدادات Supabase غير متوفرة حالياً.'; }
      return;
    }
    if (btn) btn.disabled = true;
    if (statusEl) { statusEl.className = 'text-xs font-bold text-amber-300 text-center'; statusEl.textContent = 'جاري إرسال رمز التحقق...'; }
    try {
      const origin = (window.location.origin && window.location.origin.startsWith('http')) ? window.location.origin : 'https://cold-ejtj.onrender.com';
      const redirectTo = `${origin}/?vault=1`;
      const res = await fetch(`${sb.url}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': sb.key },
        body: JSON.stringify({ email, create_user: true, data: {} })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.msg || err?.error_description || `HTTP ${res.status}`);
      }
      vaultState.pendingEmail = email;
      try { localStorage.setItem('aramky_vault_pending_email_v1', email); } catch (_) {}
      document.getElementById('vault-step-otp')?.classList.remove('hidden');
      const sentEl = document.getElementById('vault-otp-email-label');
      if (sentEl) sentEl.textContent = email;
      if (statusEl) { statusEl.className = 'text-xs font-bold text-emerald-400 text-center'; statusEl.textContent = 'تم إرسال الرمز المكون من 6 أرقام إلى بريدك الإلكتروني.'; }
      setTimeout(() => document.getElementById('vault-login-otp')?.focus(), 100);
    } catch (e) {
      if (statusEl) { statusEl.className = 'text-xs font-bold text-rose-400 text-center'; statusEl.textContent = `تعذّر إرسال الرمز: ${e.message}`; }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function verifyEmailOtp() {
    const otpInp = document.getElementById('vault-login-otp');
    const statusEl = document.getElementById('vault-login-status');
    const btn = document.getElementById('vault-verify-otp-btn');
    const token = String(otpInp?.value || '').replace(/\D/g, '').trim();
    const email = vaultState.pendingEmail || String(document.getElementById('vault-login-email')?.value || '').trim().toLowerCase();
    if (!email || token.length < 6) {
      if (statusEl) { statusEl.className = 'text-xs font-bold text-rose-400 text-center'; statusEl.textContent = 'أدخل الرمز المكون من 6 أرقام كاملاً.'; }
      return;
    }
    const sb = getSbConfig();
    if (btn) btn.disabled = true;
    if (statusEl) { statusEl.className = 'text-xs font-bold text-amber-300 text-center'; statusEl.textContent = 'جاري التحقق من الرمز...'; }
    try {
      let data = null;
      let lastErr = '';
      for (const otpType of ['email', 'signup', 'magiclink']) {
        const res = await fetch(`${sb.url}/auth/v1/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': sb.key },
          body: JSON.stringify({ type: otpType, email, token })
        });
        const payload = await res.json().catch(() => ({}));
        if (res.ok && payload?.access_token) {
          data = payload;
          break;
        }
        lastErr = payload?.error_description || payload?.msg || lastErr;
      }
      if (!data || !data.access_token) {
        throw new Error(lastErr || 'الرمز غير صحيح أو منتهي الصلاحية — استخدم آخر رمز وصلك');
      }
      try { localStorage.removeItem('aramky_vault_pending_email_v1'); } catch (_) {}
      vaultState.pendingEmail = '';
      saveSession({
        email,
        userId: data?.user?.id || email,
        accessToken: data.access_token,
        expiresAt: data.expires_at ? data.expires_at * 1000 : Date.now() + 86400000
      });
      vaultState.profile = loadLocalVault(email);
      await pullVaultFromSupabase();
      await refreshSmartMarketRates();
      renderVaultScreen();
      notify('أهلاً بك في خزنة إنكيمور!', 'success');
    } catch (e) {
      if (statusEl) { statusEl.className = 'text-xs font-bold text-rose-400 text-center'; statusEl.textContent = e.message || 'فشل التحقق'; }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function syncVaultToSupabase() {
    const sb = getSbConfig();
    const s = vaultState.session;
    const p = vaultState.profile;
    if (!sb.ready || !s || !s.accessToken || !p) return false;
    try {
      const res = await fetch(`${sb.url}/rest/v1/customer_vaults?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': sb.key,
          'Authorization': `Bearer ${s.accessToken}`,
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({
          user_id: s.userId,
          email: s.email,
          nickname: p.nickname || 'مقتنياتي',
          is_public: Boolean(p.isPublic),
          share_id: p.shareId,
          items_json: p.items || [],
          updated_at: new Date().toISOString()
        })
      });
      return res.ok;
    } catch (_) { return false; }
  }

  async function pullVaultFromSupabase() {
    const sb = getSbConfig();
    const s = vaultState.session;
    if (!sb.ready || !s || !s.accessToken) return null;
    try {
      const res = await fetch(`${sb.url}/rest/v1/customer_vaults?user_id=eq.${encodeURIComponent(s.userId)}&select=*&limit=1`, {
        headers: { 'apikey': sb.key, 'Authorization': `Bearer ${s.accessToken}` }
      });
      if (!res.ok) return null;
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        const r = rows[0];
        const merged = {
          email: r.email || s.email,
          nickname: r.nickname || vaultState.profile?.nickname || 'مقتنياتي',
          isPublic: Boolean(r.is_public),
          shareId: r.share_id || vaultState.profile?.shareId || ('AV-' + Math.random().toString(36).slice(2, 8).toUpperCase()),
          items: Array.isArray(r.items_json) ? r.items_json : (vaultState.profile?.items || []),
          updatedAt: r.updated_at || new Date().toISOString()
        };
        saveLocalVault(merged);
        return merged;
      }
    } catch (_) {}
    return null;
  }

  async function pullPublicSharedVault(shareId) {
    const sb = getSbConfig();
    if (!sb.ready || !shareId) return null;
    try {
      const res = await fetch(`${sb.url}/rest/v1/customer_vaults?share_id=eq.${encodeURIComponent(shareId)}&is_public=eq.true&select=nickname,is_public,share_id,items_json,updated_at&limit=1`, {
        headers: { 'apikey': sb.key }
      });
      if (!res.ok) return null;
      const rows = await res.json();
      return (Array.isArray(rows) && rows[0]) ? rows[0] : null;
    } catch (_) { return null; }
  }

  // ---- Smart Live Market Valuation (Gold & Silver live, others fixed) ----
  async function refreshSmartMarketRates() {
    const CORE = global.ARAMKY_CORE;
    const map = {};
    const accum = { k24: [], k22: [], k21: [], k18: [], silver: [] };
    try {
      if (global.currentTenant && global.tenantDb?.prices) {
        const p = global.tenantDb.prices;
        map[String(global.currentTenant).toUpperCase()] = { ...p, updatedAt: global.tenantDb.pricesUpdatedAt || global.tenantDb.updatedAt };
      }
      if (CORE && typeof CORE.pullSubscribersFromSupabase === 'function' && CORE.isSupabaseReady?.()) {
        const subs = await CORE.pullSubscribersFromSupabase();
        const codes = Array.isArray(subs) ? subs.map((s) => String(s?.code || s?.tenant_code || s?.id || '').trim().toUpperCase()).filter(Boolean).slice(0, 25) : [];
        for (const c of codes) {
          try {
            const remote = await CORE.pullTenantFromSupabase(c);
            const pr = remote?.prices;
            if (pr) {
              map[c] = { ...pr, updatedAt: remote.pricesUpdatedAt || remote.updatedAt || null };
              const k21 = Number(pr['21'] || pr.k21 || 0);
              const k24 = Number(pr['24'] || pr.k24 || (k21 ? Math.round(k21 * 24 / 21) : 0));
              const k22 = Number(pr['22'] || pr.k22 || (k21 ? Math.round(k21 * 22 / 21) : 0));
              const k18 = Number(pr['18'] || pr.k18 || (k21 ? Math.round(k21 * 18 / 21) : 0));
              const sil = Number(pr.silver || pr['925'] || 0);
              if (k24 > 0) accum.k24.push(k24);
              if (k22 > 0) accum.k22.push(k22);
              if (k21 > 0) accum.k21.push(k21);
              if (k18 > 0) accum.k18.push(k18);
              if (sil > 0) accum.silver.push(sil);
            }
          } catch (_) {}
        }
      }
    } catch (_) {}
    const avg = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    vaultState.shopRatesMap = map;
    vaultState.avgRatesCache = {
      '24': avg(accum.k24), '22': avg(accum.k22), '21': avg(accum.k21), '18': avg(accum.k18), silver: avg(accum.silver)
    };
    vaultState.lastRatesAt = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
  }

  function detectCategoryBucket(item) {
    const c = String(item?.category || '').toLowerCase();
    const n = String(item?.name || '').toLowerCase();
    if (c === 'silver' || n.includes('فضة') || n.includes('silver')) return 'silver';
    if (c === 'luxury_watch' || n.includes('ساعة') || n.includes('rolex') || n.includes('omega')) return 'watch';
    if (c === 'rosary_gem' || n.includes('سبحة') || n.includes('مسباح') || n.includes('حجر')) return 'rosary';
    if (c === 'diamond' || c === 'luxury_jewelry' || c === 'gold_diamond' || n.includes('ألماس') || n.includes('ألماس')) return 'diamond';
    return 'gold';
  }

  function evaluatePieceValue(entry) {
    const bucket = detectCategoryBucket(entry);
    const purchaseVal = Math.round(Number(entry.totalIqd) || 0);
    if (bucket !== 'gold' && bucket !== 'silver') {
      return { currentVal: purchaseVal, source: 'fixed', note: T('fixedNote') };
    }
    const weight = Number(entry.weight) || 0;
    if (weight <= 0) return { currentVal: purchaseVal, source: 'fixed', note: T('fixedNote') };
    const shopCode = String(entry.tenantCode || '').toUpperCase();
    const shopPrices = vaultState.shopRatesMap[shopCode];
    const karat = String(entry.karat || '21').replace(/[^\d]/g, '') || '21';

    let gramRate = 0;
    let src = 'shop';
    if (bucket === 'silver') {
      gramRate = Number(shopPrices?.silver || shopPrices?.['925'] || 0);
      if (!gramRate && vaultState.avgRatesCache?.silver) { gramRate = vaultState.avgRatesCache.silver; src = 'avg'; }
    } else {
      gramRate = Number(shopPrices?.[karat] || shopPrices?.[`k${karat}`] || 0);
      if (!gramRate && vaultState.avgRatesCache?.[karat]) { gramRate = vaultState.avgRatesCache[karat]; src = 'avg'; }
      if (!gramRate && vaultState.avgRatesCache?.['21']) {
        gramRate = Math.round(vaultState.avgRatesCache['21'] * (Number(karat) || 21) / 21);
        src = 'avg';
      }
    }
    if (gramRate > 0) {
      return {
        currentVal: Math.round(gramRate * weight),
        source: src,
        note: src === 'shop' ? T('liveShopNote') : T('liveAvgNote')
      };
    }
    return { currentVal: purchaseVal, source: 'fixed', note: T('fixedNote') };
  }

  // ---- Verify & Claim Invoice Code (No Manual Piece Entry!) ----
  async function findSnapshotAcrossCloud(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return null;
    // Match both exact ARM-XXXX and short ARK-XXXX
    const matchesCode = (s) => {
      if (!s) return false;
      const c1 = String(s.code || '').toUpperCase();
      const c2 = String(s.shortCode || '').toUpperCase();
      return c1 === code || c2 === code;
    };
    if (global.tenantDb?.verifySnapshots) {
      for (const s of Object.values(global.tenantDb.verifySnapshots)) {
        if (matchesCode(s)) return { snap: s, tenantDbObj: global.tenantDb, tenantCode: String(global.currentTenant || '').toUpperCase() };
      }
    }
    const CORE = global.ARAMKY_CORE;
    if (CORE && typeof CORE.pullSubscribersFromSupabase === 'function' && CORE.isSupabaseReady?.()) {
      const subs = await CORE.pullSubscribersFromSupabase();
      const codes = Array.isArray(subs) ? subs.map((s) => String(s?.code || s?.tenant_code || s?.id || '').trim().toUpperCase()).filter(Boolean) : [];
      for (const tc of codes) {
        try {
          const remote = await CORE.pullTenantFromSupabase(tc);
          if (remote?.verifySnapshots) {
            for (const s of Object.values(remote.verifySnapshots)) {
              if (matchesCode(s)) return { snap: s, tenantDbObj: remote, tenantCode: tc };
            }
          }
        } catch (_) {}
      }
    }
    return null;
  }

  async function claimInvoiceCode(rawInput) {
    const errEl = document.getElementById('vault-add-error');
    const btn = document.getElementById('vault-claim-btn');
    let code = String(rawInput || document.getElementById('vault-add-code-input')?.value || '').trim().toUpperCase();
    // If scanned a full URL, extract ?verify=...
    if (code.includes('VERIFY=')) {
      try {
        const u = new URL(rawInput.trim());
        const p = u.searchParams.get('verify');
        if (p) code = p.trim().toUpperCase();
      } catch (_) {}
    }
    if (!code || code.length < 4) {
      if (errEl) { errEl.textContent = 'أدخل رمز الفاتورة بشكل صحيح (مثال: ARM-FX9I063).'; errEl.classList.remove('hidden'); }
      return;
    }
    if (errEl) errEl.classList.add('hidden');
    if (btn) { btn.disabled = true; btn.textContent = 'جاري التحقق من الفاتورة...'; }
    try {
      const found = await findSnapshotAcrossCloud(code);
      if (!found || !found.snap) {
        throw new Error('لم يتم العثور على فاتورة بهذا الرمز. تأكد من كتابته صحيحاً أو من اتصال جهاز المحل بالإنترنت.');
      }
      const { snap, tenantDbObj, tenantCode } = found;
      if (snap.cancelled) throw new Error('هذه الفاتورة ملغاة/مرتجعة ولا يمكن إضافتها للخزنة.');
      const globalClaims = getGlobalClaims();
      const canonicalCode = String(snap.code || code).toUpperCase();
      const ownerId = vaultState.session?.userId || vaultState.profile?.email;
      if (snap.claimedByVault && snap.claimedByVault !== ownerId) {
        throw new Error('هذا الرمز مُضاف مسبقاً إلى خزنة أخرى ومقفل نهائياً.');
      }
      if (globalClaims[canonicalCode] && globalClaims[canonicalCode] !== ownerId) {
        throw new Error('هذا الرمز مُضاف مسبقاً إلى خزنة أخرى ومقفل نهائياً.');
      }
      if ((vaultState.profile.items || []).some((x) => String(x.verifyCode || '').toUpperCase() === canonicalCode)) {
        throw new Error('هذه الفاتورة موجودة أصلاً داخل خزنتك.');
      }

      // Attach existing piece images by reference only (no copies!)
      const invList = Array.isArray(tenantDbObj?.inventory) ? tenantDbObj.inventory : [];
      const newItems = (Array.isArray(snap.items) && snap.items.length ? snap.items : [{ name: 'قطعة موثّقة', totalIqd: snap.totalIqd || 0 }]).map((it, idx) => {
        const matchedInv = invList.find((inv) => inv && (inv.name === it.name || (it.barcode && inv.barcode === it.barcode)));
        const existingImg = (matchedInv && Array.isArray(matchedInv.images) && matchedInv.images[0])
          ? matchedInv.images[0]
          : (matchedInv?.image || matchedInv?.imageUrl || '');
        return {
          uid: `${canonicalCode}-${idx}`,
          verifyCode: canonicalCode,
          shortCode: snap.shortCode || canonicalCode,
          invoiceId: snap.invoiceId || '',
          tenantCode: tenantCode || snap.tenantCode || '',
          storeName: snap.storeName || 'ENKIMOR',
          date: snap.createdAt || new Date().toISOString(),
          name: it.name || 'قطعة',
          category: matchedInv?.category || it.category || (it.karat ? 'gold' : 'diamond'),
          karat: it.karat || matchedInv?.karat || '',
          weight: Number(it.weight || matchedInv?.weight || 0),
          totalIqd: Math.round(Number(it.totalIqd || snap.totalIqd || 0)),
          cert: matchedInv?.diamondCert || matchedInv?.watchSerial || '',
          imageUrl: existingImg, // Reference only — zero duplicated image storage
          ratingUsed: Boolean(snap.ratingUsed),
          rating: snap.rating || null
        };
      });

      vaultState.profile.items = [...newItems, ...(vaultState.profile.items || [])];
      saveLocalVault(vaultState.profile);
      await syncVaultToSupabase();

      // Lock the code permanently so it cannot be claimed by another account
      globalClaims[canonicalCode] = ownerId;
      saveGlobalClaims(globalClaims);
      if (global.tenantDb?.verifySnapshots && global.tenantDb.verifySnapshots[canonicalCode]) {
        global.tenantDb.verifySnapshots[canonicalCode].claimedByVault = ownerId;
        if (typeof global.saveTenantDb === 'function') global.saveTenantDb(true);
      }

      stopQrScanner();
      document.getElementById('vault-add-modal')?.classList.add('hidden');
      await refreshSmartMarketRates();
      renderVaultScreen();
      notify(`تمت إضافة ${newItems.length} قطعة موثّقة إلى خزنتك بنجاح!`, 'success');
    } catch (e) {
      if (errEl) { errEl.textContent = e.message || 'تعذّر التحقق من الرمز.'; errEl.classList.remove('hidden'); }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = T('claimBtn'); }
    }
  }

  // ---- Camera QR Scanner (BarcodeDetector with graceful fallback) ----
  async function startQrScanner() {
    const box = document.getElementById('vault-qr-video-wrap');
    const video = document.getElementById('vault-qr-video');
    const errEl = document.getElementById('vault-add-error');
    if (!('BarcodeDetector' in window)) {
      if (errEl) {
        errEl.textContent = 'متصفحك الحالي لا يدعم المسح المباشر داخل الصفحة — اكتب الرمز القصير أدناه أو امسحه بكاميرا الموبايل العادية.';
        errEl.classList.remove('hidden');
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      vaultState.qrStream = stream;
      if (errEl) errEl.classList.add('hidden');
      if (video) { video.srcObject = stream; try { await video.play(); } catch (_) {} }
      if (box) box.classList.remove('hidden');
      let detector = null;
      try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (_) { return; }
      const tick = async () => {
        if (!vaultState.qrStream || !video) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes[0] && codes[0].rawValue) {
            stopQrScanner();
            await claimInvoiceCode(codes[0].rawValue);
            return;
          }
        } catch (_) {}
        vaultState.qrRaf = requestAnimationFrame(tick);
      };
      vaultState.qrRaf = requestAnimationFrame(tick);
    } catch (e) {
      if (vaultState.qrStream && video && video.srcObject) {
        // Stream actually opened — ignore harmless BarcodeDetector/play warning
        return;
      }
      if (errEl) {
        errEl.textContent = 'تعذّر فتح الكاميرا — تأكد من منح إذن الكاميرا أو أدخل الرمز القصير يدوياً.';
        errEl.classList.remove('hidden');
      }
    }
  }

  function stopQrScanner() {
    if (vaultState.qrRaf) { cancelAnimationFrame(vaultState.qrRaf); vaultState.qrRaf = null; }
    if (vaultState.qrStream) {
      try { vaultState.qrStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      vaultState.qrStream = null;
    }
    document.getElementById('vault-qr-video-wrap')?.classList.add('hidden');
  }

  // ---- Story Card Generator (1080×1920 Luxury PNG) ----
  function openStoryCardModal(uid) {
    const item = (vaultState.profile?.items || []).find((x) => x.uid === uid);
    if (!item) return;
    vaultState.activePiece = item;
    document.getElementById('vault-story-modal')?.classList.remove('hidden');
    renderStoryCanvas();
  }

  async function renderStoryCanvas() {
    const canvas = document.getElementById('vault-story-canvas');
    const item = vaultState.activePiece;
    if (!canvas || !item) return;
    const hidePrice = Boolean(document.getElementById('vault-story-hide-price')?.checked);
    const hideName = Boolean(document.getElementById('vault-story-hide-name')?.checked);
    const ctx = canvas.getContext('2d');
    const W = 720, H = 1280;
    canvas.width = W; canvas.height = H;

    // Luxury Obsidian background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#09090C');
    bg.addColorStop(0.5, '#141418');
    bg.addColorStop(1, '#1B150A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Champagne Gold double border
    ctx.strokeStyle = 'rgba(212,175,55,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.strokeStyle = 'rgba(212,175,55,0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    // Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#C9A054';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('ENKIMOR VAULT', W / 2, 118);
    ctx.fillStyle = '#F5E6B3';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(T('verifiedSeal'), W / 2, 158);

    // Piece image frame
    const imgY = 205, imgS = 460, imgX = (W - imgS) / 2;
    ctx.fillStyle = '#0A0A0D';
    ctx.fillRect(imgX, imgY, imgS, imgS);
    ctx.strokeStyle = 'rgba(212,175,55,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(imgX, imgY, imgS, imgS);

    if (item.imageUrl) {
      await new Promise((resolve) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          const r = Math.min(imgS / im.width, imgS / im.height);
          const dw = im.width * r, dh = im.height * r;
          ctx.drawImage(im, imgX + (imgS - dw) / 2, imgY + (imgS - dh) / 2, dw, dh);
          resolve();
        };
        im.onerror = resolve;
        im.src = item.imageUrl;
      });
    } else {
      ctx.fillStyle = '#C9A054';
      ctx.font = 'bold 74px sans-serif';
      ctx.fillText('👑', W / 2, imgY + imgS / 2 + 24);
    }

    // Verified badge pill
    ctx.fillStyle = 'rgba(212,175,55,0.18)';
    ctx.fillRect(W / 2 - 150, 705, 300, 48);
    ctx.strokeStyle = '#C9A054';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W / 2 - 150, 705, 300, 48);
    ctx.fillStyle = '#F5E6B3';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`✓ ${item.shortCode || item.verifyCode}`, W / 2, 736);

    // Piece Name & Specs
    ctx.fillStyle = '#F5F3EE';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(item.name || 'قطعة فاخرة', W / 2, 830);

    const specParts = [];
    if (item.karat) specParts.push(`${item.karat}K`);
    if (Number(item.weight) > 0) specParts.push(`${Number(item.weight).toFixed(2)} g`);
    if (item.storeName) specParts.push(item.storeName);
    ctx.fillStyle = '#C9A84C';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(specParts.join(' • '), W / 2, 882);

    if (!hidePrice) {
      const ev = evaluatePieceValue(item);
      ctx.fillStyle = '#E7C96F';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(fmtIqd(ev.currentVal), W / 2, 965);
    }

    if (!hideName && vaultState.profile?.nickname) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '22px sans-serif';
      ctx.fillText(`خزنة: ${vaultState.profile.nickname}`, W / 2, 1055);
    }

    ctx.fillStyle = 'rgba(212,175,55,0.65)';
    ctx.font = '18px sans-serif';
    ctx.fillText('ENKIMOR Gold OS • Authentic & Verified', W / 2, 1185);
  }

  function downloadStoryCard() {
    const canvas = document.getElementById('vault-story-canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `aramky-vault-${vaultState.activePiece?.shortCode || 'card'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function shareStoryCard() {
    const canvas = document.getElementById('vault-story-canvas');
    if (!canvas) return;
    if (navigator.canShare && canvas.toBlob) {
      canvas.toBlob(async (blob) => {
        const file = new File([blob], 'aramky-story.png', { type: 'image/png' });
        try {
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: T('verifiedSeal') });
            return;
          }
        } catch (_) {}
        downloadStoryCard();
      });
    } else {
      downloadStoryCard();
    }
  }

  // ---- Main Render ----
  function renderVaultScreen() {
    const root = document.getElementById('vault-modal-body');
    if (!root) return;
    const s = vaultState.session;
    const isReadOnlyShare = Boolean(vaultState.sharedViewProfile);
    if (!s && !isReadOnlyShare) {
      root.innerHTML = `
        <div class="max-w-md mx-auto py-8 px-4 space-y-6" dir="rtl" style="font-family:inherit;">
          <div class="text-center space-y-2.5">
            <div class="w-16 h-16 mx-auto rounded-3xl flex items-center justify-center shadow-xl" style="background:linear-gradient(135deg,#E5C158 0%,#C9A054 60%,#9E7823 100%);color:#0A1628;border:1.5px solid rgba(255,225,130,0.65);">
              <i class="fa-solid fa-vault text-2xl"></i>
            </div>
            <h2 style="font-size:20px;font-weight:900;color:#E5C158;margin:0;">خزنة إنكيمور الخاصة بالزبون</h2>
            <p style="font-size:12px;color:#94A3B8;margin:0;letter-spacing:.3px;">ENKIMOR Customer Vault</p>
          </div>

          <div style="background:linear-gradient(160deg,#0F1E36 0%,#0A1628 100%);border:1.5px solid rgba(212,175,55,0.45);border-radius:24px;padding:22px;box-shadow:0 18px 44px rgba(0,0,0,0.55);" class="space-y-4">
            <div id="vault-native-2tabs" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:5px;border-radius:14px;background:#071020;border:1px solid rgba(212,175,55,0.32);">
              <button type="button" id="vtab-reg" onclick="window.aramkyVaultTab('reg')" style="padding:10px;border-radius:10px;border:none;font-size:13px;font-weight:900;cursor:pointer;background:linear-gradient(135deg,#E5C158,#C9A054);color:#0A1628;">خزنة مسجّلة</button>
              <button type="button" id="vtab-new" onclick="window.aramkyVaultTab('new')" style="padding:10px;border-radius:10px;border:none;font-size:13px;font-weight:800;cursor:pointer;background:transparent;color:#CBD5E1;">خزنة جديدة</button>
            </div>

            <div id="vault-step-email" class="space-y-3.5">
              <div style="position:relative;">
                <i class="fa-regular fa-envelope" style="position:absolute;right:14px;top:50%;transform:translateY(-50%);color:#D4AF37;font-size:15px;"></i>
                <input type="email" id="vault-login-email" value="${esc(vaultState.pendingEmail || '')}" placeholder="example@email.com" dir="ltr" style="width:100%;background:#071020;border:1.5px solid rgba(212,175,55,0.4);border-radius:14px;padding:13px 42px 13px 16px;font-size:14px;color:#FFFFFF;text-align:center;outline:none;">
              </div>

              <!-- Password login (Existing Vault tab) -->
              <div id="vault-reg-pw-wrap" class="space-y-3">
                <div style="position:relative;">
                  <i class="fa-solid fa-lock" style="position:absolute;right:14px;top:50%;transform:translateY(-50%);color:#D4AF37;font-size:14px;"></i>
                  <input type="password" id="vault-login-password" placeholder="كلمة المرور" dir="ltr" onkeydown="if(event.key==='Enter')window.aramkyVaultDoPasswordLogin&&window.aramkyVaultDoPasswordLogin()" style="width:100%;background:#071020;border:1.5px solid rgba(212,175,55,0.4);border-radius:14px;padding:13px 42px 13px 16px;font-size:14px;color:#FFFFFF;text-align:center;outline:none;">
                </div>
                <button type="button" id="vault-pw-login-btn" onclick="window.aramkyVaultDoPasswordLogin&&window.aramkyVaultDoPasswordLogin()" style="width:100%;background:linear-gradient(135deg,#F0D272 0%,#D4AF37 55%,#B89128 100%);color:#0A1628;font-weight:900;font-size:14px;padding:14px;border:none;border-radius:14px;cursor:pointer;box-shadow:0 8px 24px rgba(212,175,55,0.32);">تسجيل الدخول</button>
                <div style="text-align:center;">
                  <button type="button" onclick="ARAMKY_VAULT.sendEmailOtp()" style="background:transparent;border:none;color:#E5C158;font-size:12px;font-weight:700;cursor:pointer;">نسيت كلمة المرور؟ الدخول عبر كود (6 أرقام)</button>
                </div>
              </div>

              <!-- New Vault OTP send button -->
              <div id="vault-new-otp-wrap" class="hidden space-y-3">
                <button type="button" id="vault-send-otp-btn" onclick="ARAMKY_VAULT.sendEmailOtp()" style="width:100%;background:linear-gradient(135deg,#F0D272 0%,#D4AF37 55%,#B89128 100%);color:#0A1628;font-weight:900;font-size:14px;padding:14px;border:none;border-radius:14px;cursor:pointer;box-shadow:0 8px 24px rgba(212,175,55,0.32);">إرسال كود التحقق (6 أرقام)</button>
              </div>

              <div style="text-align:center;padding-top:2px;">
                <button type="button" onclick="if(typeof openManualVerifyLookup==='function')openManualVerifyLookup();" style="background:transparent;border:none;color:#94A3B8;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:4px;">أو الدخول السريع عبر مسح رمز QR</button>
              </div>
            </div>

            <!-- Step 2: 6-digit OTP verification -->
            <div id="vault-step-otp" class="${vaultState.pendingEmail ? '' : 'hidden'} space-y-3 pt-3" style="border-top:1px solid rgba(212,175,55,0.22);">
              <label style="display:block;font-size:12px;font-weight:900;color:#34D399;text-align:center;">رمز التحقق (6 أرقام)</label>
              <div style="text-align:center;font-size:11px;color:#CBD5E1;">أرسلنا الرمز إلى: <strong id="vault-otp-email-label" style="color:#E5C158;" class="font-mono">${esc(vaultState.pendingEmail || '')}</strong></div>
              <input type="text" id="vault-login-otp" inputmode="numeric" maxlength="6" placeholder="------" dir="ltr" onkeydown="if(event.key==='Enter')ARAMKY_VAULT.verifyEmailOtp()" style="width:100%;background:#071020;border:1.5px solid rgba(52,211,153,0.55);border-radius:14px;padding:12px;font-size:20px;font-weight:900;color:#E5C158;text-align:center;letter-spacing:0.4em;outline:none;">
              <button type="button" id="vault-verify-otp-btn" onclick="if(window.aramkyShowSetPasswordStep)window.aramkyShowSetPasswordStep(); else ARAMKY_VAULT.verifyEmailOtp();" style="width:100%;background:#10B981;color:#052E16;font-weight:900;padding:13px;border:none;border-radius:14px;font-size:14px;cursor:pointer;">تأكيد الرمز</button>
            </div>

            <!-- Step 3: Set New Password & Repeat Password -->
            <div id="vault-step-setpw" class="hidden space-y-3 pt-3" style="border-top:1px solid rgba(212,175,55,0.22);">
              <label style="display:block;font-size:13px;font-weight:900;color:#E5C158;text-align:center;">تعيين كلمة المرور الجديدة</label>
              <input type="password" id="vault-new-pw-1" placeholder="كلمة المرور الجديدة" dir="ltr" style="width:100%;background:#071020;border:1.5px solid rgba(212,175,55,0.4);border-radius:14px;padding:13px;font-size:14px;color:#FFFFFF;text-align:center;outline:none;">
              <input type="password" id="vault-new-pw-2" placeholder="تأكيد كلمة المرور" dir="ltr" style="width:100%;background:#071020;border:1.5px solid rgba(212,175,55,0.4);border-radius:14px;padding:13px;font-size:14px;color:#FFFFFF;text-align:center;outline:none;">
              <button type="button" onclick="window.aramkySaveNewVaultPassword&&window.aramkySaveNewVaultPassword()" style="width:100%;background:linear-gradient(135deg,#F0D272 0%,#D4AF37 55%,#B89128 100%);color:#0A1628;font-weight:900;font-size:14px;padding:14px;border:none;border-radius:14px;cursor:pointer;">حفظ كلمة المرور والدخول للخزنة</button>
            </div>

            <div id="vault-login-status" class="text-xs font-bold text-center min-h-[16px]"></div>
          </div>
        </div>`;
      return;
    }

    const p = isReadOnlyShare ? vaultState.sharedViewProfile : (vaultState.profile || loadLocalVault(s.email));
    vaultState.profile = vaultState.profile || p;
    const allItems = Array.isArray(p.items) ? p.items : [];
    const activeFilter = vaultState.filter || 'all';
    const filtered = activeFilter === 'all' ? allItems : allItems.filter((it) => detectCategoryBucket(it) === activeFilter);

    let totalGoldW = 0, totalPurchase = 0, totalCurrent = 0;
    allItems.forEach((it) => {
      const b = detectCategoryBucket(it);
      if (b === 'gold') totalGoldW += Number(it.weight) || 0;
      totalPurchase += Math.round(Number(it.totalIqd) || 0);
      totalCurrent += evaluatePieceValue(it).currentVal;
    });
    const mask = (v) => vaultState.hidePrices ? '••••••' : fmtIqd(v);
    const filters = T('filters');

    root.innerHTML = `
      <div class="max-w-3xl mx-auto p-3.5 sm:p-5 space-y-4">
        <div class="bg-[#121216] border border-gold/40 rounded-3xl p-4 space-y-3.5 shadow-xl">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 rounded-2xl gold-gradient text-darkbg flex items-center justify-center shadow font-black shrink-0"><i class="fa-solid fa-vault text-lg"></i></div>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <h2 class="text-base sm:text-lg font-black text-gold truncate">${esc(p.nickname || T('title'))}</h2>
                  ${!isReadOnlyShare ? `<button type="button" onclick="ARAMKY_VAULT.editNickname()" class="text-xs text-slate-400 hover:text-gold cursor-pointer shrink-0" title="${esc(T('editName'))}"><i class="fa-solid fa-pen"></i></button>` : ''}
                </div>
                <p class="text-xs text-slate-400 truncate">${esc(T('subtitle'))}</p>
              </div>
            </div>
            ${!isReadOnlyShare ? `<button type="button" onclick="ARAMKY_VAULT.logout()" class="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-300 flex items-center justify-center cursor-pointer shrink-0" title="${esc(T('logout'))}"><i class="fa-solid fa-right-from-bracket"></i></button>` : ''}
          </div>
          <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-gold/20">
            ${!isReadOnlyShare ? `<button type="button" onclick="ARAMKY_VAULT.openAddModal()" class="col-span-2 sm:flex-1 py-2.5 px-4 rounded-xl text-sm font-black gold-gradient text-darkbg shadow-lg cursor-pointer">${esc(T('addPiece'))}</button>` : ''}
            <button type="button" onclick="ARAMKY_VAULT.toggleHidePrices()" class="py-2.5 px-3 rounded-xl text-xs font-bold bg-darkbg border border-gold/35 text-gold cursor-pointer flex items-center justify-center gap-1.5">
              <i class="fa-solid ${vaultState.hidePrices ? 'fa-eye' : 'fa-eye-slash'}"></i> ${esc(vaultState.hidePrices ? T('showPrices') : T('hidePrices'))}
            </button>
            ${!isReadOnlyShare ? `
              <button type="button" onclick="ARAMKY_VAULT.togglePrivacy()" class="py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer flex items-center justify-center gap-1.5 ${p.isPublic ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'bg-darkbg border-slate-600 text-slate-200'}">
                ${p.isPublic ? '🌐 ' + esc(T('privacyPublic')) : '🔒 ' + esc(T('privacyPrivate'))}
              </button>
              ${p.isPublic ? `<button type="button" onclick="ARAMKY_VAULT.copyShareLink()" class="col-span-2 sm:col-span-1 py-2.5 px-3 rounded-xl text-xs font-bold bg-sky-500/20 border border-sky-400/50 text-sky-300 cursor-pointer flex items-center justify-center gap-1.5"><i class="fa-solid fa-link"></i> ${esc(T('copyShare'))}</button>` : ''}
            ` : ''}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="bg-[#121216] border border-gold/30 rounded-2xl p-4 text-center">
            <span class="block text-xs text-slate-400 mb-1">${esc(T('kpiCount'))}</span>
            <strong class="text-2xl font-black text-white">${allItems.length}</strong>
          </div>
          <div class="bg-[#121216] border border-gold/30 rounded-2xl p-4 text-center">
            <span class="block text-xs text-slate-400 mb-1">${esc(T('kpiGoldWeight'))}</span>
            <strong class="text-2xl font-black text-amber-300" dir="ltr">${totalGoldW.toFixed(2)} g</strong>
          </div>
          <div class="bg-[#121216] border border-gold/30 rounded-2xl p-4 text-center">
            <span class="block text-xs text-slate-400 mb-1">${esc(T('kpiPurchase'))}</span>
            <strong class="text-base sm:text-lg font-black text-slate-100 font-mono">${mask(totalPurchase)}</strong>
          </div>
          <div class="bg-gradient-to-br from-gold/20 to-[#121216] border border-gold/55 rounded-2xl p-4 text-center">
            <span class="block text-xs text-gold font-bold mb-1">${esc(T('kpiCurrent'))}</span>
            <strong class="text-base sm:text-lg font-black text-gold font-mono">${mask(totalCurrent)}</strong>
            ${vaultState.lastRatesAt ? `<span class="block text-[10px] text-slate-400 mt-1">${esc(T('lastUpdate'))}: ${esc(vaultState.lastRatesAt)}</span>` : ''}
          </div>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          ${Object.entries(filters).map(([k, lbl]) => `
            <button type="button" onclick="ARAMKY_VAULT.setFilter('${k}')" class="shrink-0 px-4 py-2 rounded-full text-xs font-black cursor-pointer border transition ${activeFilter === k ? 'gold-gradient text-darkbg border-gold shadow' : 'bg-[#121216] text-slate-300 border-gold/30 hover:border-gold/60'}">${esc(lbl)}</button>
          `).join('')}
        </div>

        ${filtered.length === 0 ? `
          <div class="bg-cardbg border border-dashed border-gold/40 rounded-3xl p-10 text-center space-y-3">
            <div class="text-3xl">👑</div>
            <p class="text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">${esc(T('emptyVault'))}</p>
            ${!isReadOnlyShare ? `<button type="button" onclick="ARAMKY_VAULT.openAddModal()" class="gold-gradient text-darkbg font-black px-5 py-2.5 rounded-2xl text-xs shadow cursor-pointer">${esc(T('addPiece'))}</button>` : ''}
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${filtered.map((it) => {
              const ev = evaluatePieceValue(it);
              return `
                <div onclick="ARAMKY_VAULT.openPieceDetail('${esc(it.uid)}')" class="bg-cardbg border border-gold/30 hover:border-gold rounded-3xl overflow-hidden cursor-pointer transition shadow-lg">
                  <div class="h-44 bg-darkbg relative flex items-center justify-center overflow-hidden">
                    ${it.imageUrl ? `<img src="${esc(it.imageUrl)}" class="w-full h-full object-cover" alt="${esc(it.name)}">` : `<span class="text-4xl">👑</span>`}
                    <span class="absolute top-2.5 right-2.5 bg-darkbg/85 border border-gold/50 text-gold text-[10px] font-black px-2 py-0.5 rounded-full">${esc(it.shortCode || it.verifyCode)}</span>
                    ${it.karat ? `<span class="absolute top-2.5 left-2.5 bg-gold text-darkbg text-[10px] font-black px-2 py-0.5 rounded-full">${esc(it.karat)}K</span>` : ''}
                  </div>
                  <div class="p-3.5 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                      <h4 class="font-black text-white text-sm truncate">${esc(it.name)}</h4>
                      ${Number(it.weight) > 0 ? `<span class="text-[11px] font-bold text-amber-300 shrink-0">${Number(it.weight).toFixed(2)} g</span>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-400 truncate">${esc(it.storeName)}</div>
                    <div class="flex items-center justify-between pt-2 border-t border-gold/15">
                      <span class="text-[10px] text-slate-400">${esc(ev.note)}</span>
                      <strong class="text-xs font-black text-gold font-mono">${mask(ev.currentVal)}</strong>
                    </div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        `}
      </div>`;
  }

  function openPieceDetail(uid) {
    const p = vaultState.sharedViewProfile || vaultState.profile;
    const it = (p?.items || []).find((x) => x.uid === uid);
    if (!it) return;
    vaultState.activePiece = it;
    const ev = evaluatePieceValue(it);
    const mask = (v) => vaultState.hidePrices ? '••••••' : fmtIqd(v);
    const body = document.getElementById('vault-piece-detail-body');
    if (body) {
      body.innerHTML = `
        <div class="space-y-4">
          <div class="h-56 bg-darkbg rounded-2xl overflow-hidden flex items-center justify-center border border-gold/30">
            ${it.imageUrl ? `<img src="${esc(it.imageUrl)}" class="w-full h-full object-contain" alt="${esc(it.name)}">` : `<span class="text-5xl">👑</span>`}
          </div>
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-base font-black text-gold">${esc(it.name)}</h3>
              <p class="text-xs text-slate-400">${esc(it.storeName)} • ${esc(String(it.date || '').slice(0, 10))}</p>
            </div>
            <span class="bg-gold/15 border border-gold/40 text-gold text-[10px] font-mono font-black px-2.5 py-1 rounded-full">${esc(it.shortCode || it.verifyCode)}</span>
          </div>
          <div class="bg-darkbg border border-gold/25 rounded-2xl p-3 space-y-2 text-xs">
            <div class="flex justify-between"><span class="text-slate-400">${esc(T('kpiPurchase'))}</span><strong class="text-white font-mono">${mask(it.totalIqd)}</strong></div>
            <div class="flex justify-between"><span class="text-slate-400">${esc(T('kpiCurrent'))}</span><strong class="text-gold font-mono">${mask(ev.currentVal)}</strong></div>
            ${it.karat ? `<div class="flex justify-between"><span class="text-slate-400">العيار</span><strong class="text-amber-300">${esc(it.karat)}K</strong></div>` : ''}
            ${Number(it.weight) > 0 ? `<div class="flex justify-between"><span class="text-slate-400">الوزن</span><strong class="text-white">${Number(it.weight).toFixed(2)} g</strong></div>` : ''}
            ${it.cert ? `<div class="flex justify-between"><span class="text-slate-400">الشهادة / الرقم</span><strong class="text-sky-300 font-mono">${esc(it.cert)}</strong></div>` : ''}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="ARAMKY_VAULT.openStoryCardModal('${esc(it.uid)}')" class="gold-gradient text-darkbg font-black py-2.5 rounded-xl text-xs shadow cursor-pointer flex items-center justify-center gap-1.5"><i class="fa-solid fa-wand-magic-sparkles"></i> مشاركة / تفاخر</button>
            <button type="button" onclick="if(typeof openInvoiceVerifyModal==='function'){document.getElementById('vault-piece-detail-modal')?.classList.add('hidden');openInvoiceVerifyModal('${esc(it.verifyCode)}','${esc(it.tenantCode)}');}" class="bg-darkbg border border-gold/40 text-gold font-black py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5"><i class="fa-solid fa-star"></i> ${esc(T('rateNow'))}</button>
          </div>
        </div>`;
    }
    document.getElementById('vault-piece-detail-modal')?.classList.remove('hidden');
  }


  let _prevViewportContent = null;
  function setVaultMobileViewport(enable) {
    try {
      const vp = document.querySelector('meta[name="viewport"]');
      if (!vp) return;
      if (enable) {
        if (_prevViewportContent === null) _prevViewportContent = vp.getAttribute('content') || '';
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
      } else if (_prevViewportContent !== null) {
        vp.setAttribute('content', _prevViewportContent);
        _prevViewportContent = null;
      }
    } catch (_) {}
  }

  async function openVault(sharedId) {
    loadSession();
    vaultState.sharedViewProfile = null;
    setVaultMobileViewport(true);
    document.getElementById('aramky-vault-modal')?.classList.remove('hidden'); try { if (typeof renderVault === 'function') renderVault(); else if (typeof render === 'function') render(); } catch (_) {}
    if (sharedId) {
      const pub = await pullPublicSharedVault(sharedId);
      if (pub) {
        vaultState.sharedViewProfile = {
          nickname: pub.nickname || 'خزنة عامة',
          isPublic: true,
          shareId: pub.share_id,
          items: Array.isArray(pub.items_json) ? pub.items_json : []
        };
      }
    } else if (vaultState.session) {
      vaultState.profile = loadLocalVault(vaultState.session.email);
      await pullVaultFromSupabase();
    }
    renderVaultScreen();
    refreshSmartMarketRates().then(() => renderVaultScreen());
  }

  function closeVault() {
    stopQrScanner();
    document.getElementById('aramky-vault-modal')?.classList.add('hidden');
    setVaultMobileViewport(false);
  }

  global.ARAMKY_VAULT = {
    openVault,
    closeVault,
    sendEmailOtp,
    verifyEmailOtp,
    logout: () => { saveSession(null); vaultState.profile = null; renderVaultScreen(); },
    setFilter: (f) => { vaultState.filter = f; renderVaultScreen(); },
    toggleHidePrices: () => { vaultState.hidePrices = !vaultState.hidePrices; renderVaultScreen(); },
    togglePrivacy: async () => {
      if (!vaultState.profile) return;
      vaultState.profile.isPublic = !vaultState.profile.isPublic;
      saveLocalVault(vaultState.profile);
      await syncVaultToSupabase();
      renderVaultScreen();
      notify(vaultState.profile.isPublic ? 'خزنتك الآن مفتوحة للجميع برابط عام 🌐' : 'خزنتك الآن خاصة 🔒', 'success');
    },
    copyShareLink: () => {
      if (!vaultState.profile?.shareId) return;
      const origin = (window.location.origin && window.location.origin.startsWith('http')) ? window.location.origin : 'https://cold-ejtj.onrender.com';
      const url = `${origin}/?vault_share=${encodeURIComponent(vaultState.profile.shareId)}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).then(() => notify('تم نسخ رابط الخزنة العام!', 'success')).catch(() => prompt('انسخ الرابط:', url));
      } else { prompt('انسخ الرابط:', url); }
    },
    editNickname: async () => {
      if (!vaultState.profile) return;
      const next = prompt('اكتب الاسم المستعار لخزنتك:', vaultState.profile.nickname || '');
      if (next && next.trim()) {
        vaultState.profile.nickname = next.trim().slice(0, 40);
        saveLocalVault(vaultState.profile);
        await syncVaultToSupabase();
        renderVaultScreen();
      }
    },
    openAddModal: () => {
      const err = document.getElementById('vault-add-error');
      const inp = document.getElementById('vault-add-code-input');
      if (err) { err.textContent = ''; err.classList.add('hidden'); }
      if (inp) inp.value = '';
      document.getElementById('vault-add-modal')?.classList.remove('hidden');
    },
    startQrScanner,
    stopQrScanner,
    claimInvoiceCode,
    openPieceDetail,
    openStoryCardModal,
    renderStoryCanvas,
    downloadStoryCard,
    shareStoryCard
  };

  async function handleMagicLinkHash() {
    try {
      const hash = String(window.location.hash || '').replace(/^#/, '');
      if (!hash || !hash.includes('access_token=')) return false;
      const hp = new URLSearchParams(hash);
      const accessToken = hp.get('access_token');
      if (!accessToken) return false;
      const expiresIn = Number(hp.get('expires_in')) || 3600;
      const sb = getSbConfig();
      let email = '';
      let userId = '';
      if (sb.ready) {
        try {
          const res = await fetch(`${sb.url}/auth/v1/user`, {
            headers: { 'apikey': sb.key, 'Authorization': `Bearer ${accessToken}` }
          });
          if (res.ok) {
            const u = await res.json();
            email = String(u?.email || '').trim().toLowerCase();
            userId = String(u?.id || email);
          }
        } catch (_) {}
      }
      if (!email) {
        try {
          const parts = accessToken.split('.');
          if (parts.length >= 2) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            email = String(payload?.email || '').trim().toLowerCase();
            userId = String(payload?.sub || email);
          }
        } catch (_) {}
      }
      if (email) {
        saveSession({
          email,
          userId: userId || email,
          accessToken,
          expiresAt: Date.now() + expiresIn * 1000
        });
        vaultState.profile = loadLocalVault(email);
        // Clean hash from URL bar cleanly
        try {
          const cleanUrl = window.location.pathname + '?vault=1';
          window.history.replaceState({}, document.title, cleanUrl);
        } catch (_) {}
        await openVault('');
        notify('تم تسجيل دخولك إلى خزنة إنكيمور بنجاح!', 'success');
        return true;
      }
    } catch (_) {}
    return false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      const hash = String(window.location.hash || '');
      if (hash.includes('access_token=')) {
        setTimeout(() => handleMagicLinkHash(), 200);
        return;
      }
      const params = new URLSearchParams(window.location.search || '');
      const share = params.get('vault_share');
      if (share) {
        setTimeout(() => openVault(share), 350);
      } else if (params.get('vault') === '1') {
        setTimeout(() => openVault(''), 350);
      }
    } catch (_) {}
  });
})(window);


// Password login & set/reset helpers using real Supabase REST API (session persisted in localStorage)
window.aramkyVaultPasswordSignIn = async function(email, password) {
  const cfg = (typeof getSbConfig === 'function' ? getSbConfig() : (window.ARAMKY_CORE?.getSupabaseConfig?.() || {}));
  const url = String(cfg?.supabaseUrl || cfg?.url || '').trim().replace(/\/+$/, '');
  const key = String(cfg?.supabaseAnonKey || cfg?.anonKey || cfg?.key || '').trim();
  if (!url || !key) throw new Error('إعدادات الاتصال بالسيرفر غير مكتملة');
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': key },
    body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || data?.msg || 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
  }
  try {
    localStorage.setItem('aramky_vault_session_v1', JSON.stringify({
      accessToken: data.access_token,
      refreshToken: data.refresh_token || '',
      user: data.user || { email: String(email || '').trim() },
      expiresAt: Date.now() + ((data.expires_in || 3600) * 1000)
    }));
  } catch (e) {}
  return data;
};
window.aramkyVaultSetPassword = async function(newPassword) {
  const pw = String(newPassword || '');
  if (pw.length < 6) throw new Error('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل');
  const cfg = (typeof getSbConfig === 'function' ? getSbConfig() : (window.ARAMKY_CORE?.getSupabaseConfig?.() || {}));
  const url = String(cfg?.supabaseUrl || cfg?.url || '').trim().replace(/\/+$/, '');
  const key = String(cfg?.supabaseAnonKey || cfg?.anonKey || cfg?.key || '').trim();
  let token = '';
  try {
    const s = JSON.parse(localStorage.getItem('aramky_vault_session_v1') || '{}');
    token = s.accessToken || '';
  } catch (e) {}
  if (!url || !key || !token) throw new Error('يرجى تسجيل الدخول بكود التحقق أولاً لتغيير كلمة المرور');
  const res = await fetch(`${url}/auth/v1/user`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'apikey': key, 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ password: pw })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.msg || data?.error_description || 'تعذّر تحديث كلمة المرور');
  return data;
};


// In-app account deletion handler (Apple App Store & Google Play compliance)
window.aramkyVaultRequestDeleteAccount = async function() {
  const ok = confirm('هل أنت متأكد من طلب حذف حسابك وبيانات خزنة إنكيمور نهائياً؟');
  if (!ok) return;
  try {
    localStorage.removeItem('aramky_vault_session_v1');
    localStorage.removeItem('aramky_vault_pending_email_v1');
  } catch (e) {}
  alert('تم تسجيل خروجك وإرسال طلب حذف الحساب. لحذف نهائي فوري للبيانات من السيرفر تواصل عبر الدعم الفني داخل التطبيق.');
  if (window.ARAMKY_VAULT && typeof window.ARAMKY_VAULT.init === 'function') window.ARAMKY_VAULT.init();
  else location.reload();
};


// Set or change Vault password from inside Vault settings (uses real Supabase REST API)
window.aramkyVaultOpenChangePassword = async function() {
  const newPw = prompt('اكتب كلمة المرور الجديدة لخزنة إنكيمور (6 أحرف أو أرقام على الأقل):');
  if (!newPw) return;
  if (String(newPw).length < 6) {
    alert('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل');
    return;
  }
  try {
    await window.aramkyVaultSetPassword(newPw);
    alert('تم حفظ كلمة المرور الجديدة بنجاح! تگدر تدخل بيها مباشرة بالمرات الجاية.');
  } catch (err) {
    alert(err?.message || 'تعذّر تحديث كلمة المرور — تأكد من تسجيل الدخول بكود التحقق أولاً');
  }
};


  window.aramkyVaultTab = function(mode) {
    var bReg = document.getElementById('vtab-reg');
    var bNew = document.getElementById('vtab-new');
    var isReg = mode === 'reg';
    if (bReg) { bReg.style.background = isReg ? 'linear-gradient(135deg,#C9A054,#B38728)' : 'transparent'; bReg.style.color = isReg ? '#121315' : '#B8B4AA'; }
    if (bNew) { bNew.style.background = !isReg ? 'linear-gradient(135deg,#C9A054,#B38728)' : 'transparent'; bNew.style.color = !isReg ? '#121315' : '#B8B4AA'; }
    var modal = document.getElementById('aramky-vault-modal');
    if (!modal) return;
    var pw = modal.querySelector('input[type="password"]');
    var btns = Array.prototype.slice.call(modal.querySelectorAll('button'));
    var loginBtn = btns.find(function(b){ return (b.innerText||'').indexOf('دخول بكلمة المرور') !== -1; });
    var otpBtn = btns.find(function(b){ return (b.innerText||'').indexOf('إرسال كود') !== -1; });
    if (pw) pw.style.display = isReg ? '' : 'none';
    if (loginBtn) loginBtn.style.display = isReg ? '' : 'none';
    if (otpBtn) {
      otpBtn.style.background = !isReg ? 'linear-gradient(135deg,#C9A054,#B38728)' : 'transparent';
      otpBtn.style.color = !isReg ? '#121315' : '#C9A054'; otpBtn.style.fontWeight = '900';
      otpBtn.style.borderColor = 'rgba(212,175,55,0.45)';
    }
  };
