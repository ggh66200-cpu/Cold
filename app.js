/* ==========================================================================
   ARAMKY GOLD OS — Core Application Logic (app.js)
   ========================================================================== */

const STORAGE_KEY_STATE = 'aramky_gold_os_state_v2';

const DEFAULT_RATES = {
  gold21: 92000,
  gold24: 105143,
  gold18: 78857,
  usdRate: 1310
};

function createDefaultTenantData(branchName = 'أرامكي — فرع نواة الذهب') {
  return {
    branchName,
    rates: { ...DEFAULT_RATES },
    vault: {
      cash: 15000000,
      usd: 2500,
      zain: 3500000
    },
    storefront: {
      title: 'أرامكي للمجوهرات — واجهة العرض الرقمية',
      desc: 'تشكيلة مختارة من المشغولات الذهبية والسبائك المحدثة لحظياً',
      logoDataUrl: ''
    },
    inventory: [
      {
        id: 'item-101',
        name: 'سوار عراقي نقش تقليدي',
        sku: 'AK-21-01',
        karat: '21',
        weight: 14.5,
        craftFeePerGram: 16000,
        qty: 3,
        imageDataUrl: '',
        notes: 'عيار 21 مضمون'
      },
      {
        id: 'item-102',
        name: 'قلادة ناعمة عيار 18',
        sku: 'AK-18-04',
        karat: '18',
        weight: 6.2,
        craftFeePerGram: 20000,
        qty: 5,
        imageDataUrl: '',
        notes: 'تصميم حديث'
      },
      {
        id: 'item-103',
        name: 'سبيكة ذهب خام 24',
        sku: 'AK-24-09',
        karat: '24',
        weight: 10,
        craftFeePerGram: 6000,
        qty: 2,
        imageDataUrl: '',
        notes: 'مختومة'
      }
    ],
    scrapPurchases: [],
    debts: [
      {
        id: 'debt-1',
        partyName: 'مجوهرات المنصور',
        phone: '07700000001',
        type: 'receivable',
        balance: 1250000,
        transactions: [
          {
            id: 'tx-init-1',
            type: 'add',
            amount: 1250000,
            note: 'رصيد افتتاحي',
            date: new Date().toLocaleDateString('ar-IQ')
          }
        ]
      }
    ],
    invoices: []
  };
}

function createInitialAppState() {
  return {
    mode: 'mark', // 'mark' | 'studio'
    lang: 'ar',   // 'ar' | 'en'
    theme: 'dark', // 'dark' | 'light'
    activeTab: 'pos',
    activeDebtCardId: null,
    draftItemImage: '',
    draftStoreLogo: '',
    cart: [],
    tenants: {
      mark: createDefaultTenantData('أرامكي — فرع نواة الذهب (Mark)'),
      studio: createDefaultTenantData('أرامكي استوديو — فرع العرض والإنتاج (Studio)')
    }
  };
}

let appState = loadAppState();

function loadAppState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw);
    const base = createInitialAppState();
    return {
      ...base,
      ...parsed,
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      tenants: {
        mark: {
          ...base.tenants.mark,
          ...(parsed.tenants?.mark || {}),
          rates: { ...base.tenants.mark.rates, ...(parsed.tenants?.mark?.rates || {}) },
          vault: { ...base.tenants.mark.vault, ...(parsed.tenants?.mark?.vault || {}) },
          storefront: { ...base.tenants.mark.storefront, ...(parsed.tenants?.mark?.storefront || {}) }
        },
        studio: {
          ...base.tenants.studio,
          ...(parsed.tenants?.studio || {}),
          rates: { ...base.tenants.studio.rates, ...(parsed.tenants?.studio?.rates || {}) },
          vault: { ...base.tenants.studio.vault, ...(parsed.tenants?.studio?.vault || {}) },
          storefront: { ...base.tenants.studio.storefront, ...(parsed.tenants?.studio?.storefront || {}) }
        }
      }
    };
  } catch (err) {
    console.warn('Failed to parse saved state, resetting:', err);
    return createInitialAppState();
  }
}

function saveAppState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(appState));
  } catch (err) {
    console.error('Storage save error:', err);
    showToast('⚠️ تعذر حفظ بعض البيانات محلياً بسبب امتلاء المساحة، يُنصح بتقليل حجم الصور');
  }
}

function getTenantDb() {
  return appState.tenants[appState.mode] || appState.tenants.mark;
}

/* ==========================================================================
   Formatting & Pricing Helpers
   ========================================================================== */

function formatIQD(amount) {
  const num = Number(amount) || 0;
  const rounded = Math.round(num);
  return `${rounded.toLocaleString('en-US')} د.ع`;
}

function formatUSD(amount) {
  const num = Number(amount) || 0;
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: num % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

function getGramRateByKarat(karat) {
  const rates = getTenantDb().rates;
  if (String(karat) === '24') return Number(rates.gold24) || 0;
  if (String(karat) === '18') return Number(rates.gold18) || 0;
  return Number(rates.gold21) || 0;
}

function computePiecePricing(item, qty = 1) {
  const safeQty = Math.max(1, Number(qty) || 1);
  const weight = Number(item.weight) || 0;
  const gramRate = getGramRateByKarat(item.karat);
  const craftPerGram = Number(item.craftFeePerGram) || 0;

  const totalWeight = weight * safeQty;
  const goldValue = totalWeight * gramRate;
  const craftValue = totalWeight * craftPerGram;
  const lineTotal = Math.round(goldValue + craftValue);
  const unitPrice = Math.round(lineTotal / safeQty);

  return {
    qty: safeQty,
    totalWeight,
    gramRate,
    goldValue: Math.round(goldValue),
    craftValue: Math.round(craftValue),
    unitPrice,
    lineTotal
  };
}

function showToast(message) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 220ms ease';
    setTimeout(() => el.remove(), 240);
  }, 2800);
}

/* ==========================================================================
   Image Compression Utility (Prevents localStorage QuotaExceededError)
   ========================================================================== */

