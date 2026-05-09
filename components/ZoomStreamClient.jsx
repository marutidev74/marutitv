"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Expand,
  LayoutGrid,
  Loader2,
  MonitorPlay,
  Power,
  RefreshCw,
  SkipForward,
} from "lucide-react";
import { generateSignature } from "../lib/zoom-auth";
import {
  startNonVideoTileHider,
  ensureMobileViewState,
  startMeetingViewMenuAssist,
  startViewMenuRowHider,
  performViewLayoutMenuClick,
  clickNextControlInMeeting,
  getZmmtgRoot,
  waitForZoomUiReady,
} from "../lib/zoom-meeting-ui";

import "@zoom/meetingsdk/dist/ui/zoom-meetingsdk.css";

const ZOOM_WEB_SDK_VERSION = "5.1.4";
const ZOOM_JS_LIB_ROOT = `https://source.zoom.us/${ZOOM_WEB_SDK_VERSION}/lib`;
const SILENT_KEEPALIVE_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFRm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==";
const JOIN_COMPUTER_AUDIO_DELAY_MS = 2000;

const SIDE_BTN =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-zinc-900/85 shadow-md backdrop-blur-sm transition hover:bg-zinc-800/90 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30";
const SIDE_ICON = "h-4 w-4";

function sideViewFromDefault(initialView) {
  return initialView === "gallery" ? "gallery" : "speaker";
}

function isMobileScreen() {
  if (typeof window === "undefined") return false;
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  return coarse || window.innerWidth <= 900;
}

function SideToolButton({ onClick, title, children, ariaLabel }) {
  return (
    <button type="button" className={SIDE_BTN} onClick={onClick} title={title} aria-label={ariaLabel ?? title}>
      {children}
    </button>
  );
}

function MeetingSideToolbar({ visible, zoomMtgRef, fullscreenTargetRef, initialView = "speaker" }) {
  const layoutStopRef = useRef(null);
  const [viewSide, setViewSide] = useState(() => sideViewFromDefault(initialView));

  useEffect(() => {
    setViewSide(sideViewFromDefault(initialView));
  }, [initialView]);

  const stopLayoutAssist = useCallback(() => {
    layoutStopRef.current?.();
    layoutStopRef.current = null;
  }, []);

  useEffect(() => () => stopLayoutAssist(), [stopLayoutAssist]);

  const runLayoutClick = useCallback(
    async (labelRegex) => {
      stopLayoutAssist();
      const mount = getZmmtgRoot();
      if (!mount) return { ok: false };
      let cancelled = false;
      layoutStopRef.current = () => {
        cancelled = true;
      };
      const result = await performViewLayoutMenuClick(mount, labelRegex, {
        maxTicks: isMobileScreen() ? 55 : 35,
        intervalMs: 120,
        shouldCancel: () => cancelled,
      });
      layoutStopRef.current = null;
      return result;
    },
    [stopLayoutAssist]
  );

  const onFullscreen = useCallback(() => {
    const el = fullscreenTargetRef?.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) el.requestFullscreen?.();
      else document.exitFullscreen?.();
    } catch {
      /* ignore */
    }
  }, [fullscreenTargetRef]);

  const onToggleSpeakerGallery = useCallback(() => {
    const goGallery = viewSide === "speaker";
    const nextView = goGallery ? "gallery" : "speaker";
    runLayoutClick(goGallery ? /^gallery view$/i : /^speaker view$/i).then((result) => {
      if (result?.ok) {
        setViewSide(nextView);
        return;
      }
      // Retry once for mobile header-hide timing before giving up.
      window.setTimeout(() => {
        runLayoutClick(goGallery ? /^gallery view$/i : /^speaker view$/i).then((retry) => {
          if (retry?.ok) setViewSide(nextView);
        });
      }, 350);
    });
  }, [viewSide, runLayoutClick]);

  const onNext = useCallback(() => {
    clickNextControlInMeeting(getZmmtgRoot());
  }, []);

  const onRefresh = useCallback(() => {
    window.location.reload();
  }, []);

  const onLeave = useCallback(() => {
    const ZoomMtg = zoomMtgRef?.current;
    if (!ZoomMtg) {
      window.location.href = "/";
      return;
    }
    try {
      ZoomMtg.leaveMeeting({ confirm: false });
    } catch {
      window.location.reload();
    }
  }, [zoomMtgRef]);

  if (!visible) return null;

  const galleryHint = viewSide === "speaker" ? "Switch to gallery view" : "Switch to speaker view";

  return (
    <aside
      className="pointer-events-auto fixed bottom-3 right-3 z-[2147483000] flex flex-col gap-1.5 rounded-xl border border-white/10 bg-black/55 p-1.5 shadow-xl backdrop-blur-md sm:bottom-4 sm:right-4 md:bottom-5"
      aria-label="Meeting controls"
    >
      <SideToolButton onClick={onFullscreen} title="Full screen">
        <Expand className={`${SIDE_ICON} text-cyan-400`} strokeWidth={2} />
      </SideToolButton>
      <SideToolButton onClick={onToggleSpeakerGallery} title={galleryHint} ariaLabel={galleryHint}>
        {viewSide === "speaker" ? (
          <LayoutGrid className={`${SIDE_ICON} text-orange-400`} strokeWidth={2} />
        ) : (
          <MonitorPlay className={`${SIDE_ICON} text-orange-400`} strokeWidth={2} />
        )}
      </SideToolButton>
      <SideToolButton onClick={onRefresh} title="Refresh">
        <RefreshCw className={`${SIDE_ICON} text-sky-400`} strokeWidth={2} />
      </SideToolButton>
      <SideToolButton onClick={onLeave} title="Leave" ariaLabel="Leave meeting">
        <Power className={`${SIDE_ICON} text-red-500`} strokeWidth={2} />
      </SideToolButton>
    </aside>
  );
}

