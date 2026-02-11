export interface CanvasCompositorOptions {
  video: HTMLVideoElement;
  overlayCanvas?: HTMLCanvasElement | null;
  width: number;
  height: number;
  fps?: number;
  mimeType?: string;
  background?: string;
}

export interface CanvasCompositedRecorder {
  canvas: HTMLCanvasElement;
  stream: MediaStream;
  startPreview: () => void;
  startRecording: () => void;
  stopRecording: () => Promise<Blob>;
  stopPreview: () => void;
}

const pickMimeType = (preferred?: string) => {
  if (preferred && MediaRecorder.isTypeSupported(preferred)) {
    return preferred;
  }
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
};

const drawCover = (
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
) => {
  const vw = Math.max(1, sourceWidth || width);
  const vh = Math.max(1, sourceHeight || height);
  const scale = Math.max(width / vw, height / vh);
  const sw = vw * scale;
  const sh = vh * scale;
  const sx = (width - sw) / 2;
  const sy = (height - sh) / 2;
  ctx.drawImage(source, sx, sy, sw, sh);
};

export const createCanvasCompositedRecorder = (
  options: CanvasCompositorOptions,
): CanvasCompositedRecorder => {
  const { video, overlayCanvas, width, height, fps = 30, background } = options;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(width));
  canvas.height = Math.max(1, Math.floor(height));
  const ctx = canvas.getContext("2d", { alpha: false });

  const stream = canvas.captureStream(fps);
  const mimeType = pickMimeType(options.mimeType);

  let recorder: MediaRecorder | null = null;
  let rafId: number | null = null;
  let running = false;
  let chunks: Blob[] = [];

  const drawFrame = () => {
    if (!ctx || !running) return;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    if (video.readyState >= 2) {
      drawCover(
        ctx,
        video,
        video.videoWidth || canvas.width,
        video.videoHeight || canvas.height,
        canvas.width,
        canvas.height,
      );
    }

    if (overlayCanvas) {
      drawCover(
        ctx,
        overlayCanvas,
        overlayCanvas.width || canvas.width,
        overlayCanvas.height || canvas.height,
        canvas.width,
        canvas.height,
      );
    }

    rafId = requestAnimationFrame(drawFrame);
  };

  const startPreview = () => {
    if (running) return;
    running = true;
    rafId = requestAnimationFrame(drawFrame);
  };

  const startRecording = () => {
    if (recorder) return;
    if (!running) {
      running = true;
      rafId = requestAnimationFrame(drawFrame);
    }
    chunks = [];
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };
    recorder.start(1000);
  };

  const stopPreview = () => {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const stopRecording = () =>
    new Promise<Blob>((resolve) => {
      if (!recorder) {
        stopPreview();
        resolve(new Blob());
        return;
      }

      const finalize = () => {
        stopPreview();
        const type = recorder?.mimeType || mimeType || "video/webm";
        recorder = null;
        resolve(new Blob(chunks, { type }));
      };

      recorder.addEventListener("stop", finalize, { once: true });
      recorder.stop();
    });

  return {
    canvas,
    stream,
    startPreview,
    startRecording,
    stopRecording,
    stopPreview,
  };
};
