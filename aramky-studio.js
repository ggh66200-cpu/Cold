/* === FILE: aramky-studio.js === */
(function (global) {
  'use strict';

  const CORE = global.ARAMKY_CORE;
  let scaleConnectedWeight = 0;
  let scaleSerialPort = null;
  let scaleSerialReader = null;
  let currentGlbModelUrl = '';
  let barcodeStream = null;
  let barcodeScanTimer = null;
  let barcodeTargetMode = 'inventory';

  const sharedState = {
    weight: 0,
    karat: '21',
    barcode: '',
    priceIqd: 0,
    priceUsd: 0,
    source: 'system',
    itemName: '',
    studioActive: false,
    docUrl: '',
    model3dUrl: '',
    compensationIqd: 0,
    toolsStatus: {
      scale: true,
      barcodeQrk: true,
      mediaGlb: true,
      customerDisplay: true
    }
  };

  function getActivePlan() {
    if (!CORE) return 'mark';
    if (typeof global.getCurrentActivePlan === 'function') {
      return CORE.normalizePlanType(global.getCurrentActivePlan());
    }
    const td = global.tenantData || {};
    return CORE.normalizePlanType(td.active_plan || (td.meta && td.meta.activeMode) || 'mark');
  }

  function isStudioEnabled() {
    return getActivePlan() === 'studio';
  }

  function setPlanMode(plan) {
    const clean = CORE && typeof CORE.normalizePlanType === 'function'
      ? CORE.normalizePlanType(plan)
      : (plan === 'studio' ? 'studio' : 'mark');
    sharedState.studioActive = (clean === 'studio');
    if (!sharedState.studioActive) {
      stopCameraScanner();
    }
    if (global.tenantData) {
      global.tenantData.active_plan = clean;
      if (typeof global.persistTenantData === 'function') {
        global.persistTenantData(true);
      }
    }
    renderStudioToolbox();
    if (typeof global.renderAll === 'function') {
      global.renderAll();
    }
  }

  function getStoreWhatsappNumber() {
    if (!CORE) return '';
    const td = global.tenantData || {};
    const raw =
      (td.storeSettings && td.storeSettings.phone) ||
      (td.meta && (td.meta.whatsapp_number || td.meta.phone)) ||
      CORE.extractWhatsappNumber(td) ||
      CORE.extractWhatsappNumber(td.store) ||
      '';
    return raw ? CORE.normalizeWhatsappNumber(raw) : '';
  }

  function encryptUserToken(rawCode) {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return 'aramky-user';
    if (CORE && typeof CORE.encodeCatalogRef === 'function') {
      return CORE.encodeCatalogRef(clean);
    }
    try {
      const hex = Array.from(new TextEncoder().encode(`ARAMKY:${clean}`))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      return `aramky-u-${hex}`;
    } catch (_) {
      return `aramky-${clean}`;
    }
  }

  function getAramkyBaseDomain() {
    const cfg = CORE && typeof CORE.getCloudConfig === 'function' ? CORE.getCloudConfig() : {};
    const customDomain = String(
      (cfg && (cfg.aramkyDomain || cfg.customDomain)) ||
      global.ARAMKY_CUSTOM_DOMAIN ||
      'aramky.com'
    ).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return customDomain || 'aramky.com';
  }

  function isRenderOrLocalHost(hostname) {
    const h = String(hostname || '').trim().toLowerCase();
    return !h || h.endsWith('.onrender.com') || h === 'localhost' || h === '127.0.0.1';
  }

  function buildStorefrontLinkWithAramky(tenantCode, viewVariant) {
    const code = String(
      tenantCode ||
      global.activeTenantCode ||
      (CORE && CORE.getActiveSubscriberSession && CORE.getActiveSubscriberSession()) ||
      ''
    ).trim().toUpperCase();
    const encryptedUser = encryptUserToken(code);
    const domain = getAramkyBaseDomain();
    const modeTag = String(viewVariant || (isStudioEnabled() ? '3d' : 'mark')).trim().toLowerCase() === '3d'
      ? '3d'
      : 'mark';

    if (
      global.location &&
      /^https?:/i.test(global.location.protocol) &&
      global.location.origin
    ) {
      return `${global.location.origin}/ARAMKY/${modeTag}/${encodeURIComponent(encryptedUser)}`;
    }

    return `https://${domain}/ARAMKY/${modeTag}/${encodeURIComponent(encryptedUser)}`;
  }

  function buildItemWhatsappLink(item, priceIqd, priceUsd, viewVariant) {
    const waNumber = getStoreWhatsappNumber();
    if (!CORE || !waNumber) return '';
    const safeItem = item || {};
    const iqdVal = Number(priceIqd || 0);
    const usdVal = Number(priceUsd || 0);
    const iqdTxt = `${iqdVal.toLocaleString('en-US')} د.ع`;
    const usdTxt = `$${Number.isInteger(usdVal) ? usdVal.toLocaleString('en-US') : usdVal.toFixed(2)}`;
    const condLabel = CORE.normalizeGoldCondition(safeItem.condition) === 'used' ? 'مستعمل' : 'جديد';
    const nextSeq = typeof CORE.peekNextSequentialBarcode === 'function'
      ? CORE.peekNextSequentialBarcode('QRK', global.activeTenantCode)
      : 'QRK-000001';
    const resolvedVariant = viewVariant || (safeItem.model_3d_url ? '3d' : 'mark');
    const linkUrl = buildStorefrontLinkWithAramky(undefined, resolvedVariant);
    return CORE.buildStoreWhatsappUrl(waNumber, {
      name: `${safeItem.name || 'قطعة ذهب'} (${condLabel})`,
      code: safeItem.barcode_id || safeItem.code || safeItem.id || nextSeq,
      karat: safeItem.karat ? `عيار ${safeItem.karat}` : 'عيار 21',
      weight: safeItem.weight !== undefined && safeItem.weight !== '' ? safeItem.weight : '0',
      priceLabel: `${iqdTxt} (${usdTxt})`,
      url: linkUrl
    });
  }

  function syncSharedValues(patch = {}, source = 'sync') {
    sharedState.studioActive = isStudioEnabled();
    if (patch.weight !== undefined && patch.weight !== null && !Number.isNaN(Number(patch.weight))) {
      sharedState.weight = Number(patch.weight);
    }
    if (patch.karat !== undefined && patch.karat !== null && String(patch.karat).trim() !== '') {
      sharedState.karat = String(patch.karat).trim();
    }
    if (patch.barcode !== undefined && patch.barcode !== null) {
      sharedState.barcode = String(patch.barcode).trim();
    }
    if (patch.priceIqd !== undefined && patch.priceIqd !== null && !Number.isNaN(Number(patch.priceIqd))) {
      sharedState.priceIqd = Math.round(Number(patch.priceIqd));
    }
    if (patch.priceUsd !== undefined && patch.priceUsd !== null && !Number.isNaN(Number(patch.priceUsd))) {
      sharedState.priceUsd = Number(Number(patch.priceUsd).toFixed(2));
    }
    if (patch.itemName !== undefined && patch.itemName !== null) {
      sharedState.itemName = String(patch.itemName);
    }
    if (patch.docUrl !== undefined && patch.docUrl !== null) {
      sharedState.docUrl = String(patch.docUrl);
    }
    if (patch.model3dUrl !== undefined && patch.model3dUrl !== null) {
      sharedState.model3dUrl = String(patch.model3dUrl);
    }
    if (patch.compensationIqd !== undefined && patch.compensationIqd !== null && !Number.isNaN(Number(patch.compensationIqd))) {
      sharedState.compensationIqd = Math.round(Number(patch.compensationIqd));
    }
    if (patch.toolsStatus && typeof patch.toolsStatus === 'object') {
      sharedState.toolsStatus = Object.assign({}, sharedState.toolsStatus, patch.toolsStatus);
    }
    sharedState.source = source || sharedState.source || 'sync';

    if (global.document) {
      const barcodeInp = global.document.getElementById('studio-barcode-id');
      if (barcodeInp && patch.barcode !== undefined && barcodeInp.value !== sharedState.barcode) {
        barcodeInp.value = sharedState.barcode;
      }
      const cName = global.document.getElementById('cdisp-name');
      const cWeight = global.document.getElementById('cdisp-weight');
      const cKarat = global.document.getElementById('cdisp-karat');
      const cIqd = global.document.getElementById('cdisp-iqd');
      const cUsd = global.document.getElementById('cdisp-usd');
      if (cName && sharedState.itemName) cName.textContent = sharedState.itemName;
      if (cWeight && sharedState.weight > 0) cWeight.textContent = `${sharedState.weight} غ`;
      if (cKarat && sharedState.karat) cKarat.textContent = `عيار ${sharedState.karat}`;
      if (cIqd && sharedState.priceIqd >= 0) cIqd.textContent = `${sharedState.priceIqd.toLocaleString('en-US')} د.ع`;
      if (cUsd && sharedState.priceUsd >= 0) cUsd.textContent = `$${Number.isInteger(sharedState.priceUsd) ? sharedState.priceUsd.toLocaleString('en-US') : sharedState.priceUsd.toFixed(2)}`;
    }
    return Object.assign({}, sharedState);
  }

  function getSharedValues() {
    return Object.assign({}, sharedState, { studioActive: isStudioEnabled() });
  }

  function ensureStudioViewerModal() {
    if (!global.document || global.document.getElementById('studio-3d-viewer-modal')) return;
    const modal = global.document.createElement('div');
    modal.id = 'studio-3d-viewer-modal';
    modal.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[340] flex items-center justify-center hidden p-3 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-gold/50 rounded-3xl w-full max-w-2xl p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base font-black text-gold"><i class="fa-solid fa-cube"></i> معاينة المجسم ثلاثي الأبعاد (.GLB)</h3>
            <p id="studio-glb-title" class="text-[11px] text-slate-400 font-mono">--</p>
          </div>
          <button type="button" onclick="window.ARAMKY_STUDIO.close3dViewer()" class="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">إغلاق ✕</button>
        </div>
        <div id="studio-glb-stage" class="bg-slate-950 border border-gold/30 rounded-2xl p-4 min-h-[260px] flex flex-col items-center justify-center text-center space-y-3"></div>
      </div>
    `;
    global.document.body.appendChild(modal);
  }


  function openInteractive3dShowcase(imagesList, title, glbUrl) {
    if (glbUrl) {
      open3dViewer(glbUrl, title);
      return;
    }
    const imgs = (Array.isArray(imagesList) ? imagesList : [imagesList]).filter(Boolean);
    if (!imgs.length || !global.document) return;
    ensureStudioViewerModal();
    const modal = global.document.getElementById('studio-3d-viewer-modal');
    const stage = global.document.getElementById('studio-glb-stage');
    const titleEl = global.document.getElementById('studio-glb-title');
    if (titleEl) titleEl.textContent = (title || 'عرض ثلاثي الأبعاد') + ' • 3D Studio';

    if (stage) {
      stage.innerHTML = `
        <div id="studio-3d-touch-box" style="perspective:950px;touch-action:none;user-select:none;" class="w-full h-[320px] sm:h-[360px] rounded-2xl bg-[radial-gradient(circle_at_center,#1e293b_0%,#050811_100%)] border border-gold/40 flex items-center justify-center overflow-hidden relative cursor-grab active:cursor-grabbing">
          <div id="studio-3d-card" style="transform-style:preserve-3d;transition:transform 0.08s ease-out;" class="relative flex items-center justify-center w-64 h-64 sm:w-72 sm:h-72">
            <img id="studio-3d-img" src="${imgs[0]}" alt="3D Preview" class="w-full h-full object-contain rounded-2xl drop-shadow-[0_20px_35px_rgba(212,175,55,0.35)] pointer-events-none select-none">
          </div>
          <div class="absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[11px] text-amber-200/90 bg-black/60 px-3 py-1.5 rounded-xl pointer-events-none">
            <span><i class="fa-solid fa-hand-pointer text-gold"></i> اسحب بإصبعك لتدوير القطعة 3D</span>
            <span id="studio-3d-angle-label" class="font-mono text-gold">0°</span>
          </div>
        </div>
        ${imgs.length > 1 ? `<div class="flex items-center justify-center gap-2 pt-1">${imgs.map((src, i) => `<button type="button" data-3d-idx="${i}" class="studio-3d-thumb w-11 h-11 rounded-xl overflow-hidden border ${i === 0 ? 'border-gold' : 'border-slate-700'} bg-darkbg cursor-pointer"><img src="${src}" class="w-full h-full object-cover"></button>`).join('')}</div>` : ''}
      `;

      const box = stage.querySelector('#studio-3d-touch-box');
      const card = stage.querySelector('#studio-3d-card');
      const imgEl = stage.querySelector('#studio-3d-img');
      const angleLbl = stage.querySelector('#studio-3d-angle-label');
      let rotX = 0, rotY = 0, dragging = false, startX = 0, startY = 0, curIdx = 0;

      const updateTransform = () => {
        if (card) card.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.03)`;
        if (angleLbl) angleLbl.textContent = `${Math.round(rotY)}°`;
        if (imgs.length > 1 && imgEl) {
          const norm = ((Math.round(rotY / 35) % imgs.length) + imgs.length) % imgs.length;
          if (norm !== curIdx) {
            curIdx = norm;
            imgEl.src = imgs[curIdx];
          }
        }
      };

      if (box) {
        box.addEventListener('pointerdown', (e) => {
          dragging = true;
          startX = e.clientX;
          startY = e.clientY;
          box.setPointerCapture(e.pointerId);
        });
        box.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          startX = e.clientX;
          startY = e.clientY;
          rotY += dx * 0.6;
          rotX = Math.max(-28, Math.min(28, rotX - dy * 0.4));
          updateTransform();
        });
        const stopDrag = () => { dragging = false; };
        box.addEventListener('pointerup', stopDrag);
        box.addEventListener('pointercancel', stopDrag);
      }

      stage.querySelectorAll('.studio-3d-thumb').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-3d-idx')) || 0;
          curIdx = idx;
          if (imgEl) imgEl.src = imgs[idx];
        });
      });
    }
    if (modal) modal.classList.remove('hidden');
  }

  function open3dViewer(url, title) {
    if (!url || !global.document) return;
    currentGlbModelUrl = String(url).trim();
    syncSharedValues({ model3dUrl: currentGlbModelUrl, itemName: title || sharedState.itemName }, 'glb_viewer');
    ensureStudioViewerModal();
    const modal = global.document.getElementById('studio-3d-viewer-modal');
    const stage = global.document.getElementById('studio-glb-stage');
    const titleEl = global.document.getElementById('studio-glb-title');
    if (titleEl) titleEl.textContent = title || currentGlbModelUrl;

    const renderModelTag = () => {
      if (!stage) return;
      const safeAlt = String(title || '3D Gold Model').replace(/"/g, '&quot;');
      stage.innerHTML = `
        <model-viewer src="${currentGlbModelUrl}" alt="${safeAlt}" auto-rotate rotation-per-second="20deg" camera-controls touch-action="pan-y" shadow-intensity="1" exposure="1.1" style="width:100%;height:340px;background:radial-gradient(circle at center,#161f32 0%,#070a12 100%);border-radius:16px;"></model-viewer>
        <div class="flex flex-wrap items-center justify-center gap-3">
          <span class="text-[11px] text-slate-400">اسحب للتدوير أو قرّب باللمس / الماوس</span>
          <a href="${currentGlbModelUrl}" target="_blank" rel="noopener noreferrer" class="text-xs text-gold underline font-mono">فتح ملف .GLB مباشرة</a>
        </div>
      `;
    };

    const ensureModelViewerScript = () => {
      if (global.customElements && global.customElements.get('model-viewer')) return Promise.resolve();
      if (global.__aramkyMvPromise) return global.__aramkyMvPromise;
      global.__aramkyMvPromise = new Promise((resolve, reject) => {
        const sc = global.document.createElement('script');
        sc.type = 'module';
        sc.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js';
        sc.onload = () => resolve();
        sc.onerror = (e) => reject(e);
        global.document.head.appendChild(sc);
      });
      return global.__aramkyMvPromise;
    };
    const hasModelViewer = Boolean(global.customElements && global.customElements.get('model-viewer'));
    if (!hasModelViewer) ensureModelViewerScript().catch(() => {});
    if (hasModelViewer) {
      renderModelTag();
    } else if (global.customElements && typeof global.customElements.whenDefined === 'function') {
      if (stage) {
        stage.innerHTML = '<div class="text-xs text-gold py-10">جاري تحميل عارض المجسم ثلاثي الأبعاد...</div>';
      }
      let settled = false;
      global.customElements.whenDefined('model-viewer').then(() => {
        if (!settled) { settled = true; renderModelTag(); }
      }).catch(() => {});
      setTimeout(() => {
        if (!settled) {
          settled = true;
          if (global.customElements.get('model-viewer')) {
            renderModelTag();
          } else if (stage) {
            stage.innerHTML = `
              <div class="w-16 h-16 rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-2xl text-gold"><i class="fa-solid fa-cube"></i></div>
              <p class="text-xs text-slate-200 font-bold">ملف المجسم ثلاثي الأبعاد جاهز</p>
              <a href="${currentGlbModelUrl}" target="_blank" rel="noopener noreferrer" class="bg-gold text-darkbg font-black px-4 py-2 rounded-xl text-xs">تحميل / معاينة ملف .GLB</a>
            `;
          }
        }
      }, 2500);
    }
    if (modal) modal.classList.remove('hidden');
  }

  function close3dViewer() {
    const modal = global.document && global.document.getElementById('studio-3d-viewer-modal');
    if (modal) modal.classList.add('hidden');
  }

  async function connectElectronicScale() {
    if (!isStudioEnabled()) {
      if (typeof global.showToast === 'function') {
        global.showToast('الميزان الإلكتروني متاح حصراً في وضع Studio', 'warning');
      }
      return;
    }
    if (!global.navigator || !global.navigator.serial) {
      const manualWeight = global.prompt ? global.prompt('أدخل وزن الميزان الإلكتروني بالغرام (مثال: 12.45):', String(scaleConnectedWeight || '')) : '';
      if (manualWeight !== null && manualWeight.trim() !== '') {
        applyScaleWeight(parseFloat(manualWeight));
      }
      return;
    }

    try {
      if (!scaleSerialPort) {
        scaleSerialPort = await global.navigator.serial.requestPort();
        await scaleSerialPort.open({ baudRate: 9600 });
      }
      if (scaleSerialPort.readable && !scaleSerialReader) {
        const decoder = new TextDecoderStream();
        scaleSerialPort.readable.pipeTo(decoder.writable).catch(() => {});
        scaleSerialReader = decoder.readable.getReader();
        readScaleLoop().catch(() => {});
      }
      if (typeof global.showToast === 'function') global.showToast('تم الاتصال بالميزان الإلكتروني', 'success');
    } catch (_) {
      if (typeof global.showToast === 'function') global.showToast('تعذر الاتصال بالميزان، يمكنك إدخال الوزن يدوياً', 'warning');
    }
  }

  async function readScaleLoop() {
    while (scaleSerialReader) {
      const { value, done } = await scaleSerialReader.read();
      if (done) break;
      if (value) {
        const match = String(value).match(/(\d+(?:\.\d+)?)/);
        if (match) applyScaleWeight(parseFloat(match[1]));
      }
    }
  }

  function applyScaleWeight(weightGrams) {
    const w = Number(weightGrams);
    if (Number.isNaN(w) || w <= 0) return;
    scaleConnectedWeight = Number(w.toFixed(3));
    syncSharedValues({ weight: scaleConnectedWeight }, 'scale');
    if (!global.document) return;
    const invWeight = global.document.getElementById('inv-weight');
    const calcWeight = global.document.getElementById('calc-weight');
    const scrapWeight = global.document.getElementById('scrap-weight');
    const readBadge = global.document.getElementById('studio-scale-live-readout');
    if (invWeight) invWeight.value = String(scaleConnectedWeight);
    if (calcWeight) {
      calcWeight.value = String(scaleConnectedWeight);
      if (typeof global.calcSmartGold === 'function') global.calcSmartGold();
    }
    if (scrapWeight) {
      scrapWeight.value = String(scaleConnectedWeight);
      if (typeof global.updateScrapPreview === 'function') global.updateScrapPreview();
    }
    if (readBadge) {
      readBadge.textContent = `${scaleConnectedWeight} غ`;
    }
    if (typeof global.updateCustomerDisplayScreen === 'function') {
      global.updateCustomerDisplayScreen();
    }
    if (typeof global.showToast === 'function') {
      global.showToast(`قراءة الميزان: ${scaleConnectedWeight} غرام`, 'success');
    }
  }

  function ensureBarcodeCameraModal() {
    if (!global.document || global.document.getElementById('studio-camera-barcode-modal')) return;
    const modal = global.document.createElement('div');
    modal.id = 'studio-camera-barcode-modal';
    modal.className = 'fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[350] flex items-center justify-center hidden p-3 sm:p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-gold/50 rounded-3xl w-full max-w-lg p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base font-black text-gold"><i class="fa-solid fa-camera"></i> مسح الباركود بالكاميرا (Studio فقط)</h3>
            <p class="text-[11px] text-slate-400">متاح حصراً في وضع Studio</p>
          </div>
          <button type="button" onclick="window.ARAMKY_STUDIO.stopCameraScanner()" class="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer">إغلاق ✕</button>
        </div>

        <div class="space-y-1.5">
          <span class="text-[11px] font-bold text-slate-300 block">اختيار الكاميرا:</span>
          <div id="studio-camera-device-list" class="flex flex-wrap gap-1.5">
            <button type="button" onclick="window.ARAMKY_STUDIO.switchCameraDevice('')" class="bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer">الكاميرا الافتراضية</button>
          </div>
        </div>

        <div class="relative rounded-2xl overflow-hidden bg-black border border-gold/30 aspect-video flex items-center justify-center">
          <video id="studio-camera-video" autoplay playsinline muted class="w-full h-full object-cover"></video>
          <div id="studio-camera-status" class="text-xs text-slate-300 p-4 text-center">جاري تشغيل الكاميرا...</div>
        </div>

        <div class="flex items-center gap-2">
          <input id="studio-camera-manual-code" type="text" placeholder="أدخل أو امسح رمز الباركود (مثال: QRK-000001)..." class="flex-1 bg-slate-950 border border-slate-700 focus:border-gold rounded-xl px-3 py-2 text-xs font-mono text-white outline-none" />
          <button type="button" onclick="window.ARAMKY_STUDIO.submitManualOrDetectedCode()" class="bg-emerald-500 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs shrink-0 cursor-pointer">
            اعتماد الرمز
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="window.ARAMKY_STUDIO.captureSnapshotToDoc()" class="bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black px-3.5 py-2 rounded-xl text-xs cursor-pointer">
            <i class="fa-solid fa-image"></i> التقاط صورة توثيق
          </button>
          <button type="button" onclick="window.ARAMKY_STUDIO.generateManualBarcode()" class="gold-gradient text-darkbg font-black px-3.5 py-2 rounded-xl text-xs cursor-pointer">
            <i class="fa-solid fa-barcode"></i> توليد تسلسلي QRK
          </button>
        </div>
      </div>
    `;
    global.document.body.appendChild(modal);
  }

  function applyScannedBarcodeValue(rawCode) {
    if (!isStudioEnabled()) {
      stopCameraScanner();
      return;
    }
    const cleanCode = String(rawCode || '').trim();
    if (!cleanCode || !global.document) return;
    syncSharedValues({ barcode: cleanCode }, barcodeTargetMode === 'pos' ? 'pos_barcode_camera' : 'barcode_camera');

    if (barcodeTargetMode === 'pos') {
      const posInp = global.document.getElementById('pos-barcode-scan-input');
      if (posInp) posInp.value = cleanCode;
      if (typeof global.lookupAndAddBarcodeToCart === 'function') {
        global.lookupAndAddBarcodeToCart(cleanCode);
      } else if (typeof global.showToast === 'function') {
        global.showToast(`تم قراءة الباركود: ${cleanCode}`, 'success');
      }
    } else {
      const invInp = global.document.getElementById('studio-barcode-id');
      if (invInp) {
        invInp.value = cleanCode;
        invInp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (typeof global.showToast === 'function') {
        global.showToast(`تم مسح الباركود: ${cleanCode}`, 'success');
      }
    }
    stopCameraScanner();
  }

  function submitManualOrDetectedCode() {
    if (!isStudioEnabled() || !global.document) return;
    const modalInp = global.document.getElementById('studio-camera-manual-code');
    const code = (modalInp && modalInp.value.trim()) || '';
    if (!code) {
      generateManualBarcode();
      return;
    }
    applyScannedBarcodeValue(code);
  }

  function generateManualBarcode() {
    if (!isStudioEnabled() || !global.document) return;
    const inp = global.document.getElementById('studio-barcode-id');
    const modalInp = global.document.getElementById('studio-camera-manual-code');
    const typed = ((modalInp && modalInp.value.trim()) || (inp && inp.value.trim()) || '');
    const code = typed || (CORE && typeof CORE.getNextSequentialBarcode === 'function'
      ? CORE.getNextSequentialBarcode('QRK', global.activeTenantCode)
      : 'QRK-000001');
    applyScannedBarcodeValue(code);
  }

  function captureSnapshotToDoc() {
    if (!isStudioEnabled() || !global.document) return;
    const video = global.document.getElementById('studio-camera-video');
    const docInput = global.document.getElementById('studio-doc-image');
    if (!video || !video.videoWidth || !video.videoHeight) {
      if (docInput) docInput.click();
      return;
    }
    try {
      const canvas = global.document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      if (docInput) {
        docInput.dataset.capturedDataUrl = dataUrl;
      }
      syncSharedValues({ docUrl: dataUrl }, 'camera_doc');
      if (typeof global.showToast === 'function') {
        global.showToast('تم التقاط صورة التوثيق بنجاح', 'success');
      }
    } catch (_) {
      if (docInput) docInput.click();
    }
  }

  function stopCameraScanner() {
    if (barcodeScanTimer) {
      clearInterval(barcodeScanTimer);
      barcodeScanTimer = null;
    }
    if (barcodeStream && barcodeStream.getTracks) {
      barcodeStream.getTracks().forEach(t => {
        try { t.stop(); } catch (_) {}
      });
      barcodeStream = null;
    }
    const modal = global.document && global.document.getElementById('studio-camera-barcode-modal');
    if (modal) modal.classList.add('hidden');
  }

  async function populateCameraDeviceList(activeDeviceId = '') {
    if (!global.document || !global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.enumerateDevices) {
      return;
    }
    const listContainer = global.document.getElementById('studio-camera-device-list');
    if (!listContainer) return;
    try {
      const devices = await global.navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter(d => d && d.kind === 'videoinput');
      if (!cams.length) return;
      listContainer.innerHTML = cams.map((cam, i) => {
        const label = cam.label || (i === 0 ? 'كاميرا الجهاز' : `كاميرا #${i + 1}`);
        const isActive = activeDeviceId && cam.deviceId === activeDeviceId;
        const cls = isActive
          ? 'bg-gold text-darkbg font-black px-3 py-1.5 rounded-xl text-[11px] cursor-pointer'
          : 'bg-slate-950 text-amber-200 border border-gold/40 font-bold px-3 py-1.5 rounded-xl text-[11px] cursor-pointer';
        return `<button type="button" onclick="window.ARAMKY_STUDIO.switchCameraDevice('${String(cam.deviceId || '').replace(/'/g, "\\'")}')" class="${cls}">${String(label).replace(/</g, '&lt;')}</button>`;
      }).join('');
    } catch (_) {}
  }

  async function startCameraWithConstraints(videoConstraints) {
    if (!isStudioEnabled()) return false;
    if (!global.document || !global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) {
      return false;
    }
    const video = global.document.getElementById('studio-camera-video');
    const statusEl = global.document.getElementById('studio-camera-status');

    if (barcodeStream && barcodeStream.getTracks) {
      barcodeStream.getTracks().forEach(t => {
        try { t.stop(); } catch (_) {}
      });
      barcodeStream = null;
    }
    if (barcodeScanTimer) {
      clearInterval(barcodeScanTimer);
      barcodeScanTimer = null;
    }

    try {
      barcodeStream = await global.navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false
      });
      if (video) {
        video.srcObject = barcodeStream;
        await video.play().catch(() => {});
      }
      if (statusEl) statusEl.classList.add('hidden');

      const trackSettings = barcodeStream.getVideoTracks && barcodeStream.getVideoTracks()[0] && barcodeStream.getVideoTracks()[0].getSettings
        ? barcodeStream.getVideoTracks()[0].getSettings()
        : {};
      await populateCameraDeviceList(trackSettings.deviceId || '');

      if ('BarcodeDetector' in global) {
        const detector = new global.BarcodeDetector();
        barcodeScanTimer = setInterval(async () => {
          if (!isStudioEnabled() || !video || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              applyScannedBarcodeValue(String(codes[0].rawValue).trim());
            }
          } catch (_) {}
        }, 400);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function switchCameraDevice(deviceId) {
    if (!isStudioEnabled()) {
      stopCameraScanner();
      return;
    }
    const statusEl = global.document && global.document.getElementById('studio-camera-status');
    if (statusEl) {
      statusEl.classList.remove('hidden');
      statusEl.textContent = 'جاري التبديل إلى الكاميرا المختارة...';
    }
    const constraints = deviceId
      ? { deviceId: { exact: deviceId } }
      : { facingMode: { ideal: 'environment' } };
    const ok = await startCameraWithConstraints(constraints);
    if (!ok && deviceId) {
      await startCameraWithConstraints({ deviceId });
    }
  }

  async function openCameraScanner(targetMode = 'inventory') {
    if (!isStudioEnabled()) {
      if (typeof global.showToast === 'function') {
        global.showToast('الكاميرا والماسح متاحان حصراً في وضع Studio', 'warning');
      }
      return;
    }
    barcodeTargetMode = targetMode === 'pos' ? 'pos' : 'inventory';
    if (!global.document) return;
    ensureBarcodeCameraModal();
    const modal = global.document.getElementById('studio-camera-barcode-modal');
    const statusEl = global.document.getElementById('studio-camera-status');
    const manualInp = global.document.getElementById('studio-camera-manual-code');

    if (manualInp) {
      const existingVal = barcodeTargetMode === 'pos'
        ? (global.document.getElementById('pos-barcode-scan-input')?.value || '')
        : (global.document.getElementById('studio-barcode-id')?.value || '');
      manualInp.value = existingVal;
    }
    if (statusEl) {
      statusEl.classList.remove('hidden');
      statusEl.textContent = 'جاري طلب إذن وتشغيل الكاميرا...';
    }
    if (modal) modal.classList.remove('hidden');

    let started = await startCameraWithConstraints({ facingMode: { ideal: 'environment' } });
    if (!started) {
      started = await startCameraWithConstraints(true);
    }
    if (!started && statusEl) {
      statusEl.classList.remove('hidden');
      statusEl.textContent = 'الكاميرا غير متاحة أو لم يُمنح الإذن بعد؛ يمكنك إدخال الرمز يدوياً أو توليد QRK.';
    }
  }

  async function scanBarcodeIntoInventory() {
    await openCameraScanner('inventory');
  }

  async function scanBarcodeForPosCart() {
    await openCameraScanner('pos');
  }

  async function captureOrUploadStudioAssets(tenantCode) {
    const docInput = global.document && global.document.getElementById('studio-doc-image');
    const glbInput = global.document && global.document.getElementById('studio-glb-file');
    const barcodeInp = global.document && global.document.getElementById('studio-barcode-id');

    let barcode_id = barcodeInp ? String(barcodeInp.value || '').trim() : '';
    if (!barcode_id && CORE && typeof CORE.getNextSequentialBarcode === 'function') {
      barcode_id = CORE.getNextSequentialBarcode('QRK', tenantCode);
    }
    let doc_image_url = '';
    let model_3d_url = '';

    if (docInput && docInput.files && docInput.files[0]) {
      const upDoc = await CORE.uploadAssetToStudioBucket(docInput.files[0], tenantCode, 'doc');
      if (upDoc && upDoc.ok) doc_image_url = upDoc.url;
    } else if (docInput && docInput.dataset && docInput.dataset.capturedDataUrl) {
      const upSnap = await CORE.uploadAssetToStudioBucket(docInput.dataset.capturedDataUrl, tenantCode, 'doc');
      if (upSnap && upSnap.ok) doc_image_url = upSnap.url;
      delete docInput.dataset.capturedDataUrl;
    }

    if (glbInput && glbInput.files && glbInput.files[0]) {
      const upGlb = await CORE.uploadAssetToStudioBucket(glbInput.files[0], tenantCode, 'glb');
      if (upGlb && upGlb.ok) model_3d_url = upGlb.url;
    }

    syncSharedValues({
      barcode: barcode_id || sharedState.barcode,
      docUrl: doc_image_url || sharedState.docUrl,
      model3dUrl: model_3d_url || sharedState.model3dUrl
    }, 'studio_upload');

    return {
      barcode_id,
      doc_image_url,
      model_3d_url
    };
  }

  function clearStudioFormInputs() {
    if (!global.document) return;
    const b = global.document.getElementById('studio-barcode-id');
    const d = global.document.getElementById('studio-doc-image');
    const g = global.document.getElementById('studio-glb-file');
    if (b) b.value = '';
    if (d) {
      d.value = '';
      if (d.dataset && d.dataset.capturedDataUrl) delete d.dataset.capturedDataUrl;
    }
    if (g) g.value = '';
  }

  function renderStudioToolbox() {
    if (!global.document) return;
    const enabled = isStudioEnabled();
    sharedState.studioActive = enabled;
    const invBox = global.document.getElementById('studio-inventory-toolbox');
    const posBar = global.document.getElementById('pos-studio-barcode-bar');
    const markBar = global.document.getElementById('pos-mark-barcode-bar');
    const camBtn = global.document.getElementById('pos-camera-scan-btn');
    const custBtn = global.document.getElementById('pos-customer-display-btn');
    if (invBox) invBox.classList.toggle('hidden', !enabled);
    if (posBar) posBar.classList.toggle('hidden', !enabled);
    if (markBar) markBar.classList.toggle('hidden', enabled);
    if (camBtn) camBtn.classList.toggle('hidden', !enabled);
    if (custBtn) {
      custBtn.classList.toggle('hidden', !enabled);
      custBtn.style.display = enabled ? 'flex' : 'none';
    }
  }

  global.ARAMKY_STUDIO = {
    getActivePlan,
    isStudioEnabled,
    setPlanMode,
    getStoreWhatsappNumber,
    encryptUserToken,
    getAramkyBaseDomain,
    buildStorefrontLinkWithAramky,
    buildItemWhatsappLink,
    syncSharedValues,
    getSharedValues,
    open3dViewer,
    openInteractive3dShowcase,
    close3dViewer,
    connectElectronicScale,
    applyScaleWeight,
    openCameraScanner,
    switchCameraDevice,
    submitManualOrDetectedCode,
    generateManualBarcode,
    captureSnapshotToDoc,
    stopCameraScanner,
    scanBarcodeIntoInventory,
    scanBarcodeForPosCart,
    captureOrUploadStudioAssets,
    clearStudioFormInputs,
    renderStudioToolbox
  };
})(window);

