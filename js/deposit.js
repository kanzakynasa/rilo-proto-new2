/**
 * RILO Mobile App - Packaging Deposit Engine (Piece/Kg) & Transaction History
 */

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
