/**
 * Zoom C
 * lient View — DOM helpers, View menu automation, row hiding, “next” control (English UI).
 */

const ZMMTG_ROOT_ID = "zmmtg-root";
const VIEW_MENU_LABEL_MAX = 120;
const VIEW_MENU_ITEM_SELECTOR =
  "button, a, [role='menuitem'], [role='option'], .dropdown-item, li";
const ZOOM_DEBUG =
  typeof process !== "undefined" &&
  process?.env?.NEXT_PUBLIC_ZOOM_UI_DEBUG === "1";

const VIEW_MENU_LABELS = {
  hideNonVideoAction: /\bhide\s+non[- ]?video\s+participants?\b/i,
  hideNonVideoAlready: /\bshow\s+non[- ]?video\s+participants?\b/i,
  hideSelfAction: /\bhide\s+self\s+view\b/i,
  hideSelfAlready: /\bshow\s+self\s+view\b/i,
  galleryView: /^gallery\s+view$/i,
  speakerView: /^speaker\s+view$/i,
  multiSpeakerView: /^multi[- ]speaker(?:\s+view)?$/i,
  viewTrigger: /^view$/i,
  moreTrigger: /^more$/i,
};

function normLabel(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function debugLog(...args) {
  if (!ZOOM_DEBUG || typeof console === "undefined") return;
  console.debug("[zoom-ui]", ...args);
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function hasLiveVideoSignal(el) {
  if (!el) return false;
  if (el.classList?.contains?.("has-video")) return true;
  if (el.querySelector?.("video")) return true;
  if (el.querySelector?.("[data-video-status='on'], [aria-label*='video on' i]")) return true;
  return false;
}

function looksLikeParticipantTile(el) {
  if (!el) return false;
  const classBlob = `${el.className || ""}`.toLowerCase();
  if (/video|gallery|suspension|participant|tile/.test(classBlob)) return true;
  if (el.getAttribute?.("role") === "listitem") return true;
  return false;
}

export function getZmmtgRoot(doc = document) {
  return doc.getElementById(ZMMTG_ROOT_ID);
}

function elementControlBlob(el) {
  return [
    normLabel(el.textContent),
    normLabel(el.getAttribute("aria-label")),
    normLabel(el.getAttribute("title")),
    normLabel(el.getAttribute("data-tooltip")),
  ]
    .join(" ")
    .toLowerCase();
}

export function isZoomViewDropdown(menu) {
  const text = normLabel(menu.textContent);
  return (
    /gallery view|speaker view|multi-speaker/i.test(text) ||
    /\b(show|hide)\s+non[- ]?video\b/i.test(text) ||
    /\b(show|hide)\s+self\s+view\b/i.test(text) ||
    /meeting settings/i.test(text) ||
    /more/i.test(text)
  );
}

function isProbablyMobileViewport(doc = document) {
  const win = doc.defaultView || window;
  if (!win) return false;
  const coarse = typeof win.matchMedia === "function" && win.matchMedia("(pointer: coarse)").matches;
  const narrow = win.innerWidth <= 900;
  return coarse || narrow;
}

function forEachViewMenuItem(doc, fn) {
  // Broaden selectors to include mobile-specific popovers and menus
  const menus = doc.querySelectorAll(".dropdown-menu.show, .zm-popover, .zm-modal-body, .zm-menu, .zm-popover-content");
  for (const menu of menus) {
    if (!isZoomViewDropdown(menu)) continue;
    for (const el of menu.querySelectorAll(VIEW_MENU_ITEM_SELECTOR)) {
      const t = normLabel(el.textContent);
      if (!t || t.length > VIEW_MENU_LABEL_MAX) continue;
      fn(el, t, menu);
    }
  }
}

function tryViewMenuPairClick(doc, alreadyRe, actionRe) {
  let result = false;
  forEachViewMenuItem(doc, (el, t) => {
    if (result) return;
    if (alreadyRe.test(t)) result = "already";
    else if (actionRe.test(t)) {
      el.click();
      result = "clicked";
    }
  });
  return result;
}

export function tryHideNonVideoInOpenMenus(doc = document) {
  return tryViewMenuPairClick(
    doc,
    VIEW_MENU_LABELS.hideNonVideoAlready,
    VIEW_MENU_LABELS.hideNonVideoAction
  );
}

export function tryHideSelfViewInOpenMenus(doc = document) {
  return tryViewMenuPairClick(
    doc,
    VIEW_MENU_LABELS.hideSelfAlready,
    VIEW_MENU_LABELS.hideSelfAction
  );
}

export function isViewMenuOpen(doc = document) {
  const menus = doc.querySelectorAll(
    ".dropdown-menu.show, .zm-popover, .zm-modal-body, .zm-menu, .zm-popover-content"
  );
  for (const menu of menus) {
    if (isZoomViewDropdown(menu)) return true;
  }
  return false;
}

export function wakeZoomControls(mount, doc = document) {
  if (!mount) return false;
  const root = mount || getZmmtgRoot(doc);
  if (!root) return false;
  const eventTypes = ["mousemove", "pointermove", "touchstart"];
  for (const type of eventTypes) {
    try {
      const evt =
        type === "touchstart"
          ? new Event(type, { bubbles: true, cancelable: true })
          : new MouseEvent(type, {
              bubbles: true,
              cancelable: true,
              view: doc.defaultView || window,
              clientX: 8,
              clientY: 8,
            });
      root.dispatchEvent(evt);
    } catch {
      /* ignore */
    }
  }
  return true;
}

function clickViewMenuTrigger(mount) {
  if (!mount) return false;
  const doc = mount.ownerDocument || document;
  
  // If a view menu is already open, don't click anything
  if (isViewMenuOpen(doc)) return true;

  const scope = mount.querySelector("header") || mount.querySelector(".meeting-header") || mount;
  const candidates = scope.querySelectorAll("button, [role='button'], .zm-btn");
  
  // 1. Try explicit "View" button
  for (const el of candidates) {
    const t = normLabel(el.textContent);
    const al = normLabel(el.getAttribute("aria-label") || "");
    if (VIEW_MENU_LABELS.viewTrigger.test(t) || VIEW_MENU_LABELS.viewTrigger.test(al)) {
      el.click();
      return true;
    }
  }

  // 2. Try "More" (common on mobile)
  for (const el of candidates) {
    const t = normLabel(el.textContent);
    const al = normLabel(el.getAttribute("aria-label") || "");
    if (VIEW_MENU_LABELS.moreTrigger.test(t) || VIEW_MENU_LABELS.moreTrigger.test(al) || /ellipsis/i.test(al)) {
      el.click();
      return true;
    }
  }

  // 3. Last resort: any button with "view" in text (less strict)
  for (const el of candidates) {
    const t = normLabel(el.textContent);
    if (t === "View" || /^view\s/i.test(t)) {
      el.click();
      return true;
    }
  }
  return false;
}

export function runMeetingViewMenuAssistTick(mount, opts, doc = document) {
  const { hideNonVideo, hideSelfView } = opts;
  if (!mount || (!hideNonVideo && !hideSelfView)) return;

  const viewOpen = isViewMenuOpen(doc);

  if (hideNonVideo) {
    const r = tryHideNonVideoInOpenMenus(doc);
    if (r === "clicked" || r === "already") return;
  }
  if (hideSelfView) {
    const r = tryHideSelfViewInOpenMenus(doc);
    if (r === "clicked" || r === "already") return;
  }

  if (!viewOpen) {
    if (opts.mobileOnlyWake !== false && isProbablyMobileViewport(doc)) {
      wakeZoomControls(mount, doc);
    }
    clickViewMenuTrigger(mount);
  }
}

export function startMeetingViewMenuAssist(mount, opts, { maxTicks = 50, intervalMs = 650 } = {}) {
  let ticks = 0;
  let nonVideoDone = !opts.hideNonVideo;
  let selfDone = !opts.hideSelfView;
  const doc = mount?.ownerDocument || document;

  const id = window.setInterval(() => {
    if (!mount?.isConnected) {
      window.clearInterval(id);
      return;
    }
    ticks += 1;
    if (ticks > maxTicks) {
      window.clearInterval(id);
      return;
    }

    if (opts.hideNonVideo && !nonVideoDone) {
      const r = tryHideNonVideoInOpenMenus(doc);
      if (r === "clicked" || r === "already") nonVideoDone = true;
    }
    if (opts.hideSelfView && !selfDone) {
      const r = tryHideSelfViewInOpenMenus(doc);
      if (r === "clicked" || r === "already") selfDone = true;
    }

    if (nonVideoDone && selfDone) {
      window.clearInterval(id);
      return;
    }

    runMeetingViewMenuAssistTick(
      mount,
      {
        hideNonVideo: opts.hideNonVideo && !nonVideoDone,
        hideSelfView: opts.hideSelfView && !selfDone,
      },
      doc
    );
  }, intervalMs);

  return () => window.clearInterval(id);
}

export function tryClickViewMenuItem(doc, labelRegex) {
  let clicked = false;
  forEachViewMenuItem(doc, (el, t) => {
    if (clicked) return;
    if (labelRegex.test(t)) {
      el.click();
      clicked = true;
    }
  });
  return clicked;
}

export function waitForZoomUiReady(
  mount,
  { doc = document, timeoutMs = 6500, intervalMs = 120 } = {}
) {
  if (!mount) return Promise.resolve(false);
  const start = Date.now();
  return new Promise((resolve) => {
    const id = window.setInterval(() => {
      if (!mount.isConnected) {
        window.clearInterval(id);
        resolve(false);
        return;
      }
      const rootReady =
        mount.querySelector("header, .meeting-header, .meeting-app, .zm-video-container") ||
        doc.querySelector(".zm-portal");
      if (rootReady) {
        window.clearInterval(id);
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        window.clearInterval(id);
        debugLog("waitForZoomUiReady timeout");
        resolve(false);
      }
    }, intervalMs);
  });
}

export function performViewLayoutMenuClick(
  mount,
  labelRegex,
  {
    doc = document,
    maxTicks = 50,
    intervalMs = 120,
    mobileWake = true,
    shouldCancel,
  } = {}
) {
  if (!mount) return Promise.resolve({ ok: false, reason: "missing_mount" });
  let ticks = 0;
  let done = false;
  let id = 0;

  return new Promise((resolve) => {
    const finish = (payload) => {
      if (done) return;
      done = true;
      if (id) window.clearInterval(id);
      resolve(payload);
    };
    id = window.setInterval(() => {
      if (shouldCancel?.()) {
        finish({ ok: false, reason: "cancelled", ticks });
        return;
      }
      if (!mount.isConnected) {
        finish({ ok: false, reason: "mount_disconnected" });
        return;
      }
      ticks += 1;
      if (tryClickViewMenuItem(doc, labelRegex)) {
        debugLog("layout menu click succeeded", labelRegex?.toString?.());
        finish({ ok: true, reason: "clicked", ticks });
        return;
      }

      if (!isViewMenuOpen(doc)) {
        if (mobileWake && isProbablyMobileViewport(doc)) wakeZoomControls(mount, doc);
        const opened = clickViewMenuTrigger(mount);
        if (!opened && ticks >= maxTicks) {
          finish({ ok: false, reason: "menu_not_visible", ticks });
          return;
        }
      }

      if (ticks >= maxTicks) {
        finish({ ok: false, reason: "label_not_found", ticks });
      }
    }, intervalMs);
  });
}

export function startViewLayoutMenuClick(
  mount,
  labelRegex,
  { doc = document, maxTicks = 30, intervalMs = 120 } = {}
) {
  let active = true;
  performViewLayoutMenuClick(mount, labelRegex, {
    doc,
    maxTicks,
    intervalMs,
    shouldCancel: () => !active,
  });
  return () => {
    active = false;
  };
}

export async function ensureMobileViewState(
  {
    desiredLayout,
    hideNonVideo,
    hideSelfView,
    mount,
    doc = document,
  },
  {
    maxAttempts = 4,
    initialDelayMs = 220,
    backoffMultiplier = 1.6,
  } = {}
) {
  if (!mount) return { ok: false, reason: "missing_mount" };
  if (!isProbablyMobileViewport(doc)) return { ok: true, reason: "desktop_skip" };

  let delayMs = initialDelayMs;
  let nonVideoDone = !hideNonVideo;
  let selfDone = !hideSelfView;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    wakeZoomControls(mount, doc);
    if (!isViewMenuOpen(doc)) clickViewMenuTrigger(mount);

    if (hideNonVideo && !nonVideoDone) {
      const r = tryHideNonVideoInOpenMenus(doc);
      nonVideoDone = r === "clicked" || r === "already";
      debugLog("hide non-video result", { attempt, r });
    }
    if (hideSelfView && !selfDone) {
      const r = tryHideSelfViewInOpenMenus(doc);
      selfDone = r === "clicked" || r === "already";
      debugLog("hide self result", { attempt, r });
    }

    let layoutResult = { ok: true, reason: "no_layout_change" };
    if (desiredLayout && /gallery|speaker/i.test(desiredLayout)) {
      const regex =
        desiredLayout === "gallery"
          ? VIEW_MENU_LABELS.galleryView
          : VIEW_MENU_LABELS.speakerView;
      layoutResult = await performViewLayoutMenuClick(mount, regex, {
        doc,
        maxTicks: 20 + attempt * 5,
        intervalMs: 120,
        mobileWake: true,
      });
    }

    if (nonVideoDone && selfDone && layoutResult.ok) {
      return { ok: true, reason: "applied", attempt };
    }

    await delay(delayMs);
    delayMs = Math.round(delayMs * backoffMultiplier);
  }
  if (!nonVideoDone || !selfDone) return { ok: false, reason: "action_not_applied" };
  return { ok: false, reason: "layout_unstable" };
}

export function clickHeaderControlByHints(mount, hints, doc = document) {
  const root = mount || getZmmtgRoot(doc);
  if (!root) return false;
  const header =
    root.querySelector(".meeting-header") || root.querySelector("header") || root;
  for (const el of header.querySelectorAll("button, [role='button'], a[href='#']")) {
    const blob = elementControlBlob(el);
    if (hints.some((re) => re.test(blob))) {
      el.click();
      return true;
    }
  }
  return false;
}

function isInsideZoomMeetingSurface(el) {
  return Boolean(el?.closest?.("#zmmtg-root") || el?.closest?.(".zm-portal"));
}

const NEXT_NOISE = /what\s*'?s\s+next|next\s+meeting|next\s+to\b/i;
const NEXT_STRICT = /^(next|next page|next video|next speaker|show next)$/i;
const NEXT_COMPOUND = /\bnext\b.*\b(page|video|speaker|tile|participant)/i;

const NEXT_ATTR_SELECTORS = [
  'button[aria-label="Next" i]',
  'button[aria-label="Next page" i]',
  '[role="button"][aria-label="Next" i]',
  'button[title="Next" i]',
  'button[title="Next page" i]',
];

const NEXT_FALLBACK_SELECTORS = [
  "[aria-label*='next' i]:not([aria-label*='network' i])",
  "[title*='next' i]",
  "[data-tooltip*='next' i]",
].join(", ");

function labelFieldsLookLikeNext(el) {
  for (const p of [
    normLabel(el.textContent),
    normLabel(el.getAttribute("aria-label")),
    normLabel(el.getAttribute("title")),
    normLabel(el.getAttribute("data-tooltip")),
  ]) {
    if (!p || NEXT_NOISE.test(p)) continue;
    if (NEXT_STRICT.test(p) || NEXT_COMPOUND.test(p)) return true;
  }
  return false;
}

export function clickNextControlInMeeting(mount, doc = document) {
  const root = mount || getZmmtgRoot(doc);
  const scanRoot = root || doc.body || doc.documentElement;

  const tryClick = (el) => {
    if (!el || typeof el.click !== "function" || !isInsideZoomMeetingSurface(el)) return false;
    el.click();
    return true;
  };

  for (const sel of NEXT_ATTR_SELECTORS) {
    let list;
    try {
      list = doc.querySelectorAll(sel);
    } catch {
      continue;
    }
    for (const el of list) {
      if (tryClick(el)) return true;
    }
  }

  for (const el of scanRoot.querySelectorAll(
    "button, [role='button'], [role='menuitem'], a[href='#'], .zm-btn, [class*='pagination'] button, [class*='carousel'] button"
  )) {
    if (!isInsideZoomMeetingSurface(el) || !labelFieldsLookLikeNext(el)) continue;
    const blob = elementControlBlob(el);
    if (!blob.trim() || NEXT_NOISE.test(blob)) continue;
    if (tryClick(el)) return true;
  }

  try {
    for (const el of doc.querySelectorAll(NEXT_FALLBACK_SELECTORS)) {
      const blob = elementControlBlob(el);
      if (!blob.trim() || NEXT_NOISE.test(blob)) continue;
      if (tryClick(el)) return true;
    }
  } catch {
    /* ignore */
  }

  return false;
}

function shouldHideViewMenuRowLabel(t) {
  const n = normLabel(t);
  if (n.length > VIEW_MENU_LABEL_MAX) return false;
  
  // Always hide sort gallery
  if (/sort\s+gallery\s+by/i.test(n)) return true;
  
  // ONLY hide these if they are already in the "Show" state (meaning the action has been performed)
  // If they say "Hide", it means they are currently visible, so we don't hide the row yet
  // because the automation might still need to click it.
  if (/show\s+self\s+view/i.test(n)) return true;
  if (/show\s+non[- ]?video\s+participants/i.test(n)) return true;
  
  return false;
}

function hideViewMenuRow(el) {
  let node = el;
  for (let depth = 0; depth < 8 && node; depth++) {
    if (node.classList?.contains?.("dropdown-menu")) return;
    if (
      node.tagName === "LI" ||
      node.getAttribute?.("role") === "menuitem" ||
      (node.classList && [...node.classList].some((c) => /dropdown-item|menu-item/i.test(c)))
    ) {
      node.style.setProperty("display", "none", "important");
      node.setAttribute("data-maruti-view-row-hidden", "1");
      return;
    }
    node = node.parentElement;
  }
}

export function applyViewMenuRowHiding(doc = document) {
  for (const menu of doc.querySelectorAll(".dropdown-menu.show")) {
    if (!isZoomViewDropdown(menu)) continue;
    for (const el of menu.querySelectorAll(VIEW_MENU_ITEM_SELECTOR)) {
      const t = normLabel(el.textContent);
      if (!t || t.length > VIEW_MENU_LABEL_MAX) continue;
      if (shouldHideViewMenuRowLabel(t)) hideViewMenuRow(el);
    }
  }
}

export function startViewMenuRowHider(doc = document) {
  const root = doc.body || doc.documentElement;
  let rafId = 0;

  const run = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      applyViewMenuRowHiding(doc);
    });
  };

  run();
  const mo = new MutationObserver(run);
  mo.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class"],
  });

  return () => {
    mo.disconnect();
    if (rafId) cancelAnimationFrame(rafId);
  };
}

