import React from "react";
import { ICONS } from "../../../constants";
import FilmCountdown, { FilmCountdownHandle } from "../FilmCountdown";
import { CountdownSeconds, FilterType, FacingMode, GridMode } from "./types";

interface StudioStepProps {
  isRecording: boolean;
  recordingTime: number;
  formatTime: (seconds: number) => string;
  onClose: () => void;
  onStopCamera: () => void;
  setVideoRef: (node: HTMLVideoElement) => void;
  streamId: number;
  facingMode: FacingMode;
  isMobile: boolean;
  getBeautifyClass: () => string;
  getFilterStyle: (filter: FilterType) => React.CSSProperties;
  activeFilter: FilterType;
  onSetActiveFilter: (filter: FilterType) => void;
  filmCountdownRef: React.RefObject<FilmCountdownHandle>;
  countdownSeconds: CountdownSeconds;
  isCountingDown: boolean;
  onCountdownComplete: () => void;
  gridMode: GridMode;
  isMuted: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  isPlayingMusic: boolean;
  onToggleMusic: () => void;
  isBeautifyOn: boolean;
  onCycleBeautyLevel: () => void;
  campaignTitle: string;
  onCycleGridMode: () => void;
  onRecordPress: () => void;
  isAudioLoaded: boolean;
  audioError: string | null;
  loadingProgress: number;
  allowRecordWithoutMusic: boolean;
  onRetryAudio: () => void;
  showCountdownOptions: boolean;
  onToggleCountdownOptions: () => void;
  countdownMenuRef: React.RefObject<HTMLDivElement>;
  onSetCountdownSeconds: (seconds: CountdownSeconds) => void;
}

