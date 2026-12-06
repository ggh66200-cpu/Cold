/* ============================================================================
 * ARAMKY Gold OS — Unified Application Logic (app.js)
 * ============================================================================ */

const CORE = window.ARAMKY_CORE || {};
const I18N = window.ARAMKY_I18N || {};
const STUDIO = window.ARAMKY_STUDIO || {};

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
  edition: "mark",
  authTab: "login",
  paymentMode: "CASH",
  shop: {
    name: "صياغة الكاظمية للذهب",
    address: "بغداد — الكاظمية، قرب الصحن الشريف",
    phone: "07700000000",
    usd100Rate: 150000,
    mithqal21Rate: 525000
  },
  vault: {
    cash: 0,
    usd: 0,
    electronic: 0,
    makingProfit: 0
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

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

let appState = loadInitialState();
let currentUser = loadSession();

function setElText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function setElValue(id, val, skipIfFocused = false) {
  const el = document.getElementById(id);
  if (!el) return;
  if (skipIfFocused && document.activeElement === el) return;
  el.value = val;
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return cloneDefaultState();
    const parsed = JSON.parse(raw);
    const base = cloneDefaultState();
    return {
      ...base,
      ...parsed,
      shop: { ...base.shop, ...(parsed.shop || {}) },
      vault: { ...base.vault, ...(parsed.vault || {}) },
      subscription: { ...base.subscription, ...(parsed.subscription || {}) }
    };
  } catch (err) {
    console.error("Failed to load state:", err);
    return cloneDefaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
  } catch (err) {
    console.error("Failed to save state:", err);
    showToast("تعذر الحفظ المحلي — تحقق من مساحة التخزين", "error");
  }

  try {
    if (typeof CORE.syncState === "function") {
      CORE.syncState(appState);
    } else if (typeof CORE.saveTenantData === "function" && currentUser?.id) {
      CORE.saveTenantData(currentUser.id, appState);
    }
  } catch (err) {
    console.error("Failed to sync with CORE:", err);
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
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_SESSION);
    }
  } catch (err) {
    console.error("Failed to save session:", err);
  }
}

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

function getMithqalPriceByKarat(karat) {
  const k = Number(karat || 21);
  const mithqal21 = Number(appState.shop.mithqal21Rate || 525000);
  const ratioTo21 = (KARAT_FACTORS[k] || KARAT_FACTORS[21]) / KARAT_FACTORS[21];
  return Math.round(mithqal21 * ratioTo21);
}

function getGramPriceByKarat(karat) {
  return getMithqalPriceByKarat(karat) / MITHQAL_GRAMS;
}

function calculateItemTotalIqd(weightGrams, karat, wagePerGram = 0) {
  const w = Math.max(0, Number(weightGrams || 0));
  const gramPrice = getGramPriceByKarat(karat);
  const wage = Math.max(0, Number(wagePerGram || 0));
  return Math.round((gramPrice + wage) * w);
}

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
    success: "bg-emerald-950 text-emerald-200 border-emerald-500/50",
    error: "bg-rose-950 text-rose-200 border-rose-500/50",
    info: "bg-[#161F32] text-gold border-gold/50"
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

function setLanguage(lang) {
  appState.lang = ["ar", "en", "ku"].includes(lang) ? lang : "ar";
  const isRtl = appState.lang === "ar" || appState.lang === "ku";
  document.documentElement.lang = appState.lang;
  document.documentElement.dir = isRtl ? "rtl" : "ltr";

  setElValue("header-lang-select", appState.lang);

  ["ar", "en", "ku"].forEach((code) => {
    const btn = document.getElementById(`lang-btn-login-${code}`);
    if (!btn) return;
    btn.className = code === appState.lang
      ? "px-3 py-1 rounded-full text-xs font-bold border border-gold bg-gold text-darkbg transition cursor-pointer"
      : "px-3 py-1 rounded-full text-xs font-bold border border-slate-700 bg-darkbg text-slate-300 hover:border-gold transition cursor-pointer";
  });

  if (typeof I18N.apply === "function") {
    I18N.apply(appState.lang);
  }
  saveState();
}

