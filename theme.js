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
  const STORAGE_KEY = "aether:settings:v2";
  const DEFAULT_SETTINGS = {
    accentMode: "bitchord",     // "bitchord" | "dynamic"
    barColorMode: "album",      // "album" | "accent" | "white" | "custom"
    barCustomColor: "#FA243C",
    barStyle: "shimmer",        // "shimmer" | "clean"
    playerMode: "minimal",      // "minimal" | "full"
    glassStyle: "liquid",       // "liquid" | "frosted"
    ambientMotion: true,
    blurLyrics: true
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
      r *= 0.6;
      g *= 0.6;
      b *= 0.6;
    }
    return rgbToHex(r, g, b);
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

  let backdropEl = null;
  let bgLayers = [];
  let activeBgLayer = 0;
  let currentCoverUrl = "";
  let currentTrackUri = "";
  let lastAlbumColors = { c1: BITCHORD_ACCENT, c2: "#FF8A5C", c3: "#5E5CE6" };

  function ensureBackdrop() {
    if (backdropEl && document.body.contains(backdropEl)) return;
    backdropEl = document.createElement("div");
    backdropEl.id = "aether-backdrop";
    const imgA = document.createElement("img");
    imgA.className = "aether-bg-layer";
    imgA.alt = "";
    const imgB = document.createElement("img");
    imgB.className = "aether-bg-layer";
    imgB.alt = "";
    const orb1 = document.createElement("div");
    orb1.className = "aether-orb aether-orb--1";
    const orb2 = document.createElement("div");
    orb2.className = "aether-orb aether-orb--2";
    const orb3 = document.createElement("div");
    orb3.className = "aether-orb aether-orb--3";
    const scrim = document.createElement("div");
    scrim.className = "aether-scrim";
    backdropEl.append(imgA, imgB, orb1, orb2, orb3, scrim);
    document.body.prepend(backdropEl);
    bgLayers = [imgA, imgB];
  }

  function swapBackdropImage(url) {
    ensureBackdrop();
    if (!url || url === currentCoverUrl) return;
    currentCoverUrl = url;
    const nextIdx = activeBgLayer === 0 ? 1 : 0;
    const nextImg = bgLayers[nextIdx];
    const prevImg = bgLayers[activeBgLayer];
    const loader = new Image();
    loader.onload = () => {
      if (currentCoverUrl !== url) return;
      nextImg.src = url;
      nextImg.classList.add("is-visible");
      prevImg.classList.remove("is-visible");
      activeBgLayer = nextIdx;
    };
    loader.src = url;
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

    root.setProperty("--aether-bar-c1", `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.86)`);
    root.setProperty("--aether-bar-c2", `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    root.setProperty("--aether-bar-c3", `rgb(${tipRgb[0]}, ${tipRgb[1]}, ${tipRgb[2]})`);
    root.setProperty("--aether-bar-glow", `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.48)`);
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
      const root = document.documentElement.style;
      root.setProperty("--aether-c1", `rgba(${r1[0]}, ${r1[1]}, ${r1[2]}, 0.38)`);
      root.setProperty("--aether-c2", `rgba(${r2[0]}, ${r2[1]}, ${r2[2]}, 0.28)`);
      root.setProperty("--aether-c3", `rgba(${r3[0]}, ${r3[1]}, ${r3[2]}, 0.25)`);
      applyAccentColor(settings.accentMode === "dynamic" ? ensureReadableAccent(c1, isDark) : BITCHORD_ACCENT);
    } catch {
      applyAccentColor(BITCHORD_ACCENT);
    }
    applyProgressBarPalette(isDark);
  }

  let tagScheduled = false;
  function tagLayoutContainers() {
    if (tagScheduled) return;
    tagScheduled = true;
    requestAnimationFrame(() => {
      tagScheduled = false;
      const globalNav = document.querySelector(".Root__globalNav") || document.querySelector('[data-testid="global-nav-bar"]');
      if (globalNav) globalNav.setAttribute("data-aether-role", "global-nav");
      const leftSidebar = document.querySelector(".Root__nav-bar") || document.getElementById("Desktop_LeftSidebar_Id");
      if (leftSidebar) leftSidebar.setAttribute("data-aether-role", "left-sidebar");
      const rightSidebar = document.querySelector(".Root__right-sidebar") || document.getElementById("Desktop_PanelContainer_Id");
      if (rightSidebar) rightSidebar.setAttribute("data-aether-role", "right-sidebar");
      const mainView = document.querySelector(".Root__main-view") || document.querySelector("main")?.closest(".Root__top-container > div");
      if (mainView) mainView.setAttribute("data-aether-role", "main-view");

      // Self-healing tagger for Search Dropdown so background never bleeds through
      const recentSearchEl = document.querySelector('[aria-label*="Recent searches" i], [data-testid="recent-searches"], [data-testid="search-results-popover"]');
      if (recentSearchEl) {
        const popover = recentSearchEl.closest('[data-floating-ui-portal] > div, [role="listbox"], .main-globalNav-searchSection > div > div') || recentSearchEl;
        const rect = popover.getBoundingClientRect();
        if (rect.width > 120 && rect.width < window.innerWidth * 0.8) {
          popover.setAttribute("data-aether-role", "search-popover");
        }
      }

      // Sync active state on Spotify's native Lyrics button (since Aether replaces it)
      const nativeLyricsBtn = document.querySelector('button[data-testid="lyrics-button"]');
      if (nativeLyricsBtn) {
        nativeLyricsBtn.classList.toggle("is-aether-active", lyState.open);
        nativeLyricsBtn.setAttribute("aria-pressed", lyState.open ? "true" : "false");
      }

      // Floating Player Pill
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
          if (!pill.querySelector("#aether-pill-liquid-line")) {
            const line = document.createElement("div");
            line.id = "aether-pill-liquid-line";
            const fill = document.createElement("div");
            fill.id = "aether-pill-liquid-line-fill";
            line.appendChild(fill);
            pill.appendChild(line);
          }
          if (!pill.dataset.aetherGlintBound) {
            pill.dataset.aetherGlintBound = "1";
            pill.addEventListener("pointermove", (e) => {
              const rect = pill.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              pill.style.setProperty("--aether-mx", (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%");
              pill.style.setProperty("--aether-my", (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%");
            });
          }
        }
      }
    });
  }

  let anchorPosMs = 0;
  let anchorPerfMs = performance.now();
  let durationMs = 1;
  let isPlaying = false;
  let rafId = 0;
  let lastFrameMs = performance.now();

  function syncClockFromPlayer() {
    try {
      anchorPosMs = Spicetify.Player.getProgress() || 0;
      durationMs = Math.max(1, Spicetify.Player.getDuration() || 1);
      isPlaying = Boolean(Spicetify.Player.isPlaying());
      anchorPerfMs = performance.now();
      document.documentElement.setAttribute("data-aether-playing", isPlaying ? "true" : "false");
    } catch {}
  }

  function getInterpolatedMs() {
    if (!isPlaying) return Math.min(durationMs, Math.max(0, anchorPosMs));
    return Math.min(durationMs, Math.max(0, anchorPosMs + (performance.now() - anchorPerfMs)));
  }

  const lyricsCache = new Map();
  let lyricsLoadToken = 0;

  function cacheSet(key, val) {
    if (lyricsCache.size > 50) lyricsCache.delete(lyricsCache.keys().next().value);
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

  const ICONS = {
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>',
    pause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>',
    prev: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
    shuffle: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
    repeat: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
  };

  let lyOverlay = null;
  let lyEls = {};
  let lyState = {
    open: false,
    kind: "none",
    lines: [],
    lineNodes: [],
    activeIdx: -1,
    manualScrollUntil: 0,
    scrollTargetTop: 0,
    draggingScrub: false
  };

  function buildLyricsOverlay() {
    if (lyOverlay) return;
    lyOverlay = document.createElement("section");
    lyOverlay.id = "aether-lyrics-overlay";
    lyOverlay.setAttribute("aria-label", "Aether Lyrics");
    lyOverlay.setAttribute("data-playing", "false");

    const bg = document.createElement("div");
    bg.className = "aether-ly-bg";
    const bgImg = document.createElement("img");
    bgImg.className = "aether-ly-bg-img";
    bgImg.alt = "";
    const bgMesh = document.createElement("div");
    bgMesh.className = "aether-ly-bg-mesh";
    const bgVig = document.createElement("div");
    bgVig.className = "aether-ly-bg-vignette";
    bg.append(bgImg, bgMesh, bgVig);

    const topActions = document.createElement("div");
    topActions.className = "aether-ly-top-actions";
    const settingsBtn = document.createElement("button");
    settingsBtn.className = "aether-glass-btn aether-glass-btn--icon";
    settingsBtn.title = "Aether Settings (Alt + A)";
    settingsBtn.innerHTML = ICONS.gear;
    settingsBtn.addEventListener("click", () => openSettingsModal());
    const closeBtn = document.createElement("button");
    closeBtn.className = "aether-glass-btn aether-glass-btn--icon";
    closeBtn.title = "Close Lyrics (Esc)";
    closeBtn.innerHTML = ICONS.close;
    closeBtn.addEventListener("click", () => setLyricsOpen(false));
    topActions.append(settingsBtn, closeBtn);

    const left = document.createElement("div");
    left.className = "aether-ly-left";
    const coverWrap = document.createElement("div");
    coverWrap.className = "aether-ly-cover-wrap";
    const coverGlow = document.createElement("div");
    coverGlow.className = "aether-ly-cover-glow";
    const coverImg = document.createElement("img");
    coverImg.className = "aether-ly-cover";
    coverImg.alt = "";
    coverWrap.append(coverGlow, coverImg);

    const meta = document.createElement("div");
    meta.className = "aether-ly-meta";
    const titles = document.createElement("div");
    titles.className = "aether-ly-titles";
    const titleEl = document.createElement("div");
    titleEl.className = "aether-ly-title";
    const artistEl = document.createElement("div");
    artistEl.className = "aether-ly-artist";
    titles.append(titleEl, artistEl);

    const heartBtn = document.createElement("button");
    heartBtn.className = "aether-ly-heart";
    heartBtn.title = "Like / Save Track";
    heartBtn.innerHTML = ICONS.heart;
    heartBtn.addEventListener("click", () => {
      try {
        Spicetify.Player.toggleHeart();
        setTimeout(syncLyricsTransportState, 140);
      } catch {}
    });
    meta.append(titles, heartBtn);

    const progWrap = document.createElement("div");
    progWrap.className = "aether-ly-progress-wrap";
    const scrub = document.createElement("div");
    scrub.className = "aether-ly-scrub";
    const scrubTrack = document.createElement("div");
    scrubTrack.className = "aether-ly-scrub-track";
    const scrubFill = document.createElement("div");
    scrubFill.className = "aether-ly-scrub-fill";
    const scrubThumb = document.createElement("div");
    scrubThumb.className = "aether-ly-scrub-thumb";
    scrubTrack.append(scrubFill, scrubThumb);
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
      const ratio = seekFromPointer(e.clientX);
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      elapsedEl.textContent = formatTime(ratio * durationMs);
      remainEl.textContent = "-" + formatTime(durationMs - ratio * durationMs);
    });
    scrub.addEventListener("pointermove", (e) => {
      if (!lyState.draggingScrub) return;
      const ratio = seekFromPointer(e.clientX);
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      elapsedEl.textContent = formatTime(ratio * durationMs);
      remainEl.textContent = "-" + formatTime(durationMs - ratio * durationMs);
    });
    const finishDrag = (e) => {
      if (!lyState.draggingScrub) return;
      lyState.draggingScrub = false;
      scrub.classList.remove("is-dragging");
      const targetMs = Math.round(seekFromPointer(e.clientX) * durationMs);
      try {
        Spicetify.Player.seek(targetMs);
        anchorPosMs = targetMs;
        anchorPerfMs = performance.now();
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
    prevBtn.className = "aether-ly-ctrl-btn";
    prevBtn.innerHTML = ICONS.prev;
    prevBtn.addEventListener("click", () => Spicetify.Player.back());
    const playBtn = document.createElement("button");
    playBtn.className = "aether-ly-ctrl-btn aether-ly-ctrl-btn--play";
    playBtn.innerHTML = ICONS.play;
    playBtn.addEventListener("click", () => Spicetify.Player.togglePlay());
    const nextBtn = document.createElement("button");
    nextBtn.className = "aether-ly-ctrl-btn";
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
      if (lyState.activeIdx >= 0) centerLineAtIndex(lyState.activeIdx, true);
    });
    const markManualScroll = () => {
      if (lyState.kind !== "synced") return;
      lyState.manualScrollUntil = performance.now() + 4200;
      resyncBtn.classList.add("is-visible");
    };
    scrollEl.addEventListener("wheel", markManualScroll, { passive: true });
    scrollEl.addEventListener("touchstart", markManualScroll, { passive: true });

    right.append(scrollEl, resyncBtn);
    lyOverlay.append(bg, topActions, left, right);
    document.body.appendChild(lyOverlay);

    lyEls = { bgImg, coverGlow, coverImg, titleEl, artistEl, heartBtn, elapsedEl, remainEl, shuffleBtn, playBtn, repeatBtn, scrollEl, resyncBtn };
  }

  function syncLyricsTransportState() {
    if (!lyOverlay) return;
    const playing = Boolean(Spicetify.Player.isPlaying());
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
            anchorPosMs = line.timeMs;
            anchorPerfMs = performance.now();
            updateLyricsFrame(line.timeMs, true, 0.016);
          } catch {}
        });
      }
      frag.appendChild(p);
      lyState.lineNodes.push(p);
    });

    lyEls.scrollEl.appendChild(frag);
    if (payload.kind === "synced") updateLyricsFrame(getInterpolatedMs(), true, 0.016);
  }

  async function refreshLyricsOverlayForTrack(item) {
    if (!lyOverlay) return;
    const token = ++lyricsLoadToken;
    const cover = resolveArtworkUrl(item);
    lyEls.titleEl.textContent = item?.name || "Nothing Playing";
    lyEls.artistEl.textContent = item?.artists?.map((a) => a.name).join(", ") || "";
    if (cover) {
      lyEls.coverImg.src = cover;
      lyEls.bgImg.src = cover;
      lyEls.coverGlow.style.backgroundImage = `url("${cover}")`;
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

  function centerLineAtIndex(idx, instant = false) {
    const node = lyState.lineNodes[idx];
    if (!node || !lyEls.scrollEl) return;
    const sc = lyEls.scrollEl;
    const target = Math.max(0, node.offsetTop - sc.clientHeight * 0.3 + node.offsetHeight * 0.5);
    lyState.scrollTargetTop = target;
    if (instant) sc.scrollTop = target;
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
        if (!settings.blurLyrics) {
          el.setAttribute("data-dist", isAct ? "0" : "1");
          el.style.filter = "blur(0px)";
        } else {
          el.style.filter = "";
          if (dist <= 2) el.setAttribute("data-dist", String(dist));
          else el.removeAttribute("data-dist");
        }
        el.style.setProperty("--stagger", `${dist <= 3 ? dist * 22 : 0}ms`);
      }
    }
  }

  function updateLyricsFrame(posMs, forceSnap = false, dtSec = 0.016) {
    if (!lyState.open || !lyOverlay) return;
    if (!lyState.draggingScrub) {
      const ratio = durationMs > 0 ? Math.min(1, Math.max(0, posMs / durationMs)) : 0;
      lyOverlay.style.setProperty("--aether-ly-p", ratio.toFixed(4));
      lyEls.elapsedEl.textContent = formatTime(posMs);
      lyEls.remainEl.textContent = "-" + formatTime(Math.max(0, durationMs - posMs));
    }
    if (lyState.kind !== "synced" || !lyState.lines.length) return;

    const nextIdx = findActiveLineIndex(lyState.lines, posMs);
    if (nextIdx !== lyState.activeIdx) {
      lyState.activeIdx = nextIdx;
      applyLineDepthClasses(nextIdx);
      if (nextIdx >= 0 && performance.now() > lyState.manualScrollUntil) centerLineAtIndex(nextIdx, forceSnap);
    }

    // Frame-rate independent exponential spring scroll (fast & silky at 60/120/240Hz)
    if (lyState.activeIdx >= 0 && performance.now() > lyState.manualScrollUntil && !forceSnap) {
      lyEls.resyncBtn.classList.remove("is-visible");
      const sc = lyEls.scrollEl;
      const diff = lyState.scrollTargetTop - sc.scrollTop;
      if (Math.abs(diff) > 0.4) {
        const factor = 1 - Math.exp(-13 * dtSec);
        sc.scrollTop += diff * factor;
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

  function setLyricsOpen(open) {
    buildLyricsOverlay();
    const next = Boolean(open);
    if (next === lyState.open) return;
    lyState.open = next;
    lyOverlay.classList.toggle("is-open", next);
    tagLayoutContainers();
    if (next) {
      syncClockFromPlayer();
      syncLyricsTransportState();
      refreshLyricsOverlayForTrack(Spicetify.Player.data?.item);
      lastFrameMs = performance.now();
      startAnimationLoop();
    }
  }

  function animationStep(now) {
    rafId = 0;
    if (document.hidden) return;
    const dtSec = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    const posMs = getInterpolatedMs();
    const ratio = durationMs > 0 ? Math.min(1, Math.max(0, posMs / durationMs)) : 0;
    document.documentElement.style.setProperty("--aether-progress-ratio", ratio.toFixed(4));
    if (lyState.open) updateLyricsFrame(posMs, false, dtSec);
    if (isPlaying || lyState.open) rafId = requestAnimationFrame(animationStep);
  }

  function startAnimationLoop() {
    if (!rafId && !document.hidden) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(animationStep);
    }
  }

  /* --------------------------------------------------------------------------
     SETTINGS MODAL (WITH PROGRESS BAR COLOR PICKER & PLAYER CLUTTER TOGGLE)
     -------------------------------------------------------------------------- */
  let settingsModalEl = null;
  let customRowEl = null;

  function applySettingsToDOM() {
    const html = document.documentElement;
    html.setAttribute("data-aether-glass", settings.glassStyle);
    html.setAttribute("data-aether-motion", settings.ambientMotion ? "on" : "off");
    html.setAttribute("data-aether-bar-style", settings.barStyle);
    html.setAttribute("data-aether-player", settings.playerMode);
    updatePaletteForTrack(Spicetify.Player.data?.item);
    if (lyState.open) applyLineDepthClasses(lyState.activeIdx);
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

    // Custom Swatches + Hex Color Picker
    customRowEl = document.createElement("div");
    customRowEl.className = "aether-setting-row";
    customRowEl.style.display = settings.barColorMode === "custom" ? "flex" : "none";
    const cLeft = document.createElement("div");
    const cLbl = document.createElement("div");
    cLbl.className = "aether-setting-label";
    cLbl.textContent = "Custom Bar Color";
    const cDesc = document.createElement("div");
    cDesc.className = "aether-setting-desc";
    cDesc.textContent = "Choose a preset or use the color wheel";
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

    card.appendChild(makeSegRow("Progress Bar Effect", "Liquid shimmer glow or clean solid bar", [["shimmer", "Liquid"], ["clean", "Clean"]], () => settings.barStyle, (v) => (settings.barStyle = v)));
    card.appendChild(makeSegRow("Player Controls", "Hide redundant icons for a clean Apple pill", [["minimal", "Minimal"], ["full", "Full"]], () => settings.playerMode, (v) => (settings.playerMode = v)));
    card.appendChild(makeSegRow("Theme Accent", "BitChord Crimson or dynamic cover tint", [["bitchord", "BitChord"], ["dynamic", "Dynamic"]], () => settings.accentMode, (v) => (settings.accentMode = v)));
    card.appendChild(makeSegRow("Glass Style", "Pointer specular refraction vs frosted", [["liquid", "Liquid"], ["frosted", "Frosted"]], () => settings.glassStyle, (v) => (settings.glassStyle = v)));
    card.appendChild(makeSegRow("Ambient Motion", "Slow cover art orbs in background", [[true, "On"], [false, "Off"]], () => settings.ambientMotion, (v) => (settings.ambientMotion = v)));
    card.appendChild(makeSegRow("Lyrics Depth Blur", "Focus blur on inactive lyrics lines", [[true, "On"], [false, "Off"]], () => settings.blurLyrics, (v) => (settings.blurLyrics = v)));

    settingsModalEl.appendChild(card);
    settingsModalEl.addEventListener("click", (e) => { if (e.target === settingsModalEl) closeSettingsModal(); });
    document.body.appendChild(settingsModalEl);
  }

  function openSettingsModal() { buildSettingsModal(); settingsModalEl.classList.add("is-open"); }
  function closeSettingsModal() { if (settingsModalEl) settingsModalEl.classList.remove("is-open"); }

  function hookNativeLyricsAndMenus() {
    // Intercept Spotify's built-in Lyrics button so ONE button opens Aether Lyrics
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

    // If anything navigates to /lyrics route, open Aether Lyrics and bounce back
    try {
      Spicetify.Platform.History.listen((loc) => {
        if (loc?.pathname === "/lyrics") {
          setLyricsOpen(true);
          try { Spicetify.Platform.History.goBack(); } catch {}
        }
      });
    } catch {}

    // Profile menu fallback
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
    syncClockFromPlayer();
    syncLyricsTransportState();
    tagLayoutContainers();
    const uri = item?.uri || "";
    const cover = resolveArtworkUrl(item);
    if (cover) swapBackdropImage(cover);
    updatePaletteForTrack(item);
    if (lyState.open && uri !== currentTrackUri) refreshLyricsOverlayForTrack(item);
    currentTrackUri = uri;
    startAnimationLoop();
  }

  ensureBackdrop();
  applySettingsToDOM();
  tagLayoutContainers();
  hookNativeLyricsAndMenus();
  handleTrackChange();

  new MutationObserver(() => tagLayoutContainers()).observe(document.body, { childList: true, subtree: true });
  Spicetify.Player.addEventListener("songchange", handleTrackChange);
  Spicetify.Player.addEventListener("onplaypause", () => { syncClockFromPlayer(); syncLyricsTransportState(); startAnimationLoop(); });
  Spicetify.Player.addEventListener("onprogress", () => syncClockFromPlayer());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { syncClockFromPlayer(); startAnimationLoop(); } });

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
