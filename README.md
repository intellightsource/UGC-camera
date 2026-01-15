# UGC Camera Module (MVP)

A lightweight, mobile-first camera module for vertical 9:16 recording in Next.js (App Router). Includes preview, optional countdown, recording, review, and callbacks for saving.

## Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Usage

```tsx
import UGCCamera from "./components/UGCCamera";

<UGCCamera
  reviewOnStop={false}
  mirrorUserPreview={false}
  recordWithFilters
  onSave={(file, metadata) => {
    console.log(file, metadata);
  }}
  onError={(code, message) => {
    console.error(code, message);
  }}
/>
```

## Supported browsers (best effort)

- iOS Safari 17+ (MediaRecorder support required)
- Android Chrome (latest)
- Desktop Chrome, Edge, Firefox (latest)

## Known limitations / quirks

- iOS Safari only recently added MediaRecorder and may still fail on some devices or OS versions.
- Some browsers ignore `facingMode` or `aspectRatio` constraints; the UI still prefers vertical framing.
- When `reviewOnStop` is `false`, recordings are auto-saved and the preview resets immediately.
- When `recordWithFilters` is enabled, recording is captured from a canvas stream and includes the active filter.
- Video dimensions are best-effort and pulled from track settings when available.

## MIME type selection

The component checks `MediaRecorder.isTypeSupported` and attempts candidates in order:

1. `video/mp4;codecs=avc1` (preferred when supported, especially iOS)
2. `video/webm;codecs=vp9,opus`
3. `video/webm;codecs=vp8,opus`
4. `video/webm`

If `MediaRecorder` is missing, recording is disabled with a clear message.
