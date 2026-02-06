
import React, { useEffect, useState, useRef } from 'react';
import { ICONS } from '../constants';
import { Campaign } from '../types';

interface PlayerBarProps {
    campaign: Campaign;
    isPlaying: boolean;
    onTogglePlay: () => void;
    onNext: () => void;
    onPrevious: () => void;
    hasMultiple: boolean;
    actionButton?: React.ReactNode;
}

const PlayerBar: React.FC<PlayerBarProps> = ({ 
    campaign, 
    isPlaying, 
    onTogglePlay, 
    onNext, 
    onPrevious, 
    hasMultiple,
    actionButton 
}) => {
    const [progress, setProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    
    // Default snippet values if not provided (fallback to 30s from start)
    const snippetStart = campaign.snippetStart ?? 0;
    const snippetEnd = campaign.snippetEnd ?? 30;
    const duration = snippetEnd - snippetStart;

    // Measure height and update CSS variable
    useEffect(() => {
        const updateHeight = () => {
            if (containerRef.current) {
                const height = containerRef.current.offsetHeight;
                document.documentElement.style.setProperty('--player-height', `${height}px`);
            }
        };

        // Initial measure
        updateHeight();

        // Observe resize events
        const observer = new ResizeObserver(updateHeight);
        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        return () => {
            observer.disconnect();
            document.documentElement.style.removeProperty('--player-height');
        };
    }, []);

    // Handle Play/Pause
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            // If starting playback and we are outside the snippet range, reset to start
            if (audio.currentTime < snippetStart || audio.currentTime >= snippetEnd) {
                audio.currentTime = snippetStart;
            }
            
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    console.warn("Autoplay blocked or interrupted:", error);
                });
            }
        } else {
            audio.pause();
        }
    }, [isPlaying, snippetStart, snippetEnd, campaign.id]); // Re-run if campaign changes

    // Reset when campaign changes
    useEffect(() => {
        const audio = audioRef.current;
        if (audio) {
            audio.currentTime = snippetStart;
            setProgress(0);
            setCurrentTime(0);
        }
    }, [campaign.id, snippetStart]);

    const handleTimeUpdate = () => {
        const audio = audioRef.current;
        if (!audio) return;

        // Loop Logic
        if (audio.currentTime >= snippetEnd) {
            audio.currentTime = snippetStart;
            audio.play().catch(() => {}); // Keep playing
        }

        // Enforce Start Boundary (if user seeks backwards past start)
        if (audio.currentTime < snippetStart) {
             audio.currentTime = snippetStart;
        }

        // Update Progress
        const currentSnippetTime = Math.max(0, audio.currentTime - snippetStart);
        const percent = (currentSnippetTime / duration) * 100;
        
        setCurrentTime(currentSnippetTime);
        setProgress(percent);
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        const audio = audioRef.current;
        if (!audio) return;
        
        const bar = e.currentTarget;
        const rect = bar.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const percentage = Math.max(0, Math.min(1, clickX / rect.width));
        
        const seekTime = snippetStart + (percentage * duration);
        audio.currentTime = seekTime;
        
        // Update UI immediately
        setCurrentTime(seekTime - snippetStart);
        setProgress(percentage * 100);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div 
            ref={containerRef}
            className="fixed bottom-16 md:bottom-0 left-0 md:left-64 right-0 bg-[#0A0A0F] border-t border-slate-800 px-4 py-3 z-50 flex items-center gap-4 md:gap-8 transition-all duration-300 shadow-[0_-4px_20px_rgba(0,0,0,0.5)]"
        >
            {/* Hidden Audio Element */}
            <audio 
                ref={audioRef} 
                src={campaign.audioUrl} 
                preload="auto"
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => {
                    // Fallback loop if timeUpdate misses exact end
                    if (audioRef.current) {
                        audioRef.current.currentTime = snippetStart;
                        audioRef.current.play().catch(() => {});
                    }
                }}
            />

            {/* Track Info */}
            <div className="flex items-center gap-3 w-auto md:w-1/4 md:min-w-[180px] flex-shrink-0">
                <img src={campaign.artworkUrl} alt={campaign.title} className="w-10 h-10 md:w-12 md:h-12 rounded object-cover" />
                <div className="overflow-hidden max-w-[100px] md:max-w-none">
                    <div className="text-white font-medium truncate text-xs md:text-sm">{campaign.title}</div>
                    <div className="text-slate-400 text-[10px] md:text-xs truncate">{campaign.artist}</div>
                </div>
            </div>

            {/* Controls & Progress */}
            <div className="flex-1 flex flex-col items-center max-w-2xl">
                 <div className="flex items-center gap-4 md:gap-6 mb-1 md:mb-2">
                    <button 
                        className={`text-slate-400 transition-colors hidden md:block ${!hasMultiple ? 'opacity-30 cursor-not-allowed' : 'hover:text-white'}`}
                        onClick={hasMultiple ? onPrevious : undefined}
                        disabled={!hasMultiple}
                    >
                        {ICONS.skipBack}
                    </button>
                    <button 
                        onClick={onTogglePlay} 
                        className="bg-white text-black rounded-full p-1.5 hover:scale-105 transition-transform"
                    >
                        {isPlaying ? ICONS.pause : ICONS.play}
                    </button>
                    <button 
                        className={`text-slate-400 transition-colors hidden md:block ${!hasMultiple ? 'opacity-30 cursor-not-allowed' : 'hover:text-white'}`}
                        onClick={hasMultiple ? onNext : undefined}
                        disabled={!hasMultiple}
                    >
                        {ICONS.skipForward}
                    </button>
                </div>
                <div className="flex items-center gap-3 w-full">
                    <span className="text-xs text-slate-400 w-8 text-right hidden md:block">{formatTime(currentTime)}</span>
                    <div 
                        className="flex-1 h-1 bg-slate-800 rounded-full cursor-pointer group relative"
                        onClick={handleSeek}
                    >
                         <div 
                            className="absolute top-0 left-0 h-full bg-white rounded-full group-hover:bg-purple-400 transition-colors pointer-events-none" 
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <span className="text-xs text-slate-400 w-8 hidden md:block">{formatTime(duration)}</span>
                </div>
            </div>

            {/* Action Button */}
            <div className="w-auto md:w-1/4 flex justify-end items-center gap-4">
                {actionButton}
            </div>
        </div>
    );
};

export default PlayerBar;
