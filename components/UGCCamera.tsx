"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type SaveMetadata = {
  durationMs: number;
  width: number;
  height: number;
  mimeType: string;
  cameraFacing: "user" | "environment" | "unknown";
  createdAt: string;
};

type ErrorCode =
  | "permission_denied"
  | "no_device"
  | "unsupported"
  | "device_busy"
  | "unknown";

type PermissionState = "granted" | "denied" | "prompt" | "unknown";

type RecorderState =
  | "idle"
  | "requestingPermission"
  | "ready"
  | "countingDown"
  | "recording"
  | "reviewing"
  | "saving"
  | "error";

type FilterOption = "none" | "warm" | "cool" | "bw" | "pop";

type UGCCameraProps = {
  maxDurationSec?: number;
  reviewOnStop?: boolean;
  mirrorUserPreview?: boolean;
  recordWithFilters?: boolean;
  onSave?: (file: File, metadata: SaveMetadata) => void;
  onError?: (code: ErrorCode, message: string) => void;
  onPermissionChange?: (status: PermissionState) => void;
  onRecordingStart?: () => void;
  onRecordingStop?: () => void;
};

const COUNTDOWN_OPTIONS = [0, 5, 10, 20];

const FILTERS: Record<FilterOption, { label: string; css: string }> = {
  none: { label: "None", css: "none" },
  warm: { label: "Warm", css: "sepia(0.35) saturate(1.2)" },
  cool: { label: "Cool", css: "hue-rotate(180deg) saturate(1.1)" },
  bw: { label: "B&W", css: "grayscale(1) contrast(1.1)" },
  pop: { label: "Pop", css: "contrast(1.2) saturate(1.3)" },
};