function switchEdition(edition) {
  appState.edition = edition === "studio" ? "studio" : "mark";
  const markBtn = document.getElementById("edition-btn-mark");
  const studioBtn = document.getElementById("edition-btn-studio");
  const studioBar = document.getElementById("pos-studio-live-bar");

  if (appState.edition === "studio") {
    if (studioBtn) studioBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-400 text-darkbg shadow-sm transition cursor-pointer";
    if (markBtn) markBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer";
    if (studioBar) studioBar.classList.remove("hidden");
    setElText("header-plan-badge", "Studio");
    if (typeof STUDIO.onEditionChange === "function") STUDIO.onEditionChange("studio", appState);
    if (typeof STUDIO.setPlanMode === "function") STUDIO.setPlanMode("studio");
  } else {
    if (markBtn) markBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-gold text-darkbg shadow-sm transition cursor-pointer";
    if (studioBtn) studioBtn.className = "px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer";
    if (studioBar) studioBar.classList.add("hidden");
    setElText("header-plan-badge", "Mark");
    if (typeof STUDIO.onEditionChange === "function") STUDIO.onEditionChange("mark", appState);
    if (typeof STUDIO.setPlanMode === "function") STUDIO.setPlanMode("mark");
  }
  saveState();
  renderAll();
}

function switchAuthTab(tab) {
  appState.authTab = tab === "register" ? "register" : "login";
  const loginForm = document.getElementById("login-form");
  const regForm = document.getElementById("register-form");
  const loginTab = document.getElementById("auth-tab-login");
  const regTab = document.getElementById("auth-tab-register");

  if (appState.authTab === "register") {
    loginForm?.classList.add("hidden");
    regForm?.classList.remove("hidden");
    if (regTab) regTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl bg-gold text-darkbg shadow-sm transition cursor-pointer";
    if (loginTab) loginTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl text-slate-400 hover:text-white transition cursor-pointer";
  } else {
    regForm?.classList.add("hidden");
    loginForm?.classList.remove("hidden");
    if (loginTab) loginTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl bg-gold text-darkbg shadow-sm transition cursor-pointer";
    if (regTab) regTab.className = "py-2 text-xs sm:text-sm font-bold rounded-xl text-slate-400 hover:text-white transition cursor-pointer";
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();
  const identifier = (document.getElementById("login-identifier")?.value || "").trim();
  const password = document.getElementById("login-password")?.value || "";
  const errBox = document.getElementById("login-error");

  if (!identifier || !password) {
    if (errBox) {
      errBox.textContent = "يرجى إدخال بيانات الدخول وكلمة المرور.";
      errBox.classList.remove("hidden");
    }
    return;
  }

  errBox?.classList.add("hidden");
  const isAdmin = identifier.toLowerCase().includes("admin") || (typeof CORE.isMasterCode === "function" && CORE.isMasterCode(identifier));
  saveSession({
    id: "user-" + Date.now(),
    identifier,
    shopName: appState.shop.name,
    role: isAdmin ? "ADMIN" : "MERCHANT"
  });
  const adminLink = document.getElementById("header-admin-link");
  if (adminLink && isAdmin) adminLink.classList.remove("hidden");
  enterAppShell();
  showToast("تم تسجيل الدخول بنجاح", "success");
}

function handleRegisterSubmit(event) {
  event.preventDefault();
  const shopName = (document.getElementById("reg-shop-name")?.value || "").trim();
  const email = (document.getElementById("reg-email")?.value || "").trim();
  const phone = (document.getElementById("reg-phone")?.value || "").trim();
  const password = document.getElementById("reg-password")?.value || "";
  const errBox = document.getElementById("register-error");

  if (!shopName || !email || password.length < 6) {
    if (errBox) {
      errBox.textContent = "يرجى إكمال الحقول المطلوبة وكلمة مرور 6 أحرف فأكثر.";
      errBox.classList.remove("hidden");
    }
    return;
  }

  errBox?.classList.add("hidden");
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
  document.getElementById("app-shell")?.classList.add("hidden");
  document.getElementById("login-screen")?.classList.remove("hidden");
  showToast("تم تسجيل الخروج");
}

function enterAppShell() {
  document.getElementById("login-screen")?.classList.add("hidden");
  document.getElementById("app-shell")?.classList.remove("hidden");
  renderAll();
}

function switchView(viewName) {
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.add("hidden");
  });
  document.getElementById(`view-${viewName}`)?.classList.remove("hidden");

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const isActive = btn.dataset.nav === viewName;
    btn.className = isActive
      ? "nav-tab flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 border-gold text-gold whitespace-nowrap transition cursor-pointer"
      : "nav-tab flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 border-transparent text-slate-400 hover:text-white whitespace-nowrap transition cursor-pointer";
  });

  if (viewName === "stocktake") renderStocktake();
  if (viewName === "reports") renderReports();
  if (viewName === "storefront") populateStorefrontForm();
  if (viewName === "subscription") renderSubscription();
}

