"use client";

import { useEffect, useRef, useState } from "react";
import type { EvidenceRef } from "../lib/schema";

export function EvidenceStage({
  url,
  kind,
  evidence,
  label,
}: {
  url: string;
  kind: "image" | "video" | "audio";
  evidence?: EvidenceRef;
  label: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const box = evidence?.box;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || kind !== "video") return;
    const paint = () => {
      const canvas = canvasRef.current;
      if (!canvas || !video.videoWidth) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(video, 0, 0);
      setReady(true);
    };
    const seek = () => {
      if (evidence?.startSec != null) video.currentTime = evidence.startSec;
      else paint();
    };
    video.addEventListener("loadeddata", seek);
    video.addEventListener("seeked", paint);
    return () => {
      video.removeEventListener("loadeddata", seek);
      video.removeEventListener("seeked", paint);
    };
  }, [evidence?.startSec, kind, url]);

  if (kind === "audio") return <audio src={url} controls />;

  return (
    <figure className="stage">
      <div className="frame">
        {kind === "video" ? (
          <>
            <video ref={videoRef} className="sr-video" src={url} playsInline muted preload="auto" />
            <canvas ref={canvasRef} aria-label={label} hidden={!ready} />
          </>
        ) : (
          <img src={url} alt={label} />
        )}
        {box && (kind === "image" || ready) ? (
          <span
            className="box"
            style={{
              left: `${box.x * 100}%`,
              top: `${box.y * 100}%`,
              width: `${box.w * 100}%`,
              height: `${box.h * 100}%`,
            }}
          />
        ) : null}
      </div>
      {kind === "video" ? (
        <video
          src={url}
          controls
          playsInline
          onLoadedMetadata={(event) => {
            if (evidence?.startSec != null) event.currentTarget.currentTime = evidence.startSec;
          }}
        />
      ) : null}
      <figcaption className="sr">{label}</figcaption>
    </figure>
  );
}