function compressImageFileToDataUrl(file, maxWidth = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ==========================================================================
   Mode, Theme, Language & Navigation Controls
   ========================================================================== */

function switchSystemMode(mode) {
  if (mode !== 'mark' && mode !== 'studio') return;
  appState.mode = mode;
  appState.cart = [];
  saveAppState();
  applyVisualShell();
  renderAll();
  showToast(mode === 'studio' ? 'تم التفعيل إلى وضع Studio' : 'تم التفعيل إلى وضع Mark');
}

function toggleThemeMode() {
  appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
  saveAppState();
  applyVisualShell();
}

function cycleSystemLanguage() {
  appState.lang = appState.lang === 'ar' ? 'en' : 'ar';
  saveAppState();
  applyVisualShell();
  renderAll();
  showToast(appState.lang === 'en' ? 'Language switched to English' : 'تم التبديل إلى العربية');
}

function applyVisualShell() {
  const isStudio = appState.mode === 'studio';
  const isLight = appState.theme === 'light';
  const isEn = appState.lang === 'en';
  const db = getTenantDb();

  document.body.classList.toggle('mode-studio', isStudio);
  document.body.classList.toggle('light-theme', isLight);
  document.documentElement.lang = isEn ? 'en' : 'ar';
  document.documentElement.dir = isEn ? 'ltr' : 'rtl';

  document.getElementById('btn-mode-mark')?.classList.toggle('active', !isStudio);
  document.getElementById('btn-mode-studio')?.classList.toggle('active', isStudio);

  const badgeText = document.getElementById('mode-badge-text');
  if (badgeText) {
    badgeText.textContent = isStudio ? 'STUDIO EDITION' : 'MARK EDITION';
  }

  const brandName = document.getElementById('brand-name-display');
  if (brandName) {
    brandName.textContent = db.branchName || (isStudio ? 'ARAMKY Studio' : 'ARAMKY Mark');
  }

  const brandSub = document.getElementById('brand-subtitle-display');
  if (brandSub) {
    brandSub.textContent = isEn
      ? 'Integrated Gold POS, Inventory, Scrap, Debts & Digital Storefront'
      : 'نظام إدارة الذهب والمجوهرات، الكاشير، الديون والمعرض الرقمي';
  }

  const langBtn = document.getElementById('btn-lang-toggle');
  if (langBtn) {
    langBtn.textContent = isEn ? '🌐 EN / AR' : '🌐 AR / EN';
  }

  const themeBtn = document.getElementById('btn-theme-toggle');
  if (themeBtn) {
    themeBtn.textContent = isLight ? (isEn ? '🌙 Dark' : '🌙 ليلي') : (isEn ? '☀️ Light' : '☀️ نهاري');
  }

  // Optional hook if external I18N bundle exists
  if (window.ARAMKY_I18N && typeof window.ARAMKY_I18N.apply === 'function') {
    window.ARAMKY_I18N.apply(appState.lang);
  }
}

function switchTab(tabName) {
  appState.activeTab = tabName;
  saveAppState();

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `tab-${tabName}`);
  });
}

function openModal(modalId) {
  if (modalId === 'settings-modal') {
    populateSettingsModal();
  } else if (modalId === 'storefront-settings-modal') {
    populateStorefrontModal();
  }
  document.getElementById(modalId)?.classList.add('open');
}

function closeModal(modalId) {
  document.getElementById(modalId)?.classList.remove('open');
}

/* ==========================================================================
   KPI & Header Rendering
   ========================================================================== */

function renderKPIs() {
  const db = getTenantDb();
  const { gold21, gold24, gold18, usdRate } = db.rates;
  const { cash, usd, zain } = db.vault;

  document.getElementById('kpi-gram-21').textContent = formatIQD(gold21);
  document.getElementById('kpi-24-badge').textContent = `24: ${Math.round(gold24).toLocaleString('en-US')}`;
  document.getElementById('kpi-gram-18-sub').textContent =
    `عيار 18: ${formatIQD(gold18)} | دولار: ${formatIQD(usdRate)}`;

  document.getElementById('kpi-vault-cash').textContent = formatIQD(cash);
  document.getElementById('kpi-vault-sub').textContent =
    `دولار: ${formatUSD(usd)} | زين كاش: ${formatIQD(zain)}`;

  const activeDebts = db.debts.filter((d) => Number(d.balance) > 0);
  const totalDebts = activeDebts.reduce((sum, d) => sum + (Number(d.balance) || 0), 0);
  document.getElementById('kpi-debts-total').textContent = formatIQD(totalDebts);
  document.getElementById('kpi-debts-count').textContent = `${activeDebts.length} كارت`;

  const validSales = db.invoices.filter((inv) => inv.type === 'sale' && inv.status !== 'returned');
  const salesSum = validSales.reduce((sum, inv) => sum + (Number(inv.totalIqd) || 0), 0);
  const profitSum = validSales.reduce((sum, inv) => sum + (Number(inv.craftProfitIqd) || 0), 0);

  document.getElementById('kpi-sales-today').textContent = formatIQD(salesSum);
  document.getElementById('kpi-invoices-count').textContent = `${validSales.length} فاتورة`;
  document.getElementById('kpi-profit-today').textContent = `أرباح الصياغة: ${formatIQD(profitSum)}`;
}

/* ==========================================================================
   POS & Cart Logic
   ========================================================================== */

