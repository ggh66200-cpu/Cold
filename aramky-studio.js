(function (global) {
  'use strict';

  const CORE = global.ARAMKY_CORE;
  let scaleConnectedWeight = 0;
  let scaleSerialPort = null;
  let scaleSerialReader = null;
  let currentGlbModelUrl = '';
  let barcodeStream = null;
  let barcodeScanTimer = null;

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
    model3dUrl: ''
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
    if (!CORE) return '9647766083622';
    const td = global.tenantData || {};
    return (
      CORE.extractWhatsappNumber(td) ||
      CORE.extractWhatsappNumber(td.store) ||
      CORE.whatsappNumber ||
      '9647766083622'
    );
  }

  function buildStorefrontLinkWithAramky(tenantCode) {
    if (!global.location) return '';
    const code = String(
      tenantCode ||
      global.activeTenantCode ||
      (CORE && CORE.getActiveSubscriberSession && CORE.getActiveSubscriberSession()) ||
      'ARAMKY'
    ).trim().toUpperCase();
    const encoded = CORE && typeof CORE.encodeCatalogRef === 'function'
      ? CORE.encodeCatalogRef(code)
      : `aramky-${code}`;
    const url = new URL(global.location.href);
    url.searchParams.set('aramky_store', encoded);
    url.searchParams.set('store', encoded);
    return url.toString();
  }

  function buildItemWhatsappLink(item, priceIqd, priceUsd) {
    if (!CORE) return 'https://wa.me/9647766083622';
    const waNumber = getStoreWhatsappNumber();
    const safeItem = item || {};
    const iqdVal = Number(priceIqd || 0);
    const usdVal = Number(priceUsd || 0);
    const iqdTxt = `${iqdVal.toLocaleString('en-US')} د.ع`;
    const usdTxt = `$${Number.isInteger(usdVal) ? usdVal.toLocaleString('en-US') : usdVal.toFixed(2)}`;
    const condLabel = CORE.normalizeGoldCondition(safeItem.condition) === 'used' ? 'مستعمل' : 'جديد';
    const linkUrl = buildStorefrontLinkWithAramky();
    return CORE.buildStoreWhatsappUrl(waNumber, {
      name: `${safeItem.name || 'قطعة ذهب'} (${condLabel})`,
      code: safeItem.barcode_id || safeItem.code || safeItem.id || 'BRK-000',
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
    modal.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[340] flex items-center justify-center hidden p-4';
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
    modal.className = 'fixed inset-0 bg-slate-950/95 backdrop-blur-md z-[350] flex items-center justify-center hidden p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-gold/50 rounded-3xl w-full max-w-lg p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base font-black text-gold"><i class="fa-solid fa-camera"></i> مسح الباركود وتوثيق القطعة</h3>
            <p class="text-[11px] text-slate-400">مسح بالكاميرا، التقاط صورة توثيق، أو إدخال الباركود يدوياً</p>
          </div>
          <button type="button" onclick="window.ARAMKY_STUDIO.stopCameraScanner()" class="bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold">إغلاق ✕</button>
        </div>
        <div class="relative rounded-2xl overflow-hidden bg-black border border-gold/30 aspect-video flex items-center justify-center">
          <video id="studio-camera-video" autoplay playsinline muted class="w-full h-full object-cover"></video>
          <div id="studio-camera-status" class="text-xs text-slate-300 p-4 text-center">جاري تشغيل الكاميرا...</div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="window.ARAMKY_STUDIO.captureSnapshotToDoc()" class="bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black px-3.5 py-2 rounded-xl text-xs">
            <i class="fa-solid fa-image"></i> التقاط صورة توثيق
          </button>
          <button type="button" onclick="window.ARAMKY_STUDIO.generateManualBarcode()" class="gold-gradient text-darkbg font-black px-3.5 py-2 rounded-xl text-xs">
            <i class="fa-solid fa-barcode"></i> توليد / تأكيد باركود
          </button>
        </div>
      </div>
    `;
    global.document.body.appendChild(modal);
  }

  function generateManualBarcode() {
    if (!global.document) return;
    const inp = global.document.getElementById('studio-barcode-id');
    const code = (inp && inp.value.trim()) || `BRK-${Math.floor(100000 + Math.random() * 900000)}`;
    if (inp) {
      inp.value = code;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
    syncSharedValues({ barcode: code }, 'barcode');
    stopCameraScanner();
    if (typeof global.showToast === 'function') {
      global.showToast(`تم اعتماد الباركود: ${code}`, 'success');
    }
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

  async function scanBarcodeIntoInventory() {
    if (!global.document) return;
    ensureBarcodeCameraModal();
    const modal = global.document.getElementById('studio-camera-barcode-modal');
    const video = global.document.getElementById('studio-camera-video');
    const statusEl = global.document.getElementById('studio-camera-status');
    const inp = global.document.getElementById('studio-barcode-id');

    if (modal) modal.classList.remove('hidden');

    const hasMedia = Boolean(global.navigator && global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia);
    if (!hasMedia) {
      if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'الكاميرا غير متاحة على هذا الجهاز؛ يمكنك إدخال الباركود يدوياً أو توليده.';
      }
      return;
    }

    try {
      barcodeStream = await global.navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      if (video) {
        video.srcObject = barcodeStream;
        await video.play().catch(() => {});
      }
      if (statusEl) statusEl.classList.add('hidden');

      if ('BarcodeDetector' in global) {
        const detector = new global.BarcodeDetector();
        barcodeScanTimer = setInterval(async () => {
          if (!video || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              const detected = String(codes[0].rawValue).trim();
              if (inp) inp.value = detected;
              syncSharedValues({ barcode: detected }, 'barcode_camera');
              stopCameraScanner();
              if (typeof global.showToast === 'function') {
                global.showToast(`تم مسح الباركود: ${detected}`, 'success');
              }
            }
          } catch (_) {}
        }, 450);
      }
    } catch (_) {
      if (statusEl) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'تعذر الوصول للكاميرا؛ استخدم الإدخال اليدوي أو توليد الباركود.';
      }
    }
  }

  async function captureOrUploadStudioAssets(tenantCode) {
    const docInput = global.document && global.document.getElementById('studio-doc-image');
    const glbInput = global.document && global.document.getElementById('studio-glb-file');
    const barcodeInp = global.document && global.document.getElementById('studio-barcode-id');

    const barcode_id = barcodeInp ? String(barcodeInp.value || '').trim() : '';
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

  function getToolsBindingStatusReport() {
    const plan = getActivePlan();
    const isStudio = plan === 'studio';
    const sv = getSharedValues();
    const hasSerial = Boolean(global.navigator && global.navigator.serial);
    const hasCamera = Boolean(global.navigator && global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia);
    const hasModelViewer = Boolean(global.customElements && global.customElements.get('model-viewer'));
    const cloudReady = Boolean(CORE && typeof CORE.isSupabaseReady === 'function' && CORE.isSupabaseReady());
    const bucketName = (CORE && typeof CORE.getCloudConfig === 'function' && CORE.getCloudConfig().studioBucket) || 'studio-assets';

    return {
      plan,
      isStudio,
      sharedValues: sv,
      tools: [
        {
          id: 'scale',
          name: 'الميزان الإلكتروني (Web Serial / محاكاة)',
          status: hasSerial ? 'مفعّل (Serial جاهز)' : 'متاح للاختبار / المحاكاة اليدوية',
          binding: `القيمة المشتركة: ${sv.weight || scaleConnectedWeight || 0} غ • المصدر: ${sv.source || 'sync'} • تعويض الوزن والحاسبة والكسر`
        },
        {
          id: 'scanner_qrk',
          name: 'الماسح الضوئي / الكاميرا والباركود التسلسلي QRK',
          status: hasCamera ? 'مفعّل (كاميرا وباركود)' : 'متاح للاختبار / التوليد والإدخال اليدوي',
          binding: `الباركود الحالي: ${sv.barcode || 'غير محدد'} • مرتبط بالمخزن والقيم المشتركة`
        },
        {
          id: 'upload_glb',
          name: 'رفع الصور وملفات المجسمات .GLB',
          status: isStudio ? (cloudReady ? `مفعّل (${bucketName})` : 'مفعّل محلياً / اختبار') : 'مرتبط بوضع Studio',
          binding: `مجسم 3D: ${sv.model3dUrl ? 'مرفق' : 'لا يوجد'} • توثيق: ${sv.docUrl ? 'مرفق' : 'لا يوجد'} • عارض .GLB ${hasModelViewer ? 'متقدم' : 'جاهز'}`
        },
        {
          id: 'second_display',
          name: 'شاشة العرض الثانية في Studio',
          status: isStudio ? 'مفعّل (خاص بـ Studio)' : 'متاح عند تفعيل وضع Studio',
          binding: `السعر المشترك: ${Number(sv.priceIqd || 0).toLocaleString('en-US')} د.ع / $${Number(sv.priceUsd || 0).toLocaleString('en-US')} • يعوّض مباشرة عند تغيير القطعة أو الوزن`
        }
      ]
    };
  }

  function renderStoreSettingsToolBindings(containerId = 'store-tools-binding-section') {
    if (!global.document) return;
    const host = global.document.getElementById(containerId);
    if (!host) return;
    const report = getToolsBindingStatusReport();
    const sv = report.sharedValues || {};

    host.innerHTML = `
      <div class="bg-darkbg/95 border border-gold/40 rounded-2xl p-4 space-y-4 text-xs shadow-inner">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div>
            <h4 class="font-black text-gold text-sm flex items-center gap-2">
              <i class="fa-solid fa-plug-circle-check"></i> حالة الأدوات والربط بالقيم المشتركة والتعويض
            </h4>
            <p class="text-[11px] text-slate-400">الباقة الحالية: <strong class="text-amber-300 font-mono">${report.plan.toUpperCase()}</strong> • حالة التفعيل والتعويض التلقائي مع القيم المشتركة</p>
          </div>
          <button type="button" onclick="window.ARAMKY_STUDIO && window.ARAMKY_STUDIO.renderStoreSettingsToolBindings('${containerId}')" class="bg-gold/15 border border-gold/40 text-gold px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer">
            <i class="fa-solid fa-rotate"></i> تحديث الحالة
          </button>
        </div>

        <div class="bg-cardbg/90 border border-gold/25 rounded-2xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div><span class="text-slate-400 block">الوزن المشترك:</span><strong class="text-amber-300 font-mono">${sv.weight || 0} غ</strong></div>
          <div><span class="text-slate-400 block">العيار المشترك:</span><strong class="text-gold font-mono">${sv.karat || '21'}K</strong></div>
          <div><span class="text-slate-400 block">الباركود QRK:</span><strong class="text-cyan-300 font-mono truncate block">${sv.barcode || '—'}</strong></div>
          <div><span class="text-slate-400 block">التسعير المشترك:</span><strong class="text-emerald-400 font-mono">${Number(sv.priceIqd || 0).toLocaleString('en-US')} د.ع</strong></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${report.tools.map(t => `
            <div class="bg-cardbg border border-slate-800 hover:border-gold/40 rounded-2xl p-3.5 space-y-2 transition">
              <div class="flex items-center justify-between gap-2">
                <strong class="text-white font-bold">${t.name}</strong>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${t.status}</span>
              </div>
              <p class="text-[11px] text-slate-300 leading-relaxed">${t.binding}</p>
            </div>
          `).join('')}
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onclick="window.ARAMKY_STUDIO && window.ARAMKY_STUDIO.connectElectronicScale()" class="bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 px-3 py-2 rounded-xl font-bold text-[11px] cursor-pointer">
            <i class="fa-solid fa-weight-scale"></i> اختبار / قراءة الميزان
          </button>
          <button type="button" onclick="window.ARAMKY_STUDIO && window.ARAMKY_STUDIO.scanBarcodeIntoInventory()" class="bg-gold/20 border border-gold/50 text-gold px-3 py-2 rounded-xl font-bold text-[11px] cursor-pointer">
            <i class="fa-solid fa-qrcode"></i> اختبار الكاميرا / QRK
          </button>
          <button type="button" onclick="if(window.openCustomerDisplayWindow) window.openCustomerDisplayWindow();" class="bg-amber-500/20 border border-amber-400/50 text-amber-200 px-3 py-2 rounded-xl font-bold text-[11px] cursor-pointer">
            <i class="fa-solid fa-tv"></i> شاشة العرض الثانية (Studio)
          </button>
        </div>
      </div>
    `;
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

    const barcodeCode = safeItem.barcode_id || safeItem.code || safeItem.id || 'STUDIO-ITEM';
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

  global.ARAMKY_STUDIO = {
    isStudioEnabled,
    getActivePlan,
    setPlanMode,
    getStoreWhatsappNumber,
    buildStorefrontLinkWithAramky,
    buildItemWhatsappLink,
    syncSharedValues,
    getSharedValues,
    open3dViewer,
    close3dViewer,
    connectElectronicScale,
    applyScaleWeight,
    scanBarcodeIntoInventory,
    generateManualBarcode,
    captureSnapshotToDoc,
    stopCameraScanner,
    captureOrUploadStudioAssets,
    clearStudioFormInputs,
    renderStudioToolbox,
    getToolsBindingStatusReport,
    renderStoreSettingsToolBindings,
    renderStudioBadgesAndActions
  };
})(window);
