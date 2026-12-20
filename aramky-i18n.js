(function (global) {
  'use strict';

  const STORAGE_KEY = 'aramky_lang_v28';
  const SETTINGS_KEY = 'aramky_i18n_settings_v28';
  const PENDING_SYNC_KEY = 'aramky_i18n_pending_sync_v28';

  const DEFAULT_SETTINGS = {
    lang: 'ar',
    printCopies: 1, // 1: فاتورة واحدة | 2: فاتورتين
    mode: 'mark', // 'mark' | 'studio'
    vaultAuditEnabled: true,
    resetConfirmRequired: true,
    adminLockEnabled: false,
    updatedAt: 0,
    synced: true
  };

  const DICT = {
    ar: {
      dir: 'rtl',
      lang: 'ar',
      label: 'العربية (AR)',
      companyShort: 'ARAMKY',
      companyFull: 'أرامكي للحلول الرقمية - فرع نواة الذهب',
      companyTagline: 'ARAMKY | أرامكي للحلول الرقمية - فرع نواة الذهب',
      modeMark: 'وضع Mark',
      modeStudio: 'وضع Studio',
      modeMarkDesc: 'تشغيل سريع للكاشير والأسعار والفواتير اليومية',
      modeStudioDesc: 'تشغيل متكامل للأجهزة والموازين والباركود والعرض',
      storefront: 'المعرض',
      admin: 'لوحة الأدمن 👑',
      switchBtn: 'تبديل الحساب',
      refreshBtn: 'تحديث',
      installBtn: 'تثبيت / APK ⚜️',
      tickerTitle: 'الأسعار:',
      tickerUsd: 'الورقة (100$):',
      tickerM24: 'عيار 24:',
      tickerM22: 'عيار 22:',
      tickerM21: 'عيار 21:',
      tickerM18: 'عيار 18:',
      tickerM9: 'عيار 9:',
      sidebarTitle: 'ARAMKY Gold OS',
      tabDashboard: 'الرئيسية',
      tabPos: 'الكاشير',
      tabScrap: 'شراء كسر',
      tabInventory: 'المخزن',
      tabStoreSettings: 'إعدادات المعرض',
      tabDebts: 'دفتر الديون',
      tabLogs: 'الأرباح والجرد',
      tabSupport: 'الدعم الفني',
      returnLabel: 'إرجاع فاتورة',
      calcLabel: 'حاسبة ARAMKY',
      pricesLabel: 'الأسعار (5)',
      resetLabel: 'تصفير (0)',
      dashCash: 'صندوق الكاش (دينار)',
      dashUsd: 'صندوق الدولار ($)',
      dashZain: 'زين كاش والماستر',
      dashProfit: 'صافي أرباح الصياغة',
      expTitle: 'تسجيل مصروف',
      expSaveBtn: 'تسجيل المصروف',
      debtsTitle: 'دفتر الديون (يطلبهم + ويطلبوني -)',
      debtsSubtitle: 'ARAMKY Gold OS',
      debtsSummaryThem: 'يطلبهم (+)',
      debtsSummaryUs: 'يطلبوك (-)',
      debtsSummaryNet: 'صافي الديون',
      debtsSaveBtn: 'حفظ الحركة 📖',
      lockTitle: 'الاشتراك متوقف!',
      lockDesc: 'اشتراكك متوقف أو منتهي في نظام ARAMKY Gold OS. جميع العمليات مقفلة باستثناء الدعم الفني.',
      lockSupportBtn: 'الدعم الفني 🛟',
      lockSwitchBtn: 'تبديل الحساب 🔄',
      loginTitle: 'ARAMKY Gold OS',
      loginDesc: 'أرامكي للحلول الرقمية - فرع نواة الذهب',
      loginCodeLabel: 'معرف الحساب / الكود',
      loginPhoneLabel: 'رقم الهاتف المرتبط بالحساب',
      loginPassLabel: 'كلمة المرور',
      loginSubmitBtn: 'دخول إلى النظام 🔓',
      settingsTitle: 'إعدادات النظام والطباعة والخزنة',
      printCopiesLabel: 'عدد نسخ الطباعة',
      printSingle: 'فاتورة واحدة (نسخة 1)',
      printDouble: 'فاتورتين (نسختان)',
      printReceiptHeader: 'إيصال نظام أرامكي الذهبي - ARAMKY Gold OS',
      printCopyBadgeSingle: 'نسخة أصلية',
      printCopyBadgeFirst: 'نسخة العميل (1/2)',
      printCopyBadgeSecond: 'نسخة المحل (2/2)',
      vaultTitle: 'إدارة الخزنة والجرد',
      vaultSyncStatusOnline: 'متصل - تمت المزامنة',
      vaultSyncStatusOffline: 'بدون نت - محفوظ محلياً وجاهز للمزامنة',
      vaultResetTitle: 'تصفير العدادات اليومية',
      vaultResetDesc: 'إعادة ضبط العدادات المؤقتة مع الحفاظ على الإعدادات المحلية والديون.',
      vaultResetBtn: 'تصفير الآن',
      vaultResetConfirm: 'هل أنت متأكد من تصفير العدادات اليومية؟',
      adminSectionTitle: 'حقول وإعدادات الأدمن',
      adminCodePlaceholder: 'أدخل كود الاشتراك أو التفعيل',
      adminNotePlaceholder: 'ملاحظة الأدمن للفرع أو الحساب',
      adminStatusPlaceholder: 'حالة الاشتراك (نشط / متوقف / تجريبي)',
      adminSaveBtn: 'حفظ إعدادات الأدمن',
      alertOfflineSaved: 'تم حفظ الإعدادات محلياً (بدون إنترنت) وسيتم مزامنتها تلقائياً عند توفر الاتصال.',
      alertSynced: 'تمت مزامنة الإعدادات واللغة بنجاح.',
      alertResetDone: 'تم تنفيذ التصفير بنجاح.',
      alertModeChanged: 'تم تبديل وضع التشغيل بنجاح.'
    },
    ku: {
      dir: 'rtl',
      lang: 'ku',
      label: 'کوردی (KU)',
      companyShort: 'ARAMKY',
      companyFull: 'ئارامکی بۆ چارەسەرە دیجیتاڵییەکان - لقی ناوەندی زێڕ',
      companyTagline: 'ARAMKY | ئارامکی بۆ چارەسەرە دیجیتاڵییەکان - لقی ناوەندی زێڕ',
      modeMark: 'دۆخی Mark',
      modeStudio: 'دۆخی Studio',
      modeMarkDesc: 'کارپێکردنی خێرا بۆ کاشێر و نرخ و پسوولەی ڕۆژانە',
      modeStudioDesc: 'کارپێکردنی تەواو بۆ ئامێرەکان و تەرازوو و بارکۆد و نمایش',
      storefront: 'پیشانگە',
      admin: 'پانێڵی ئەدمین 👑',
      switchBtn: 'گۆڕینی هەژمار',
      refreshBtn: 'نوێکردنەوە',
      installBtn: 'دامەزراندن / APK ⚜️',
      tickerTitle: 'نرخەکان:',
      tickerUsd: 'وەرەقە (100$):',
      tickerM24: 'عیار 24:',
      tickerM22: 'عیار 22:',
      tickerM21: 'عیار 21:',
      tickerM18: 'عیار 18:',
      tickerM9: 'عیار 9:',
      sidebarTitle: 'ARAMKY Gold OS',
      tabDashboard: 'سەرەکی',
      tabPos: 'کاشێر',
      tabScrap: 'کڕینی زێڕی شکاو',
      tabInventory: 'کۆگا',
      tabStoreSettings: 'ڕێکخستنی پیشانگە',
      tabDebts: 'تۆماری قەرز',
      tabLogs: 'قازانج و هەژماردن',
      tabSupport: 'پشتگیری تەکنیکی',
      returnLabel: 'گەڕاندنەوەی پسوولە',
      calcLabel: 'حاسیبەی ARAMKY',
      pricesLabel: 'نرخەکان (5)',
      resetLabel: 'سفرکردنەوە (0)',
      dashCash: 'سندووقی کاش (دینار)',
      dashUsd: 'سندووقی دۆلار ($)',
      dashZain: 'زەین کاش و ماستەر',
      dashProfit: 'پوختەی قازانجی دارشتن',
      expTitle: 'تۆمارکردنی خەرجی ڕۆژانە',
      expSaveBtn: 'تۆمارکردنی خەرجی',
      debtsTitle: 'تۆماری قەرز (داوایان دەکەین + داوامان دەکەن -)',
      debtsSubtitle: 'ARAMKY Gold OS',
      debtsSummaryThem: 'داوایان دەکەین (+)',
      debtsSummaryUs: 'داوامان دەکەن (-)',
      debtsSummaryNet: 'پوختەی قەرزەکان',
      debtsSaveBtn: 'پاشەکەوتکردنی جووڵە 📖',
      lockTitle: 'بەشداربوون وەستاوە!',
      lockDesc: 'بەشداربوونەکەت لە سیستەمی ARAMKY Gold OS وەستاوە یان بەسەرچووە. هەموو کارەکان قفڵ کراون تەنها پشتگیری تەکنیکی نەبێت.',
      lockSupportBtn: 'پشتگیری تەکنیکی 🛟',
      lockSwitchBtn: 'گۆڕینی هەژمار 🔄',
      loginTitle: 'ARAMKY Gold OS',
      loginDesc: 'ئارامکی بۆ چارەسەرە دیجیتاڵییەکان - لقی ناوەندی زێڕ',
      loginCodeLabel: 'ناسنامەی هەژمار / کۆد',
      loginPhoneLabel: 'ژمارەی مۆبایلی پەیوەست بە هەژمار',
      loginPassLabel: 'وشەی نهێنی',
      loginSubmitBtn: 'چوونە ژوورەوە بۆ سیستەم 🔓',
      settingsTitle: 'ڕێکخستنی سیستەم و چاپ و قاسە',
      printCopiesLabel: 'ژمارەی کۆپییەکانی چاپ',
      printSingle: 'یەک پسوولە (1 کۆپی)',
      printDouble: 'دوو پسوولە (2 کۆپی)',
      printReceiptHeader: 'پسوولەی سیستەمی زێڕی ئارامکی - ARAMKY Gold OS',
      printCopyBadgeSingle: 'کۆپیی ڕەسەن',
      printCopyBadgeFirst: 'کۆپیی کڕیار (1/2)',
      printCopyBadgeSecond: 'کۆپیی دوکان (2/2)',
      vaultTitle: 'بەڕێوەبردنی قاسە و هەژماردن',
      vaultSyncStatusOnline: 'ئۆنلاین - هاوکاتکرا',
      vaultSyncStatusOffline: 'بێ ئینتەرنێت - بە ناوخۆیی پاشەکەوتکراوە و ئامادەی هاوکاتکردنە',
      vaultResetTitle: 'سفرکردنەوەی ژمێرەرە ڕۆژانەکان',
      vaultResetDesc: 'ڕێکخستنەوەی ژمێرەرە کاتییەکان لەگەڵ پاراستنی ڕێکخستنە ناوخۆییەکان و قەرزەکان.',
      vaultResetBtn: 'سفرکردنەوە ئێستا',
      vaultResetConfirm: 'دڵنیایت لە سفرکردنەوەی ژمێرەرە ڕۆژانەکان؟',
      adminSectionTitle: 'خانە و ڕێکخستنەکانی ئەدمین',
      adminCodePlaceholder: 'کۆدی بەشداربوون یان چالاککردن بنووسە',
      adminNotePlaceholder: 'تێبینی ئەدمین بۆ لق یان هەژمار',
      adminStatusPlaceholder: 'دۆخی بەشداربوون (چالاک / ڕاگیراو / تاقیکاری)',
      adminSaveBtn: 'پاشەکەوتکردنی ڕێکخستنەکانی ئەدمین',
      alertOfflineSaved: 'ڕێکخستنەکان بە ناوخۆیی پاشەکەوتکران (بێ ئینتەرنێت) و کاتێک هێڵ هەبێت بە شێوەی خۆکار هاوکات دەکرێن.',
      alertSynced: 'ڕێکخستنەکان و زمان بە سەرکەوتوویی هاوکاتکران.',
      alertResetDone: 'سفرکردنەوە بە سەرکەوتوویی ئەنجامدرا.',
      alertModeChanged: 'دۆخی کارکردن بە سەرکەوتوویی گۆڕدرا.'
    },
    en: {
      dir: 'ltr',
      lang: 'en',
      label: 'English (EN)',
      companyShort: 'ARAMKY',
      companyFull: 'ARAMKY Digital Solutions - Gold Core Branch',
      companyTagline: 'ARAMKY | أرامكي للحلول الرقمية - فرع نواة الذهب',
      modeMark: 'Mark Mode',
      modeStudio: 'Studio Mode',
      modeMarkDesc: 'Fast workflow for POS cashier, rates, and daily invoices',
      modeStudioDesc: 'Full workflow for hardware scales, scanners, barcodes, and display',
      storefront: 'Storefront',
      admin: 'Admin Panel 👑',
      switchBtn: 'Switch Account',
      refreshBtn: 'Refresh',
      installBtn: 'Install / APK ⚜️',
      tickerTitle: 'Rates:',
      tickerUsd: '100$ Bill:',
      tickerM24: '24K:',
      tickerM22: '22K:',
      tickerM21: '21K:',
      tickerM18: '18K:',
      tickerM9: '9K:',
      sidebarTitle: 'ARAMKY Gold OS',
      tabDashboard: 'Dashboard',
      tabPos: 'POS Cashier',
      tabScrap: 'Scrap Gold',
      tabInventory: 'Inventory',
      tabStoreSettings: 'Store Settings',
      tabDebts: 'Debts Ledger',
      tabLogs: 'Profit & Audit',
      tabSupport: 'Support',
      returnLabel: 'Return Invoice',
      calcLabel: 'ARAMKY Calc',
      pricesLabel: 'Prices (5)',
      resetLabel: 'Reset (0)',
      dashCash: 'Cash Vault (IQD)',
      dashUsd: 'USD Vault ($)',
      dashZain: 'ZainCash & Master',
      dashProfit: 'Net Making Profit',
      expTitle: 'Record Expense',
      expSaveBtn: 'Save Expense',
      debtsTitle: 'Debts Ledger (+ / -)',
      debtsSubtitle: 'ARAMKY Gold OS',
      debtsSummaryThem: 'Owed to Us (+)',
      debtsSummaryUs: 'We Owe (-)',
      debtsSummaryNet: 'Net Debts',
      debtsSaveBtn: 'Save Entry 📖',
      lockTitle: 'Subscription Inactive!',
      lockDesc: 'Your subscription in ARAMKY Gold OS is inactive or expired. All actions are locked except Support.',
      lockSupportBtn: 'Technical Support 🛟',
      lockSwitchBtn: 'Switch Account 🔄',
      loginTitle: 'ARAMKY Gold OS',
      loginDesc: 'ARAMKY Digital Solutions - Gold Core Branch',
      loginCodeLabel: 'Account Code',
      loginPhoneLabel: 'Linked Phone Number',
      loginPassLabel: 'Password',
      loginSubmitBtn: 'Sign In 🔓',
      settingsTitle: 'System, Print & Vault Settings',
      printCopiesLabel: 'Print Copies Count',
      printSingle: 'Single Invoice (1 Copy)',
      printDouble: 'Two Invoices (2 Copies)',
      printReceiptHeader: 'ARAMKY Gold OS Receipt',
      printCopyBadgeSingle: 'Original Copy',
      printCopyBadgeFirst: 'Customer Copy (1/2)',
      printCopyBadgeSecond: 'Shop Copy (2/2)',
      vaultTitle: 'Vault & Audit Management',
      vaultSyncStatusOnline: 'Online - Synced',
      vaultSyncStatusOffline: 'Offline - Saved Locally & Queued for Sync',
      vaultResetTitle: 'Reset Daily Counters',
      vaultResetDesc: 'Reset temporary counters while preserving local settings and debt ledgers.',
      vaultResetBtn: 'Reset Now',
      vaultResetConfirm: 'Are you sure you want to reset daily counters?',
      adminSectionTitle: 'Admin Fields & Controls',
      adminCodePlaceholder: 'Enter subscription or activation code',
      adminNotePlaceholder: 'Admin note for branch or account',
      adminStatusPlaceholder: 'Subscription status (Active / Suspended / Trial)',
      adminSaveBtn: 'Save Admin Settings',
      alertOfflineSaved: 'Settings saved locally (offline) and will sync automatically once online.',
      alertSynced: 'Settings and language synced successfully.',
      alertResetDone: 'Reset completed successfully.',
      alertModeChanged: 'Operating mode updated successfully.'
    }
  };

  function safeStorageGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function isOnlineNow() {
    if (global.navigator && typeof global.navigator.onLine === 'boolean') {
      return global.navigator.onLine;
    }
    return true;
  }

  function normalizeLang(lang) {
    const clean = String(lang || '').trim().toLowerCase();
    if (clean === 'ku' || clean === 'ckb' || clean === 'kurdish' || clean === 'کوردی') return 'ku';
    if (clean === 'en' || clean === 'english') return 'en';
    return 'ar';
  }

  function normalizePrintCopies(copies) {
    return Number(copies) === 2 ? 2 : 1;
  }

  function normalizeMode(mode) {
    const clean = String(mode || '').trim().toLowerCase();
    return clean === 'studio' ? 'studio' : 'mark';
  }

  function loadSettings() {
    const langFromDedicatedKey = safeStorageGet(STORAGE_KEY);
    let parsed = {};
    const rawSettings = safeStorageGet(SETTINGS_KEY);
    if (rawSettings) {
      try {
        parsed = JSON.parse(rawSettings) || {};
      } catch (_) {
        parsed = {};
      }
    }

    const resolvedLang = normalizeLang(
      parsed.lang || langFromDedicatedKey || DEFAULT_SETTINGS.lang
    );

    return {
      lang: resolvedLang,
      printCopies: normalizePrintCopies(
        parsed.printCopies !== undefined ? parsed.printCopies : DEFAULT_SETTINGS.printCopies
      ),
      mode: normalizeMode(parsed.mode || DEFAULT_SETTINGS.mode),
      vaultAuditEnabled:
        parsed.vaultAuditEnabled !== undefined
          ? Boolean(parsed.vaultAuditEnabled)
          : DEFAULT_SETTINGS.vaultAuditEnabled,
      resetConfirmRequired:
        parsed.resetConfirmRequired !== undefined
          ? Boolean(parsed.resetConfirmRequired)
          : DEFAULT_SETTINGS.resetConfirmRequired,
      adminLockEnabled:
        parsed.adminLockEnabled !== undefined
          ? Boolean(parsed.adminLockEnabled)
          : DEFAULT_SETTINGS.adminLockEnabled,
      updatedAt: Number(parsed.updatedAt) || 0,
      synced: parsed.synced !== undefined ? Boolean(parsed.synced) : true
    };
  }

  function saveSettings(nextPartial, options) {
    const opts = options || {};
    const current = loadSettings();
    const online = isOnlineNow();
    const shouldMarkPending = !online || opts.forceOffline === true;

    const merged = {
      ...current,
      ...nextPartial,
      lang: normalizeLang(
        nextPartial.lang !== undefined ? nextPartial.lang : current.lang
      ),
      printCopies: normalizePrintCopies(
        nextPartial.printCopies !== undefined ? nextPartial.printCopies : current.printCopies
      ),
      mode: normalizeMode(
        nextPartial.mode !== undefined ? nextPartial.mode : current.mode
      ),
      updatedAt: Date.now(),
      synced: !shouldMarkPending
    };

    safeStorageSet(STORAGE_KEY, merged.lang);
    safeStorageSet(SETTINGS_KEY, JSON.stringify(merged));

    if (shouldMarkPending) {
      safeStorageSet(
        PENDING_SYNC_KEY,
        JSON.stringify({
          pending: true,
          savedAt: merged.updatedAt,
          payload: merged
        })
      );
    } else if (online) {
      safeStorageSet(PENDING_SYNC_KEY, JSON.stringify({ pending: false, syncedAt: Date.now() }));
    }

    dispatchStateEvent('aramky:i18n-settings-changed', {
      settings: merged,
      offline: shouldMarkPending
    });

    return merged;
  }

  function hasPendingSync() {
    const raw = safeStorageGet(PENDING_SYNC_KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.pending);
    } catch (_) {
      return false;
    }
  }

  function syncSettingsNow(remoteUpdater) {
    const current = loadSettings();
    if (!isOnlineNow()) {
      const offlineState = saveSettings(current, { forceOffline: true });
      return Promise.resolve({
        ok: false,
        offline: true,
        pending: true,
        settings: offlineState
      });
    }

    const syncedState = {
      ...current,
      synced: true,
      updatedAt: current.updatedAt || Date.now()
    };

    safeStorageSet(STORAGE_KEY, syncedState.lang);
    safeStorageSet(SETTINGS_KEY, JSON.stringify(syncedState));
    safeStorageSet(
      PENDING_SYNC_KEY,
      JSON.stringify({
        pending: false,
        syncedAt: Date.now()
      })
    );

    const finish = function (finalSettings) {
      applyLanguageToDom(finalSettings.lang);
      dispatchStateEvent('aramky:i18n-synced', { settings: finalSettings });
      return {
        ok: true,
        offline: false,
        pending: false,
        settings: finalSettings
      };
    };

    if (typeof remoteUpdater === 'function') {
      try {
        return Promise.resolve(remoteUpdater(syncedState))
          .then(function (res) {
            const merged =
              res && typeof res === 'object' && res.lang
                ? saveSettings({ ...syncedState, ...res, synced: true })
                : syncedState;
            return finish(merged);
          })
          .catch(function () {
            const queued = saveSettings(syncedState, { forceOffline: true });
            return {
              ok: false,
              offline: true,
              pending: true,
              settings: queued
            };
          });
      } catch (_) {
        const queued = saveSettings(syncedState, { forceOffline: true });
        return Promise.resolve({
          ok: false,
          offline: true,
          pending: true,
          settings: queued
        });
      }
    }

    return Promise.resolve(finish(syncedState));
  }

  function dispatchStateEvent(eventName, detail) {
    if (!global.document || typeof global.CustomEvent !== 'function') return;
    try {
      global.document.dispatchEvent(new global.CustomEvent(eventName, { detail: detail || {} }));
    } catch (_) {}
  }

  function getLanguage() {
    return loadSettings().lang;
  }

  function setLanguage(lang) {
    const clean = normalizeLang(lang);
    const updated = saveSettings({ lang: clean });
    applyLanguageToDom(clean);
    if (isOnlineNow()) {
      syncSettingsNow();
    }
    return updated.lang;
  }

  function cycleLanguage() {
    const order = ['ar', 'ku', 'en'];
    const cur = getLanguage();
    const next = order[(order.indexOf(cur) + 1) % order.length];
    return setLanguage(next);
  }

  function getPrintCopies() {
    return loadSettings().printCopies;
  }

  function setPrintCopies(copies) {
    const normalized = normalizePrintCopies(copies);
    const updated = saveSettings({ printCopies: normalized });
    applyLanguageToDom(updated.lang);
    if (isOnlineNow()) {
      syncSettingsNow();
    }
    return updated.printCopies;
  }

  function getMode() {
    return loadSettings().mode;
  }

  function setMode(mode) {
    const normalized = normalizeMode(mode);
    const updated = saveSettings({ mode: normalized });
    applyLanguageToDom(updated.lang);
    if (isOnlineNow()) {
      syncSettingsNow();
    }
    return updated.mode;
  }

  function getText(key, fallback) {
    const lang = getLanguage();
    const dictForLang = DICT[lang] || DICT.ar;
    if (dictForLang[key] !== undefined) return dictForLang[key];
    if (DICT.ar[key] !== undefined) return DICT.ar[key];
    return fallback !== undefined ? fallback : '';
  }

  function formatPrintInvoiceModel(invoiceData) {
    const lang = getLanguage();
    const t = DICT[lang] || DICT.ar;
    const copies = getPrintCopies();
    const baseData = invoiceData && typeof invoiceData === 'object' ? invoiceData : {};

    const badges =
      copies === 2
        ? [t.printCopyBadgeFirst, t.printCopyBadgeSecond]
        : [t.printCopyBadgeSingle];

    return {
      lang: t.lang,
      dir: t.dir,
      copiesCount: copies,
      companyName: t.companyShort,
      companyFullName: t.companyFull,
      header: t.printReceiptHeader,
      copies: badges.map(function (badgeLabel, idx) {
        return {
          copyNumber: idx + 1,
          totalCopies: copies,
          badge: badgeLabel,
          dir: t.dir,
          lang: t.lang,
          data: baseData
        };
      })
    };
  }

  function performVaultReset(options) {
    const opts = options || {};
    const settings = loadSettings();
    const t = DICT[settings.lang] || DICT.ar;

    if (
      settings.resetConfirmRequired &&
      !opts.skipConfirm &&
      typeof global.confirm === 'function'
    ) {
      const accepted = global.confirm(t.vaultResetConfirm);
      if (!accepted) {
        return { reset: false, cancelled: true };
      }
    }

    if (typeof opts.onReset === 'function') {
      opts.onReset({
        lang: settings.lang,
        dir: t.dir,
        mode: settings.mode,
        printCopies: settings.printCopies
      });
    }

    dispatchStateEvent('aramky:vault-reset', {
      lang: settings.lang,
      mode: settings.mode,
      printCopies: settings.printCopies,
      timestamp: Date.now()
    });

    return {
      reset: true,
      cancelled: false,
      message: t.alertResetDone
    };
  }

  function setText(id, val) {
    if (!global.document || val === undefined || val === null) return;
    const el = global.document.getElementById(id);
    if (el) el.textContent = String(val);
  }

  function setPlaceholder(id, val) {
    if (!global.document || val === undefined || val === null) return;
    const el = global.document.getElementById(id);
    if (el && 'placeholder' in el) {
      el.placeholder = String(val);
    }
  }

  function syncInputsToSettings(settings, t) {
    if (!global.document) return;

    const printSelect = global.document.getElementById('i18n-print-copies-select');
    if (printSelect && 'value' in printSelect) {
      printSelect.value = String(settings.printCopies);
    }

    const modeSelect = global.document.getElementById('i18n-mode-select');
    if (modeSelect && 'value' in modeSelect) {
      modeSelect.value = settings.mode;
    }

    const langSelect = global.document.getElementById('i18n-lang-select');
    if (langSelect && 'value' in langSelect) {
      langSelect.value = settings.lang;
    }

    const syncStatusEl = global.document.getElementById('i18n-sync-status-label');
    if (syncStatusEl) {
      const online = isOnlineNow();
      const pending = hasPendingSync();
      if (!online || pending || !settings.synced) {
        syncStatusEl.textContent = t.vaultSyncStatusOffline;
      } else {
        syncStatusEl.textContent = t.vaultSyncStatusOnline;
      }
    }
  }

  
  // === Full-System DOM Translation Engine (AR / KU / EN) ===
  const FULL_PHRASES = [
    ['أرامكي للحلول الرقمية — فرع نواة الذهب', 'ئارامکی بۆ چارەسەرە دیجیتاڵیەکان', 'ARAMKY Digital Solutions'],
    ['أرامكي للحلول الرقمية - فرع نواة الذهب', 'ئارامکی بۆ چارەسەرە دیجیتاڵیەکان', 'ARAMKY Digital Solutions'],
    ['نظام إدارة صياغة الذهب والمعرض الرقمي الذكي', 'سیستەمی زیرەکی بەڕێوەبردنی زێڕینگەری و پیشانگا', 'Smart Gold Jewelry POS & Digital Storefront OS'],
    ['معرف الحساب / الكود', 'کۆدی هەژمار', 'Account Code / ID'],
    ['رقم الهاتف المرتبط بالحساب', 'ژمارەی مۆبایل', 'Linked Phone Number'],
    ['كلمة المرور', 'وشەی نهێنی', 'Password'],
    ['دخول آمن إلى النظام', 'چوونەژوورەوەی سەلامەت', 'Secure Sign In'],
    ['تصفح المعرض العام للزبائن (بحث عن صائغ)', 'گەڕان لە پیشانگای گشتی کڕیاران', 'Browse Public Customer Storefront'],
    ['أدخل كود الحساب', 'کۆدی هەژمار بنووسە', 'Enter Account Code'],
    ['أدخل رقم الهاتف', 'ژمارەی مۆبایل بنووسە', 'Enter Phone Number'],
    ['أدخل كلمة المرور', 'وشەی نهێنی بنووسە', 'Enter Password'],
    ['الرئيسية', 'سەرەکی', 'Dashboard'],
    ['الكاشير', 'کاشێر', 'POS Cashier'],
    ['شراء كسر', 'کڕینی زێڕی شکاو', 'Scrap Gold Buy'],
    ['المخزن', 'کۆگا', 'Inventory'],
    ['إعدادات المعرض', 'ڕێکخستنی پیشانگا', 'Store Settings'],
    ['دفتر الديون', 'دەفتەری قەرزەکان', 'Debts Ledger'],
    ['الأرباح والجرد', 'قازانج و جەرد', 'Profits & Audit'],
    ['الدعم الفني', 'پاڵپشتی تەکنیکی', 'Support'],
    ['تحديث', 'نوێکردنەوە', 'Refresh'],
    ['تبديل الحساب', 'گۆڕینی هەژمار', 'Switch Account'],
    ['المعرض', 'پیشانگا', 'Storefront'],
    ['إدارة النظام', 'بەڕێوەبردنی سیستەم', 'System Admin'],
    ['وضع الزبون', 'دۆخی کڕیار', 'Customer View'],
    ['أرامكي ويندوز', 'ئارامکی ویندۆز', 'ARAMKY Windows'],
    ['قالب ثابت', 'قالبى جێگیر', 'Fixed Layout'],
    ['قالب الهاتف', 'قالبی مۆبایل', 'Mobile Layout'],
    ['قفل الشاشة', 'قوفڵکردنی شاشە', 'Lock Screen'],
    ['باقة Mark', 'پاکێجی Mark', 'Mark Plan'],
    ['باقة ايدل', 'پاکێجی ايدل', 'Aidel Plan'],
    ['باقة Studio', 'پاکێجی Studio', 'Studio Plan'],
    ['وضع Mark', 'دۆخی Mark', 'Mark Mode'],
    ['وضع Studio', 'دۆخی Studio', 'Studio Mode'],
    ['صندوق الكاش (دينار)', 'سندوقی کاش (دینار)', 'Cash Vault (IQD)'],
    ['صندوق الدولار ($)', 'سندوقی دۆلار ($)', 'USD Vault ($)'],
    ['زين كاش والماستر', 'زەین کاش و ماستەر', 'ZainCash & MasterCard'],
    ['صافي أرباح الصياغة', 'قازانجی پووختەی زێڕینگەری', 'Net Making Profit'],
    ['إرجاع فاتورة', 'گەڕاندنەوەی پسوڵە', 'Return Invoice'],
    ['حاسبة ARAMKY', 'ژمێریاری ARAMKY', 'ARAMKY Calculator'],
    ['الأسعار (5)', 'نرخەکان (5)', 'Prices (5)'],
    ['تصفير (0)', 'سفرکردنەوە (0)', 'Reset (0)'],
    ['تصفية أرباح/أموال اليوم (اختياري)', 'سفرکردنەوەی قازانج و سندوقی ئەمڕۆ', 'Reset Daily Profits / Vault'],
    ['تصدير Excel', 'هەناردەکردنی Excel', 'Export Excel'],
    ['الكل', 'هەموو', 'All'],
    ['اليوم', 'ئەمڕۆ', 'Today'],
    ['البارحة', 'دوێنێ', 'Yesterday'],
    ['7 أيام', '٧ ڕۆژ', '7 Days'],
    ['30 يوم', '٣٠ ڕۆژ', '30 Days'],
    ['جديد', 'نوێ', 'New'],
    ['مستخدم', 'بەکارهاتوو', 'Used'],
    ['كل العيارات', 'هەموو عەیارەکان', 'All Karats'],
    ['إضافة إلى السلة', 'زیادکردن بۆ سەبەتە', 'Add to Cart'],
    ['جلب وإضافة للسلة', 'هێنان و زیادکردن بۆ سەبەتە', 'Fetch & Add to Cart'],
    ['مسح بالكاميرا (Studio)', 'سکانکردن بە کامێرا (Studio)', 'Camera Scan (Studio)'],
    ['بيانات الزبون في الفاتورة:', 'زانیاری کڕیار لە پسوڵەدا:', 'Invoice Customer Info:'],
    ['معلومات الزبون', 'زانیاری کڕیار', 'Customer Details'],
    ['قطعة فقط (بدون زبون)', 'تەنها پارچە (بێ کڕیار)', 'Piece Only (No Customer)'],
    ['اسم الزبون', 'ناوی کڕیار', 'Customer Name'],
    ['ملاحظات الفاتورة...', 'تێبینی پسوڵە...', 'Invoice Notes...'],
    ['إتمام البيع النقدي', 'تەواوکردنی فرۆشتنی کاش', 'Complete Cash Sale'],
    ['بيع بالدين / آجل', 'فرۆشتن بە قەرز', 'Credit / Debt Sale'],
    ['تبديل ذهب قديم', 'گۆڕینەوەی زێڕی کۆن', 'Scrap Gold Exchange'],
    ['تبديل ذهب قديم (كسر)', 'گۆڕینەوەی زێڕی کۆن (شکاو)', 'Old Gold (Scrap) Exchange'],
    ['السلة فارغة', 'سەبەتە بەتاڵە', 'Cart is empty'],
    ['ابحث في السلة...', 'گەڕان لە سەبەتە...', 'Search in cart...'],
    ['تسجيل مصروف', 'تۆمارکردنی خەرجی', 'Record Expense'],
    ['حفظ المصروف', 'پاشەکەوتکردنی خەرجی', 'Save Expense'],
    ['المبلغ (د.ع)', 'بڕ (د.ع)', 'Amount (IQD)'],
    ['تفاصيل المصروف...', 'وردەکاری خەرجی...', 'Expense Details...'],
    ['إضافة إلى المخزن والمعرض', 'زیادکردن بۆ کۆگا و پیشانگا', 'Add to Inventory & Storefront'],
    ['اسم القطعة', 'ناوی پارچە', 'Item Name'],
    ['الوزن (غرام)', 'کێش (گرام)', 'Weight (g)'],
    ['الكمية', 'ژمارە', 'Quantity'],
    ['أجور الصياغة', 'کرێی دروستکردن', 'Making Fee'],
    ['عرض في المعرض', 'پیشاندان لە پیشانگا', 'Show in Storefront'],
    ['دليل رموز الباركود والفواتير', 'ڕێنمایی کۆدەکانی بارکۆد و پسوڵە', 'Barcode & Invoice Code Legend'],
    ['حفظ التعديلات', 'پاشەکەوتکردنی گۆڕانکاریەکان', 'Save Changes'],
    ['حفظ إعدادات المعرض', 'پاشەکەوتکردنی ڕێکخستنی پیشانگا', 'Save Storefront Settings'],
    ['نسخ الرابط', 'کۆپیکردنی لینک', 'Copy Link'],
    ['إغلاق المعرض', 'داخستنی پیشانگا', 'Close Storefront'],
    ['إغلاق', 'داخستن', 'Close'],
    ['إلغاء', 'هەڵوەشاندنەوە', 'Cancel'],
    ['تأكيد الإرجاع', 'دڵنیاکردنەوەی گەڕاندنەوە', 'Confirm Return'],
    ['تنفيذ التصفية', 'جێبەجێکردنی سفرکردنەوە', 'Execute Reset'],
    ['يطلبهم (+)', 'داوایان لێدەکات (+)', 'Owed to Us (+)'],
    ['يطلبوك (-)', 'داوات لێدەکەن (-)', 'We Owe (-)'],
    ['سجل المراقبة الأمني (Audit Log)', 'تۆماری چاودێری ئاسایش (Audit Log)', 'Security Audit Log'],
    ['شجرة الشمع وذمة الصائغ', 'درەختی مۆم و ئەمانەتی زێڕینگەر', 'Wax Tree & Goldsmith Ledger'],
    ['التقارير والجرد', 'ڕاپۆرت و جەرد', 'Reports & Audit'],
    ['جرد المثقال وأجور الصياغة', 'جەردی مسقاڵ و کرێی دروستکردن', 'Mithqal & Making Fee Audit'],
    ['المبيعات:', 'فرۆشتنەکان:', 'Sales:'],
    ['أرباح الصياغة:', 'قازانجی دروستکردن:', 'Making Profits:'],
    ['شراء الكسر:', 'کڕینی شکاو:', 'Scrap Purchases:'],
    ['المصاريف:', 'خەرجیەکان:', 'Expenses:'],
    ['استفسار / طلب عبر واتساب', 'پرسیار / داواکاری لە ڕێگەی واتساپ', 'Inquire / Order via WhatsApp'],
    ['تكبير كاملة', 'گەورەکردنی تەواو', 'Full View'],
    ['فاتورة مبيعات مجوهرات', 'پسوڵەی فرۆشتنی زێڕینگەری', 'Jewelry Sales Invoice'],
    ['وصل شراء كسر', 'پسوڵەی کڕینی زێڕی شکاو', 'Scrap Gold Purchase Receipt'],
    ['رقم الفاتورة:', 'ژمارەی پسوڵە:', 'Invoice #:'],
    ['التاريخ:', 'بەروار:', 'Date:'],
    ['القطعة', 'پارچە', 'Item'],
    ['العيار', 'عەیار', 'Karat'],
    ['الوزن', 'کێش', 'Weight'],
    ['الإجمالي النهائي', 'کۆی گشتی', 'Grand Total'],
    ['المدفوع', 'دراو', 'Paid'],
    ['المتبقي', 'ماوە', 'Remaining'],
    ['ذهب جديد', 'زێڕی نوێ', 'New Gold'],
    ['ذهب مستخدم', 'زێڕی بەکارهاتوو', 'Used Gold'],
    ['وزن واحد للكل', 'یەک کێش بۆ هەموو', 'Same Weight for All'],
    ['أوزان مختلفة لكل قطعة', 'کێشی جیاواز بۆ هەر پارچەیەک', 'Per-Piece Weights'],
    ['متغير (حسب السوق)', 'گۆڕاو (بەپێی بازاڕ)', 'Variable (Market Price)'],
    ['سعر ثابت للقطعة', 'نرخی جێگیر بۆ پارچە', 'Fixed Piece Price'],
    ['قطع المخزن والمعرض', 'پارچەکانی کۆگا و پیشانگا', 'Inventory & Storefront Items'],
    ['اسم الصنف', 'ناوی کاڵا', 'Item Name'],
    ['وزن القطعة (غرام)', 'کێشی پارچە (گرام)', 'Piece Weight (g)'],
    ['عدد القطع', 'ژمارەی پارچەکان', 'Pieces Count'],
    ['أجور صياغة الغرام (د.ع)', 'کرێی دروستکردنی گرام (د.ع)', 'Making Fee / g (IQD)'],
    ['ملاحظات القطعة...', 'تێبینی پارچە...', 'Item Notes...'],
    ['طباعة الفاتورة', 'چاپکردنی پسوڵە', 'Print Invoice'],
    ['إرسال للواتساب', 'ناردن بۆ واتساپ', 'Send via WhatsApp'],
    ['نظام الوزن للكمية:', 'سیستەمی کێش بۆ ژمارە:', 'Quantity Weight Mode:'],
    ['نظام التسعير:', 'سیستەمی نرخدانان:', 'Pricing Mode:'],
    ['حالة القطعة:', 'باری پارچە:', 'Condition:'],
    ['باركود القطعة يدوياً (اختياري)...', 'بارکۆدی دەستی (ئارەزوومەندانە)...', 'Manual Barcode (optional)...'],
    ['معاينة الصورة', 'پیشاندانی وێنە', 'Image Preview'],
    ['ممتاز', 'نایاب', 'Excellent']
  ];

  const ORIG_TEXT_MAP = new WeakMap();
  const ORIG_ATTR_MAP = new WeakMap();
  const PHRASE_MAP = new Map();
  FULL_PHRASES.forEach(([ar, ku, en]) => {
    PHRASE_MAP.set(ar.trim(), { ar, ku, en });
  });

  function translateTextString(raw, lang) {
    if (!raw || lang === 'ar') return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    const entry = PHRASE_MAP.get(trimmed);
    if (entry && entry[lang]) {
      return raw.replace(trimmed, entry[lang]);
    }
    let out = raw;
    for (const [ar, ku, en] of FULL_PHRASES) {
      if (out.includes(ar)) {
        out = out.split(ar).join(lang === 'ku' ? ku : en);
      }
    }
    return out;
  }

  function translateFullDom(lang) {
    if (!global.document || !global.document.body) return;
    const clean = normalizeLang(lang);
    const walker = global.document.createTreeWalker(global.document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parentTag = node.parentElement && node.parentElement.tagName;
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE' || parentTag === 'NOSCRIPT') continue;
      if (!ORIG_TEXT_MAP.has(node)) {
        ORIG_TEXT_MAP.set(node, node.nodeValue || '');
      }
      const orig = ORIG_TEXT_MAP.get(node);
      if (!orig || !orig.trim()) continue;
      node.nodeValue = clean === 'ar' ? orig : translateTextString(orig, clean);
    }

    const attrTargets = global.document.querySelectorAll('input[placeholder], textarea[placeholder], [title], [aria-label]');
    attrTargets.forEach((el) => {
      if (!ORIG_ATTR_MAP.has(el)) {
        ORIG_ATTR_MAP.set(el, {
          placeholder: el.getAttribute('placeholder') || '',
          title: el.getAttribute('title') || '',
          ariaLabel: el.getAttribute('aria-label') || ''
        });
      }
      const saved = ORIG_ATTR_MAP.get(el);
      if (saved.placeholder) el.setAttribute('placeholder', clean === 'ar' ? saved.placeholder : translateTextString(saved.placeholder, clean));
      if (saved.title) el.setAttribute('title', clean === 'ar' ? saved.title : translateTextString(saved.title, clean));
      if (saved.ariaLabel) el.setAttribute('aria-label', clean === 'ar' ? saved.ariaLabel : translateTextString(saved.ariaLabel, clean));
    });
  }


  function syncLangPillSwitchers(lang) {
    if (!global.document || typeof global.document.querySelectorAll !== 'function') return;
    const clean = normalizeLang(lang);
    global.document.querySelectorAll('[data-aramky-lang-btn]').forEach(function (btn) {
      const code = normalizeLang(btn.getAttribute('data-aramky-lang-btn'));
      const active = code === clean;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        btn.style.background = 'linear-gradient(135deg, #C9A84C, #D4AF37)';
        btn.style.color = '#050507';
        btn.style.fontWeight = '800';
      } else {
        btn.style.background = 'transparent';
        btn.style.color = '#9E9B93';
        btn.style.fontWeight = '600';
      }
    });
  }

  function applyLanguageToDom(lang) {
    try { syncLangPillSwitchers(lang); } catch (_) {}
    if (!global.document) return;
    const settings = loadSettings();
    const clean = normalizeLang(lang || settings.lang);
    const t = DICT[clean] || DICT.ar;

    global.document.documentElement.lang = t.lang;
    global.document.documentElement.dir = t.dir;
    if (global.document.body) {
      global.document.body.dir = t.dir;
      global.document.body.setAttribute('data-lang', t.lang);
      global.document.body.setAttribute('data-dir', t.dir);
      global.document.body.setAttribute('data-mode', settings.mode);
      global.document.body.setAttribute('data-print-copies', String(settings.printCopies));
    }

    setText('i18n-lang-label', t.label);
    setText('i18n-company-short', t.companyShort);
    setText('i18n-company-full', t.companyFull);
    setText('i18n-company-tagline', t.companyTagline);
    setText('i18n-mode-label', settings.mode === 'studio' ? t.modeStudio : t.modeMark);
    setText('i18n-mode-desc', settings.mode === 'studio' ? t.modeStudioDesc : t.modeMarkDesc);
    setText('i18n-mode-mark-label', t.modeMark);
    setText('i18n-mode-studio-label', t.modeStudio);
    setText('i18n-storefront-label', t.storefront);
    setText('i18n-admin-label', t.admin);
    setText('i18n-switch-label', t.switchBtn);
    setText('i18n-refresh-label', t.refreshBtn);
    setText('pwa-install-label', t.installBtn);
    setText('i18n-ticker-title', t.tickerTitle);
    setText('i18n-ticker-usd', t.tickerUsd);
    setText('i18n-ticker-m24', t.tickerM24);
    setText('i18n-ticker-m22', t.tickerM22);
    setText('i18n-ticker-m21', t.tickerM21);
    setText('i18n-ticker-m18', t.tickerM18);
    setText('i18n-ticker-m9', t.tickerM9);
    setText('i18n-sidebar-title', t.sidebarTitle);
    setText('i18n-tab-dashboard', t.tabDashboard);
    translateFullDom(clean);;
    setText('i18n-tab-pos', t.tabPos);
    setText('i18n-tab-scrap', t.tabScrap);
    setText('i18n-tab-inventory', t.tabInventory);
    setText('i18n-tab-store-settings', t.tabStoreSettings);
    setText('i18n-tab-debts', t.tabDebts);
    setText('i18n-tab-logs', t.tabLogs);
    setText('i18n-tab-support', t.tabSupport);
    setText('i18n-return-label', t.returnLabel);
    setText('i18n-calc-label', t.calcLabel);
    setText('i18n-prices-label', t.pricesLabel);
    setText('i18n-reset-label', t.resetLabel);
    setText('i18n-dash-cash', t.dashCash);
    setText('i18n-dash-usd', t.dashUsd);
    setText('i18n-dash-zain', t.dashZain);
    setText('i18n-dash-profit', t.dashProfit);
    setText('i18n-exp-title', t.expTitle);
    setText('i18n-exp-save-btn', t.expSaveBtn);
    setText('i18n-debts-title', t.debtsTitle);
    setText('i18n-debts-subtitle', t.debtsSubtitle);
    setText('i18n-debts-summary-them', t.debtsSummaryThem);
    setText('i18n-debts-summary-us', t.debtsSummaryUs);
    setText('i18n-debts-summary-net', t.debtsSummaryNet);
    setText('i18n-debts-save-btn', t.debtsSaveBtn);
    setText('i18n-lock-title', t.lockTitle);
    setText('i18n-lock-desc', t.lockDesc);
    setText('i18n-lock-support-btn', t.lockSupportBtn);
    setText('i18n-lock-switch-btn', t.lockSwitchBtn);
    setText('i18n-login-title', t.loginTitle);
    setText('i18n-login-desc', t.loginDesc);
    setText('i18n-login-code-label', t.loginCodeLabel);
    setText('i18n-login-phone-label', t.loginPhoneLabel);
    setText('i18n-login-pass-label', t.loginPassLabel);
    setText('i18n-login-submit-btn', t.loginSubmitBtn);

    setText('i18n-settings-title', t.settingsTitle);
    setText('i18n-print-copies-label', t.printCopiesLabel);
    setText('i18n-print-single-label', t.printSingle);
    setText('i18n-print-double-label', t.printDouble);
    setText('i18n-print-header', t.printReceiptHeader);
    setText(
      'i18n-print-badge',
      settings.printCopies === 2 ? t.printCopyBadgeFirst : t.printCopyBadgeSingle
    );
    setText('i18n-vault-title', t.vaultTitle);
    setText('i18n-vault-reset-title', t.vaultResetTitle);
    setText('i18n-vault-reset-desc', t.vaultResetDesc);
    setText('i18n-vault-reset-btn', t.vaultResetBtn);
    setText('i18n-admin-section-title', t.adminSectionTitle);
    setText('i18n-admin-save-btn', t.adminSaveBtn);
    setPlaceholder('i18n-admin-code-input', t.adminCodePlaceholder);
    setPlaceholder('i18n-admin-note-input', t.adminNotePlaceholder);
    setPlaceholder('i18n-admin-status-input', t.adminStatusPlaceholder);

    syncInputsToSettings(settings, t);
  }

  function bindEvents() {
    if (!global.document || typeof global.document.addEventListener !== 'function') return;

    global.document.addEventListener('DOMContentLoaded', function () {
      const currentSettings = loadSettings();
      applyLanguageToDom(currentSettings.lang);
      if (isOnlineNow() && hasPendingSync()) {
        syncSettingsNow();
      }
    });

    if (typeof global.addEventListener === 'function') {
      global.addEventListener('online', function () {
        const currentSettings = loadSettings();
        applyLanguageToDom(currentSettings.lang);
        if (hasPendingSync() || !currentSettings.synced) {
          syncSettingsNow();
        }
      });

      global.addEventListener('offline', function () {
        const currentSettings = loadSettings();
        saveSettings(currentSettings, { forceOffline: true });
        applyLanguageToDom(currentSettings.lang);
      });
    }
  }

  bindEvents();

  global.setAramkyLang = setLanguage;

  global.ARAMKY_I18N = {
    getLanguage,
    setLanguage,
    cycleLanguage,
    getPrintCopies,
    setPrintCopies,
    getMode,
    setMode,
    getSettings: loadSettings,
    saveSettings,
    syncSettingsNow,
    hasPendingSync,
    getText,
    formatPrintInvoiceModel,
    performVaultReset,
    applyLanguageToDom,
    translateFullDom,
    syncLangPillSwitchers,
    dict: DICT
  };
})(window);

