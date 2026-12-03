/**
 * RILO Mobile App - Interactive Engine v4.0 (Bintaro Edition)
 * Single source of truth stats, safe HTML escaping, localStorage persistence,
 * accessible modal sheets (Escape + focus restore), zero native confirm().
 */

const currentDepositSession = {
  selectedBox: null,
  activeMode: "piece", // 'piece' | 'kg'
  pieceCounts: {},
  kgWeights: {}
};

let homeMapInstance = null;
let fullMapInstance = null;
let currentView = "home";
let authMode = "signin";
let activeDepositCategory = "all";
let activeNewsCategory = "all";
let activeTxStatusFilter = "all";
let activeRewardFilter = "all";
let mapSearchQuery = "";
let expandedStationId = null;
let isScannerFlashlightOn = false;
let selectedPayoutDenom = 1000;
let lastFocusedBeforeModal = null;

const bankTransferState = {
  selectedBank: null,
  accountNumber: "",
  accountName: "",
  selectedDenom: 2500
};

// === HELPERS ===
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmt(n) {
  const locale = AppState.currentLang === "en" ? "en-US" : "id-ID";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
}

function formatDate(dStr) {
  try {
    const lang = AppState.currentLang === "en" ? "en-US" : "id-ID";
    return new Date(dStr + "T12:00:00").toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  } catch (e) {
    return dStr;
  }
}

function t(key) {
  const lang = AppState.currentLang || "id";
  const dict = AppState.translations[lang] || AppState.translations.id;
  return dict[key] || key;
}

function isEn() {
  return AppState.currentLang === "en";
}

// Single Source of Truth for all weight, CO2, material, and challenge metrics
function computeUserStats() {
  const deposits = AppState.deposits || [];
  let totalWeight = 0;
  let totalPointsEarned = 0;
  let userBottles = 0;
  const materials = { pet: 0, paper: 0, metal: 0, carton: 0, glass: 0 };

  deposits.forEach((tx) => {
    totalWeight += Number(tx.weightApprox) || 0;
    totalPointsEarned += Number(tx.pointsEarned) || 0;
    userBottles += Number(tx.bottlesCount) || 0;
    if (tx.materials) {
      Object.entries(tx.materials).forEach(([k, v]) => {
        if (materials[k] !== undefined) {
          materials[k] += Number(v) || 0;
        }
      });
    }
  });

  totalWeight = Math.round(totalWeight * 10) / 10;
  const co2Avoided = Math.round(totalWeight * 1.5 * 10) / 10;
  const treesEquivalent = Math.round((co2Avoided / 15.3) * 10) / 10;

  const challenge = AppState.monthlyChallenge || { communityBaseBottles: 712, targetBottles: 1000 };
  const bottlesTotal = challenge.communityBaseBottles + userBottles;
  const challengePct = Math.min(100, Math.round((bottlesTotal / challenge.targetBottles) * 100));

  return {
    totalWeight,
    totalPointsEarned,
    completedDeposits: deposits.length,
    co2Avoided,
    treesEquivalent,
    bottlesTotal,
    targetBottles: challenge.targetBottles,
    challengePct,
    materials
  };
}

// === TOAST NOTIFICATION ===
let toastTimer;
function showToast(message, isSuccess = true) {
  const toast = document.getElementById("mobileToastBar");
  if (!toast) return;

  const iconEl = document.getElementById("toastBarIcon");
  const msgEl = document.getElementById("toastBarMsg");
  if (iconEl) iconEl.innerHTML = isSuccess ? ICONS.checkSm : ICONS.alert;
  if (msgEl) msgEl.textContent = message;

  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("visible");
  }, 3000);
}

// === BOOTSTRAP ===
document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

function initApp() {
  setupAuth();
  setupLanguage();
  setupNavigation();
  setupModalEvents();
  setupHeaderNotifications();
  setupScannerControls();
  setupDepositControls();
  setupHistoryFilters();
  setupRewardControls();
  setupNewsCategoryChips();
  setupMapSearch();
  setupProfileControls();

  syncAuthVisibility();
  applyLanguageTranslations();
  renderAllViews();

  if (AppState.auth.isLoggedIn) {
    setTimeout(initBintaroHomeMap, 180);
  }
}

// === 1. AUTHENTICATION ===
function syncAuthVisibility() {
  const authScreen = document.getElementById("authOverlayScreen");
  const workspace = document.getElementById("appWorkspace");
  const loggedIn = Boolean(AppState.auth && AppState.auth.isLoggedIn);

  if (authScreen) authScreen.hidden = loggedIn;
  if (workspace) workspace.hidden = !loggedIn;
}

function setupAuth() {
  const tabSignIn = document.getElementById("tabAuthSignIn");
  const tabSignUp = document.getElementById("tabAuthSignUp");
  const authForm = document.getElementById("authCredentialsForm");
  const btnGoogle = document.getElementById("btnGoogleSignInAction");
  const btnGuest = document.getElementById("btnGuestDemoAction");
  const extraFields = document.getElementById("authSignUpExtraFields");
  const submitLabel = document.getElementById("authSubmitBtnText");

  if (tabSignIn && tabSignUp) {
    tabSignIn.addEventListener("click", () => {
      authMode = "signin";
      tabSignIn.classList.add("active");
      tabSignIn.setAttribute("aria-selected", "true");
      tabSignUp.classList.remove("active");
      tabSignUp.setAttribute("aria-selected", "false");
      if (submitLabel) submitLabel.textContent = t("btnEmailLogin");
      if (extraFields) extraFields.hidden = true;
    });

    tabSignUp.addEventListener("click", () => {
      authMode = "signup";
      tabSignUp.classList.add("active");
      tabSignUp.setAttribute("aria-selected", "true");
      tabSignIn.classList.remove("active");
      tabSignIn.setAttribute("aria-selected", "false");
      if (submitLabel) submitLabel.textContent = t("tabSignUp");
      if (extraFields) extraFields.hidden = false;
    });
  }

  if (btnGoogle) {
    btnGoogle.addEventListener("click", () => {
      completeLogin("google", isEn() ? "Signed in with Google" : "Masuk dengan Google berhasil");
    });
  }

  if (authForm) {
    authForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const emailEl = document.getElementById("authInputEmail");
      const passEl = document.getElementById("authInputPassword");
      const nameEl = document.getElementById("authInputName");

      const email = emailEl ? emailEl.value.trim() : "";
      const pass = passEl ? passEl.value.trim() : "";
      const name = nameEl ? nameEl.value.trim() : "";

      if (!email || !email.includes("@")) {
        showToast(isEn() ? "Enter a valid email address" : "Masukkan alamat email yang valid", false);
        if (emailEl) emailEl.focus();
        return;
      }
      if (!pass || pass.length < 4) {
        showToast(isEn() ? "Password must be at least 4 characters" : "Kata sandi minimal 4 karakter", false);
        if (passEl) passEl.focus();
        return;
      }
      if (authMode === "signup" && name) {
        AppState.user.name = name;
        AppState.user.avatar = name[0].toUpperCase();
      }
      AppState.user.email = email;

      completeLogin("email", isEn() ? "Signed in to RILO Bintaro" : "Berhasil masuk ke RILO Bintaro");
    });
  }

  if (btnGuest) {
    btnGuest.addEventListener("click", () => {
      completeLogin("guest", isEn() ? "Demo mode active" : "Mode demo aktif");
    });
  }

  const handleLogoutClick = () => {
    openConfirmModal({
      title: isEn() ? "Sign out of RILO" : "Keluar dari akun RILO",
      message: isEn()
        ? "You can sign back in anytime. Saved local demo data will remain stored."
        : "Kamu dapat masuk kembali kapan saja. Data simulasi lokal tetap tersimpan.",
      confirmLabel: t("btnLogout"),
      cancelLabel: isEn() ? "Cancel" : "Batal",
      isDanger: true,
      onConfirm: () => {
        AppState.auth.isLoggedIn = false;
        persistAppState();
        syncAuthVisibility();
        switchView("home");
        showToast(isEn() ? "Signed out" : "Berhasil keluar akun", true);
      }
    });
  };

  const btnLogout = document.getElementById("btnLogoutAppAction");
  const btnProfLogout = document.getElementById("btnProfileLogout");
  if (btnLogout) btnLogout.addEventListener("click", handleLogoutClick);
  if (btnProfLogout) btnProfLogout.addEventListener("click", handleLogoutClick);
}

function completeLogin(method, toastMsg) {
  AppState.auth.isLoggedIn = true;
  AppState.auth.loginMethod = method;
  persistAppState();
  syncAuthVisibility();
  renderAllViews();
  showToast(toastMsg, true);
  setTimeout(initBintaroHomeMap, 200);
}

// === 2. LANGUAGE (ID | EN) ===
function setupLanguage() {
  document.addEventListener("click", (e) => {
    const langBtn = e.target.closest(".lang-btn[data-lang]");
    if (!langBtn) return;
    const nextLang = langBtn.dataset.lang;
    if (nextLang && nextLang !== AppState.currentLang) {
      setLanguage(nextLang);
    }
  });
}

function setLanguage(lang) {
  AppState.currentLang = lang;
  document.documentElement.lang = lang;
  persistAppState();

  document.querySelectorAll(".lang-btn[data-lang]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });

  applyLanguageTranslations();
  renderAllViews();
  renderDepositItems();
  if (currentView === "scan-qr") renderQrDetectedBox();
  if (currentView === "map-full") renderFullMapBoxList();
  updateScreenHeading(currentView);
  showToast(lang === "en" ? "Language switched to English" : "Bahasa diubah ke Bahasa Indonesia", true);
}

function applyLanguageTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    el.textContent = t(key);
  });
  document.querySelectorAll(".lang-btn[data-lang]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === AppState.currentLang);
  });
}

// === 3. NAVIGATION & ROUTER ===
function updateScreenHeading(viewName) {
  const headingEl = document.getElementById("appMainHeading");
  if (!headingEl) return;

  const mapTitleKey = {
    home: "navHome",
    transactions: "historyTitle",
    rewards: "navReward",
    more: "navMore",
    "scan-qr": "scanTitle",
    "deposit-input": "navDeposit",
    "my-vouchers": "myVouchersTitle",
    "map-full": "fullMapTitle",
    "community-news": "newsPortalTitle",
    impact: "impactTitle",
    learn: "learnTitle",
    profile: "profileTitle"
  };

  headingEl.textContent = t(mapTitleKey[viewName] || "navHome");
}

