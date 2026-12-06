/* ============================================================================
 * ARAMKY Gold OS — Unified Application Logic (app.js)
 * Built on the specifications of index (12)_3.html
 * ============================================================================ */

const MITHQAL_GRAMS = 5.0;
const KARAT_FACTORS = {
  24: 1.0,
  22: 22 / 24,
  21: 21 / 24,
  18: 18 / 24,
  9: 9 / 24
};

const STORAGE_KEY_STATE = "aramky_gold_os_unified_state_v1";
const STORAGE_KEY_SESSION = "aramky_gold_os_session_v1";

const DEFAULT_STATE = {
  lang: "ar",
  edition: "mark", // "mark" | "studio"
  authTab: "login", // "login" | "register"
  paymentMode: "CASH", // "CASH" | "ELECTRONIC" | "DEBT"
  shop: {
    name: "صياغة الكاظمية للذهب",
    address: "بغداد — الكاظمية، قرب الصحن الشريف",
    phone: "07700000000",
    usd100Rate: 150000, // سعر صرف 100 دولار بالدينار العراقي
    mithqal21Rate: 525000 // سعر مثقال عيار 21 (5 غرام) بالدينار العراقي
  },
  subscription: {
    plan: "Mark",
    status: "ACTIVE",
    expiresAt: "2027-06-30"
  },
  inventory: [
    { id: "item-1", code: "GLD-2101", name: "سوار عراقي عيار 21", karat: 21, weight: 12.5, qty: 3, wagePerGram: 8000 },
    { id: "item-2", code: "GLD-2102", name: "محبس ذهب عيار 21", karat: 21, weight: 4.2, qty: 6, wagePerGram: 7000 },
    { id: "item-3", code: "GLD-1801", name: "قلادة ناعمة عيار 18", karat: 18, weight: 6.8, qty: 4, wagePerGram: 11000 },
    { id: "item-4", code: "GLD-2401", name: "ليرة ذهب عيار 24", karat: 24, weight: 8.0, qty: 2, wagePerGram: 4000 }
  ],
  cart: [],
  invoices: [],
  scrapPurchases: [],
  debts: [
    {
      id: "debt-1",
      partyName: "أبو علي الصائغ",
      type: "CASH",
      direction: "RECEIVABLE",
      amountIqd: 1250000,
      goldGrams: 0,
      karat: 21,
      notes: "باقي حساب تصنيع",
      createdAt: new Date().toISOString()
    },
    {
      id: "debt-2",
      partyName: "مكتب الرافدين للسبائك",
      type: "GOLD",
      direction: "PAYABLE",
      amountIqd: 0,
      goldGrams: 15.0,
      karat: 21,
      notes: "أمانة ذهب عيار 21",
      createdAt: new Date().toISOString()
    }
  ],
  stocktakes: [],
  tickets: []
};

let appState = loadInitialState();
let currentUser = loadSession();

/* ==================== التهيئة والحفظ ==================== */
function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      shop: { ...structuredClone(DEFAULT_STATE.shop), ...(parsed.shop || {}) },
      subscription: { ...structuredClone(DEFAULT_STATE.subscription), ...(parsed.subscription || {}) }
    };
  } catch (err) {
    console.error("Failed to load state:", err);
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
    if (window.ARAMKY_CORE && typeof window.ARAMKY_CORE.syncState === "function") {
      window.ARAMKY_CORE.syncState(appState);
    }
  } catch (err) {
    console.error("Failed to save state:", err);
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  currentUser = user;
  if (user) {
    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEY_SESSION);
  }
}

