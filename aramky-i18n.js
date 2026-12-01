(function (global) {
  'use strict';

  const STORAGE_KEY = 'aramky_lang_v28';

  const DICT = {
    ar: {
      dir: 'rtl',
      lang: 'ar',
      label: 'العربية (AR)',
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
      tabScrap: 'شراء ذهب كسر',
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
      loginDesc: 'أرامكي للحلول الرقمية',
      loginCodeLabel: 'معرف الحساب / الكود',
      loginPhoneLabel: 'رقم الهاتف المرتبط بالحساب',
      loginPassLabel: 'كلمة المرور',
      loginSubmitBtn: 'دخول إلى النظام 🔓'
    },
    ku: {
      dir: 'rtl',
      lang: 'ku',
      label: 'کوردی (KU)',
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
      loginDesc: 'ئارامکی بۆ چارەسەرە دیجیتاڵییەکان',
      loginCodeLabel: 'ناسنامەی هەژمار / کۆد',
      loginPhoneLabel: 'ژمارەی مۆبایلی پەیوەست بە هەژمار',
      loginPassLabel: 'وشەی نهێنی',
      loginSubmitBtn: 'چوونە ژوورەوە بۆ سیستەم 🔓'
    },
    en: {
      dir: 'ltr',
      lang: 'en',
      label: 'English (EN)',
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
      loginDesc: 'ARAMKY Digital Solutions',
      loginCodeLabel: 'Account Code',
      loginPhoneLabel: 'Linked Phone Number',
      loginPassLabel: 'Password',
      loginSubmitBtn: 'Sign In 🔓'
    }
  };

  function normalizeLang(lang) {
    const clean = String(lang || '').trim().toLowerCase();
    if (clean === 'ku' || clean === 'ckb' || clean === 'kurdish' || clean === 'کوردی') return 'ku';
    if (clean === 'en' || clean === 'english') return 'en';
    return 'ar';
  }

  function getLanguage() {
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      return normalizeLang(saved || 'ar');
    } catch (_) {
      return 'ar';
    }
  }

  function setLanguage(lang) {
    const clean = normalizeLang(lang);
    try {
      global.localStorage.setItem(STORAGE_KEY, clean);
    } catch (_) {}
    applyLanguageToDom(clean);
    return clean;
  }

  function setText(id, val) {
    if (!global.document || !val) return;
    const el = global.document.getElementById(id);
    if (el) el.textContent = val;
  }

  function applyLanguageToDom(lang) {
    if (!global.document) return;
    const clean = normalizeLang(lang || getLanguage());
    const t = DICT[clean] || DICT.ar;

    global.document.documentElement.lang = t.lang;
    global.document.documentElement.dir = t.dir;
    if (global.document.body) {
      global.document.body.dir = t.dir;
    }

    setText('i18n-lang-label', t.label);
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
  }

  if (global.document && typeof global.document.addEventListener === 'function') {
    global.document.addEventListener('DOMContentLoaded', function () {
      applyLanguageToDom(getLanguage());
    });
  }

  global.ARAMKY_I18N = {
    getLanguage,
    setLanguage,
    applyLanguageToDom,
    dict: DICT
  };
})(window);
