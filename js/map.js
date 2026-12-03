/**
 * RILO Mobile App - Bintaro Interactive Maps (Leaflet Home & Full 10-Point Directory)
 */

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