function switchView(viewName) {
  const prevView = currentView;
  if (prevView === "scan-qr" && viewName !== "scan-qr") {
    stopCameraScanner();
  }
  currentView = viewName;

  document.querySelectorAll(".view-panel").forEach((panel) => {
    panel.classList.remove("active");
  });

  const target = document.getElementById(`panel-${viewName}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".bnd-item[data-nav]").forEach((btn) => {
    const isActive = btn.dataset.nav === viewName;
    btn.classList.toggle("active", isActive);
    if (isActive) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });

  updateScreenHeading(viewName);

  const scrollArea = document.getElementById("mainScrollView");
  if (scrollArea) scrollArea.scrollTo({ top: 0, behavior: "auto" });

  if (viewName === "home") {
    setTimeout(() => {
      if (homeMapInstance) homeMapInstance.invalidateSize();
    }, 180);
  } else if (viewName === "scan-qr") {
    renderQrDetectedBox();
    if (!qrScannerState.isDetected) {
      startCameraScanner();
    }
  } else if (viewName === "map-full") {
    renderFullMapBoxList();
    setTimeout(initFullBintaroMap, 180);
  } else if (viewName === "transactions") {
    renderTransactions();
  } else if (viewName === "rewards") {
    renderRewards();
  } else if (viewName === "impact") {
    renderImpact();
  } else if (viewName === "my-vouchers") {
    renderMyVouchers();
  } else if (viewName === "profile") {
    renderProfile();
  }
}

function setupNavigation() {
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.nav;
      if (target === "deposit") {
        openQrScanFlow();
      } else {
        switchView(target);
      }
    });
  });

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-go]");
    if (!trigger) return;
    const page = trigger.dataset.go;
    if (page === "deposit") {
      openQrScanFlow();
    } else {
      switchView(page);
    }
  });

  const btnReset = document.getElementById("btnResetDemo");
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      openConfirmModal({
        title: t("btnResetDemo"),
        message: isEn()
          ? "Restore points, deposits, vouchers, and addresses to initial sample data?"
          : "Kembalikan saldo poin, riwayat setoran, voucher, dan buku alamat ke data awal?",
        confirmLabel: isEn() ? "Reset data" : "Reset data",
        cancelLabel: isEn() ? "Cancel" : "Batal",
        isDanger: true,
        onConfirm: () => {
          resetAppState();
          currentDepositSession.pieceCounts = {};
          currentDepositSession.kgWeights = {};
          applyLanguageTranslations();
          renderAllViews();
          renderDepositItems();
          showToast(isEn() ? "Demo data restored" : "Data demo dikembalikan ke awal", true);
          switchView("home");
        }
      });
    });
  }
}

// === 4. HEADER NOTIFICATIONS ===
function setupHeaderNotifications() {
  const btn = document.getElementById("btnHeaderNotifications");
  if (!btn) return;
  btn.addEventListener("click", openNotificationsModal);
}

function updateNotificationDot() {
  const badge = document.getElementById("headerNotifBadge");
  if (!badge) return;
  const unreadCount = (AppState.notifications || []).filter((n) => n.unread).length;
  badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
  badge.hidden = unreadCount === 0;
}

function openNotificationsModal() {
  const box = document.getElementById("modalSheetDynamicBox");
  const list = AppState.notifications || [];
  const en = isEn();

  box.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${en ? "Notifications" : "Notifikasi"}</h3>
      <p>${en ? "Recent point credits and Bintaro updates" : "Riwayat poin masuk dan pembaruan Bintaro"}</p>
    </div>
    <div>
      ${list.length === 0
        ? `<div class="empty-state-box">${en ? "No notifications yet" : "Belum ada notifikasi"}</div>`
        : list.map((n) => `
            <div class="notif-list-item ${n.unread ? "unread" : ""}">
              <strong>${escapeHtml(en ? n.titleEn : n.title)}</strong>
              <p>${escapeHtml(en ? n.bodyEn : n.body)}</p>
              <time>${escapeHtml(en ? n.timeEn : n.time)}</time>
            </div>
          `).join("")}
    </div>
    <button type="button" class="btn-neutral-full" id="btnCloseNotifModal">${en ? "Close" : "Tutup"}</button>
  `;

  (AppState.notifications || []).forEach((n) => { n.unread = false; });
  persistAppState();
  updateNotificationDot();

  openModalSheet();
  const closeBtn = document.getElementById("btnCloseNotifModal");
  if (closeBtn) closeBtn.addEventListener("click", closeModalSheet);
}

// === 5. BINTARO MAPS (LEAFLET WITH LOADING & OFFLINE FALLBACK) ===
function renderMapOfflineFallback(containerEl) {
  const en = isEn();
  containerEl.innerHTML = `
    <div class="map-loading-placeholder">
      ${ICONS.mapLocation}
      <span>${en ? "Map unavailable offline. 10 Bintaro Drop Boxes listed below." : "Peta tidak tersedia saat offline. 10 titik Bintaro tersedia di daftar."}</span>
    </div>
  `;
}

function initBintaroHomeMap() {
  const mapEl = document.getElementById("homeDropMap");
  if (!mapEl) return;
  if (homeMapInstance) {
    homeMapInstance.invalidateSize();
    return;
  }

  if (typeof L === "undefined") {
    renderMapOfflineFallback(mapEl);
    return;
  }

  try {
    const loader = document.getElementById("homeMapLoadingState");
    if (loader) loader.remove();

    homeMapInstance = L.map("homeDropMap", {
      center: [-6.2840, 106.7275],
      zoom: 14,
      zoomControl: false,
      attributionControl: false
    });

    const tile = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 19 }
    );
    tile.addTo(homeMapInstance);

    AppState.qrLocations.forEach((box) => {
      const customIcon = L.divIcon({
        className: "custom-leaflet-marker",
        html: `<div class="rilo-map-marker">R</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([box.lat, box.lng], { icon: customIcon }).addTo(homeMapInstance);
      marker.bindPopup(`
        <div>
          <strong>${escapeHtml(box.name)}</strong><br>
          <span>${escapeHtml(box.location)} · ${escapeHtml(box.distance)}</span><br>
          <small>${escapeHtml(isEn() ? box.slotsAvailableEn : box.slotsAvailable)}</small>
        </div>
      `);
    });
  } catch (e) {
    renderMapOfflineFallback(mapEl);
  }
}

function initFullBintaroMap() {
  const fullEl = document.getElementById("fullDropMapContainer");
  if (!fullEl) return;
  if (fullMapInstance) {
    fullMapInstance.invalidateSize();
    return;
  }

  if (typeof L === "undefined") {
    renderMapOfflineFallback(fullEl);
    return;
  }

  try {
    const loader = document.getElementById("fullMapLoadingState");
    if (loader) loader.remove();

    fullMapInstance = L.map("fullDropMapContainer", {
      center: [-6.2840, 106.7275],
      zoom: 14,
      zoomControl: true,
      attributionControl: false
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 19 }
    ).addTo(fullMapInstance);

    AppState.qrLocations.forEach((box) => {
      const customIcon = L.divIcon({
        className: "custom-leaflet-marker",
        html: `<div class="rilo-map-marker">R</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([box.lat, box.lng], { icon: customIcon }).addTo(fullMapInstance);
      marker.bindPopup(`
        <div>
          <strong>${escapeHtml(box.name)}</strong><br>
          <span>${escapeHtml(box.location)}</span><br>
          <small>${escapeHtml(isEn() ? box.slotsAvailableEn : box.slotsAvailable)}</small>
        </div>
      `);
    });
  } catch (e) {
    renderMapOfflineFallback(fullEl);
  }
}

function setupMapSearch() {
  const input = document.getElementById("inputSearchDropMap");
  if (!input) return;
  input.addEventListener("input", () => {
    mapSearchQuery = (input.value || "").trim().toLowerCase();
    renderFullMapBoxList();
  });
}

function renderFullMapBoxList() {
  const container = document.getElementById("fullMapListLocations");
  const countEl = document.getElementById("fullMapCountText");
  if (!container) return;

  const en = isEn();
  const list = AppState.qrLocations.filter((b) => {
    if (!mapSearchQuery) return true;
    return (
      b.name.toLowerCase().includes(mapSearchQuery) ||
      b.location.toLowerCase().includes(mapSearchQuery) ||
      (b.address && b.address.toLowerCase().includes(mapSearchQuery))
    );
  });

  if (countEl) {
    countEl.textContent = en ? `${list.length} stations ready` : `${list.length} titik siap terima`;
  }

  if (list.length === 0) {
    container.innerHTML = `<div class="empty-state-box">${en ? "No drop box matches your search" : "Tidak ada titik yang cocok dengan pencarian"}</div>`;
    return;
  }

  container.innerHTML = list.map((b) => {
    const isExpanded = expandedStationId === b.id;
    const statusText = en ? b.statusEn : b.status;
    const slotsText = en ? b.slotsAvailableEn : b.slotsAvailable;

    return `
      <div class="box-station-card ${isExpanded ? "expanded" : ""}">
        <button type="button" class="bsc-toggle-btn" data-toggle-station="${escapeHtml(b.id)}" aria-expanded="${isExpanded}">
          <div class="bsc-meta">
            <strong>${escapeHtml(b.name)}</strong>
            <span>${escapeHtml(b.location)}</span>
          </div>
          <div class="bsc-badges">
            <span class="bsc-dist-pill tabular-num">${escapeHtml(b.distance)}</span>
            <span class="bsc-chevron-icon" aria-hidden="true">${ICONS.chevronDown}</span>
          </div>
        </button>
        ${isExpanded ? `
          <div class="bsc-expanded-detail">
            <div class="bed-row"><span>${en ? "Status" : "Status"}</span><strong class="text-eco">${escapeHtml(statusText)}</strong></div>
            <div class="bed-row"><span>${en ? "Address" : "Alamat lengkap"}</span><strong>${escapeHtml(b.address)}</strong></div>
            <div class="bed-row"><span>${en ? "Facility" : "Tipe fasilitas"}</span><strong>${escapeHtml(b.type)}</strong></div>
            <div class="bed-row"><span>${en ? "Capacity" : "Kapasitas"}</span><strong class="text-eco">${escapeHtml(slotsText)}</strong></div>
            <div class="bed-row"><span>${en ? "Hours" : "Jam operasional"}</span><strong>${escapeHtml(b.operatingHours)}</strong></div>
            <div class="bed-row"><span>${en ? "Accepted" : "Kemasan diterima"}</span><strong>${escapeHtml(b.accepted)}</strong></div>
            ${b.note ? `<div class="bed-note-box">${escapeHtml(b.note)}</div>` : ""}
            <button type="button" class="btn-secondary-full" data-focus-station="${escapeHtml(b.id)}">
              ${en ? "Focus on map" : "Arahkan peta ke titik ini"}
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-toggle-station]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.toggleStation;
      expandedStationId = expandedStationId === id ? null : id;
      renderFullMapBoxList();
      if (expandedStationId) focusMapStationMarker(expandedStationId, false);
    });
  });

  container.querySelectorAll("[data-focus-station]").forEach((btn) => {
    btn.addEventListener("click", () => {
      focusMapStationMarker(btn.dataset.focusStation, true);
    });
  });
}

function focusMapStationMarker(boxId, notify = true) {
  const box = AppState.qrLocations.find((x) => x.id === boxId);
  if (box && fullMapInstance) {
    fullMapInstance.setView([box.lat, box.lng], 16, { animate: true });
    if (notify) {
      showToast(isEn() ? `Map centered on ${box.name}` : `Peta diarahkan ke ${box.name}`, true);
    }
  }
}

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
    <button type="button" class="btn-neutral-full" id="btnBackToDemoQrList" style="margin-top:8px;">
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