const MIME_CANDIDATES = [
  "video/mp4;codecs=avc1",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

const formatDuration = (durationMs: number) => {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
};

const getBestMimeType = () => {
  if (typeof window === "undefined" || !("MediaRecorder" in window)) {
    return null;
  }

  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return "";
};

export default function UGCCamera({
  maxDurationSec = 60,
  reviewOnStop = true,
  mirrorUserPreview = true,
  recordWithFilters = false,
  onSave,
  onError,
  onPermissionChange,
  onRecordingStart,
  onRecordingStop,
}: UGCCameraProps) {
  const [recorderState, setRecorderState] = useState<RecorderState>("idle");
  const [permissionState, setPermissionState] =
    useState<PermissionState>("unknown");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [availableDevices, setAvailableDevices] = useState<MediaDeviceInfo[]>(
    [],
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">(
    "environment",
  );
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(
    null,
  );
  const [durationMs, setDurationMs] = useState<number>(0);
  const [filter, setFilter] = useState<FilterOption>("none");
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showCenterLine, setShowCenterLine] = useState<boolean>(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [captureSize, setCaptureSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [frameSize, setFrameSize] = useState<{ width: number; height: number }>(
    { width: 0, height: 0 },
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);
  const drawRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number | null>(null);
  const durationRef = useRef<number>(0);

  const maxDurationMs = maxDurationSec * 1000;

  const filterCss = useMemo(() => FILTERS[filter].css, [filter]);

  const stopStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const stopTimers = () => {
    if (timerRef.current) {
      window.cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }

    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }

    if (drawRef.current) {
      window.cancelAnimationFrame(drawRef.current);
      drawRef.current = null;
    }
  };

  const reportError = (code: ErrorCode, message: string) => {
    setErrorMessage(message);
    setRecorderState("error");
    onError?.(code, message);
  };

  const refreshDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter(
      (device) => device.kind === "videoinput",
    );
    setAvailableDevices(videoInputs);
    if (!isMobile && videoInputs.length && !selectedDeviceId) {
      setSelectedDeviceId(videoInputs[0].deviceId);
    }
  };

  const setupStream = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      reportError(
        "unsupported",
        "This browser does not support camera capture.",
      );
      return;
    }

    try {
      setRecorderState("requestingPermission");
      setErrorMessage(null);
      stopStream();

      const useDeviceId = !isMobile && selectedDeviceId;
      const constraints: MediaStreamConstraints = {
        audio: true,
        video: {
          facingMode: useDeviceId ? undefined : { ideal: facingMode },
          deviceId: useDeviceId ? { exact: selectedDeviceId } : undefined,
          width: { ideal: 720 },
          height: { ideal: 1280 },
          aspectRatio: { ideal: 9 / 16 },
        },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      const trackSettings = stream.getVideoTracks()[0]?.getSettings();
      setCaptureSize({
        width: trackSettings?.width ?? 0,
        height: trackSettings?.height ?? 0,
      });

      setPermissionState("granted");
      onPermissionChange?.("granted");
      await refreshDevices();
      setRecorderState("ready");
    } catch (error) {
      const name = (error as Error)?.name ?? "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setPermissionState("denied");
        onPermissionChange?.("denied");
        reportError(
          "permission_denied",
          "Camera or microphone permission denied.",
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        reportError("no_device", "No camera device was found.");
      } else if (name === "NotReadableError") {
        reportError(
          "device_busy",
          "Camera is busy or unavailable. Close other apps using the camera.",
        );
      } else {
        reportError("unknown", "Unable to start the camera.");
      }
    }
  };

  const cleanupRecording = () => {
    chunksRef.current = [];
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);
    setDurationMs(0);
    durationRef.current = 0;
    recordingStartRef.current = null;
  };

  const buildSaveMetadata = (
    mimeType: string,
    finalDurationMs: number,
  ): SaveMetadata => {
    const trackFacing = streamRef.current?.getVideoTracks()[0]?.getSettings()
      .facingMode as "user" | "environment" | undefined;

    return {
      durationMs: finalDurationMs,
      width: captureSize.width || videoRef.current?.videoWidth || 0,
      height: captureSize.height || videoRef.current?.videoHeight || 0,
      mimeType,
      cameraFacing: trackFacing || facingMode || "unknown",
      createdAt: new Date().toISOString(),
    };
  };

  const handleSaveBlob = (blob: Blob, finalDurationMs: number) => {
    const extension = blob.type.includes("mp4") ? "mp4" : "webm";
    const file = new File([blob], `ugc_${Date.now()}.${extension}`, {
      type: blob.type,
    });

    onSave?.(file, buildSaveMetadata(blob.type, finalDurationMs));
  };

  const startTimer = () => {
    const start = performance.now();
    recordingStartRef.current = start;
    durationRef.current = 0;

    const tick = () => {
      const now = performance.now();
      const elapsed = now - start;
      durationRef.current = elapsed;
      setDurationMs(elapsed);

      if (elapsed >= maxDurationMs) {
        stopRecording();
        return;
      }

      timerRef.current = window.requestAnimationFrame(tick);
    };

    timerRef.current = window.requestAnimationFrame(tick);
  };

  const startCanvasDraw = () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) {
      return;
    }

    const width = video.videoWidth || captureSize.width || 720;
    const height = video.videoHeight || captureSize.height || 1280;
    if (canvas.width !== width) {
      canvas.width = width;
    }
    if (canvas.height !== height) {
      canvas.height = height;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const drawFrame = () => {
      context.filter = FILTERS[filter].css;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      drawRef.current = window.requestAnimationFrame(drawFrame);
    };

    drawFrame();
  };

  const beginRecording = () => {
    const stream = streamRef.current;
    if (!stream) {
      reportError("no_device", "Camera stream not ready.");
      return;
    }

    const mimeType = getBestMimeType();
    if (mimeType === null) {
      reportError(
        "unsupported",
        "MediaRecorder is not supported in this browser.",
      );
      return;
    }

    chunksRef.current = [];

    const shouldRecordCanvas = recordWithFilters && canvasRef.current;
    let recordingStream = stream;

    if (shouldRecordCanvas) {
      startCanvasDraw();
      const canvasStream = canvasRef.current!.captureStream(30);
      const audioTrack = stream.getAudioTracks()[0];
      recordingStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...(audioTrack ? [audioTrack] : []),
      ]);
    }

    recordingStreamRef.current = recordingStream;

    const recorder = new MediaRecorder(
      recordingStream,
      mimeType ? { mimeType } : undefined,
    );
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const recordedMime =
        mimeType || chunksRef.current[0]?.type || "video/webm";
      const blob = new Blob(chunksRef.current, { type: recordedMime });
      const finalDurationMs =
        durationRef.current ||
        (recordingStartRef.current
          ? performance.now() - recordingStartRef.current
          : 0);
      setDurationMs(Math.min(finalDurationMs, maxDurationMs));
      if (reviewOnStop) {
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setRecorderState("reviewing");
      } else {
        handleSaveBlob(blob, finalDurationMs);
        cleanupRecording();
        setRecorderState("ready");
      }
      onRecordingStop?.();
      if (
        recordingStreamRef.current &&
        recordingStreamRef.current !== streamRef.current
      ) {
        for (const track of recordingStreamRef.current.getTracks()) {
          track.stop();
        }
      }
      recordingStreamRef.current = null;
    };

    recorder.start(100);
    setRecorderState("recording");
    onRecordingStart?.();
    startTimer();
  };

  const startRecording = () => {
    if (recorderState === "recording") {
      stopRecording();
      return;
    }

    if (countdownSeconds > 0) {
      setRecorderState("countingDown");
      setCountdownRemaining(countdownSeconds);
      countdownRef.current = window.setInterval(() => {
        setCountdownRemaining((current) => {
          if (!current || current <= 1) {
            if (countdownRef.current) {
              window.clearInterval(countdownRef.current);
              countdownRef.current = null;
            }
            setCountdownRemaining(null);
            beginRecording();
            return null;
          }
          return current - 1;
        });
      }, 1000);
      return;
    }

    beginRecording();
  };

  const stopRecording = () => {
    stopTimers();

    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const cancelCountdown = () => {
    stopTimers();
    setCountdownRemaining(null);
    setRecorderState("ready");
  };

  const handleUseVideo = () => {
    if (!recordedBlob) {
      return;
    }

    setRecorderState("saving");
    handleSaveBlob(recordedBlob, durationMs);
    cleanupRecording();
    setRecorderState("ready");
  };

  const handleRetake = () => {
    cleanupRecording();
    setRecorderState("ready");
  };

  const handleFlip = () => {
    setFacingMode((current) => (current === "user" ? "environment" : "user"));
  };

  const handleDeviceChange = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
  };

  useEffect(() => {
    setIsMobile(/Mobi|Android/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const updateSize = () => {
      const width = containerRef.current?.clientWidth ?? 0;
      const height = containerRef.current?.clientHeight ?? 0;
      if (!width || !height) {
        return;
      }

      const targetAspect = 9 / 16;
      let nextWidth = width;
      let nextHeight = width / targetAspect;
      if (nextHeight > height) {
        nextHeight = height;
        nextWidth = height * targetAspect;
      }

      setFrameSize({ width: nextWidth, height: nextHeight });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!navigator.permissions?.query) {
      return;
    }

    let permissionStatus: PermissionStatus | null = null;

    navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((status) => {
        permissionStatus = status;
        setPermissionState(status.state ?? "unknown");
        onPermissionChange?.(status.state ?? "unknown");

        status.onchange = () => {
          setPermissionState(status.state ?? "unknown");
          onPermissionChange?.(status.state ?? "unknown");
        };
      })
      .catch(() => undefined);

    return () => {
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
    };
  }, [onPermissionChange]);

  useEffect(() => {
    setupStream();

    navigator.mediaDevices?.addEventListener("devicechange", refreshDevices);

    return () => {
      stopTimers();
      stopStream();
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
      navigator.mediaDevices?.removeEventListener(
        "devicechange",
        refreshDevices,
      );
    };
  }, [facingMode, selectedDeviceId, isMobile]);

  const supportsRecording =
    typeof window !== "undefined" && "MediaRecorder" in window;
  const shouldMirror = mirrorUserPreview && facingMode === "user";

  return (
    <div className="ugc-camera" ref={containerRef}>
      <div
        className="ugc-camera__frame"
        style={{
          width: frameSize.width ? `${frameSize.width}px` : "100%",
          height: frameSize.height ? `${frameSize.height}px` : "100%",
        }}
      >
        <video
          ref={videoRef}
          className="ugc-camera__video"
          style={{ filter: filterCss }}
          data-mirror={shouldMirror}
          muted
          playsInline
        />
        <canvas className="ugc-camera__canvas" ref={canvasRef} aria-hidden />

        {showGrid && <div className="ugc-camera__grid" />}
        {showCenterLine && <div className="ugc-camera__centerline" />}

        {countdownRemaining !== null && (
          <div className="ugc-camera__countdown">
            <div className="ugc-camera__countdown-film" aria-hidden>
              <div className="ugc-camera__film-tile ugc-camera__film-logo">
                <div className="ugc-camera__film-logo-text">Film Countdown</div>
              </div>
              <div className="ugc-camera__film-tile">2</div>
              <div className="ugc-camera__film-tile">1</div>
              <div className="ugc-camera__film-tile">4</div>
              <div className="ugc-camera__film-tile">3</div>
              <div className="ugc-camera__film-tile ugc-camera__film-target" />
              <div className="ugc-camera__film-tile">7</div>
              <div className="ugc-camera__film-tile">6</div>
              <div className="ugc-camera__film-tile">5</div>
              <div className="ugc-camera__film-tile ugc-camera__film-target" />
              <div className="ugc-camera__film-tile">0</div>
              <div className="ugc-camera__film-tile">9</div>
              <div className="ugc-camera__film-tile">8</div>
            </div>
            <span>{countdownRemaining}</span>
          </div>
        )}

        {recorderState === "reviewing" && recordedUrl && (
          <div className="ugc-camera__review">
            <video src={recordedUrl} controls playsInline />
            <div className="ugc-camera__controls">
              <button className="ugc-camera__button" onClick={handleRetake}>
                Retake
              </button>
              <button className="ugc-camera__button" onClick={handleUseVideo}>
                Use Video
              </button>
            </div>
          </div>
        )}

        {recorderState !== "reviewing" && (
          <div className="ugc-camera__overlay">
            <div className="ugc-camera__topbar">
              <div className="ugc-camera__controls ugc-camera__controls--start">
                {isMobile && (
                  <button
                    className="ugc-camera__button"
                    onClick={handleFlip}
                    disabled={recorderState === "recording"}
                  >
                    Flip
                  </button>
                )}
              </div>
              <div className="ugc-camera__controls ugc-camera__controls--center">
                {!isMobile && availableDevices.length > 1 && (
                  <label className="ugc-camera__pill">
                    Camera
                    <select
                      className="ugc-camera__select"
                      value={selectedDeviceId}
                      onChange={(event) =>
                        handleDeviceChange(event.target.value)
                      }
                    >
                      {availableDevices.map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label ||
                            `Camera ${device.deviceId.slice(0, 4)}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="ugc-camera__controls ugc-camera__controls--end" />
            </div>

            <div className="ugc-camera__bottom-stack">
              <div className="ugc-camera__bottombar ugc-camera__bottombar--secondary">
                <div className="ugc-camera__controls">
                  <button
                    className="ugc-camera__button"
                    onClick={() => setShowGrid((value) => !value)}
                  >
                    Grid
                  </button>
                  <button
                    className="ugc-camera__button"
                    onClick={() => setShowCenterLine((value) => !value)}
                  >
                    Center
                  </button>
                  <button
                    className="ugc-camera__button"
                    onClick={() =>
                      setFilter((current) => {
                        const keys = Object.keys(FILTERS) as FilterOption[];
                        const index = keys.indexOf(current);
                        return keys[(index + 1) % keys.length];
                      })
                    }
                  >
                    Filter: {FILTERS[filter].label}
                  </button>
                </div>
              </div>

              <div className="ugc-camera__bottombar ugc-camera__bottombar--primary">
                {recorderState === "recording" ? (
                  <div className="ugc-camera__status">
                    <span className="ugc-camera__dot" />
                    {formatDuration(durationMs)}
                  </div>
                ) : (
                  <div className="ugc-camera__status">
                    {permissionState === "granted" ? "Ready" : "Permission"}
                  </div>
                )}
                {recorderState === "countingDown" ? (
                  <button
                    className="ugc-camera__record"
                    data-recording="false"
                    onClick={cancelCountdown}
                  />
                ) : (
                  <button
                    className="ugc-camera__record"
                    data-recording={recorderState === "recording"}
                    onClick={startRecording}
                    disabled={
                      !supportsRecording ||
                      recorderState === "requestingPermission"
                    }
                  />
                )}
                <label className="ugc-camera__pill">
                  Countdown
                  <select
                    className="ugc-camera__select"
                    value={countdownSeconds}
                    onChange={(event) =>
                      setCountdownSeconds(Number(event.target.value))
                    }
                    disabled={recorderState === "recording"}
                  >
                    {COUNTDOWN_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option === 0 ? "Off" : `${option}s`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        {recorderState === "requestingPermission" && (
          <div className="ugc-camera__message">
            <div>
              <h3>Requesting access</h3>
              <p>Waiting for camera and microphone permissions.</p>
            </div>
          </div>
        )}

        {recorderState === "error" && errorMessage && (
          <div className="ugc-camera__message">
            <div>
              <h3>Camera unavailable</h3>
              <p>{errorMessage}</p>
              <button className="ugc-camera__button" onClick={setupStream}>
                Retry
              </button>
            </div>
          </div>
        )}

        {!supportsRecording && recorderState !== "reviewing" && (
          <div className="ugc-camera__message">
            <div>
              <h3>Recording unsupported</h3>
              <p>MediaRecorder is not available in this browser.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
