/**
 * RILO Mobile App - Real Camera & Image QR/Barcode Scanner + Demo QR Gallery
 */

// === 6. REAL CAMERA & IMAGE QR/BARCODE SCANNER ENGINE ===
const qrScannerState = {
  stream: null,
  rafId: null,
  lastScanTs: 0,
  lastInvalidToastTs: 0,
  isRunning: false,
  isDecoding: false,
  isDetected: false,
  lastVerifiedBoxId: null,
  lastScanSource: null, // 'camera' | 'image' | 'demo'
  detector: null,
  detectorInitialized: false
};

function getBarcodeDetector() {
  if (qrScannerState.detectorInitialized) return qrScannerState.detector;
  qrScannerState.detectorInitialized = true;
  if (typeof window.BarcodeDetector === "function") {
    try {
      qrScannerState.detector = new window.BarcodeDetector({
        formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8"]
      });
    } catch (err) {
      try {
        qrScannerState.detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch (e2) {
        qrScannerState.detector = null;
      }
    }
  }
  return qrScannerState.detector;
}

function parseRiloDropBoxCode(rawText) {
  if (!rawText) return null;
  const normalized = String(rawText).trim().toUpperCase();
  const match = normalized.match(/RILO-BX-(0[1-9]|10)/);
  if (!match) return null;
  const boxId = match[0];
  return AppState.qrLocations.find((b) => b.id === boxId) || null;
}

async function decodeCanvasForQrOrBarcode(canvas) {
  // 1. Try native hardware-accelerated BarcodeDetector first (supports QR + 1D barcodes)
  const detector = getBarcodeDetector();
  if (detector) {
    try {
      const results = await detector.detect(canvas);
      if (Array.isArray(results) && results.length > 0 && results[0].rawValue) {
        return results[0].rawValue;
      }
    } catch (e) {
      // Fall through cleanly to jsQR
    }
  }

  // 2. Reliable local jsQR fallback (works across all browsers, 100% offline)
  if (typeof window.jsQR === "function" && canvas.width > 0 && canvas.height > 0) {
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth"
      });
      if (code && code.data) {
        return code.data;
      }
    } catch (e) {
      // Ignore transient canvas read errors
    }
  }
  return null;
}

function setScannerStatusUi(mode, customText) {
  const viewport = document.getElementById("qrFigmaViewport");
  const dot = document.getElementById("qrStatusDot");
  const textEl = document.getElementById("qrStatusText");
  const retryBtn = document.getElementById("btnRetryCameraScan");
  const rescanBtn = document.getElementById("btnRescanQrInline");
  const checkBox = document.getElementById("qrDetectedCheck");

  if (!viewport) return;

  viewport.classList.toggle("camera-live", mode === "live");
  viewport.classList.toggle("is-detected", mode === "detected");

  if (dot) {
    dot.classList.remove("is-live", "is-warn");
    if (mode === "live" || mode === "detected") dot.classList.add("is-live");
    if (mode === "blocked") dot.classList.add("is-warn");
  }

  if (textEl) {
    if (customText) {
      textEl.textContent = customText;
    } else if (mode === "live") {
      textEl.textContent = t("scanCameraLive");
    } else if (mode === "blocked") {
      textEl.textContent = t("scanCameraBlocked");
    } else if (mode === "detected") {
      textEl.textContent = t("scanDetectedLabel");
    } else {
      textEl.textContent = t("scanSearching");
    }
  }

  if (retryBtn) retryBtn.hidden = mode !== "blocked";
  if (rescanBtn) rescanBtn.hidden = mode !== "detected";
  if (checkBox) checkBox.hidden = mode !== "detected";
}

async function startCameraScanner() {
  stopCameraScanner();
  qrScannerState.isDetected = false;
  setScannerStatusUi("starting");

  const video = document.getElementById("qrCameraVideo");
  if (!video) return;

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
    setScannerStatusUi("blocked");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    // If user navigated away while permission dialog was open, stop immediately
    if (currentView !== "scan-qr") {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }

    qrScannerState.stream = stream;
    video.srcObject = stream;
    await video.play();
    qrScannerState.isRunning = true;
    setScannerStatusUi("live");
    scheduleNextVideoScanFrame();
  } catch (err) {
    // Graceful fallback (no camera, denied permission, or non-HTTPS)
    setScannerStatusUi("blocked");
  }
}