// === 7. DEPOSIT INPUT ENGINE (FIXED SINGLE LISTENER & RECONCILED CALCULATION) ===
function setupDepositControls() {
  const pillPiece = document.getElementById("pillModePiece");
  const pillKg = document.getElementById("pillModeKg");
  const panelPiece = document.getElementById("panelPieceItems");
  const panelKg = document.getElementById("panelKgItems");
  const catBar = document.getElementById("depositPieceCategoryChips");
  const btnStation = document.getElementById("btnOpenStationPicker");
  const btnConfirm = document.getElementById("btnConfirmDepositAction");

  if (btnStation) btnStation.addEventListener("click", openStationPickerModal);

  if (pillPiece && pillKg) {
    pillPiece.addEventListener("click", () => {
      currentDepositSession.activeMode = "piece";
      pillPiece.classList.add("active");
      pillPiece.setAttribute("aria-selected", "true");
      pillKg.classList.remove("active");
      pillKg.setAttribute("aria-selected", "false");
      if (panelPiece) panelPiece.hidden = false;
      if (panelKg) panelKg.hidden = true;
      if (catBar) catBar.hidden = false;
      calculateDepositTotal();
    });

    pillKg.addEventListener("click", () => {
      currentDepositSession.activeMode = "kg";
      pillKg.classList.add("active");
      pillKg.setAttribute("aria-selected", "true");
      pillPiece.classList.remove("active");
      pillPiece.setAttribute("aria-selected", "false");
      if (panelPiece) panelPiece.hidden = true;
      if (panelKg) panelKg.hidden = false;
      if (catBar) catBar.hidden = true;
      calculateDepositTotal();
    });
  }

  if (catBar) {
    catBar.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-dep-cat]");
      if (!chip) return;
      catBar.querySelectorAll("[data-dep-cat]").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeDepositCategory = chip.dataset.depCat || "all";
      renderDepositItems();
    });
  }

  // Bound ONCE here (fixes multi-submit duplication bug)
  if (btnConfirm) {
    btnConfirm.addEventListener("click", submitFinalDeposit);
  }

  renderDepositItems();
}

function renderDepositItems() {
  const en = isEn();

  const pieceContainer = document.getElementById("panelPieceItems");
  if (pieceContainer) {
    const categories = [
      { idKey: "Botol Plastik PET", enKey: "PET Plastic Bottles" },
      { idKey: "Kaleng Minuman", enKey: "Beverage Cans" },
      { idKey: "Tutup Botol", enKey: "Bottle Caps" },
      { idKey: "Botol Kaca", enKey: "Glass Bottles" },
      { idKey: "Kemasan Karton Minuman", enKey: "Beverage Cartons" }
    ];

    let html = "";
    categories.forEach((cat) => {
      if (activeDepositCategory !== "all" && activeDepositCategory !== cat.idKey) return;
      const itemsInCat = AppState.itemsPerPiece.filter((i) => i.category === cat.idKey);
      html += `
        <div class="group-title-bar">
          <span>${escapeHtml(en ? cat.enKey : cat.idKey)}</span>
          <span class="group-title-count tabular-num">${itemsInCat.length} ${en ? "sizes" : "ukuran"}</span>
        </div>
      `;

      itemsInCat.forEach((item) => {
        const count = currentDepositSession.pieceCounts[item.id] || 0;
        const titleText = en ? item.labelEn : item.label;
        const unitText = en ? item.unitLabelEn : item.unitLabel;

        html += `
          <div class="piece-stepper-card ${count > 0 ? "has-items" : ""}" id="card_${escapeHtml(item.id)}">
            <div class="psc-left">
              <div class="psc-icon">${getMaterialIcon(item.iconType)}</div>
              <div class="psc-info">
                <strong>${escapeHtml(titleText)}</strong>
                <span class="tabular-num">+${item.pointsPerUnit} pts / ${escapeHtml(unitText)}</span>
              </div>
            </div>
            <div class="counter-stepper">
              <button type="button" class="btn-count-step" data-step-id="${escapeHtml(item.id)}" data-delta="-1" aria-label="${en ? "Decrease" : "Kurangi"} ${escapeHtml(titleText)}">−</button>
              <span class="count-display-num tabular-num" id="val_${escapeHtml(item.id)}">${count}</span>
              <button type="button" class="btn-count-step" data-step-id="${escapeHtml(item.id)}" data-delta="1" aria-label="${en ? "Increase" : "Tambah"} ${escapeHtml(titleText)}">+</button>
            </div>
          </div>
        `;
      });
    });

    pieceContainer.innerHTML = html;

    pieceContainer.querySelectorAll("[data-step-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.stepId;
        const delta = parseInt(btn.dataset.delta, 10);
        const current = currentDepositSession.pieceCounts[id] || 0;
        const next = Math.max(0, current + delta);
        currentDepositSession.pieceCounts[id] = next;

        const el = document.getElementById(`val_${id}`);
        if (el) el.textContent = String(next);
        const card = document.getElementById(`card_${id}`);
        if (card) card.classList.toggle("has-items", next > 0);
        calculateDepositTotal();
      });
    });
  }

  const kgContainer = document.getElementById("panelKgItems");
  if (kgContainer) {
    kgContainer.innerHTML = AppState.itemsPerKg.map((item) => {
      const w = currentDepositSession.kgWeights[item.id] || 0;
      const titleText = en ? item.labelEn : item.label;
      const descText = en ? item.descEn : item.desc;

      return `
        <div class="kg-material-card">
          <div class="kmc-head">
            <strong>${getMaterialIcon(item.iconType)} ${escapeHtml(titleText)}</strong>
            <span class="kmc-rate tabular-num">${item.rate} pts / kg</span>
          </div>
          <div class="kmc-desc">${escapeHtml(descText)}</div>
          <div class="kmc-input-row">
            <label for="kg_input_${escapeHtml(item.id)}" class="sr-only">${escapeHtml(titleText)}</label>
            <input type="number" class="field-input tabular-num" id="kg_input_${escapeHtml(item.id)}" data-kg-input="${escapeHtml(item.id)}" step="0.1" min="0" max="200" placeholder="0.0" value="${w > 0 ? w : ""}" />
            <span class="kmc-unit-label">kg</span>
          </div>
          <div class="quick-kg-chips">
            <button type="button" class="btn-quick-kg" data-quick-kg="${escapeHtml(item.id)}" data-add="0.5">+0.5 kg</button>
            <button type="button" class="btn-quick-kg" data-quick-kg="${escapeHtml(item.id)}" data-add="1">+1 kg</button>
            <button type="button" class="btn-quick-kg" data-quick-kg="${escapeHtml(item.id)}" data-add="2">+2 kg</button>
            <button type="button" class="btn-quick-kg" data-quick-kg="${escapeHtml(item.id)}" data-add="5">+5 kg</button>
          </div>
        </div>
      `;
    }).join("");

    kgContainer.querySelectorAll("[data-kg-input]").forEach((input) => {
      input.addEventListener("input", () => {
        const id = input.dataset.kgInput;
        currentDepositSession.kgWeights[id] = Math.max(0, parseFloat(input.value) || 0);
        calculateDepositTotal();
      });
    });

    kgContainer.querySelectorAll("[data-quick-kg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.quickKg;
        const add = parseFloat(btn.dataset.add);
        const current = currentDepositSession.kgWeights[id] || 0;
        const next = Math.round((current + add) * 10) / 10;
        currentDepositSession.kgWeights[id] = next;
        const inputEl = document.getElementById(`kg_input_${id}`);
        if (inputEl) inputEl.value = String(next);
        calculateDepositTotal();
      });
    });
  }

  calculateDepositTotal();
}

// Unified calculation used by both sticky preview AND final submit
function computeActiveDepositSummary() {
  const en = isEn();
  let totalPoints = 0;
  let totalCount = 0;
  let totalWeight = 0;
  let bottlesCount = 0;
  const materials = { pet: 0, paper: 0, metal: 0, carton: 0, glass: 0 };
  const summaryItems = [];

  if (currentDepositSession.activeMode === "piece") {
    AppState.itemsPerPiece.forEach((item) => {
      const qty = currentDepositSession.pieceCounts[item.id] || 0;
      if (qty > 0) {
        const w = qty * item.unitWeightKg;
        totalPoints += qty * item.pointsPerUnit;
        totalCount += qty;
        totalWeight += w;
        if (item.isBottle) bottlesCount += qty;
        if (materials[item.materialKey] !== undefined) {
          materials[item.materialKey] += w;
        }
        summaryItems.push(`${qty}x ${en ? item.labelEn : item.label}`);
      }
    });
  } else {
    AppState.itemsPerKg.forEach((item) => {
      const w = currentDepositSession.kgWeights[item.id] || 0;
      if (w > 0) {
        totalPoints += Math.round(w * item.rate);
        totalWeight += w;
        if (materials[item.materialKey] !== undefined) {
          materials[item.materialKey] += w;
        }
        summaryItems.push(`${fmt(w)} kg ${en ? item.labelEn : item.label}`);
      }
    });
  }

  const roundedWeight = Math.max(0, Math.round(totalWeight * 10) / 10);
  Object.keys(materials).forEach((k) => {
    materials[k] = Math.round(materials[k] * 100) / 100;
  });

  let summaryText = "";
  if (summaryItems.length <= 2) {
    summaryText = summaryItems.join(", ");
  } else {
    summaryText = `${summaryItems[0]}, ${summaryItems[1]} +${summaryItems.length - 2} ${en ? "more" : "lainnya"}`;
  }

  return {
    totalPoints,
    totalCount,
    totalWeight: roundedWeight > 0 ? roundedWeight : (totalPoints > 0 ? 0.1 : 0),
    bottlesCount,
    materials,
    summaryText
  };
}

function calculateDepositTotal() {
  const result = computeActiveDepositSummary();
  const estPtsEl = document.getElementById("checkoutTotalPointsDisplay");
  const estSubEl = document.getElementById("checkoutTotalSummaryDisplay");
  const btn = document.getElementById("btnConfirmDepositAction");

  if (estPtsEl) estPtsEl.textContent = `+${fmt(result.totalPoints)} pts`;
  if (estSubEl) {
    estSubEl.textContent = currentDepositSession.activeMode === "piece"
      ? `${result.totalCount} ${t("itemsSelected")}`
      : `${fmt(result.totalWeight)} ${t("kgRecorded")}`;
  }
  if (btn) btn.disabled = result.totalPoints <= 0;
}

function submitFinalDeposit() {
  const en = isEn();
  const summary = computeActiveDepositSummary();

  if (summary.totalPoints <= 0) {
    showToast(en ? "Select at least 1 item to deposit" : "Pilih minimal 1 jenis sampah untuk disetor", false);
    return;
  }

  const btn = document.getElementById("btnConfirmDepositAction");
  if (btn) {
    btn.disabled = true;
    btn.textContent = en ? "Recording..." : "Mencatat...";
  }

  setTimeout(() => {
    const box = currentDepositSession.selectedBox || AppState.qrLocations[0];
    const newTx = {
      id: `DEP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`,
      date: new Date().toISOString().slice(0, 10),
      time: en ? "Just now" : "Baru saja",
      qrBox: box.name,
      mode: currentDepositSession.activeMode === "piece" ? "Satuan (Per Piece)" : "Kiloan (Per Kg)",
      modeEn: currentDepositSession.activeMode === "piece" ? "By Piece" : "By Kg",
      summary: summary.summaryText,
      weightApprox: summary.totalWeight,
      pointsEarned: summary.totalPoints,
      bottlesCount: summary.bottlesCount,
      materials: summary.materials,
      status: "Selesai",
      statusEn: "Completed"
    };

    AppState.deposits.unshift(newTx);
    AppState.user.points += summary.totalPoints;
    AppState.notifications.unshift({
      id: `notif-${Date.now()}`,
      title: "Poin setoran masuk",
      titleEn: "Deposit points credited",
      body: `+${fmt(summary.totalPoints)} pts dari ${box.name}`,
      bodyEn: `+${fmt(summary.totalPoints)} pts from ${box.name}`,
      time: "Baru saja",
      timeEn: "Just now",
      unread: true
    });

    if (currentDepositSession.activeMode === "piece") {
      currentDepositSession.pieceCounts = {};
    } else {
      currentDepositSession.kgWeights = {};
    }

    persistAppState();
    if (btn) btn.textContent = t("btnConfirmDeposit");
    renderDepositItems();
    renderAllViews();
    showToast(en ? `Deposit recorded (+${fmt(summary.totalPoints)} pts)` : `Setoran tercatat (+${fmt(summary.totalPoints)} pts)`, true);
    switchView("transactions");
  }, 240);
}

