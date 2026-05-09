"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const ZoomStreamClient = dynamic(
  () => import("../../../components/ZoomStreamClient"),
  { ssr: false }
);

const API_HEADERS = {
  "x-platform": "iOS",
  "x-domain": "marutitv.com",
};

export default function StreamPage() {
  const { id } = useParams();
  const router = useRouter();

  const [stream, setStream] = useState(null);
  const [signature, setSignature] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }

    const baseUrl = "/api-proxy";
    const authHeaders = { Authorization: `Bearer ${token}`, ...API_HEADERS };

    // Fetch schedules + signature in parallel
    Promise.all([
      fetch(`${baseUrl}/api/v1/schedules`, { headers: authHeaders }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/auth/zoom/sdk`, { headers: authHeaders }).then((r) => r.json()),
    ])
      .then(([schedulesData, sdkData]) => {
        if (!schedulesData.success) throw new Error("Failed to load schedules");
        if (!sdkData.success) throw new Error("Failed to fetch Zoom signature");

        const found = schedulesData.data.list.find((s) => s.id === id);
        if (!found) {
          setError("Stream not found");
          return;
        }

        setStream(found);
        setSignature(sdkData.data.signature);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || "Something went wrong");
      });
  }, [id, router]);

  if (error) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white">
        <div className="text-center">
          <p className="text-red-400 text-lg font-bold mb-4">{error}</p>
          <button
            onClick={() => router.replace("/dashboard")}
            className="px-6 py-2 bg-blue-600 rounded-lg text-sm font-semibold"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!stream || !signature) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white">
        <p className="text-sm uppercase tracking-widest text-white/40 animate-pulse">
          Loading stream...
        </p>
      </div>
    );
  }

  const viewerName = `MarutiTV_${Math.floor(Math.random() * 9999)}`;

  return (
    <div className="fixed inset-0 z-[9999] bg-black">
      <ZoomStreamClient
        meetingId={stream.meetingId}
        password={stream.meetingPassword}
        clientId={stream.clientId}
        clientSecret={stream.clientSecret}
        signature={signature}
        userName={viewerName}
        role={0}
        leaveUrl="/dashboard"
        autoJoinListenOnlyComputerAudio
        defaultView="speaker"
        hideParticipantsWithoutVideo
        hideSelfView
      />
    </div>
  );
}