function stopCameraScanner() {
  qrScannerState.isRunning = false;
  qrScannerState.isDecoding = false;

  if (qrScannerState.rafId) {
    cancelAnimationFrame(qrScannerState.rafId);
    qrScannerState.rafId = null;
  }

  if (qrScannerState.stream) {
    try {
      qrScannerState.stream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      // Ignore track stop errors
    }
    qrScannerState.stream = null;
  }

  const video = document.getElementById("qrCameraVideo");
  if (video) {
    video.pause();
    video.srcObject = null;
  }

  isScannerFlashlightOn = false;
  const btnFlash = document.getElementById("btnToggleScannerFlash");
  if (btnFlash) {
    btnFlash.classList.remove("active-flash");
    btnFlash.setAttribute("aria-pressed", "false");
  }
  const viewport = document.getElementById("qrFigmaViewport");
  if (viewport) {
    viewport.classList.remove("camera-live", "flash-on");
  }
}

function scheduleNextVideoScanFrame() {
  if (!qrScannerState.isRunning) return;
  qrScannerState.rafId = requestAnimationFrame(scanVideoFrameTick);
}

async function scanVideoFrameTick(now) {
  if (!qrScannerState.isRunning) return;

  if (now - qrScannerState.lastScanTs >= 160 && !qrScannerState.isDecoding) {
    qrScannerState.lastScanTs = now;
    const video = document.getElementById("qrCameraVideo");
    const canvas = document.getElementById("qrCameraCanvas");

    if (video && canvas && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      qrScannerState.isDecoding = true;
      try {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const rawCode = await decodeCanvasForQrOrBarcode(canvas);
        if (rawCode) {
          const matched = handleDecodedQrPayload(rawCode, "camera");
          if (matched) {
            qrScannerState.isDecoding = false;
            return; // Stop scanning once matched
          }
        }
      } finally {
        qrScannerState.isDecoding = false;
      }
    }
  }

  scheduleNextVideoScanFrame();
}

function handleDecodedQrPayload(rawText, source) {
  const en = isEn();
  const matchedBox = parseRiloDropBoxCode(rawText);

  if (!matchedBox) {
    const now = Date.now();
    if (source !== "camera" || now - qrScannerState.lastInvalidToastTs > 2200) {
      qrScannerState.lastInvalidToastTs = now;
      const preview = String(rawText).slice(0, 28);
      showToast(
        en
          ? `Code "${preview}" is not a RILO Drop Box QR (RILO-BX-01..10)`
          : `Kode "${preview}" bukan QR Drop Box RILO (RILO-BX-01 s/d 10)`,
        false
      );
    }
    return false;
  }

  if (navigator.vibrate) {
    try { navigator.vibrate(70); } catch (e) {}
  }

  stopCameraScanner();
  qrScannerState.isDetected = true;
  qrScannerState.lastVerifiedBoxId = matchedBox.id;
  qrScannerState.lastScanSource = source;
  currentDepositSession.selectedBox = matchedBox;

  const badgeEl = document.getElementById("qrDetectedCodeBadge");
  if (badgeEl) badgeEl.textContent = matchedBox.id;

  setScannerStatusUi(
    "detected",
    en ? `Verified: ${matchedBox.id}` : `Terdeteksi: ${matchedBox.id}`
  );

  renderQrDetectedBox();
  showToast(
    en ? `QR Detected: ${matchedBox.name}` : `QR Terdeteksi: ${matchedBox.name}`,
    true
  );
  return true;
}

async function decodeImageSourceUrl(imageUrl, sourceLabel = "image") {
  const en = isEn();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = async () => {
      try {
        const canvas = document.getElementById("qrCameraCanvas") || document.createElement("canvas");
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const rawCode = await decodeCanvasForQrOrBarcode(canvas);
        if (!rawCode) {
          showToast(
            en
              ? "No QR or barcode found in that image"
              : "QR atau barcode tidak terdeteksi pada gambar tersebut",
            false
          );
          resolve(false);
          return;
        }
        resolve(handleDecodedQrPayload(rawCode, sourceLabel));
      } catch (err) {
        showToast(
          en ? "Failed to read image for QR scan" : "Gagal membaca gambar untuk scan QR",
          false
        );
        resolve(false);
      }
    };
    img.onerror = () => {
      showToast(en ? "Could not load selected image" : "Gambar tidak dapat dimuat", false);
      resolve(false);
    };
    img.src = imageUrl;
  });
}