// === 8. NEWS SECTION ===
function setupNewsCategoryChips() {
  const bar = document.getElementById("homeNewsAppChips");
  if (!bar) return;
  bar.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-news-cat]");
    if (!chip) return;
    bar.querySelectorAll("[data-news-cat]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeNewsCategory = chip.dataset.newsCat || "all";
    renderNewsSection();
  });
}

function renderNewsSection() {
  const container = document.getElementById("homeNewsCardsCarousel");
  const fullContainer = document.getElementById("allNewsFeedListContainer");
  const en = isEn();

  const list = (AppState.newsArticles || []).filter((n) => (
    activeNewsCategory === "all" ? true : n.category === activeNewsCategory
  ));

  if (container) {
    if (list.length === 0) {
      container.innerHTML = `<div class="empty-state-box">${en ? "No articles in this category" : "Belum ada berita di kategori ini"}</div>`;
    } else {
      container.innerHTML = list.map((item) => {
        const cat = en ? item.categoryEn : item.category;
        const title = en ? item.titleEn : item.title;
        const desc = en ? item.descEn : item.desc;
        const time = en ? item.timeAgoEn : item.timeAgo;

        return `
          <button type="button" class="news-card-btn" data-open-news="${escapeHtml(item.id)}">
            <div class="nfc-image-wrap">
              <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(title)}" loading="lazy" data-fallback-img="true" />
              <span class="nfc-badge-floating">${escapeHtml(cat)}</span>
            </div>
            <div class="nfc-body">
              <div class="nfc-meta-row">
                <span class="author">${escapeHtml(item.author)}</span>
                <span>·</span>
                <span>${escapeHtml(time)}</span>
              </div>
              <h3>${escapeHtml(title)}</h3>
              <p>${escapeHtml(desc)}</p>
            </div>
          </button>
        `;
      }).join("");
    }
    bindNewsOpenHandlers(container);
  }

  if (fullContainer) {
    fullContainer.innerHTML = (AppState.newsArticles || []).map((item) => {
      const cat = en ? item.categoryEn : item.category;
      const title = en ? item.titleEn : item.title;
      const time = en ? item.timeAgoEn : item.timeAgo;

      return `
        <button type="button" class="clean-item-card" data-open-news="${escapeHtml(item.id)}">
          <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(title)}" class="news-list-thumb" loading="lazy" data-fallback-img="true" />
          <div class="cic-text">
            <div class="news-detail-meta">
              <span class="news-category-pill">${escapeHtml(cat)}</span>
              <span>${escapeHtml(time)}</span>
            </div>
            <strong class="wrap-title">${escapeHtml(title)}</strong>
            <span>${escapeHtml(item.author)}</span>
          </div>
        </button>
      `;
    }).join("");
    bindNewsOpenHandlers(fullContainer);
  }
}

function bindNewsOpenHandlers(scopeEl) {
  scopeEl.querySelectorAll("[data-fallback-img]").forEach((img) => {
    img.addEventListener("error", () => {
      if (img.src !== ICONS.newsFallbackDataUri) {
        img.src = ICONS.newsFallbackDataUri;
      }
    });
  });

  scopeEl.querySelectorAll("[data-open-news]").forEach((btn) => {
    btn.addEventListener("click", () => openNewsDetailModal(btn.dataset.openNews));
  });
}

function openNewsDetailModal(newsId) {
  const item = (AppState.newsArticles || []).find((n) => n.id === newsId);
  if (!item) return;

  const en = isEn();
  const title = en ? item.titleEn : item.title;
  const content = en ? item.contentEn : item.content;
  const cat = en ? item.categoryEn : item.category;

  const modalBox = document.getElementById("modalSheetDynamicBox");
  modalBox.innerHTML = `
    <div class="news-detail-sheet">
      <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(title)}" data-fallback-img="true" />
      <div class="news-detail-meta">
        <span class="news-category-pill">${escapeHtml(cat)}</span>
        <span>${escapeHtml(item.author)} · ${escapeHtml(en ? item.timeAgoEn : item.timeAgo)}</span>
      </div>
      <h3 id="modalSheetTitle" class="subview-title">${escapeHtml(title)}</h3>
      <p class="news-detail-body">${escapeHtml(content)}</p>
      <button type="button" class="btn-primary-full" id="btnCloseNewsModal">${en ? "Close story" : "Tutup berita"}</button>
    </div>
  `;

  bindNewsOpenHandlers(modalBox);
  openModalSheet();
  const closeBtn = document.getElementById("btnCloseNewsModal");
  if (closeBtn) closeBtn.addEventListener("click", closeModalSheet);
}

// === 9. MAIN VIEW RENDERERS ===
function renderAllViews() {
  renderHome();
  renderNewsSection();
  renderTransactions();
  renderRewards();
  renderImpact();
  renderGuides();
  renderProfile();
  updateVoucherCounterUI();
  updateNotificationDot();
}

function renderHome() {
  const user = AppState.user;
  const stats = computeUserStats();
  const en = isEn();

  const locEl = document.getElementById("locationTagText");
  const subEl = document.getElementById("homeUserSubtitle");
  const pillEl = document.getElementById("userLevelPill");
  const avEl = document.getElementById("homeAvatarText");

  if (locEl) locEl.textContent = user.locationTag;
  if (subEl) subEl.textContent = `${user.name} · Bintaro`;
  if (avEl) avEl.textContent = user.avatar || user.name[0];

  const tierText = en ? user.levelNameEn : user.levelName;
  document.querySelectorAll(".tier-label-text").forEach((el) => {
    el.textContent = tierText;
  });

  // Points & Rupiah estimate
  const ptsEl = document.getElementById("walletPointsBigVal");
  const rpEl = document.getElementById("walletConversionRupiah");
  if (ptsEl) ptsEl.textContent = fmt(user.points);
  if (rpEl) rpEl.textContent = `≈ Rp ${fmt(Math.round(user.points * 10))}`;

  // Dynamic monthly challenge
  const pctEl = document.getElementById("homeChallengePct");
  const cntEl = document.getElementById("homeChallengeCount");
  const barWrap = document.getElementById("homeChallengeBarWrap");
  const barFill = document.getElementById("homeChallengeBarFill");
  if (pctEl) pctEl.textContent = `${stats.challengePct}%`;
  if (cntEl) cntEl.textContent = `${fmt(stats.bottlesTotal)} / ${fmt(stats.targetBottles)} ${en ? "bottles" : "botol"}`;
  if (barWrap) barWrap.setAttribute("aria-valuenow", String(stats.challengePct));
  if (barFill) barFill.style.width = `${stats.challengePct}%`;

  // Nearest Drop Box
  const nearestBox = AppState.qrLocations[0];
  const nName = document.getElementById("nearestDropBoxName");
  const nSub = document.getElementById("nearestDropBoxSub");
  const nStat = document.getElementById("nearestDropBoxStatus");
  if (nName) nName.textContent = nearestBox.name;
  if (nSub) nSub.textContent = `${nearestBox.location} · ${nearestBox.distance}`;
  if (nStat) nStat.textContent = en ? nearestBox.statusEn : nearestBox.status;

  // Impact summary (exact match with Impact view)
  const homeW = document.getElementById("homeImpactWeight");
  const homeC = document.getElementById("homeImpactCo2");
  if (homeW) homeW.textContent = `${fmt(stats.totalWeight)} kg`;
  if (homeC) homeC.textContent = `${fmt(stats.co2Avoided)} kg`;

  // 3 recent transactions
  const recentList = document.getElementById("homeRecentActivityContainer");
  if (recentList) {
    const list = (AppState.deposits || []).slice(0, 3);
    if (list.length === 0) {
      recentList.innerHTML = `<div class="empty-state-box">${en ? "No recent deposits" : "Belum ada riwayat setoran"}</div>`;
    } else {
      recentList.innerHTML = list.map((tx) => renderTransactionRowHtml(tx, en)).join("");
      bindTxReceiptHandlers(recentList);
    }
  }
}

function renderTransactionRowHtml(tx, en) {
  return `
    <button type="button" class="clean-item-card" data-open-tx="${escapeHtml(tx.id)}">
      <div class="cic-left">
        <span class="row-icon-plain" aria-hidden="true">${ICONS.history}</span>
        <div class="cic-text">
          <strong>${escapeHtml(tx.summary)}</strong>
          <span>${escapeHtml(formatDate(tx.date))} · ${escapeHtml(tx.qrBox)}</span>
        </div>
      </div>
      <div class="cic-right">
        <span class="cic-points tabular-num">+${fmt(tx.pointsEarned)} pts</span>
        <span class="badge-tag-status">${escapeHtml(en ? tx.statusEn : tx.status)}</span>
      </div>
    </button>
  `;
}

function bindTxReceiptHandlers(scopeEl) {
  scopeEl.querySelectorAll("[data-open-tx]").forEach((btn) => {
    btn.addEventListener("click", () => openTxReceiptModal(btn.dataset.openTx));
  });
}

// === 10. TRANSACTIONS HISTORY ===
function setupHistoryFilters() {
  const bar = document.getElementById("txStatusFilterBar");
  if (!bar) return;
  bar.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-tx-filter]");
    if (!chip) return;
    bar.querySelectorAll("[data-tx-filter]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeTxStatusFilter = chip.dataset.txFilter || "all";
    renderTransactions();
  });
}

function renderTransactions() {
  const container = document.getElementById("transactionsFullListContainer");
  const countBadge = document.getElementById("txHistoryCountBadge");
  const pointsSumEl = document.getElementById("txTotalEarnedPointsDisplay");
  const weightSumEl = document.getElementById("txTotalWeightSumDisplay");
  if (!container) return;

  const en = isEn();
  const stats = computeUserStats();

  const filtered = (AppState.deposits || []).filter((tx) => (
    activeTxStatusFilter === "all" ? true : tx.status === activeTxStatusFilter
  ));

  if (countBadge) {
    countBadge.textContent = en ? `${stats.completedDeposits} records` : `${stats.completedDeposits} setoran`;
  }
  if (pointsSumEl) pointsSumEl.textContent = `+${fmt(stats.totalPointsEarned)} pts`;
  if (weightSumEl) weightSumEl.textContent = `${fmt(stats.totalWeight)} kg`;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state-box">${en ? "No deposit records in this filter" : "Belum ada catatan setoran pada filter ini"}</div>`;
    return;
  }

  container.innerHTML = filtered.map((tx) => renderTransactionRowHtml(tx, en)).join("");
  bindTxReceiptHandlers(container);
}

