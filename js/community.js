/**
 * RILO Mobile App - Home Dashboard, Community News, Eco Impact & Sorting Guides
 */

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