function updateMarketRatesFromPOS() {
  const newUsd = Number(document.getElementById("pos-usd-rate-input")?.value);
  const newM21 = Number(document.getElementById("pos-mithqal21-input")?.value);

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

  setElText("header-brand-name", appState.shop.name || "ARAMKY Gold OS");
  setElText("header-shop-subtitle", appState.shop.address || "أرامكي للحلول الرقمية");
  setElText("header-mithqal-21", formatIqd(m21));
  setElText("header-usd-100", formatIqd(appState.shop.usd100Rate));

  setElText("pos-price-24", formatIqd(m24));
  setElText("pos-price-21", formatIqd(m21));
  setElText("pos-price-18", formatIqd(m18));
  setElText("pos-gram-21", formatIqd(g21));

  setElValue("pos-usd-rate-input", appState.shop.usd100Rate, true);
  setElValue("pos-mithqal21-input", appState.shop.mithqal21Rate, true);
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
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-xs text-slate-400">لا توجد قطع مطابقة في المخزن</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const unitTotal = calculateItemTotalIqd(item.weight, item.karat, item.wagePerGram);
      return `
        <div class="p-3.5 rounded-2xl border border-gold/25 bg-darkbg hover:border-gold transition flex flex-col justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-md bg-gold/15 text-gold">${item.code}</span>
              <span class="text-xs font-extrabold text-amber-300">عيار ${item.karat}</span>
            </div>
            <div class="font-bold text-sm text-white">${item.name}</div>
            <div class="flex items-center justify-between text-xs text-slate-400 font-mono-num">
              <span>الوزن: ${formatGrams(item.weight)}</span>
              <span>المتوفر: ${item.qty}</span>
            </div>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-800">
            <strong class="text-xs sm:text-sm font-mono-num text-gold">${formatIqd(unitTotal)}</strong>
            <button type="button" onclick="addInventoryItemToCart('${item.id}')" class="px-3 py-1.5 rounded-xl gold-gradient text-darkbg text-xs font-extrabold transition cursor-pointer">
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
  const name = (document.getElementById("custom-item-name")?.value || "").trim();
  const karat = Number(document.getElementById("custom-item-karat")?.value || 21);
  const weight = Number(document.getElementById("custom-item-weight")?.value || 0);
  const wagePerGram = Number(document.getElementById("custom-item-wage")?.value || 0);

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

  setElValue("custom-item-name", "");
  setElValue("custom-item-weight", "");
  setElValue("custom-item-wage", "");
  renderCart();
  showToast("تمت إضافة القطعة السريعة", "success");
}

function removeCartItem(cartId) {
  appState.cart = appState.cart.filter((c) => c.cartId !== cartId);
  renderCart();
}

function clearCart() {
  appState.cart = [];
  setElValue("pos-discount-input", 0);
  renderCart();
}

function setPaymentMode(mode) {
  appState.paymentMode = mode;
  ["CASH", "ELECTRONIC", "DEBT"].forEach((m) => {
    const btn = document.getElementById(`pay-mode-${m}`);
    if (!btn) return;
    btn.className = m === mode
      ? "py-2 rounded-xl border border-gold bg-gold text-darkbg text-xs font-bold transition cursor-pointer"
      : "py-2 rounded-xl border border-slate-700 bg-darkbg text-slate-300 text-xs font-bold transition cursor-pointer";
  });
}

function getCartCalculations() {
  let totalWeight = 0;
  let subtotalIqd = 0;
  let makingProfit = 0;

  const lines = appState.cart.map((item) => {
    const lineWeight = Number(item.weight || 0) * Number(item.qty || 1);
    const lineTotal = calculateItemTotalIqd(lineWeight, item.karat, item.wagePerGram);
    const lineMaking = Math.round(lineWeight * Math.max(0, Number(item.wagePerGram || 0)));
    totalWeight += lineWeight;
    subtotalIqd += lineTotal;
    makingProfit += lineMaking;
    return {
      ...item,
      lineWeight,
      lineTotal,
      lineMaking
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
    makingProfit,
    ...usdSplit
  };
}

function renderCart() {
  const listEl = document.getElementById("pos-cart-list");
  if (!listEl) return;

  const calc = getCartCalculations();

  if (!calc.lines.length) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">السلة فارغة — اختر قطعة من القائمة</div>`;
  } else {
    listEl.innerHTML = calc.lines
      .map(
        (line) => `
          <div class="p-3 rounded-2xl border border-slate-800 bg-darkbg flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-bold text-xs sm:text-sm text-white truncate">${line.name} <span class="text-gold">(عيار ${line.karat})</span></div>
              <div class="text-[11px] font-mono-num text-slate-400">الوزن: ${formatGrams(line.lineWeight)} × ${line.qty}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <strong class="text-xs sm:text-sm font-mono-num text-gold">${formatIqd(line.lineTotal)}</strong>
              <button type="button" onclick="removeCartItem('${line.cartId}')" class="text-rose-400 hover:text-rose-300 p-1 cursor-pointer">
                <span class="material-symbols-outlined text-base">delete</span>
              </button>
            </div>
          </div>
        `
      )
      .join("");
  }

  setElText("cart-total-weight", formatGrams(calc.totalWeight));
  setElText("cart-subtotal-iqd", formatIqd(calc.subtotalIqd));
  setElText("cart-grand-total-iqd", formatIqd(calc.grandTotalIqd));
  setElText("cart-usd-100-bills", `${calc.bills100} ورقة (${formatNum(calc.usdAmount)}$)`);
  setElText("cart-remainder-iqd", formatIqd(calc.remainderIqd));
}