function openTxReceiptModal(txId) {
  const tx = (AppState.deposits || []).find((item) => item.id === txId);
  if (!tx) return;
  const en = isEn();

  const content = document.getElementById("modalSheetDynamicBox");
  content.innerHTML = `
    <div class="modal-header-center">
      <div class="modal-success-badge">${ICONS.check}</div>
      <h3 id="modalSheetTitle">${en ? "Deposit receipt" : "Struk setoran sampah"}</h3>
      <p>${escapeHtml(tx.id)}</p>
    </div>
    <div class="modal-summary-box">
      <div class="modal-summary-label">${en ? "Points credited" : "Poin ditambahkan"}</div>
      <div class="modal-summary-figure tabular-num">+${fmt(tx.pointsEarned)} pts</div>
    </div>
    <div class="receipt-details-box">
      <div class="receipt-row"><span>${en ? "Date & time" : "Waktu transaksi"}</span><strong>${escapeHtml(formatDate(tx.date))}${tx.time ? " · " + escapeHtml(tx.time) : ""}</strong></div>
      <div class="receipt-row"><span>${en ? "Drop box" : "Titik Smart Drop Box"}</span><strong>${escapeHtml(tx.qrBox)}</strong></div>
      <div class="receipt-row"><span>${en ? "Category" : "Kategori setoran"}</span><strong>${escapeHtml(en ? (tx.modeEn || tx.mode) : tx.mode)}</strong></div>
      <div class="receipt-row"><span>${en ? "Summary" : "Rincian material"}</span><strong>${escapeHtml(tx.summary)}</strong></div>
      <div class="receipt-row"><span>${en ? "Weight" : "Perkiraan berat"}</span><strong class="tabular-num">${fmt(tx.weightApprox)} kg</strong></div>
      <div class="receipt-row"><span>${en ? "Status" : "Status verifikasi"}</span><strong class="text-eco">${escapeHtml(en ? (tx.statusEn || "Verified") : "Terverifikasi")}</strong></div>
    </div>
    <button type="button" class="btn-primary-full" id="btnCloseReceiptModal">${en ? "Close receipt" : "Tutup struk"}</button>
  `;

  openModalSheet();
  const closeBtn = document.getElementById("btnCloseReceiptModal");
  if (closeBtn) closeBtn.addEventListener("click", closeModalSheet);
}

// === 11. REWARDS, E-WALLET & BANK TRANSFER ===
function setupRewardControls() {
  const filterBar = document.getElementById("exchangeFilterBar");
  if (filterBar) {
    filterBar.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-filter]");
      if (!chip) return;
      filterBar.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      chip.classList.add("active");
      activeRewardFilter = chip.dataset.filter || "all";
      renderRewards();
    });
  }

  const btnEwallet = document.getElementById("btnOpenEwalletModal");
  const btnBank = document.getElementById("btnOpenBankModal");
  if (btnEwallet) btnEwallet.addEventListener("click", openEwalletSelectionModal);
  if (btnBank) btnBank.addEventListener("click", () => openBankTransferFlowModal(1));
}

function updateVoucherCounterUI() {
  const count = (AppState.redemptions || []).length;
  document.querySelectorAll("#myVouchersCounterBadge, .home-voucher-counter").forEach((el) => {
    el.textContent = count > 9 ? "9+" : String(count);
    el.hidden = count === 0;
  });
}

function renderRewards() {
  const container = document.getElementById("rewardsCardsContainer");
  const balanceEl = document.getElementById("rewardsPointsBalanceDisplay");
  const rupiahEstEl = document.getElementById("rewardsRupiahEst");
  const en = isEn();

  if (balanceEl) balanceEl.textContent = fmt(AppState.user.points);
  if (rupiahEstEl) rupiahEstEl.textContent = `≈ Rp ${fmt(Math.round(AppState.user.points * 10))}`;
  updateVoucherCounterUI();
  if (!container) return;

  const filteredRewards = (AppState.rewards || []).filter((r) => (
    activeRewardFilter === "all" ? true : r.tag === activeRewardFilter
  ));

  if (filteredRewards.length === 0) {
    container.innerHTML = `<div class="empty-state-box">${en ? "No rewards in this category" : "Belum ada hadiah di kategori ini"}</div>`;
    return;
  }

  container.innerHTML = filteredRewards.map((r) => {
    const canAfford = AppState.user.points >= r.pointsCost;
    const titleText = en ? r.titleEn : r.title;
    const descText = en ? r.descriptionEn : r.description;
    const btnText = en ? "Redeem" : "Tukar";

    return `
      <div class="exchange-item-ticket">
        <div class="eit-info">
          <span class="eit-partner-tag">${escapeHtml(r.partner)} · ${escapeHtml(en ? r.tagEn : r.tag)}</span>
          <strong>${escapeHtml(titleText)}</strong>
          <p>${escapeHtml(descText)}</p>
        </div>
        <div class="eit-right-cost">
          <span class="eit-cost-badge tabular-num">${fmt(r.pointsCost)} pts</span>
          <button type="button" class="btn-redeem-ticket" data-redeem-id="${escapeHtml(r.id)}" ${canAfford ? "" : "disabled"}>
            ${btnText}
          </button>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-redeem-id]").forEach((btn) => {
    btn.addEventListener("click", () => promptVoucherRedeem(btn.dataset.redeemId));
  });
}

function promptVoucherRedeem(rewardId) {
  const reward = (AppState.rewards || []).find((r) => r.id === rewardId);
  if (!reward) return;
  const en = isEn();

  if (AppState.user.points < reward.pointsCost) {
    showToast(
      en
        ? `Insufficient points. Need ${fmt(reward.pointsCost - AppState.user.points)} more pts`
        : `Poin belum cukup. Butuh ${fmt(reward.pointsCost - AppState.user.points)} pts lagi`,
      false
    );
    return;
  }

  const content = document.getElementById("modalSheetDynamicBox");
  const titleText = en ? reward.titleEn : reward.title;
  const descText = en ? reward.descriptionEn : reward.description;

  content.innerHTML = `
    <div class="modal-header-center">
      <p>${escapeHtml(reward.partner)}</p>
      <h3 id="modalSheetTitle">${escapeHtml(titleText)}</h3>
      <p>${escapeHtml(descText)}</p>
    </div>
    <div class="modal-summary-box">
      <div class="modal-summary-label">${en ? "Points cost" : "Biaya penukaran"}</div>
      <div class="modal-summary-figure tabular-num">${fmt(reward.pointsCost)} pts</div>
      <div class="modal-summary-sub tabular-num">${en ? "Remaining balance" : "Sisa saldo"}: <strong>${fmt(AppState.user.points - reward.pointsCost)} pts</strong></div>
    </div>
    <div class="modal-actions-row">
      <button type="button" class="btn-neutral-full" id="btnCancelRedeem">${en ? "Cancel" : "Batal"}</button>
      <button type="button" class="btn-primary-full" id="btnConfirmRedeem">${en ? "Confirm redeem" : "Konfirmasi tukar"}</button>
    </div>
  `;

  openModalSheet();

  document.getElementById("btnCancelRedeem").addEventListener("click", closeModalSheet);
  document.getElementById("btnConfirmRedeem").addEventListener("click", () => {
    AppState.user.points -= reward.pointsCost;
    const code = `RILO-${reward.id}-${Math.floor(1000 + Math.random() * 9000)}`;

    AppState.redemptions.unshift({
      id: `RDM-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      partner: reward.partner,
      rewardTitle: reward.title,
      rewardTitleEn: reward.titleEn,
      pointsSpent: reward.pointsCost,
      code,
      expiry: "30 Nov 2026",
      status: "Tersedia",
      statusEn: "Available"
    });

    persistAppState();
    renderAllViews();

    content.innerHTML = `
      <div class="modal-header-center">
        <div class="modal-success-badge">${ICONS.check}</div>
        <h3 id="modalSheetTitle">${en ? "Voucher redeemed" : "Voucher berhasil ditukar"}</h3>
        <p class="tabular-num">${en ? `Points deducted: ${fmt(reward.pointsCost)} pts` : `Saldo poin terpotong ${fmt(reward.pointsCost)} pts`}</p>
      </div>
      <div class="modal-summary-box">
        <div class="modal-summary-label">${en ? "Voucher code" : "Kode voucher"}</div>
        <div class="modal-summary-figure">${escapeHtml(code)}</div>
        <div class="modal-summary-sub">${en ? "Valid until Nov 30, 2026" : "Berlaku s/d 30 Nov 2026"}</div>
      </div>
      <button type="button" class="btn-primary-full" id="btnGoVouchersAfterRedeem">${t("btnMyVouchers")}</button>
    `;

    document.getElementById("btnGoVouchersAfterRedeem").addEventListener("click", () => {
      closeModalSheet();
      switchView("my-vouchers");
    });

    showToast(en ? "Voucher saved to My Vouchers" : "Voucher tersimpan di Voucher Saya", true);
  });
}

