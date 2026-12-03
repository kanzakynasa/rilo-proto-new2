/**
 * RILO Mobile App - Shared State, Helpers, Toast, i18n, Notifications & Modal Engine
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
