import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

export interface FilmCountdownHandle {
  start: () => void;
  reset: () => void;
}

interface FilmCountdownProps {
  seconds?: number;
  isActive?: boolean;
  onComplete?: () => void;
  className?: string;
  onCanvas?: (canvas: HTMLCanvasElement | null) => void;
}

const FilmCountdown = forwardRef<FilmCountdownHandle, FilmCountdownProps>(
  (
    { seconds = 10, isActive = false, onComplete, className, onCanvas },
    ref,
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rafRef = useRef<number | null>(null);
    const startTimeRef = useRef<number>(0);
    const durationRef = useRef<number>(seconds * 1000);
    const runningRef = useRef(false);
    const visibleRef = useRef(false);
    const noiseCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const lastNoiseUpdateRef = useRef(0);
    const lastSecondRef = useRef<number | null>(null);
    const scratchesRef = useRef<
      { x: number; y: number; len: number; angle: number; alpha: number }[]
    >([]);
    const [isVisible, setIsVisible] = useState(false);

    const stopLoop = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      runningRef.current = false;
    };

    const reset = () => {
      stopLoop();
      visibleRef.current = false;
      setIsVisible(false);
      startTimeRef.current = 0;
      lastSecondRef.current = null;
    };

    const start = () => {
      if (runningRef.current) return;
      durationRef.current = Math.max(1, seconds) * 1000;
      startTimeRef.current = performance.now();
      runningRef.current = true;
      visibleRef.current = true;
      setIsVisible(true);
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    useImperativeHandle(
      ref,
      () => ({
        start,
        reset,
      }),
      [seconds],
    );

    useEffect(() => {
      durationRef.current = Math.max(1, seconds) * 1000;
    }, [seconds]);

    useEffect(() => {
      if (isActive) {
        start();
      } else if (!isActive && visibleRef.current) {
        reset();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isActive]);

    useEffect(() => {
      return () => stopLoop();
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      onCanvas?.(canvas);
      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };

      const observer = new ResizeObserver(() => resize());
      observer.observe(canvas);
      resize();

      return () => {
        observer.disconnect();
        onCanvas?.(null);
      };
    }, [onCanvas]);

    const updateNoise = (ctx: CanvasRenderingContext2D) => {
      if (!noiseCanvasRef.current) {
        noiseCanvasRef.current = document.createElement("canvas");
        noiseCanvasRef.current.width = 128;
        noiseCanvasRef.current.height = 128;
      }

      const noiseCanvas = noiseCanvasRef.current;
      const nctx = noiseCanvas.getContext("2d");
      if (!nctx) return;

      const imageData = nctx.createImageData(
        noiseCanvas.width,
        noiseCanvas.height,
      );
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.random() * 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      nctx.putImageData(imageData, 0, 0);

      const pattern = ctx.createPattern(noiseCanvas, "repeat");
      return pattern;
    };

    const updateScratches = (width: number, height: number) => {
      const count = 2 + Math.floor(Math.random() * 3);
      const scratches: {
        x: number;
        y: number;
        len: number;
        angle: number;
        alpha: number;
      }[] = [];
      for (let i = 0; i < count; i += 1) {
        scratches.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: height * (0.4 + Math.random() * 0.4),
          angle: (Math.random() * Math.PI) / 24,
          alpha: 0.08 + Math.random() * 0.12,
        });
      }
      scratchesRef.current = scratches;
    };

    const drawFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (!runningRef.current) return;

      const elapsed = now - startTimeRef.current;
      if (elapsed >= durationRef.current) {
        stopLoop();
        visibleRef.current = false;
        setIsVisible(false);
        onComplete?.();
        return;
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      ctx.clearRect(0, 0, width, height);

      const base = 175 + Math.random() * 12;
      ctx.fillStyle = `rgb(${base}, ${base}, ${base})`;
      ctx.fillRect(0, 0, width, height);

      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.2,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.7,
      );
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(0,0,0,0.25)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const radius = Math.min(width, height) * 0.32;
      ctx.strokeStyle = "rgba(245,245,245,0.85)";
      ctx.lineWidth = Math.max(2, radius * 0.04);
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = Math.max(1, radius * 0.015);
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();

      const remaining = Math.max(
        1,
        Math.ceil((durationRef.current - elapsed) / 1000),
      );
      const progress = (elapsed % 1000) / 1000;
      const wedgeStart = -Math.PI / 2 + progress * Math.PI * 2;
      const wedgeSpan = Math.PI / 3;
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.moveTo(width / 2, height / 2);
      ctx.arc(
        width / 2,
        height / 2,
        radius,
        wedgeStart,
        wedgeStart + wedgeSpan,
      );
      ctx.closePath();
      ctx.fill();

      if (lastSecondRef.current !== remaining) {
        lastSecondRef.current = remaining;
        updateScratches(width, height);
      }

      ctx.fillStyle = "rgba(15,15,15,0.9)";
      ctx.font = `700 ${radius * 1.1}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(remaining), width / 2, height / 2);

      const scratches = scratchesRef.current;
      if (scratches.length > 0) {
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 1;
        scratches.forEach((scratch) => {
          ctx.save();
          ctx.globalAlpha = scratch.alpha;
          ctx.translate(scratch.x, scratch.y);
          ctx.rotate(scratch.angle);
          ctx.beginPath();
          ctx.moveTo(0, -scratch.len / 2);
          ctx.lineTo(0, scratch.len / 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      if (now - lastNoiseUpdateRef.current > 70) {
        const pattern = updateNoise(ctx);
        if (pattern) {
          ctx.save();
          ctx.globalAlpha = 0.09 + Math.random() * 0.04;
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
        lastNoiseUpdateRef.current = now;
      } else if (noiseCanvasRef.current) {
        const pattern = ctx.createPattern(noiseCanvasRef.current, "repeat");
        if (pattern) {
          ctx.save();
          ctx.globalAlpha = 0.06 + Math.random() * 0.03;
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      }

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    return (
      <div
        className={className}
        style={{
          position: "absolute",
          inset: 0,
          display: isVisible ? "block" : "none",
          pointerEvents: "none",
          zIndex: 50,
        }}
        aria-hidden
      >
        <canvas
          ref={canvasRef}
          style={{
            width: "100%",
            height: "100%",
            display: "block",
            opacity: 0.95,
            willChange: "opacity",
          }}
        />
      </div>
    );
  },
);

FilmCountdown.displayName = "FilmCountdown";

export default FilmCountdown;
