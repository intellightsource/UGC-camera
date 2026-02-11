import React, { useState, useRef, useEffect, useCallback } from "react";
import { FaceMesh } from "@mediapipe/face_mesh";
import { FilmCountdownHandle } from "./FilmCountdown";
import {
  CanvasCompositedRecorder,
  createCanvasCompositedRecorder,
} from "./canvasCompositor";
import {
  getCachedAudioBuffer,
  getInFlightAudioBuffer,
  storeAudioBuffer,
} from "../../services/audioCache";
import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "../../firebase";
import PermissionStep from "./submit/PermissionStep";
import StudioStep from "./submit/StudioStep";
import PreviewStep from "./submit/PreviewStep";
import SuccessStep from "./submit/SuccessStep";
import {
  CountdownSeconds,
  FacingMode,
  FilterType,
  GridMode,
} from "./submit/types";

interface SubmitVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (videoFile: File) => void;
  campaignTitle: string;
  audioUrl?: string;
  snippetUrl?: string;
  snippetStart?: number;
  snippetEnd?: number;
}

type Step = "PERMISSION" | "STUDIO" | "PREVIEW" | "SUCCESS";
type BeautyLevel = 0 | 1 | 2; // 0=Off, 1=Natural, 2=Glamour

const SubmitVideoModal: React.FC<SubmitVideoModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  campaignTitle,
  audioUrl,
  snippetUrl,
  snippetStart = 0,
  snippetEnd = 30,
}) => {
  const [step, setStep] = useState<Step>("PERMISSION");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Device Detection
  const [isMobile, setIsMobile] = useState(false);

  // Audio Buffer State
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const [isAudioLoaded, setIsAudioLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [showAudioToast, setShowAudioToast] = useState(false);

  // Studio State
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamId, setStreamId] = useState<number>(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isMuted, setIsMuted] = useState(true); // Default to TRUE (Mic Off)
  const [beautyLevel, setBeautyLevel] = useState<BeautyLevel>(0);
  const [isLowLightOn, setIsLowLightOn] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>("none");
  const [facingMode, setFacingMode] = useState<FacingMode>("user");
  const [countdownSeconds, setCountdownSeconds] =
    useState<CountdownSeconds>(0);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [gridMode, setGridMode] = useState<GridMode>("off");

  // Audio Monitoring State
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Permission & Error State
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  // Refs
  const chunksRef = useRef<Blob[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const filmCountdownRef = useRef<FilmCountdownHandle | null>(null);
  const nativeInputRef = useRef<HTMLInputElement>(null);
  const countdownMenuRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayContainerRef = useRef<HTMLDivElement | null>(null);
  const overlaySizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const compositorRef = useRef<CanvasCompositedRecorder | null>(null);

  // Control Refs
  const autoStopTimeoutRef = useRef<number | null>(null);
  const isRecordingRef = useRef(false);

  // Audio Mixing Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const backingTrackSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Editor State
  const [stickerText, setStickerText] = useState("");
  const [stickerSize, setStickerSize] = useState(42);
  const [stickerPosition, setStickerPosition] = useState({ x: 50, y: 50 });
  const [emojiSticker, setEmojiSticker] = useState<string | null>(null);
  const [emojiSize, setEmojiSize] = useState(64);
  const [emojiPosition, setEmojiPosition] = useState({ x: 50, y: 50 });
  const [isTrackedStickerOn, setIsTrackedStickerOn] = useState(false);
  const [showTextTools, setShowTextTools] = useState(false);
  const [showEmojiTools, setShowEmojiTools] = useState(false);
  const [volume, setVolume] = useState(1);
  const [showVolumeControl, setShowVolumeControl] = useState(false);
  const [draggingSticker, setDraggingSticker] = useState<"text" | "emoji" | null>(
    null,
  );
  const [showFilters, setShowFilters] = useState(false);
  const [showCountdownOptions, setShowCountdownOptions] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const stickerPanelRef = useRef<HTMLDivElement | null>(null);
  const stickerPanelDragOffsetRef = useRef({ x: 0, y: 0 });
  const [stickerPanelPosition, setStickerPanelPosition] = useState({
    x: 50,
    y: 50,
  });
  const [isDraggingStickerPanel, setIsDraggingStickerPanel] = useState(false);
  const trackedStickerEmoji = "🌸";
  const emojiOptions = ["😎", "🔥", "✨", "💖", "🦩", "🌸", "🦋"];
  const trackedStickerRef = useRef({
    targetX: 0,
    targetY: 0,
    targetSize: 0,
    currentX: 0,
    currentY: 0,
    currentSize: 0,
    visible: false,
  });
  const trackingRafRef = useRef<number | null>(null);
  const trackingFrameRef = useRef(0);
  const trackingBusyRef = useRef(false);
  const trackingLastSuccessRef = useRef(0);
  const trackingPoorUntilRef = useRef(0);
  const faceMeshRef = useRef<FaceMesh | null>(null);

  // --- FILTERS ---
  const getFilterStyle = (filter: FilterType) => {
    const baseStyle: React.CSSProperties = {};
    switch (filter) {
      case "vivid":
        baseStyle.filter = "saturate(140%) contrast(108%)";
        break;
      case "vintage":
        baseStyle.filter = "sepia(40%) contrast(90%) brightness(105%)";
        break;
      case "bw":
        baseStyle.filter = "grayscale(100%) contrast(110%)";
        break;
      case "cinema":
        baseStyle.filter =
          "contrast(110%) saturate(90%) brightness(95%) hue-rotate(-5deg)";
        break;
      case "drama":
        baseStyle.filter = "contrast(125%) saturate(110%) sepia(15%)";
        break;
      default:
        baseStyle.filter = "none";
    }

    let enhancementFilter = "";
    if (beautyLevel === 1)
      enhancementFilter += " blur(0.5px) brightness(105%) saturate(105%)";
    if (beautyLevel === 2)
      enhancementFilter +=
        " blur(1px) brightness(110%) saturate(110%) contrast(95%)";
    if (isLowLightOn) enhancementFilter += " brightness(130%) contrast(90%)";

    if (baseStyle.filter === "none") {
      baseStyle.filter = enhancementFilter.trim() || "none";
    } else {
      baseStyle.filter += enhancementFilter;
    }
    return baseStyle;
  };

  const getBeautifyClass = () =>
    isBeautifyOn ? "brightness-105 blur-[0.5px]" : "";
  const isBeautifyOn = beautyLevel > 0;

  // --- INITIALIZATION ---
  useEffect(() => {
    const mobileCheck =
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent,
      );
    setIsMobile(mobileCheck);

    if (isOpen) {
      // Reset everything on open
      setStep("PERMISSION");
      setCameraError(null);
      setVideoFile(null);
      setPreviewUrl(null);
      setFacingMode("user");
      setBeautyLevel(0);
      setIsLowLightOn(false);
      setIsMuted(true); // Ensure mic is DISABLED by default
      setIsStartingCamera(false);
      setAudioError(null);
      setShowAudioToast(false);
      setIsPlayingMusic(false);
      setCountdownSeconds(0);
      setGridMode("off");
      clearCountdown();
    } else {
      stopMusic();
      stopCamera();
      stopRecording();
      clearCountdown();
    }

    return () => {
      stopMusic();
      stopCamera();
      stopRecording();
      clearCountdown();
    };
  }, [isOpen]);

  // Handle Audio Fetch and Decode with Progress & Caching
  const loadAudio = useCallback(async () => {
    const loadStartMs = performance.now();
    const sourceUrl = snippetUrl || audioUrl;
    if (!isOpen || !sourceUrl) {
      setIsAudioLoaded(false);
      return;
    }

    let initialUrl = sourceUrl;
    // Handle fallback: if audioUrl passed is a File object (IndexedDB quirk)
    if ((sourceUrl as any) instanceof Blob) {
      initialUrl = URL.createObjectURL(sourceUrl as any);
    }

    // Resolve Firebase Storage paths to download URLs to avoid 403/CORS issues.
    if (!initialUrl.startsWith("http")) {
      try {
        const resolved = await getDownloadURL(ref(storage, initialUrl));
        initialUrl = resolved;
      } catch (e) {
        console.warn("[audio] failed to resolve storage URL", {
          path: initialUrl,
        });
      }
    }

    // 1. Check Cache First
    const cachedBuffer = getCachedAudioBuffer(initialUrl);
    if (cachedBuffer) {
      audioBufferRef.current = cachedBuffer;
      setIsAudioLoaded(true);
      setLoadingProgress(100);
      return;
    }

    const inFlight = getInFlightAudioBuffer(initialUrl);
    if (inFlight) {
      try {
        const buffer = await inFlight;
        audioBufferRef.current = buffer;
        setIsAudioLoaded(true);
        setLoadingProgress(100);
        return;
      } catch (e) {
        // fall through to normal fetch
      }
    }

    setIsAudioLoaded(false);
    setLoadingProgress(0);
    setAudioError(null);
    setShowAudioToast(false);

    const DIRECT_TIMEOUT_MS = 4000;
    const PROXY_TIMEOUT_MS = 5000;

    // Helper to fetch with timeout
    const tryFetch = async (
      url: string,
      timeoutMs: number,
      init?: RequestInit,
    ) => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          ...init,
          signal: controller.signal,
        });
        if (!res.ok) {
          const httpError: any = new Error(`HTTP ${res.status}`);
          httpError.status = res.status;
          httpError.noRetry =
            res.status === 401 || res.status === 403 || res.status === 404;
          throw httpError;
        }
        return res;
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const fetchWithRetries = async () => {
      const attemptStartMs = performance.now();
      try {
        const fetchStartMs = performance.now();
        console.info("[audio] fetch attempt", {
          attempt: 1,
          mode: "direct",
          url: initialUrl,
          timeoutMs: DIRECT_TIMEOUT_MS,
        });
        const response = await tryFetch(initialUrl, DIRECT_TIMEOUT_MS, {
          cache: "force-cache",
        });

        if (!response) throw new Error("No response received");

        const reader = response.body?.getReader();
        const contentLengthHeader = response.headers.get("Content-Length");
        const contentLength = contentLengthHeader ? +contentLengthHeader : 0;

        if (!reader) {
          setLoadingProgress(99);
          const data = await response.arrayBuffer();
          const fetchEndMs = performance.now();
          console.info("[audio] fetch complete (no-stream)", {
            bytes: data.byteLength,
            ms: Math.round(fetchEndMs - fetchStartMs),
            url: initialUrl,
          });
          return data;
        }

        let receivedLength = 0;
        const chunks: Uint8Array[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          if (value) {
            chunks.push(value);
            receivedLength += value.length;
            if (contentLength > 0) {
              setLoadingProgress(
                Math.min(99, Math.round((receivedLength / contentLength) * 100)),
              );
            } else {
              // Estimate progress for streams (approx 5MB song)
              const estimatedSize = 5 * 1024 * 1024;
              setLoadingProgress((prev) =>
                Math.min(
                  95,
                  Math.round((receivedLength / estimatedSize) * 100),
                ),
              );
            }
          }
        }

        const chunksAll = new Uint8Array(receivedLength);
        let position = 0;
        for (let chunk of chunks) {
          chunksAll.set(chunk, position);
          position += chunk.length;
        }
        const fetchEndMs = performance.now();
        console.info("[audio] fetch complete", {
          bytes: receivedLength,
          ms: Math.round(fetchEndMs - fetchStartMs),
          url: initialUrl,
        });
        return chunksAll.buffer;
      } catch (err) {
        const attemptEndMs = performance.now();
        console.warn("[audio] fetch attempt failed", {
          attempt: 1,
          ms: Math.round(attemptEndMs - attemptStartMs),
          url: initialUrl,
        });
        throw err;
      }
    };

    try {
      const arrayBuffer = await fetchWithRetries();
      setLoadingProgress(100);

      // Decode
      const decodeStartMs = performance.now();
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      const tempCtx = new AudioContextClass();
      const decodedBuffer = await tempCtx.decodeAudioData(arrayBuffer);
      const decodeEndMs = performance.now();

      // Cache and Set
      storeAudioBuffer(initialUrl, decodedBuffer);
      audioBufferRef.current = decodedBuffer;
      setIsAudioLoaded(true);

      const loadEndMs = performance.now();
      console.info("[audio] decode complete", {
        ms: Math.round(decodeEndMs - decodeStartMs),
        durationSec: Number(decodedBuffer.duration.toFixed(2)),
        sampleRate: decodedBuffer.sampleRate,
      });
      console.info("[audio] total load", {
        ms: Math.round(loadEndMs - loadStartMs),
        url: initialUrl,
      });
      tempCtx.close().catch(() => { });
    } catch (err: any) {
      console.error("Audio Load Error:", err);
      setAudioError(
        "Unable to load audio track. Recording will continue without music.",
      );
      setShowAudioToast(true);
      // Auto-hide toast
      setTimeout(() => setShowAudioToast(false), 4000);
    }
  }, [isOpen, audioUrl, snippetUrl]);


  useEffect(() => {
    loadAudio();
  }, [loadAudio]);

  useEffect(() => {
    if (!showCountdownOptions) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        countdownMenuRef.current &&
        !countdownMenuRef.current.contains(target)
      ) {
        setShowCountdownOptions(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [showCountdownOptions]);

  // Handle Camera Switch
  useEffect(() => {
    if (step === "STUDIO") {
      setTimeout(() => startCamera(), 200);
    }
  }, [facingMode]);

  // --- AUDIO MONITORING LOGIC ---
  const playMusic = () => {
    if (!audioBufferRef.current) return;
    if (previewSourceRef.current) return; // Already playing

    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;
    if (
      !audioContextRef.current ||
      audioContextRef.current.state === "closed"
    ) {
      audioContextRef.current = new AudioContextClass();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === "suspended") ctx.resume();

    const source = ctx.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.loop = true;

    const { start, end } = getSnippetBounds();

    if (end > start) {
      source.loopStart = start;
      source.loopEnd = end;
    }

    source.connect(ctx.destination);
    source.start(0, start);

    previewSourceRef.current = source;
    setIsPlayingMusic(true);
  };

  const stopMusic = () => {
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.stop();
      } catch (e) { }
      previewSourceRef.current = null;
    }
    setIsPlayingMusic(false);
  };

  const toggleMusic = () => {
    if (!isRecording) return;
    if (isPlayingMusic) stopMusic();
    else playMusic();
  };

  const getSnippetBounds = () => {
    const buffer = audioBufferRef.current;
    if (snippetUrl && buffer) {
      return { start: 0, end: buffer.duration };
    }
    const start = snippetStart || 0;
    const end = snippetEnd || (buffer ? buffer.duration : start);
    return { start, end };
  };

  // Ensure preview music is off unless recording
  useEffect(() => {
    if (isOpen && step === "STUDIO" && !isRecording) {
      stopMusic();
    }
    return () => stopMusic();
  }, [isOpen, step, isRecording]);

  const setVideoRef = useCallback(
    (node: HTMLVideoElement) => {
      videoRef.current = node;
      if (node && mediaStreamRef.current) {
        node.srcObject = mediaStreamRef.current;
        node.play().catch((e) => console.warn("Autoplay blocked", e));
      }
    },
    [streamId],
  );

  // --- CAMERA ENGINE ---
  const startCamera = async () => {
    setIsStartingCamera(true);
    setCameraError(null);
    stopCamera();

    try {
      let constraints: MediaStreamConstraints = {
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: isMobile ? { facingMode: facingMode } : true,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      handleStreamSuccess(stream);
    } catch (err: any) {
      console.warn("Primary camera attempt failed:", err);
      try {
        const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
          video: isMobile ? { facingMode: facingMode } : true,
        });
        handleStreamSuccess(videoOnlyStream);
      } catch (retryErr: any) {
        console.error("All camera attempts failed:", retryErr);
        let msg = "Could not access camera.";
        if (
          retryErr.name === "NotAllowedError" ||
          retryErr.name === "PermissionDeniedError"
        ) {
          msg = "Access denied. Please check your browser permissions.";
        } else if (retryErr.name === "NotFoundError") {
          msg = "No camera device found.";
        }
        setCameraError(msg);
        setIsStartingCamera(false);
      }
    }
  };

  const handleStreamSuccess = (stream: MediaStream) => {
    mediaStreamRef.current = stream;
    setStep("STUDIO");
    setStreamId((prev) => prev + 1);
    setIsStartingCamera(false);

    // Apply initial mute state to the audio tracks immediately
    const audioTracks = stream.getAudioTracks();
    audioTracks.forEach((track) => {
      track.enabled = !isMuted;
    });
  };

  const stopCamera = () => {
    clearCountdown();
    if (autoStopTimeoutRef.current) {
      clearTimeout(autoStopTimeoutRef.current);
      autoStopTimeoutRef.current = null;
    }

    if (compositorRef.current) {
      compositorRef.current.stopPreview();
      compositorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    // Close Audio Context
    if (audioContextRef.current) {
      if (backingTrackSourceRef.current) {
        try {
          backingTrackSourceRef.current.stop();
        } catch (e) { }
        backingTrackSourceRef.current = null;
      }
      audioContextRef.current.close().catch((e) => console.warn(e));
      audioContextRef.current = null;
    }
  };

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  const toggleCamera = () => {
    setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
  };

  const cycleBeautyLevel = () => {
    setBeautyLevel((prev) => ((prev + 1) % 3) as BeautyLevel);
  };

  const cycleGridMode = () => {
    setGridMode((prev) => {
      if (prev === "off") return "center";
      if (prev === "center") return "grid";
      return "off";
    });
  };

  function clearCountdown() {
    setIsCountingDown(false);
    filmCountdownRef.current?.reset();
  }

  function beginCountdown() {
    setShowCountdownOptions(false);
    if (countdownSeconds <= 0) {
      startRecording();
      return;
    }

    setIsCountingDown(true);
  }

  function handleRecordPress() {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (isCountingDown) {
      clearCountdown();
      return;
    }
    beginCountdown();
  }

  // --- RECORDING LOGIC ---
  const startRecording = async () => {
    if (!mediaStreamRef.current) return;

    // Stop monitor playback before starting recording mixing
    stopMusic();

    // --- AUDIO MIXING SETUP ---
    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;

    // Reuse existing context if available to save resources/permissions
    let audioCtx = audioContextRef.current;
    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;
    }

    // Ensure context is running
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    // 1. Create Destinations
    const destinationStream = audioCtx.createMediaStreamDestination(); // Goes to Recorder
    const speakers = audioCtx.destination; // Goes to Speakers (so user hears music)

    // 2. Create Mixer (Master Recording Bus)
    const recordingMix = audioCtx.createGain();
    recordingMix.connect(destinationStream);

    // 3. Setup Music (Channel 1)
    if (audioBufferRef.current) {
      try {
        const musicSource = audioCtx.createBufferSource();
        musicSource.buffer = audioBufferRef.current;

        // Route to Recording
        musicSource.connect(recordingMix);

        // Route to Speakers (Monitoring)
        musicSource.connect(speakers);

        backingTrackSourceRef.current = musicSource;
      } catch (e) {
        console.warn("Audio mixing setup failed", e);
      }
    }

    // 4. Setup Microphone (Channel 2)
    const micTracks = mediaStreamRef.current.getAudioTracks();
    if (micTracks.length > 0) {
      const micStream = new MediaStream(micTracks);
      const micSource = audioCtx.createMediaStreamSource(micStream);
      const micGain = audioCtx.createGain();

      // Apply Mute State via Gain
      micGain.gain.value = isMuted ? 0 : 1.0;

      micSource.connect(micGain);
      micGain.connect(recordingMix);
    }

    chunksRef.current = [];
    try {
      const types = [
        "video/webm;codecs=vp9",
        "video/webm",
        "video/mp4",
        "video/mp4;codecs=avc1",
      ];
      const mimeType =
        types.find((t) => MediaRecorder.isTypeSupported(t)) || "";

      // Grab the mixed audio track from our virtual destination
      const mixedAudioTrack = destinationStream.stream.getAudioTracks()[0];
      const videoTrack = mediaStreamRef.current.getVideoTracks()[0];

      const combinedStream = new MediaStream(
        [
          videoTrack,
          mixedAudioTrack, // This track contains Music + (Muted or Unmuted) Mic
        ].filter(Boolean),
      );

      const options: MediaRecorderOptions = {
        mimeType: mimeType || undefined,
        videoBitsPerSecond: 1500000, // 1.5 Mbps
        audioBitsPerSecond: 128000, // 128 kbps
      };

      const recorder = new MediaRecorder(combinedStream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: mimeType || "video/webm",
        });
        const ext = mimeType.includes("mp4") ? "mp4" : "webm";
        const file = new File([blob], `recording.${ext}`, {
          type: mimeType || "video/webm",
        });

        setVideoFile(file);
        stopCamera();
        setStep("PREVIEW");
      };

      // Start Recorder
      recorder.start(200);
      setIsRecording(true);
      isRecordingRef.current = true;
      setRecordingTime(0);

      // Start Music (Synced)
      if (backingTrackSourceRef.current && audioBufferRef.current) {
        const { start, end } = getSnippetBounds();
        const duration = end - start;
        backingTrackSourceRef.current.start(
          audioCtx.currentTime,
          start,
          duration > 0 ? duration : undefined,
        );
        setIsPlayingMusic(true);
      }

      timerIntervalRef.current = window.setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      const { start, end } = getSnippetBounds();
      const durationMs = (end - start) * 1000;
      if (durationMs > 0) {
        autoStopTimeoutRef.current = window.setTimeout(() => {
          stopRecording();
        }, durationMs);
      }
    } catch (error) {
      console.error("Recorder error:", error);
      alert("Recording failed. Please try again.");
    }
  };

  const stopRecording = () => {
    clearCountdown();
    if (autoStopTimeoutRef.current) {
      clearTimeout(autoStopTimeoutRef.current);
      autoStopTimeoutRef.current = null;
    }

    if (mediaRecorderRef.current && isRecordingRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      isRecordingRef.current = false;

      // Stop the backing track
      if (backingTrackSourceRef.current) {
        try {
          backingTrackSourceRef.current.stop();
        } catch (e) { }
      }
      setIsPlayingMusic(false);

      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }
  };

  const handleNativeFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setVideoFile(e.target.files[0]);
      setStep("PREVIEW");
    }
  };

  // --- PREVIEW ---
  useEffect(() => {
    if (videoFile) {
      const url = URL.createObjectURL(videoFile);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setPreviewUrl(null);
    }
  }, [videoFile]);

  // --- TEXT STICKER ---
  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));
  const lerp = (start: number, end: number, amount: number) =>
    start + (end - start) * amount;

  const setTrackedStickerFallback = useCallback(() => {
    const { width, height } = overlaySizeRef.current;
    if (!width || !height) return;
    const fallbackSize = clamp(Math.min(width, height) * 0.18, 48, 140);
    const fallbackX = width * 0.5;
    const fallbackY = height * 0.18;
    const state = trackedStickerRef.current;
    state.targetX = fallbackX;
    state.targetY = fallbackY;
    state.targetSize = fallbackSize;
    if (!state.visible) {
      state.currentX = fallbackX;
      state.currentY = fallbackY;
      state.currentSize = fallbackSize;
    }
    state.visible = true;
  }, []);

  const updateTrackedStickerFromLandmarks = useCallback(
    (landmarks: { x: number; y: number }[]) => {
      const { width, height } = overlaySizeRef.current;
      if (!width || !height) return;
      const forehead = landmarks[10] || landmarks[9];
      const left = landmarks[234];
      const right = landmarks[454];
      if (!forehead || !left || !right) return;

      const faceWidth = Math.hypot(
        (right.x - left.x) * width,
        (right.y - left.y) * height,
      );
      const size = clamp(faceWidth * 1.1, 48, 180);
      let x = forehead.x * width;
      let y = forehead.y * height - size * 0.4;

      x = clamp(x, size * 0.5, width - size * 0.5);
      y = clamp(y, size * 0.5, height - size * 0.5);

      const state = trackedStickerRef.current;
      state.targetX = x;
      state.targetY = y;
      state.targetSize = size;
      state.visible = true;
      trackingLastSuccessRef.current = performance.now();
    },
    [],
  );

  const drawStickerOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = overlaySizeRef.current;
    ctx.clearRect(0, 0, width, height);

    if (stickerText.trim()) {
      ctx.save();
      ctx.font = `800 ${stickerSize}px "Arial Black", Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.lineWidth = Math.max(2, stickerSize * 0.08);
      ctx.fillStyle = "#ffffff";

      const x = (stickerPosition.x / 100) * width;
      const y = (stickerPosition.y / 100) * height;

      ctx.strokeText(stickerText, x, y);
      ctx.fillText(stickerText, x, y);
      ctx.restore();
    }

    if (emojiSticker) {
      ctx.save();
      ctx.font = `${emojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const x = (emojiPosition.x / 100) * width;
      const y = (emojiPosition.y / 100) * height;

      ctx.fillText(emojiSticker, x, y);
      ctx.restore();
    }

    if (isTrackedStickerOn && trackedStickerRef.current.visible) {
      ctx.save();
      const { currentX, currentY, currentSize } = trackedStickerRef.current;
      ctx.font = `${currentSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(trackedStickerEmoji, currentX, currentY);
      ctx.restore();
    }
  }, [
    stickerPosition.x,
    stickerPosition.y,
    stickerSize,
    stickerText,
    emojiSticker,
    emojiPosition.x,
    emojiPosition.y,
    emojiSize,
    isTrackedStickerOn,
    trackedStickerEmoji,
  ]);

  const resizeOverlayCanvas = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const container = overlayContainerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    overlaySizeRef.current = {
      width: rect.width,
      height: rect.height,
      dpr,
    };
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (isTrackedStickerOn) {
      setTrackedStickerFallback();
    }
    drawStickerOverlay();
  }, [drawStickerOverlay, isTrackedStickerOn, setTrackedStickerFallback]);

  useEffect(() => {
    if (step !== "PREVIEW") return;
    const container = overlayContainerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => resizeOverlayCanvas());
    observer.observe(container);
    resizeOverlayCanvas();
    return () => observer.disconnect();
  }, [resizeOverlayCanvas, step, streamId, previewUrl]);

  useEffect(() => {
    if (step !== "PREVIEW") return;
    drawStickerOverlay();
  }, [drawStickerOverlay, step]);

  useEffect(() => {
    if (!isTrackedStickerOn || step !== "PREVIEW") return;
    setTrackedStickerFallback();
    drawStickerOverlay();
  }, [drawStickerOverlay, isTrackedStickerOn, setTrackedStickerFallback, step]);

  useEffect(() => {
    return () => {
      if (trackingRafRef.current) {
        cancelAnimationFrame(trackingRafRef.current);
        trackingRafRef.current = null;
      }
      if (faceMeshRef.current) {
        faceMeshRef.current.close();
        faceMeshRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isTrackedStickerOn || step !== "PREVIEW") {
      if (trackingRafRef.current) {
        cancelAnimationFrame(trackingRafRef.current);
        trackingRafRef.current = null;
      }
      if (!isTrackedStickerOn) {
        trackedStickerRef.current.visible = false;
        drawStickerOverlay();
      }
      return;
    }

    trackingFrameRef.current = 0;
    trackingLastSuccessRef.current = 0;
    trackingPoorUntilRef.current = 0;

    if (!faceMeshRef.current) {
      const mesh = new FaceMesh({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });
      mesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      mesh.onResults((results: any) => {
        const landmarks = results?.multiFaceLandmarks?.[0];
        if (Array.isArray(landmarks)) {
          updateTrackedStickerFromLandmarks(landmarks);
        }
      });
      faceMeshRef.current = mesh;
    }

    const renderLoop = () => {
      if (!isTrackedStickerOn || step !== "PREVIEW") {
        trackingRafRef.current = null;
        return;
      }

      const now = performance.now();
      const video = previewVideoRef.current;
      const hasRecentFace = now - trackingLastSuccessRef.current < 1500;
      const isPoor = trackingPoorUntilRef.current > now;

      if (!hasRecentFace || isPoor) {
        setTrackedStickerFallback();
      }

      const state = trackedStickerRef.current;
      if (state.visible) {
        const lerpAmount = 0.18;
        state.currentX = lerp(state.currentX, state.targetX, lerpAmount);
        state.currentY = lerp(state.currentY, state.targetY, lerpAmount);
        state.currentSize = lerp(state.currentSize, state.targetSize, 0.2);
      }

      drawStickerOverlay();

      trackingFrameRef.current += 1;
      const shouldDetect = trackingFrameRef.current % 4 === 0;
      if (
        shouldDetect &&
        !trackingBusyRef.current &&
        video &&
        video.readyState >= 2
      ) {
        trackingBusyRef.current = true;
        const start = performance.now();
        faceMeshRef.current
          ?.send({ image: video })
          .then(() => {
            const duration = performance.now() - start;
            if (duration > 220) {
              trackingPoorUntilRef.current = performance.now() + 1200;
            }
          })
          .catch(() => {
            trackingPoorUntilRef.current = performance.now() + 1200;
          })
          .finally(() => {
            trackingBusyRef.current = false;
          });
      }

      trackingRafRef.current = requestAnimationFrame(renderLoop);
    };

    if (!trackingRafRef.current) {
      trackingRafRef.current = requestAnimationFrame(renderLoop);
    }

    return () => {
      if (trackingRafRef.current) {
        cancelAnimationFrame(trackingRafRef.current);
        trackingRafRef.current = null;
      }
    };
  }, [
    drawStickerOverlay,
    isTrackedStickerOn,
    setTrackedStickerFallback,
    step,
    updateTrackedStickerFromLandmarks,
  ]);

  // useEffect(() => {
  //   if (step !== "PREVIEW") {
  //     setShowTextTools(false);
  //     setDraggingSticker(null);
  //   } else {
  //     setShowTextTools(true);
  //   }
  // }, [step]);

  const getPointerPosition = (
    e: React.MouseEvent | React.TouchEvent,
  ): { clientX: number; clientY: number } | null => {
    if ("touches" in e) {
      if (!e.touches[0]) return null;
      return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
    }
    return {
      clientX: (e as React.MouseEvent).clientX,
      clientY: (e as React.MouseEvent).clientY,
    };
  };

  const isPointerOnTextSticker = (clientX: number, clientY: number) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || !stickerText.trim()) return false;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;
    ctx.save();
    ctx.font = `800 ${stickerSize}px "Arial Black", Impact, sans-serif`;
    const metrics = ctx.measureText(stickerText);
    const textWidth = metrics.width;
    const textHeight = stickerSize;
    const { width, height } = overlaySizeRef.current;
    const x = (stickerPosition.x / 100) * width;
    const y = (stickerPosition.y / 100) * height;
    ctx.restore();

    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return (
      localX >= x - textWidth / 2 &&
      localX <= x + textWidth / 2 &&
      localY >= y - textHeight / 2 &&
      localY <= y + textHeight / 2
    );
  };

  const isPointerOnEmojiSticker = (clientX: number, clientY: number) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || !emojiSticker) return false;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;
    ctx.save();
    ctx.font = `${emojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    const metrics = ctx.measureText(emojiSticker);
    const emojiWidth = metrics.width;
    const emojiHeight = emojiSize;
    const { width, height } = overlaySizeRef.current;
    const x = (emojiPosition.x / 100) * width;
    const y = (emojiPosition.y / 100) * height;
    ctx.restore();

    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return (
      localX >= x - emojiWidth / 2 &&
      localX <= x + emojiWidth / 2 &&
      localY >= y - emojiHeight / 2 &&
      localY <= y + emojiHeight / 2
    );
  };

  const updateTextStickerPosition = (clientX: number, clientY: number) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    setStickerPosition({
      x: clamp(x, 0, 100),
      y: clamp(y, 0, 100),
    });
  };

  const updateEmojiStickerPosition = (clientX: number, clientY: number) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    setEmojiPosition({
      x: clamp(x, 0, 100),
      y: clamp(y, 0, 100),
    });
  };

  const updateStickerPanelPosition = (clientX: number, clientY: number) => {
    const container = overlayContainerRef.current;
    const panel = stickerPanelRef.current;
    if (!container || !panel) return;
    const rect = container.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const pointerX = ((clientX - rect.left) / rect.width) * 100;
    const pointerY = ((clientY - rect.top) / rect.height) * 100;
    const minX = (panelRect.width / 2 / rect.width) * 100;
    const maxX = 100 - minX;
    const minY = (panelRect.height / 2 / rect.height) * 100;
    const maxY = 100 - minY;
    const x = pointerX + stickerPanelDragOffsetRef.current.x;
    const y = pointerY + stickerPanelDragOffsetRef.current.y;
    setStickerPanelPosition({
      x: clamp(x, minX, maxX),
      y: clamp(y, minY, maxY),
    });
  };

  const handleStickerPanelDragStart = (
    e:
      | React.MouseEvent<HTMLDivElement>
      | React.TouchEvent<HTMLDivElement>,
  ) => {
    const pointer = getPointerPosition(e);
    if (!pointer) return;
    const container = overlayContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pointerX = ((pointer.clientX - rect.left) / rect.width) * 100;
    const pointerY = ((pointer.clientY - rect.top) / rect.height) * 100;
    stickerPanelDragOffsetRef.current = {
      x: stickerPanelPosition.x - pointerX,
      y: stickerPanelPosition.y - pointerY,
    };
    e.preventDefault();
    setIsDraggingStickerPanel(true);
  };

  useEffect(() => {
    if (!isDraggingStickerPanel) return;
    const handleMove = (event: MouseEvent | TouchEvent) => {
      let clientX = 0;
      let clientY = 0;
      if ("touches" in event) {
        if (!event.touches[0]) return;
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
      } else {
        clientX = event.clientX;
        clientY = event.clientY;
      }
      updateStickerPanelPosition(clientX, clientY);
    };
    const handleUp = () => setIsDraggingStickerPanel(false);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("touchmove", handleMove, { passive: false });
    window.addEventListener("touchend", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleUp);
    };
  }, [isDraggingStickerPanel]);

  const handleStickerDragStart = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
  ) => {
    const pointer = getPointerPosition(e);
    if (!pointer) return;
    const isOnEmoji = isPointerOnEmojiSticker(
      pointer.clientX,
      pointer.clientY,
    );
    const isOnText = isPointerOnTextSticker(
      pointer.clientX,
      pointer.clientY,
    );
    if (!isOnEmoji && !isOnText) return;
    e.preventDefault();
    setDraggingSticker(isOnEmoji ? "emoji" : "text");
  };

  const handleStickerDragMove = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
  ) => {
    if (!draggingSticker) return;
    const pointer = getPointerPosition(e);
    if (!pointer) return;
    e.preventDefault();
    if (draggingSticker === "emoji") {
      updateEmojiStickerPosition(pointer.clientX, pointer.clientY);
    } else {
      updateTextStickerPosition(pointer.clientX, pointer.clientY);
    }
  };

  const handleStickerDragEnd = () => {
    setDraggingSticker(null);
  };

  const handleFinalSubmit = () => {
    if (!videoFile) return;
    const burnStickerToVideo = async () => {
      const previewVideo = previewVideoRef.current;
      if (!previewVideo) return videoFile;
      if (!stickerText.trim() && !emojiSticker && !isTrackedStickerOn)
        return videoFile;

      const types = [
        "video/webm;codecs=vp9",
        "video/webm",
        "video/mp4",
        "video/mp4;codecs=avc1",
      ];
      const mimeType =
        types.find((t) => MediaRecorder.isTypeSupported(t)) || "video/webm";

      if (previewVideo.readyState < 2) {
        await new Promise<void>((resolve) => {
          previewVideo.addEventListener(
            "loadeddata",
            () => resolve(),
            { once: true },
          );
        });
      }

      const overlayCanvas = overlayCanvasRef.current;
      const exportWidth =
        overlayCanvas?.width || previewVideo.videoWidth || 720;
      const exportHeight =
        overlayCanvas?.height || previewVideo.videoHeight || 1280;

      const compositor = createCanvasCompositedRecorder({
        video: previewVideo,
        overlayCanvas,
        width: exportWidth,
        height: exportHeight,
        fps: 30,
        background: "#000",
      });
      compositorRef.current = compositor;
      compositor.startPreview();

      const audioStream = previewVideo.captureStream?.() as MediaStream | undefined;
      const audioTrack = audioStream?.getAudioTracks()[0] || null;
      const videoTrack = compositor.stream.getVideoTracks()[0];
      const combinedStream = new MediaStream(
        [videoTrack, audioTrack].filter(Boolean) as MediaStreamTrack[],
      );

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType: mimeType || undefined,
      });

      const wasLooping = previewVideo.loop;
      previewVideo.loop = false;
      previewVideo.currentTime = 0;

      await new Promise<void>((resolve, reject) => {
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunks.push(event.data);
          }
        };
        recorder.onerror = () => reject(new Error("Sticker render failed."));
        recorder.onstop = () => resolve();
        previewVideo.onended = () => recorder.stop();

        recorder.start(250);
        previewVideo.play().catch(() => {
          recorder.stop();
          reject(new Error("Unable to play preview video."));
        });
      });

      previewVideo.loop = wasLooping;
      previewVideo.currentTime = 0;
      previewVideo.play().catch(() => null);

      compositor.stopPreview();
      compositorRef.current = null;

      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      return new File([blob], `recording.${ext}`, { type: mimeType });
    };

    setIsSubmitting(true);
    burnStickerToVideo()
      .then((finalFile) => {
        setIsSubmitting(false);
        setStep("SUCCESS");
        setTimeout(() => {
          onSubmit(finalFile);
          onClose();
          
          // Reset Studio State
          setStickerText("");
          setStickerSize(42);
          setStickerPosition({ x: 50, y: 50 });
          setEmojiSticker(null);
          setIsPlayingMusic(false);
        }, 2000);
      })
      .catch((error) => {
        console.error(error);
        setIsSubmitting(false);
        alert("Failed to render sticker. Please try again.");
      });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handlePreviewPointerDown = (
    event:
      | React.MouseEvent<HTMLDivElement>
      | React.TouchEvent<HTMLDivElement>,
  ) => {
    if (!showTextTools && !showEmojiTools) return;
    const target = event.target as Node;
    if (stickerPanelRef.current && !stickerPanelRef.current.contains(target)) {
      setShowTextTools(false);
      setShowEmojiTools(false);
    }
  };

  const handleRetake = () => {
    // Return to studio immediately and reset preview state
    setStep("STUDIO");
    chunksRef.current = [];
    setVideoFile(null);
    setShowTextTools(false);
    setShowEmojiTools(false);
    setDraggingSticker(null);

    if (previewVideoRef.current) {
      previewVideoRef.current.pause();
      previewVideoRef.current.currentTime = 0;
    }

    startCamera();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-0 md:p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();

          // Reset Studio State
          setStickerText("");
          setStickerSize(42);
          setStickerPosition({ x: 50, y: 50 });
          setEmojiSticker(null);
          setIsPlayingMusic(false);
        }
      }}
    >
      <div className="bg-black w-full h-full md:h-auto md:max-h-[90vh] md:aspect-[9/16] md:w-auto md:rounded-2xl max-w-md overflow-hidden shadow-2xl flex flex-col relative">
        {isMobile && (
          <input
            type="file"
            accept="video/*"
            ref={nativeInputRef}
            className="hidden"
            onChange={handleNativeFileSelect}
          />
        )}

        {/* Toast for Audio Errors */}
        {showAudioToast && (
          <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-50 w-3/4 max-w-xs animate-in fade-in slide-in-from-top-4">
            <div className="bg-slate-800/90 backdrop-blur border border-red-500/30 text-white text-xs px-4 py-3 rounded-lg shadow-xl text-center">
              <p className="font-semibold text-red-300 mb-1">
                Snippet unavailable
              </p>
              <p className="opacity-80">
                Recording will continue without music.
              </p>
            </div>
          </div>
        )}

        <div className="flex-1 relative bg-[#111119] flex flex-col h-full">
          {/* --- STEP 1: PERMISSION --- */}
          {step === "PERMISSION" && (
            <PermissionStep
              cameraError={cameraError}
              isStartingCamera={isStartingCamera}
              isMobile={isMobile}
              onClose={onClose}
              onStartCamera={startCamera}
              onOpenDeviceCamera={() => nativeInputRef.current?.click()}
            />
          )}

          {/* --- STEP 2: STUDIO --- */}
          {step === "STUDIO" && (
            <StudioStep
              isRecording={isRecording}
              recordingTime={recordingTime}
              formatTime={formatTime}
              onClose={onClose}
              onStopCamera={stopCamera}
              setVideoRef={setVideoRef}
              streamId={streamId}
              facingMode={facingMode}
              isMobile={isMobile}
              getBeautifyClass={getBeautifyClass}
              getFilterStyle={getFilterStyle}
              activeFilter={activeFilter}
              onSetActiveFilter={setActiveFilter}
              filmCountdownRef={filmCountdownRef}
              countdownSeconds={countdownSeconds}
              isCountingDown={isCountingDown}
              onCountdownComplete={() => {
                setIsCountingDown(false);
                if (mediaStreamRef.current) startRecording();
              }}
              gridMode={gridMode}
              isMuted={isMuted}
              onToggleMute={toggleMute}
              onToggleCamera={toggleCamera}
              isPlayingMusic={isPlayingMusic}
              onToggleMusic={toggleMusic}
              isBeautifyOn={isBeautifyOn}
              onCycleBeautyLevel={cycleBeautyLevel}
              campaignTitle={campaignTitle}
              onCycleGridMode={cycleGridMode}
              onRecordPress={handleRecordPress}
              isAudioLoaded={isAudioLoaded}
              audioError={audioError}
              loadingProgress={loadingProgress}
              onRetryAudio={loadAudio}
              showCountdownOptions={showCountdownOptions}
              onToggleCountdownOptions={() =>
                setShowCountdownOptions((prev) => !prev)
              }
              countdownMenuRef={countdownMenuRef}
              onSetCountdownSeconds={setCountdownSeconds}
            />
          )}

          {/* --- STEP 3: PREVIEW --- */}
          {step === "PREVIEW" && (
            <PreviewStep
              previewUrl={previewUrl}
              activeFilter={activeFilter}
              getFilterStyle={getFilterStyle}
              volume={volume}
              onVolumeChange={setVolume}
              showVolumeControl={showVolumeControl}
              onToggleVolumeControl={() =>
                setShowVolumeControl((prev) => !prev)
              }
              showTextTools={showTextTools}
              showEmojiTools={showEmojiTools}
              onToggleTextTools={() => {
                setShowTextTools((prev) => !prev);
                setShowEmojiTools(false);
              }}
              onToggleEmojiTools={() => {
                setShowEmojiTools((prev) => !prev);
                setShowTextTools(false);
              }}
              showFilters={showFilters}
              onToggleFilters={() => setShowFilters((prev) => !prev)}
              overlayContainerRef={overlayContainerRef}
              overlayCanvasRef={overlayCanvasRef}
              previewVideoRef={previewVideoRef}
              onStickerDragStart={handleStickerDragStart}
              onStickerDragMove={handleStickerDragMove}
              onStickerDragEnd={handleStickerDragEnd}
              stickerText={stickerText}
              emojiSticker={emojiSticker}
              stickerPanelRef={stickerPanelRef}
              stickerPanelPosition={stickerPanelPosition}
              onStickerPanelDragStart={handleStickerPanelDragStart}
              onStickerTextChange={setStickerText}
              stickerSize={stickerSize}
              onStickerSizeChange={setStickerSize}
              emojiOptions={emojiOptions}
              onToggleEmoji={(emoji) =>
                setEmojiSticker((prev) => (prev === emoji ? null : emoji))
              }
              emojiSize={emojiSize}
              onEmojiSizeChange={setEmojiSize}
              isTrackedStickerOn={isTrackedStickerOn}
              onToggleTrackedSticker={() =>
                setIsTrackedStickerOn((prev) => !prev)
              }
              onRequestCloseTextTools={handlePreviewPointerDown}
              onSetActiveFilter={setActiveFilter}
              onRetake={handleRetake}
              isSubmitting={isSubmitting}
              onSubmit={handleFinalSubmit}
            />
          )}

          {/* --- STEP 4: SUCCESS --- */}
          {step === "SUCCESS" && <SuccessStep />}
        </div>
      </div>
    </div>
  );
};

export default SubmitVideoModal;
