"use client";

/**
 * SportScheduler Component
 * 
 * Displays hardcoded schedule data from the /api/v1/schedules endpoint.
 * Due to CORS limitations, this component uses static data instead of live API.
 * 
 * TODO: When CORS is resolved, replace STATIC_SCHEDULES with a real fetch:
 *   GET https://marutitv.com/api/v1/schedules
 *   Headers: Authorization: Bearer <token>, x-platform: WEB, x-domain: marutitv.com
 * 
 * For Zoom Signature: 
 *   GET https://marutitv.com/api/v1/auth/zoom/sdk
 *   Body: { device_id: "", platform: "android", version: "2.0.0" }
 *   Due to CORS, signature is hardcoded as HARDCODED_SIGNATURE below.
 */

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  Radio,
  Calendar,
  Clock,
  ChevronRight,
  Tv2,
  Wifi,
  X,
  Play,
  Users,
  Shield,
} from "lucide-react";

// Data imported from lib/static-data.js

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------
function getStatusLabel(schedule) {
  if (schedule.live) return { label: "LIVE", color: "bg-red-500", pulse: true };
  const diff = new Date(schedule.dateTime) - new Date();
  if (diff <= 0) return { label: "ENDED", color: "bg-gray-500", pulse: false };
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return { label: `IN ${days}D`, color: "bg-amber-500", pulse: false };
}

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// -------------------------------------------------------------------
// ScheduleCard sub-component
// -------------------------------------------------------------------
function ScheduleCard({ schedule, onJoin }) {
  const status = getStatusLabel(schedule);

  return (
    <div className="group relative bg-gradient-to-br from-[#0d1520] to-[#111827] border border-white/5 rounded-2xl overflow-hidden hover:border-blue-500/40 transition-all duration-300 hover:shadow-[0_0_40px_-10px_rgba(59,130,246,0.3)]">
      {/* Gradient accent bar */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-blue-600 via-purple-500 to-blue-600 opacity-60 group-hover:opacity-100 transition-opacity" />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              {/* Status badge */}
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-white ${status.color}`}>
                {status.pulse && (
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white"></span>
                  </span>
                )}
                {status.label}
              </span>

              {/* Platform badges */}
              {schedule.platforms.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/5 rounded-full text-[10px] font-bold uppercase text-gray-400">
                  <Shield className="w-2.5 h-2.5" />
                  {p}
                </span>
              ))}
            </div>

            <h3 className="text-lg font-black text-white leading-tight tracking-tight group-hover:text-blue-400 transition-colors">
              {schedule.leagueName}
            </h3>

            <p className="text-xs text-gray-500 mt-1 font-mono">ID: {schedule.meetingId}</p>
          </div>

          {/* Mode icon */}
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
            <Tv2 className="w-5 h-5 text-blue-400" />
          </div>
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-4 mb-5 text-xs text-gray-500">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3 h-3" />
            {formatDateTime(schedule.dateTime)}
          </span>
          <span className="flex items-center gap-1.5">
            <Wifi className="w-3 h-3" />
            {schedule.mode}
          </span>
        </div>

        {/* Feature flags */}
        <div className="flex items-center gap-3 mb-5">
          <span className={`flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-lg ${schedule.audio ? "bg-green-500/10 text-green-400" : "bg-white/5 text-gray-600 line-through"}`}>
            Audio
          </span>
          <span className={`flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-lg ${schedule.score ? "bg-yellow-500/10 text-yellow-400" : "bg-white/5 text-gray-600 line-through"}`}>
            Score
          </span>
        </div>

        {/* Join button */}
        <button
          onClick={() => onJoin(schedule)}
          disabled={!schedule.live}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-black uppercase tracking-widest text-sm transition-all
            disabled:opacity-40 disabled:cursor-not-allowed
            bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400
            text-white shadow-[0_4px_20px_-4px_rgba(59,130,246,0.5)] hover:shadow-[0_8px_30px_-4px_rgba(59,130,246,0.7)]
            active:scale-95 group-hover:translate-y-0"
        >
          <Play className="w-4 h-4" />
          {schedule.live ? "Join Stream" : "Not Live"}
        </button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------
// Main SportScheduler Component
// -------------------------------------------------------------------
export default function SportScheduler() {
  const [filter, setFilter] = useState("all"); // "all" | "live" | "upcoming"
  const [schedules, setSchedules] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch("/api-proxy/api/v1/schedules", {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-platform": "iOS",
        "x-domain": "marutitv.com",
      },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setSchedules(data.data.list);
        } else {
          setFetchError(data.message || "Failed to load schedules");
        }
      })
      .catch(() => setFetchError("Network error. Please try again."))
      .finally(() => setLoadingData(false));
  }, []);

  const handleJoin = (schedule) => {
    // Zoom Web SDK needs a clean environment. Force a full page load.
    window.location.href = `/stream/${schedule.id}`;
  };

  const filtered = schedules.filter((s) => {
    if (filter === "live") return s.live;
    if (filter === "upcoming") return !s.live;
    return true;
  });

  const liveCount = schedules.filter((s) => s.live).length;

  // ------- SCHEDULE LIST VIEW -------
  return (
    <div className="min-h-screen bg-[#080d14] text-white font-sans">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-[#080d14]/90 backdrop-blur-xl border-b border-white/5 px-5 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight">Live Streams</h1>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider">Sport Scheduler</p>
            </div>
          </div>

          {liveCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">{liveCount} Live</span>
            </div>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="max-w-2xl mx-auto px-5 pt-6 pb-2">
        <div className="flex items-center gap-2">
          {["all", "live", "upcoming"].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest transition-all ${
                filter === tab
                  ? "bg-blue-600 text-white"
                  : "bg-white/5 text-gray-500 hover:bg-white/10"
              }`}
            >
              {tab}
            </button>
          ))}
          <span className="ml-auto text-xs text-gray-600 font-mono">{filtered.length} streams</span>
        </div>
      </div>

      {/* Cards grid */}
      <div className="max-w-2xl mx-auto px-5 py-4 grid gap-4">
        {loadingData ? (
          <div className="text-center py-16 text-gray-500">
            <p className="font-bold animate-pulse">Loading schedules...</p>
          </div>
        ) : fetchError ? (
          <div className="text-center py-16 text-red-400">
            <p className="font-bold">{fetchError}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <Tv2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-bold">No streams in this category</p>
          </div>
        ) : (
          filtered.map((schedule) => (
            <ScheduleCard
              key={schedule.id}
              schedule={schedule}
              onJoin={handleJoin}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="max-w-2xl mx-auto px-5 pb-10">
        <div className="text-center text-[10px] text-gray-700 font-mono border border-white/5 rounded-xl p-3">
          MarutiTV — Live Stream Viewer
        </div>
      </div>
    </div>
  );
}
