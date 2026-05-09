"use client";

import { useEffect } from "react";

export default function ZoomComponent({
  sdkKey,
  signature,
  meetingNumber,
  password,
  userName,
}) {
  useEffect(() => {
    const startZoom = async () => {
      const { ZoomMtg } = await import("@zoomus/websdk");

      ZoomMtg.setZoomJSLib("https://source.zoom.us/2.18.3/lib", "/av");
      ZoomMtg.preLoadWasm();
      ZoomMtg.prepareWebSDK();

      ZoomMtg.init({
        leaveUrl: window.location.href,
        success: () => {
          ZoomMtg.join({
            sdkKey,
            signature,
            meetingNumber,
            password,
            userName,
          });
        },
      });
    };

    if (signature) startZoom();
  }, [signature]);

  return <div id="zmmtg-root" />;
}