function renderPosCatalog() {
  const db = getTenantDb();
  const grid = document.getElementById('pos-catalog-grid');
  if (!grid) return;

  const query = (document.getElementById('pos-search-input')?.value || '').trim().toLowerCase();
  const karatFilter = document.getElementById('pos-karat-filter')?.value || 'all';

  const filtered = db.inventory.filter((item) => {
    if (Number(item.qty) <= 0) return false;
    if (karatFilter !== 'all' && String(item.karat) !== karatFilter) return false;
    if (!query) return true;
    return (
      String(item.name).toLowerCase().includes(query) ||
      String(item.sku || '').toLowerCase().includes(query)
    );
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">لا توجد قطع مطابقة أو نفد مخزونها.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const pricing = computePiecePricing(item, 1);
      const thumbHtml = item.imageDataUrl
        ? `<img src="${item.imageDataUrl}" alt="${escapeHtml(item.name)}" />`
        : `<span>✦ ${item.karat}K</span>`;

      return `
        <div class="item-card">
          <div class="item-thumb">
            ${thumbHtml}
            <span class="karat-tag">عيار ${item.karat}</span>
          </div>
          <div class="item-body">
            <h3 class="item-title">${escapeHtml(item.name)}</h3>
            <div class="item-meta">
              <span>الوزن: ${Number(item.weight).toFixed(2)} غ</span>
              <span>المتاح: ${item.qty}</span>
            </div>
            <div class="item-price">${formatIQD(pricing.unitPrice)}</div>
            <div class="item-actions">
              <button type="button" class="btn btn-gold btn-sm" style="flex:1;" onclick="addToCart('${item.id}')">
                + إضافة للسلة
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function addToCart(itemId) {
  const db = getTenantDb();
  const item = db.inventory.find((i) => i.id === itemId);
  if (!item || Number(item.qty) <= 0) {
    showToast('القطعة غير متوفرة في المخزن');
    return;
  }

  const existing = appState.cart.find((c) => c.itemId === itemId);
  const currentInCart = existing ? existing.qty : 0;

  if (currentInCart + 1 > Number(item.qty)) {
    showToast('الكمية المطلوبة تتجاوز الرصيد المتاح في المخزن');
    return;
  }

  if (existing) {
    existing.qty += 1;
  } else {
    appState.cart.push({ itemId, qty: 1 });
  }

  saveAppState();
  renderCart();
  showToast(`تمت إضافة "${item.name}" إلى السلة`);
}

function updateCartQty(itemId, delta) {
  const db = getTenantDb();
  const invItem = db.inventory.find((i) => i.id === itemId);
  const cartEntry = appState.cart.find((c) => c.itemId === itemId);
  if (!cartEntry) return;

  const nextQty = cartEntry.qty + delta;
  if (nextQty <= 0) {
    appState.cart = appState.cart.filter((c) => c.itemId !== itemId);
  } else {
    if (invItem && nextQty > Number(invItem.qty)) {
      showToast('لا يوجد رصيد كافٍ في المخزن لهذه الكمية');
      return;
    }
    cartEntry.qty = nextQty;
  }

  saveAppState();
  renderCart();
}

function clearCart() {
  appState.cart = [];
  const discEl = document.getElementById('cart-discount-iqd');
  if (discEl) discEl.value = 0;
  saveAppState();
  renderCart();
}

function getCartCalculation() {
  const db = getTenantDb();
  let totalWeight = 0;
  let subtotalIqd = 0;
  let craftProfitIqd = 0;
  const detailedLines = [];

  for (const entry of appState.cart) {
    const item = db.inventory.find((i) => i.id === entry.itemId);
    if (!item) continue;
    const calc = computePiecePricing(item, entry.qty);
    totalWeight += calc.totalWeight;
    subtotalIqd += calc.lineTotal;
    craftProfitIqd += calc.craftValue;
    detailedLines.push({
      itemId: item.id,
      name: item.name,
      karat: item.karat,
      unitWeight: Number(item.weight) || 0,
      qty: calc.qty,
      totalWeight: calc.totalWeight,
      unitPrice: calc.unitPrice,
      lineTotal: calc.lineTotal,
      craftValue: calc.craftValue
    });
  }

  const discountIqd = Math.max(0, Number(document.getElementById('cart-discount-iqd')?.value) || 0);
  const grandTotalIqd = Math.max(0, subtotalIqd - discountIqd);

  return {
    lines: detailedLines,
    totalWeight,
    subtotalIqd,
    craftProfitIqd,
    discountIqd,
    grandTotalIqd
  };
}

function renderCart() {
  const listEl = document.getElementById('pos-cart-list');
  if (!listEl) return;

  const calc = getCartCalculation();

  if (!calc.lines.length) {
    listEl.innerHTML = `<div class="empty-state">السلة فارغة حالياً — اختر قطعة من القائمة.</div>`;
  } else {
    listEl.innerHTML = calc.lines
      .map(
        (line) => `
        <div class="cart-row">
          <div>
            <div style="font-weight:800; font-size:13.5px;">${escapeHtml(line.name)} <span class="badge badge-gold">${line.karat}K</span></div>
            <div style="font-size:11.5px; color:var(--text-secondary);">
              ${line.totalWeight.toFixed(2)} غ • ${formatIQD(line.lineTotal)}
            </div>
          </div>
          <div class="qty-controls">
            <button type="button" class="btn btn-sm" onclick="updateCartQty('${line.itemId}', -1)">-</button>
            <strong style="min-width:20px; text-align:center;">${line.qty}</strong>
            <button type="button" class="btn btn-sm" onclick="updateCartQty('${line.itemId}', 1)">+</button>
            <button type="button" class="btn btn-rose btn-sm" onclick="updateCartQty('${line.itemId}', -${line.qty})">✕</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  document.getElementById('cart-total-weight').textContent = `${calc.totalWeight.toFixed(2)} غرام`;
  document.getElementById('cart-subtotal-iqd').textContent = formatIQD(calc.subtotalIqd);
  document.getElementById('cart-grand-total').textContent = formatIQD(calc.grandTotalIqd);
}

function togglePosDebtFields() {
  const method = document.getElementById('pos-payment-method')?.value;
  const extra = document.getElementById('pos-debt-extra');
  if (extra) {
    extra.style.display = method === 'debt' ? 'block' : 'none';
  }
}

function checkoutCart() {
  const db = getTenantDb();
  const calc = getCartCalculation();
  if (!calc.lines.length) {
    showToast('السلة فارغة، أضف قطعة واحدة على الأقل');
    return;
  }

  // Deduct inventory quantities
  for (const line of calc.lines) {
    const invItem = db.inventory.find((i) => i.id === line.itemId);
    if (!invItem || Number(invItem.qty) < line.qty) {
      showToast(`كمية "${line.name}" غير متوفرة بالمخزون`);
      return;
    }
  }

  for (const line of calc.lines) {
    const invItem = db.inventory.find((i) => i.id === line.itemId);
    invItem.qty = Number(invItem.qty) - line.qty;
  }

  const customerName = (document.getElementById('pos-customer-name')?.value || '').trim() || 'زبون نقدي';
  const method = document.getElementById('pos-payment-method')?.value || 'cash';
  const usdRate = Math.max(1, Number(db.rates.usdRate) || 1310);

  // Track exact payment channels so returns reverse cleanly
  const paymentBreakdown = {
    method,
    cashIqd: 0,
    usdAmount: 0,
    zainIqd: 0,
    debtIqd: 0,
    debtId: null
  };

  if (method === 'cash') {
    paymentBreakdown.cashIqd = calc.grandTotalIqd;
    db.vault.cash = (Number(db.vault.cash) || 0) + calc.grandTotalIqd;
  } else if (method === 'zain') {
    paymentBreakdown.zainIqd = calc.grandTotalIqd;
    db.vault.zain = (Number(db.vault.zain) || 0) + calc.grandTotalIqd;
  } else if (method === 'usd') {
    const usdVal = Number((calc.grandTotalIqd / usdRate).toFixed(2));
    paymentBreakdown.usdAmount = usdVal;
    db.vault.usd = Number(((Number(db.vault.usd) || 0) + usdVal).toFixed(2));
  } else if (method === 'debt') {
    const partialPaid = Math.min(
      calc.grandTotalIqd,
      Math.max(0, Number(document.getElementById('pos-paid-partial')?.value) || 0)
    );
    const remainingDebt = Math.max(0, calc.grandTotalIqd - partialPaid);

    if (partialPaid > 0) {
      paymentBreakdown.cashIqd = partialPaid;
      db.vault.cash = (Number(db.vault.cash) || 0) + partialPaid;
    }

    if (remainingDebt > 0) {
      paymentBreakdown.debtIqd = remainingDebt;
      const debtCard = getOrCreateCustomerDebtCard(db, customerName, remainingDebt, 'فاتورة بيع آجل');
      paymentBreakdown.debtId = debtCard.id;
    }
  }

  const invoice = {
    id: `INV-${Date.now().toString().slice(-6)}`,
    type: 'sale',
    status: 'completed',
    customerName,
    method,
    paymentBreakdown,
    lines: calc.lines,
    totalWeight: calc.totalWeight,
    subtotalIqd: calc.subtotalIqd,
    discountIqd: calc.discountIqd,
    craftProfitIqd: calc.craftProfitIqd,
    totalIqd: calc.grandTotalIqd,
    date: new Date().toLocaleString('ar-IQ')
  };

  db.invoices.unshift(invoice);
  appState.cart = [];
  document.getElementById('cart-discount-iqd').value = 0;
  document.getElementById('pos-paid-partial').value = 0;

  saveAppState();
  renderAll();
  openReceiptModal(invoice.id);
  showToast(`تم إصدار الفاتورة ${invoice.id} بنجاح`);
}

function getOrCreateCustomerDebtCard(db, partyName, amount, note) {
  let card = db.debts.find(
    (d) => d.partyName.trim().toLowerCase() === partyName.trim().toLowerCase() && d.type === 'receivable'
  );
  if (!card) {
    card = {
      id: `debt-${Date.now()}`,
      partyName,
      phone: '',
      type: 'receivable',
      balance: 0,
      transactions: []
    };
    db.debts.unshift(card);
  }
  card.balance = (Number(card.balance) || 0) + amount;
  card.transactions.unshift({
    id: `tx-${Date.now()}`,
    type: 'add',
    amount,
    note,
    date: new Date().toLocaleDateString('ar-IQ')
  });
  return card;
}

/* ==========================================================================
   Inventory Logic
   ========================================================================== */

async function handleItemImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    appState.draftItemImage = await compressImageFileToDataUrl(file, 700, 0.72);
    showToast('تم تجهيز صورة القطعة');
  } catch {
    showToast('تعذر قراءة الصورة');
  }
}