function openEwalletSelectionModal() {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");
  const ewallets = (AppState.payoutChannels || []).filter((c) => c.category === "ewallet");

  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${en ? "Select e-Wallet" : "Pilih Dompet Digital"}</h3>
      <p>${en ? "Convert points directly to your e-wallet with zero admin fee" : "Cairkan poin langsung ke saldo e-wallet tanpa biaya admin"}</p>
    </div>
    <div class="wallet-channel-select-list">
      ${ewallets.map((w) => `
          <button type="button" class="wallet-channel-row" data-ewallet-id="${escapeHtml(w.id)}">
            <div class="wcr-left">
              <div class="wcr-logo-box">${getBrandLogoHtml(w.id)}</div>
              <div class="wcr-info">
                <strong>${escapeHtml(w.name)}</strong>
                <span>${escapeHtml(en ? w.descEn : w.desc)}</span>
              </div>
            </div>
            ${ICONS.chevronRight}
          </button>
        `).join("")}
    </div>
    <button type="button" class="btn-neutral-full" id="btnCloseEwalletList">${en ? "Close" : "Tutup"}</button>
  `;

  openModalSheet();

  content.querySelectorAll("[data-ewallet-id]").forEach((btn) => {
    btn.addEventListener("click", () => openPayoutModal(btn.dataset.ewalletId));
  });
  document.getElementById("btnCloseEwalletList").addEventListener("click", closeModalSheet);
}

function openPayoutModal(channelId) {
  const ch = (AppState.payoutChannels || []).find((c) => c.id === channelId);
  if (!ch) return;

  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");
  selectedPayoutDenom = ch.minPoints || 1000;

  content.innerHTML = `
    <div class="modal-header-center">
      <div class="modal-brand-hero">${getBrandLogoHtml(ch.id)}</div>
      <h3 id="modalSheetTitle">${en ? `Withdraw to ${ch.name}` : `Tarik Saldo ke ${ch.name}`}</h3>
      <p>${escapeHtml(en ? ch.descEn : ch.desc)}</p>
    </div>

    <div class="form-group">
      <span class="form-label">${en ? "Select amount" : "Pilih nominal saldo"}</span>
      <div class="denom-grid-chips" id="ewalletDenomGrid">
        ${(AppState.payoutDenominations || []).map((d) => {
          const isSelected = d.points === selectedPayoutDenom;
          const isEligible = AppState.user.points >= d.points;
          return `
            <button type="button" class="denom-chip-btn ${isSelected ? "active" : ""} ${!isEligible ? "insufficient" : ""}" data-denom-pts="${d.points}">
              <strong class="tabular-num">${escapeHtml(d.label)}</strong>
              <span class="tabular-num">${fmt(d.points)} pts</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>

    <div class="form-group">
      <label class="form-label" for="payoutAccountTarget">${escapeHtml(en ? ch.inputLabelEn : ch.inputLabel)}</label>
      <input type="tel" id="payoutAccountTarget" class="field-input" placeholder="${escapeHtml(ch.placeholder)}" value="${escapeHtml(AppState.user.phone || "0812-3456-7890")}" required />
    </div>

    <div class="modal-summary-box">
      <div class="modal-summary-label">${en ? "Points required" : "Poin yang dipotong"}</div>
      <div class="modal-summary-figure tabular-num" id="modalRequiredPointsDisplay">${fmt(selectedPayoutDenom)} pts</div>
      <div class="modal-summary-sub tabular-num">${en ? "Current balance" : "Saldo saat ini"}: <strong>${fmt(AppState.user.points)} pts</strong></div>
    </div>

    <div class="modal-actions-row">
      <button type="button" class="btn-neutral-full" id="btnCancelPayout">${en ? "Cancel" : "Batal"}</button>
      <button type="button" class="btn-primary-full" id="btnExecutePayoutAction">${en ? "Withdraw now" : "Proses pencairan"}</button>
    </div>
  `;

  openModalSheet();

  content.querySelectorAll("[data-denom-pts]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedPayoutDenom = parseInt(btn.dataset.denomPts, 10);
      content.querySelectorAll("[data-denom-pts]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const reqEl = document.getElementById("modalRequiredPointsDisplay");
      if (reqEl) reqEl.textContent = `${fmt(selectedPayoutDenom)} pts`;
    });
  });

  document.getElementById("btnCancelPayout").addEventListener("click", closeModalSheet);
  document.getElementById("btnExecutePayoutAction").addEventListener("click", () => {
    if (AppState.user.points < selectedPayoutDenom) {
      showToast(
        en
          ? `Insufficient points. Need ${fmt(selectedPayoutDenom - AppState.user.points)} more pts`
          : `Poin belum cukup. Butuh ${fmt(selectedPayoutDenom - AppState.user.points)} pts lagi`,
        false
      );
      return;
    }

    const inputEl = document.getElementById("payoutAccountTarget");
    const target = inputEl ? inputEl.value.trim() : "";
    if (!target) {
      showToast(en ? "Enter destination phone number" : "Masukkan nomor tujuan pencairan", false);
      if (inputEl) inputEl.focus();
      return;
    }

    const denomObj = (AppState.payoutDenominations || []).find((d) => d.points === selectedPayoutDenom)
      || { points: selectedPayoutDenom, rupiah: selectedPayoutDenom * 10, label: `Rp ${fmt(selectedPayoutDenom * 10)}` };

    AppState.user.points -= selectedPayoutDenom;
    const code = `PAY-${ch.name.replace(/[^A-Z0-9]/gi, "").toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;

    AppState.redemptions.unshift({
      id: `RDM-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      partner: ch.name,
      rewardTitle: `Saldo ${ch.name} ${denomObj.label}`,
      rewardTitleEn: `${ch.name} Balance ${denomObj.label}`,
      pointsSpent: selectedPayoutDenom,
      code,
      expiry: en ? "Completed" : "Selesai",
      status: en ? "Transferred" : "Berhasil ditransfer",
      statusEn: "Transferred",
      type: "payout",
      amountRupiah: denomObj.rupiah,
      targetAccount: target
    });

    persistAppState();
    renderAllViews();

    content.innerHTML = `
      <div class="modal-header-center">
        <div class="modal-success-badge">${ICONS.check}</div>
        <h3 id="modalSheetTitle">${en ? "Payout completed" : "Saldo berhasil ditransfer"}</h3>
        <p>${escapeHtml(denomObj.label)} · ${escapeHtml(ch.name)} (${escapeHtml(target)})</p>
      </div>
      <div class="receipt-details-box">
        <div class="receipt-row"><span>${en ? "Ref ID" : "ID referensi"}</span><strong>${escapeHtml(code)}</strong></div>
        <div class="receipt-row"><span>${en ? "Points exchanged" : "Poin ditukar"}</span><strong class="text-wine tabular-num">${fmt(selectedPayoutDenom)} pts</strong></div>
        <div class="receipt-row"><span>${en ? "Status" : "Status"}</span><strong class="text-eco">${en ? "Completed" : "Berhasil"}</strong></div>
      </div>
      <button type="button" class="btn-primary-full" id="btnViewPayoutInVouchers">${en ? "View in My Vouchers" : "Lihat di Voucher Saya"}</button>
    `;

    document.getElementById("btnViewPayoutInVouchers").addEventListener("click", () => {
      closeModalSheet();
      switchView("my-vouchers");
    });

    showToast(en ? "Payout completed" : "Pencairan saldo berhasil", true);
  });
}

function openBankTransferFlowModal(step = 1) {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");
  const banks = (AppState.payoutChannels || []).filter((c) => c.category === "bank");

  if (step === 1) {
    content.innerHTML = `
      <div class="modal-header-center">
        <div class="bank-step-indicator">
          <span class="bank-step-dot active">1</span>
          <span>${en ? "Bank" : "Bank"}</span>
          <span>·</span>
          <span class="bank-step-dot">2</span>
          <span>${en ? "Account" : "Rekening"}</span>
          <span>·</span>
          <span class="bank-step-dot">3</span>
          <span>${en ? "Amount" : "Nominal"}</span>
        </div>
        <h3 id="modalSheetTitle">${en ? "Select destination bank" : "Pilih bank tujuan"}</h3>
        <p>${en ? "Direct transfer to Indonesian commercial banks" : "Transfer langsung ke rekening bank umum di Indonesia"}</p>
      </div>
      <div class="wallet-channel-select-list">
        ${banks.map((b) => `
            <button type="button" class="wallet-channel-row" data-choose-bank="${escapeHtml(b.id)}">
              <div class="wcr-left">
                <div class="wcr-logo-box">${getBrandLogoHtml(b.id)}</div>
                <div class="wcr-info">
                  <strong>${escapeHtml(b.name)}</strong>
                  <span>${escapeHtml(en ? b.descEn : b.desc)}</span>
                </div>
              </div>
              ${ICONS.chevronRight}
            </button>
          `).join("")}
      </div>
      <button type="button" class="btn-neutral-full" id="btnBankCancel1">${en ? "Cancel" : "Batal"}</button>
    `;
    openModalSheet();
    content.querySelectorAll("[data-choose-bank]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bank = banks.find((b) => b.id === btn.dataset.chooseBank);
        if (bank) {
          bankTransferState.selectedBank = bank;
          openBankTransferFlowModal(2);
        }
      });
    });
    document.getElementById("btnBankCancel1").addEventListener("click", closeModalSheet);
    return;
  }

  if (step === 2) {
    const bank = bankTransferState.selectedBank || banks[0];
    content.innerHTML = `
      <div class="modal-header-center">
        <div class="bank-step-indicator">
          <span class="bank-step-dot">${ICONS.checkSm}</span>
          <span>${escapeHtml(bank.name)}</span>
          <span>·</span>
          <span class="bank-step-dot active">2</span>
          <span>${en ? "Account" : "Rekening"}</span>
          <span>·</span>
          <span class="bank-step-dot">3</span>
          <span>${en ? "Amount" : "Nominal"}</span>
        </div>
        <div class="modal-brand-hero">${getBrandLogoHtml(bank.id)}</div>
        <h3 id="modalSheetTitle">${en ? `Enter ${bank.name} account` : `Masukkan Rekening ${bank.name}`}</h3>
        <p>${en ? "Make sure the account number and name match" : "Pastikan nomor rekening dan nama pemilik sudah benar"}</p>
      </div>
      <form id="formBankStep2" novalidate>
        <div class="form-group">
          <label class="form-label" for="bankInputAccNumber">${en ? "Account number" : "Nomor rekening"}</label>
          <input type="text" inputmode="numeric" id="bankInputAccNumber" class="field-input tabular-num" placeholder="1234567890" value="${escapeHtml(bankTransferState.accountNumber)}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="bankInputAccName">${en ? "Account holder name" : "Nama pemilik rekening"}</label>
          <input type="text" id="bankInputAccName" class="field-input" placeholder="Kaila Zanita" value="${escapeHtml(bankTransferState.accountName || AppState.user.name)}" required />
        </div>
        <div class="modal-actions-row">
          <button type="button" class="btn-neutral-full" id="btnBankBack2">${en ? "Back" : "Kembali"}</button>
          <button type="submit" class="btn-primary-full">${en ? "Next: amount" : "Lanjut: nominal"}</button>
        </div>
      </form>
    `;

    document.getElementById("btnBankBack2").addEventListener("click", () => openBankTransferFlowModal(1));
    document.getElementById("formBankStep2").addEventListener("submit", (e) => {
      e.preventDefault();
      const accNum = document.getElementById("bankInputAccNumber").value.trim();
      const accName = document.getElementById("bankInputAccName").value.trim();
      if (!accNum || !accName) {
        showToast(en ? "Fill in account number and name" : "Lengkapi nomor rekening dan nama pemilik", false);
        return;
      }
      bankTransferState.accountNumber = accNum;
      bankTransferState.accountName = accName;
      openBankTransferFlowModal(3);
    });
    return;
  }

  // Step 3
  const bank = bankTransferState.selectedBank || banks[0];
  const denoms = (AppState.payoutDenominations || []).filter((d) => d.points >= 2000);

  content.innerHTML = `
    <div class="modal-header-center">
      <div class="bank-step-indicator">
        <span class="bank-step-dot">${ICONS.checkSm}</span>
        <span>${escapeHtml(bank.name)}</span>
        <span>·</span>
        <span class="bank-step-dot">${ICONS.checkSm}</span>
        <span>${en ? "Account" : "Rekening"}</span>
        <span>·</span>
        <span class="bank-step-dot active">3</span>
        <span>${en ? "Transfer" : "Pencairan"}</span>
      </div>
      <h3 id="modalSheetTitle">${en ? "Confirm bank transfer" : "Konfirmasi transfer bank"}</h3>
      <p>${escapeHtml(bank.name)} · ${escapeHtml(bankTransferState.accountNumber)} (${escapeHtml(bankTransferState.accountName)})</p>
    </div>

    <div class="form-group">
      <span class="form-label">${en ? "Select transfer amount" : "Pilih nominal saldo"}</span>
      <div class="denom-grid-chips">
        ${denoms.map((d) => {
          const isSelected = d.points === bankTransferState.selectedDenom;
          const isEligible = AppState.user.points >= d.points;
          return `
            <button type="button" class="denom-chip-btn ${isSelected ? "active" : ""} ${!isEligible ? "insufficient" : ""}" data-bank-denom="${d.points}">
              <strong class="tabular-num">${escapeHtml(d.label)}</strong>
              <span class="tabular-num">${fmt(d.points)} pts</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>

    <div class="modal-summary-box">
      <div class="modal-summary-label">${en ? "Points required" : "Poin yang dipotong"}</div>
      <div class="modal-summary-figure tabular-num" id="bankModalRequiredPts">${fmt(bankTransferState.selectedDenom)} pts</div>
      <div class="modal-summary-sub tabular-num">${en ? "Current balance" : "Saldo saat ini"}: <strong>${fmt(AppState.user.points)} pts</strong></div>
    </div>

    <div class="modal-actions-row">
      <button type="button" class="btn-neutral-full" id="btnBankBack3">${en ? "Back" : "Kembali"}</button>
      <button type="button" class="btn-primary-full" id="btnExecuteBankTransferAction">${t("btnTransferNow")}</button>
    </div>
  `;

  content.querySelectorAll("[data-bank-denom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      bankTransferState.selectedDenom = parseInt(btn.dataset.bankDenom, 10);
      content.querySelectorAll("[data-bank-denom]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const reqEl = document.getElementById("bankModalRequiredPts");
      if (reqEl) reqEl.textContent = `${fmt(bankTransferState.selectedDenom)} pts`;
    });
  });

  document.getElementById("btnBankBack3").addEventListener("click", () => openBankTransferFlowModal(2));
  document.getElementById("btnExecuteBankTransferAction").addEventListener("click", executeBankTransferSubmission);
}

function executeBankTransferSubmission() {
  const en = isEn();
  const pts = bankTransferState.selectedDenom || 2500;

  if (AppState.user.points < pts) {
    showToast(
      en
        ? `Insufficient points. Need ${fmt(pts - AppState.user.points)} more pts`
        : `Poin belum cukup. Butuh ${fmt(pts - AppState.user.points)} pts lagi`,
      false
    );
    return;
  }

  const bank = bankTransferState.selectedBank || { name: "Bank BCA" };
  const denomObj = (AppState.payoutDenominations || []).find((d) => d.points === pts)
    || { points: pts, rupiah: pts * 10, label: `Rp ${fmt(pts * 10)}` };

  AppState.user.points -= pts;
  const code = `TRF-${bank.name.replace(/[^A-Z0-9]/gi, "").toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;

  AppState.redemptions.unshift({
    id: `RDM-${Date.now()}`,
    date: new Date().toISOString().slice(0, 10),
    partner: bank.name,
    rewardTitle: `Transfer ${bank.name} ${denomObj.label}`,
    rewardTitleEn: `${bank.name} Transfer ${denomObj.label}`,
    pointsSpent: pts,
    code,
    expiry: en ? "Completed" : "Selesai",
    status: en ? "Transferred" : "Berhasil ditransfer",
    statusEn: "Transferred",
    type: "bank_transfer",
    amountRupiah: denomObj.rupiah,
    targetAccount: `${bankTransferState.accountNumber} (${bankTransferState.accountName})`
  });

  persistAppState();
  renderAllViews();

  const content = document.getElementById("modalSheetDynamicBox");
  content.innerHTML = `
    <div class="modal-header-center">
      <div class="modal-success-badge">${ICONS.check}</div>
      <h3 id="modalSheetTitle">${en ? "Bank transfer sent" : "Transfer bank berhasil"}</h3>
      <p>${escapeHtml(denomObj.label)} · ${escapeHtml(bank.name)} ${escapeHtml(bankTransferState.accountNumber)}</p>
    </div>
    <div class="receipt-details-box">
      <div class="receipt-row"><span>${en ? "Reference" : "No. referensi"}</span><strong>${escapeHtml(code)}</strong></div>
      <div class="receipt-row"><span>${en ? "Beneficiary" : "Penerima"}</span><strong>${escapeHtml(bankTransferState.accountName)}</strong></div>
      <div class="receipt-row"><span>${en ? "Points redeemed" : "Poin ditukar"}</span><strong class="text-wine tabular-num">${fmt(pts)} pts</strong></div>
      <div class="receipt-row"><span>${en ? "Status" : "Status"}</span><strong class="text-eco">${en ? "Completed" : "Berhasil"}</strong></div>
    </div>
    <button type="button" class="btn-primary-full" id="btnBankDoneView">${en ? "View in My Vouchers" : "Lihat di Voucher Saya"}</button>
  `;

  document.getElementById("btnBankDoneView").addEventListener("click", () => {
    closeModalSheet();
    switchView("my-vouchers");
  });

  showToast(en ? "Bank transfer completed" : "Transfer bank berhasil dikirim", true);
}

