/**
 * RILO Mobile App - Router & Application Bootstrap (v4.4 Modular Edition)
 * Zero-build vanilla SPA compatible with file://, localhost, and GitHub Pages.
 */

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