const StudioStep: React.FC<StudioStepProps> = ({
  isRecording,
  recordingTime,
  formatTime,
  onClose,
  onStopCamera,
  setVideoRef,
  streamId,
  facingMode,
  isMobile,
  getBeautifyClass,
  getFilterStyle,
  activeFilter,
  onSetActiveFilter,
  filmCountdownRef,
  countdownSeconds,
  isCountingDown,
  onCountdownComplete,
  gridMode,
  isMuted,
  onToggleMute,
  onToggleCamera,
  isPlayingMusic,
  onToggleMusic,
  isBeautifyOn,
  onCycleBeautyLevel,
  campaignTitle,
  onCycleGridMode,
  onRecordPress,
  isAudioLoaded,
  audioError,
  loadingProgress,
  allowRecordWithoutMusic,
  onRetryAudio,
  showCountdownOptions,
  onToggleCountdownOptions,
  countdownMenuRef,
  onSetCountdownSeconds,
}) => {
  return (
    <div className="w-full h-full relative flex flex-col bg-black">
      <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start z-30 pointer-events-none">
        <div className="pointer-events-auto">
          {isRecording ? (
            <div className="bg-red-500/80 backdrop-blur px-3 py-1 rounded-full flex items-center gap-2 animate-pulse">
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <span className="text-white text-xs font-bold font-mono">
                {formatTime(recordingTime)}
              </span>
            </div>
          ) : (
            <button
              onClick={() => {
                onStopCamera();
                onClose();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-black/20 text-white hover:bg-black/40 backdrop-blur-md transition-colors"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <video
        ref={setVideoRef}
        key={streamId}
        autoPlay
        playsInline
        muted={true}
        className={`w-full h-full object-cover ${facingMode === "user" && isMobile ? "transform scale-x-[-1]" : ""} ${getBeautifyClass()}`}
        style={getFilterStyle(activeFilter)}
      ></video>

      <FilmCountdown
        ref={filmCountdownRef}
        seconds={countdownSeconds || 10}
        isActive={isCountingDown}
        onComplete={onCountdownComplete}
      />

      {gridMode !== "off" && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {gridMode === "center" && (
            <>
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/30"></div>
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/30"></div>
            </>
          )}
          {gridMode === "grid" && (
            <>
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/20"></div>
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/20"></div>
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/20"></div>
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/20"></div>
            </>
          )}
        </div>
      )}

      {!isRecording && (
        <div className="absolute top-16 right-4 flex flex-col gap-4 z-30">
          {isMobile && (
            <button
              onClick={onToggleCamera}
              className="flex flex-col items-center gap-1 text-white group"
            >
              <div className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center border border-white/10 group-hover:bg-black/50">
                {ICONS.cameraRotate}
              </div>
              <span className="text-[10px] font-medium shadow-black drop-shadow-md">
                Flip
              </span>
            </button>
          )}
          <button
            onClick={onToggleMute}
            className="flex flex-col items-center gap-1 text-white group"
          >
            <div className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center border border-white/10 group-hover:bg-black/50">
              {isMuted ? ICONS.microphoneOff : ICONS.microphone}
            </div>
            <span className="text-[10px] font-medium shadow-black drop-shadow-md">
              {isMuted ? "Mic Off" : "Mic On"}
            </span>
          </button>
          <button
            onClick={onToggleMusic}
            disabled
            className="flex flex-col items-center gap-1 text-white/40 cursor-not-allowed"
          >
            <div
              className={`w-10 h-10 rounded-full bg-black/20 backdrop-blur-sm flex items-center justify-center border border-white/10 ${isPlayingMusic ? "border-purple-500 text-purple-400" : ""}`}
            >
              {isPlayingMusic ? ICONS.pause : ICONS.play}
            </div>
            <span className="text-[10px] font-medium shadow-black drop-shadow-md">
              Music (auto)
            </span>
          </button>
          <button
            onClick={onCycleBeautyLevel}
            className="flex flex-col items-center gap-1 text-white group"
          >
            <div
              className={`w-10 h-10 rounded-full backdrop-blur-sm flex items-center justify-center border transition-all ${isBeautifyOn ? "bg-purple-500/80 border-purple-400" : "bg-black/30 border-white/10 group-hover:bg-black/50"}`}
            >
              {ICONS.magicWand}
            </div>
            <span className="text-[10px] font-medium shadow-black drop-shadow-md">
              Beauty
            </span>
          </button>
        </div>
      )}

      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 via-black/40 to-transparent pt-24 flex flex-col items-center z-20">
        <div className="absolute top-0 left-0 right-0 flex justify-center">
          <div className="bg-black/30 backdrop-blur-sm px-4 py-1.5 rounded-full flex items-center gap-2 border border-white/10">
            <span className="text-purple-400 text-xs">{ICONS.musicNote}</span>
            <span className="text-white text-xs font-medium truncate max-w-[150px]">
              {campaignTitle}
            </span>
          </div>
        </div>

        {!isRecording && (
          <div className="w-full overflow-x-auto pb-4 mb-2 scrollbar-hide mask-linear">
            <div className="flex gap-4 justify-center px-4 min-w-max">
              {(
                [
                  "none",
                  "vivid",
                  "vintage",
                  "bw",
                  "cinema",
                  "drama",
                ] as FilterType[]
              ).map((f) => (
                <button
                  key={f}
                  onClick={() => onSetActiveFilter(f)}
                  className="flex flex-col items-center gap-1.5 transition-transform hover:scale-105 active:scale-95"
                >
                  <div
                    className={`w-12 h-12 rounded-full border-2 ${activeFilter === f ? "border-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.6)]" : "border-white/50"} overflow-hidden`}
                  >
                    <div
                      className="w-full h-full bg-gray-500"
                      style={{
                        background:
                          "linear-gradient(45deg, #ff9a9e 0%, #fad0c4 99%, #fad0c4 100%)",
                        ...getFilterStyle(f),
                      }}
                    ></div>
                  </div>
                  <span
                    className={`text-[10px] font-medium uppercase tracking-wider ${activeFilter === f ? "text-purple-400" : "text-white/70"}`}
                  >
                    {f}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="relative flex items-center justify-center gap-6">
          {!isRecording && (
            <button
              onClick={onCycleGridMode}
              className="flex flex-col items-center gap-2 text-white group"
            >
              <div
                className={`w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center border border-white/10 group-hover:bg-black/50 ${gridMode !== "off" ? "border-purple-500 text-purple-400" : ""}`}
              >
                {ICONS.grid}
              </div>
              <span className="text-[10px] font-medium shadow-black drop-shadow-md">
                {gridMode === "off"
                  ? "Grid Off"
                  : gridMode === "center"
                    ? "Center"
                    : "Grid"}
              </span>
            </button>
          )}

          <button
            onClick={onRecordPress}
            className="transform transition-all hover:scale-105 active:scale-95 relative"
            disabled={
              !isRecording &&
              !isAudioLoaded &&
              !audioError &&
              !allowRecordWithoutMusic
            }
          >
            {isRecording ? (
              <div className="relative w-20 h-20 flex items-center justify-center">
                <div className="absolute inset-0 border-4 border-red-500/50 rounded-full animate-ping"></div>
                <div className="w-20 h-20 rounded-full border-[6px] border-white flex items-center justify-center bg-transparent">
                  <div className="w-8 h-8 bg-red-500 rounded-md transition-all"></div>
                </div>
              </div>
            ) : (
              <div
                className={`w-18 h-18 rounded-full border-[5px] flex items-center justify-center shadow-lg shadow-black/30 relative overflow-hidden ${isAudioLoaded || audioError ? "border-white cursor-pointer" : "border-slate-500 cursor-wait opacity-50"}`}
              >
                {!isAudioLoaded && !audioError && (
                  <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle
                      cx="50%"
                      cy="50%"
                      r="32"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                      className="text-slate-700"
                    />
                    <circle
                      cx="50%"
                      cy="50%"
                      r="32"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                      className="text-purple-500 transition-all duration-300"
                      strokeDasharray="201"
                      strokeDashoffset={201 - (201 * loadingProgress) / 100}
                    />
                  </svg>
                )}
                <div
                  className={`w-16 h-16 rounded-full border-2 border-transparent ${isAudioLoaded ? "bg-red-500" : audioError ? "bg-red-900/50" : "bg-slate-800"}`}
                >
                  {audioError && (
                    <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
                      !
                    </div>
                  )}
                </div>
              </div>
            )}
          </button>

          {!isRecording && (
            <div
              ref={countdownMenuRef}
              className="relative flex flex-col items-center gap-1"
            >
              <button
                onClick={onToggleCountdownOptions}
                className="flex flex-col items-center gap-1 text-white group"
              >
                <div
                  className={`w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center border border-white/10 group-hover:bg-black/50 ${showCountdownOptions ? "border-purple-500 text-purple-400" : ""}`}
                >
                  {ICONS.clock}
                </div>
                <span className="text-[10px] font-medium shadow-black drop-shadow-md">
                  Timer
                </span>
              </button>
              <div className="px-2 py-0.5 rounded-full bg-black/60 border border-white/10 text-[9px] font-semibold text-white/80">
                {countdownSeconds === 0 ? "Off" : `${countdownSeconds}s`}
              </div>
              {!isRecording && showCountdownOptions && (
                <div className="absolute bottom-full mb-2 right-0 bg-black/80 backdrop-blur rounded-2xl p-3 z-30 w-44 border border-white/10 shadow-lg shadow-black/40">
                  <div className="text-white/80 text-[10px] uppercase tracking-widest mb-2">
                    Countdown
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {([0, 5, 10, 20] as const).map((seconds) => {
                      const isActive = countdownSeconds === seconds;
                      return (
                        <button
                          key={seconds}
                          onClick={() => onSetCountdownSeconds(seconds)}
                          disabled={isCountingDown}
                          className={`w-full px-3 py-2 rounded-lg text-xs font-semibold border transition-all flex items-center justify-between ${isActive ? "bg-gradient-to-r from-purple-600 to-pink-500 border-purple-400 text-white shadow-[0_0_12px_rgba(168,85,247,0.35)]" : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"} ${isCountingDown ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                          <span>
                            {seconds === 0 ? "No delay" : `${seconds} seconds`}
                          </span>
                          <span
                            className={`text-[10px] font-mono ${isActive ? "text-white" : "text-white/50"}`}
                          >
                            {isActive ? "ON" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {!isRecording && !isAudioLoaded && (
          <div className="mt-2 text-center max-w-[200px]">
            {audioError ? (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={onRetryAudio}
                  className="text-xs bg-slate-800 px-3 py-1.5 rounded-full border border-slate-600 hover:bg-slate-700 transition-colors"
                >
                  Retry Download
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-slate-400 font-mono">
                  Loading Music... {loadingProgress}%
                </p>
                {allowRecordWithoutMusic && (
                  <p className="text-[10px] text-slate-500">
                    Audio is taking longer than usual. You can record without
                    music.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudioStep;