// === 12. MY VOUCHERS ===
function renderMyVouchers() {
  const container = document.getElementById("myVouchersListContainer");
  if (!container) return;
  const en = isEn();
  updateVoucherCounterUI();

  if ((AppState.redemptions || []).length === 0) {
    container.innerHTML = `<div class="empty-state-box">${en ? "No vouchers redeemed yet" : "Belum ada voucher yang ditukarkan"}</div>`;
    return;
  }

  container.innerHTML = AppState.redemptions.map((v) => {
    const titleText = en ? (v.rewardTitleEn || v.rewardTitle) : v.rewardTitle;
    const statusText = en ? (v.statusEn || "Available") : (v.status || "Tersedia");
    const isCompletedPayout = v.type === "payout" || v.type === "bank_transfer";

    return `
      <div class="voucher-saved-card">
        <div class="vsc-head">
          <span class="vsc-partner">${escapeHtml(v.partner)}</span>
          <span class="badge-tag-status">${escapeHtml(statusText)}</span>
        </div>
        <strong class="vsc-title">${escapeHtml(titleText)}</strong>
        <div class="vsc-code-strip">
          <span class="vsc-code tabular-num">${escapeHtml(v.code)}</span>
          <span class="vsc-expiry">${en ? "Exp:" : "Berlaku:"} ${escapeHtml(v.expiry)}</span>
        </div>
        ${!isCompletedPayout ? `
          <button type="button" class="btn-secondary-full" data-use-voucher="${escapeHtml(v.id)}">
            ${en ? "Mark voucher as used" : "Gunakan voucher sekarang"}
          </button>
        ` : ""}
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-use-voucher]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const voucherId = btn.dataset.useVoucher;
      const v = AppState.redemptions.find((x) => x.id === voucherId);
      if (!v) return;
      openConfirmModal({
        title: en ? "Use voucher" : "Gunakan voucher",
        message: en
          ? `Mark "${v.rewardTitleEn || v.rewardTitle}" as used?`
          : `Tandai voucher "${v.rewardTitle}" sudah digunakan di kasir mitra?`,
        confirmLabel: en ? "Use voucher" : "Gunakan",
        cancelLabel: en ? "Cancel" : "Batal",
        isDanger: false,
        onConfirm: () => {
          AppState.redemptions = AppState.redemptions.filter((x) => x.id !== voucherId);
          persistAppState();
          renderAllViews();
          renderMyVouchers();
          showToast(en ? "Voucher marked as used" : "Voucher berhasil digunakan", true);
        }
      });
    });
  });
}

// === 13. IMPACT VIEW (DYNAMICALLY COMPUTED FROM DEPOSITS) ===
function renderImpact() {
  const stats = computeUserStats();
  const en = isEn();

  const wEl = document.getElementById("impactWeightTotal");
  const fEl = document.getElementById("impactDepositsFreq");
  const cEl = document.getElementById("impactCo2Total");
  const subEl = document.getElementById("impactCo2SubText");

  if (wEl) wEl.textContent = `${fmt(stats.totalWeight)} kg`;
  if (fEl) fEl.textContent = `${stats.completedDeposits}x`;
  if (cEl) cEl.textContent = `${fmt(stats.co2Avoided)} kg`;
  if (subEl) {
    subEl.textContent = en
      ? `Equivalent to ${fmt(stats.treesEquivalent)} young trees absorbing CO2 over a full year.`
      : `Setara dengan daya serap karbon ${fmt(stats.treesEquivalent)} pohon muda selama satu tahun.`;
  }

  const breakdownContainer = document.getElementById("impactMaterialCompositionBars");
  if (!breakdownContainer) return;

  const labelMap = [
    { key: "pet", id: "Plastik & Botol PET", en: "PET Bottles & Plastic" },
    { key: "paper", id: "Kertas & Kardus", en: "Paper & Cardboard" },
    { key: "metal", id: "Kaleng & Logam", en: "Cans & Metal" },
    { key: "carton", id: "Kemasan Karton", en: "Beverage Cartons" },
    { key: "glass", id: "Kaca & Botol Beling", en: "Glass Bottles" }
  ];

  const entries = labelMap
    .map((m) => ({ name: en ? m.en : m.id, weight: stats.materials[m.key] || 0 }))
    .filter((m) => m.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const total = entries.reduce((sum, item) => sum + item.weight, 0) || 1;

  if (entries.length === 0) {
    breakdownContainer.innerHTML = `<div class="empty-state-box">${en ? "No material composition recorded yet" : "Belum ada data komposisi material"}</div>`;
    return;
  }

  breakdownContainer.innerHTML = entries.map((item) => {
    const pct = Math.round((item.weight / total) * 100);
    return `
      <div class="impact-bar-card">
        <div class="impact-bar-head">
          <strong>${escapeHtml(item.name)}</strong>
          <span class="tabular-num">${fmt(item.weight)} kg (${pct}%)</span>
        </div>
        <div class="impact-bar-track">
          <div class="impact-bar-fill" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }).join("");
}

// === 14. RECYCLING GUIDES ===
function renderGuides() {
  const container = document.getElementById("guidesArticlesList");
  if (!container) return;
  const en = isEn();

  container.innerHTML = (AppState.guides || []).map((g) => `
    <button type="button" class="clean-item-card" data-open-guide="${escapeHtml(g.id)}">
      <div class="cic-left">
        <span class="row-icon-plain" aria-hidden="true">${ICONS.leafImpact}</span>
        <div class="cic-text">
          <strong class="wrap-title">${escapeHtml(en ? g.titleEn : g.title)}</strong>
          <span>${escapeHtml(en ? g.tagEn : g.tag)} · ${escapeHtml(en ? g.readTimeEn : g.readTime)}</span>
        </div>
      </div>
      ${ICONS.chevronRight}
    </button>
  `).join("");

  container.querySelectorAll("[data-open-guide]").forEach((btn) => {
    btn.addEventListener("click", () => openGuideModal(btn.dataset.openGuide));
  });
}

function openGuideModal(guideId) {
  const guide = (AppState.guides || []).find((g) => g.id === guideId);
  if (!guide) return;
  const en = isEn();

  const content = document.getElementById("modalSheetDynamicBox");
  content.innerHTML = `
    <div class="news-detail-meta">
      <span class="news-category-pill">${escapeHtml(en ? guide.tagEn : guide.tag)}</span>
      <span>${escapeHtml(en ? guide.readTimeEn : guide.readTime)}</span>
    </div>
    <h3 id="modalSheetTitle" class="subview-title">${escapeHtml(en ? guide.titleEn : guide.title)}</h3>
    <p class="news-detail-body">${escapeHtml(en ? guide.contentEn : guide.content)}</p>
    <button type="button" class="btn-primary-full" id="btnCloseGuideModal">${en ? "Understood" : "Paham"}</button>
  `;

  openModalSheet();
  document.getElementById("btnCloseGuideModal").addEventListener("click", closeModalSheet);
}