function completeSaleInvoice() {
  const calc = getCartCalculations();
  if (!calc.lines.length) {
    showToast("السلة فارغة، أضف قطعة أولاً", "error");
    return;
  }

  const customerName = (document.getElementById("pos-customer-name")?.value || "").trim() || "زبون نقدي";
  const customerPhone = (document.getElementById("pos-customer-phone")?.value || "").trim();
  const remainderMethod = document.getElementById("pos-remainder-method")?.value || "CASH";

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
    makingProfit: calc.makingProfit,
    bills100: calc.bills100,
    usdAmount: calc.usdAmount,
    remainderIqd: calc.remainderIqd
  };

  appState.invoices.unshift(invoice);
  appState.vault.makingProfit = (Number(appState.vault.makingProfit) || 0) + calc.makingProfit;

  if (appState.paymentMode === "CASH") {
    appState.vault.cash = (Number(appState.vault.cash) || 0) + calc.grandTotalIqd;
  } else if (appState.paymentMode === "ELECTRONIC") {
    appState.vault.electronic = (Number(appState.vault.electronic) || 0) + calc.grandTotalIqd;
  } else if (appState.paymentMode === "DEBT" && calc.grandTotalIqd > 0) {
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
  setElValue("pos-customer-name", "");
  setElValue("pos-customer-phone", "");
  renderPOSItems();
  renderDebts();
  renderReports();
  showToast(`تم إصدار الفاتورة ${invoice.id}`, "success");
}

