import React from "react";
import { ICONS } from "../../../constants";

interface PermissionStepProps {
  cameraError: string | null;
  isStartingCamera: boolean;
  isMobile: boolean;
  onClose: () => void;
  onStartCamera: () => void;
  onOpenDeviceCamera: () => void;
}

const PermissionStep: React.FC<PermissionStepProps> = ({
  cameraError,
  isStartingCamera,
  isMobile,
  onClose,
  onStartCamera,
  onOpenDeviceCamera,
}) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-center p-8">
      <button
        onClick={onClose}
        className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white"
      >
        ✕
      </button>
      <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6">
        {cameraError ? (
          <svg
            className="h-10 w-10 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
        ) : (
          <svg
            className="h-10 w-10 text-purple-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        )}
      </div>
      <h3 className="text-2xl font-bold text-white mb-3">
        {cameraError ? "Camera Access Failed" : "Enable Camera"}
      </h3>
      <div className="text-slate-400 mb-8 max-w-xs text-sm">
        {cameraError ? (
          <p className="text-red-300">{cameraError}</p>
        ) : (
          <p>Flock Loop needs access to your camera and microphone.</p>
        )}
      </div>
      <div className="w-full flex flex-col gap-3">
        <button
          onClick={onStartCamera}
          disabled={isStartingCamera}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-lg shadow-lg shadow-purple-900/20 hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-wait"
        >
          {isStartingCamera
            ? "Initializing..."
            : cameraError
              ? "Retry Camera"
              : "Start Camera"}
        </button>
        {isMobile && (
          <button
            onClick={onOpenDeviceCamera}
            className="w-full py-4 rounded-xl bg-slate-800 text-slate-200 font-bold text-lg hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
          >
            <>{ICONS.camera} Open Device Camera</>
          </button>
        )}
      </div>
    </div>
  );
};

export default PermissionStep;