/* ==================== أدوات التنسيق وحسابات المثقال والدولار ==================== */
function formatNum(num, decimals = 0) {
  const n = Number(num || 0);
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function formatIqd(amount) {
  return `${formatNum(Math.round(Number(amount || 0)), 0)} د.ع`;
}

function formatGrams(grams) {
  return `${formatNum(Number(grams || 0), 2)} غ`;
}

/**
 * يحسب سعر المثقال (5 غرام) لأي عيار اعتماداً على سعر مثقال عيار 21
 * أو نسبة النقاء مقابل عيار 24
 */
function getMithqalPriceByKarat(karat) {
  const k = Number(karat || 21);
  const mithqal21 = Number(appState.shop.mithqal21Rate || 525000);
  const ratioTo21 = (KARAT_FACTORS[k] || KARAT_FACTORS[21]) / KARAT_FACTORS[21];
  return Math.round(mithqal21 * ratioTo21);
}

/**
 * يحسب سعر الغرام الواحد لأي عيار (المثقال = 5 غرام)
 */
function getGramPriceByKarat(karat) {
  return getMithqalPriceByKarat(karat) / MITHQAL_GRAMS;
}

/**
 * يحسب قيمة قطعة ذهب: (سعر الغرام للعيار + أجرة الغرام) * الوزن
 */
function calculateItemTotalIqd(weightGrams, karat, wagePerGram = 0) {
  const w = Math.max(0, Number(weightGrams || 0));
  const gramPrice = getGramPriceByKarat(karat);
  const wage = Math.max(0, Number(wagePerGram || 0));
  return Math.round((gramPrice + wage) * w);
}

/**
 * يفصل المبلغ بالدينار إلى عدد أوراق 100$ والباقي بالدينار العراقي
 */
function splitUsd100AndRemainder(totalIqd) {
  const rate100 = Math.max(1, Number(appState.shop.usd100Rate || 150000));
  const cleanIqd = Math.max(0, Math.round(Number(totalIqd || 0)));
  const bills100 = Math.floor(cleanIqd / rate100);
  const remainderIqd = cleanIqd - bills100 * rate100;
  return {
    bills100,
    usdAmount: bills100 * 100,
    remainderIqd
  };
}

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const colors = {
    success: "bg-emerald-900 text-white border-emerald-700",
    error: "bg-red-900 text-white border-red-700",
    info: "bg-[#1a1714] text-white border-[#9c7822]"
  };
  const toast = document.createElement("div");
  toast.className = `px-4 py-2.5 rounded-2xl border shadow-xl text-xs font-bold transition-all ${colors[type] || colors.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}

/* ==================== اللغة والوضع (Mark / Studio) ==================== */
function setLanguage(lang) {
  appState.lang = ["ar", "en", "ku"].includes(lang) ? lang : "ar";
  const isRtl = appState.lang === "ar" || appState.lang === "ku";
  document.documentElement.lang = appState.lang;
  document.documentElement.dir = isRtl ? "rtl" : "ltr";

  const selectEl = document.getElementById("header-lang-select");
  if (selectEl) selectEl.value = appState.lang;

  ["ar", "en", "ku"].forEach((code) => {
    const btn = document.getElementById(`lang-btn-login-${code}`);
    if (!btn) return;
    if (code === appState.lang) {
      btn.className = "px-3 py-1 rounded-full text-xs font-bold border border-[#9c7822] bg-[#9c7822] text-white transition";
    } else {
      btn.className = "px-3 py-1 rounded-full text-xs font-bold border border-[#dcd6c8] bg-white text-[#4f4941] hover:border-[#9c7822] transition";
    }
  });

  if (window.ARAMKY_I18N && typeof window.ARAMKY_I18N.apply === "function") {
    window.ARAMKY_I18N.apply(appState.lang);
  }
  saveState();
}

function switchEdition(edition) {
  appState.edition = edition === "studio" ? "studio" : "mark";
  const markBtn = document.getElementById("edition-btn-mark");
  const studioBtn = document.getElementById("edition-btn-studio");
  const badge = document.getElementById("header-plan-badge");

  if (appState.edition === "studio") {
    studioBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-[#1a1714] text-[#f3d27a] shadow-sm transition";
    markBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold text-[#6d665c] hover:text-[#1a1714] transition";
    if (badge) badge.textContent = "Studio";
    if (window.ARAMKY_STUDIO && typeof window.ARAMKY_STUDIO.onEditionChange === "function") {
      window.ARAMKY_STUDIO.onEditionChange("studio", appState);
    }
  } else {
    markBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1a1714] shadow-sm transition";
    studioBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold text-[#6d665c] hover:text-[#1a1714] transition";
    if (badge) badge.textContent = "Mark";
    if (window.ARAMKY_STUDIO && typeof window.ARAMKY_STUDIO.onEditionChange === "function") {
      window.ARAMKY_STUDIO.onEditionChange("mark", appState);
    }
  }
  saveState();
  renderAll();
}

/* ==================== تسجيل الدخول والحسابات ==================== */
function switchAuthTab(tab) {
  appState.authTab = tab === "register" ? "register" : "login";
  const loginForm = document.getElementById("login-form");
  const regForm = document.getElementById("register-form");
  const loginTab = document.getElementById("auth-tab-login");
  const regTab = document.getElementById("auth-tab-register");

  if (appState.authTab === "register") {
    loginForm.classList.add("hidden");
    regForm.classList.remove("hidden");
    regTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl bg-white text-[#1a1714] shadow-sm transition";
    loginTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl text-[#6d665c] hover:text-[#1a1714] transition";
  } else {
    regForm.classList.add("hidden");
    loginForm.classList.remove("hidden");
    loginTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl bg-white text-[#1a1714] shadow-sm transition";
    regTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl text-[#6d665c] hover:text-[#1a1714] transition";
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();
  const identifier = document.getElementById("login-identifier").value.trim();
  const password = document.getElementById("login-password").value;
  const errBox = document.getElementById("login-error");

  if (!identifier || !password) {
    errBox.textContent = "يرجى إدخال بيانات الدخول وكلمة المرور.";
    errBox.classList.remove("hidden");
    return;
  }

  errBox.classList.add("hidden");
  saveSession({
    id: "user-" + Date.now(),
    identifier,
    shopName: appState.shop.name,
    role: identifier.toLowerCase().includes("admin") ? "ADMIN" : "MERCHANT"
  });
  enterAppShell();
  showToast("تم تسجيل الدخول بنجاح", "success");
}

function handleRegisterSubmit(event) {
  event.preventDefault();
  const shopName = document.getElementById("reg-shop-name").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const phone = document.getElementById("reg-phone").value.trim();
  const password = document.getElementById("reg-password").value;
  const errBox = document.getElementById("register-error");

  if (!shopName || !email || password.length < 6) {
    errBox.textContent = "يرجى إكمال الحقول المطلوبة وكلمة مرور 6 أحرف فأكثر.";
    errBox.classList.remove("hidden");
    return;
  }

  errBox.classList.add("hidden");
  appState.shop.name = shopName;
  appState.shop.phone = phone;
  saveState();

  saveSession({
    id: "user-" + Date.now(),
    identifier: email,
    shopName,
    role: "MERCHANT"
  });
  enterAppShell();
  showToast("تم إنشاء الحساب وتفعيل النظام", "success");
}

function quickDemoLogin(edition = "mark") {
  switchEdition(edition);
  saveSession({
    id: "demo-user",
    identifier: "demo@aramky.iq",
    shopName: appState.shop.name,
    role: "MERCHANT"
  });
  enterAppShell();
  showToast(`تم الدخول السريع بوضع ${edition.toUpperCase()}`, "success");
}

function logoutUser() {
  saveSession(null);
  document.getElementById("app-shell").classList.add("hidden");
  document.getElementById("login-screen").classList.remove("hidden");
  showToast("تم تسجيل الخروج");
}

function enterAppShell() {
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("app-shell").classList.remove("hidden");
  renderAll();
}

/* ==================== التنقل بين الأقسام ==================== */
function switchView(viewName) {
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.add("hidden");
  });
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const isActive = btn.dataset.nav === viewName;
    btn.className = isActive
      ? "nav-tab flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 border-[#9c7822] text-[#7c5b10] whitespace-nowrap transition"
      : "nav-tab flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 border-transparent text-[#6d665c] hover:text-[#1a1714] whitespace-nowrap transition";
  });

  if (viewName === "stocktake") renderStocktake();
  if (viewName === "reports") renderReports();
  if (viewName === "storefront") populateStorefrontForm();
  if (viewName === "subscription") renderSubscription();
}

/* ==================== أسعار السوق والكاشير (POS) ==================== */
function updateMarketRatesFromPOS() {
  const usdInput = document.getElementById("pos-usd-rate-input");
  const m21Input = document.getElementById("pos-mithqal21-input");
  const newUsd = Number(usdInput?.value);
  const newM21 = Number(m21Input?.value);

  if (newUsd > 1000) appState.shop.usd100Rate = Math.round(newUsd);
  if (newM21 > 10000) appState.shop.mithqal21Rate = Math.round(newM21);

  saveState();
  renderMarketSummary();
  renderPOSItems();
  renderCart();
  calculateScrapPreview();
  showToast("تم تحديث أسعار السوق", "success");
}

function renderMarketSummary() {
  const m24 = getMithqalPriceByKarat(24);
  const m21 = getMithqalPriceByKarat(21);
  const m18 = getMithqalPriceByKarat(18);
  const g21 = getGramPriceByKarat(21);

  document.getElementById("header-brand-name").textContent = appState.shop.name || "ARAMKY Gold OS";
  document.getElementById("header-shop-subtitle").textContent = appState.shop.address || "أرامكي للحلول الرقمية";
  document.getElementById("header-mithqal-21").textContent = formatIqd(m21);
  document.getElementById("header-usd-100").textContent = formatIqd(appState.shop.usd100Rate);

  document.getElementById("pos-price-24").textContent = formatIqd(m24);
  document.getElementById("pos-price-21").textContent = formatIqd(m21);
  document.getElementById("pos-price-18").textContent = formatIqd(m18);
  document.getElementById("pos-gram-21").textContent = formatIqd(g21);

  const usdInput = document.getElementById("pos-usd-rate-input");
  const m21Input = document.getElementById("pos-mithqal21-input");
  if (usdInput && document.activeElement !== usdInput) usdInput.value = appState.shop.usd100Rate;
  if (m21Input && document.activeElement !== m21Input) m21Input.value = appState.shop.mithqal21Rate;
}

function renderPOSItems() {
  const grid = document.getElementById("pos-items-grid");
  if (!grid) return;

  const query = (document.getElementById("pos-search-input")?.value || "").trim().toLowerCase();
  const karatFilter = document.getElementById("pos-karat-filter")?.value || "ALL";

  const filtered = appState.inventory.filter((item) => {
    const matchesKarat = karatFilter === "ALL" || String(item.karat) === String(karatFilter);
    const matchesQuery =
      !query ||
      String(item.name).toLowerCase().includes(query) ||
      String(item.code).toLowerCase().includes(query);
    return matchesKarat && matchesQuery && Number(item.qty || 0) > 0;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-xs text-[#8a8275]">لا توجد قطع مطابقة في المخزن</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const unitTotal = calculateItemTotalIqd(item.weight, item.karat, item.wagePerGram);
      return `
        <div class="p-3.5 rounded-2xl border border-[#e7e1d5] bg-[#fcfbf8] hover:border-[#9c7822] transition flex flex-col justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-md bg-[#f2ece0] text-[#6d5110]">${item.code}</span>
              <span class="text-xs font-extrabold text-[#7c5b10]">عيار ${item.karat}</span>
            </div>
            <div class="font-bold text-sm text-[#1a1714]">${item.name}</div>
            <div class="flex items-center justify-between text-xs text-[#6d665c] font-mono-num">
              <span>الوزن: ${formatGrams(item.weight)}</span>
              <span>المتوفر: ${item.qty}</span>
            </div>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-[#efeae0]">
            <strong class="text-xs sm:text-sm font-mono-num text-[#1a1714]">${formatIqd(unitTotal)}</strong>
            <button type="button" onclick="addInventoryItemToCart('${item.id}')" class="px-3 py-1.5 rounded-xl bg-[#9c7822] hover:bg-[#816218] text-white text-xs font-bold transition">
              إضافة
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

function addInventoryItemToCart(itemId) {
  const invItem = appState.inventory.find((x) => x.id === itemId);
  if (!invItem || invItem.qty <= 0) {
    showToast("القطعة غير متوفرة بالمخزن", "error");
    return;
  }

  const existing = appState.cart.find((c) => c.inventoryId === itemId);
  if (existing) {
    if (existing.qty + 1 > invItem.qty) {
      showToast("الكمية المطلوبة تتجاوز المتوفر في المخزن", "error");
      return;
    }
    existing.qty += 1;
  } else {
    appState.cart.push({
      cartId: "cart-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      inventoryId: invItem.id,
      code: invItem.code,
      name: invItem.name,
      karat: Number(invItem.karat),
      weight: Number(invItem.weight),
      wagePerGram: Number(invItem.wagePerGram || 0),
      qty: 1
    });
  }

  renderCart();
  showToast(`تمت إضافة "${invItem.name}" للفاتورة`, "success");
}

function addCustomItemToCart() {
  const name = document.getElementById("custom-item-name").value.trim();
  const karat = Number(document.getElementById("custom-item-karat").value || 21);
  const weight = Number(document.getElementById("custom-item-weight").value || 0);
  const wagePerGram = Number(document.getElementById("custom-item-wage").value || 0);

  if (!name || weight <= 0) {
    showToast("أدخل اسم القطعة ووزنها بالغرام", "error");
    return;
  }

  appState.cart.push({
    cartId: "custom-" + Date.now(),
    inventoryId: null,
    code: "CUSTOM",
    name,
    karat,
    weight,
    wagePerGram,
    qty: 1
  });

  document.getElementById("custom-item-name").value = "";
  document.getElementById("custom-item-weight").value = "";
  document.getElementById("custom-item-wage").value = "";
  renderCart();
  showToast("تمت إضافة القطعة السريعة", "success");
}

function removeCartItem(cartId) {
  appState.cart = appState.cart.filter((c) => c.cartId !== cartId);
  renderCart();
}

function clearCart() {
  appState.cart = [];
  const disc = document.getElementById("pos-discount-input");
  if (disc) disc.value = 0;
  renderCart();
}

function setPaymentMode(mode) {
  appState.paymentMode = mode;
  ["CASH", "ELECTRONIC", "DEBT"].forEach((m) => {
    const btn = document.getElementById(`pay-mode-${m}`);
    if (!btn) return;
    if (m === mode) {
      btn.className = "py-2 rounded-xl border border-[#9c7822] bg-[#9c7822] text-white text-xs font-bold transition";
    } else {
      btn.className = "py-2 rounded-xl border border-[#dcd6c8] bg-white text-[#4f4941] text-xs font-bold transition";
    }
  });
}

function getCartCalculations() {
  let totalWeight = 0;
  let subtotalIqd = 0;

  const lines = appState.cart.map((item) => {
    const lineWeight = Number(item.weight || 0) * Number(item.qty || 1);
    const lineTotal = calculateItemTotalIqd(lineWeight, item.karat, item.wagePerGram);
    totalWeight += lineWeight;
    subtotalIqd += lineTotal;
    return {
      ...item,
      lineWeight,
      lineTotal
    };
  });

  const discountIqd = Math.max(0, Number(document.getElementById("pos-discount-input")?.value || 0));
  const grandTotalIqd = Math.max(0, subtotalIqd - discountIqd);
  const usdSplit = splitUsd100AndRemainder(grandTotalIqd);

  return {
    lines,
    totalWeight,
    subtotalIqd,
    discountIqd,
    grandTotalIqd,
    ...usdSplit
  };
}

function renderCart() {
  const listEl = document.getElementById("pos-cart-list");
  if (!listEl) return;

  const calc = getCartCalculations();

  if (!calc.lines.length) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-[#8a8275]">السلة فارغة — اختر قطعة من القائمة</div>`;
  } else {
    listEl.innerHTML = calc.lines
      .map(
        (line) => `
          <div class="p-3 rounded-2xl border border-[#ece7dc] bg-[#fcfbf8] flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-bold text-xs sm:text-sm text-[#1a1714] truncate">${line.name} <span class="text-[#7c5b10]">(عيار ${line.karat})</span></div>
              <div class="text-[11px] font-mono-num text-[#6d665c]">الوزن: ${formatGrams(line.lineWeight)} × ${line.qty}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <strong class="text-xs sm:text-sm font-mono-num text-[#1a1714]">${formatIqd(line.lineTotal)}</strong>
              <button type="button" onclick="removeCartItem('${line.cartId}')" class="text-red-600 hover:text-red-800 p-1">
                <span class="material-symbols-outlined text-base">delete</span>
              </button>
            </div>
          </div>
        `
      )
      .join("");
  }

  document.getElementById("cart-total-weight").textContent = formatGrams(calc.totalWeight);
  document.getElementById("cart-subtotal-iqd").textContent = formatIqd(calc.subtotalIqd);
  document.getElementById("cart-grand-total-iqd").textContent = formatIqd(calc.grandTotalIqd);
  document.getElementById("cart-usd-100-bills").textContent = `${calc.bills100} ورقة (${formatNum(calc.usdAmount)}$)`;
  document.getElementById("cart-remainder-iqd").textContent = formatIqd(calc.remainderIqd);
}

function completeSaleInvoice() {
  const calc = getCartCalculations();
  if (!calc.lines.length) {
    showToast("السلة فارغة، أضف قطعة أولاً", "error");
    return;
  }

  const customerName = document.getElementById("pos-customer-name").value.trim() || "زبون نقدي";
  const customerPhone = document.getElementById("pos-customer-phone").value.trim();
  const remainderMethod = document.getElementById("pos-remainder-method").value;

  // خصم الكميات من المخزن
  calc.lines.forEach((line) => {
    if (line.inventoryId) {
      const inv = appState.inventory.find((x) => x.id === line.inventoryId);
      if (inv) inv.qty = Math.max(0, Number(inv.qty || 0) - Number(line.qty || 1));
    }
  });

  const invoice = {
    id: "INV-" + Date.now().toString().slice(-6),
    createdAt: new Date().toISOString(),
    customerName,
    customerPhone,
    paymentMode: appState.paymentMode,
    remainderMethod,
    items: calc.lines,
    totalWeight: calc.totalWeight,
    subtotalIqd: calc.subtotalIqd,
    discountIqd: calc.discountIqd,
    grandTotalIqd: calc.grandTotalIqd,
    bills100: calc.bills100,
    usdAmount: calc.usdAmount,
    remainderIqd: calc.remainderIqd
  };

  appState.invoices.unshift(invoice);

  // إذا كان الدفع آجل (دين) يسجل تلقائياً في دفتر الديون المالية
  if (appState.paymentMode === "DEBT" && calc.grandTotalIqd > 0) {
    appState.debts.unshift({
      id: "debt-" + Date.now(),
      partyName: customerName,
      type: "CASH",
      direction: "RECEIVABLE",
      amountIqd: calc.grandTotalIqd,
      goldGrams: 0,
      karat: 21,
      notes: `فاتورة آجلة رقم ${invoice.id}`,
      createdAt: invoice.createdAt
    });
  }

  saveState();
  printInvoiceReceipt(invoice);
  clearCart();
  document.getElementById("pos-customer-name").value = "";
  document.getElementById("pos-customer-phone").value = "";
  renderPOSItems();
  renderDebts();
  renderReports();
  showToast(`تم إصدار الفاتورة ${invoice.id}`, "success");
}

function printInvoiceReceipt(invoice) {
  const area = document.getElementById("print-receipt-area");
  if (!area) return;

  const rowsHtml = invoice.items
    .map(
      (it) => `
        <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <span>${it.name} (${it.karat}k - ${formatGrams(it.lineWeight)})</span>
          <strong>${formatNum(it.lineTotal)}</strong>
        </div>
      `
    )
    .join("");

  area.innerHTML = `
    <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:8px;margin-bottom:8px;">
      <div style="font-weight:800;font-size:15px;">${appState.shop.name}</div>
      <div style="font-size:11px;">${appState.shop.address}</div>
      <div style="font-size:11px;">فاتورة: ${invoice.id} | ${new Date(invoice.createdAt).toLocaleString("ar-IQ")}</div>
    </div>
    <div style="margin-bottom:8px;font-size:11px;">
      <div>الزبون: <strong>${invoice.customerName}</strong></div>
      <div>طريقة الدفع: <strong>${invoice.paymentMode}</strong></div>
    </div>
    <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:6px 0;margin-bottom:8px;">
      ${rowsHtml}
    </div>
    <div style="font-size:12px;">
      <div style="display:flex;justify-content:space-between;"><span>إجمالي الوزن:</span><strong>${formatGrams(invoice.totalWeight)}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>الإجمالي النهائي:</span><strong>${formatIqd(invoice.grandTotalIqd)}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>أوراق 100$:</span><strong>${invoice.bills100} ورقة (${invoice.usdAmount}$)</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>الباقي أقل من 100$:</span><strong>${formatIqd(invoice.remainderIqd)} (${invoice.remainderMethod === "ELECTRONIC" ? "إلكتروني" : "كاش"})</strong></div>
    </div>
  `;
  area.classList.remove("hidden");
  window.print();
  setTimeout(() => area.classList.add("hidden"), 500);
}

/* ==================== شراء الكسر ==================== */
function calculateScrapPreview() {
  const karat = Number(document.getElementById("scrap-karat")?.value || 21);
  const weight = Number(document.getElementById("scrap-weight")?.value || 0);
  const totalIqd = Math.round(weight * getGramPriceByKarat(karat));
  const split = splitUsd100AndRemainder(totalIqd);

  const iqdEl = document.getElementById("scrap-preview-iqd");
  const usdEl = document.getElementById("scrap-preview-usd");
  if (iqdEl) iqdEl.textContent = formatIqd(totalIqd);
  if (usdEl) usdEl.textContent = `${split.bills100} ورقة (${split.usdAmount}$) + ${formatIqd(split.remainderIqd)}`;
  return totalIqd;
}

function handleScrapSubmit(event) {
  event.preventDefault();
  const sellerName = document.getElementById("scrap-seller-name").value.trim();
  const sellerPhone = document.getElementById("scrap-seller-phone").value.trim();
  const karat = Number(document.getElementById("scrap-karat").value || 21);
  const weight = Number(document.getElementById("scrap-weight").value || 0);
  const notes = document.getElementById("scrap-notes").value.trim();

  if (!sellerName || weight <= 0) {
    showToast("يرجى إدخال اسم البائع والوزن الصحيح", "error");
    return;
  }

  const totalIqd = calculateScrapPreview();
  appState.scrapPurchases.unshift({
    id: "SCR-" + Date.now().toString().slice(-6),
    sellerName,
    sellerPhone,
    karat,
    weight,
    totalIqd,
    notes,
    createdAt: new Date().toISOString()
  });

  saveState();
  document.getElementById("scrap-form").reset();
  calculateScrapPreview();
  renderScrapHistory();
  showToast("تم تسجيل عملية شراء الكسر", "success");
}

function renderScrapHistory() {
  const list = document.getElementById("scrap-history-list");
  if (!list) return;

  if (!appState.scrapPurchases.length) {
    list.innerHTML = `<div class="text-center py-8 text-xs text-[#8a8275]">لا توجد عمليات شراء كسر مسجلة</div>`;
    return;
  }

  list.innerHTML = appState.scrapPurchases
    .map(
      (sc) => `
        <div class="p-3.5 rounded-2xl border border-[#ece7dc] bg-[#fcfbf8] flex items-center justify-between gap-2">
          <div>
            <div class="font-bold text-sm text-[#1a1714]">${sc.sellerName} <span class="text-xs text-[#7c5b10]">(عيار ${sc.karat})</span></div>
            <div class="text-xs font-mono-num text-[#6d665c]">الوزن: ${formatGrams(sc.weight)} ${sc.notes ? "• " + sc.notes : ""}</div>
          </div>
          <div class="text-left">
            <div class="font-extrabold text-sm font-mono-num text-[#1a1714]">${formatIqd(sc.totalIqd)}</div>
            <div class="text-[10px] text-[#8a8275]">${new Date(sc.createdAt).toLocaleDateString("ar-IQ")}</div>
          </div>
        </div>
      `
    )
    .join("");
}

/* ==================== المخزن والباركود ==================== */
function openInventoryModal(editId = null) {
  const modal = document.getElementById("inventory-modal");
  const title = document.getElementById("inventory-modal-title");
  document.getElementById("inventory-item-form").reset();
  document.getElementById("inv-edit-id").value = "";

  if (editId) {
    const item = appState.inventory.find((x) => x.id === editId);
    if (item) {
      title.textContent = "تعديل قطعة ذهب";
      document.getElementById("inv-edit-id").value = item.id;
      document.getElementById("inv-name").value = item.name;
      document.getElementById("inv-code").value = item.code;
      document.getElementById("inv-karat").value = item.karat;
      document.getElementById("inv-weight").value = item.weight;
      document.getElementById("inv-qty").value = item.qty;
      document.getElementById("inv-wage").value = item.wagePerGram;
    }
  } else {
    title.textContent = "إضافة قطعة ذهب";
  }

  modal.classList.remove("hidden");
}

function closeInventoryModal() {
  document.getElementById("inventory-modal").classList.add("hidden");
}

function handleInventorySave(event) {
  event.preventDefault();
  const editId = document.getElementById("inv-edit-id").value;
  const payload = {
    code: document.getElementById("inv-code").value.trim(),
    name: document.getElementById("inv-name").value.trim(),
    karat: Number(document.getElementById("inv-karat").value || 21),
    weight: Number(document.getElementById("inv-weight").value || 0),
    qty: Math.max(0, Number(document.getElementById("inv-qty").value || 1)),
    wagePerGram: Math.max(0, Number(document.getElementById("inv-wage").value || 0))
  };

  if (!payload.name || !payload.code || payload.weight <= 0) {
    showToast("يرجى إدخال بيانات القطعة بشكل صحيح", "error");
    return;
  }

  if (editId) {
    const idx = appState.inventory.findIndex((x) => x.id === editId);
    if (idx !== -1) {
      appState.inventory[idx] = { ...appState.inventory[idx], ...payload };
      showToast("تم تحديث القطعة في المخزن", "success");
    }
  } else {
    appState.inventory.unshift({
      id: "item-" + Date.now(),
      ...payload
    });
    showToast("تمت إضافة القطعة إلى المخزن", "success");
  }

  saveState();
  closeInventoryModal();
  renderInventory();
  renderPOSItems();
}

function deleteInventoryItem(itemId) {
  appState.inventory = appState.inventory.filter((x) => x.id !== itemId);
  saveState();
  renderInventory();
  renderPOSItems();
  showToast("تم حذف القطعة من المخزن");
}

function renderInventory() {
  const tbody = document.getElementById("inventory-table-body");
  if (!tbody) return;

  if (!appState.inventory.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-xs text-[#8a8275]">المخزن فارغ حالياً</td></tr>`;
    return;
  }

  tbody.innerHTML = appState.inventory
    .map(
      (item) => `
        <tr class="hover:bg-[#faf8f3]">
          <td class="py-3 px-3 font-mono-num font-bold text-[#6d5110]">${item.code}</td>
          <td class="py-3 px-3 font-bold text-[#1a1714]">${item.name}</td>
          <td class="py-3 px-3 font-bold">عيار ${item.karat}</td>
          <td class="py-3 px-3 font-mono-num">${formatGrams(item.weight)}</td>
          <td class="py-3 px-3 font-mono-num font-bold">${item.qty}</td>
          <td class="py-3 px-3 font-mono-num">${formatIqd(item.wagePerGram)}</td>
          <td class="py-3 px-3">
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="openInventoryModal('${item.id}')" class="px-2.5 py-1 rounded-lg bg-[#f3efe6] hover:bg-[#e7e0cf] text-xs font-bold text-[#1a1714]">تعديل</button>
              <button type="button" onclick="deleteInventoryItem('${item.id}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700">حذف</button>
            </div>
          </td>
        </tr>
      `
    )
    .join("");
}

/* ==================== الديون (مالي / ذهب) ==================== */
function toggleDebtInputs() {
  const type = document.getElementById("debt-type")?.value || "CASH";
  const cashBox = document.getElementById("debt-cash-fields");
  const goldBox = document.getElementById("debt-gold-fields");
  if (type === "GOLD") {
    cashBox.classList.add("hidden");
    goldBox.classList.remove("hidden");
  } else {
    goldBox.classList.add("hidden");
    cashBox.classList.remove("hidden");
  }
}

function handleDebtSubmit(event) {
  event.preventDefault();
  const partyName = document.getElementById("debt-party-name").value.trim();
  const type = document.getElementById("debt-type").value;
  const direction = document.getElementById("debt-direction").value;
  const amountIqd = Number(document.getElementById("debt-amount-iqd").value || 0);
  const goldGrams = Number(document.getElementById("debt-gold-grams").value || 0);
  const karat = Number(document.getElementById("debt-gold-karat").value || 21);
  const notes = document.getElementById("debt-notes").value.trim();

  if (!partyName) {
    showToast("أدخل اسم الطرف", "error");
    return;
  }
  if (type === "CASH" && amountIqd <= 0) {
    showToast("أدخل المبلغ بالدينار", "error");
    return;
  }
  if (type === "GOLD" && goldGrams <= 0) {
    showToast("أدخل وزن الذهب بالغرام", "error");
    return;
  }

  appState.debts.unshift({
    id: "debt-" + Date.now(),
    partyName,
    type,
    direction,
    amountIqd: type === "CASH" ? amountIqd : 0,
    goldGrams: type === "GOLD" ? goldGrams : 0,
    karat,
    notes,
    createdAt: new Date().toISOString()
  });

  saveState();
  document.getElementById("debt-form").reset();
  toggleDebtInputs();
  renderDebts();
  showToast("تمت إضافة السجل إلى دفتر الديون", "success");
}

function settleDebt(debtId) {
  appState.debts = appState.debts.filter((d) => d.id !== debtId);
  saveState();
  renderDebts();
  showToast("تم تسوية السجل وحذفه", "success");
}

function renderDebts() {
  let cashRec = 0;
  let cashPay = 0;
  let goldRec = 0;
  let goldPay = 0;

  appState.debts.forEach((d) => {
    if (d.type === "CASH") {
      if (d.direction === "RECEIVABLE") cashRec += Number(d.amountIqd || 0);
      else cashPay += Number(d.amountIqd || 0);
    } else {
      if (d.direction === "RECEIVABLE") goldRec += Number(d.goldGrams || 0);
      else goldPay += Number(d.goldGrams || 0);
    }
  });

  document.getElementById("debt-summary-cash-receivable").textContent = formatIqd(cashRec);
  document.getElementById("debt-summary-cash-payable").textContent = formatIqd(cashPay);
  document.getElementById("debt-summary-gold-receivable").textContent = formatGrams(goldRec);
  document.getElementById("debt-summary-gold-payable").textContent = formatGrams(goldPay);

  const listEl = document.getElementById("debts-list");
  if (!listEl) return;

  if (!appState.debts.length) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-[#8a8275]">لا توجد ديون مسجلة</div>`;
    return;
  }

  listEl.innerHTML = appState.debts
    .map((d) => {
      const isRec = d.direction === "RECEIVABLE";
      const dirLabel = isRec ? "يطلبهم (+)" : "يطلبوك (-)";
      const dirBadge = isRec ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-800 border-red-200";
      const valueText =
        d.type === "CASH"
          ? formatIqd(d.amountIqd)
          : `${formatGrams(d.goldGrams)} (عيار ${d.karat})`;

      return `
        <div class="p-3.5 rounded-2xl border border-[#ece7dc] bg-[#fcfbf8] flex items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm text-[#1a1714]">${d.partyName}</span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full border ${dirBadge}">${dirLabel}</span>
            </div>
            <div class="text-xs text-[#6d665c]">${d.type === "CASH" ? "دين مالي" : "دين ذهب"} ${d.notes ? "• " + d.notes : ""}</div>
          </div>
          <div class="flex items-center gap-2.5 shrink-0">
            <strong class="text-sm font-mono-num text-[#1a1714]">${valueText}</strong>
            <button type="button" onclick="settleDebt('${d.id}')" class="px-2.5 py-1 rounded-xl bg-white border border-[#dcd6c8] hover:bg-emerald-50 text-xs font-bold text-emerald-800">تسوية</button>
          </div>
        </div>
      `;
    })
    .join("");
}

/* ==================== جرد المثقال ==================== */
function renderStocktake() {
  const grid = document.getElementById("stocktake-summary-grid");
  const hist = document.getElementById("stocktake-history");
  if (!grid || !hist) return;

  const totalsByKarat = {};
  let totalGrams = 0;

  appState.inventory.forEach((item) => {
    const g = Number(item.weight || 0) * Number(item.qty || 1);
    totalGrams += g;
    totalsByKarat[item.karat] = (totalsByKarat[item.karat] || 0) + g;
  });

  const mithqalsTotal = totalGrams / MITHQAL_GRAMS;

  grid.innerHTML = `
    <div class="p-4 rounded-2xl bg-[#faf8f3] border border-[#e8e2d5]">
      <div class="text-xs text-[#6d665c]">إجمالي وزن المخزن</div>
      <div class="text-lg font-extrabold font-mono-num text-[#1a1714] mt-1">${formatGrams(totalGrams)}</div>
    </div>
    <div class="p-4 rounded-2xl bg-[#faf8f3] border border-[#e8e2d5]">
      <div class="text-xs text-[#6d665c]">ما يعادل بالمثقال (5 غ)</div>
      <div class="text-lg font-extrabold font-mono-num text-[#7c5b10] mt-1">${formatNum(mithqalsTotal, 2)} مثقال</div>
    </div>
    <div class="p-4 rounded-2xl bg-[#faf8f3] border border-[#e8e2d5]">
      <div class="text-xs text-[#6d665c]">توزيع العيارات</div>
      <div class="text-xs font-mono-num font-bold text-[#1a1714] mt-1.5">
        ${Object.entries(totalsByKarat).map(([k, g]) => `عيار ${k}: ${formatGrams(g)}`).join(" | ") || "لا يوجد"}
      </div>
    </div>
  `;

  hist.innerHTML = appState.stocktakes.length
    ? appState.stocktakes
        .map(
          (st) => `
            <div class="p-3 rounded-xl border border-[#ece7dc] bg-[#fcfbf8] flex justify-between text-xs">
              <span>محضر جرد بتاريخ <strong>${new Date(st.createdAt).toLocaleString("ar-IQ")}</strong></span>
              <span class="font-mono-num font-bold">${formatGrams(st.totalGrams)} (${formatNum(st.totalGrams / MITHQAL_GRAMS, 2)} مثقال)</span>
            </div>
          `
        )
        .join("")
    : `<div class="text-xs text-[#8a8275]">لم يتم اعتماد محاضر جرد بعد</div>`;
}

function saveStocktakeSnapshot() {
  const totalGrams = appState.inventory.reduce(
    (sum, item) => sum + Number(item.weight || 0) * Number(item.qty || 1),
    0
  );
  appState.stocktakes.unshift({
    id: "STK-" + Date.now(),
    totalGrams,
    createdAt: new Date().toISOString()
  });
  saveState();
  renderStocktake();
  showToast("تم اعتماد محضر الجرد", "success");
}

/* ==================== التقارير والتصدير ==================== */
function renderReports() {
  const totalSales = appState.invoices.reduce((sum, inv) => sum + Number(inv.grandTotalIqd || 0), 0);
  const totalWeight = appState.invoices.reduce((sum, inv) => sum + Number(inv.totalWeight || 0), 0);

  document.getElementById("report-total-sales").textContent = formatIqd(totalSales);
  document.getElementById("report-invoices-count").textContent = String(appState.invoices.length);
  document.getElementById("report-total-weight").textContent = formatGrams(totalWeight);

  const list = document.getElementById("reports-invoices-list");
  if (!list) return;

  if (!appState.invoices.length) {
    list.innerHTML = `<div class="text-center py-8 text-xs text-[#8a8275]">لا توجد فواتير مسجلة حتى الآن</div>`;
    return;
  }

  list.innerHTML = appState.invoices
    .map(
      (inv) => `
        <div class="p-3.5 rounded-2xl border border-[#ece7dc] bg-[#fcfbf8] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-bold text-sm text-[#1a1714]">${inv.id} — ${inv.customerName}</div>
            <div class="text-xs font-mono-num text-[#6d665c]">الوزن: ${formatGrams(inv.totalWeight)} • أوراق 100$: ${inv.bills100} • باقي: ${formatIqd(inv.remainderIqd)}</div>
          </div>
          <div class="flex items-center gap-2">
            <strong class="text-sm font-mono-num text-[#7c5b10]">${formatIqd(inv.grandTotalIqd)}</strong>
            <button type="button" onclick='printInvoiceReceipt(${JSON.stringify(inv)})' class="px-2.5 py-1 rounded-xl border border-[#dcd6c8] bg-white text-xs font-bold">طباعة</button>
          </div>
        </div>
      `
    )
    .join("");
}

function exportInvoicesCSV() {
  if (!appState.invoices.length) {
    showToast("لا توجد فواتير لتصديرها", "error");
    return;
  }
  const header = ["InvoiceID,Date,Customer,WeightGrams,TotalIQD,Bills100,RemainderIQD,PaymentMode"];
  const rows = appState.invoices.map((inv) =>
    [
      inv.id,
      inv.createdAt,
      `"${inv.customerName}"`,
      inv.totalWeight,
      inv.grandTotalIqd,
      inv.bills100,
      inv.remainderIqd,
      inv.paymentMode
    ].join(",")
  );
  const csv = "\uFEFF" + [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `aramky-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("تم تصدير ملف الفواتير CSV", "success");
}

/* ==================== المعرض والإعدادات ==================== */
function populateStorefrontForm() {
  document.getElementById("setting-shop-name").value = appState.shop.name || "";
  document.getElementById("setting-shop-address").value = appState.shop.address || "";
  document.getElementById("setting-shop-phone").value = appState.shop.phone || "";
  document.getElementById("setting-usd-rate").value = appState.shop.usd100Rate || 150000;
}

function saveStorefrontSettings(event) {
  event.preventDefault();
  appState.shop.name = document.getElementById("setting-shop-name").value.trim() || appState.shop.name;
  appState.shop.address = document.getElementById("setting-shop-address").value.trim() || appState.shop.address;
  appState.shop.phone = document.getElementById("setting-shop-phone").value.trim();
  const usdRate = Number(document.getElementById("setting-usd-rate").value);
  if (usdRate > 1000) appState.shop.usd100Rate = Math.round(usdRate);

  saveState();
  renderMarketSummary();
  renderCart();
  calculateScrapPreview();
  showToast("تم حفظ إعدادات المتجر", "success");
}

/* ==================== الاشتراك والدعم الفني ==================== */
function renderSubscription() {
  const card = document.getElementById("subscription-status-card");
  if (card) {
    card.innerHTML = `
      <div>الباقة الحالية: <strong class="text-[#7c5b10]">${appState.subscription.plan}</strong></div>
      <div>الحالة: <strong>${appState.subscription.status}</strong></div>
      <div>تاريخ الانتهاء: <strong class="font-mono-num">${appState.subscription.expiresAt}</strong></div>
    `;
  }

  const ticketsList = document.getElementById("support-tickets-list");
  if (ticketsList) {
    ticketsList.innerHTML = appState.tickets.length
      ? appState.tickets
          .map(
            (t) => `
              <div class="p-2.5 rounded-xl border border-[#ece7dc] bg-[#fcfbf8] text-xs">
                <div class="font-bold text-[#1a1714]">${t.subject}</div>
                <div class="text-[#6d665c] mt-0.5">${t.message}</div>
              </div>
            `
          )
          .join("")
      : `<div class="text-xs text-[#8a8275]">لا توجد تذاكر دعم سابقة</div>`;
  }
}

function activatePlan(planName) {
  appState.subscription.plan = planName;
  appState.subscription.status = "ACTIVE";
  saveState();
  switchEdition(planName.toLowerCase());
  renderSubscription();
  showToast(`تم تفعيل باقة ${planName}`, "success");
}

function handleSupportSubmit(event) {
  event.preventDefault();
  const subject = document.getElementById("support-subject").value.trim();
  const message = document.getElementById("support-message").value.trim();
  if (!subject || !message) return;

  appState.tickets.unshift({
    id: "TKT-" + Date.now().toString().slice(-5),
    subject,
    message,
    createdAt: new Date().toISOString()
  });
  saveState();
  document.getElementById("support-ticket-form").reset();
  renderSubscription();
  showToast("تم إرسال طلب الدعم الفني", "success");
}

/* ==================== العرض الشامل والبدء ==================== */
function renderAll() {
  renderMarketSummary();
  renderPOSItems();
  renderCart();
  calculateScrapPreview();
  renderScrapHistory();
  renderInventory();
  renderDebts();
  renderStocktake();
  renderReports();
  renderSubscription();
}

document.addEventListener("DOMContentLoaded", () => {
  setLanguage(appState.lang || "ar");
  switchEdition(appState.edition || "mark");
  setPaymentMode(appState.paymentMode || "CASH");

  if (window.ARAMKY_CORE && typeof window.ARAMKY_CORE.init === "function") {
    window.ARAMKY_CORE.init(appState);
  }

  if (currentUser) {
    enterAppShell();
  } else {
    document.getElementById("login-screen").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
  }
});