function printInvoiceReceipt(invoice) {
  const area = document.getElementById("print-receipt-area");
  if (!area) return;

  const rowsHtml = (invoice.items || [])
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

  const hideAfterPrint = () => {
    area.classList.add("hidden");
    window.removeEventListener("afterprint", hideAfterPrint);
  };
  window.addEventListener("afterprint", hideAfterPrint);

  requestAnimationFrame(() => {
    window.print();
    setTimeout(hideAfterPrint, 1200);
  });
}

function calculateScrapPreview() {
  const karat = Number(document.getElementById("scrap-karat")?.value || 21);
  const weight = Number(document.getElementById("scrap-weight")?.value || 0);
  const totalIqd = Math.round(weight * getGramPriceByKarat(karat));
  const split = splitUsd100AndRemainder(totalIqd);

  setElText("scrap-preview-iqd", formatIqd(totalIqd));
  setElText("scrap-preview-usd", `${split.bills100} ورقة (${split.usdAmount}$) + ${formatIqd(split.remainderIqd)}`);
  return totalIqd;
}

function handleScrapSubmit(event) {
  event.preventDefault();
  const sellerName = (document.getElementById("scrap-seller-name")?.value || "").trim();
  const sellerPhone = (document.getElementById("scrap-seller-phone")?.value || "").trim();
  const karat = Number(document.getElementById("scrap-karat")?.value || 21);
  const weight = Number(document.getElementById("scrap-weight")?.value || 0);
  const notes = (document.getElementById("scrap-notes")?.value || "").trim();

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
  document.getElementById("scrap-form")?.reset();
  calculateScrapPreview();
  renderScrapHistory();
  showToast("تم تسجيل عملية شراء الكسر", "success");
}

function renderScrapHistory() {
  const list = document.getElementById("scrap-history-list");
  if (!list) return;

  if (!appState.scrapPurchases.length) {
    list.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">لا توجد عمليات شراء كسر مسجلة</div>`;
    return;
  }

  list.innerHTML = appState.scrapPurchases
    .map(
      (sc) => `
        <div class="p-3.5 rounded-2xl border border-slate-800 bg-darkbg flex items-center justify-between gap-2">
          <div>
            <div class="font-bold text-sm text-white">${sc.sellerName} <span class="text-gold">(عيار ${sc.karat})</span></div>
            <div class="text-xs font-mono-num text-slate-400">الوزن: ${formatGrams(sc.weight)} ${sc.notes ? "• " + sc.notes : ""}</div>
          </div>
          <div class="text-left">
            <div class="font-extrabold text-sm font-mono-num text-gold">${formatIqd(sc.totalIqd)}</div>
            <div class="text-[10px] text-slate-500">${new Date(sc.createdAt).toLocaleDateString("ar-IQ")}</div>
          </div>
        </div>
      `
    )
    .join("");
}

function openInventoryModal(editId = null) {
  const modal = document.getElementById("inventory-modal");
  document.getElementById("inventory-item-form")?.reset();
  setElValue("inv-edit-id", "");

  if (editId) {
    const item = appState.inventory.find((x) => x.id === editId);
    if (item) {
      setElText("inventory-modal-title", "تعديل قطعة ذهب");
      setElValue("inv-edit-id", item.id);
      setElValue("inv-name", item.name);
      setElValue("inv-code", item.code);
      setElValue("inv-karat", item.karat);
      setElValue("inv-weight", item.weight);
      setElValue("inv-qty", item.qty);
      setElValue("inv-wage", item.wagePerGram);
    }
  } else {
    setElText("inventory-modal-title", "إضافة قطعة ذهب");
  }

  modal?.classList.remove("hidden");
}

