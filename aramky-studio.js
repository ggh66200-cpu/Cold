(function (global) {
  'use strict';

  const CORE = global.ARAMKY_CORE;
  let scaleConnectedWeight = 0;
  let scaleSerialPort = null;
  let scaleSerialReader = null;
  let currentGlbModelUrl = '';

  function getActivePlan() {
    if (typeof global.getCurrentActivePlan === 'function') {
      return CORE.normalizePlanType(global.getCurrentActivePlan());
    }
    const td = global.tenantData || {};
    return CORE.normalizePlanType(td.active_plan || 'mark');
  }

  function isStudioEnabled() {
    return getActivePlan() === 'studio';
  }

  function getStoreWhatsappNumber() {
    const td = global.tenantData || {};
    return (
      CORE.extractWhatsappNumber(td) ||
      CORE.extractWhatsappNumber(td.store) ||
      CORE.whatsappNumber
    );
  }

  function buildItemWhatsappLink(item, priceIqd, priceUsd) {
    const td = global.tenantData || {};
    const waNumber = getStoreWhatsappNumber();
    const iqdTxt = Number(priceIqd || 0).toLocaleString('en-US') + ' د.ع';
    const usdTxt = '$' + Number(priceUsd || 0).toFixed(2);
    return CORE.buildStoreWhatsappUrl(waNumber, {
      name: item && item.name ? item.name : 'قطعة ذهب',
      code: (item && (item.barcode_id || item.code || item.id)) || '',
      karat: item && item.karat ? `عيار ${item.karat}` : '',
      weight: item && item.weight !== undefined ? item.weight : '',
      priceLabel: `${iqdTxt} (${usdTxt})`
    });
  }

  function ensureStudioViewerModal() {
    if (!global.document || global.document.getElementById('studio-3d-viewer-modal')) return;
    const modal = global.document.createElement('div');
    modal.id = 'studio-3d-viewer-modal';
    modal.className = 'fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[340] flex items-center justify-center hidden p-4';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-gold/50 rounded-3xl w-full max-w-2xl p-5 space-y-4 shadow-2xl">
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
    if (typeof global.showToast === 'function') {
      global.showToast(`قراءة الميزان: ${scaleConnectedWeight} غرام`, 'success');
    }
  }

  function scanBarcodeIntoInventory() {
    const inp = global.document && global.document.getElementById('studio-barcode-id');
    if (!inp) return;
    if (!inp.value.trim()) {
      inp.value = `BRK-${Math.floor(100000 + Math.random() * 900000)}`;
    }
    inp.focus();
    if (typeof global.showToast === 'function') {
      global.showToast(`الباركود جاهز: ${inp.value.trim()}`, 'info');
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
    }

    if (glbInput && glbInput.files && glbInput.files[0]) {
      const upGlb = await CORE.uploadAssetToStudioBucket(glbInput.files[0], tenantCode, 'glb');
      if (upGlb && upGlb.ok) model_3d_url = upGlb.url;
    }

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
    if (d) d.value = '';
    if (g) g.value = '';
  }

  function renderStudioToolbox() {
    if (!global.document) return;
    const box = global.document.getElementById('studio-inventory-toolbox');
    if (!box) return;
    const enabled = isStudioEnabled();
    box.classList.toggle('hidden', !enabled);
    const readBadge = global.document.getElementById('studio-scale-live-readout');
    if (readBadge && scaleConnectedWeight > 0) {
      readBadge.textContent = `${scaleConnectedWeight} غ`;
    }
  }

  function renderStudioBadgesAndActions(item, priceIqd, priceUsd) {
    if (!isStudioEnabled() || !item) return '';
    const waUrl = buildItemWhatsappLink(item, priceIqd, priceUsd);
    const barcodeHtml = item.barcode_id
      ? `<span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-gold/40 text-amber-200 font-mono text-[10px]"><i class="fa-solid fa-barcode"></i> ${item.barcode_id}</span>`
      : '';
    const glbBtn = item.model_3d_url
      ? `<button type="button" onclick="window.ARAMKY_STUDIO.open3dViewer('${String(item.model_3d_url).replace(/'/g, "\\'")}', '${String(item.name || '').replace(/'/g, "\\'")}')" class="bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-1"><i class="fa-solid fa-cube"></i> <span>3D</span></button>`
      : '';
    const waBtn = `
      <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 hover:bg-emerald-500 text-white font-black px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1.5 shadow">
        <i class="fa-brands fa-whatsapp text-sm"></i> <span>واتساب</span>
      </a>
    `;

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
    getStoreWhatsappNumber,
    buildItemWhatsappLink,
    open3dViewer,
    close3dViewer,
    connectElectronicScale,
    applyScaleWeight,
    scanBarcodeIntoInventory,
    captureOrUploadStudioAssets,
    clearStudioFormInputs,
    renderStudioToolbox,
    renderStudioBadgesAndActions
  };
})(window);