export function applyNonVideoTileHiding(mount, doc = document) {
  if (!mount) return 0;
  const root = mount || getZmmtgRoot(doc);
  if (!root) return 0;

  const candidates = root.querySelectorAll(
    [
      ".suspension-video-container",
      ".mobile-video-container",
      ".zm-gallery-video-item",
      "[class*='video-container']",
      "[class*='gallery-video-item']",
      "[class*='participant-item']",
      "[class*='tile']",
    ].join(", ")
  );

  let hiddenCount = 0;
  for (const el of candidates) {
    if (!looksLikeParticipantTile(el)) continue;
    const hasVideo = hasLiveVideoSignal(el);
    if (hasVideo) {
      if (el.getAttribute("data-maruti-nonvideo-hidden") === "1") {
        el.style.removeProperty("display");
        el.style.removeProperty("visibility");
        el.style.removeProperty("opacity");
        el.style.removeProperty("pointer-events");
        el.removeAttribute("data-maruti-nonvideo-hidden");
      }
      continue;
    }
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("visibility", "hidden", "important");
    el.style.setProperty("opacity", "0", "important");
    el.style.setProperty("pointer-events", "none", "important");
    el.setAttribute("data-maruti-nonvideo-hidden", "1");
    hiddenCount += 1;
  }
  debugLog("non-video fallback hidden count", hiddenCount);
  return hiddenCount;
}

export function startNonVideoTileHider(
  mount,
  { doc = document, mobileOnly = true } = {}
) {
  if (!mount) return () => {};
  if (mobileOnly && !isProbablyMobileViewport(doc)) return () => {};

  let rafId = 0;
  const run = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      applyNonVideoTileHiding(mount, doc);
    });
  };

  run();
  const mo = new MutationObserver(run);
  mo.observe(mount, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "style", "data-video-status", "aria-label"],
  });

  return () => {
    mo.disconnect();
    if (rafId) cancelAnimationFrame(rafId);
  };
}