async function scanQrFromImageFile(file) {
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);
  try {
    await decodeImageSourceUrl(objectUrl, "image");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function toggleScannerFlash() {
  const en = isEn();
  const btnFlash = document.getElementById("btnToggleScannerFlash");
  const viewport = document.getElementById("qrFigmaViewport");

  isScannerFlashlightOn = !isScannerFlashlightOn;
  let hardwareTorchApplied = false;

  if (qrScannerState.stream) {
    const track = qrScannerState.stream.getVideoTracks()[0];
    if (track && typeof track.getCapabilities === "function") {
      const caps = track.getCapabilities();
      if (caps && caps.torch) {
        try {
          await track.applyConstraints({ advanced: [{ torch: isScannerFlashlightOn }] });
          hardwareTorchApplied = true;
        } catch (e) {
          hardwareTorchApplied = false;
        }
      }
    }
  }

  if (btnFlash) {
    btnFlash.classList.toggle("active-flash", isScannerFlashlightOn);
    btnFlash.setAttribute("aria-pressed", String(isScannerFlashlightOn));
  }
  if (viewport) viewport.classList.toggle("flash-on", isScannerFlashlightOn);

  const msg = isScannerFlashlightOn
    ? (hardwareTorchApplied
      ? (en ? "Camera flash enabled" : "Lampu flash kamera dinyalakan")
      : (en ? "Screen light boosted" : "Pencahayaan layar ditingkatkan"))
    : (en ? "Flashlight off" : "Lampu kilat dimatikan");

  showToast(msg, true);
}

function openDemoQrListModal() {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");
  if (!content) return;

  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${en ? "Demo Drop Point QR Codes" : "Daftar QR Code Drop Point (Demo)"}</h3>
      <p>${en ? "Scan any QR with another phone or tap Test Scan to decode it directly" : "Scan QR di bawah dari HP lain, atau klik Uji Scan untuk langsung mendeteksi gambar QR aslinya"}</p>
    </div>

    <div class="demo-qr-sheet-banner">
      <div>
        <strong>${en ? "Master Sheet (All 10 QR Codes)" : "Poster Lengkap 10 QR Drop Point"}</strong>
        <span>${en ? "View all 10 labeled Drop Box QRs in one printable sheet" : "Lihat seluruh 10 QR Drop Box lengkap dengan nama dalam satu gambar"}</span>
      </div>
      <button type="button" class="btn-demo-qr-mini btn-demo-qr-mini--primary" id="btnViewMasterQrSheet">
        ${en ? "Open Sheet" : "Lihat Poster"}
      </button>
    </div>

    <div class="demo-qr-grid">
      ${AppState.qrLocations.map((b) => `
        <div class="demo-qr-item-card">
          <img src="${escapeHtml(b.qrImage)}" alt="QR ${escapeHtml(b.name)}" data-zoom-qr="${escapeHtml(b.id)}" loading="lazy" />
          <span class="demo-qr-item-id">${escapeHtml(b.id)}</span>
          <div class="demo-qr-item-name">${escapeHtml(b.name)}</div>
          <div class="demo-qr-item-actions">
            <button type="button" class="btn-demo-qr-mini" data-zoom-qr="${escapeHtml(b.id)}">${en ? "Zoom" : "Perbesar"}</button>
            <button type="button" class="btn-demo-qr-mini btn-demo-qr-mini--primary" data-test-decode-qr="${escapeHtml(b.id)}">${en ? "Test Scan" : "Uji Scan"}</button>
          </div>
        </div>
      `).join("")}
    </div>

    <button type="button" class="btn-neutral-full" id="btnCloseDemoQrModal">${en ? "Close" : "Tutup"}</button>
  `;

  openModalSheet();

  const btnMaster = document.getElementById("btnViewMasterQrSheet");
  if (btnMaster) {
    btnMaster.addEventListener("click", () => {
      openQrPreviewModal(
        "assets/qr-drop-points/RILO-All-Drop-Points-QR-Sheet.png",
        en ? "All 10 Bintaro Drop Points QR Sheet" : "Daftar 10 QR Smart Drop Box Bintaro",
        en ? "Printable high-resolution PNG containing RILO-BX-01 through RILO-BX-10" : "Gambar PNG resolusi tinggi berisi RILO-BX-01 s/d RILO-BX-10",
        null
      );
    });
  }

  content.querySelectorAll("[data-zoom-qr]").forEach((el) => {
    el.addEventListener("click", () => {
      const box = AppState.qrLocations.find((x) => x.id === el.dataset.zoomQr);
      if (box) {
        openQrPreviewModal(box.qrImage, box.name, `${box.id} · ${box.location}`, box);
      }
    });
  });

  content.querySelectorAll("[data-test-decode-qr]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const box = AppState.qrLocations.find((x) => x.id === btn.dataset.testDecodeQr);
      if (!box) return;
      closeModalSheet();
      await decodeImageSourceUrl(box.qrImage, "image");
    });
  });

  const btnClose = document.getElementById("btnCloseDemoQrModal");
  if (btnClose) btnClose.addEventListener("click", closeModalSheet);
}

function openQrPreviewModal(imgPath, title, subtitle, box) {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");
  if (!content) return;

  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${escapeHtml(title)}</h3>
      <p>${escapeHtml(subtitle)}</p>
    </div>
    <div class="demo-qr-preview-full">
      <img src="${escapeHtml(imgPath)}" alt="${escapeHtml(title)}" />
    </div>
    ${box ? `
      <button type="button" class="btn-primary-full" id="btnDecodePreviewQr">
        ${ICONS.scanQr}
        <span>${en ? "Test Real QR Decode" : "Uji Scan QR Ini Sekarang"}</span>
      </button>
    ` : ""}
    <button type="button" class="btn-neutral-full mt-2" id="btnBackToDemoQrList">
      ${en ? "Back to QR List" : "Kembali ke Daftar QR"}
    </button>
  `;

  const btnDecode = document.getElementById("btnDecodePreviewQr");
  if (btnDecode && box) {
    btnDecode.addEventListener("click", async () => {
      closeModalSheet();
      await decodeImageSourceUrl(box.qrImage, "image");
    });
  }

  const btnBack = document.getElementById("btnBackToDemoQrList");
  if (btnBack) btnBack.addEventListener("click", openDemoQrListModal);
}

function setupScannerControls() {
  const btnFlash = document.getElementById("btnToggleScannerFlash");
  if (btnFlash) {
    btnFlash.addEventListener("click", toggleScannerFlash);
  }

  const btnUpload = document.getElementById("btnScanFromImage");
  const fileInput = document.getElementById("qrImageFileInput");
  if (btnUpload && fileInput) {
    btnUpload.addEventListener("click", () => {
      fileInput.value = "";
      fileInput.click();
    });
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) scanQrFromImageFile(file);
    });
  }

  const btnDemoList = document.getElementById("btnOpenDemoQrList");
  if (btnDemoList) {
    btnDemoList.addEventListener("click", openDemoQrListModal);
  }

  const btnRetryCam = document.getElementById("btnRetryCameraScan");
  if (btnRetryCam) {
    btnRetryCam.addEventListener("click", () => {
      qrScannerState.isDetected = false;
      startCameraScanner();
    });
  }

  const btnRescan = document.getElementById("btnRescanQrInline");
  if (btnRescan) {
    btnRescan.addEventListener("click", () => {
      qrScannerState.isDetected = false;
      qrScannerState.lastVerifiedBoxId = null;
      renderQrDetectedBox();
      startCameraScanner();
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && qrScannerState.isRunning) {
      stopCameraScanner();
    } else if (!document.hidden && currentView === "scan-qr" && !qrScannerState.isDetected) {
      startCameraScanner();
    }
  });
}