/* === FILE: aramky-3d-studio.js === */
(function (global) {
  'use strict';

  const DENSITIES = {
    '24': 19.32,
    '22': 17.85,
    '21': 17.15,
    '18': 15.50,
    '9': 11.40
  };

  let threeLoaded = false;
  let threePromise = null;
  let scene = null;
  let camera = null;
  let renderer = null;
  let controls = null;
  let activeGroup = null;
  let animId = null;
  let uploadedLogoImg = null;
  let lastCalc = {
    volumeCm3: 0,
    goldGrams: 0,
    waxMl: 0,
    makingTotal: 0,
    karat: '21',
    thicknessMm: 1.5,
    title: 'ARAMKY-3D'
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function ensureThreeJs() {
    if (threeLoaded && global.THREE) return true;
    if (threePromise) return threePromise;
    threePromise = (async () => {
      await loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js');
      await Promise.all([
        loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'),
        loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/exporters/STLExporter.js'),
        loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/STLLoader.js'),
        loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js')
      ]);
      threeLoaded = Boolean(global.THREE);
      return threeLoaded;
    })();
    return threePromise;
  }

  function initViewport() {
    const container = document.getElementById('s3d-canvas-host');
    if (!container || !global.THREE) return;
    const THREE = global.THREE;
    if (!renderer) {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050811);
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 340;
      camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 1000);
      camera.position.set(0, 18, 48);

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 1.6;

      const amb = new THREE.AmbientLight(0xffffff, 0.75);
      const key = new THREE.DirectionalLight(0xffe599, 1.35);
      key.position.set(25, 40, 35);
      const rim = new THREE.DirectionalLight(0xd4af37, 0.85);
      rim.position.set(-25, -15, -25);
      scene.add(amb, key, rim);

      const animate = () => {
        animId = requestAnimationFrame(animate);
        if (controls) controls.update();
        if (renderer && scene && camera) renderer.render(scene, camera);
      };
      animate();
    }
  }

  function clearActiveGroup() {
    if (!scene || !activeGroup) return;
    scene.remove(activeGroup);
    activeGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    activeGroup = null;
  }

  function getGoldMaterial() {
    const THREE = global.THREE;
    return new THREE.MeshStandardMaterial({
      color: 0xD4AF37,
      metalness: 0.88,
      roughness: 0.22
    });
  }

  function computeMeshVolumeCm3(group) {
    if (!group || !global.THREE) return 0;
    const THREE = global.THREE;
    let totalMm3 = 0;
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pC = new THREE.Vector3();

    group.updateMatrixWorld(true);
    group.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      const geom = child.geometry;
      const pos = geom.attributes.position;
      if (!pos) return;
      const idx = geom.index;
      if (idx) {
        for (let i = 0; i < idx.count; i += 3) {
          pA.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(child.matrixWorld);
          pB.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(child.matrixWorld);
          pC.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(child.matrixWorld);
          totalMm3 += pA.dot(pB.clone().cross(pC)) / 6.0;
        }
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          pA.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          pB.fromBufferAttribute(pos, i + 1).applyMatrix4(child.matrixWorld);
          pC.fromBufferAttribute(pos, i + 2).applyMatrix4(child.matrixWorld);
          totalMm3 += pA.dot(pB.clone().cross(pC)) / 6.0;
        }
      }
    });
    return Math.abs(totalMm3) / 1000.0;
  }

  function updateMetricsUI(volumeCm3) {
    const karat = String(document.getElementById('s3d-karat')?.value || '21');
    const thicknessMm = Math.max(0.2, Number(document.getElementById('s3d-thickness')?.value) || 1.5);
    const wastePct = Math.max(0, Number(document.getElementById('s3d-waste')?.value) || 5);
    const makingPerG = Math.max(0, Number(document.getElementById('s3d-making')?.value) || 0);
    const title = String(document.getElementById('s3d-text')?.value || 'ARAMKY').trim() || 'ARAMKY';

    const density = DENSITIES[karat] || 17.15;
    const baseGrams = volumeCm3 * density;
    const goldGrams = baseGrams * (1 + wastePct / 100);
    const waxMl = volumeCm3 * 1.0; // 1 cm3 = 1 ml
    const makingTotal = Math.round(goldGrams * makingPerG);

    lastCalc = { volumeCm3, goldGrams, waxMl, makingTotal, karat, thicknessMm, title };

    const warnEl = document.getElementById('s3d-thickness-warning');
    if (warnEl) warnEl.classList.toggle('hidden', thicknessMm >= 1.0);

    const wEl = document.getElementById('s3d-out-weight');
    const waxEl = document.getElementById('s3d-out-wax');
    const mkEl = document.getElementById('s3d-out-making');
    const densEl = document.getElementById('s3d-out-density');
    if (wEl) wEl.textContent = `${goldGrams.toFixed(2)} غ`;
    if (waxEl) waxEl.textContent = `${waxMl.toFixed(2)} ml`;
    if (mkEl) mkEl.textContent = `${makingTotal.toLocaleString('en-US')} د.ع`;
    if (densEl) densEl.textContent = `${density} g/cm³`;
  }

  function buildReliefFrom2DCanvas(canvas, widthMm, heightMm, reliefDepthMm) {
    const THREE = global.THREE;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const cols = 72;
    const rows = 44;
    const cellW = widthMm / cols;
    const cellH = heightMm / rows;
    const group = new THREE.Group();
    const mat = getGoldMaterial();

    // Sample pixels and merge contiguous runs per row for clean fast geometry
    const boxGeom = new THREE.BoxGeometry(1, 1, 1);
    const matrices = [];
    for (let r = 0; r < rows; r++) {
      const py = Math.floor((r / rows) * canvas.height);
      let runStart = -1;
      for (let c = 0; c <= cols; c++) {
        let on = false;
        if (c < cols) {
          const px = Math.floor((c / cols) * canvas.width);
          const idx = (py * canvas.width + px) * 4;
          const lum = (imgData[idx] + imgData[idx + 1] + imgData[idx + 2]) / 3;
          const alpha = imgData[idx + 3];
          on = alpha > 40 && lum > 110;
        }
        if (on && runStart < 0) {
          runStart = c;
        } else if (!on && runStart >= 0) {
          const len = c - runStart;
          const rw = len * cellW;
          const cx = -widthMm / 2 + (runStart + len / 2) * cellW;
          const cy = heightMm / 2 - (r + 0.5) * cellH;
          const m = new THREE.Matrix4();
          m.compose(
            new THREE.Vector3(cx, cy, reliefDepthMm / 2),
            new THREE.Quaternion(),
            new THREE.Vector3(rw, cellH * 1.05, reliefDepthMm)
          );
          matrices.push(m);
          runStart = -1;
        }
      }
    }

    // Build merged BufferGeometry from box runs for STL export compatibility
    matrices.forEach((m) => {
      const mesh = new THREE.Mesh(boxGeom, mat);
      mesh.applyMatrix4(m);
      group.add(mesh);
    });
    return group;
  }

  async function generateGold3D() {
    const statusEl = document.getElementById('s3d-status');
    if (statusEl) statusEl.textContent = 'جاري تجهيز المجسم ثلاثي الأبعاد...';
    try {
      await ensureThreeJs();
      initViewport();
      clearActiveGroup();

      const THREE = global.THREE;
      const text = String(document.getElementById('s3d-text')?.value || 'ARAMKY').trim() || 'ARAMKY';
      const baseType = String(document.getElementById('s3d-base')?.value || 'circle');
      const addBail = Boolean(document.getElementById('s3d-bail')?.checked);
      const thicknessMm = Math.max(0.3, Number(document.getElementById('s3d-thickness')?.value) || 1.5);
      const sizeMm = Math.max(12, Math.min(60, Number(document.getElementById('s3d-size')?.value) || 26));

      const group = new THREE.Group();
      const mat = getGoldMaterial();

      // 1. Optional base plate
      if (baseType === 'circle') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(sizeMm * 0.55, sizeMm * 0.55, thicknessMm, 48), mat);
        cyl.rotation.x = Math.PI / 2;
        cyl.position.z = -thicknessMm / 2;
        group.add(cyl);
      } else if (baseType === 'rect') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(sizeMm * 1.3, sizeMm * 0.68, thicknessMm), mat);
        box.position.z = -thicknessMm / 2;
        group.add(box);
      } else if (baseType === 'ring') {
        const ringBand = new THREE.Mesh(new THREE.TorusGeometry(sizeMm * 0.42, Math.max(1.2, thicknessMm * 0.8), 20, 48), mat);
        ringBand.rotation.x = Math.PI / 2;
        group.add(ringBand);
      }

      // 2. Optional hanging ring (bail)
      if (addBail) {
        const torus = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.75, 16, 32), mat);
        torus.position.set(0, baseType === 'rect' ? sizeMm * 0.42 : sizeMm * 0.58, 0);
        group.add(torus);
      }

      // 3. 2D Canvas -> 3D Raised Gold Relief (Logo or Text)
      const c = document.createElement('canvas');
      c.width = 360;
      c.height = 220;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, c.width, c.height);

      if (uploadedLogoImg) {
        const aspect = uploadedLogoImg.width / Math.max(1, uploadedLogoImg.height);
        const drawH = 170;
        const drawW = Math.min(320, drawH * aspect);
        ctx.drawImage(uploadedLogoImg, (c.width - drawW) / 2, (c.height - drawH) / 2, drawW, drawH);
      } else {
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 68px Cairo, Arial, sans-serif';
        ctx.fillText(text, c.width / 2, c.height / 2);
      }

      const relief = buildReliefFrom2DCanvas(c, sizeMm * 1.1, sizeMm * 0.62, Math.max(0.6, thicknessMm * 0.75));
      group.add(relief);

      activeGroup = group;
      scene.add(activeGroup);

      const volCm3 = computeMeshVolumeCm3(activeGroup);
      updateMetricsUI(volCm3);
      if (statusEl) statusEl.textContent = 'جاهز — اسحب بالماوس أو الإصبع لتدوير المجسم 360°';
    } catch (err) {
      if (statusEl) statusEl.textContent = 'تعذر تحميل محرك Three.js، تأكد من الاتصال بالإنترنت';
    }
  }

  function handleLogoUpload(ev) {
    const file = ev.target?.files?.[0];
    if (!file) { uploadedLogoImg = null; return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        uploadedLogoImg = img;
        generateGold3D();
      };
      img.src = String(e.target?.result || '');
    };
    reader.readAsDataURL(file);
  }

  async function handleModelUpload(ev) {
    const file = ev.target?.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('s3d-status');
    if (statusEl) statusEl.textContent = `جاري عرض ${file.name}...`;
    try {
      await ensureThreeJs();
      initViewport();
      clearActiveGroup();
      const THREE = global.THREE;
      const ext = file.name.split('.').pop().toLowerCase();
      const buf = await file.arrayBuffer();
      const group = new THREE.Group();

      if (ext === 'stl') {
        const loader = new THREE.STLLoader();
        const geom = loader.parse(buf);
        geom.center();
        const mesh = new THREE.Mesh(geom, getGoldMaterial());
        group.add(mesh);
      } else if (ext === 'glb' || ext === 'gltf') {
        const loader = new THREE.GLTFLoader();
        await new Promise((res, rej) => {
          loader.parse(buf, '', (gltf) => {
            group.add(gltf.scene);
            res();
          }, rej);
        });
      }

      const box = new THREE.Box3().setFromObject(group);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 26 / maxDim;
      group.scale.setScalar(scale);

      activeGroup = group;
      scene.add(activeGroup);
      const volCm3 = computeMeshVolumeCm3(activeGroup);
      updateMetricsUI(volCm3);
      if (statusEl) statusEl.textContent = `تم عرض ${file.name} بنجاح (دوران 360°)`;
    } catch (_) {
      if (statusEl) statusEl.textContent = 'تعذر قراءة ملف المجسم (تأكد أنه STL أو GLB صالح)';
    }
  }


  function applyPreset(kind) {
    const tEl = document.getElementById('s3d-text');
    const bEl = document.getElementById('s3d-base');
    const bailEl = document.getElementById('s3d-bail');
    const thEl = document.getElementById('s3d-thickness');
    const szEl = document.getElementById('s3d-size');
    uploadedLogoImg = null;
    if (kind === 'ring') {
      if (tEl) tEl.value = 'ARAMKY';
      if (bEl) bEl.value = 'ring';
      if (bailEl) bailEl.checked = false;
      if (thEl) thEl.value = '2.0';
      if (szEl) szEl.value = '22';
    } else if (kind === 'pendant') {
      if (tEl) tEl.value = 'ذهب أرامكي';
      if (bEl) bEl.value = 'none';
      if (bailEl) bailEl.checked = true;
      if (thEl) thEl.value = '1.5';
      if (szEl) szEl.value = '28';
    } else if (kind === 'bullion') {
      if (tEl) tEl.value = '999.9';
      if (bEl) bEl.value = 'rect';
      if (bailEl) bailEl.checked = false;
      if (thEl) thEl.value = '2.2';
      if (szEl) szEl.value = '30';
    } else {
      if (tEl) tEl.value = 'ARAMKY';
      if (bEl) bEl.value = 'circle';
      if (bailEl) bailEl.checked = true;
      if (thEl) thEl.value = '1.8';
      if (szEl) szEl.value = '28';
    }
    generateGold3D();
  }

  function exportStlMm() {
    if (!activeGroup || !global.THREE || !global.THREE.STLExporter) {
      if (typeof global.showToast === 'function') global.showToast('ولّد المجسم أولاً قبل التصدير', 'warning');
      return;
    }
    const exporter = new global.THREE.STLExporter();
    const stlStr = exporter.parse(activeGroup);
    const blob = new Blob([stlStr], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(lastCalc.title || 'ARAMKY-3D').replace(/[^A-Za-z0-9_-]/g, '_')}.stl`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    if (typeof global.showToast === 'function') global.showToast('تم تصدير ملف STL بالمليمتر لطابعة الشمع ✅', 'success');
  }

  function getLastCalculation() {
    return Object.assign({}, lastCalc);
  }

  global.ARAMKY_3D_STUDIO = {
    generateGold3D,
    handleLogoUpload,
    handleModelUpload,
    applyPreset,
    exportStlMm,
    updateMetricsUI,
    getLastCalculation,
    DENSITIES
  };
})(window);
