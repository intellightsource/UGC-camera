import React from "react";
import { ICONS } from "../../../constants";
import { FilterType } from "./types";

interface PreviewStepProps {
  previewUrl: string | null;
  activeFilter: FilterType;
  getFilterStyle: (filter: FilterType) => React.CSSProperties;
  volume: number;
  onVolumeChange: (value: number) => void;
  showVolumeControl: boolean;
  onToggleVolumeControl: () => void;
  showTextTools: boolean;
  onToggleTextTools: () => void;
  showEmojiTools: boolean;
  onToggleEmojiTools: () => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  overlayContainerRef: React.RefObject<HTMLDivElement>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement>;
  previewVideoRef: React.RefObject<HTMLVideoElement>;
  onStickerDragStart: (
    event:
      | React.MouseEvent<HTMLCanvasElement>
      | React.TouchEvent<HTMLCanvasElement>,
  ) => void;
  onStickerDragMove: (
    event:
      | React.MouseEvent<HTMLCanvasElement>
      | React.TouchEvent<HTMLCanvasElement>,
  ) => void;
  onStickerDragEnd: () => void;
  stickerText: string;
  emojiSticker: string | null;
  stickerPanelRef: React.RefObject<HTMLDivElement>;
  stickerPanelPosition: { x: number; y: number };
  onStickerPanelDragStart: (
    event:
      | React.MouseEvent<HTMLDivElement>
      | React.TouchEvent<HTMLDivElement>,
  ) => void;
  onStickerTextChange: (value: string) => void;
  stickerSize: number;
  onStickerSizeChange: (value: number) => void;
  emojiOptions: string[];
  onToggleEmoji: (emoji: string) => void;
  emojiSize: number;
  onEmojiSizeChange: (value: number) => void;
  isTrackedStickerOn: boolean;
  onToggleTrackedSticker: () => void;
  onRequestCloseTextTools: (
    event:
      | React.MouseEvent<HTMLDivElement>
      | React.TouchEvent<HTMLDivElement>,
  ) => void;
  onSetActiveFilter: (filter: FilterType) => void;
  onRetake: () => void;
  isSubmitting: boolean;
  onSubmit: () => void;
}