function closeInventoryModal() {
  document.getElementById("inventory-modal")?.classList.add("hidden");
}

function handleInventorySave(event) {
  event.preventDefault();
  const editId = document.getElementById("inv-edit-id")?.value || "";
  const payload = {
    code: (document.getElementById("inv-code")?.value || "").trim(),
    name: (document.getElementById("inv-name")?.value || "").trim(),
    karat: Number(document.getElementById("inv-karat")?.value || 21),
    weight: Number(document.getElementById("inv-weight")?.value || 0),
    qty: Math.max(0, Number(document.getElementById("inv-qty")?.value || 1)),
    wagePerGram: Math.max(0, Number(document.getElementById("inv-wage")?.value || 0))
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
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-xs text-slate-400">المخزن فارغ حالياً</td></tr>`;
    return;
  }

  tbody.innerHTML = appState.inventory
    .map(
      (item) => `
        <tr class="hover:bg-darkbg/60">
          <td class="py-3 px-3 font-mono-num font-bold text-gold">${item.code}</td>
          <td class="py-3 px-3 font-bold text-white">${item.name}</td>
          <td class="py-3 px-3 font-bold text-amber-300">عيار ${item.karat}</td>
          <td class="py-3 px-3 font-mono-num text-slate-200">${formatGrams(item.weight)}</td>
          <td class="py-3 px-3 font-mono-num font-bold text-emerald-400">${item.qty}</td>
          <td class="py-3 px-3 font-mono-num text-slate-200">${formatIqd(item.wagePerGram)}</td>
          <td class="py-3 px-3">
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="openInventoryModal('${item.id}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-gold/30 text-xs font-bold text-gold cursor-pointer">تعديل</button>
              <button type="button" onclick="deleteInventoryItem('${item.id}')" class="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-xs font-bold text-rose-300 cursor-pointer">حذف</button>
            </div>
          </td>
        </tr>
      `
    )
    .join("");
}

function toggleDebtInputs() {
  const type = document.getElementById("debt-type")?.value || "CASH";
  const cashBox = document.getElementById("debt-cash-fields");
  const goldBox = document.getElementById("debt-gold-fields");
  if (type === "GOLD") {
    cashBox?.classList.add("hidden");
    goldBox?.classList.remove("hidden");
  } else {
    goldBox?.classList.add("hidden");
    cashBox?.classList.remove("hidden");
  }
}