function openQrScanFlow() {
  if (!currentDepositSession.selectedBox) {
    currentDepositSession.selectedBox = AppState.qrLocations[0];
  }
  qrScannerState.isDetected = false;
  qrScannerState.lastVerifiedBoxId = null;
  renderQrDetectedBox();
  switchView("scan-qr");
}

function renderQrDetectedBox() {
  const container = document.getElementById("qrDetectedHubCard");
  if (!container) return;

  const box = currentDepositSession.selectedBox || AppState.qrLocations[0];
  const en = isEn();
  const isVerifiedScan = qrScannerState.isDetected && qrScannerState.lastVerifiedBoxId === box.id;
  const sourceLabel = qrScannerState.lastScanSource === "camera"
    ? (en ? "Verified via Live Camera QR" : "Terverifikasi via Scan Kamera")
    : (en ? "Verified via QR Image Scan" : "Terverifikasi via Scan Gambar QR");

  container.innerHTML = `
    ${isVerifiedScan ? `
      <div class="dhp-verified-banner">
        <span class="dhp-verified-left">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
          <span>${escapeHtml(sourceLabel)} (${escapeHtml(box.id)})</span>
        </span>
        <button type="button" class="dhp-rescan-link" id="btnCardRescanQr">${t("scanRescan")}</button>
      </div>
    ` : ""}
    <div class="dhp-head">
      <strong>${escapeHtml(box.name)}</strong>
      <span class="status-pill-ready">${escapeHtml(en ? box.statusEn : box.status)}</span>
    </div>
    <div class="dhp-desc">
      ${escapeHtml(box.location)} · ${escapeHtml(box.distance)}<br>
      <strong class="text-wine">${escapeHtml(en ? box.slotsAvailableEn : box.slotsAvailable)}</strong> · ${escapeHtml(box.operatingHours)}
    </div>
    <div class="dhp-select-wrap">
      <label class="form-label" for="selectQrBoxDropdown">${en ? "Or pick drop box manually" : "Atau pilih titik drop box manual"}</label>
      <select id="selectQrBoxDropdown" class="field-input">
        ${AppState.qrLocations.map((b) => `<option value="${escapeHtml(b.id)}" ${b.id === box.id ? "selected" : ""}>${escapeHtml(b.id)} · ${escapeHtml(b.name)} (${escapeHtml(b.distance)})</option>`).join("")}
      </select>
    </div>
    <button type="button" class="btn-primary-full" id="btnConfirmQrScanAction">
      ${ICONS.scanQr}
      <span>${t("btnConnectBox")}</span>
    </button>
  `;

  const rescanBtn = document.getElementById("btnCardRescanQr");
  if (rescanBtn) {
    rescanBtn.addEventListener("click", () => {
      qrScannerState.isDetected = false;
      qrScannerState.lastVerifiedBoxId = null;
      renderQrDetectedBox();
      startCameraScanner();
    });
  }

  const dropdown = document.getElementById("selectQrBoxDropdown");
  if (dropdown) {
    dropdown.addEventListener("change", () => {
      const next = AppState.qrLocations.find((b) => b.id === dropdown.value);
      if (next) {
        currentDepositSession.selectedBox = next;
        qrScannerState.isDetected = false;
        qrScannerState.lastVerifiedBoxId = null;
        renderQrDetectedBox();
      }
    });
  }

  const connectBtn = document.getElementById("btnConfirmQrScanAction");
  if (connectBtn) {
    connectBtn.addEventListener("click", () => {
      stopCameraScanner();
      connectBtn.disabled = true;
      connectBtn.textContent = en ? "Connecting..." : "Menghubungkan...";
      setTimeout(() => {
        updateActiveHubDisplay(box);
        showToast(en ? `Connected to ${box.name}` : `Terhubung ke ${box.name}`, true);
        switchView("deposit-input");
        renderDepositItems();
      }, 280);
    });
  }
}

