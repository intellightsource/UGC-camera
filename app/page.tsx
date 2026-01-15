"use client";

import { useState } from "react";
import UGCCamera, { type SaveMetadata } from "../components/UGCCamera";

export default function Page() {
  const [lastSave, setLastSave] = useState<{
    name: string;
    size: number;
    metadata: SaveMetadata;
  } | null>(null);

  return (
    <main className="page">
      <div className="page__header">
        <h1>UGC Camera Module</h1>
        <p>Mobile-first, vertical capture with a lightweight UI.</p>
      </div>

      <div className="page__camera">
        <UGCCamera
          maxDurationSec={60}
          reviewOnStop={false}
          mirrorUserPreview={false}
          recordWithFilters
          onSave={(file, metadata) => {
            setLastSave({ name: file.name, size: file.size, metadata });
          }}
          onError={(code, message) => {
            console.error("UGC Camera error", code, message);
          }}
        />
      </div>

      <div className="page__meta">
        <h2>Last capture</h2>
        {lastSave ? (
          <ul>
            <li>File: {lastSave.name}</li>
            <li>Size: {(lastSave.size / (1024 * 1024)).toFixed(2)} MB</li>
            <li>Duration: {(lastSave.metadata.durationMs / 1000).toFixed(1)}s</li>
            <li>
              Dimensions: {lastSave.metadata.width}x{lastSave.metadata.height}
            </li>
            <li>Type: {lastSave.metadata.mimeType}</li>
            <li>Facing: {lastSave.metadata.cameraFacing}</li>
          </ul>
        ) : (
          <p>No recordings yet.</p>
        )}
      </div>
    </main>
  );
}
