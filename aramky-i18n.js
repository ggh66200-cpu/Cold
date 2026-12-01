(function (global) {
  'use strict';

  const STORAGE_KEY = 'aramky_lang_v28';

  const TRANSLATIONS = {
    ar: {
      dir: 'rtl',
      lang: 'ar',
      label: 'العربية (AR)',
      'i18n-storefront-label': 'المعرض',
      'i18n-admin-label': 'لوحة الأدمن 👑',
      'i18n-switch-label': 'تبديل الحساب',
      'i18n-refresh-label': 'تحديث',
      'pwa-install-label': 'تثبيت / APK ⚜️',
      'i18n-ticker-title': 'الأسعار:',
      'i18n-ticker-usd': 'الورقة (100$):',
      'i18n-ticker-m24': 'عيار 24:',
      'i18n-ticker-m22': 'عيار 22:',
      'i18n-ticker-m21': 'عيار 21:',
      'i18n-ticker-m18': 'عيار 18:',
      'i18n-ticker-m9': 'عيار 9:',
      'i18n-sidebar-title': 'ARAMKY Gold OS',
      'i18n-tab-dashboard': 'الرئيسية',
      'i18n-tab-pos': 'الكاشير',
      'i18n-tab-scrap': 'شراء ذهب كسر',
      'i18n-tab-inventory': 'المخزن',
      'i18n-tab-store-settings': 'إعدادات المعرض',
      'i18n-tab-debts': 'دفتر الديون',
      'i18n-tab-logs': 'الأرباح والجرد',
      'i18n-tab-support': 'الدعم الفني',
      'i18n-return-label': 'إرجاع فاتورة',
      'i18n-calc-label': 'حاسبة ARAMKY',
      'i18n-prices-label': 'الأسعار (5)',
      'i18n-reset-label': 'تصفير (0)',
      'i18n-dash-cash': 'صندوق الكاش (دينار)',
      'i18n-dash-usd': 'صندوق الدولار ($)',
      'i18n-dash-zain': 'زين كاش والماستر',
      'i18n-dash-profit': 'صافي أرباح الصياغة',
      'i18n-exp-title': 'تسجيل مصروف يومي',
      'i18n-exp-save-btn': 'تسجيل المصروف اليومي',
      'i18n-studio-exp-title': 'تسجيل مصروف يومي (Studio)',
      'i18n-studio-exp-save-btn': 'حفظ المصروف في خزنة Studio',
      'i18n-debts-title': 'دفتر الديون (يطلبهم + ويطلبوني -)',
      'i18n-debts-subtitle': 'ARAMKY Gold OS',
      'i18n-debts-summary-them': 'يطلبهم (+)',
      'i18n-debts-summary-us': 'يطلبوك (-)',
      'i18n-debts-summary-net': 'صافي الديون',
      'i18n-debts-save-btn': 'حفظ الحركة 📖',
      'i18n-lock-title': 'الاشتراك متوقف!',
      'i18n-lock-desc': 'اشتراكك متوقف أو منتهي في نظام ARAMKY Gold OS. جميع العمليات مقفلة باستثناء الدعم الفني.',
      'i18n-lock-support-btn': 'الدعم الفني 🛟',
      'i18n-lock-switch-btn': 'تبديل الحساب 🔄',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'أرامكي للحلول الرقمية',
      'i18n-login-code-label': 'معرف الحساب / الكود',
      'i18n-login-phone-label': 'رقم الهاتف المرتبط بالحساب',
      'i18n-login-pass-label': 'كلمة المرور',
      'i18n-login-submit-btn': 'دخول إلى النظام 🔓'
    },
    ku: {
      dir: 'rtl',
      lang: 'ku',
      label: 'کوردی (KU)',
      'i18n-storefront-label': 'پێشانگا',
      'i18n-admin-label': 'پانێڵی ئەدمین 👑',
      'i18n-switch-label': 'گۆڕینی هەژمار',
      'i18n-refresh-label': 'نوێکردنەوە',
      'pwa-install-label': 'دامەزراندن / APK ⚜️',
      'i18n-ticker-title': 'نرخەکان:',
      'i18n-ticker-usd': 'دۆلار (100$):',
      'i18n-ticker-m24': 'عەیار 24:',
      'i18n-ticker-m22': 'عەیار 22:',
      'i18n-ticker-m21': 'عەیار 21:',
      'i18n-ticker-m18': 'عەیار 18:',
      'i18n-ticker-m9': 'عەیار 9:',
      'i18n-sidebar-title': 'ARAMKY Gold OS',
      'i18n-tab-dashboard': 'سەرەکی',
      'i18n-tab-pos': 'کاشێر',
      'i18n-tab-scrap': 'کڕینی زێڕی شکاو',
      'i18n-tab-inventory': 'کۆگا',
      'i18n-tab-store-settings': 'ڕێکخستنی پێشانگا',
      'i18n-tab-debts': 'تۆماری قەرزەکان',
      'i18n-tab-logs': 'قازانج و ژماردن',
      'i18n-tab-support': 'پشتگیری تەکنیکی',
      'i18n-return-label': 'گەڕاندنەوەی پسوڵە',
      'i18n-calc-label': 'حاسیبەی ARAMKY',
      'i18n-prices-label': 'نرخەکان (5)',
      'i18n-reset-label': 'سفرکردن (0)',
      'i18n-dash-cash': 'قاسەی کاش (دینار)',
      'i18n-dash-usd': 'قاسەی دۆلار ($)',
      'i18n-dash-zain': 'زین کاش و ماستەر',
      'i18n-dash-profit': 'پوختەی قازانجی دەستکرد',
      'i18n-exp-title': 'تۆمارکردنی خەرجی ڕۆژانە',
      'i18n-exp-save-btn': 'تۆمارکردنی خەرجی ڕۆژانە',
      'i18n-studio-exp-title': 'تۆمارکردنی خەرجی ڕۆژانە (Studio)',
      'i18n-studio-exp-save-btn': 'پاشەکەوتکردنی خەرجی لە قاسەی Studio',
      'i18n-debts-title': 'تۆماری قەرزەکان (+ داواکراو / - قەرزاری)',
      'i18n-debts-subtitle': 'ARAMKY Gold OS',
      'i18n-debts-summary-them': 'داواکراو (+)',
      'i18n-debts-summary-us': 'قەرزاری (-)',
      'i18n-debts-summary-net': 'پوختەی قەرزەکان',
      'i18n-debts-save-btn': 'پاشەکەوتکردنی جوڵە 📖',
      'i18n-lock-title': 'بەشداری ڕاگیراوە!',
      'i18n-lock-desc': 'بەشداریکردنت ڕاگیراوە یان بەسەرچووە لە سیستەمی ARAMKY Gold OS. هەموو کارەکان قفڵن تەنها پشتگیری نەبێت.',
      'i18n-lock-support-btn': 'پشتگیری تەکنیکی 🛟',
      'i18n-lock-switch-btn': 'گۆڕینی هەژمار 🔄',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'ئارامکی بۆ چارەسەرە دیجیتاڵییەکان',
      'i18n-login-code-label': 'ناسنامەی هەژمار / کۆد',
      'i18n-login-phone-label': 'ژمارەی مۆبایلی پەیوەست بە هەژمار',
      'i18n-login-pass-label': 'وشەی نهێنی',
      'i18n-login-submit-btn': 'چوونە ژوورەوە بۆ سیستەم 🔓'
    },
    en: {
      dir: 'ltr',
      lang: 'en',
      label: 'English (EN)',
      'i18n-storefront-label': 'Storefront',
      'i18n-admin-label': 'Admin Panel 👑',
      'i18n-switch-label': 'Switch Account',
      'i18n-refresh-label': 'Refresh',
      'pwa-install-label': 'Install / APK ⚜️',
      'i18n-ticker-title': 'Rates:',
      'i18n-ticker-usd': '100$ Bill:',
      'i18n-ticker-m24': '24K:',
      'i18n-ticker-m22': '22K:',
      'i18n-ticker-m21': '21K:',
      'i18n-ticker-m18': '18K:',
      'i18n-ticker-m9': '9K:',
      'i18n-sidebar-title': 'ARAMKY Gold OS',
      'i18n-tab-dashboard': 'Dashboard',
      'i18n-tab-pos': 'POS Cashier',
      'i18n-tab-scrap': 'Buy Scrap Gold',
      'i18n-tab-inventory': 'Inventory',
      'i18n-tab-store-settings': 'Store Settings',
      'i18n-tab-debts': 'Debts Ledger',
      'i18n-tab-logs': 'Profits & Audit',
      'i18n-tab-support': 'Support',
      'i18n-return-label': 'Return Invoice',
      'i18n-calc-label': 'ARAMKY Calc',
      'i18n-prices-label': 'Rates (5)',
      'i18n-reset-label': 'Reset (0)',
      'i18n-dash-cash': 'Cash Vault (IQD)',
      'i18n-dash-usd': 'USD Vault ($)',
      'i18n-dash-zain': 'ZainCash & Master',
      'i18n-dash-profit': 'Net Making Profit',
      'i18n-exp-title': 'Daily Expense Entry',
      'i18n-exp-save-btn': 'Record Daily Expense',
      'i18n-studio-exp-title': 'Daily Expense Entry (Studio)',
      'i18n-studio-exp-save-btn': 'Save Expense to Studio Vault',
      'i18n-debts-title': 'Debts Ledger (+ Owed to Us / - We Owe)',
      'i18n-debts-subtitle': 'ARAMKY Gold OS',
      'i18n-debts-summary-them': 'Owed to Us (+)',
      'i18n-debts-summary-us': 'We Owe (-)',
      'i18n-debts-summary-net': 'Net Balance',
      'i18n-debts-save-btn': 'Save Entry 📖',
      'i18n-lock-title': 'Subscription Locked!',
      'i18n-lock-desc': 'Your subscription in ARAMKY Gold OS is paused or expired. All actions are locked except Support.',
      'i18n-lock-support-btn': 'Technical Support 🛟',
      'i18n-lock-switch-btn': 'Switch Account 🔄',
      'i18n-login-title': 'ARAMKY Gold OS',
      'i18n-login-desc': 'ARAMKY Digital Solutions',
      'i18n-login-code-label': 'Account ID / Code',
      'i18n-login-phone-label': 'Linked Phone Number',
      'i18n-login-pass-label': 'Password',
      'i18n-login-submit-btn': 'Sign In 🔓'
    }
  };

  const SUPPORTED_LANGS = ['ar', 'ku', 'en'];

  function normalizeLang(lang) {
    const clean = String(lang || '').trim().toLowerCase();
    return SUPPORTED_LANGS.includes(clean) ? clean : 'ar';
  }

  function getLanguage() {
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      if (saved) return normalizeLang(saved);
    } catch (_) {}
    return 'ar';
  }

  function getNextLanguage(currentLang) {
    const cur = normalizeLang(currentLang || getLanguage());
    const idx = SUPPORTED_LANGS.indexOf(cur);
    return SUPPORTED_LANGS[(idx + 1) % SUPPORTED_LANGS.length];
  }

  function applyLanguageToDom(lang) {
    const clean = normalizeLang(lang);
    const dict = TRANSLATIONS[clean] || TRANSLATIONS.ar;
    if (global.document && global.document.documentElement) {
      global.document.documentElement.lang = dict.lang;
      global.document.documentElement.dir = dict.dir;
    }
    if (global.document && global.document.body) {
      global.document.body.dir = dict.dir;
    }
    if (!global.document) return;
    Object.keys(dict).forEach(key => {
      if (key === 'dir' || key === 'lang' || key === 'label') return;
      const el = global.document.getElementById(key);
      if (el) el.textContent = dict[key];
    });
    const langBtnLabel = global.document.getElementById('i18n-lang-label');
    if (langBtnLabel) {
      langBtnLabel.textContent = dict.label;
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

  function t(key, fallbackText) {
    const clean = getLanguage();
    const dict = TRANSLATIONS[clean] || TRANSLATIONS.ar;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    if (Object.prototype.hasOwnProperty.call(TRANSLATIONS.ar, key)) return TRANSLATIONS.ar[key];
    return fallbackText || key;
  }

  global.ARAMKY_I18N = {
    translations: TRANSLATIONS,
    supportedLanguages: SUPPORTED_LANGS,
    getLanguage,
    getNextLanguage,
    setLanguage,
    applyLanguageToDom,
    t
  };
})(window);