function handleAddInventoryItem(event) {
  event.preventDefault();
  const db = getTenantDb();

  const name = document.getElementById('item-name').value.trim();
  const skuRaw = document.getElementById('item-sku').value.trim();
  const karat = document.getElementById('item-karat').value;
  const weight = Number(document.getElementById('item-weight').value);
  const craftFeePerGram = Math.max(0, Number(document.getElementById('item-craft-fee').value) || 0);
  const qty = Math.max(1, parseInt(document.getElementById('item-qty').value, 10) || 1);
  const notes = document.getElementById('item-notes').value.trim();

  if (!name || weight <= 0) {
    showToast('يرجى إدخال اسم القطعة ووزن صحيح');
    return;
  }

  const newItem = {
    id: `item-${Date.now()}`,
    name,
    sku: skuRaw || `AK-${karat}-${Math.floor(100 + Math.random() * 900)}`,
    karat,
    weight,
    craftFeePerGram,
    qty,
    imageDataUrl: appState.draftItemImage || '',
    notes
  };

  db.inventory.unshift(newItem);
  appState.draftItemImage = '';
  event.target.reset();
  document.getElementById('item-craft-fee').value = 15000;
  document.getElementById('item-qty').value = 1;

  saveAppState();
  renderAll();
  showToast(`تمت إضافة "${name}" إلى المخزن`);
}

function deleteInventoryItem(itemId) {
  const db = getTenantDb();
  db.inventory = db.inventory.filter((i) => i.id !== itemId);
  appState.cart = appState.cart.filter((c) => c.itemId !== itemId);
  saveAppState();
  renderAll();
  showToast('تم حذف القطعة من المخزن');
}