function updateActiveHubDisplay(box) {
  const titleEl = document.getElementById("activeHubTitle");
  const subEl = document.getElementById("activeHubSubtitle");
  if (titleEl) titleEl.textContent = box.name;
  if (subEl) subEl.textContent = `${box.location} · ${isEn() ? box.slotsAvailableEn : box.slotsAvailable}`;
}

function openStationPickerModal() {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");

  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${en ? "Switch Drop Box Station" : "Pilih Titik Smart Drop Box"}</h3>
      <p>${en ? "Choose an active Bintaro station for this deposit" : "Pilih lokasi box aktif di kawasan Bintaro"}</p>
    </div>
    <div class="wallet-channel-select-list">
      ${AppState.qrLocations.map((b) => {
        const isCurrent = currentDepositSession.selectedBox && currentDepositSession.selectedBox.id === b.id;
        return `
          <button type="button" class="wallet-channel-row ${isCurrent ? "is-active" : ""}" data-pick-station="${escapeHtml(b.id)}">
            <div class="wcr-left">
              <div class="wcr-logo-box wcr-logo-box--icon">${ICONS.pin}</div>
              <div class="wcr-info">
                <strong>${escapeHtml(b.name)}</strong>
                <span>${escapeHtml(b.location)} · ${escapeHtml(b.distance)}</span>
              </div>
            </div>
            <span class="status-pill-ready">${isCurrent ? (en ? "Active" : "Aktif") : (en ? "Select" : "Pilih")}</span>
          </button>
        `;
      }).join("")}
    </div>
    <button type="button" class="btn-neutral-full" id="btnCloseStationModal">${en ? "Close" : "Tutup"}</button>
  `;

  openModalSheet();

  content.querySelectorAll("[data-pick-station]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const box = AppState.qrLocations.find((b) => b.id === btn.dataset.pickStation);
      if (box) {
        currentDepositSession.selectedBox = box;
        updateActiveHubDisplay(box);
        closeModalSheet();
        showToast(en ? `Station switched to ${box.name}` : `Titik setor diganti ke ${box.name}`, true);
      }
    });
  });

  const closeBtn = document.getElementById("btnCloseStationModal");
  if (closeBtn) closeBtn.addEventListener("click", closeModalSheet);
}
