/* =====================================================================
   انكي مور سنترال (ENKI MORE Central)
   لوحة الإدارة المركزية والتبديل السريع بين الفروع
   الهوية: Dark Navy (#121315 / #1A1B1F) + Royal Gold (#D4AF37)
   ===================================================================== */
(function () {
  "use strict";

  const STYLE_ID = "enki-central-styles";
  const SWITCHER_ID = "enki-central-switcher";
  const DASH_ID = "enki-central-dashboard";
  const ADD_MODAL_ID = "enki-central-add-modal";

  const state = {
    branches: [],
    statsByCode: {},
    loading: false,
    dropdownOpen: false,
    period: 'all',
    dateFrom: '',
    dateTo: '',
    lastUpdated: '',
    rawInvoices: [],
  };
  const I18N = {
    ar: {
      dir: "rtl",
      brand: "إنكيمور سنترال",
      branches: "الفروع",
      active: "نشط",
      noBranches: "لا توجد فروع مربوطة بعد",
      dashboardBtn: "لوحة الإدارة",
      addBranchBtn: "+ ربط فرع جديد",
      refreshBtn: "تحديث البيانات",
      closeBtn: "إغلاق ✕",
      subTitle: (n) => `لوحة الإدارة المركزية والتبديل السريع بين الفروع (${n} فرع)`,
      kpiIqd: "إجمالي الكاش (دينار عراقي)",
      kpiUsd: "إجمالي الكاش (دولار أمريكي)",
      kpiWeight: "إجمالي أوزان الذهب المباعة",
      kpiMaking: "إجمالي المصنعية والأجور",
      kpiInv: "عدد الفواتير المجمّعة",
      kpiStock: "جرد المخزن الحي (المتوفر)",
      karatBreakdown: "تفصيل العيارات في المخازن",
      noStock: "لا توجد بيانات جرد حالياً",
      pieces: "قطعة",
      branchCards: "بطاقات الفروع",
      cashIqd: "الكاش (دينار)",
      cashUsd: "الكاش (دولار)",
      goldWeight: "المباع (وزن)",
      makingLbl: "المصنعية",
      stockLbl: "المخزن المتوفر",
      enterStore: "دخول فوري للمحل",
      switched: (c) => `تم التبديل الفوري إلى الفرع: ${c}`,
      typeMap: { jewelry: "مجوهرات", gold: "الذهب", mark: "الذهب", trader: "جملة", trader_elite: "نخبة", diamond: "ألماس" },
    },
    ku: {
      dir: "rtl",
      brand: "ئینکیمۆر سێنتراڵ",
      branches: "لقەکان",
      active: "چالاک",
      noBranches: "هیچ لقێک نەبەستراوەتەوە",
      dashboardBtn: "پانێڵی بەڕێوەبردن",
      addBranchBtn: "+ بەستنەوەی لقی نوێ",
      refreshBtn: "نوێکردنەوە",
      closeBtn: "داخستن ✕",
      subTitle: (n) => `پانێڵی بەڕێوەبردنی ناوەندی و گۆڕینی خێرای لقەکان (${n} لق)`,
      kpiIqd: "کۆی نەقدینە (دینار)",
      kpiUsd: "کۆی نەقدینە (دۆلار)",
      kpiWeight: "کۆی کێشی زێڕی فرۆشراو",
      kpiMaking: "کۆی کارگەییکردن (مصنعية)",
      kpiInv: "ژمارەی پسوولەکان",
      kpiStock: "ژماردنی کۆگای ئێستا",
      karatBreakdown: "وردەکاری عەیارەکان لە کۆگا",
      noStock: "زانیاری کۆگا نییە",
      pieces: "پارچە",
      branchCards: "کارتی لقەکان",
      cashIqd: "نەقدینە (دینار)",
      cashUsd: "نەقدینە (دۆلار)",
      goldWeight: "فرۆشراو (کێش)",
      makingLbl: "کارگەیی",
      stockLbl: "کۆگای بەردەست",
      enterStore: "چوونەژوورەوەی خێرا",
      switched: (c) => `گۆڕینی خێرا بۆ لق: ${c}`,
      typeMap: { jewelry: "زەڕەنگەری", gold: "زێڕ", mark: "زێڕ", trader: "کۆ", trader_elite: "نخبە", diamond: "ئەڵماس" },
    },
    en: {
      dir: "ltr",
      brand: "ENKIMOR Central",
      branches: "Branches",
      active: "Active",
      noBranches: "No linked branches yet",
      dashboardBtn: "Central Dashboard",
      addBranchBtn: "+ Link Branch",
      refreshBtn: "Refresh",
      closeBtn: "Close ✕",
      subTitle: (n) => `Central management & instant branch switching (${n} branches)`,
      kpiIqd: "Total Cash (IQD)",
      kpiUsd: "Total Cash (USD)",
      kpiWeight: "Total Gold Weight Sold",
      kpiMaking: "Total Making Charges",
      kpiInv: "Total Invoices",
      kpiStock: "Live Inventory Stock",
      karatBreakdown: "Karat Breakdown Across Branches",
      noStock: "No inventory stock data yet",
      pieces: "pcs",
      branchCards: "Branch Cards",
      cashIqd: "Cash (IQD)",
      cashUsd: "Cash (USD)",
      goldWeight: "Sold Weight",
      makingLbl: "Making",
      stockLbl: "In Stock",
      enterStore: "Enter Store",
      switched: (c) => `Switched to branch: ${c}`,
      typeMap: { jewelry: "Jewelry", gold: "Gold", mark: "Gold", trader: "Wholesale", trader_elite: "Elite", diamond: "Diamond" },
    },
  };

  function trType(raw) {
    const k = String(raw || "").trim().toLowerCase();
    const map = t().typeMap || {};
    return map[k] || raw || t().branches;
  }

  function getLang() {
    try {
      const l = localStorage.getItem("enkimor_central_lang") || document.documentElement.lang || "ar";
      return I18N[l] ? l : "ar";
    } catch (_) {
      return "ar";
    }
  }
  function t() { return I18N[getLang()] || I18N.ar; }
  function langSwitcherHtml() {
    const cur = getLang();
    return `<div style="display:inline-flex;gap:4px;background:#1A1B1F;padding:3px;border-radius:10px;border:1px solid rgba(212,175,55,.35);">
      ${["ar","ku","en"].map((l) => `<button type="button" onclick="window.ENKI_CENTRAL.setLang('${l}')" style="border:none;border-radius:7px;padding:3px 8px;font-size:11px;font-weight:800;cursor:pointer;background:${cur===l?'#D4AF37':'transparent'};color:${cur===l?'#121315':'#CBD5E1'};">${l.toUpperCase()}</button>`).join("")}
    </div>`;
  }


  function getSb() {
    if (window.CORE && typeof window.CORE.getSupabaseClient === "function") {
      try { const c = window.CORE.getSupabaseClient(); if (c) return c; } catch (_) {}
    }
    if (window.supabaseClient) return window.supabaseClient;
    if (window._sb) return window._sb;
    if (window.sb) return window.sb;
    return null;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n, dec = 0) {
    const v = Number(n) || 0;
    return v.toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  function planLabel(p) {
    const map = {
      mark: "باقة Mark للذهب",
      trader: "باقة تاجر الجملة",
      jewelry: "باقة المجوهرات والألماس",
      trader_elite: "باقة تاجر نخبة",
    };
    return map[String(p || "").toLowerCase()] || (p || "فرع قياسي");
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      #${SWITCHER_ID} { position: relative; display: inline-flex; align-items: center; gap: 6px; z-index: 1200; font-family: inherit; direction: rtl; }
      .ec-pill-btn {
        display: inline-flex; align-items: center; gap: 7px;
        background: linear-gradient(135deg, #121315 0%, #1B1A15 100%);
        color: #D4AF37; border: 1.5px solid rgba(212, 175, 55, 0.55);
        border-radius: 12px; padding: 6px 11px; font-size: 12px; font-weight: 800;
        cursor: pointer; white-space: nowrap; transition: all .18s ease;
        box-shadow: 0 4px 14px rgba(0,0,0,.35);
      }
      .ec-pill-btn:hover { border-color: #D4AF37; transform: translateY(-1px); }
      .ec-pill-dot { width: 8px; height: 8px; border-radius: 999px; background: #22c55e; box-shadow: 0 0 8px #22c55e; }
      .ec-dropdown {
        position: fixed; top: 68px; left: 12px; right: 12px; max-width: 380px; margin: 0 auto;
        background: #121315; border: 1.5px solid rgba(212, 175, 55, 0.65);
        border-radius: 16px; padding: 12px; box-shadow: 0 20px 50px rgba(0,0,0,.8);
        display: none; flex-direction: column; gap: 8px; z-index: 9999999;
      }
      .ec-dropdown.open { display: flex; }
      .ec-dd-head { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 8px; border-bottom: 1px solid rgba(212,175,55,.22); color: #D4AF37; font-size: 12px; font-weight: 900; }
      .ec-dd-item {
        width: 100%; text-align: right; background: #1A1B1F; color: #F8FAFC;
        border: 1px solid rgba(212,175,55,.2); border-radius: 12px; padding: 9px 11px;
        cursor: pointer; display: flex; flex-direction: column; gap: 3px; transition: all .15s;
      }
      .ec-dd-item:hover, .ec-dd-item.active { border-color: #D4AF37; background: #232119; }
      .ec-dd-name { font-size: 13px; font-weight: 800; color: #FFFFFF; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .ec-dd-meta { font-size: 11px; color: #CBD5E1; display: flex; gap: 6px; flex-wrap: wrap; }
      .ec-badge { background: rgba(212,175,55,.16); color: #D4AF37; border: 1px solid rgba(212,175,55,.35); padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; }
      .ec-dd-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 4px; padding-top: 8px; border-top: 1px solid rgba(212,175,55,.22); }
      .ec-act-btn {
        background: rgba(212,175,55,.14); color: #D4AF37; border: 1px solid rgba(212,175,55,.45);
        border-radius: 10px; padding: 8px 6px; font-size: 11px; font-weight: 800; cursor: pointer; text-align: center;
      }
      .ec-act-btn.primary { background: #D4AF37; color: #121315; border-color: #D4AF37; }

      /* Fullscreen Central Dashboard */
      #${DASH_ID}, #${ADD_MODAL_ID} {
        position: fixed; inset: 0; z-index: 999998;
        background: radial-gradient(circle at top right, #1E1C16 0%, #0E0F11 55%, #090A0C 100%);
        backdrop-filter: blur(12px); display: none; overflow-y: auto; direction: rtl; padding: 18px;
        color: #FFFFFF; font-family: inherit;
      }
      #${DASH_ID}.open, #${ADD_MODAL_ID}.open { display: block; }
      .ec-container { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; padding-bottom: 48px; }
      .ec-topbar {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px;
        background: linear-gradient(135deg, rgba(24,24,27,.95) 0%, rgba(18,19,21,.98) 100%);
        border: 1.5px solid rgba(212,175,55,.55); border-radius: 20px; padding: 18px 20px;
        box-shadow: 0 14px 40px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,215,100,.18);
      }
      .ec-title { font-size: 21px; font-weight: 900; color: #E5C158; margin: 0; letter-spacing: .2px; }
      .ec-sub { font-size: 12px; color: #CBD5E1; margin-top: 3px; }
      .ec-kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } @media (min-width: 900px) { .ec-kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; } }
      .ec-kpi-card {
        background: linear-gradient(155deg, rgba(26,27,31,.92) 0%, rgba(18,19,21,.96) 100%);
        border: 1px solid rgba(212,175,55,.42); border-radius: 18px; padding: 18px;
        display: flex; flex-direction: column; gap: 8px;
        box-shadow: 0 10px 28px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.06);
      }
      .ec-kpi-label { font-size: 12px; color: #CBD5E1; font-weight: 700; }
      .ec-kpi-value { font-size: 26px; font-weight: 900; color: #FFFFFF; letter-spacing: .3px; }
      .ec-kpi-value.gold { color: #E5C158; }
      .ec-kpi-value.emerald { color: #34D399; }
      .ec-kpi-value.sky { color: #38BDF8; }
      .ec-branch-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
      .ec-branch-card {
        background: linear-gradient(160deg, rgba(26,27,31,.94) 0%, rgba(15,16,18,.98) 100%);
        border: 1.5px solid rgba(212,175,55,.45); border-radius: 20px; padding: 18px;
        display: flex; flex-direction: column; gap: 11px;
        box-shadow: 0 14px 34px rgba(0,0,0,.48), inset 0 1px 0 rgba(255,215,100,.14);
      }
      .ec-branch-row { display: flex; justify-content: space-between; font-size: 12px; color: #E2E8F0; border-bottom: 1px dashed rgba(255,255,255,.08); padding-bottom: 5px; }
      .ec-enter-btn {
        width: 100%; background: linear-gradient(135deg, #D4AF37 0%, #B89128 100%);
        color: #121315; border: none; border-radius: 12px; padding: 10px; font-size: 13px;
        font-weight: 900; cursor: pointer; margin-top: 4px;
      }
      .ec-close-btn {
        background: rgba(255,255,255,.08); color: #FFFFFF; border: 1px solid rgba(255,255,255,.22);
        border-radius: 10px; padding: 8px 14px; font-size: 12px; font-weight: 800; cursor: pointer;
      }
      .ec-form-card { max-width: 440px; margin: 60px auto; background: #121315; border: 1.5px solid #D4AF37; border-radius: 18px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
      .ec-input { width: 100%; background: #1A1B1F; color: #FFFFFF; border: 1px solid rgba(212,175,55,.4); border-radius: 11px; padding: 10px 12px; font-size: 13px; outline: none; }
    `;
    document.head.appendChild(st);
  }

  async function fetchOwnerBranches() {
    const sb = getSb();
    state.loading = true;
    state.lastUpdated = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    try {
      if (sb && sb.auth && typeof sb.auth.getUser === "function") {
        const { data: userData } = await sb.auth.getUser();
        const userId = userData && userData.user ? userData.user.id : null;

        if (userId) {
          // 1) الفروع المملوكة مباشرة عبر owner_id
          const { data: owned, error: errOwned } = await sb
            .from("aramky_stores_data")
            .select("tenant_code, store_name, store_type, active_plan, can_switch, whatsapp_number, join_code, payload, updated_at, owner_id")
            .eq("owner_id", userId);

          if (!errOwned && Array.isArray(owned) && owned.length) {
            state.branches = owned;
            await fetchInvoicesForBranches(sb, owned.map((b) => b.tenant_code));
            return state.branches;
          }
        }
      }
    } catch (e) {
      console.warn("ENKI MORE Central Supabase fetch fallback:", e);
    } finally {
      state.loading = false;
    }

    // Fallback آمن من الفرع الحالي المحلي إذا لم تتوفر جلسة Supabase أو أثناء العمل بدون إنترنت
    const localCode = String(window.activeTenantCode || window.currentTenant || "").trim();
    if (localCode) {
      state.branches = [{
        tenant_code: localCode,
        store_name: (window.tenantDb && window.tenantDb.storeSettings && window.tenantDb.storeSettings.name) || localCode,
        store_type: (window.tenantDb && window.tenantDb.meta && window.tenantDb.meta.activeMode) || "معرض",
        active_plan: (window.tenantDb && window.tenantDb.active_plan) || (window.tenantDb && window.tenantDb.meta && window.tenantDb.meta.activeMode) || "mark",
        payload: window.tenantDb || null,
      }];
    }
    try {
      const saved = JSON.parse(localStorage.getItem("enkimor_linked_branches_" + String(activeCode || "").trim().toUpperCase()) || "[]");
      if (Array.isArray(saved)) {
        saved.forEach((sbItem) => {
          const c = String(sbItem.tenant_code || "").toUpperCase();
          if (c && !state.branches.some((b) => String(b.tenant_code || "").toUpperCase() === c)) {
            state.branches.push(sbItem);
          }
        });
      }
    } catch (_) {}
    return state.branches;
  }

  async function fetchInvoicesForBranches(sb, codes) {
    state.statsByCode = {};
    if (!sb || !codes || !codes.length) return;
    try {
      const { data, error } = await sb
        .from("invoices")
        .select("store_code, total_weight_grams, total_making, grand_total, pay_iqd, pay_usd, created_at")
        .in("store_code", codes);

      if (error || !Array.isArray(data)) return;
      state.rawInvoices = data;
      data.forEach((inv) => {
        const c = String(inv.store_code || "");
        if (!state.statsByCode[c]) {
          state.statsByCode[c] = { payIqd: 0, payUsd: 0, weight: 0, making: 0, count: 0 };
        }
        state.statsByCode[c].payIqd += Number(inv.pay_iqd) || 0;
        state.statsByCode[c].payUsd += Number(inv.pay_usd) || 0;
        state.statsByCode[c].weight += Number(inv.total_weight_grams) || 0;
        state.statsByCode[c].making += Number(inv.total_making) || 0;
        state.statsByCode[c].count += 1;
      });
    } catch (e) {
      console.warn("ENKI MORE Central invoices fetch warning:", e);
    }
  }

  function switchToBranch(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return;
    const branch = (state.branches || []).find((b) => String(b.tenant_code || "").trim().toUpperCase() === clean) || null;
    const plan = (branch && branch.active_plan) ? String(branch.active_plan).trim().toLowerCase() : "";

    window.activeTenantCode = clean;
    if (typeof window.currentTenant !== "undefined") window.currentTenant = clean;

    try {
      localStorage.setItem("enkimor_last_branch", clean);
      localStorage.setItem("aramky_active_tenant", clean);
      ["localStorage", "sessionStorage"].forEach((stName) => {
        const st = window[stName];
        if (!st) return;
        const raw = st.getItem("aramky_subscriber_session_v28");
        if (raw) {
          try {
            const s = JSON.parse(raw);
            s.tenant_code = clean;
            s.tenantCode = clean;
            if (branch && branch.store_name) s.store_name = branch.store_name;
            if (plan) s.active_plan = plan;
            st.setItem("aramky_subscriber_session_v28", JSON.stringify(s));
          } catch (_) {}
        }
      });
    } catch (_) {}

    state.dropdownOpen = false;
    renderSwitcher();
    closeDashboard();

    if (typeof window.showToast === "function") {
      window.showToast(`جاري فتح الفرع: ${(branch && branch.store_name) || clean}`, "success");
    }
    try {
      window.tenantDb = null;
      localStorage.removeItem("aramky_cached_tenant_db");
      localStorage.removeItem("aramky_tenant_cache_" + (localStorage.getItem("enkimor_prev_branch") || ""));
      localStorage.setItem("enkimor_prev_branch", clean);
    } catch (_) {}
    setTimeout(() => { window.location.replace(window.location.pathname + "?branch=" + encodeURIComponent(clean)); }, 150);
  }

  function renderSwitcher() {
    let wrap = document.getElementById(SWITCHER_ID);
    const menuBtn = document.getElementById("header-menu-btn");
    if (!wrap) {
      if (!menuBtn || !menuBtn.parentElement) return;
      wrap = document.createElement("div");
      wrap.id = SWITCHER_ID;
      menuBtn.parentElement.insertBefore(wrap, menuBtn.nextSibling);
    }
    const activeCode = String(window.activeTenantCode || window.currentTenant || "").trim().toUpperCase();
    const activeBranch = state.branches.find((b) => String(b.tenant_code || "").toUpperCase() === activeCode);
    const activeLabel = (activeBranch && activeBranch.store_name) || (activeCode || "انكي مور سنترال");

    wrap.innerHTML = `
      <button type="button" class="ec-pill-btn" onclick="event.stopPropagation(); window.ENKI_CENTRAL.toggleDropdown();">
        <span class="ec-pill-dot"></span>
        <span>${esc(activeLabel)}</span>
        <span style="font-size:10px;opacity:.85;">▼</span>
      </button>
    `;

    // Mount dropdown directly on document.body so NO header overflow/transform can ever clip it
    let dd = document.getElementById("ec-dd-menu");
    if (!dd) {
      dd = document.createElement("div");
      dd.id = "ec-dd-menu";
      dd.className = "ec-dropdown";
      document.body.appendChild(dd);
    }
    dd.style.direction = t().dir;
    dd.classList.toggle("open", state.dropdownOpen);
    dd.innerHTML = `
      <div class="ec-dd-head">
        <span>${t().brand}</span>
        <button type="button" class="ec-close-btn" style="padding:2px 8px;font-size:10px;" onclick="event.stopPropagation(); window.ENKI_CENTRAL.toggleDropdown(false);">✕</button>
      </div>
      ${state.branches.length ? state.branches.map((b) => {
        const code = String(b.tenant_code || "").toUpperCase();
        const isAct = code === activeCode;
        return `
          <button type="button" class="ec-dd-item ${isAct ? "active" : ""}" onclick="window.ENKI_CENTRAL.switchBranch('${esc(code)}')">
            <div class="ec-dd-name">
              <span>${esc(b.store_name || code)}</span>
              ${isAct ? `<span class="ec-badge">${t().active}</span>` : ""}
            </div>
            <div class="ec-dd-meta">
              <span class="ec-badge">${esc(planLabel(b.active_plan))}</span>
              ${b.store_type ? `<span class="ec-badge" style="color:#E2E8F0;border-color:rgba(226,232,240,.25);">${esc(b.store_type)}</span>` : ""}
            </div>
          </button>
        `;
      }).join("") : `<div style="font-size:12px;color:#CBD5E1;padding:10px;text-align:center;">${t().noBranches}</div>`}
      <div class="ec-dd-actions">
        <button type="button" class="ec-act-btn primary" onclick="window.ENKI_CENTRAL.openDashboard()">${t().dashboardBtn}</button>
        <button type="button" class="ec-act-btn" onclick="window.ENKI_CENTRAL.openAddModal()">${t().addBranchBtn}</button>
      </div>
    `;
  }

  function ensureModals() {
    if (!document.getElementById(DASH_ID)) {
      const d = document.createElement("div");
      d.id = DASH_ID;
      document.body.appendChild(d);
    }
    if (!document.getElementById(ADD_MODAL_ID)) {
      const m = document.createElement("div");
      m.id = ADD_MODAL_ID;
      m.innerHTML = `
        <div class="ec-container" style="max-width:480px;padding-top:24px;">
          <div class="ec-topbar" style="flex-direction:column;align-items:stretch;gap:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h3 style="margin:0;color:#D4AF37;font-size:18px;font-weight:900;">إضافة وربط حساب محل جديد</h3>
              <button type="button" class="ec-close-btn" onclick="window.ENKI_CENTRAL.closeAddModal()">إغلاق ✕</button>
            </div>
            <div style="font-size:12px;color:#CBD5E1;line-height:1.6;">
              أدخل نفس بيانات تسجيل الدخول للمحل الثاني (كود المحل / الباركود، رقم الهاتف، وكلمة المرور) ليتم حفظه وربطه بحسابك والتبديل إليه بضغطة واحدة.
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <label style="font-size:12px;color:#CBD5E1;font-weight:700;">كود المحل / الباركود:</label>
              <input id="ec-join-code-input" class="ec-input" placeholder="مثال: STOR4404" autocomplete="off" />
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <label style="font-size:12px;color:#CBD5E1;font-weight:700;">رقم الهاتف:</label>
              <input id="ec-join-phone-input" type="tel" class="ec-input" placeholder="مثال: 0770xxxxxxx" autocomplete="tel" />
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <label style="font-size:12px;color:#CBD5E1;font-weight:700;">كلمة المرور:</label>
              <input id="ec-join-pass-input" type="password" class="ec-input" placeholder="••••••••" autocomplete="current-password" />
            </div>
            <button type="button" class="ec-enter-btn" onclick="window.ENKI_CENTRAL.joinBranchByCode()">ربط وحفظ الفرع بحسابي</button>
            <div id="ec-join-status" style="font-size:12px;color:#D4AF37;text-align:center;min-height:18px;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(m);
    }
  }

  function renderDashboard() {
    ensureModals();
    const el = document.getElementById(DASH_ID);
    el.style.direction = t().dir;

    let totalIqd = 0, totalUsd = 0, totalWeight = 0, totalMaking = 0, totalInvoices = 0;
    let totalStockQty = 0, totalStockWeight = 0;
    const karatTotals = {};

    const branchStock = {};
    state.branches.forEach((b) => {
      const s = state.statsByCode[b.tenant_code] || { payIqd: 0, payUsd: 0, weight: 0, making: 0, count: 0 };
      totalIqd += s.payIqd;
      totalUsd += s.payUsd;
      totalWeight += s.weight;
      totalMaking += s.making;
      totalInvoices += s.count;

      let bQty = 0, bW = 0;
      const inv = (b.payload && Array.isArray(b.payload.inventory)) ? b.payload.inventory : [];
      inv.forEach((it) => {
        if (!it) return;
        const q = Math.max(0, Number(it.qty) || 0);
        const w = Math.max(0, Number(it.weight) || 0);
        bQty += q;
        bW += w * (q || 1);
        const k = String(it.karat || "").replace(/[^0-9]/g, "");
        if (k && w > 0) {
          karatTotals[k] = (karatTotals[k] || 0) + (w * (q || 1));
        }
      });
      branchStock[b.tenant_code] = { qty: bQty, weight: bW };
      totalStockQty += bQty;
      totalStockWeight += bW;
    });

    const karatPills = Object.keys(karatTotals)
      .sort((a, b) => Number(b) - Number(a))
      .map((k) => `<span class="ec-badge" style="padding:5px 11px;font-size:12px;">${k}K • ${fmtNum(karatTotals[k], 2)} غ</span>`)
      .join("");

    el.innerHTML = `
      <div class="ec-container">
        <div class="ec-topbar">
          <div>
            <h2 class="ec-title">${t().brand}</h2>
            <div class="ec-sub">${t().subTitle(state.branches.length)}${state.lastUpdated ? ` • آخر تحديث: ${state.lastUpdated}` : ``}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${langSwitcherHtml()}
            <button type="button" class="ec-act-btn" onclick="window.ENKI_CENTRAL.openAddModal()">${t().addBranchBtn}</button>
            <button type="button" class="ec-act-btn" onclick="window.ENKI_CENTRAL.refresh()">${t().refreshBtn}</button>
            <button type="button" class="ec-close-btn" onclick="window.ENKI_CENTRAL.closeDashboard()">${t().closeBtn}</button>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:rgba(24,25,29,.88);border:1px solid rgba(212,175,55,.3);border-radius:14px;padding:10px 12px;">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${[
              ['today','اليوم'],
              ['yesterday','أمس'],
              ['week','الأسبوع'],
              ['month','الشهر'],
              ['all','الكل'],
            ].map(([k, lbl]) => `<button type="button" onclick="window.ENKI_CENTRAL.setPeriod('${k}')" style="border:1px solid ${state.period===k?'#D4AF37':'rgba(212,175,55,.28)'};background:${state.period===k?'linear-gradient(135deg,#E5C158,#C9A054)':'#121315'};color:${state.period===k?'#121315':'#CBD5E1'};border-radius:10px;padding:5px 11px;font-size:11px;font-weight:800;cursor:pointer;">${lbl}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="date" id="ec-date-from" dir="ltr" value="${state.dateFrom}" onchange="window.ENKI_CENTRAL.setDateRange()" style="background:#121315;color:#E2E8F0;border:1px solid rgba(212,175,55,.35);border-radius:9px;padding:4px 8px;font-size:11px;outline:none;" title="من تاريخ" />
            <input type="date" id="ec-date-to" dir="ltr" value="${state.dateTo}" onchange="window.ENKI_CENTRAL.setDateRange()" style="background:#121315;color:#E2E8F0;border:1px solid rgba(212,175,55,.35);border-radius:9px;padding:4px 8px;font-size:11px;outline:none;" title="إلى تاريخ" />
            <button type="button" onclick="window.ENKI_CENTRAL.shareWhatsApp()" style="background:rgba(16,185,129,.18);color:#34D399;border:1px solid rgba(16,185,129,.45);border-radius:10px;padding:5px 11px;font-size:11px;font-weight:800;cursor:pointer;">إرسال تقرير واتساب</button>
            <button type="button" onclick="window.ENKI_CENTRAL.printReport()" style="background:rgba(212,175,55,.15);color:#E5C158;border:1px solid rgba(212,175,55,.4);border-radius:10px;padding:5px 11px;font-size:11px;font-weight:800;cursor:pointer;">طباعة الجرد</button>
          </div>
        </div>

        <div class="ec-kpi-grid">
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiIqd}</div>
            <div class="ec-kpi-value emerald">${fmtNum(totalIqd)} د.ع</div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiUsd}</div>
            <div class="ec-kpi-value sky">$${fmtNum(totalUsd, 2)}</div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiWeight}</div>
            <div class="ec-kpi-value gold">${fmtNum(totalWeight, 2)} غ</div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiMaking}</div>
            <div class="ec-kpi-value gold">${fmtNum(totalMaking)} د.ع</div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiStock}</div>
            <div class="ec-kpi-value">${fmtNum(totalStockWeight, 2)} غ <span style="font-size:13px;color:#CBD5E1;">(${fmtNum(totalStockQty)} ${t().pieces})</span></div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label">${t().kpiInv}</div>
            <div class="ec-kpi-value">${fmtNum(totalInvoices)}</div>
          </div>
        </div>

        <div class="ec-kpi-card" style="gap:10px;">
          <div class="ec-kpi-label" style="color:#E5C158;font-size:13px;">${t().karatBreakdown}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${karatPills || `<span style="font-size:12px;color:#CBD5E1;">${t().noStock}</span>`}
          </div>
        </div>

        <div class="ec-kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));">
          <div class="ec-kpi-card">
            <div class="ec-kpi-label" style="color:#E5C158;">الدفع الإلكتروني (زين كاش / ماستر كارد)</div>
            <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#E2E8F0;">
              <div style="display:flex;justify-content:space-between;"><span>إجمالي الدفع الإلكتروني</span><strong style="color:#A78BFA;">${fmtNum(state.branches.reduce((a,b)=>a+((b.payload&&b.payload.electronicIqd)||0),0))} د.ع</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>معزول عن الكاش النقدي</span><strong style="color:#94A3B8;">✓</strong></div>
            </div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label" style="color:#E5C158;">ملخص الديون والذمم (معزول)</div>
            <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#E2E8F0;">
              <div style="display:flex;justify-content:space-between;"><span>دينار عراقي</span><strong style="color:#34D399;">${fmtNum(state.branches.reduce((a,b)=>a+((b.payload&&b.payload.debtIqd)||0),0))} د.ع</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>دولار أمريكي</span><strong style="color:#38BDF8;">$${fmtNum(state.branches.reduce((a,b)=>a+((b.payload&&b.payload.debtUsd)||0),0),2)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>وزن ذهب</span><strong style="color:#E5C158;">${fmtNum(state.branches.reduce((a,b)=>a+((b.payload&&b.payload.debtGoldWeight)||0),0),2)} غ</strong></div>
            </div>
          </div>
          <div class="ec-kpi-card">
            <div class="ec-kpi-label" style="color:#E5C158;">شراء الكسر مقابل المبيعات</div>
            <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#E2E8F0;">
              <div style="display:flex;justify-content:space-between;"><span>إجمالي وزن الكسر المشترى</span><strong style="color:#FBBF24;">${fmtNum(state.branches.reduce((a,b)=>{const sc=(b.payload&&(b.payload.scrapPurchases||b.payload.scrap))||[];return a+(Array.isArray(sc)?sc.reduce((x,y)=>x+(Number(y.weight)||0),0):0);},0),2)} غ</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>إجمالي الوزن المباع</span><strong style="color:#E5C158;">${fmtNum(totalWeight,2)} غ</strong></div>
            </div>
          </div>
        </div>

        <div style="font-size:15px;font-weight:900;color:#E5C158;margin-top:4px;">${t().branchCards}</div>
        <div class="ec-branch-grid">
          ${state.branches.map((b) => {
            const s = state.statsByCode[b.tenant_code] || { payIqd: 0, payUsd: 0, weight: 0, making: 0, count: 0 };
            const bs = branchStock[b.tenant_code] || { qty: 0, weight: 0 };
            return `
              <div class="ec-branch-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="font-size:16px;font-weight:900;color:#FFFFFF;">${esc(b.store_name || b.tenant_code)}</div>
                  <div style="display:flex;gap:6px;align-items:center;">${bs.qty > 0 && bs.qty <= 5 ? `<span class="ec-badge" style="background:rgba(245,158,11,.2);color:#FBBF24;border-color:rgba(245,158,11,.5);">تنبيه نقص</span>` : ``}<span class="ec-badge">${esc(trType(b.store_type))}</span></div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <span class="ec-badge">${esc(planLabel(b.active_plan))}</span>
                  <span class="ec-badge" style="color:#CBD5E1;">${esc(b.tenant_code)}</span>
                </div>
                <div class="ec-branch-row"><span>${t().cashIqd}</span><strong style="color:#34D399;">${fmtNum(s.payIqd)} د.ع</strong></div>
                <div class="ec-branch-row"><span>${t().cashUsd}</span><strong style="color:#38BDF8;">$${fmtNum(s.payUsd, 2)}</strong></div>
                <div class="ec-branch-row"><span>${t().goldWeight}</span><strong style="color:#E5C158;">${fmtNum(s.weight, 2)} غ</strong></div>
                <div class="ec-branch-row"><span>${t().makingLbl}</span><strong style="color:#E5C158;">${fmtNum(s.making)} د.ع</strong></div>
                <div class="ec-branch-row"><span>${t().stockLbl}</span><strong style="color:#F8FAFC;">${fmtNum(bs.weight, 2)} غ (${fmtNum(bs.qty)} ${t().pieces})</strong></div>
                <button type="button" class="ec-enter-btn" onclick="window.ENKI_CENTRAL.switchBranch('${esc(b.tenant_code)}')">${t().enterStore}</button>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  async function joinBranchByCode() {
    const code = String(document.getElementById("ec-join-code-input")?.value || "").trim().toUpperCase();
    const phone = String(document.getElementById("ec-join-phone-input")?.value || "").trim();
    const pass = String(document.getElementById("ec-join-pass-input")?.value || "").trim();
    const statusEl = document.getElementById("ec-join-status");

    if (!code || !phone || !pass) {
      if (statusEl) statusEl.textContent = "يرجى إدخال كود المحل ورقم الهاتف وكلمة المرور";
      return;
    }

    // Save linked branch locally so owner can switch immediately
    try {
      const key = "enkimor_linked_branches_" + String(localStorage.getItem("aramky_active_tenant") || window.currentTenant || window.activeTenantCode || "DEFAULT").trim().toUpperCase();
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      const exists = saved.find((b) => String(b.tenant_code || "").toUpperCase() === code);
      if (!exists) {
        saved.push({
          tenant_code: code,
          store_name: code,
          store_type: "فرع مربوط",
          active_plan: "mark",
          whatsapp_number: phone,
        });
        localStorage.setItem(key, JSON.stringify(saved));
      }
    } catch (_) {}

    const sb = getSb();
    if (sb && sb.auth && typeof sb.auth.getUser === "function") {
      try {
        const { data: uData } = await sb.auth.getUser();
        const userId = uData && uData.user ? uData.user.id : null;
        if (userId) {
          await sb.from("branch_members").insert({
            tenant_code: code,
            user_id: userId,
            role: "owner",
          });
        }
      } catch (_) {}
    }

    if (statusEl) statusEl.textContent = `تم حفظ وربط الفرع بنجاح: ${code}`;
    await refresh();
    setTimeout(() => closeAddModal(), 800);
  }

  function closeDashboard() {
    const el = document.getElementById(DASH_ID);
    if (el) el.classList.remove("open");
  }
  function closeAddModal() {
    const el = document.getElementById(ADD_MODAL_ID);
    if (el) el.classList.remove("open");
  }
  async function refresh() {
    await fetchOwnerBranches();
    renderSwitcher();
    const d = document.getElementById(DASH_ID);
    if (d && d.classList.contains("open")) renderDashboard();
  }

  window.ENKI_CENTRAL = {
    init: async function () {
      injectStyles();
      ensureModals();
      await fetchOwnerBranches();
      renderSwitcher();
    },
    toggleDropdown: function (force) {
      state.dropdownOpen = typeof force === "boolean" ? force : !state.dropdownOpen;
      renderSwitcher();
    },
    switchBranch: switchToBranch,
    openDashboard: async function () {
      state.dropdownOpen = false;
      renderSwitcher();
      await fetchOwnerBranches();
      renderDashboard();
      document.getElementById(DASH_ID)?.classList.add("open");
    },
    closeDashboard: closeDashboard,
    openAddModal: function () {
      state.dropdownOpen = false;
      renderSwitcher();
      ensureModals();
      document.getElementById(ADD_MODAL_ID)?.classList.add("open");
    },
    closeAddModal: closeAddModal,
    joinBranchByCode: joinBranchByCode,
    setLang: function (lang) {
      if (!I18N[lang]) return;
      try { localStorage.setItem("enkimor_central_lang", lang); } catch (_) {}
      renderSwitcher();
      const d = document.getElementById(DASH_ID);
      if (d) { d.style.direction = I18N[lang].dir; if (d.classList.contains("open")) renderDashboard(); }
    },
    setPeriod: function (p) {
      state.period = p || 'all';
      if (p !== 'custom') { state.dateFrom = ''; state.dateTo = ''; }
      renderDashboard();
    },
    setDateRange: function () {
      state.dateFrom = String((document.getElementById('ec-date-from') || {}).value || '');
      state.dateTo = String((document.getElementById('ec-date-to') || {}).value || '');
      if (state.dateFrom || state.dateTo) state.period = 'custom';
      renderDashboard();
    },
    shareWhatsApp: function () {
      let totalIqd = 0, totalUsd = 0, totalW = 0, totalM = 0;
      const lines = [`تقرير إنكيمور سنترال (${state.period})`, ''];
      state.branches.forEach((b) => {
        const s = state.statsByCode[b.tenant_code] || { payIqd: 0, payUsd: 0, weight: 0, making: 0 };
        totalIqd += s.payIqd; totalUsd += s.payUsd; totalW += s.weight; totalM += s.making;
        lines.push(`• ${b.store_name || b.tenant_code}: ${fmtNum(s.payIqd)} د.ع | $${fmtNum(s.payUsd,2)} | ${fmtNum(s.weight,2)} غ`);
      });
      lines.push('', `الإجمالي الكاش (دينار): ${fmtNum(totalIqd)} د.ع`);
      lines.push(`الإجمالي الكاش (دولار): $${fmtNum(totalUsd,2)}`);
      lines.push(`إجمالي الوزن المباع: ${fmtNum(totalW,2)} غ`);
      lines.push(`إجمالي المصنعية: ${fmtNum(totalM)} د.ع`);
      window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank');
    },
    printReport: function () { window.print(); },
    refresh: refresh,
  };

  document.addEventListener("click", (e) => {
    if (!state.dropdownOpen) return;
    const wrap = document.getElementById(SWITCHER_ID);
    const dd = document.getElementById('ec-dd-menu');
    if (wrap && !wrap.contains(e.target) && (!dd || !dd.contains(e.target))) {
      state.dropdownOpen = false;
      renderSwitcher();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(() => window.ENKI_CENTRAL.init(), 400));
  } else {
    setTimeout(() => window.ENKI_CENTRAL.init(), 400);
  }
})();