const PreviewStep: React.FC<PreviewStepProps> = ({
  previewUrl,
  activeFilter,
  getFilterStyle,
  volume,
  onVolumeChange,
  showVolumeControl,
  onToggleVolumeControl,
  showTextTools,
  showEmojiTools,
  onToggleTextTools,
  onToggleEmojiTools,
  showFilters,
  onToggleFilters,
  overlayContainerRef,
  overlayCanvasRef,
  previewVideoRef,
  onStickerDragStart,
  onStickerDragMove,
  onStickerDragEnd,
  stickerText,
  emojiSticker,
  stickerPanelRef,
  stickerPanelPosition,
  onStickerPanelDragStart,
  onStickerTextChange,
  stickerSize,
  onStickerSizeChange,
  emojiOptions,
  onToggleEmoji,
  emojiSize,
  onEmojiSizeChange,
  isTrackedStickerOn,
  onToggleTrackedSticker,
  onRequestCloseTextTools,
  onSetActiveFilter,
  onRetake,
  isSubmitting,
  onSubmit,
}) => {
  return (
    <div
      className="w-full h-full relative flex flex-col bg-black"
      onMouseDown={onRequestCloseTextTools}
      onTouchStart={onRequestCloseTextTools}
    >
      <div
        ref={overlayContainerRef}
        className="relative w-full h-full overflow-hidden"
      >
        {previewUrl && (
          <video
            src={previewUrl}
            className="w-full h-full object-cover"
            style={getFilterStyle(activeFilter)}
            autoPlay
            loop
            playsInline
            ref={(el) => {
              if (el) {
                el.volume = volume;
                previewVideoRef.current = el;
              }
            }}
          />
        )}
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 z-10"
          aria-hidden
          onMouseDown={onStickerDragStart}
          onTouchStart={onStickerDragStart}
          onMouseMove={onStickerDragMove}
          onTouchMove={onStickerDragMove}
          onMouseUp={onStickerDragEnd}
          onTouchEnd={onStickerDragEnd}
          onMouseLeave={onStickerDragEnd}
          style={{
            cursor: stickerText.trim() || emojiSticker ? "move" : "default",
          }}
        />
      </div>

      <div className="absolute top-0 right-0 p-4 flex flex-col gap-4 z-20 pt-12">
        <button
          onClick={onToggleTextTools}
          className="flex flex-col items-center gap-1 text-white drop-shadow-md"
        >
          <span className="text-xl font-bold">Aa</span>
          <span className="text-[10px]">Sticker</span>
        </button>
        <button
          onClick={onToggleEmojiTools}
          className="flex flex-col items-center gap-1 text-white drop-shadow-md"
        >
          {ICONS.emoji}
          <span className="text-[10px]">Emoji</span>
        </button>
        <button
          onClick={onToggleFilters}
          className="flex flex-col items-center gap-1 text-white drop-shadow-md"
        >
          {ICONS.filters}
          <span className="text-[10px]">Filters</span>
        </button>
        <button
          onClick={onToggleVolumeControl}
          className="flex flex-col items-center gap-1 text-white drop-shadow-md"
        >
          <div className="p-1">{ICONS.musicNote}</div>
          <span className="text-[10px]">Audio</span>
        </button>
      </div>

      {showVolumeControl && (
        <div className="absolute right-16 top-48 bg-black/80 backdrop-blur rounded-xl p-4 z-30 w-48">
          <label className="text-white text-xs mb-2 block">Audio Mix</label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="w-full accent-purple-500 h-1 bg-gray-600 rounded-lg cursor-pointer"
          />
        </div>
      )}

      {showTextTools && (
        <div
          ref={stickerPanelRef}
          className="absolute bg-black/80 backdrop-blur rounded-xl p-4 z-30 w-60 border border-white/10"
          style={{
            left: `${stickerPanelPosition.x}%`,
            top: `${stickerPanelPosition.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            className="flex items-center justify-between mb-3 cursor-move select-none text-white/70 text-[10px] uppercase tracking-widest px-2 py-2 -mx-2 -mt-2 rounded-t-lg bg-white/5"
            onMouseDown={onStickerPanelDragStart}
            onTouchStart={onStickerPanelDragStart}
            style={{ touchAction: "none" }}
          >
            <span>Sticker</span>
            <span>Drag</span>
          </div>
          <label className="text-white text-[11px] mb-2 block uppercase tracking-widest">
            Sticker
          </label>
          <input
            type="text"
            value={stickerText}
            onChange={(e) => onStickerTextChange(e.target.value)}
            placeholder="Type text..."
            className="w-full bg-white/10 rounded px-3 py-2 text-white text-sm mb-3"
          />
          <label className="text-white text-[11px] mb-2 block uppercase tracking-widest">
            Size
          </label>
          <input
            type="range"
            min="16"
            max="96"
            step="1"
            value={stickerSize}
            onChange={(e) => onStickerSizeChange(parseInt(e.target.value, 10))}
            className="w-full accent-purple-500 h-1 bg-gray-600 rounded-lg cursor-pointer"
          />
          <p className="mt-2 text-[10px] text-white/60">
            Drag text on screen to position.
          </p>
        </div>
      )}

      {showEmojiTools && <div
        ref={stickerPanelRef}
        className="absolute bg-black/80 backdrop-blur rounded-xl p-4 z-30 w-60 border border-white/10"
        style={{
          left: `${stickerPanelPosition.x}%`,
          top: `${stickerPanelPosition.y}%`,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div
          className="flex items-center justify-between mb-3 cursor-move select-none text-white/70 text-[10px] uppercase tracking-widest px-2 py-2 -mx-2 -mt-2 rounded-t-lg bg-white/5"
          onMouseDown={onStickerPanelDragStart}
          onTouchStart={onStickerPanelDragStart}
          style={{ touchAction: "none" }}
        >
          <span>Sticker</span>
          <span>Drag</span>
        </div>
        <div className="mt-4">
          <label className="text-white text-[11px] mb-2 block uppercase tracking-widest">
            Emoji
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {emojiOptions.map((emoji) => {
              const isActive = emojiSticker === emoji;
              return (
                <button
                  key={emoji}
                  onClick={() => onToggleEmoji(emoji)}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg border transition-all ${isActive ? "border-purple-400 bg-purple-500/20 shadow-[0_0_10px_rgba(168,85,247,0.35)]" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
          <label className="text-white text-[11px] mb-2 block uppercase tracking-widest">
            Emoji Size
          </label>
          <input
            type="range"
            min="24"
            max="140"
            step="1"
            value={emojiSize}
            onChange={(e) => onEmojiSizeChange(parseInt(e.target.value, 10))}
            className="w-full accent-purple-500 h-1 bg-gray-600 rounded-lg cursor-pointer"
          />
          <p className="mt-2 text-[10px] text-white/60">
            Drag emoji on screen to position.
          </p>
          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-white text-[11px] uppercase tracking-widest">
                Tracked sticker
              </span>
              <button
                onClick={onToggleTrackedSticker}
                type="button"
                role="switch"
                aria-checked={isTrackedStickerOn}
                aria-label={`Tracked sticker ${isTrackedStickerOn ? "on" : "off"}`}
                className={`relative inline-flex h-6 w-12 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70 ${isTrackedStickerOn
                  ? "bg-purple-500/40 border-purple-300"
                  : "bg-white/10 border-white/20 hover:bg-white/15"
                  }`}
              >
                <span className="sr-only">Toggle tracked sticker</span>
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${isTrackedStickerOn ? "translate-x-[1.625rem]" : "translate-x-1"
                    }`}
                />
              </button>
            </div>
            <p className="mt-2 text-[10px] text-white/60">
              Face-tracked flower crown with fallback to static.
            </p>
          </div>
        </div>
      </div>
      }

      {showFilters && (
        <div className="absolute bottom-24 left-0 right-0 p-4 bg-black/60 backdrop-blur-md z-30">
          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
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
                className="flex flex-col items-center gap-1.5 flex-shrink-0"
              >
                <div
                  className={`w-12 h-12 rounded-full border-2 ${activeFilter === f ? "border-purple-500" : "border-white/50"} overflow-hidden`}
                >
                  <div
                    className="w-full h-full bg-gray-500"
                    style={{
                      background: "linear-gradient(45deg, #ff9a9e, #fad0c4)",
                      ...getFilterStyle(f),
                    }}
                  ></div>
                </div>
                <span
                  className={`text-[10px] uppercase ${activeFilter === f ? "text-purple-400" : "text-white/70"}`}
                >
                  {f}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="absolute top-0 left-0 p-4 z-20">
        <button
          onClick={onRetake}
          className="text-white font-semibold drop-shadow-md flex items-center gap-2 px-3 py-1 rounded-full bg-black/20 backdrop-blur hover:bg-black/40 transition-colors"
        >
          <span>← Retake</span>
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-24 flex flex-col items-center z-20">
        <button
          onClick={onSubmit}
          disabled={isSubmitting}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-white font-bold text-lg disabled:opacity-50"
        >
          {isSubmitting ? "Submitting..." : "Submit Video"}
        </button>
      </div>
    </div>
  );
};

export default PreviewStep;

