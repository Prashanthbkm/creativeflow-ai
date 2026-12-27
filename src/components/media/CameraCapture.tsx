"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, X } from "lucide-react";

export default function CameraCapture({onCapture, onClose}: {
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const mounted = useRef(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    mounted.current = true;
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access needs localhost or a secure HTTPS connection.");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: "environment"}, width: {ideal: 1280}},
          audio: false,
        });
        if (!active) {stream.getTracks().forEach(track => track.stop()); return;}
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play();
        }
      } catch (err) {
        stream?.getTracks().forEach(track => track.stop());
        if (active) setError(err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission was denied. Allow access or upload a photo instead."
          : "Camera unavailable. Check camera permissions, or upload a photo instead.");
      }
    }
    void start();
    return () => {
      active = false;
      mounted.current = false;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  function capture() {
    const element = video.current;
    if (!ready || saving || !element?.videoWidth) return;
    const scale = Math.min(1, 1280 / Math.max(element.videoWidth, element.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(element.videoWidth * scale);
    canvas.height = Math.round(element.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) {setError("Unable to capture the photo."); return;}
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    setSaving(true);
    canvas.toBlob(blob => {
      if (!mounted.current) return;
      if (!blob) {setSaving(false); setError("Unable to capture the photo."); return;}
      onCapture(new File([blob], "camera-photo.jpg", {type:"image/jpeg"}));
      onClose();
    }, "image/jpeg", 0.85);
  }

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Take a reference photo"
      onKeyDown={event => {if (event.key === "Escape") onClose();}}>
      <div className="w-full max-w-xl rounded-2xl border border-[#514532] bg-[#181719] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold"><Camera size={19}/> Take a photo</h2>
          <button autoFocus className="icon-button" onClick={onClose} aria-label="Close camera"><X size={20}/></button>
        </div>
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video ref={video} autoPlay playsInline muted onCanPlay={() => setReady(true)}
            className="aspect-video w-full object-contain" aria-label="Camera preview"/>
          {!ready && !error && <div className="absolute inset-0 grid place-items-center"><Loader2 className="spin" size={28}/></div>}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-4 flex items-center justify-end gap-3">
          <p className="mr-auto text-xs text-zinc-400">The photo stays local until you submit a prompt.</p>
          <button className="gold-button rounded-lg px-4 py-2" disabled={!ready || saving || Boolean(error)} onClick={capture}>
            Capture photo
          </button>
        </div>
      </div>
    </div>
  );
}
