/**
 * RILO Clean SVG Icons & Official Brand Logos Library
 * Official Indonesian e-Wallet & Bank logos served locally from assets/logos/*.svg.
 */

const ICONS = {
  logo: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5"/><path d="M11 19h8.2a1.8 1.8 0 0 0 1.565-.89 1.82 1.82 0 0 0 .016-1.79L17 9.5"/><path d="m14 14 3-4.5-3-4.5"/><path d="M17 5H9.5a1.8 1.8 0 0 0-1.567.89 1.82 1.82 0 0 0-.015 1.79L10 11"/></svg>`,

  pin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  chevronDown: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
  arrowBack: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  alert: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>`,
  star: `<svg class="tier-star-svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`,

  scanQr: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>`,
  history: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
  mapLocation: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/></svg>`,
  leafImpact: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,

  bottle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6v3H9z"/><path d="M10 6v2l-3 4v8a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-8l-3-4V6"/><line x1="8" y1="15" x2="16" y2="15"/></svg>`,
  bottleLarge: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2h8v3H8z"/><path d="M9 5v2l-4 4.5V20a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8.5L15 7V5"/><line x1="6" y1="14" x2="18" y2="14"/><line x1="6" y1="18" x2="18" y2="18"/></svg>`,
  can: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="6" ry="2.5"/><path d="M6 5v14c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5"/><ellipse cx="12" cy="12" rx="6" ry="2.5" stroke-dasharray="2 2"/></svg>`,
  cap: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="m12 4v2"/><path d="m12 18v2"/><path d="m4 12h2"/><path d="m18 12h2"/></svg>`,
  glass: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4v4h-4z"/><path d="M10 6v3c-2 2-2 4-2 7a4 4 0 0 0 8 0c0-3 0-5-2-7V6"/><line x1="9" y1="16" x2="15" y2="16"/></svg>`,
  carton: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V4l5-2 5 2v4"/><path d="M4 8h16v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8Z"/><path d="M10 12h4"/><path d="M12 16h.01"/></svg>`,

  boxKg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
  paperKg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  plasticKg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h12l-1 14H7L6 6Z"/><path d="M9 6V4a3 3 0 0 1 6 0v2"/><circle cx="12" cy="13" r="2"/></svg>`,
  metalKg: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18h16"/><path d="M6 14h12"/><path d="M8 10h8"/><path d="M10 6h4"/></svg>`,

  check: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  checkSm: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,

  // Official Brand Logos (Wikimedia Commons official SVGs bundled locally)
  gopay: `<img src="assets/logos/gopay.svg" alt="GoPay" class="brand-logo-img" />`,
  dana: `<img src="assets/logos/dana.svg" alt="DANA" class="brand-logo-img" />`,
  shopeepay: `<img src="assets/logos/shopeepay.svg" alt="ShopeePay" class="brand-logo-img" />`,
  ovo: `<img src="assets/logos/ovo.svg" alt="OVO" class="brand-logo-img" />`,
  bca: `<img src="assets/logos/bca.svg" alt="Bank BCA" class="brand-logo-img" />`,
  mandiri: `<img src="assets/logos/mandiri.svg" alt="Bank Mandiri" class="brand-logo-img" />`,
  bri: `<img src="assets/logos/bri.svg" alt="Bank BRI" class="brand-logo-img" />`,

  newsFallbackDataUri: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320" viewBox="0 0 600 320"><rect width="600" height="320" fill="#f0eff3"/><rect x="24" y="24" width="552" height="272" rx="14" fill="#e6e4ea"/><circle cx="300" cy="144" r="28" fill="#761a38" fill-opacity="0.12"/><path d="M291 153h-3.8a2.2 2.2 0 0 1-1.9-3.3l5.5-9.5M298 153h9.8a2.2 2.2 0 0 0 1.9-3.3l-4.5-7.8M303 147l3.6-5.4-3.6-5.4M306.5 136h-9a2.2 2.2 0 0 0-1.9 3.3l3.4 5.9" fill="none" stroke="#761a38" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="300" y="196" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#52515c">RILO Bintaro</text></svg>`
  )
};

function getBrandLogoHtml(channelIdOrName) {
  const key = String(channelIdOrName || "").toLowerCase();
  if (key.includes("gopay")) return ICONS.gopay;
  if (key.includes("dana")) return ICONS.dana;
  if (key.includes("shopee")) return ICONS.shopeepay;
  if (key.includes("ovo")) return ICONS.ovo;
  if (key.includes("bca")) return ICONS.bca;
  if (key.includes("mandiri")) return ICONS.mandiri;
  if (key.includes("bri")) return ICONS.bri;
  return ICONS.gopay;
}

function getMaterialIcon(type) {
  switch (type) {
    case "bottle": return ICONS.bottle;
    case "bottle-large": return ICONS.bottleLarge;
    case "can": return ICONS.can;
    case "cap": return ICONS.cap;
    case "glass": return ICONS.glass;
    case "glass-large": return ICONS.glass;
    case "carton": return ICONS.carton;
    case "carton-large": return ICONS.carton;
    case "plastic-kg": return ICONS.plasticKg;
    case "box-kg": return ICONS.boxKg;
    case "paper-kg": return ICONS.paperKg;
    case "metal-kg": return ICONS.metalKg;
    case "glass-kg": return ICONS.glass;
    default: return ICONS.bottle;
  }
}
