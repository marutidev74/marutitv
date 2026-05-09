"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ZoomMtgEmbedded from "@zoom/meetingsdk/embedded";
import { generateSignature } from "../lib/zoom-auth";
import {
  Expand,
  LayoutGrid,
  Loader2,
  MonitorPlay,
  Power,
  RefreshCw,
} from "lucide-react";
import {
  startNonVideoTileHider,
  ensureMobileViewState,
  startMeetingViewMenuAssist,
  startViewMenuRowHider,
  performViewLayoutMenuClick,
  clickNextControlInMeeting,
  waitForZoomUiReady,
} from "../lib/zoom-meeting-ui";

const SIDE_BTN =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-zinc-900/85 shadow-md backdrop-blur-sm transition hover:bg-zinc-800/90 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30";
const SIDE_ICON = "h-4 w-4";

// gallary / speaker view switch 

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

function MeetingSideToolbar({ visible, clientRef, fullscreenTargetRef, initialView = "speaker" }) {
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
      const mount = document.getElementById("meetingSDKElement");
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
      window.setTimeout(() => {
        runLayoutClick(goGallery ? /^gallery view$/i : /^speaker view$/i).then((retry) => {
          if (retry?.ok) setViewSide(nextView);
        });
      }, 350);
    });
  }, [viewSide, runLayoutClick]);

  const onRefresh = useCallback(() => {
    window.location.reload();
  }, []);

  const onLeave = useCallback(() => {
    const client = clientRef?.current;
    if (!client) {
      window.location.href = "/";
      return;
    }
    try {
      client.leave();
    } catch {
      window.location.reload();
    }
  }, [clientRef]);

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

export default function ZoomComponentClient({
  meetingId,
  password,
  clientId,
  clientSecret,
  userName,
  role = 0,
  defaultView: defaultViewProp = "speaker",
  hideParticipantsWithoutVideo = false,
  hideSelfView = false,
}) {
  const rootRef = useRef(null);
  const containerRef = useRef(null);
  const clientRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    return startViewMenuRowHider(document);
  }, [isMounted]);

  useEffect(() => {
    if (!isMounted || loading || (!hideParticipantsWithoutVideo && !hideSelfView)) return;

    const mount = document.getElementById("meetingSDKElement");
    if (!mount) return;

    return startMeetingViewMenuAssist(mount, {
      hideNonVideo: hideParticipantsWithoutVideo,
      hideSelfView,
    });
  }, [isMounted, loading, hideParticipantsWithoutVideo, hideSelfView]);

  useEffect(() => {
    if (!isMounted || loading || !hideParticipantsWithoutVideo || !isMobileScreen()) return;
    const mount = document.getElementById("meetingSDKElement");
    if (!mount) return;
    return startNonVideoTileHider(mount, { mobileOnly: true });
  }, [isMounted, loading, hideParticipantsWithoutVideo]);

  useEffect(() => {
    if (!isMounted || loading || !isMobileScreen()) return;
    const mount = document.getElementById("meetingSDKElement");
    if (!mount) return;
    let syncTimer = 0;
    const scheduleSync = () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        const currentMount = document.getElementById("meetingSDKElement");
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
    if (!isMounted || !containerRef.current) return;

    let alive = true;

    const start = async () => {
      try {
        const client = ZoomMtgEmbedded.createClient();
        clientRef.current = client;

        await client.init({
          zoomAppRoot: containerRef.current,
          language: "en-US",
          customize: {
            video: {
              isResizable: true,
              viewSizes: {
                default: {
                  width: 1000,
                  height: 600,
                },
                ribbon: {
                  width: 300,
                  height: 700,
                },
              },
            },
          },
        });

        if (!alive) return;

        const signature = generateSignature(
          clientId,
          clientSecret,
          meetingId,
          role
        );

        await client.join({
          signature,
          meetingNumber: meetingId,
          password,
          userName: userName || "Viewer",
        });

        if (!alive) return;

        await waitForZoomUiReady(document.getElementById("meetingSDKElement"), {
          timeoutMs: 6500,
        });
        if (alive) setLoading(false);
      } catch (err) {
        console.error("Zoom init/join error:", err);
        if (alive) setLoading(false);
      }
    };

    start();

    return () => {
      alive = false;
      try {
        clientRef.current?.leave();
      } catch {
        // ignore
      }
    };
  }, [meetingId, password, clientId, clientSecret, userName, role, isMounted]);

  if (!isMounted) return null;

  return (
    <div ref={rootRef} className="w-full h-full relative bg-black">
      {/* Zoom Component View renders its entire UI inside this div automatically */}
      <div
        ref={containerRef}
        className="w-full h-full max-w-full max-h-full"
        id="meetingSDKElement"
      />

      <MeetingSideToolbar
        visible={!loading}
        clientRef={clientRef}
        fullscreenTargetRef={rootRef}
        initialView={defaultViewProp}
      />

      {loading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/90">
          <Loader2 size={48} className="text-blue-500 animate-spin mb-4" />
          <p className="text-xs font-bold uppercase tracking-widest text-white/50">
            Initialising Zoom Component View...
          </p>
        </div>
      )}

      <style jsx global>{`
        body { margin: 0; padding: 0; overflow: hidden !important; background: black; }

        #meetingSDKElement {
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

        #meetingSDKElement footer,
        #meetingSDKElement .footer,
        #meetingSDKElement .meeting-footer,
        #meetingSDKElement .footer__inner,
        #meetingSDKElement .meeting-app__footer,
        #meetingSDKElement [class*="footer-bar"],
        #meetingSDKElement .footer-button__leave-btn,
        #meetingSDKElement .mobile-meeting-header__leave-btn,
        #meetingSDKElement .leave-btn {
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
        #meetingSDKElement .single-suspension-container__self-video,
        #meetingSDKElement .mobile-single-suspension-container__self-video {
          display: none !important;
        }
        `
          : ""
        }

        /* Additional fallbacks for hiding non-video participants, especially on mobile */
        ${hideParticipantsWithoutVideo
          ? `
        #meetingSDKElement .suspension-video-container:not(.has-video),
        #meetingSDKElement .zm-gallery-video-item-without-video,
        #meetingSDKElement .mobile-video-container:not(.has-video),
        #meetingSDKElement .avatar-container {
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