function renderInventory() {
  const db = getTenantDb();
  const grid = document.getElementById('inventory-grid');
  const badge = document.getElementById('inv-summary-badge');
  if (!grid) return;

  const totalPieces = db.inventory.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
  if (badge) badge.textContent = `${totalPieces} قطعة`;

  if (!db.inventory.length) {
    grid.innerHTML = `<div class="empty-state">المخزن فارغ حالياً.</div>`;
    return;
  }

  grid.innerHTML = db.inventory
    .map((item) => {
      const pricing = computePiecePricing(item, 1);
      const thumbHtml = item.imageDataUrl
        ? `<img src="${item.imageDataUrl}" alt="${escapeHtml(item.name)}" />`
        : `<span>${item.karat}K</span>`;

      return `
        <div class="item-card">
          <div class="item-thumb">
            ${thumbHtml}
            <span class="karat-tag">${escapeHtml(item.sku)}</span>
          </div>
          <div class="item-body">
            <h3 class="item-title">${escapeHtml(item.name)}</h3>
            <div class="item-meta">
              <span>عيار ${item.karat} • ${Number(item.weight).toFixed(2)} غ</span>
              <span>الكمية: ${item.qty}</span>
            </div>
            <div class="item-price">${formatIQD(pricing.unitPrice)}</div>
            <div class="item-actions">
              <button type="button" class="btn btn-gold btn-sm" onclick="addToCart('${item.id}'); switchTab('pos')">بيع</button>
              <button type="button" class="btn btn-rose btn-sm" onclick="deleteInventoryItem('${item.id}')">حذف</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ==========================================================================
   Scrap Gold Purchase Logic
   ========================================================================== */

function getScrapCalculation() {
  const karat = document.getElementById('scrap-karat')?.value || '21';
  const grossWeight = Math.max(0, Number(document.getElementById('scrap-weight')?.value) || 0);
  const deductionWeight = Math.max(0, Number(document.getElementById('scrap-deduction')?.value) || 0);
  const discountPerGram = Math.max(0, Number(document.getElementById('scrap-discount-iqd')?.value) || 0);

  const netWeight = Math.max(0, grossWeight - deductionWeight);
  const baseGramRate = getGramRateByKarat(karat);
  const netGramRate = Math.max(0, baseGramRate - discountPerGram);
  // Multiply netWeight by netGramRate first before rounding to minimize rounding error
  const totalPayout = Math.round(netWeight * netGramRate);

  return {
    karat,
    grossWeight,
    deductionWeight,
    netWeight,
    netGramRate,
    totalPayout
  };
}

function updateScrapPreview() {
  const calc = getScrapCalculation();
  document.getElementById('scrap-net-weight').textContent = `${calc.netWeight.toFixed(2)} غرام`;
  document.getElementById('scrap-net-gram-price').textContent = formatIQD(calc.netGramRate);
  document.getElementById('scrap-total-payout').textContent = formatIQD(calc.totalPayout);
}

function confirmScrapPurchase() {
  const db = getTenantDb();
  const calc = getScrapCalculation();
  if (calc.netWeight <= 0 || calc.totalPayout <= 0) {
    showToast('يرجى إدخال وزن ومبلغ صحيح لشراء الكسر');
    return;
  }

  const seller = (document.getElementById('scrap-seller')?.value || '').trim() || 'بائع كسر';
  const payMethod = document.getElementById('scrap-pay-method')?.value || 'cash';

  if (payMethod === 'zain') {
    db.vault.zain = (Number(db.vault.zain) || 0) - calc.totalPayout;
  } else {
    db.vault.cash = (Number(db.vault.cash) || 0) - calc.totalPayout;
  }

  const entry = {
    id: `SCR-${Date.now().toString().slice(-6)}`,
    seller,
    karat: calc.karat,
    netWeight: calc.netWeight,
    totalPayout: calc.totalPayout,
    payMethod,
    date: new Date().toLocaleDateString('ar-IQ')
  };

  db.scrapPurchases.unshift(entry);
  db.invoices.unshift({
    id: entry.id,
    type: 'scrap',
    status: 'completed',
    customerName: seller,
    method: payMethod,
    paymentBreakdown: {
      method: payMethod,
      cashIqd: payMethod === 'cash' ? -calc.totalPayout : 0,
      zainIqd: payMethod === 'zain' ? -calc.totalPayout : 0,
      usdAmount: 0,
      debtIqd: 0
    },
    totalWeight: calc.netWeight,
    totalIqd: calc.totalPayout,
    craftProfitIqd: 0,
    date: new Date().toLocaleString('ar-IQ')
  });

  saveAppState();
  renderAll();
  showToast(`تم تسجيل شراء كسر (${calc.netWeight.toFixed(2)} غ) بمبلغ ${formatIQD(calc.totalPayout)}`);
}

function renderScrapHistory() {
  const db = getTenantDb();
  const tbody = document.getElementById('scrap-history-tbody');
  if (!tbody) return;

  if (!db.scrapPurchases.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">لا توجد عمليات شراء كسر مسجلة.</td></tr>`;
    return;
  }

  tbody.innerHTML = db.scrapPurchases
    .map(
      (s) => `
      <tr>
        <td>${escapeHtml(s.seller)}</td>
        <td><span class="badge badge-gold">${s.karat}K</span></td>
        <td>${Number(s.netWeight).toFixed(2)} غ</td>
        <td><strong>${formatIQD(s.totalPayout)}</strong></td>
        <td>${s.date}</td>
      </tr>
    `
    )
    .join('');
}

/* ==========================================================================
   Debts Ledger Logic (Including Card & Transaction Deletion)
   ========================================================================== */

function handleAddDebtCard(event) {
  event.preventDefault();
  const db = getTenantDb();

  const partyName = document.getElementById('debt-party-name').value.trim();
  const phone = document.getElementById('debt-party-phone').value.trim();
  const type = document.getElementById('debt-type').value;
  const initialAmount = Math.max(0, Number(document.getElementById('debt-initial-amount').value) || 0);

  if (!partyName) return;

  const card = {
    id: `debt-${Date.now()}`,
    partyName,
    phone,
    type,
    balance: initialAmount,
    transactions:
      initialAmount > 0
        ? [
            {
              id: `tx-${Date.now()}`,
              type: 'add',
              amount: initialAmount,
              note: 'رصيد افتتاحي',
              date: new Date().toLocaleDateString('ar-IQ')
            }
          ]
        : []
  };

  db.debts.unshift(card);
  event.target.reset();
  saveAppState();
  renderAll();
  showToast(`تم إنشاء كارت الدين لـ "${partyName}"`);
}

function renderDebtsList() {
  const db = getTenantDb();
  const container = document.getElementById('debts-cards-container');
  if (!container) return;

  const q = (document.getElementById('debt-search-input')?.value || '').trim().toLowerCase();
  const list = db.debts.filter((d) =>
    !q ? true : d.partyName.toLowerCase().includes(q) || (d.phone || '').includes(q)
  );

  if (!list.length) {
    container.innerHTML = `<div class="empty-state">لا توجد كروت ديون مطابقة.</div>`;
    return;
  }

  container.innerHTML = list
    .map((card) => {
      const typeLabel = card.type === 'payable' ? 'علينا (مورد)' : 'لنا (عميل)';
      const badgeClass = card.type === 'payable' ? 'badge-rose' : 'badge-emerald';
      return `
        <div class="cart-row" style="margin-bottom:10px;">
          <div>
            <div style="font-weight:800; font-size:14px;">
              ${escapeHtml(card.partyName)}
              <span class="badge ${badgeClass}">${typeLabel}</span>
            </div>
            <div style="font-size:12px; color:var(--text-secondary);">
              ${card.phone ? `هاتف: ${escapeHtml(card.phone)} • ` : ''}الرصيد: <strong>${formatIQD(card.balance)}</strong>
            </div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-gold btn-sm" onclick="openDebtDetailsModal('${card.id}')">التفاصيل</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function openDebtDetailsModal(cardId) {
  const db = getTenantDb();
  const card = db.debts.find((d) => d.id === cardId);
  if (!card) return;

  appState.activeDebtCardId = card.id;
  saveAppState();

  document.getElementById('debt-modal-title').textContent = `دفتر حساب: ${card.partyName}`;
  document.getElementById('debt-modal-summary').innerHTML = `
    <div class="summary-line">
      <span>نوع الحساب:</span>
      <strong>${card.type === 'payable' ? 'علينا لمورد/صائغ' : 'لنا بذمة عميل'}</strong>
    </div>
    <div class="summary-total">
      <span>الرصيد الحالي:</span>
      <span>${formatIQD(card.balance)}</span>
    </div>
  `;

  const delBtn = document.getElementById('btn-delete-debt-card');
  if (delBtn) {
    delBtn.onclick = () => deleteDebtCard(card.id);
  }

  renderDebtTransactionsTable(card);
  openModal('debt-card-details-modal');
}

function renderDebtTransactionsTable(card) {
  const tbody = document.getElementById('debt-tx-tbody');
  if (!tbody) return;

  if (!card.transactions || !card.transactions.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">لا توجد حركات مسجلة على هذا الكارت.</td></tr>`;
    return;
  }

  tbody.innerHTML = card.transactions
    .map(
      (tx) => `
      <tr>
        <td><span class="badge ${tx.type === 'add' ? 'badge-rose' : 'badge-emerald'}">${tx.type === 'add' ? 'إضافة (+)' : 'تسديد (-)'}</span></td>
        <td>${formatIQD(tx.amount)}</td>
        <td>${escapeHtml(tx.note || '-')}</td>
        <td>${tx.date}</td>
        <td>
          <button type="button" class="btn btn-rose btn-sm" onclick="deleteDebtTransaction('${card.id}', '${tx.id}')">✕</button>
        </td>
      </tr>
    `
    )
    .join('');
}

function submitDebtTransaction() {
  const db = getTenantDb();
  const card = db.debts.find((d) => d.id === appState.activeDebtCardId);
  if (!card) return;

  const txType = document.getElementById('debt-tx-type').value;
  const amount = Math.max(0, Number(document.getElementById('debt-tx-amount').value) || 0);
  const note = (document.getElementById('debt-tx-note').value || '').trim() || (txType === 'add' ? 'إضافة دين' : 'تسديد دفعة');

  if (amount <= 0) {
    showToast('يرجى إدخال مبلغ صحيح');
    return;
  }

  if (txType === 'add') {
    card.balance = (Number(card.balance) || 0) + amount;
  } else {
    card.balance = Math.max(0, (Number(card.balance) || 0) - amount);
  }

  card.transactions.unshift({
    id: `tx-${Date.now()}`,
    type: txType,
    amount,
    note,
    date: new Date().toLocaleDateString('ar-IQ')
  });

  document.getElementById('debt-tx-amount').value = '';
  document.getElementById('debt-tx-note').value = '';

  saveAppState();
  renderAll();
  openDebtDetailsModal(card.id);
  showToast('تم تسجيل الحركة بنجاح');
}

function deleteDebtTransaction(cardId, txId) {
  const db = getTenantDb();
  const card = db.debts.find((d) => d.id === cardId);
  if (!card) return;

  const txIndex = card.transactions.findIndex((t) => t.id === txId);
  if (txIndex === -1) return;

  const tx = card.transactions[txIndex];
  // Reverse effect on card balance
  if (tx.type === 'add') {
    card.balance = Math.max(0, (Number(card.balance) || 0) - (Number(tx.amount) || 0));
  } else {
    card.balance = (Number(card.balance) || 0) + (Number(tx.amount) || 0);
  }

  card.transactions.splice(txIndex, 1);
  saveAppState();
  renderAll();
  openDebtDetailsModal(card.id);
  showToast('تم حذف الحركة وتحديث الرصيد');
}

function deleteDebtCard(cardId) {
  const db = getTenantDb();
  db.debts = db.debts.filter((d) => d.id !== cardId);
  if (appState.activeDebtCardId === cardId) {
    appState.activeDebtCardId = null;
  }
  saveAppState();
  closeModal('debt-card-details-modal');
  renderAll();
  showToast('تم حذف كارت الدين');
}

/* ==========================================================================
   Storefront Showcase Logic
   ========================================================================== */

function populateStorefrontModal() {
  const sf = getTenantDb().storefront;
  document.getElementById('sf-title-input').value = sf.title || '';
  document.getElementById('sf-desc-input').value = sf.desc || '';
  appState.draftStoreLogo = sf.logoDataUrl || '';
}

async function handleStoreLogoUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    appState.draftStoreLogo = await compressImageFileToDataUrl(file, 360, 0.78);
    showToast('تم تجهيز شعار المعرض');
  } catch {
    showToast('تعذر تحميل الشعار');
  }
}

