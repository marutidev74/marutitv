"use client";

import React, { useEffect, useRef } from "react";

export default function ZoomPage() {
  const meetingRef = useRef(null);

  useEffect(() => {
    const startMeeting = async () => {
      try {
        const ZoomMtgEmbedded = (await import("@zoom/meetingsdk/embedded")).default;

        const client = ZoomMtgEmbedded.createClient();

        await client.init({
          zoomAppRoot: meetingRef.current,
          language: "en-US",
        });

        await client.join({
          sdkKey: "MmJsVvCnTGueeme5Id2Nhw",
          signature: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZGtLZXkiOiJNbUpzVnZDblRHdWVlbWU1SWQyTmh3Iiwicm9sZSI6MCwiaWF0IjoxNzczODM0MjI0LCJleHAiOjE3NzM4NDUwMjQsImFwcEtleSI6Ik1tSnNWdkNuVEd1ZWVtZTVJZDJOaHciLCJ0b2tlbkV4cCI6MTc3Mzg0MTQyNH0.IisE5H_TbsjezuPhQYaY7Td1c8_6-2y70T6Ki9N3QNg",
          meetingNumber: "2121262608",
          password: "7788",
          userName: "User",
        });

        console.log("✅ Joined with Embedded SDK");
      } catch (err) {
        console.error("❌ Zoom error:", err);
      }
    };

    startMeeting();
  }, []);

  return (
    <div className="w-full h-screen">
      <div ref={meetingRef} className="w-full h-full" />
    </div>
  );
}