(function installV151PortalI18n(global) {
  const PORTAL_TEXT = {
    ar: {
      dir: 'rtl',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'فرع نواة الذهب',
      'i18n-login-trust': 'لا نبيعك ذهباً فحسب… نبيعك يقيناً',
      'i18n-portal-customers-title': 'عالم الزبائن',
      'i18n-portal-customers-sub': 'استكشف المعارض والقطع الموثّقة',
      'i18n-portal-jewelers-title': 'دخول الصاغة والأعضاء',
      'i18n-portal-jewelers-sub': 'إدارة الخزنة والمخزن الرقمي',
      'i18n-portal-calc-btn': 'حاسبة الثقة',
      'i18n-portal-pkgs-btn': 'الباقات',
      'i18n-portal-install-btn': 'تثبيت التطبيق',
      'i18n-sheet-title': 'دخول الصاغة والأعضاء',
      'i18n-sheet-sub': 'أدخل بيانات حسابك للوصول إلى الخزنة والمخزن',
      'i18n-login-code-label': 'معرف الحساب / الكود',
      'i18n-login-phone-label': 'رقم الهاتف المرتبط',
      'i18n-login-pass-label': 'كلمة المرور',
      'i18n-login-submit-btn': 'دخول إلى النظام',
      'i18n-sheet-pkgs-link': 'استعراض الباقات',
      'i18n-sheet-forgot-link': 'نسيت كلمة المرور؟',
      'i18n-pkg-modal-title': 'باقات ARAMKY Gold OS',
      'i18n-pkg-modal-sub': 'اختر الباقة المناسبة لعملك',
      'about-tab-mark': 'وضع مارك',
      'about-tab-aidel': 'وضع ايدل',
      'about-tab-trader': 'تاجر أوزان',
      'i18n-pkg-quality-title': 'باقة كوالتي للمجوهرات',
      'i18n-pkg-quality-sub': 'ألماس، مجوهرات فاخرة، فضة، سبح، ساعات، وذهب + ألماس',
      'i18n-pkg-elite-title': 'باقة تاجر نخبة',
      'i18n-pkg-elite-sub': 'تاجر الجملة + الصايغ + كوالتي للمجوهرات بحساب واحد',
      'i18n-pkg-pro-title': 'باقة أرامكي برو',
      'i18n-pkg-pro-sub': 'الصايغ الكامل (ذهب فقط) + تاجر الأوزان بحساب واحد',
      'i18n-pkg-mark-title': 'مارك وايدل',
      'i18n-pkg-mark-sub': 'إدارة محلات الذهب والمعرض الرقمي والحماية المتقدمة',
      'i18n-pkg-trader-title': 'تاجر أوزان',
      'i18n-pkg-trader-sub': 'حسابات الجملة، الأوزان الصافية، والذمم اليومية',
      'i18n-pkg-cust-title': 'زبون',
      'i18n-pkg-cust-sub': 'تصفح المعارض الموثّقة واستخدام حاسبة الثقة مجاناً',
      'i18n-pkg-cta-btn': 'تواصل للاشتراك / التفاصيل'
    },
    ku: {
      dir: 'rtl',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'لقی ناوەندی زێڕ',
      'i18n-login-trust': 'تەنها زێڕت پێ نافرۆشین… دڵنیاییت پێ دەفرۆشین',
      'i18n-portal-customers-title': 'جیهانی کڕیاران',
      'i18n-portal-customers-sub': 'گەڕان لە پێشانگا و پارچە متمانەپێکراوەکان',
      'i18n-portal-jewelers-title': 'چوونەژوورەوەی زێڕنگران',
      'i18n-portal-jewelers-sub': 'بەڕێوەبردنی قاسە و کۆگای دیجیتاڵی',
      'i18n-portal-calc-btn': 'ژمێریاری متمانە',
      'i18n-portal-pkgs-btn': 'پاکێجەکان',
      'i18n-portal-install-btn': 'دامەزراندنی بەرنامە',
      'i18n-sheet-title': 'چوونەژوورەوەی زێڕنگران',
      'i18n-sheet-sub': 'زانیاری هەژمارەکەت بنووسە بۆ چوونە ناو قاسە و کۆگا',
      'i18n-login-code-label': 'ناسنامەی هەژمار / کۆد',
      'i18n-login-phone-label': 'ژمارەی مۆبایلی پەیوەندیدار',
      'i18n-login-pass-label': 'وشەی نهێنی',
      'i18n-login-submit-btn': 'چوونە ژوورەوە بۆ سیستەم',
      'i18n-sheet-pkgs-link': 'بینینی پاکێجەکان',
      'i18n-sheet-forgot-link': 'وشەی نهێنیت لەبیرچووە؟',
      'i18n-pkg-modal-title': 'پاکێجەکانی ARAMKY Gold OS',
      'i18n-pkg-modal-sub': 'پاکێجی گونجاو بۆ کارەکەت هەڵبژێرە',
      'about-tab-mark': 'دۆخی مارک',
      'about-tab-aidel': 'دۆخی ئایدڵ',
      'about-tab-trader': 'بازرگانی کێش',
      'i18n-pkg-quality-title': 'پاکێجی کوالێتی گەوهەر',
      'i18n-pkg-quality-sub': 'ئەڵماس، گەوهەر، زیو، تەسبیح، کاتژمێر و زێڕ + ئەڵماس',
      'i18n-pkg-elite-title': 'پاکێجی بازرگانی نوخبە',
      'i18n-pkg-elite-sub': 'بازرگانی کۆ + زێڕنگر + کوالێتی گەوهەر لە یەک هەژماردا',
      'i18n-pkg-pro-title': 'پاکێجی ئارامکی پرۆ',
      'i18n-pkg-pro-sub': 'زێڕنگری تەواو (زێڕ) + بازرگانی کێش لە یەک هەژماردا',
      'i18n-pkg-mark-title': 'مارک و ئایدڵ',
      'i18n-pkg-mark-sub': 'بەڕێوەبردنی دوکانی زێڕ و پێشانگای دیجیتاڵی و پاراستن',
      'i18n-pkg-trader-title': 'بازرگانی کێش',
      'i18n-pkg-trader-sub': 'حسابی کۆ، کێشی پاک و قەرزەکان بە وردی',
      'i18n-pkg-cust-title': 'کڕیار',
      'i18n-pkg-cust-sub': 'گەڕان لە پێشانگا متمانەپێکراوەکان و ژمێریاری متمانە',
      'i18n-pkg-cta-btn': 'پەیوەندی بۆ بەشداربوون / وردەکاری'
    },
    en: {
      dir: 'ltr',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'Gold Core Branch',
      'i18n-login-trust': 'We don’t just sell gold… we sell certainty',
      'i18n-portal-customers-title': 'Customer World',
      'i18n-portal-customers-sub': 'Explore verified showrooms & pieces',
      'i18n-portal-jewelers-title': 'Jewelers & Members',
      'i18n-portal-jewelers-sub': 'Manage vault & digital inventory',
      'i18n-portal-calc-btn': 'Trust Calculator',
      'i18n-portal-pkgs-btn': 'Packages',
      'i18n-portal-install-btn': 'Install App',
      'i18n-sheet-title': 'Jewelers & Members',
      'i18n-sheet-sub': 'Sign in to access your vault and inventory',
      'i18n-login-code-label': 'Account ID / Code',
      'i18n-login-phone-label': 'Linked Phone Number',
      'i18n-login-pass-label': 'Password',
      'i18n-login-submit-btn': 'Sign In',
      'i18n-sheet-pkgs-link': 'Explore Packages',
      'i18n-sheet-forgot-link': 'Forgot password?',
      'i18n-pkg-modal-title': 'ARAMKY Gold OS Packages',
      'i18n-pkg-modal-sub': 'Choose the plan built for your business',
      'about-tab-mark': 'MARK Mode',
      'about-tab-aidel': 'AIDEL Mode',
      'about-tab-trader': 'Weight Trader',
      'i18n-pkg-quality-title': 'Quality Jewelry Plan',
      'i18n-pkg-quality-sub': 'Diamonds, fine jewelry, silver, rosaries, watches & gold+diamond',
      'i18n-pkg-elite-title': 'Trader Elite Plan',
      'i18n-pkg-elite-sub': 'Wholesale + Jeweler + Quality Jewelry in one account',
      'i18n-pkg-pro-title': 'ARAMKY Pro Plan',
      'i18n-pkg-pro-sub': 'Full Jeweler (gold only) + Weight Trader in one account',
      'i18n-pkg-mark-title': 'MARK & AIDEL',
      'i18n-pkg-mark-sub': 'Gold showroom management, digital storefront & security',
      'i18n-pkg-trader-title': 'Weight Trader',
      'i18n-pkg-trader-sub': 'Wholesale ledger, net weights & daily balances',
      'i18n-pkg-cust-title': 'Customer',
      'i18n-pkg-cust-sub': 'Browse verified showrooms & use Trust Calculator free',
      'i18n-pkg-cta-btn': 'Contact for Subscription / Details'
    }
  };

  function applyPortalLang(lang) {
    const code = (lang === 'en' || lang === 'ku') ? lang : 'ar';
    const map = PORTAL_TEXT[code];
    const dir = map.dir || 'rtl';
    ['tenant-login-screen', 'login-bottom-sheet', 'aramky-about-modal'].forEach((id) => {
      const box = document.getElementById(id);
      if (box) box.setAttribute('dir', dir);
    });
    Object.keys(map).forEach((id) => {
      if (id === 'dir') return;
      const el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
    document.querySelectorAll('.ap-lang-pill button[data-aramky-lang-btn]').forEach((btn) => {
      const isAct = btn.getAttribute('data-aramky-lang-btn') === code;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
  }

  if (global.ARAMKY_I18N) {
    const origApply = global.ARAMKY_I18N.applyLanguageToDom;
    global.ARAMKY_I18N.applyLanguageToDom = function(lang) {
      if (typeof origApply === 'function') origApply(lang);
      applyPortalLang(lang);
    };
    const origSet = global.ARAMKY_I18N.setLanguage;
    global.ARAMKY_I18N.setLanguage = function(lang) {
      const res = typeof origSet === 'function' ? origSet(lang) : undefined;
      applyPortalLang(lang);
      return res;
    };
  }
  document.addEventListener('DOMContentLoaded', () => {
    const cur = (global.ARAMKY_I18N && typeof global.ARAMKY_I18N.getLanguage === 'function')
      ? global.ARAMKY_I18N.getLanguage()
      : 'ar';
    applyPortalLang(cur);
  });
})(window);