function saveStorefrontSettings() {
  const sf = getTenantDb().storefront;
  sf.title = (document.getElementById('sf-title-input').value || '').trim() || sf.title;
  sf.desc = (document.getElementById('sf-desc-input').value || '').trim() || sf.desc;
  if (appState.draftStoreLogo) {
    sf.logoDataUrl = appState.draftStoreLogo;
  }
  saveAppState();
  closeModal('storefront-settings-modal');
  renderStorefront();
  showToast('تم حفظ هوية المعرض الرقمي');
}

function renderStorefront() {
  const db = getTenantDb();
  const sf = db.storefront;

  document.getElementById('storefront-title').textContent = sf.title;
  document.getElementById('storefront-desc').textContent = sf.desc;

  const logoBox = document.getElementById('storefront-logo-box');
  if (logoBox) {
    logoBox.innerHTML = sf.logoDataUrl
      ? `<img src="${sf.logoDataUrl}" alt="Logo" />`
      : `<span>${appState.mode === 'studio' ? 'ST' : 'AK'}</span>`;
  }

  const available = db.inventory.filter((i) => Number(i.qty) > 0);
  document.getElementById('storefront-items-count').textContent = `${available.length} قطعة`;

  const grid = document.getElementById('storefront-grid');
  if (!grid) return;

  if (!available.length) {
    grid.innerHTML = `<div class="empty-state">لا توجد قطع معروضة حالياً.</div>`;
    return;
  }

  grid.innerHTML = available
    .map((item) => {
      const pricing = computePiecePricing(item, 1);
      const thumbHtml = item.imageDataUrl
        ? `<img src="${item.imageDataUrl}" alt="${escapeHtml(item.name)}" />`
        : `<span>✦ ${item.karat}K</span>`;
      return `
        <div class="item-card">
          <div class="item-thumb">
            ${thumbHtml}
            <span class="karat-tag">عيار ${item.karat}</span>
          </div>
          <div class="item-body">
            <h3 class="item-title">${escapeHtml(item.name)}</h3>
            <div class="item-meta">
              <span>الوزن: ${Number(item.weight).toFixed(2)} غ</span>
              <span>متوفر</span>
            </div>
            <div class="item-price">${formatIQD(pricing.unitPrice)}</div>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ==========================================================================
   Ledger & Accurate Return Processing
   ========================================================================== */

function renderLedger() {
  const db = getTenantDb();
  const tbody = document.getElementById('ledger-tbody');
  if (!tbody) return;

  if (!db.invoices.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">لا توجد فواتير أو عمليات مسجلة بعد.</td></tr>`;
    return;
  }

  tbody.innerHTML = db.invoices
    .map((inv) => {
      const isReturned = inv.status === 'returned';
      const statusBadge = isReturned
        ? `<span class="badge badge-rose">مرتجع</span>`
        : `<span class="badge badge-emerald">مكتمل</span>`;

      const typeLabel = inv.type === 'scrap' ? 'شراء كسر' : 'فاتورة بيع';
      const canReturn = inv.type === 'sale' && !isReturned;

      return `
        <tr>
          <td><strong>${inv.id}</strong></td>
          <td>${typeLabel}</td>
          <td>${escapeHtml(inv.customerName || '-')}</td>
          <td>${formatPaymentMethodLabel(inv.method)}</td>
          <td><strong>${formatIQD(inv.totalIqd)}</strong></td>
          <td>${statusBadge}</td>
          <td style="display:flex; gap:5px;">
            <button type="button" class="btn btn-sm" onclick="openReceiptModal('${inv.id}')">عرض</button>
            ${
              canReturn
                ? `<button type="button" class="btn btn-rose btn-sm" onclick="confirmReturnInvoice('${inv.id}')">إرجاع</button>`
                : ''
            }
          </td>
        </tr>
      `;
    })
    .join('');
}

function formatPaymentMethodLabel(method) {
  const map = {
    cash: 'نقدي (د.ع)',
    usd: 'دولار ($)',
    zain: 'زين كاش',
    debt: 'آجل / دين'
  };
  return map[method] || method || 'نقدي';
}

function confirmReturnInvoice(invoiceId) {
  const db = getTenantDb();
  const target = db.invoices.find((inv) => inv.id === invoiceId);
  if (!target || target.status === 'returned') return;

  // 1. Restore inventory stock
  if (Array.isArray(target.lines)) {
    for (const line of target.lines) {
      const invItem = db.inventory.find((i) => i.id === line.itemId);
      if (invItem) {
        invItem.qty = (Number(invItem.qty) || 0) + (Number(line.qty) || 0);
      }
    }
  }

  // 2. Reverse actual payment channels accurately
  const pb = target.paymentBreakdown;
  if (pb) {
    if (pb.cashIqd) {
      db.vault.cash = (Number(db.vault.cash) || 0) - Number(pb.cashIqd);
    }
    if (pb.zainIqd) {
      db.vault.zain = (Number(db.vault.zain) || 0) - Number(pb.zainIqd);
    }
    if (pb.usdAmount) {
      db.vault.usd = Number(((Number(db.vault.usd) || 0) - Number(pb.usdAmount)).toFixed(2));
    }
    if (pb.debtIqd && pb.debtId) {
      const debtCard = db.debts.find((d) => d.id === pb.debtId);
      if (debtCard) {
        debtCard.balance = Math.max(0, (Number(debtCard.balance) || 0) - Number(pb.debtIqd));
        debtCard.transactions.unshift({
          id: `tx-ret-${Date.now()}`,
          type: 'pay',
          amount: Number(pb.debtIqd),
          note: `عكس دين بسبب إرجاع الفاتورة ${target.id}`,
          date: new Date().toLocaleDateString('ar-IQ')
        });
      }
    }
  } else {
    // Fallback for legacy entries without paymentBreakdown
    db.vault.cash = (Number(db.vault.cash) || 0) - (Number(target.totalIqd) || 0);
  }

  target.status = 'returned';
  saveAppState();
  renderAll();
  showToast(`تم إرجاع الفاتورة ${target.id} وعكس القيود بنجاح`);
}

function openReceiptModal(invoiceId) {
  const db = getTenantDb();
  const inv = db.invoices.find((i) => i.id === invoiceId);
  if (!inv) return;

  const linesHtml = Array.isArray(inv.lines) && inv.lines.length
    ? inv.lines
        .map(
          (l) => `
          <div class="summary-line">
            <span>${escapeHtml(l.name)} (${l.karat}K × ${l.qty}) — ${l.totalWeight.toFixed(2)}غ</span>
            <strong>${formatIQD(l.lineTotal)}</strong>
          </div>
        `
        )
        .join('')
    : `<div class="summary-line"><span>الوزن:</span><strong>${(Number(inv.totalWeight) || 0).toFixed(2)} غرام</strong></div>`;

  document.getElementById('receipt-content-body').innerHTML = `
    <div class="summary-box" style="margin-top:0;">
      <div class="summary-line"><span>الفرع:</span><strong>${escapeHtml(db.branchName)}</strong></div>
      <div class="summary-line"><span>رقم الفاتورة:</span><strong>${inv.id}</strong></div>
      <div class="summary-line"><span>الزبون:</span><strong>${escapeHtml(inv.customerName || 'زبون نقدي')}</strong></div>
      <div class="summary-line"><span>التاريخ:</span><span>${inv.date}</span></div>
      <div class="summary-line"><span>طريقة الدفع:</span><strong>${formatPaymentMethodLabel(inv.method)}</strong></div>
      <hr style="border:none; border-top:1px dashed var(--border-subtle); width:100%;" />
      ${linesHtml}
      ${
        inv.discountIqd
          ? `<div class="summary-line"><span>الخصم:</span><strong>-${formatIQD(inv.discountIqd)}</strong></div>`
          : ''
      }
      <div class="summary-total">
        <span>الإجمالي:</span>
        <span>${formatIQD(inv.totalIqd)}</span>
      </div>
    </div>
  `;

  openModal('receipt-modal');
}

function exportLedgerJson() {
  const payload = JSON.stringify(getTenantDb(), null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aramky-${appState.mode}-ledger-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('تم تصدير بيانات الفرع بصيغة JSON');
}

function resetTenantDemoData() {
  const isStudio = appState.mode === 'studio';
  appState.tenants[appState.mode] = createDefaultTenantData(
    isStudio
      ? 'أرامكي استوديو — فرع العرض والإنتاج (Studio)'
      : 'أرامكي — فرع نواة الذهب (Mark)'
  );
  appState.cart = [];
  saveAppState();
  applyVisualShell();
  renderAll();
  showToast('تمت إعادة ضبط بيانات الفرع الحالي');
}

/* ==========================================================================
   Settings Modal Logic
   ========================================================================== */

function populateSettingsModal() {
  const db = getTenantDb();
  document.getElementById('cfg-branch-name').value = db.branchName || '';
  document.getElementById('cfg-gold-21').value = db.rates.gold21 || 92000;
  document.getElementById('cfg-gold-24').value = db.rates.gold24 || 105143;
  document.getElementById('cfg-gold-18').value = db.rates.gold18 || 78857;
  document.getElementById('cfg-usd-rate').value = db.rates.usdRate || 1310;
  document.getElementById('cfg-vault-cash').value = db.vault.cash || 0;
  document.getElementById('cfg-vault-usd').value = db.vault.usd || 0;
  document.getElementById('cfg-vault-zain').value = db.vault.zain || 0;
}

function syncGoldKaratsFrom21() {
  const g21 = Math.max(0, Number(document.getElementById('cfg-gold-21').value) || 0);
  document.getElementById('cfg-gold-24').value = Math.round((g21 * 24) / 21);
  document.getElementById('cfg-gold-18').value = Math.round((g21 * 18) / 21);
}

function saveSettingsFromModal() {
  const db = getTenantDb();
  db.branchName = (document.getElementById('cfg-branch-name').value || '').trim() || db.branchName;
  db.rates.gold21 = Math.max(0, Number(document.getElementById('cfg-gold-21').value) || 0);
  db.rates.gold24 = Math.max(0, Number(document.getElementById('cfg-gold-24').value) || 0);
  db.rates.gold18 = Math.max(0, Number(document.getElementById('cfg-gold-18').value) || 0);
  db.rates.usdRate = Math.max(1, Number(document.getElementById('cfg-usd-rate').value) || 1310);

  db.vault.cash = Number(document.getElementById('cfg-vault-cash').value) || 0;
  db.vault.usd = Number(document.getElementById('cfg-vault-usd').value) || 0;
  db.vault.zain = Number(document.getElementById('cfg-vault-zain').value) || 0;

  saveAppState();
  closeModal('settings-modal');
  applyVisualShell();
  renderAll();
  showToast('تم حفظ إعدادات الأسعار والصندوق');
}

/* ==========================================================================
   Studio Mode Hooks & Security Helpers
   ========================================================================== */

function renderStudioToolbox() {
  const container = document.getElementById('studio-toolbox-container');
  if (!container) return;

  container.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:10px;">
      <button type="button" class="btn btn-sm" onclick="triggerStudioAssetAction('showcase')">✨ تجهيز مشهد عرض القطع</button>
      <button type="button" class="btn btn-sm" onclick="open3dPreviewModal()">🧊 معاينة 3D سريعة</button>
      <button type="button" class="btn btn-sm" onclick="switchTab('storefront')">🛍️ الانتقال للمعرض الرقمي</button>
    </div>
  `;
}

function triggerStudioAssetAction(context) {
  if (window.ARAMKY_STUDIO && typeof window.ARAMKY_STUDIO.prepareAssets === 'function') {
    window.ARAMKY_STUDIO.prepareAssets(context);
  }
  showToast('تمت تهيئة أدوات العرض الخاصة بوضع Studio');
}

function open3dPreviewModal() {
  if (window.ARAMKY_STUDIO && typeof window.ARAMKY_STUDIO.open3dViewer === 'function') {
    window.ARAMKY_STUDIO.open3dViewer();
    return;
  }
  showToast('وضع معاينة العرض ثلاثي الأبعاد جاهز في واجهة Studio');
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/* ==========================================================================
   Master Render & Initialization
   ========================================================================== */

function renderAll() {
  renderKPIs();
  renderPosCatalog();
  renderCart();
  renderInventory();
  updateScrapPreview();
  renderScrapHistory();
  renderDebtsList();
  renderStorefront();
  renderLedger();
  renderStudioToolbox();
}

document.addEventListener('DOMContentLoaded', () => {
  applyVisualShell();
  switchTab(appState.activeTab || 'pos');
  togglePosDebtFields();
  renderAll();

  // Close modal when clicking backdrop outside modal-card
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        backdrop.classList.remove('open');
      }
    });
  });
});