function handleDebtSubmit(event) {
  event.preventDefault();
  const partyName = (document.getElementById("debt-party-name")?.value || "").trim();
  const type = document.getElementById("debt-type")?.value || "CASH";
  const direction = document.getElementById("debt-direction")?.value || "RECEIVABLE";
  const amountIqd = Number(document.getElementById("debt-amount-iqd")?.value || 0);
  const goldGrams = Number(document.getElementById("debt-gold-grams")?.value || 0);
  const karat = Number(document.getElementById("debt-gold-karat")?.value || 21);
  const notes = (document.getElementById("debt-notes")?.value || "").trim();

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
  document.getElementById("debt-form")?.reset();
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
  let cashRec = 0, cashPay = 0, goldRec = 0, goldPay = 0;

  appState.debts.forEach((d) => {
    if (d.type === "CASH") {
      if (d.direction === "RECEIVABLE") cashRec += Number(d.amountIqd || 0);
      else cashPay += Number(d.amountIqd || 0);
    } else {
      if (d.direction === "RECEIVABLE") goldRec += Number(d.goldGrams || 0);
      else goldPay += Number(d.goldGrams || 0);
    }
  });

  setElText("debt-summary-cash-receivable", formatIqd(cashRec));
  setElText("debt-summary-cash-payable", formatIqd(cashPay));
  setElText("debt-summary-gold-receivable", formatGrams(goldRec));
  setElText("debt-summary-gold-payable", formatGrams(goldPay));

  const listEl = document.getElementById("debts-list");
  if (!listEl) return;

  if (!appState.debts.length) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">لا توجد ديون مسجلة</div>`;
    return;
  }

  listEl.innerHTML = appState.debts
    .map((d) => {
      const isRec = d.direction === "RECEIVABLE";
      const dirLabel = isRec ? "يطلبهم (+)" : "يطلبوك (-)";
      const dirBadge = isRec ? "bg-emerald-950/70 text-emerald-300 border-emerald-500/40" : "bg-rose-950/70 text-rose-300 border-rose-500/40";
      const valueText = d.type === "CASH" ? formatIqd(d.amountIqd) : `${formatGrams(d.goldGrams)} (عيار ${d.karat})`;

      return `
        <div class="p-3.5 rounded-2xl border border-slate-800 bg-darkbg flex items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm text-white">${d.partyName}</span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full border ${dirBadge}">${dirLabel}</span>
            </div>
            <div class="text-xs text-slate-400">${d.type === "CASH" ? "دين مالي" : "دين ذهب"} ${d.notes ? "• " + d.notes : ""}</div>
          </div>
          <div class="flex items-center gap-2.5 shrink-0">
            <strong class="text-sm font-mono-num text-gold">${valueText}</strong>
            <button type="button" onclick="settleDebt('${d.id}')" class="px-2.5 py-1 rounded-xl bg-slate-800 border border-emerald-500/40 hover:bg-emerald-950 text-xs font-bold text-emerald-300 cursor-pointer">تسوية</button>
          </div>
        </div>
      `;
    })
    .join("");
}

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
    <div class="p-4 rounded-2xl bg-darkbg border border-slate-800">
      <div class="text-xs text-slate-400">إجمالي وزن المخزن</div>
      <div class="text-lg font-extrabold font-mono-num text-white mt-1">${formatGrams(totalGrams)}</div>
    </div>
    <div class="p-4 rounded-2xl bg-darkbg border border-gold/25">
      <div class="text-xs text-slate-400">ما يعادل بالمثقال (5 غ)</div>
      <div class="text-lg font-extrabold font-mono-num text-gold mt-1">${formatNum(mithqalsTotal, 2)} مثقال</div>
    </div>
    <div class="p-4 rounded-2xl bg-darkbg border border-slate-800">
      <div class="text-xs text-slate-400">توزيع العيارات</div>
      <div class="text-xs font-mono-num font-bold text-emerald-400 mt-1.5">
        ${Object.entries(totalsByKarat).map(([k, g]) => `عيار ${k}: ${formatGrams(g)}`).join(" | ") || "لا يوجد"}
      </div>
    </div>
  `;

  hist.innerHTML = appState.stocktakes.length
    ? appState.stocktakes
        .map(
          (st) => `
            <div class="p-3 rounded-xl border border-slate-800 bg-darkbg flex justify-between text-xs">
              <span class="text-slate-300">محضر جرد بتاريخ <strong>${new Date(st.createdAt).toLocaleString("ar-IQ")}</strong></span>
              <span class="font-mono-num font-bold text-gold">${formatGrams(st.totalGrams)} (${formatNum(st.totalGrams / MITHQAL_GRAMS, 2)} مثقال)</span>
            </div>
          `
        )
        .join("")
    : `<div class="text-xs text-slate-400">لم يتم اعتماد محاضر جرد بعد</div>`;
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

function renderReports() {
  const totalSales = appState.invoices.reduce((sum, inv) => sum + Number(inv.grandTotalIqd || 0), 0);
  const totalWeight = appState.invoices.reduce((sum, inv) => sum + Number(inv.totalWeight || 0), 0);

  setElText("report-total-sales", formatIqd(totalSales));
  setElText("report-invoices-count", String(appState.invoices.length));
  setElText("report-total-weight", formatGrams(totalWeight));

  const list = document.getElementById("reports-invoices-list");
  if (!list) return;

  if (!appState.invoices.length) {
    list.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">لا توجد فواتير مسجلة حتى الآن</div>`;
    return;
  }

  list.innerHTML = appState.invoices
    .map(
      (inv) => `
        <div class="p-3.5 rounded-2xl border border-slate-800 bg-darkbg flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-bold text-sm text-white">${inv.id} — ${inv.customerName}</div>
            <div class="text-xs font-mono-num text-slate-400">الوزن: ${formatGrams(inv.totalWeight)} • أوراق 100$: ${inv.bills100} • باقي: ${formatIqd(inv.remainderIqd)}</div>
          </div>
          <div class="flex items-center gap-2">
            <strong class="text-sm font-mono-num text-gold">${formatIqd(inv.grandTotalIqd)}</strong>
            <button type="button" onclick='printInvoiceReceipt(${JSON.stringify(inv)})' class="px-2.5 py-1 rounded-xl border border-gold/30 bg-cardbg text-xs font-bold text-gold cursor-pointer">طباعة</button>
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
      `"${String(inv.customerName || "").replace(/"/g, '""')}"`,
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

