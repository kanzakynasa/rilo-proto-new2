/**
 * RILO Mobile App - Balance Points, e-Wallet Withdraw, Bank Transfer & Vouchers
 */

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
