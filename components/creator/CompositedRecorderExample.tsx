import React, { useEffect, useRef, useState } from "react";
import FilmCountdown, { FilmCountdownHandle } from "./FilmCountdown";
import {
  CanvasCompositedRecorder,
  createCanvasCompositedRecorder,
} from "./canvasCompositor";

const CompositedRecorderExample = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const countdownRef = useRef<FilmCountdownHandle | null>(null);
  const recorderRef = useRef<CanvasCompositedRecorder | null>(null);

  const [overlayCanvas, setOverlayCanvas] =
    useState<HTMLCanvasElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [videoSize, setVideoSize] = useState({ width: 720, height: 1280 });

  useEffect(() => {
    let active = true;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      })
      .then((mediaStream) => {
        if (!active) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        setStream(mediaStream);
      })
      .catch(() => setError("Camera permission denied."));

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    videoRef.current.srcObject = stream;
    videoRef.current.play().catch(() => null);
    return () => {
      stream.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    setVideoSize({
      width: video.videoWidth || 720,
      height: video.videoHeight || 1280,
    });
  };

  const startRecording = () => {
    if (!videoRef.current) return;
    if (recording) return;
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    const recorder = createCanvasCompositedRecorder({
      video: videoRef.current,
      overlayCanvas,
      width: videoSize.width,
      height: videoSize.height,
      fps: 30,
      background: "#000",
    });
    recorderRef.current = recorder;
    recorder.startRecording();
    setRecording(true);
    countdownRef.current?.start();
  };

  const stopRecording = async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    const blob = await recorder.stopRecording();
    setRecording(false);
    const url = URL.createObjectURL(blob);
    setVideoUrl(url);
  };

  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 360 }}>
      <div
        style={{
          position: "relative",
          width: "100%",
          aspectRatio: "9 / 16",
          borderRadius: 16,
          overflow: "hidden",
          background: "#0b0b0b",
        }}
      >
        <video
          ref={videoRef}
          onLoadedMetadata={handleLoadedMetadata}
          playsInline
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        <FilmCountdown
          ref={countdownRef}
          isActive={recording}
          seconds={3}
          onCanvas={setOverlayCanvas}
        />
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        <button onClick={startRecording} disabled={recording || !stream}>
          Start recording
        </button>
        <button onClick={stopRecording} disabled={!recording}>
          Stop recording
        </button>
      </div>

      {error && <div style={{ color: "#b00020" }}>{error}</div>}

      {videoUrl && (
        <video
          src={videoUrl}
          controls
          style={{ width: "100%", borderRadius: 12 }}
        />
      )}
    </div>
  );
};

export default CompositedRecorderExample;
