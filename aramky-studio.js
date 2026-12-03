(function (global) {
  'use strict';

  const CORE = global.ARAMKY_CORE;
  let scaleConnectedWeight = 0;
  let scaleSerialPort = null;
  let scaleSerialReader = null;
  let currentGlbModelUrl = '';
  let barcodeStream = null;
  let barcodeScanTimer = null;
  let barcodeTargetMode = 'inventory'; // 'inventory' | 'pos'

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
    return CORE.normalizePlanType(td.active_plan || 'mark');
  }

  function isStudioEnabled() {
    return getActivePlan() === 'studio';
  }

  function setPlanMode(plan) {
    const clean = CORE && typeof CORE.normalizePlanType === 'function'
      ? CORE.normalizePlanType(plan)
      : (plan === 'studio' ? 'studio' : 'mark');
    sharedState.studioActive = (clean === 'studio');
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
    const fallbackWa = (CORE && typeof CORE.getContactConfig === 'function' && CORE.getContactConfig().supportWhatsapp) || '9647766083622';
    if (!CORE) return fallbackWa;
    const td = global.tenantData || {};
    return (
      CORE.extractWhatsappNumber(td) ||
      CORE.extractWhatsappNumber(td.store) ||
      fallbackWa
    );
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

  function buildStorefrontLinkWithAramky(tenantCode) {
    const code = String(
      tenantCode ||
      global.activeTenantCode ||
      (CORE && CORE.getActiveSubscriberSession && CORE.getActiveSubscriberSession()) ||
      'ARAMKY'
    ).trim().toUpperCase();
    const encryptedUser = encryptUserToken(code);
    const domain = getAramkyBaseDomain();

    if (global.location && /^https?:/i.test(global.location.protocol)) {
      const url = new URL(global.location.href);
      url.searchParams.set('aramky', encryptedUser);
      url.searchParams.set('u', encryptedUser);
      url.searchParams.delete('store');
      url.searchParams.delete('aramky_store');
      if (domain && url.hostname && !url.hostname.includes('localhost') && !url.hostname.includes('127.0.0.1')) {
        url.searchParams.set('brand_host', domain);
      }
      return url.toString();
    }

    return `https://${domain}/aramky/${encodeURIComponent(encryptedUser)}`;
  }

  function buildItemWhatsappLink(item, priceIqd, priceUsd) {
    const fallbackWa = (CORE && typeof CORE.getContactConfig === 'function' && CORE.getContactConfig().supportWhatsapp) || '9647766083622';
    if (!CORE) return `https://wa.me/${fallbackWa}`;
    const waNumber = getStoreWhatsappNumber();
    const safeItem = item || {};
    const iqdVal = Number(priceIqd || 0);
    const usdVal = Number(priceUsd || 0);
    const iqdTxt = `${iqdVal.toLocaleString('en-US')} د.ع`;
    const usdTxt = `$${Number.isInteger(usdVal) ? usdVal.toLocaleString('en-US') : usdVal.toFixed(2)}`;
    const condLabel = CORE.normalizeGoldCondition(safeItem.condition) === 'used' ? 'مستعمل' : 'جديد';
    const nextSeq = typeof CORE.peekNextSequentialBarcode === 'function'
      ? CORE.peekNextSequentialBarcode('QRK', global.activeTenantCode)
      : 'QRK-000001';
    const linkUrl = buildStorefrontLinkWithAramky();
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
          <button type="button" onclick="window.ARAMKY_STUDIO.close3dViewer()" class="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold">إغلاق ✕</button>
        </div>
        <div id="studio-glb-stage" class="bg-slate-950 border border-gold/30 rounded-2xl p-4 min-h-[260px] flex flex-col items-center justify-center text-center space-y-3"></div>
      </div>
    `;
    global.document.body.appendChild(modal);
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

    const hasModelViewer = Boolean(global.customElements && global.customElements.get('model-viewer'));
    if (stage) {
      if (hasModelViewer) {
        stage.innerHTML = `
          <model-viewer src="${currentGlbModelUrl}" alt="${String(title || '3D Gold Model').replace(/"/g, '&quot;')}" auto-rotate camera-controls style="width:100%;height:300px;background:#070a12;border-radius:16px;"></model-viewer>
          <a href="${currentGlbModelUrl}" target="_blank" rel="noopener noreferrer" class="text-xs text-gold underline font-mono">فتح ملف .GLB مباشرة</a>
        `;
      } else {
        stage.innerHTML = `
          <div class="w-16 h-16 rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-2xl text-gold"><i class="fa-solid fa-cube"></i></div>
          <p class="text-xs text-slate-200 font-bold">ملف المجسم ثلاثي الأبعاد جاهز ومرتبط بـ studio-assets</p>
          <p class="text-[11px] font-mono text-emerald-300 break-all max-w-full">${currentGlbModelUrl}</p>
          <a href="${currentGlbModelUrl}" target="_blank" rel="noopener noreferrer" class="bg-gold text-darkbg font-black px-4 py-2 rounded-xl text-xs">تحميل / معاينة ملف .GLB</a>
        `;
      }
    }
    if (modal) modal.classList.remove('hidden');
  }

  function close3dViewer() {
    const modal = global.document && global.document.getElementById('studio-3d-viewer-modal');
    if (modal) modal.classList.add('hidden');
  }

  async function connectElectronicScale() {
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
            <h3 class="text-base font-black text-gold"><i class="fa-solid fa-camera"></i> مسح الباركود بالكاميرا (الجهاز / كاميرا مربوطة)</h3>
            <p class="text-[11px] text-slate-400">اختر الكاميرا المتاحة أو امسح الباركود أو أدخله يدوياً</p>
          </div>
          <button type="button" onclick="window.ARAMKY_STUDIO.stopCameraScanner()" class="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold">إغلاق ✕</button>
        </div>

        <div class="flex items-center gap-2">
          <label for="studio-camera-device-select" class="text-[11px] font-bold text-slate-300 shrink-0">الكاميرا:</label>
          <select id="studio-camera-device-select" onchange="window.ARAMKY_STUDIO.switchCameraDevice(this.value)" class="flex-1 bg-slate-950 border border-gold/30 rounded-xl px-3 py-2 text-xs text-white outline-none">
            <option value="">كاميرا الجهاز الافتراضية</option>
          </select>
        </div>

        <div class="relative rounded-2xl overflow-hidden bg-black border border-gold/30 aspect-video flex items-center justify-center">
          <video id="studio-camera-video" autoplay playsinline muted class="w-full h-full object-cover"></video>
          <div id="studio-camera-status" class="text-xs text-slate-300 p-4 text-center">جاري تشغيل الكاميرا...</div>
        </div>

        <div class="flex items-center gap-2">
          <input id="studio-camera-manual-code" type="text" placeholder="أدخل أو امسح رمز الباركود (مثال: QRK-000001)..." class="flex-1 bg-slate-950 border border-slate-700 focus:border-gold rounded-xl px-3 py-2 text-xs font-mono text-white outline-none" />
          <button type="button" onclick="window.ARAMKY_STUDIO.submitManualOrDetectedCode()" class="bg-emerald-500 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs shrink-0">
            اعتماد الرمز
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="window.ARAMKY_STUDIO.captureSnapshotToDoc()" class="bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black px-3.5 py-2 rounded-xl text-xs">
            <i class="fa-solid fa-image"></i> التقاط صورة توثيق
          </button>
          <button type="button" onclick="window.ARAMKY_STUDIO.generateManualBarcode()" class="gold-gradient text-darkbg font-black px-3.5 py-2 rounded-xl text-xs">
            <i class="fa-solid fa-barcode"></i> توليد تسلسلي QRK
          </button>
        </div>
      </div>
    `;
    global.document.body.appendChild(modal);
  }

  function applyScannedBarcodeValue(rawCode) {
    const cleanCode = String(rawCode || '').trim();
    if (!cleanCode || !global.document) return;
    syncSharedValues({ barcode: cleanCode }, barcodeTargetMode === 'pos' ? 'pos_barcode_camera' : 'barcode_camera');

    if (barcodeTargetMode === 'pos') {
      const posInp = global.document.getElementById('pos-studio-barcode-input');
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
    if (!global.document) return;
    const modalInp = global.document.getElementById('studio-camera-manual-code');
    const code = (modalInp && modalInp.value.trim()) || '';
    if (!code) {
      generateManualBarcode();
      return;
    }
    applyScannedBarcodeValue(code);
  }

  function generateManualBarcode() {
    if (!global.document) return;
    const inp = global.document.getElementById('studio-barcode-id');
    const modalInp = global.document.getElementById('studio-camera-manual-code');
    const typed = ((modalInp && modalInp.value.trim()) || (inp && inp.value.trim()) || '');
    const code = typed || (CORE && typeof CORE.getNextSequentialBarcode === 'function'
      ? CORE.getNextSequentialBarcode('QRK', global.activeTenantCode)
      : 'QRK-000001');
    applyScannedBarcodeValue(code);
  }

  function captureSnapshotToDoc() {
    if (!global.document) return;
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
    const select = global.document.getElementById('studio-camera-device-select');
    if (!select) return;
    try {
      const devices = await global.navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter(d => d && d.kind === 'videoinput');
      if (!cams.length) return;
      select.innerHTML = cams.map((cam, i) => {
        const label = cam.label || (i === 0 ? 'كاميرا الجهاز' : `كاميرا مربوطة / خارجية #${i + 1}`);
        const selected = activeDeviceId && cam.deviceId === activeDeviceId ? 'selected' : '';
        return `<option value="${String(cam.deviceId || '').replace(/"/g, '&quot;')}" ${selected}>${label}</option>`;
      }).join('');
    } catch (_) {}
  }

  async function startCameraWithConstraints(videoConstraints) {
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
          if (!video || video.readyState < 2) return;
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
    barcodeTargetMode = targetMode === 'pos' ? 'pos' : 'inventory';
    if (!global.document) return;
    ensureBarcodeCameraModal();
    const modal = global.document.getElementById('studio-camera-barcode-modal');
    const statusEl = global.document.getElementById('studio-camera-status');
    const manualInp = global.document.getElementById('studio-camera-manual-code');

    if (manualInp) {
      const existingVal = barcodeTargetMode === 'pos'
        ? (global.document.getElementById('pos-studio-barcode-input')?.value || '')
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
    const box = global.document.getElementById('studio-inventory-toolbox');
    const enabled = isStudioEnabled();
    sharedState.studioActive = enabled;
    if (box) {
      box.classList.toggle('hidden', !enabled);
    }
    const readBadge = global.document.getElementById('studio-scale-live-readout');
    if (readBadge && scaleConnectedWeight > 0) {
      readBadge.textContent = `${scaleConnectedWeight} غ`;
    }
  }

  function renderStudioBadgesAndActions(item, priceIqd, priceUsd) {
    const safeItem = item || {};
    const waUrl = buildItemWhatsappLink(safeItem, priceIqd, priceUsd);
    const waBtn = `
      <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1.5 shadow">
        <i class="fa-brands fa-whatsapp text-sm"></i> <span>واتساب</span>
      </a>
    `;

    if (!isStudioEnabled()) {
      return `
        <div class="pt-2 border-t border-gold/15 flex items-center justify-end gap-2">
          ${waBtn}
        </div>
      `;
    }

    const barcodeCode = safeItem.barcode_id || safeItem.code || safeItem.id || 'QRK-000001';
    const barcodeHtml = `<span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-gold/40 text-amber-200 font-mono text-[10px]"><i class="fa-solid fa-barcode"></i> ${barcodeCode}</span>`;
    const glbBtn = safeItem.model_3d_url
      ? `<button type="button" onclick="window.ARAMKY_STUDIO.open3dViewer('${String(safeItem.model_3d_url).replace(/'/g, "\\'")}', '${String(safeItem.name || 'قطعة ذهب').replace(/'/g, "\\'")}')" class="bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-1"><i class="fa-solid fa-cube"></i> <span>3D</span></button>`
      : '';

    return `
      <div class="pt-2 border-t border-gold/20 flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${barcodeHtml}
          ${glbBtn}
        </div>
        ${waBtn}
      </div>
    `;
  }

  if (global.document && typeof global.document.addEventListener === 'function') {
    global.document.addEventListener('DOMContentLoaded', function () {
      if (typeof global.scanBarcodeForPosCart !== 'function') {
        global.scanBarcodeForPosCart = scanBarcodeForPosCart;
      }
      if (typeof global.scanBarcodeIntoInventory !== 'function') {
        global.scanBarcodeIntoInventory = scanBarcodeIntoInventory;
      }
    });
  }

  global.ARAMKY_STUDIO = {
    isStudioEnabled,
    getActivePlan,
    setPlanMode,
    getStoreWhatsappNumber,
    encryptUserToken,
    getAramkyBaseDomain,
    buildStorefrontLinkWithAramky,
    buildItemWhatsappLink,
    syncSharedValues,
    getSharedValues,
    open3dViewer,
    close3dViewer,
    connectElectronicScale,
    applyScaleWeight,
    openCameraScanner,
    switchCameraDevice,
    submitManualOrDetectedCode,
    scanBarcodeIntoInventory,
    scanBarcodeForPosCart,
    generateManualBarcode,
    captureSnapshotToDoc,
    stopCameraScanner,
    captureOrUploadStudioAssets,
    clearStudioFormInputs,
    renderStudioToolbox,
    renderStudioBadgesAndActions
  };
})(window);
