"use client";

import { useState, useEffect } from "react";
import { LogOut, RefreshCw, Settings, ChevronRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

const API_HEADERS = {
  "x-platform": "iOS",
  "x-domain": "marutitv.com",
};

export default function Dashboard() {
  const router = useRouter();

  const [matches, setMatches] = useState([]);
  const [coins, setCoins] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joiningMatchId, setJoiningMatchId] = useState(null);
  const [token, setToken] = useState(null);

  // ✅ GET TOKEN
  useEffect(() => {
    const t = localStorage.getItem("token");

    if (!t) {
      router.replace("/login");
    } else {
      setToken(t);
    }
  }, [router]);

  // ✅ FETCH COINS
  const fetchCoins = async (authToken) => {
    try {
      const res = await fetch(
        "/api-proxy/api/v1/coins/my-coin-info",
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            ...API_HEADERS,
          },
        }
      );

      const data = await res.json();

      if (data.success) {
        setCoins(data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ✅ FETCH SCHEDULES (was sport-schedules — now uses correct /schedules endpoint)
  const fetchMatches = async (authToken) => {
    try {
      const res = await fetch(
        "/api-proxy/api/v1/schedules",
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
            ...API_HEADERS,
          },
        }
      );

      const data = await res.json();

      if (data.success) {
        setMatches(data.data.list);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ✅ LOAD DATA
  useEffect(() => {
    if (token) {
      fetchCoins(token);
      fetchMatches(token);
    }
  }, [token]);

  // ✅ LOGOUT
  const logout = () => {
    localStorage.clear();
    router.replace("/login");
  };



  return (
    <div className="min-h-screen bg-gray-100">
      {/* HEADER */}
      <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white p-4 flex justify-between items-center">
        <p className="text-sm">
          {coins ? coins.message : "Loading..."}
        </p>

        <div className="flex gap-4">
          <RefreshCw
            size={20}
            className="cursor-pointer"
            onClick={() => {
              fetchMatches(token);
              fetchCoins(token);
            }}
          />
          <Settings
            size={20}
            className="cursor-pointer"
            onClick={() => router.push("/settings")}
          />
          <LogOut
            size={20}
            className="cursor-pointer"
            onClick={logout}
          />
        </div>
      </div>

      {/* BODY */}
      <div className="max-w-xl mx-auto p-4 pb-12">
        <div className="flex justify-between items-end border-b border-gray-200 pb-2 mt-2">
          <h2 className="text-xl font-bold text-gray-800 tracking-tight">Live Streams</h2>
          <span className="text-red-500 text-xs font-semibold animate-pulse">● LIVE</span>
        </div>

        {loading && <p className="text-center mt-6 text-sm text-gray-500">Loading matches...</p>}

        <div className="mt-4 space-y-3">
          {matches
            .filter((m) => m.live)
            .map((m) => (
              <div
                key={m.id}
                onClick={() => {
                  if (!joiningMatchId) {
                    setJoiningMatchId(m.id);
                    window.location.href = `/stream/${m.id}`;
                  }
                }}
                className={`group bg-white rounded-xl shadow-sm transition-all border p-4 flex justify-between items-center relative overflow-hidden ${
                  joiningMatchId === m.id 
                    ? 'border-blue-300 shadow-md bg-blue-50/30' 
                    : 'hover:shadow-md border-gray-100 cursor-pointer'
                }`}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-green-500"></div>
                <div className="pl-2">
                  <p className="font-bold text-gray-800">{m.leagueName}</p>
                  <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider font-semibold">
                    {joiningMatchId === m.id ? "Connecting..." : "Tap to watch"}
                  </p>
                </div>
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center transition-colors">
                  {joiningMatchId === m.id ? (
                    <Loader2 size={18} className="text-blue-600 animate-spin" />
                  ) : (
                    <ChevronRight size={18} className="text-gray-400 group-hover:text-blue-600" />
                  )}
                </div>
              </div>
            ))}
            
          {!loading && matches.filter((m) => m.live).length === 0 && (
            <div className="bg-white rounded-xl border border-gray-100 border-dashed p-8 text-center">
              <p className="text-sm text-gray-400 font-medium">No live matches right now</p>
            </div>
          )}
        </div>

        {/* UPCOMING — embedded web view of marutitv.com/sport-schedules */}
        <div className="mt-8 pb-2 mb-4">
          <h2 className="text-xl font-bold text-gray-800 tracking-tight">Upcoming Schedules</h2>
        </div>

        <div className="relative rounded-2xl overflow-hidden shadow-sm border border-gray-200 bg-white h-[80vh]">
          <iframe
            src="https://marutitv.com/sport-schedules"
            title="Upcoming Sport Schedules"
            className="w-full h-full border-0 block"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}