/** Fullscreen Zoom Meeting SDK client for `/stream/[id]`. */
export default function ZoomStreamClient({
  meetingId,
  password,
  clientId,
  clientSecret,
  userName,
  role = 0,
  leaveUrl,
  signature: _signature,
  autoJoinListenOnlyComputerAudio = false,
  defaultView: defaultViewProp = "speaker",
  hideParticipantsWithoutVideo = false,
  hideSelfView = false,
}) {
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const rootRef = useRef(null);
  const zoomMtgRef = useRef(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    return startViewMenuRowHider(document);
  }, [isMounted]);

  useEffect(() => {
    if (!isMounted || loading || (!hideParticipantsWithoutVideo && !hideSelfView)) return;

    const mount = getZmmtgRoot();
    if (!mount) return;

    return startMeetingViewMenuAssist(mount, {
      hideNonVideo: hideParticipantsWithoutVideo,
      hideSelfView,
    });
  }, [isMounted, loading, hideParticipantsWithoutVideo, hideSelfView]);

  useEffect(() => {
    if (!isMounted || loading || !hideParticipantsWithoutVideo || !isMobileScreen()) return;
    const mount = getZmmtgRoot();
    if (!mount) return;
    return startNonVideoTileHider(mount, { mobileOnly: true });
  }, [isMounted, loading, hideParticipantsWithoutVideo]);

  useEffect(() => {
    if (!isMounted || loading || !isMobileScreen()) return;
    const mount = getZmmtgRoot();
    if (!mount) return;
    let syncTimer = 0;
    const scheduleSync = () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        const currentMount = getZmmtgRoot();
        if (!currentMount) return;
        ensureMobileViewState({
          desiredLayout: sideViewFromDefault(defaultViewProp),
          hideNonVideo: hideParticipantsWithoutVideo,
          hideSelfView,
          mount: currentMount,
        });
      }, 220);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") scheduleSync();
    };
    const onViewportEvent = () => scheduleSync();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("orientationchange", onViewportEvent);
    window.addEventListener("resize", onViewportEvent);
    window.addEventListener("touchstart", onViewportEvent, { passive: true });
    return () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("orientationchange", onViewportEvent);
      window.removeEventListener("resize", onViewportEvent);
      window.removeEventListener("touchstart", onViewportEvent);
    };
  }, [
    isMounted,
    loading,
    defaultViewProp,
    hideParticipantsWithoutVideo,
    hideSelfView,
  ]);

  useEffect(() => {
    let alive = true;
    let silentAudio = null;

    const handlePopState = () => {
      window.location.reload();
    };
    window.addEventListener("popstate", handlePopState);

    silentAudio = new Audio(SILENT_KEEPALIVE_WAV);
    silentAudio.loop = true;

    const startKeepAlive = () => {
      silentAudio?.play().catch(() => console.log("Waiting for interaction for keep-alive..."));
    };

    const startZoom = async () => {
      try {
        const { ZoomMtg } = await import("@zoom/meetingsdk");
        if (!alive) return;

        zoomMtgRef.current = ZoomMtg;

        ZoomMtg.setZoomJSLib(ZOOM_JS_LIB_ROOT, "/av");
        ZoomMtg.preLoadWasm();
        ZoomMtg.prepareWebSDK();

        // Use API-provided signature if available; fall back to local generation
        const signature = generateSignature(clientId, clientSecret, meetingId, role);
        console.log("[Zoom] Initializing SDK...");

        ZoomMtg.init({
          leaveUrl: leaveUrl || window.location.href,
          showMeetingHeader: true,
          isLockBottom: false,
          disablePictureInPicture: false,
          disableZoomLogo: true,
          disableJoinAudio: false,
          disableInvite: false,
          disableCallOut: false,
          disableRecord: false,
          disablePreview: true,
          enableWaitingRoomPreview: false,
          isSupportChat: true,
          isSupportQA: true,
          isSupportCC: true,
          isSupportPolling: true,
          isSupportBreakout: true,
          screenShare: true,
          defaultView: defaultViewProp,
          enableHD: true,
          enableFullHD: true,
          isSupportAV: true,
          success: () => {
            if (alive) {
              startKeepAlive();
            }
            ZoomMtg.join({
              signature,
              sdkKey: clientId,
              meetingNumber: meetingId,
              passWord: password,
              userName: userName || "Viewer",
              success: () => {
                console.log("[Zoom] Join success");
                if (alive) {
                  waitForZoomUiReady(getZmmtgRoot(), { timeoutMs: 6500 }).finally(() => {
                    if (alive) setLoading(false);
                  });

                  if (autoJoinListenOnlyComputerAudio) {
                    setTimeout(() => {
                      try {
                        ZoomMtg.joinAudio({ speakerOnly: true });
                      } catch {
                        /* ignore */
                      }
                    }, JOIN_COMPUTER_AUDIO_DELAY_MS);
                  }
                }
              },
              error: (error) => {
                console.error("Zoom join error:", error);
                if (alive) setLoading(false);
              },
            });
          },
          error: (error) => {
            console.error("Zoom init error:", error);
            if (alive) setLoading(false);
          },
        });
      } catch (err) {
        console.error("Failed to load Zoom SDK:", err);
        if (alive) setLoading(false);
      }
    };

    if (meetingId && clientId && (_signature || clientSecret)) {
      startZoom();
    }

    return () => {
      alive = false;
      zoomMtgRef.current = null;
      window.removeEventListener("popstate", handlePopState);
      if (silentAudio) {
        silentAudio.pause();
        silentAudio.src = "";
      }
    };
  }, [
    meetingId,
    password,
    clientId,
    clientSecret,
    userName,
    role,
    leaveUrl,
    autoJoinListenOnlyComputerAudio,
    defaultViewProp,
  ]);

  
  if (!isMounted) return null;

  return (
    <div ref={rootRef} className="w-full h-full relative bg-black">
      <div id="zmmtg-root" />

      <MeetingSideToolbar
        visible={!loading}
        zoomMtgRef={zoomMtgRef}
        fullscreenTargetRef={rootRef}
        initialView={defaultViewProp}
      />

      {loading && (
        <div className="absolute inset-0 z-[2147483647] flex flex-col items-center justify-center bg-black/95">
          <Loader2 size={48} className="text-blue-500 animate-spin mb-4" />
          <p className="text-xs font-bold uppercase tracking-widest text-white/50">
            Initialising Zoom Stream...
          </p>
        </div>
      )}

      <style jsx global>{`
        body { margin: 0; padding: 0; overflow: hidden !important; background: black; }

        #zmmtg-root {
          display: block !important;
          width: 100vw;
          height: 100vh;
          position: fixed;
          top: 0;
          left: 0;
          z-index: 1000 !important;
        }

        .zm-portal,
        .ax-overlay,
        .dropdown-menu,
        .zm-modal,
        .zm-popover {
          z-index: 2147483647 !important;
        }

        .dropdown-menu.show {
          display: block !important;
          visibility: visible !important;
          opacity: 1 !important;
        }

        .zoom-workplace-logo,
        .zoom-logo {
          display: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
          visibility: hidden !important;
        }

        .meeting-info-icon,
        .meeting-info-icon__icon-wrap,
        .meeting-info-icon__button {
          display: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
          visibility: hidden !important;
        }

        .zm-notification-box,
        .zm-alert-dialog {
          display: none !important;
        }

        #zmmtg-root footer,
        #zmmtg-root .footer,
        #zmmtg-root .meeting-footer,
        #zmmtg-root .footer__inner,
        #zmmtg-root .meeting-app__footer,
        #zmmtg-root [class*="footer-bar"],
        #zmmtg-root .footer-button__leave-btn,
        #zmmtg-root .mobile-meeting-header__leave-btn,
        #zmmtg-root .leave-btn {
          display: none !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }

        /* Force participants list and other popups to be hidden if they auto-open */
        .participants-list-container, 
        .participants-footer {
          display: none !important;
        }

        ${hideSelfView
          ? `
        #zmmtg-root .single-suspension-container__self-video,
        #zmmtg-root .mobile-single-suspension-container__self-video {
          display: none !important;
        }
        `
          : ""
        }

        /* Additional fallbacks for hiding non-video participants, especially on mobile */
        ${hideParticipantsWithoutVideo
          ? `
        #zmmtg-root .suspension-video-container:not(.has-video),
        #zmmtg-root .zm-gallery-video-item-without-video,
        #zmmtg-root .mobile-video-container:not(.has-video),
        #zmmtg-root .avatar-container {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }
        `
          : ""
        }
      `}</style>
    </div>
  );
}
