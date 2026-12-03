/**
 * RILO Mobile App - Authentication, Profile Settings & Address Book Manager
 */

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