// === 15. PROFILE & ADDRESS BOOK ===
function setupProfileControls() {
  const form = document.getElementById("formUpdateProfileData");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameEl = document.getElementById("profileInputName");
      const emailEl = document.getElementById("profileInputEmail");
      const phoneEl = document.getElementById("profileInputPhone");

      const name = nameEl ? nameEl.value.trim() : "";
      const email = emailEl ? emailEl.value.trim() : "";
      const phone = phoneEl ? phoneEl.value.trim() : "";

      if (!name || !email) {
        showToast(isEn() ? "Name and email are required" : "Nama dan email wajib diisi", false);
        return;
      }

      AppState.user.name = name;
      AppState.user.avatar = name[0].toUpperCase();
      AppState.user.email = email;
      if (phone) AppState.user.phone = phone;

      persistAppState();
      renderAllViews();
      showToast(isEn() ? "Profile saved" : "Profil berhasil disimpan", true);
    });
  }

  const btnAddAddr = document.getElementById("btnAddNewAddress");
  if (btnAddAddr) btnAddAddr.addEventListener("click", openAddNewAddressModal);
}

function renderProfile() {
  const user = AppState.user;
  const en = isEn();

  const dName = document.getElementById("profileDisplayNameText");
  const dEmail = document.getElementById("profileDisplayEmailText");
  const mAv = document.getElementById("moreAvatarText");
  if (dName) dName.textContent = user.name;
  if (dEmail) dEmail.textContent = user.email;
  if (mAv) mAv.textContent = user.avatar || user.name[0];

  const hName = document.getElementById("profileHeroNameDisplay");
  const hEmail = document.getElementById("profileHeroEmailDisplay");
  const hAv = document.getElementById("profileAvatarBigText");
  const hTier = document.getElementById("profileHeroTierDisplay");
  if (hName) hName.textContent = user.name;
  if (hEmail) hEmail.textContent = user.email;
  if (hAv) hAv.textContent = user.avatar || user.name[0];
  if (hTier) {
    const lbl = hTier.querySelector(".tier-label-text");
    if (lbl) lbl.textContent = en ? user.levelNameEn : user.levelName;
  }

  const inName = document.getElementById("profileInputName");
  const inEmail = document.getElementById("profileInputEmail");
  const inPhone = document.getElementById("profileInputPhone");
  if (inName) inName.value = user.name;
  if (inEmail) inEmail.value = user.email;
  if (inPhone) inPhone.value = user.phone || "";

  renderAddressBook();
}

function renderAddressBook() {
  const container = document.getElementById("addressBookListContainer");
  const countEl = document.getElementById("addressCountText");
  const en = isEn();
  const addrs = (AppState.user && AppState.user.addresses) ? AppState.user.addresses : [];

  if (countEl) {
    countEl.textContent = en ? `${addrs.length} addresses` : `${addrs.length} alamat`;
  }
  if (!container) return;

  if (addrs.length === 0) {
    container.innerHTML = `<div class="empty-state-box">${en ? "No pickup address saved yet" : "Belum ada alamat penjemputan tersimpan"}</div>`;
    return;
  }

  container.innerHTML = addrs.map((a) => {
    const labelTitle = en ? (a.labelEn || a.label) : a.label;
    return `
      <div class="address-card-item ${a.isPrimary ? "primary-addr" : ""}">
        <div class="aci-head">
          <div class="aci-title-group">
            <strong>${escapeHtml(labelTitle)}</strong>
            ${a.isPrimary ? `<span class="aci-tag-primary">${en ? "Primary" : "Utama"}</span>` : ""}
          </div>
          ${!a.isPrimary ? `<button type="button" class="btn-addr-action" data-set-primary-addr="${escapeHtml(a.id)}">${en ? "Set primary" : "Jadikan utama"}</button>` : ""}
        </div>
        <div class="aci-contact">${escapeHtml(a.receiverName)} (${escapeHtml(a.phone)})</div>
        <div class="aci-address">${escapeHtml(a.fullAddress)}</div>
        ${a.notes ? `<div class="aci-notes">${en ? "Note" : "Catatan"}: ${escapeHtml(a.notes)}</div>` : ""}
        <div class="aci-actions-row">
          <button type="button" class="btn-addr-action danger" data-delete-addr="${escapeHtml(a.id)}">${en ? "Delete" : "Hapus"}</button>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-set-primary-addr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const addrId = btn.dataset.setPrimaryAddr;
      (AppState.user.addresses || []).forEach((a) => {
        a.isPrimary = a.id === addrId;
        if (a.isPrimary) AppState.user.address = a.fullAddress;
      });
      persistAppState();
      renderAddressBook();
      showToast(en ? "Primary address updated" : "Alamat utama diperbarui", true);
    });
  });

  container.querySelectorAll("[data-delete-addr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const addrId = btn.dataset.deleteAddr;
      openConfirmModal({
        title: en ? "Delete address" : "Hapus alamat",
        message: en ? "Remove this address from your pickup book?" : "Hapus alamat ini dari buku alamat penjemputan?",
        confirmLabel: en ? "Delete" : "Hapus",
        cancelLabel: en ? "Cancel" : "Batal",
        isDanger: true,
        onConfirm: () => {
          AppState.user.addresses = (AppState.user.addresses || []).filter((a) => a.id !== addrId);
          if (AppState.user.addresses.length > 0 && !AppState.user.addresses.some((a) => a.isPrimary)) {
            AppState.user.addresses[0].isPrimary = true;
            AppState.user.address = AppState.user.addresses[0].fullAddress;
          }
          persistAppState();
          renderAddressBook();
          showToast(en ? "Address removed" : "Alamat berhasil dihapus", true);
        }
      });
    });
  });
}

function openAddNewAddressModal() {
  const en = isEn();
  const content = document.getElementById("modalSheetDynamicBox");

  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${en ? "Add new pickup address" : "Tambah alamat penjemputan"}</h3>
      <p>${en ? "Save a home, dorm, or office address" : "Simpan alamat rumah, kost, atau kantor"}</p>
    </div>
    <form id="formAddNewAddress" novalidate>
      <div class="form-group">
        <label class="form-label" for="newAddrLabel">${en ? "Address label" : "Label alamat"}</label>
        <input type="text" id="newAddrLabel" class="field-input" placeholder="${en ? "Home, Office, Dorm" : "Rumah, Kantor, Kost"}" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="newAddrReceiver">${en ? "Recipient name" : "Nama penerima"}</label>
        <input type="text" id="newAddrReceiver" class="field-input" value="${escapeHtml(AppState.user.name)}" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="newAddrPhone">${en ? "Phone number" : "Nomor telepon"}</label>
        <input type="tel" id="newAddrPhone" class="field-input" value="${escapeHtml(AppState.user.phone || "0812-3456-7890")}" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="newAddrFull">${en ? "Full address" : "Alamat lengkap"}</label>
        <textarea id="newAddrFull" class="field-input field-textarea" placeholder="${en ? "Street, house number, district" : "Nama jalan, nomor rumah, kelurahan, kecamatan"}" required></textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="newAddrNotes">${en ? "Courier note (optional)" : "Catatan kurir (opsional)"}</label>
        <input type="text" id="newAddrNotes" class="field-input" placeholder="${en ? "Black gate near security post" : "Pagar hitam dekat pos satpam"}" />
      </div>
      <div class="modal-actions-row">
        <button type="button" class="btn-neutral-full" id="btnCancelNewAddr">${en ? "Cancel" : "Batal"}</button>
        <button type="submit" class="btn-primary-full">${en ? "Save address" : "Simpan alamat"}</button>
      </div>
    </form>
  `;

  openModalSheet();
  document.getElementById("btnCancelNewAddr").addEventListener("click", closeModalSheet);
  document.getElementById("formAddNewAddress").addEventListener("submit", (e) => {
    e.preventDefault();
    const label = document.getElementById("newAddrLabel").value.trim();
    const receiver = document.getElementById("newAddrReceiver").value.trim();
    const phone = document.getElementById("newAddrPhone").value.trim();
    const full = document.getElementById("newAddrFull").value.trim();
    const notes = document.getElementById("newAddrNotes").value.trim();

    if (!label || !full) {
      showToast(en ? "Label and full address are required" : "Label dan alamat lengkap wajib diisi", false);
      return;
    }

    const newAddrObj = {
      id: `addr-${Date.now()}`,
      label,
      labelEn: label,
      receiverName: receiver || AppState.user.name,
      phone: phone || AppState.user.phone || "0812-3456-7890",
      fullAddress: full,
      notes,
      isPrimary: (AppState.user.addresses || []).length === 0
    };

    if (!AppState.user.addresses) AppState.user.addresses = [];
    AppState.user.addresses.push(newAddrObj);
    if (newAddrObj.isPrimary) AppState.user.address = newAddrObj.fullAddress;

    persistAppState();
    closeModalSheet();
    renderAddressBook();
    showToast(en ? "Address added" : "Alamat baru berhasil ditambahkan", true);
  });
}

// === 16. ACCESSIBLE MODAL SHEET & CONFIRMATION ENGINE ===
function setupModalEvents() {
  const overlay = document.getElementById("modalOverlay");
  if (overlay) overlay.addEventListener("click", closeModalSheet);

  document.addEventListener("keydown", (e) => {
    const sheet = document.getElementById("modalSheetBox");
    if (e.key === "Escape" && sheet && !sheet.hidden) {
      closeModalSheet();
    }
  });
}

function openModalSheet() {
  lastFocusedBeforeModal = document.activeElement;
  const overlay = document.getElementById("modalOverlay");
  const sheet = document.getElementById("modalSheetBox");

  if (overlay) {
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add("open"));
  }
  if (sheet) {
    sheet.hidden = false;
    requestAnimationFrame(() => {
      sheet.classList.add("open");
      const firstFocusable = sheet.querySelector("button, input, select, textarea, [tabindex='0']");
      if (firstFocusable) firstFocusable.focus();
    });
  }
}

function closeModalSheet() {
  const overlay = document.getElementById("modalOverlay");
  const sheet = document.getElementById("modalSheetBox");

  if (overlay) {
    overlay.classList.remove("open");
    overlay.hidden = true;
  }
  if (sheet) {
    sheet.classList.remove("open");
    sheet.hidden = true;
  }
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
    lastFocusedBeforeModal.focus();
  }
}

function openConfirmModal({ title, message, confirmLabel, cancelLabel, isDanger, onConfirm }) {
  const content = document.getElementById("modalSheetDynamicBox");
  content.innerHTML = `
    <div class="modal-header-center">
      <h3 id="modalSheetTitle">${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
    </div>
    <div class="modal-actions-row">
      <button type="button" class="btn-neutral-full" id="btnModalConfirmCancel">${escapeHtml(cancelLabel)}</button>
      <button type="button" class="${isDanger ? "btn-danger-solid" : "btn-primary-full"}" id="btnModalConfirmOk">${escapeHtml(confirmLabel)}</button>
    </div>
  `;

  openModalSheet();
  document.getElementById("btnModalConfirmCancel").addEventListener("click", closeModalSheet);
  document.getElementById("btnModalConfirmOk").addEventListener("click", () => {
    closeModalSheet();
    if (typeof onConfirm === "function") onConfirm();
  });
}