function populateStorefrontForm() {
  setElValue("setting-shop-name", appState.shop.name || "");
  setElValue("setting-shop-address", appState.shop.address || "");
  setElValue("setting-shop-phone", appState.shop.phone || "");
  setElValue("setting-usd-rate", appState.shop.usd100Rate || 150000);
}

function saveStorefrontSettings(event) {
  event.preventDefault();
  appState.shop.name = (document.getElementById("setting-shop-name")?.value || "").trim() || appState.shop.name;
  appState.shop.address = (document.getElementById("setting-shop-address")?.value || "").trim() || appState.shop.address;
  appState.shop.phone = (document.getElementById("setting-shop-phone")?.value || "").trim();
  const usdRate = Number(document.getElementById("setting-usd-rate")?.value);
  if (usdRate > 1000) appState.shop.usd100Rate = Math.round(usdRate);

  saveState();
  renderMarketSummary();
  renderCart();
  calculateScrapPreview();
  showToast("تم حفظ إعدادات المتجر", "success");
}

function renderSubscription() {
  const card = document.getElementById("subscription-status-card");
  if (card) {
    card.innerHTML = `
      <div>الباقة الحالية: <strong class="text-gold">${appState.subscription.plan}</strong></div>
      <div>الحالة: <strong class="text-emerald-400">${appState.subscription.status}</strong></div>
      <div>تاريخ الانتهاء: <strong class="font-mono-num text-white">${appState.subscription.expiresAt}</strong></div>
    `;
  }

  const ticketsList = document.getElementById("support-tickets-list");
  if (ticketsList) {
    ticketsList.innerHTML = appState.tickets.length
      ? appState.tickets
          .map(
            (t) => `
              <div class="p-2.5 rounded-xl border border-slate-800 bg-darkbg text-xs">
                <div class="font-bold text-gold">${t.subject}</div>
                <div class="text-slate-300 mt-0.5">${t.message}</div>
              </div>
            `
          )
          .join("")
      : `<div class="text-xs text-slate-400">لا توجد تذاكر دعم سابقة</div>`;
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
  const subject = (document.getElementById("support-subject")?.value || "").trim();
  const message = (document.getElementById("support-message")?.value || "").trim();
  if (!subject || !message) return;

  appState.tickets.unshift({
    id: "TKT-" + Date.now().toString().slice(-5),
    subject,
    message,
    createdAt: new Date().toISOString()
  });
  saveState();
  document.getElementById("support-ticket-form")?.reset();
  renderSubscription();
  showToast("تم إرسال طلب الدعم الفني", "success");
}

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

  if (typeof CORE.init === "function") {
    CORE.init(appState);
  }

  if (currentUser) {
    if (currentUser.role === "ADMIN") {
      document.getElementById("header-admin-link")?.classList.remove("hidden");
    }
    enterAppShell();
  } else {
    document.getElementById("login-screen")?.classList.remove("hidden");
    document.getElementById("app-shell")?.classList.add("hidden");
  }
});
