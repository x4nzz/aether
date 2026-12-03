(function AetherTheme() {
  if (
    !window.Spicetify ||
    !Spicetify.Player ||
    !Spicetify.Platform ||
    !Spicetify.CosmosAsync ||
    !Spicetify.Playbar
  ) {
    setTimeout(AetherTheme, 150);
    return;
  }

  const BITCHORD_ACCENT = "#FA243C";
  const STORAGE_KEY = "aether:settings:v5";
  const DEFAULT_SETTINGS = {
    accentMode: "dynamic",      // Default matches current album artwork
    barColorMode: "album",      // "album" | "accent" | "white" | "custom"
    barCustomColor: "#FA243C",
    barStyle: "shimmer",        // "shimmer" | "clean"
    playerMode: "minimal",      // "minimal" | "full"
    glassStyle: "liquid"        // "liquid" | "frosted"
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  const settings = loadSettings();
  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
    applySettingsToDOM();
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").trim().replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
  }

  function luminance(r, g, b) {
    const a = [r, g, b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  function ensureReadableAccent(hex, isDark) {
    const rgb = hexToRgb(hex);
    if (!rgb) return BITCHORD_ACCENT;
    let [r, g, b] = rgb;
    const lum = luminance(r, g, b);
    if (isDark && lum < 0.18) {
      r = r + (255 - r) * 0.45;
      g = g + (255 - g) * 0.45;
      b = b + (255 - b) * 0.45;
    } else if (!isDark && lum > 0.55) {
      r *= 0.6; g *= 0.6; b *= 0.6;
    }
    return rgbToHex(r, g, b);
  }

  /* Mutes raw artwork color into a velvet matte background like BitChord Lyrics */
  function toVelvetMatte(hex, factor1 = 0.48, factor2 = 0.26) {
    const rgb = hexToRgb(hex) || [58, 52, 34];
    const maxC = Math.max(rgb[0], rgb[1], rgb[2], 1);
    const scale = maxC > 165 ? 165 / maxC : 1;
    const r = rgb[0] * scale;
    const g = rgb[1] * scale;
    const b = rgb[2] * scale;
    return [
      rgbToHex(r * factor1 + 12, g * factor1 + 12, b * factor1 + 14),
      rgbToHex(r * factor2 + 10, g * factor2 + 10, b * factor2 + 12)
    ];
  }

  function mixWithWhite(rgb, amount) {
    return [
      Math.round(rgb[0] + (255 - rgb[0]) * amount),
      Math.round(rgb[1] + (255 - rgb[1]) * amount),
      Math.round(rgb[2] + (255 - rgb[2]) * amount)
    ];
  }

  function resolveArtworkUrl(item) {
    if (!item) return "";
    let url =
      item?.album?.images?.[0]?.url ||
      item?.images?.[0]?.url ||
      item?.metadata?.image_xlarge_url ||
      item?.metadata?.image_large_url ||
      item?.metadata?.image_url ||
      "";
    if (url.startsWith("spotify:image:")) {
      url = "https://i.scdn.co/image/" + url.slice("spotify:image:".length);
    }
    return url;
  }

  function formatTime(ms) {
    const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function detectScheme() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--spice-main").trim();
    const rgb = hexToRgb(raw);
    const isLight = rgb ? luminance(rgb[0], rgb[1], rgb[2]) > 0.5 : false;
    document.documentElement.setAttribute("data-aether-scheme", isLight ? "light" : "dark");
    return !isLight;
  }

  const ICONS = {
    close: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    play: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.65c0-1.08 1.18-1.74 2.1-1.18l9.85 5.95c.9.54.9 1.84 0 2.38l-9.85 5.95c-.92.56-2.1-.1-2.1-1.18V5.65z"/></svg>',
    pause: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="6.2" y="4.5" width="4.2" height="15" rx="1.6"/><rect x="13.6" y="4.5" width="4.2" height="15" rx="1.6"/></svg>',
    playSm: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.65c0-1.08 1.18-1.74 2.1-1.18l9.85 5.95c.9.54.9 1.84 0 2.38l-9.85 5.95c-.92.56-2.1-.1-2.1-1.18V5.65z"/></svg>',
    pauseSm: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6.2" y="4.5" width="4.2" height="15" rx="1.6"/><rect x="13.6" y="4.5" width="4.2" height="15" rx="1.6"/></svg>',
    prev: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M11.6 12.75a.88.88 0 0 1 0-1.5l7.25-4.46c.6-.37 1.35.06 1.35.75v8.92c0 .69-.75 1.12-1.35.75l-7.25-4.46zm-8.4 0a.88.88 0 0 1 0-1.5l7.25-4.46c.6-.37 1.35.06 1.35.75v8.92c0 .69-.75 1.12-1.35.75L3.2 12.75z"/></svg>',
    next: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12.4 11.25a.88.88 0 0 1 0 1.5l-7.25 4.46c-.6.37-1.35-.06-1.35-.75V7.54c0-.69.75-1.12 1.35-.75l7.25 4.46zm8.4 0a.88.88 0 0 1 0 1.5l-7.25 4.46c-.6.37-1.35-.06-1.35-.75V7.54c0-.69.75-1.12 1.35-.75l7.25 4.46z"/></svg>',
    prevSm: '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M11.6 12.75a.88.88 0 0 1 0-1.5l7.25-4.46c.6-.37 1.35.06 1.35.75v8.92c0 .69-.75 1.12-1.35.75l-7.25-4.46zm-8.4 0a.88.88 0 0 1 0-1.5l7.25-4.46c.6-.37 1.35.06 1.35.75v8.92c0 .69-.75 1.12-1.35.75L3.2 12.75z"/></svg>',
    nextSm: '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12.4 11.25a.88.88 0 0 1 0 1.5l-7.25 4.46c-.6.37-1.35-.06-1.35-.75V7.54c0-.69.75-1.12 1.35-.75l7.25 4.46zm8.4 0a.88.88 0 0 1 0 1.5l-7.25 4.46c-.6.37-1.35-.06-1.35-.75V7.54c0-.69.75-1.12 1.35-.75l7.25 4.46z"/></svg>',
    shuffle: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/></svg>',
    repeat: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    quotes: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9A2.5 2.5 0 0 1 17.5 17H11l-4.5 3.4A.8.8 0 0 1 5.2 19.7V17H6.5A2.5 2.5 0 0 1 4 14.5v-9zm5.2 2.4c-1.2 0-2.1.9-2.1 2.1s.9 2.1 2.1 2.1c.2 0 .4 0 .6-.1-.2 1-.9 1.8-1.9 2.2a.7.7 0 1 0 .5 1.3c1.9-.7 3-2.5 3-4.6 0-1.8-.9-3-2.2-3zm6.2 0c-1.2 0-2.1.9-2.1 2.1s.9 2.1 2.1 2.1c.2 0 .4 0 .6-.1-.2 1-.9 1.8-1.9 2.2a.7.7 0 1 0 .5 1.3c1.9-.7 3-2.5 3-4.6 0-1.8-.9-3-2.2-3z"/></svg>',
    heart: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
  };

  let backdropEl = null;
  let currentTrackUri = "";
  let lastAlbumColors = { c1: BITCHORD_ACCENT, c2: "#FF8A5C", c3: "#5E5CE6" };

  function ensureBackdrop() {
    if (backdropEl && document.body.contains(backdropEl)) return;
    backdropEl = document.createElement("div");
    backdropEl.id = "aether-backdrop";
    document.body.prepend(backdropEl);
  }

  function applyAccentColor(hex) {
    const rgb = hexToRgb(hex) || [250, 36, 60];
    const root = document.documentElement.style;
    root.setProperty("--aether-accent", `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    root.setProperty("--aether-accent-rgb", `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`);
  }

  function applyProgressBarPalette(isDark) {
    const root = document.documentElement.style;
    let baseHex = BITCHORD_ACCENT;
    let tipHex = null;

    if (settings.barColorMode === "album") {
      baseHex = ensureReadableAccent(lastAlbumColors.c1, isDark);
      tipHex = ensureReadableAccent(lastAlbumColors.c2, isDark);
    } else if (settings.barColorMode === "accent") {
      baseHex = settings.accentMode === "dynamic"
        ? ensureReadableAccent(lastAlbumColors.c1, isDark)
        : BITCHORD_ACCENT;
    } else if (settings.barColorMode === "white") {
      baseHex = isDark ? "#FFFFFF" : "#141418";
      tipHex = isDark ? "#E5E5EA" : "#3A3A44";
    } else {
      baseHex = ensureReadableAccent(settings.barCustomColor, isDark);
    }

    const rgb = hexToRgb(baseHex) || [250, 36, 60];
    const tipRgb = hexToRgb(tipHex) || mixWithWhite(rgb, isDark ? 0.42 : 0.25);

    root.setProperty("--aether-bar-c1", `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.88)`);
    root.setProperty("--aether-bar-c2", `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    root.setProperty("--aether-bar-c3", `rgb(${tipRgb[0]}, ${tipRgb[1]}, ${tipRgb[2]})`);
    root.setProperty("--aether-bar-glow", `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.44)`);
  }

  async function updatePaletteForTrack(item) {
    const isDark = detectScheme();
    const uri = item?.uri || "";
    if (!uri || !window.Spicetify?.colorExtractor) {
      applyAccentColor(BITCHORD_ACCENT);
      applyProgressBarPalette(isDark);
      return;
    }
    try {
      const colors = await Spicetify.colorExtractor(uri);
      const c1 = colors?.VIBRANT || colors?.PROMINENT || "#FA243C";
      const c2 = colors?.LIGHT_VIBRANT || colors?.VIBRANT_NON_ALARMING || "#FF8A5C";
      const c3 = colors?.DARK_VIBRANT || colors?.DESATURATED || "#5E5CE6";
      lastAlbumColors = { c1, c2, c3 };

      const r1 = hexToRgb(c1) || [250, 36, 60];
      const r2 = hexToRgb(c2) || [255, 138, 92];
      const r3 = hexToRgb(c3) || [94, 92, 230];
      const [lyBg1, lyBg2] = toVelvetMatte(colors?.DESATURATED || colors?.PROMINENT || c3);

      const root = document.documentElement.style;
      root.setProperty("--aether-c1", `rgba(${r1[0]}, ${r1[1]}, ${r1[2]}, 0.25)`);
      root.setProperty("--aether-c2", `rgba(${r2[0]}, ${r2[1]}, ${r2[2]}, 0.18)`);
      root.setProperty("--aether-c3", `rgba(${r3[0]}, ${r3[1]}, ${r3[2]}, 0.16)`);
      root.setProperty("--aether-ly-bg1", lyBg1);
      root.setProperty("--aether-ly-bg2", lyBg2);

      applyAccentColor(settings.accentMode === "dynamic" ? ensureReadableAccent(c1, isDark) : BITCHORD_ACCENT);
    } catch {
      applyAccentColor(BITCHORD_ACCENT);
    }
    applyProgressBarPalette(isDark);
  }

  /* React-safe icon replacement for Floating Pill buttons */
  function attachAppleIconOverlay(btn, svgMarkup) {
    if (!btn || btn.dataset.aetherIco === "1") return;
    btn.dataset.aetherIco = "1";
    btn.classList.add("aether-has-icon");
    const span = document.createElement("span");
    span.className = "aether-btn-icon";
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = svgMarkup;
    btn.appendChild(span);
  }

  function attachPlayPauseOverlay(btn) {
    if (!btn || btn.dataset.aetherIco === "1") return;
    btn.dataset.aetherIco = "1";
    btn.classList.add("aether-has-icon");
    const span = document.createElement("span");
    span.className = "aether-btn-icon aether-pp-wrap";
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = `<span class="aether-pp-play">${ICONS.playSm}</span><span class="aether-pp-pause">${ICONS.pauseSm}</span>`;
    btn.appendChild(span);
  }

  function tagLayoutContainers() {
    const globalNav = document.querySelector(".Root__globalNav") || document.querySelector('[data-testid="global-nav-bar"]');
    if (globalNav) globalNav.setAttribute("data-aether-role", "global-nav");
    const leftSidebar = document.querySelector(".Root__nav-bar") || document.getElementById("Desktop_LeftSidebar_Id");
    if (leftSidebar) leftSidebar.setAttribute("data-aether-role", "left-sidebar");
    const rightSidebar = document.querySelector(".Root__right-sidebar") || document.getElementById("Desktop_PanelContainer_Id");
    if (rightSidebar) rightSidebar.setAttribute("data-aether-role", "right-sidebar");
    const mainView = document.querySelector(".Root__main-view") || document.querySelector("main")?.closest(".Root__top-container > div");
    if (mainView) mainView.setAttribute("data-aether-role", "main-view");

    const nativeLyricsBtn = document.querySelector('button[data-testid="lyrics-button"]');
    if (nativeLyricsBtn) {
      nativeLyricsBtn.classList.toggle("is-aether-active", lyState.open);
      nativeLyricsBtn.setAttribute("aria-pressed", lyState.open ? "true" : "false");
      attachAppleIconOverlay(nativeLyricsBtn, ICONS.quotes);
    }

    const playerOuter = document.querySelector(".Root__now-playing-bar") || document.querySelector('footer[data-testid="now-playing-bar"]');
    if (playerOuter) {
      playerOuter.setAttribute("data-aether-role", "player-outer");
      const pill =
        playerOuter.querySelector(".main-nowPlayingBar-container") ||
        playerOuter.querySelector('[data-testid="now-playing-bar"] > div') ||
        playerOuter.firstElementChild;
      if (pill && pill !== playerOuter) {
        pill.setAttribute("data-aether-role", "player-pill");
        if (!pill.querySelector("#aether-pill-aura")) {
          const aura = document.createElement("div");
          aura.id = "aether-pill-aura";
          pill.prepend(aura);
        }

        // Apply Apple SF icons inside the floating pill safely
        attachAppleIconOverlay(pill.querySelector('button[data-testid="control-button-shuffle"]'), ICONS.shuffle);
        attachAppleIconOverlay(pill.querySelector('button[data-testid="control-button-skip-back"]'), ICONS.prevSm);
        attachPlayPauseOverlay(pill.querySelector('button[data-testid="control-button-playpause"]'));
        attachAppleIconOverlay(pill.querySelector('button[data-testid="control-button-skip-forward"]'), ICONS.nextSm);
        attachAppleIconOverlay(pill.querySelector('button[data-testid="control-button-repeat"]'), ICONS.repeat);

        if (!pill.dataset.aetherGlintBound) {
          pill.dataset.aetherGlintBound = "1";
          pill.addEventListener("pointermove", (e) => {
            if (settings.glassStyle === "frosted") return;
            const rect = pill.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            pill.style.setProperty("--aether-mx", (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%");
            pill.style.setProperty("--aether-my", (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%");
          });
        }
      }
    }
  }

  function tagSearchPopoverSoon() {
    setTimeout(() => {
      const recentSearchEl = document.querySelector('[aria-label*="Recent searches" i], [data-testid="recent-searches"], [data-testid="search-results-popover"]');
      if (!recentSearchEl) return;
      const popover = recentSearchEl.closest('[data-floating-ui-portal] > div, [role="listbox"], .main-globalNav-searchSection > div > div') || recentSearchEl;
      popover.setAttribute("data-aether-role", "search-popover");
    }, 60);
  }

  /* --------------------------------------------------------------------------
     LYRICS FETCHERS & PARSER
     -------------------------------------------------------------------------- */
  const lyricsCache = new Map();
  let lyricsLoadToken = 0;

  function cacheSet(key, val) {
    if (lyricsCache.size > 40) lyricsCache.delete(lyricsCache.keys().next().value);
    lyricsCache.set(key, val);
  }

  function parseLrc(lrcText) {
    if (!lrcText || typeof lrcText !== "string") return [];
    const lines = [];
    const tagRe = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    for (const rawLine of lrcText.split(/\r?\n/)) {
      const matches = [...rawLine.matchAll(tagRe)];
      if (!matches.length) continue;
      const text = rawLine.replace(tagRe, "").trim();
      for (const m of matches) {
        const mins = parseInt(m[1], 10);
        const secs = parseInt(m[2], 10);
        const fracRaw = m[3] || "0";
        const ms = fracRaw.length === 3 ? parseInt(fracRaw, 10) : fracRaw.length === 2 ? parseInt(fracRaw, 10) * 10 : parseInt(fracRaw, 10) * 100;
        lines.push({ timeMs: mins * 60000 + secs * 1000 + ms, text, syllables: null });
      }
    }
    lines.sort((a, b) => a.timeMs - b.timeMs);
    return lines.filter((l) => l.text.length > 0);
  }

  function buildTimelineWithInterludes(rawLines) {
    if (!rawLines.length) return [];
    const out = [];
    if (rawLines[0].timeMs >= 4200) out.push({ isInterlude: true, timeMs: 0, endTimeMs: rawLines[0].timeMs });
    for (let i = 0; i < rawLines.length; i++) {
      out.push(rawLines[i]);
      const curr = rawLines[i];
      const next = rawLines[i + 1];
      if (next && next.timeMs - curr.timeMs >= 6500) {
        out.push({ isInterlude: true, timeMs: curr.timeMs + 2200, endTimeMs: next.timeMs });
      }
    }
    return out;
  }

  async function fetchJsonSafe(url) {
    try {
      return await Spicetify.CosmosAsync.get(url);
    } catch {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    }
  }

  async function fetchLyricsForItem(item) {
    const uri = item?.uri || "";
    if (!uri) return { kind: "none", lines: [] };
    if (lyricsCache.has(uri)) return lyricsCache.get(uri);

    const title = item?.name || item?.metadata?.title || "";
    const artist = item?.artists?.map((a) => a.name).join(", ") || item?.metadata?.artist_name || "";
    const primaryArtist = item?.artists?.[0]?.name || artist.split(",")[0] || "";
    const album = item?.album?.name || item?.metadata?.album_title || "";
    const durSec = Math.round((Spicetify.Player.getDuration() || 0) / 1000);

    if (uri.startsWith("spotify:track:")) {
      const trackId = uri.split(":")[2];
      try {
        const spRes = await Spicetify.CosmosAsync.get(
          `https://spclient.wg.spotify.com/color-lyrics/v2/track/${trackId}?format=json&vocalRemoval=false&market=from_token`
        );
        const ly = spRes?.lyrics;
        if (ly && Array.isArray(ly.lines) && ly.lines.length > 0) {
          const isSynced = ly.syncType === "LINE_SYNCED" || ly.syncType === "SYLLABLE_SYNCED";
          if (isSynced) {
            const parsed = ly.lines.map((line) => {
              const startMs = parseInt(line.startTimeMs, 10) || 0;
              const text = String(line.words || "").trim();
              let syllables = null;
              if (Array.isArray(line.syllables) && line.syllables.length > 0 && text) {
                let cursor = 0;
                syllables = line.syllables
                  .map((s) => {
                    const count = Number(s.numChars) || 0;
                    const slice = text.slice(cursor, cursor + count);
                    cursor += count;
                    return { text: slice, startMs: parseInt(s.startTimeMs, 10) || startMs };
                  })
                  .filter((s) => s.text.length > 0);
                if (cursor < text.length && syllables.length) syllables[syllables.length - 1].text += text.slice(cursor);
              }
              return { timeMs: startMs, text, syllables };
            }).filter((l) => l.text.length > 0);

            if (parsed.length) {
              const result = { kind: "synced", lines: buildTimelineWithInterludes(parsed) };
              cacheSet(uri, result);
              return result;
            }
          } else {
            const unsynced = ly.lines.map((l) => ({ timeMs: 0, text: String(l.words || "").trim() })).filter((l) => l.text.length > 0);
            if (unsynced.length) {
              const result = { kind: "unsynced", lines: unsynced };
              cacheSet(uri, result);
              return result;
            }
          }
        }
      } catch {}
    }

    if (title && primaryArtist) {
      try {
        const params = new URLSearchParams({ track_name: title, artist_name: primaryArtist });
        if (album) params.set("album_name", album);
        if (durSec > 0) params.set("duration", String(durSec));

        let data = null;
        try {
          data = await fetchJsonSafe(`https://lrclib.net/api/get?${params.toString()}`);
        } catch {
          const sp = new URLSearchParams({ track_name: title, artist_name: primaryArtist });
          const hits = await fetchJsonSafe(`https://lrclib.net/api/search?${sp.toString()}`);
          if (Array.isArray(hits) && hits.length) {
            data =
              hits.find((h) => h.syncedLyrics && (durSec <= 0 || Math.abs((h.duration || 0) - durSec) <= 6)) ||
              hits.find((h) => h.syncedLyrics) ||
              hits[0];
          }
        }

        if (data?.instrumental) {
          const result = { kind: "instrumental", lines: [] };
          cacheSet(uri, result);
          return result;
        }
        if (data?.syncedLyrics) {
          const parsed = parseLrc(data.syncedLyrics);
          if (parsed.length) {
            const result = { kind: "synced", lines: buildTimelineWithInterludes(parsed) };
            cacheSet(uri, result);
            return result;
          }
        }
        if (data?.plainLyrics) {
          const plain = data.plainLyrics.split(/\r?\n/).map((t) => t.trim()).filter(Boolean).map((text) => ({ timeMs: 0, text }));
          if (plain.length) {
            const result = { kind: "unsynced", lines: plain };
            cacheSet(uri, result);
            return result;
          }
        }
      } catch {}
    }

    const empty = { kind: "none", lines: [] };
    cacheSet(uri, empty);
    return empty;
  }

  /* --------------------------------------------------------------------------
     BITCHORD FULLSCREEN LYRICS STAGE
     -------------------------------------------------------------------------- */
  let lyOverlay = null;
  let lyEls = {};
  let lyState = {
    open: false,
    kind: "none",
    lines: [],
    lineNodes: [],
    activeIdx: -1,
    manualScrollUntil: 0,
    draggingScrub: false
  };
  let lyTickTimer = 0;
  let scrollAnimId = 0;

  function drawTinyBlurredCover(url) {
    if (!lyEls.bgCanvas || !url) return;
    const canvas = lyEls.bgCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.filter = "blur(10px) saturate(140%)";
        ctx.drawImage(img, -8, -8, canvas.width + 16, canvas.height + 16);
        canvas.style.opacity = "0.22";
      } catch {
        canvas.style.opacity = "0";
      }
    };
    img.onerror = () => { canvas.style.opacity = "0"; };
    img.src = url;
  }

  function buildLyricsOverlay() {
    if (lyOverlay) return;
    lyOverlay = document.createElement("section");
    lyOverlay.id = "aether-lyrics-overlay";
    lyOverlay.setAttribute("aria-label", "Aether Lyrics");
    lyOverlay.setAttribute("data-playing", "false");

    const bg = document.createElement("div");
    bg.className = "aether-ly-bg";
    const bgCanvas = document.createElement("canvas");
    bgCanvas.className = "aether-ly-bg-canvas";
    bgCanvas.width = 64;
    bgCanvas.height = 64;
    bg.appendChild(bgCanvas);

    // Top-left Close (matching BitChord Image 2)
    const closeWrap = document.createElement("div");
    closeWrap.className = "aether-ly-close-tl";
    const closeBtn = document.createElement("button");
    closeBtn.className = "aether-glass-btn aether-glass-btn--icon";
    closeBtn.title = "Close Lyrics (Esc)";
    closeBtn.innerHTML = ICONS.close;
    closeBtn.addEventListener("click", () => setLyricsOpen(false));
    closeWrap.appendChild(closeBtn);

    // Top-right Settings
    const topActions = document.createElement("div");
    topActions.className = "aether-ly-top-actions";
    const settingsBtn = document.createElement("button");
    settingsBtn.className = "aether-glass-btn aether-glass-btn--icon";
    settingsBtn.title = "Aether Settings (Alt + A)";
    settingsBtn.innerHTML = ICONS.gear;
    settingsBtn.addEventListener("click", () => openSettingsModal());
    topActions.appendChild(settingsBtn);

    const left = document.createElement("div");
    left.className = "aether-ly-left";
    const coverWrap = document.createElement("div");
    coverWrap.className = "aether-ly-cover-wrap";
    const coverImg = document.createElement("img");
    coverImg.className = "aether-ly-cover";
    coverImg.alt = "";
    coverWrap.appendChild(coverImg);

    const meta = document.createElement("div");
    meta.className = "aether-ly-meta";
    const titles = document.createElement("div");
    titles.className = "aether-ly-titles";
    const titleEl = document.createElement("div");
    titleEl.className = "aether-ly-title";
    const artistEl = document.createElement("div");
    artistEl.className = "aether-ly-artist";
    titles.append(titleEl, artistEl);

    const metaBtns = document.createElement("div");
    metaBtns.className = "aether-ly-meta-btns";
    const heartBtn = document.createElement("button");
    heartBtn.className = "aether-ly-circle-btn";
    heartBtn.title = "Like / Save Track";
    heartBtn.innerHTML = ICONS.heart;
    heartBtn.addEventListener("click", () => {
      try {
        Spicetify.Player.toggleHeart();
        setTimeout(syncLyricsTransportState, 140);
      } catch {}
    });
    const moreBtn = document.createElement("button");
    moreBtn.className = "aether-ly-circle-btn";
    moreBtn.title = "Aether Settings";
    moreBtn.innerHTML = ICONS.gear;
    moreBtn.addEventListener("click", () => openSettingsModal());
    metaBtns.append(heartBtn, moreBtn);
    meta.append(titles, metaBtns);

    const progWrap = document.createElement("div");
    progWrap.className = "aether-ly-progress-wrap";
    const scrub = document.createElement("div");
    scrub.className = "aether-ly-scrub";
    const scrubTrack = document.createElement("div");
    scrubTrack.className = "aether-ly-scrub-track";
    const scrubFill = document.createElement("div");
    scrubFill.className = "aether-ly-scrub-fill";
    scrubTrack.appendChild(scrubFill);
    scrub.appendChild(scrubTrack);

    const times = document.createElement("div");
    times.className = "aether-ly-times";
    const elapsedEl = document.createElement("span");
    elapsedEl.textContent = "0:00";
    const remainEl = document.createElement("span");
    remainEl.textContent = "-0:00";
    times.append(elapsedEl, remainEl);
    progWrap.append(scrub, times);

    const seekFromPointer = (clientX) => {
      const rect = scrub.getBoundingClientRect();
      return rect.width ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0;
    };
    scrub.addEventListener("pointerdown", (e) => {
      lyState.draggingScrub = true;
      scrub.classList.add("is-dragging");
      scrub.setPointerCapture(e.pointerId);
      const dur = Math.max(1, Spicetify.Player.getDuration() || 1);
      const ratio = seekFromPointer(e.clientX);
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      elapsedEl.textContent = formatTime(ratio * dur);
      remainEl.textContent = "-" + formatTime(dur - ratio * dur);
    });
    scrub.addEventListener("pointermove", (e) => {
      if (!lyState.draggingScrub) return;
      const dur = Math.max(1, Spicetify.Player.getDuration() || 1);
      const ratio = seekFromPointer(e.clientX);
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      elapsedEl.textContent = formatTime(ratio * dur);
      remainEl.textContent = "-" + formatTime(dur - ratio * dur);
    });
    const finishDrag = (e) => {
      if (!lyState.draggingScrub) return;
      lyState.draggingScrub = false;
      scrub.classList.remove("is-dragging");
      const dur = Math.max(1, Spicetify.Player.getDuration() || 1);
      const targetMs = Math.round(seekFromPointer(e.clientX) * dur);
      try {
        Spicetify.Player.seek(targetMs);
        tickLyrics();
      } catch {}
    };
    scrub.addEventListener("pointerup", finishDrag);
    scrub.addEventListener("pointercancel", finishDrag);

    const ctrls = document.createElement("div");
    ctrls.className = "aether-ly-controls";
    const shuffleBtn = document.createElement("button");
    shuffleBtn.className = "aether-ly-ctrl-btn";
    shuffleBtn.innerHTML = ICONS.shuffle;
    shuffleBtn.addEventListener("click", () => { try { Spicetify.Player.toggleShuffle(); setTimeout(syncLyricsTransportState, 120); } catch {} });
    const prevBtn = document.createElement("button");
    prevBtn.className = "aether-ly-ctrl-btn aether-ly-ctrl-btn--skip";
    prevBtn.innerHTML = ICONS.prev;
    prevBtn.addEventListener("click", () => Spicetify.Player.back());
    const playBtn = document.createElement("button");
    playBtn.className = "aether-ly-ctrl-btn aether-ly-ctrl-btn--play";
    playBtn.innerHTML = ICONS.play;
    playBtn.addEventListener("click", () => Spicetify.Player.togglePlay());
    const nextBtn = document.createElement("button");
    nextBtn.className = "aether-ly-ctrl-btn aether-ly-ctrl-btn--skip";
    nextBtn.innerHTML = ICONS.next;
    nextBtn.addEventListener("click", () => Spicetify.Player.next());
    const repeatBtn = document.createElement("button");
    repeatBtn.className = "aether-ly-ctrl-btn";
    repeatBtn.innerHTML = ICONS.repeat;
    repeatBtn.addEventListener("click", () => { try { Spicetify.Player.toggleRepeat(); setTimeout(syncLyricsTransportState, 120); } catch {} });
    ctrls.append(shuffleBtn, prevBtn, playBtn, nextBtn, repeatBtn);
    left.append(coverWrap, meta, progWrap, ctrls);

    const right = document.createElement("div");
    right.className = "aether-ly-right";
    const scrollEl = document.createElement("div");
    scrollEl.className = "aether-ly-scroll";
    const resyncBtn = document.createElement("button");
    resyncBtn.className = "aether-glass-btn aether-ly-resync";
    resyncBtn.textContent = "Resync Lyrics";
    resyncBtn.addEventListener("click", () => {
      lyState.manualScrollUntil = 0;
      resyncBtn.classList.remove("is-visible");
      if (lyState.activeIdx >= 0) glideScrollToIndex(lyState.activeIdx, false);
    });
    const markManualScroll = () => {
      if (lyState.kind !== "synced") return;
      if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = 0; }
      lyState.manualScrollUntil = performance.now() + 4200;
      resyncBtn.classList.add("is-visible");
    };
    scrollEl.addEventListener("wheel", markManualScroll, { passive: true });
    scrollEl.addEventListener("touchstart", markManualScroll, { passive: true });

    right.append(scrollEl, resyncBtn);
    lyOverlay.append(bg, closeWrap, topActions, left, right);
    document.body.appendChild(lyOverlay);

    lyEls = { bgCanvas, coverImg, titleEl, artistEl, heartBtn, elapsedEl, remainEl, shuffleBtn, playBtn, repeatBtn, scrollEl, resyncBtn };
  }

  function syncLyricsTransportState() {
    let playing = false;
    try { playing = Boolean(Spicetify.Player.isPlaying()); } catch {}
    document.documentElement.setAttribute("data-aether-playing", playing ? "true" : "false");
    if (!lyOverlay) return;
    lyOverlay.setAttribute("data-playing", playing ? "true" : "false");
    lyEls.playBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
    try {
      lyEls.shuffleBtn.classList.toggle("is-active", Boolean(Spicetify.Player.getShuffle()));
      lyEls.repeatBtn.classList.toggle("is-active", (Spicetify.Player.getRepeat() || 0) > 0);
      lyEls.heartBtn.classList.toggle("is-loved", Boolean(Spicetify.Player.getHeart()));
    } catch {}
  }

  function renderEmptyState(title, subtitle) {
    const box = document.createElement("div");
    box.className = "aether-ly-empty-card";
    const t = document.createElement("div");
    t.className = "aether-ly-empty-title";
    t.textContent = title;
    const s = document.createElement("div");
    s.className = "aether-ly-empty-sub";
    s.textContent = subtitle;
    box.append(t, s);
    lyEls.scrollEl.appendChild(box);
  }

  function renderLyricsLines(payload) {
    if (!lyOverlay) return;
    lyState.kind = payload.kind;
    lyState.lines = payload.lines || [];
    lyState.lineNodes = [];
    lyState.activeIdx = -1;
    lyState.manualScrollUntil = 0;
    lyEls.resyncBtn.classList.remove("is-visible");
    lyEls.scrollEl.innerHTML = "";
    lyEls.scrollEl.scrollTop = 0;

    if (payload.kind === "instrumental") {
      renderEmptyState("Instrumental", "Sit back and enjoy the music.");
      return;
    }
    if (!lyState.lines.length) {
      renderEmptyState("Lyrics Not Available", "Enjoy the track — lyrics haven’t been synced for this song yet.");
      return;
    }

    const frag = document.createDocumentFragment();
    lyState.lines.forEach((line) => {
      if (line.isInterlude) {
        const wrap = document.createElement("div");
        wrap.className = "aether-ly-interlude";
        const dots = [];
        for (let d = 0; d < 3; d++) {
          const dot = document.createElement("span");
          dot.className = "aether-ly-dot";
          wrap.appendChild(dot);
          dots.push(dot);
        }
        line._dots = dots;
        frag.appendChild(wrap);
        lyState.lineNodes.push(wrap);
        return;
      }

      const p = document.createElement("p");
      p.className = "aether-ly-line";
      if (payload.kind !== "synced") p.classList.add("is-unsynced");

      if (line.syllables && line.syllables.length > 0) {
        line._sylNodes = line.syllables.map((s) => {
          const span = document.createElement("span");
          span.className = "aether-ly-syllable";
          span.textContent = s.text;
          p.appendChild(span);
          return { el: span, startMs: s.startMs };
        });
      } else {
        p.textContent = line.text;
      }

      if (payload.kind === "synced") {
        p.addEventListener("click", () => {
          lyState.manualScrollUntil = 0;
          lyEls.resyncBtn.classList.remove("is-visible");
          try {
            Spicetify.Player.seek(line.timeMs);
            setTimeout(() => tickLyrics(false), 40);
          } catch {}
        });
      }
      frag.appendChild(p);
      lyState.lineNodes.push(p);
    });

    lyEls.scrollEl.appendChild(frag);
    if (payload.kind === "synced") tickLyrics(true);
  }

  async function refreshLyricsOverlayForTrack(item) {
    if (!lyOverlay) return;
    const token = ++lyricsLoadToken;
    const cover = resolveArtworkUrl(item);
    lyEls.titleEl.textContent = item?.name || "Nothing Playing";
    lyEls.artistEl.textContent = item?.artists?.map((a) => a.name).join(", ") || "";
    if (cover) {
      lyEls.coverImg.src = cover;
      drawTinyBlurredCover(cover);
    }
    lyEls.scrollEl.innerHTML = "";
    renderEmptyState("Loading Lyrics…", "Syncing timing with track");
    const result = await fetchLyricsForItem(item);
    if (token !== lyricsLoadToken) return;
    renderLyricsLines(result);
  }

  function findActiveLineIndex(lines, ms) {
    if (!lines.length) return -1;
    let lo = 0, hi = lines.length - 1, best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].timeMs <= ms + 130) { best = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    return best;
  }

  /* Aligns active lyric smoothly beside the cover art (BitChord Image 2) */
  function glideScrollToIndex(idx, instant = false) {
    const node = lyState.lineNodes[idx];
    const sc = lyEls.scrollEl;
    if (!node || !sc) return;

    const target = Math.max(0, node.offsetTop - sc.clientHeight * 0.34 + node.offsetHeight * 0.5);
    if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = 0; }
    if (instant) { sc.scrollTop = target; return; }

    const startTop = sc.scrollTop;
    const delta = target - startTop;
    if (Math.abs(delta) < 1) return;

    const startTime = performance.now();
    const duration = 340;
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      sc.scrollTop = startTop + delta * eased;
      if (t < 1 && lyState.open) {
        scrollAnimId = requestAnimationFrame(step);
      } else {
        scrollAnimId = 0;
      }
    };
    scrollAnimId = requestAnimationFrame(step);
  }

  function applyLineDepthClasses(activeIdx) {
    const nodes = lyState.lineNodes;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const dist = activeIdx < 0 ? 4 : Math.abs(i - activeIdx);
      const isAct = i === activeIdx;
      el.classList.toggle("is-active", isAct);
      el.classList.toggle("is-passed", activeIdx >= 0 && i < activeIdx);
      if (el.classList.contains("aether-ly-line")) {
        if (dist <= 2) el.setAttribute("data-dist", String(dist));
        else el.removeAttribute("data-dist");
      }
    }
  }

  function tickLyrics(forceInstant = false) {
    if (!lyState.open || !lyOverlay || document.hidden) return;
    let posMs = 0, durMs = 1;
    try {
      posMs = Spicetify.Player.getProgress() || 0;
      durMs = Math.max(1, Spicetify.Player.getDuration() || 1);
    } catch {}

    if (!lyState.draggingScrub) {
      const ratio = Math.min(1, Math.max(0, posMs / durMs));
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      lyEls.elapsedEl.textContent = formatTime(posMs);
      lyEls.remainEl.textContent = "-" + formatTime(Math.max(0, durMs - posMs));
    }

    if (lyState.kind !== "synced" || !lyState.lines.length) return;

    const nextIdx = findActiveLineIndex(lyState.lines, posMs);
    if (nextIdx !== lyState.activeIdx) {
      lyState.activeIdx = nextIdx;
      applyLineDepthClasses(nextIdx);
      if (nextIdx >= 0 && performance.now() > lyState.manualScrollUntil) {
        lyEls.resyncBtn.classList.remove("is-visible");
        glideScrollToIndex(nextIdx, forceInstant);
      }
    }

    if (lyState.activeIdx >= 0) {
      const activeLine = lyState.lines[lyState.activeIdx];
      if (activeLine?.isInterlude && activeLine._dots) {
        const p = Math.min(1, Math.max(0, (posMs - activeLine.timeMs) / Math.max(1, activeLine.endTimeMs - activeLine.timeMs)));
        activeLine._dots.forEach((dot, dIdx) => dot.classList.toggle("is-lit", p >= dIdx / 3));
      } else if (activeLine?._sylNodes) {
        const nextLineStart = lyState.lines[lyState.activeIdx + 1]?.timeMs ?? activeLine.timeMs + 4000;
        const syls = activeLine._sylNodes;
        for (let s = 0; s < syls.length; s++) {
          const start = syls[s].startMs;
          const end = s + 1 < syls.length ? syls[s + 1].startMs : nextLineStart;
          const p = Math.min(1, Math.max(0, (posMs - start) / Math.max(120, end - start)));
          syls[s].el.style.setProperty("--syllable-p", p.toFixed(3));
        }
      }
    }
  }

  function startLyricsTicker() {
    if (lyTickTimer) return;
    lyTickTimer = setInterval(() => {
      if (!lyState.open || document.hidden) return;
      tickLyrics(false);
    }, 110);
  }

  function stopLyricsTicker() {
    if (lyTickTimer) { clearInterval(lyTickTimer); lyTickTimer = 0; }
    if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = 0; }
  }

  function setLyricsOpen(open) {
    buildLyricsOverlay();
    const next = Boolean(open);
    if (next === lyState.open) return;
    lyState.open = next;
    lyOverlay.classList.toggle("is-open", next);
    tagLayoutContainers();
    if (next) {
      syncLyricsTransportState();
      refreshLyricsOverlayForTrack(Spicetify.Player.data?.item);
      startLyricsTicker();
    } else {
      stopLyricsTicker();
    }
  }

  /* --------------------------------------------------------------------------
     SETTINGS MODAL
     -------------------------------------------------------------------------- */
  let settingsModalEl = null;
  let customRowEl = null;

  function applySettingsToDOM() {
    const html = document.documentElement;
    html.setAttribute("data-aether-glass", settings.glassStyle);
    html.setAttribute("data-aether-bar-style", settings.barStyle);
    html.setAttribute("data-aether-player", settings.playerMode);
    updatePaletteForTrack(Spicetify.Player.data?.item);
    if (customRowEl) customRowEl.style.display = settings.barColorMode === "custom" ? "flex" : "none";
  }

  function buildSettingsModal() {
    if (settingsModalEl) return;
    settingsModalEl = document.createElement("div");
    settingsModalEl.id = "aether-settings-modal";
    const card = document.createElement("div");
    card.className = "aether-settings-card";

    const head = document.createElement("div");
    head.className = "aether-settings-head";
    const h2 = document.createElement("h2");
    h2.textContent = "Aether Appearance";
    const closeBtn = document.createElement("button");
    closeBtn.className = "aether-glass-btn aether-glass-btn--icon";
    closeBtn.innerHTML = ICONS.close;
    closeBtn.addEventListener("click", () => closeSettingsModal());
    head.append(h2, closeBtn);
    card.appendChild(head);

    const makeSegRow = (title, desc, options, getVal, setVal, stack = false) => {
      const row = document.createElement("div");
      row.className = stack ? "aether-setting-row aether-setting-row--stack" : "aether-setting-row";
      const left = document.createElement("div");
      const lbl = document.createElement("div");
      lbl.className = "aether-setting-label";
      lbl.textContent = title;
      const d = document.createElement("div");
      d.className = "aether-setting-desc";
      d.textContent = desc;
      left.append(lbl, d);
      const seg = document.createElement("div");
      seg.className = "aether-seg";
      const btns = options.map(([val, label]) => {
        const b = document.createElement("button");
        b.textContent = label;
        b.classList.toggle("is-active", getVal() === val);
        b.addEventListener("click", () => {
          setVal(val);
          saveSettings();
          btns.forEach((btn, idx) => btn.classList.toggle("is-active", options[idx][0] === getVal()));
        });
        seg.appendChild(b);
        return b;
      });
      row.append(left, seg);
      return row;
    };

    card.appendChild(
      makeSegRow(
        "Progress Bar Color",
        "Match album cover, theme accent, Apple white, or pick any color",
        [
          ["album", "Album Cover"],
          ["accent", "Accent"],
          ["white", "Apple White"],
          ["custom", "Custom"]
        ],
        () => settings.barColorMode,
        (v) => (settings.barColorMode = v),
        true
      )
    );

    customRowEl = document.createElement("div");
    customRowEl.className = "aether-setting-row";
    customRowEl.style.display = settings.barColorMode === "custom" ? "flex" : "none";
    const cLeft = document.createElement("div");
    const cLbl = document.createElement("div");
    cLbl.className = "aether-setting-label";
    cLbl.textContent = "Custom Bar Color";
    const cDesc = document.createElement("div");
    cDesc.className = "aether-setting-desc";
    cDesc.textContent = "Pick a preset or custom hex";
    cLeft.append(cLbl, cDesc);

    const swatchWrap = document.createElement("div");
    swatchWrap.className = "aether-swatches";
    const PRESETS = ["#FA243C", "#0A84FF", "#BF5AF2", "#30D158", "#FF9F0A", "#64D2FF"];
    const swatchBtns = [];
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.className = "aether-color-picker";
    colorInput.value = settings.barCustomColor;

    const refreshSwatchActive = () => {
      swatchBtns.forEach((btn) =>
        btn.classList.toggle("is-active", btn.dataset.hex.toLowerCase() === settings.barCustomColor.toLowerCase())
      );
      colorInput.value = settings.barCustomColor;
    };

    PRESETS.forEach((hex) => {
      const s = document.createElement("button");
      s.className = "aether-swatch";
      s.dataset.hex = hex;
      s.style.background = hex;
      s.addEventListener("click", () => {
        settings.barCustomColor = hex;
        refreshSwatchActive();
        saveSettings();
      });
      swatchWrap.appendChild(s);
      swatchBtns.push(s);
    });

    colorInput.addEventListener("input", () => {
      settings.barCustomColor = colorInput.value;
      refreshSwatchActive();
      saveSettings();
    });
    swatchWrap.appendChild(colorInput);
    refreshSwatchActive();
    customRowEl.append(cLeft, swatchWrap);
    card.appendChild(customRowEl);

    card.appendChild(makeSegRow("Progress Bar Effect", "Soft glow gradient or solid clean bar", [["shimmer", "Glow"], ["clean", "Clean"]], () => settings.barStyle, (v) => (settings.barStyle = v)));
    card.appendChild(makeSegRow("Player Controls", "Hide redundant icons for a clean Apple pill", [["minimal", "Minimal"], ["full", "Full"]], () => settings.playerMode, (v) => (settings.playerMode = v)));
    card.appendChild(makeSegRow("Theme Accent", "Match current album art or BitChord Crimson", [["dynamic", "Album Art"], ["bitchord", "BitChord"]], () => settings.accentMode, (v) => (settings.accentMode = v)));
    card.appendChild(makeSegRow("Glass Style", "Pointer specular refraction vs frosted", [["liquid", "Liquid"], ["frosted", "Frosted"]], () => settings.glassStyle, (v) => (settings.glassStyle = v)));

    settingsModalEl.appendChild(card);
    settingsModalEl.addEventListener("click", (e) => { if (e.target === settingsModalEl) closeSettingsModal(); });
    document.body.appendChild(settingsModalEl);
  }

  function openSettingsModal() { buildSettingsModal(); settingsModalEl.classList.add("is-open"); }
  function closeSettingsModal() { if (settingsModalEl) settingsModalEl.classList.remove("is-open"); }

  function hookNativeLyricsAndMenus() {
    document.addEventListener(
      "click",
      (e) => {
        const btn = e.target?.closest?.('button[data-testid="lyrics-button"]');
        if (!btn) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setLyricsOpen(!lyState.open);
      },
      true
    );

    document.addEventListener("focusin", (e) => {
      if (e.target?.matches?.('[data-testid="search-input"], .main-globalNav-searchInputContainer input')) {
        tagSearchPopoverSoon();
      }
    });

    try {
      Spicetify.Platform.History.listen((loc) => {
        setTimeout(tagLayoutContainers, 80);
        if (loc?.pathname === "/lyrics") {
          setLyricsOpen(true);
          try { Spicetify.Platform.History.goBack(); } catch {}
        }
      });
    } catch {}

    try {
      if (Spicetify.Menu?.SubMenu && Spicetify.Menu?.Item) {
        new Spicetify.Menu.SubMenu("Aether (BitChord)", [
          new Spicetify.Menu.Item("Open Aether Lyrics", false, () => setLyricsOpen(true)),
          new Spicetify.Menu.Item("Aether Settings…", false, () => openSettingsModal())
        ]).register();
      }
    } catch {}
  }

  function handleTrackChange() {
    const item = Spicetify.Player.data?.item;
    syncLyricsTransportState();
    tagLayoutContainers();
    const uri = item?.uri || "";
    updatePaletteForTrack(item);
    if (lyState.open && uri !== currentTrackUri) refreshLyricsOverlayForTrack(item);
    currentTrackUri = uri;
  }

  ensureBackdrop();
  applySettingsToDOM();
  tagLayoutContainers();
  hookNativeLyricsAndMenus();
  handleTrackChange();

  Spicetify.Player.addEventListener("songchange", handleTrackChange);
  Spicetify.Player.addEventListener("onplaypause", () => syncLyricsTransportState());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && lyState.open) tickLyrics(true);
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable;
    if (e.key === "Escape") {
      if (settingsModalEl?.classList.contains("is-open")) { closeSettingsModal(); return; }
      if (lyState.open) { setLyricsOpen(false); return; }
    }
    if (e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); setLyricsOpen(!lyState.open); }
    else if (e.altKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      if (settingsModalEl?.classList.contains("is-open")) closeSettingsModal();
      else openSettingsModal();
    } else if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "l") {
      setLyricsOpen(!lyState.open);
    }
  });
})();
