
import React, { useState, FormEvent, useRef, useEffect, useMemo, useCallback } from 'react';
import { Campaign, Platform, ContentType } from '../types';
import { ICONS } from '../constants';

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCampaign: (campaign: any) => Promise<void> | void;
  userCredits: number;
  initialData?: Campaign;
  isReadOnly?: boolean;
}

// Declare lamejs global for TypeScript
declare global {
    interface Window {
        lamejs: any;
    }
}

const ProgressBar: React.FC<{ step: number }> = ({ step }) => {
  const steps = ['Upload Song', 'Select Snippet', 'Add Details'];
  return (
    <div className="flex items-center justify-between mb-8">
      {steps.map((name, index) => {
        const stepNumber = index + 1;
        const isCompleted = step > stepNumber;
        const isActive = step === stepNumber;
        return (
          <React.Fragment key={name}>
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  isActive ? 'bg-purple-600 text-white' : isCompleted ? 'bg-green-500 text-white' : 'bg-slate-700 text-slate-400'
                }`}
              >
                {isCompleted ? '✓' : stepNumber}
              </div>
              <span className={`font-semibold ${isActive || isCompleted ? 'text-white' : 'text-slate-400'}`}>{name}</span>
            </div>
            {stepNumber < steps.length && <div className="flex-1 h-0.5 bg-slate-700 mx-4"></div>}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const MOCK_SONG_DURATION = 180; // 3 minutes
const MIN_SNIPPET_DURATION = 30;
const MAX_SNIPPET_DURATION = 60;

// Helper functions for time formatting
const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
};

const parseTime = (timeStr: string) => {
    if (!timeStr) return 0;
    // Allow for "1:30" or just "90"
    const parts = timeStr.split(':');
    if (parts.length === 2) {
        const m = parseInt(parts[0], 10);
        const s = parseInt(parts[1], 10);
        return (isNaN(m) ? 0 : m) * 60 + (isNaN(s) ? 0 : s);
    }
    const val = parseInt(timeStr, 10);
    return isNaN(val) ? 0 : val;
};

const floatTo16BitPCM = (input: Float32Array) => {
    const output = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return output;
};

const encodeWav = (audioBuffer: AudioBuffer) => {
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const samples = audioBuffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = samples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeString = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bytesPerSample * 8, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    const channelData: Int16Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) {
        channelData.push(floatTo16BitPCM(audioBuffer.getChannelData(ch)));
    }

    let offset = 44;
    for (let i = 0; i < samples; i++) {
        for (let ch = 0; ch < numChannels; ch++) {
            view.setInt16(offset, channelData[ch][i], true);
            offset += bytesPerSample;
        }
    }

    return new Blob([view], { type: 'audio/wav' });
};

const encodeMp3 = (audioBuffer: AudioBuffer) => {
    if (!window.lamejs) return null;
    const numChannels = Math.min(2, audioBuffer.numberOfChannels);
    const sampleRate = audioBuffer.sampleRate;
    const mp3encoder = new window.lamejs.Mp3Encoder(numChannels, sampleRate, 96);
    const sampleBlockSize = 1152;
    const mp3Parts: BlobPart[] = [];

    const left = floatTo16BitPCM(audioBuffer.getChannelData(0));
    const right = numChannels > 1 ? floatTo16BitPCM(audioBuffer.getChannelData(1)) : null;

    for (let i = 0; i < left.length; i += sampleBlockSize) {
        const leftChunk = left.subarray(i, i + sampleBlockSize);
        let mp3buf: Int8Array;
        if (right) {
            const rightChunk = right.subarray(i, i + sampleBlockSize);
            mp3buf = mp3encoder.encodeBuffer(leftChunk, rightChunk);
        } else {
            mp3buf = mp3encoder.encodeBuffer(leftChunk);
        }
        if (mp3buf.length > 0) {
            const copy = new Uint8Array(mp3buf.length);
            copy.set(mp3buf);
            mp3Parts.push(copy.buffer);
        }
    }

    const endBuf = mp3encoder.flush();
    if (endBuf.length > 0) {
        const copy = new Uint8Array(endBuf.length);
        copy.set(endBuf);
        mp3Parts.push(copy.buffer);
    }

    return new Blob(mp3Parts, { type: 'audio/mpeg' });
};

const createSnippetFile = async (
    file: File,
    startSeconds: number,
    endSeconds: number,
): Promise<File> => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    const maxSnippetSeconds = 60;
    const safeStart = Math.max(0, startSeconds);
    const desiredEnd = Math.min(endSeconds, safeStart + maxSnippetSeconds);
    const safeEnd = Math.max(safeStart, Math.min(desiredEnd, audioBuffer.duration));
    const sampleRate = audioBuffer.sampleRate;
    const startSample = Math.floor(safeStart * sampleRate);
    const endSample = Math.max(startSample + 1, Math.floor(safeEnd * sampleRate));
    const frameCount = Math.min(audioBuffer.length, endSample) - startSample;
    const channels = Math.min(2, audioBuffer.numberOfChannels);

    const snippetBuffer = audioContext.createBuffer(channels, frameCount, sampleRate);
    for (let ch = 0; ch < channels; ch++) {
        const channelData = audioBuffer.getChannelData(ch).subarray(startSample, startSample + frameCount);
        if (snippetBuffer.copyToChannel) {
            snippetBuffer.copyToChannel(channelData, ch);
        } else {
            snippetBuffer.getChannelData(ch).set(channelData);
        }
    }

    const mp3Blob = encodeMp3(snippetBuffer);
    const blob = mp3Blob || encodeWav(snippetBuffer);
    const extension = mp3Blob ? 'mp3' : 'wav';
    const mimeType = mp3Blob ? 'audio/mpeg' : 'audio/wav';
    const baseName = file.name.replace(/\\.[^/.]+$/, '');

    audioContext.close().catch(() => {});
    return new File([blob], `${baseName}-snippet.${extension}`, { type: mimeType });
};

const CreateCampaignModal: React.FC<CreateCampaignModalProps> = ({ isOpen, onClose, onAddCampaign, userCredits, initialData, isReadOnly = false }) => {
  const [step, setStep] = useState(1);
  const [songFile, setSongFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [snippet, setSnippet] = useState({ start: 30, end: 60 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0); 
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  
  // Step 2 Manual Inputs
  const [timeInputStart, setTimeInputStart] = useState(formatTime(30));
  const [timeInputEnd, setTimeInputEnd] = useState(formatTime(60));
  const [activeInput, setActiveInput] = useState<'start' | 'end' | null>(null);
  const [snippetError, setSnippetError] = useState<string | null>(null);

  // Form state for step 3
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [soundcloudUrl, setSoundcloudUrl] = useState('');
  const [totalBudget, setTotalBudget] = useState<number | ''>(100);
  const [platforms, setPlatforms] = useState<Platform[]>(['tiktok', 'youtube', 'instagram']);
  const [contentType, setContentType] = useState<ContentType>(ContentType.Dance);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [artworkUrl, setArtworkUrl] = useState('');
  const [snippetAudioUrl, setSnippetAudioUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const artworkInputRef = useRef<HTMLInputElement>(null);
  const waveformRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const snippetRef = useRef(snippet);

  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | 'bar' | null>(null);
  const dragInfoRef = useRef<{
      handle: 'start' | 'end' | 'bar';
      rect: DOMRect;
      mouseX: number;
      snippetStart: number;
      snippetDuration: number;
  } | null>(null);

  useEffect(() => {
    snippetRef.current = snippet;
  }, [snippet]);

  // Sync manual inputs with snippet state and Validate
  useEffect(() => {
    // Only update inputs from state if user is NOT typing in them
    if (activeInput !== 'start') setTimeInputStart(formatTime(snippet.start));
    if (activeInput !== 'end') setTimeInputEnd(formatTime(snippet.end));

    // Validation Logic
    const duration = snippet.end - snippet.start;
    // Use a small epsilon for float comparison safety
    if (duration > MAX_SNIPPET_DURATION + 0.1) {
        setSnippetError(`Snippet duration cannot exceed ${MAX_SNIPPET_DURATION} seconds.`);
    } else if (duration < MIN_SNIPPET_DURATION - 0.1) {
        setSnippetError(`Snippet duration must be at least ${MIN_SNIPPET_DURATION} seconds.`);
    } else if (snippet.start < 0 || snippet.end > MOCK_SONG_DURATION) {
        setSnippetError("Snippet must be within the song duration.");
    } else {
        setSnippetError(null);
    }
  }, [snippet, activeInput]);

  const waveformData = useMemo(() => Array.from({ length: 100 }, () => Math.random() * 0.8 + 0.2), []);
  
  // Determine audio source priority: Uploaded file > Saved URL
  const audioSrc = useMemo(() => {
      if (songFile) return URL.createObjectURL(songFile);
      if (audioUrl) return audioUrl;
      return '';
  }, [songFile, audioUrl]);

  const pausePlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      audio.currentTime = snippetRef.current.start;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          setIsPlaying(true);
          progressIntervalRef.current = window.setInterval(() => {
            if (!audioRef.current || audioRef.current.paused) {
              if (progressIntervalRef.current) {
                clearInterval(progressIntervalRef.current);
                progressIntervalRef.current = null;
              }
              setIsPlaying(false);
              return;
            }

            const { currentTime } = audioRef.current;
            const currentSnippet = snippetRef.current;

            if (currentTime >= currentSnippet.end) {
              audioRef.current.currentTime = currentSnippet.start; // Loop
            } else {
              const progress = ((currentTime - currentSnippet.start) / (currentSnippet.end - currentSnippet.start)) * 100;
              setPlaybackProgress(Math.max(0, Math.min(100, progress)));
            }
          }, 50);
        }).catch(error => {
          console.warn("Audio play interrupted:", error);
          setIsPlaying(false);
        });
      }
    } else {
      pausePlayback();
    }
  }, [pausePlayback]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragInfoRef.current) return;
    
    e.preventDefault();
    const { handle, rect, mouseX, snippetStart, snippetDuration } = dragInfoRef.current;
    
    if (handle === 'start' || handle === 'end') {
        const x = e.clientX - rect.left;
        const percentage = Math.max(0, Math.min(1, x / rect.width));
        const time = percentage * MOCK_SONG_DURATION;

        setSnippet(prev => {
            let { start, end } = prev;
            if (handle === 'start') {
                start = Math.min(time, end - MIN_SNIPPET_DURATION);
                if (end - start > MAX_SNIPPET_DURATION) {
                    end = start + MAX_SNIPPET_DURATION;
                }
            } else { // 'end'
                end = Math.max(time, start + MIN_SNIPPET_DURATION);
                if (end - start > MAX_SNIPPET_DURATION) {
                    start = end - MAX_SNIPPET_DURATION;
                }
            }
            return { start: Math.max(0, start), end: Math.min(MOCK_SONG_DURATION, end) };
        });
    } else if (handle === 'bar') {
        const deltaX = e.clientX - mouseX;
        const deltaTime = (deltaX / rect.width) * MOCK_SONG_DURATION;
        let newStart = snippetStart + deltaTime;
        
        if (newStart < 0) newStart = 0;
        if (newStart + snippetDuration > MOCK_SONG_DURATION) {
            newStart = MOCK_SONG_DURATION - snippetDuration;
        }

        setSnippet({ start: newStart, end: newStart + snippetDuration });
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    setDraggingHandle(null);
    dragInfoRef.current = null;
  }, []);

  useEffect(() => {
    if (draggingHandle) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingHandle, handleMouseMove, handleMouseUp]);
  
  const handleMouseDown = (e: React.MouseEvent, handle: 'start' | 'end' | 'bar') => {
    if (isReadOnly) return;
    if (handle === 'bar' && e.target !== e.currentTarget) return;
    if (!waveformRef.current) return;

    e.preventDefault();
    e.stopPropagation();

    if (audioRef.current && !audioRef.current.paused) {
        pausePlayback();
    }
    
    const rect = waveformRef.current.getBoundingClientRect();
    dragInfoRef.current = {
        handle,
        rect,
        mouseX: e.clientX,
        snippetStart: snippetRef.current.start,
        snippetDuration: snippetRef.current.end - snippetRef.current.start
    };

    setDraggingHandle(handle);
  };

  const handleManualTimeChange = (type: 'start' | 'end', value: string) => {
      if (type === 'start') setTimeInputStart(value);
      else setTimeInputEnd(value);

      const seconds = parseTime(value);
      // We allow updates even if duration is invalid so user can fix it
      // The validation useEffect will trigger the error message
      setSnippet(prev => {
          const newState = { ...prev };
          newState[type] = Math.max(0, Math.min(MOCK_SONG_DURATION, seconds));
          return newState;
      });
  };

  useEffect(() => {
    if (isPlaying) pausePlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setIsSubmitting(false);
      setIsProcessingAudio(false);
      setUploadError(null);
      setSnippetError(null);
      if (initialData) {
        setStep(3);
        setTitle(initialData.title);
        setArtist(initialData.artist);
        setSpotifyUrl(initialData.spotifyUrl || '');
        setSoundcloudUrl(initialData.soundcloudUrl || '');
        setTotalBudget(initialData.totalBudget);
        setPlatforms(initialData.platforms);
        setContentType(initialData.contentType);
        setArtworkUrl(initialData.artworkUrl);
        setSnippetAudioUrl(initialData.snippetAudioUrl || '');
        setSongFile(null);
        
        if (initialData.audioUrl) setAudioUrl(initialData.audioUrl);
        if (initialData.snippetStart !== undefined && initialData.snippetEnd !== undefined) {
             setSnippet({ start: initialData.snippetStart, end: initialData.snippetEnd });
        } else {
             setSnippet({ start: 30, end: 60 });
        }
      } else {
        setStep(1);
        setSongFile(null);
        setAudioUrl('');
        setTitle('');
        setArtist('');
        setSpotifyUrl('');
        setSoundcloudUrl('');
        setTotalBudget(100);
        setPlatforms(['tiktok', 'youtube', 'instagram']);
        setContentType(ContentType.Dance);
        setArtworkFile(null);
        setArtworkUrl('');
        setSnippetAudioUrl('');
        setSnippet({ start: 30, end: 60 });
      }
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    return () => { 
      if (songFile && audioSrc) URL.revokeObjectURL(audioSrc);
    }
  }, [audioSrc, songFile]);

  // Client-side WAV to MP3 Conversion
  const convertWavToMp3 = async (file: File): Promise<File> => {
      // If no lamejs, return original file
      if (!window.lamejs) {
          console.warn("lamejs not loaded, skipping conversion");
          return file;
      }

      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      // Use 320kbps for high quality (near lossless for MP3)
      const mp3encoder = new window.lamejs.Mp3Encoder(1, audioBuffer.sampleRate, 320); 
      const samples = audioBuffer.getChannelData(0);
      
      // Convert Float32 to Int16
      const sampleBlockSize = 1152; // multiple of 576
      const mp3Data = [];
      const samplesInt16 = new Int16Array(samples.length);
      for (let i = 0; i < samples.length; i++) {
          samplesInt16[i] = samples[i] < 0 ? samples[i] * 0x8000 : samples[i] * 0x7FFF;
      }

      let remaining = samplesInt16.length;
      for (let i = 0; remaining >= sampleBlockSize; i += sampleBlockSize) {
          const left = samplesInt16.subarray(i, i + sampleBlockSize);
          const mp3buf = mp3encoder.encodeBuffer(left);
          if (mp3buf.length > 0) {
              mp3Data.push(mp3buf);
          }
          remaining -= sampleBlockSize;
      }
      const mp3buf = mp3encoder.flush();   
      if (mp3buf.length > 0) {
          mp3Data.push(mp3buf);
      }

      const blob = new Blob(mp3Data, { type: 'audio/mpeg' });
      // Create a new filename
      const newName = file.name.replace(/\.[^/.]+$/, "") + ".mp3";
      return new File([blob], newName, { type: 'audio/mpeg' });
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (isReadOnly) return;
    setUploadError(null);
    setSnippetAudioUrl('');

    if (files && files.length > 0) {
      const file = files[0];
      
      // Strict File Type Check
      const validTypes = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp3'];
      const validExtensions = ['.mp3', '.wav'];
      
      const isTypeValid = validTypes.includes(file.type);
      const isExtValid = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));

      if (!isTypeValid && !isExtValid) {
          setUploadError("Only MP3 and WAV files are allowed.");
          return;
      }

      // Metadata Parsing
      const parts = file.name.replace(/\.[^/.]+$/, "").split(' - ');
      if (parts.length === 2) {
          setArtist(parts[0].trim());
          setTitle(parts[1].trim());
      } else {
          setTitle(parts[0].trim());
          setArtist('Unknown Artist');
      }

      // Handle Conversion if WAV
      if (file.type === 'audio/wav' || file.name.toLowerCase().endsWith('.wav')) {
          try {
              setIsProcessingAudio(true);
              const mp3File = await convertWavToMp3(file);
              setSongFile(mp3File);
              setIsProcessingAudio(false);
              setStep(2); // Auto-advance
          } catch (e) {
              console.error("Conversion failed:", e);
              setIsProcessingAudio(false);
              setSongFile(file); // Fallback to original
              setStep(2); // Auto-advance even on fail
          }
      } else {
          // It's already MP3
          setSongFile(file);
          setStep(2); // Auto-advance
      }
    }
  };

  const handleArtworkSelect = (files: FileList | null) => {
    if (files && files.length > 0) {
      const file = files[0];
      if(file.type.startsWith('image/')) {
        setArtworkFile(file);
        // For artwork, we still use FileReader for immediate preview, 
        // but we'll also store the data URL for upload
        const reader = new FileReader();
        reader.onload = (e) => {
            if (e.target?.result) {
                setArtworkUrl(e.target.result as string);
            }
        };
        reader.readAsDataURL(file);
      } else {
        alert('Please select an image file.');
      }
    }
  };

  const handlePlatformChange = (platform: Platform) => {
    if (isReadOnly) return;
    setPlatforms(prev => 
      prev.includes(platform) 
        ? prev.filter(p => p !== platform) 
        : [...prev, platform]
    );
  };
  
  const handleSubmit = async () => {
    if (!title || !artist || !totalBudget || platforms.length === 0) {
      alert('Please fill all required fields');
      return;
    }

    setIsSubmitting(true);
    
    try {
        let snippetAudioPayload: string | File | undefined = snippetAudioUrl || undefined;
        if (songFile) {
            setIsProcessingAudio(true);
            try {
                snippetAudioPayload = await createSnippetFile(songFile, snippet.start, snippet.end);
            } catch (e) {
                console.warn("Snippet creation failed, falling back to full audio only.", e);
            } finally {
                setIsProcessingAudio(false);
            }
        }

        // We pass the File object directly if available, otherwise the existing URL string
        // This allows the API service to handle large file uploads efficiently
        const audioPayload = songFile ? songFile : (audioUrl || audioSrc);

        await onAddCampaign({
          title,
          artist,
          spotifyUrl,
          soundcloudUrl,
          totalBudget: Number(totalBudget),
          budgetLeft: Number(totalBudget),
          platforms,
          contentType,
          artworkUrl: artworkUrl || 'https://placehold.co/400x400/1e293b/ffffff?text=No+Cover',
          audioUrl: audioPayload,
          snippetAudioUrl: snippetAudioPayload,
          snippetStart: snippet.start,
          snippetEnd: snippet.end
        });
    } catch (error) {
        console.error("Submission failed", error);
        setIsProcessingAudio(false);
        setIsSubmitting(false);
        alert("Failed to save campaign. Please try again.");
    }
  };

  if (!isOpen) return null;

  const renderStep = () => {
    switch(step) {
      case 1:
        return (
          <div>
            {isProcessingAudio ? (
                <div className="flex flex-col items-center justify-center p-12 text-slate-400">
                    <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="font-semibold text-white">Processing Audio...</p>
                    <p className="text-sm">Converting for optimized playback</p>
                </div>
            ) : isReadOnly && (audioUrl || songFile) ? (
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 text-center">
                    <div className="p-4 bg-slate-900/50 rounded-full inline-flex mb-4 text-purple-400">
                        {ICONS.musicNote}
                    </div>
                    <h3 className="text-lg font-semibold text-white mb-1">Audio Track Loaded</h3>
                    <p className="text-sm text-slate-400">{artist} - {title}</p>
                </div>
            ) : (
                <>
                    <div 
                    className={`border-2 border-dashed ${uploadError ? 'border-red-500/50 bg-red-500/5' : 'border-slate-700 hover:border-purple-500'} rounded-xl p-8 text-center cursor-pointer transition-all`}
                    onClick={() => { 
                        if (isReadOnly) return;
                        if(fileInputRef.current) fileInputRef.current.value = '';
                        fileInputRef.current?.click();
                    }}
                    onDrop={(e) => { 
                        if (isReadOnly) return;
                        e.preventDefault(); handleFileSelect(e.dataTransfer.files); 
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    >
                    <input type="file" accept=".mp3, .wav, audio/mpeg, audio/wav" ref={fileInputRef} onChange={(e) => handleFileSelect(e.target.files)} className="hidden" />
                    <div className="flex flex-col items-center text-slate-400">
                        <div className={`p-3 rounded-full mb-4 ${uploadError ? 'bg-red-500/10 text-red-400' : 'bg-slate-800'}`}>
                            {uploadError ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            ) : ICONS.upload}
                        </div>
                        <p className={`font-semibold ${uploadError ? 'text-red-400' : 'text-white'}`}>
                            {uploadError ? 'Upload Failed' : 'Click to upload or drag & drop'}
                        </p>
                        <p className={`text-sm ${uploadError ? 'text-red-300/70' : 'text-slate-500'}`}>MP3, WAV Only</p>
                    </div>
                    </div>
                    
                    {/* Error Message Component */}
                    {uploadError && (
                        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-3 text-red-400 text-sm animate-in fade-in slide-in-from-top-1">
                            <div className="flex-shrink-0">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <span>{uploadError}</span>
                        </div>
                    )}

                    {songFile && (
                        <div className="mt-6 bg-slate-800 p-4 rounded-lg flex items-center justify-between">
                            <div>
                                <p className="text-white font-semibold">{songFile.name}</p>
                                <p className="text-xs text-slate-400">{(songFile.size / 1024 / 1024).toFixed(2)} MB</p>
                            </div>
                            <button onClick={() => setSongFile(null)} className="text-red-400 hover:text-red-300 text-sm font-semibold">Remove</button>
                        </div>
                    )}
                </>
            )}
          </div>
        );
      case 2:
        const startPercent = (snippet.start / MOCK_SONG_DURATION) * 100;
        const endPercent = (snippet.end / MOCK_SONG_DURATION) * 100;
        const widthPercent = endPercent - startPercent;
        
        return (
            <div>
                <div className="mb-6 bg-slate-800/50 p-4 rounded-lg">
                    <p className="text-xs text-slate-400">Selected Track</p>
                    <p className="text-white font-semibold">{artist} - {title}</p>
                </div>
                <h3 className="font-semibold text-white mb-3">
                    {isReadOnly ? 'Selected Snippet' : 'Select 30-60s Snippet'}
                </h3>
                <div className="bg-slate-800 p-4 rounded-lg">
                    <div className="flex items-center gap-4">
                        <button 
                            type="button" 
                            onClick={handlePlayPause} 
                            className="p-2 bg-slate-700 rounded-full text-white hover:bg-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-colors flex-shrink-0"
                        >
                            {isPlaying ? ICONS.pause : ICONS.play}
                        </button>
                        <div ref={waveformRef} className={`relative flex-1 h-20 flex items-end gap-px select-none ${!isReadOnly ? 'cursor-pointer' : ''}`}>
                            {waveformData.map((h, i) => (
                                <div key={i} className="flex-1 bg-slate-600 rounded-t-sm" style={{ height: `${h * 100}%` }}></div>
                            ))}
                            <div 
                                className={`absolute top-0 h-full bg-purple-500/30 border-x-2 border-purple-400 ${!isReadOnly ? 'cursor-move' : ''}`}
                                style={{ left: `${startPercent}%`, width: `${widthPercent}%` }}
                                onMouseDown={(e) => handleMouseDown(e, 'bar')}
                            >
                                <div 
                                    className={`absolute -left-1.5 top-0 w-3 h-full bg-purple-400 rounded-l ${!isReadOnly ? 'cursor-ew-resize' : ''}`}
                                    onMouseDown={(e) => handleMouseDown(e, 'start')}
                                ></div>
                                <div 
                                    className={`absolute -right-1.5 top-0 w-3 h-full bg-purple-400 rounded-r ${!isReadOnly ? 'cursor-ew-resize' : ''}`}
                                    onMouseDown={(e) => handleMouseDown(e, 'end')}
                                ></div>
                            </div>
                            {isPlaying && (
                                <div 
                                    className="absolute top-0 w-0.5 h-full bg-pink-400 pointer-events-none"
                                    style={{ left: `${startPercent + (widthPercent * playbackProgress / 100)}%` }}
                                ></div>
                            )}
                        </div>
                    </div>
                    
                    {/* Manual Time Inputs */}
                    {!isReadOnly && (
                        <div className="mt-4 flex items-center gap-4 border-t border-slate-700 pt-4">
                            <div className="flex-1">
                                <label className="text-xs text-slate-400 mb-1 block font-semibold">Start Time (mm:ss)</label>
                                <input
                                    type="text"
                                    className={`w-full bg-[#111119] border ${snippetError ? 'border-red-500/50' : 'border-slate-600'} rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 transition-colors`}
                                    value={timeInputStart}
                                    onChange={(e) => handleManualTimeChange('start', e.target.value)}
                                    onFocus={() => setActiveInput('start')}
                                    onBlur={() => setActiveInput(null)}
                                    placeholder="0:30"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="text-xs text-slate-400 mb-1 block font-semibold">End Time (mm:ss)</label>
                                <input
                                    type="text"
                                    className={`w-full bg-[#111119] border ${snippetError ? 'border-red-500/50' : 'border-slate-600'} rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 transition-colors`}
                                    value={timeInputEnd}
                                    onChange={(e) => handleManualTimeChange('end', e.target.value)}
                                    onFocus={() => setActiveInput('end')}
                                    onBlur={() => setActiveInput(null)}
                                    placeholder="1:00"
                                />
                            </div>
                        </div>
                    )}
                    
                    {snippetError ? (
                        <div className="mt-3 text-red-400 text-xs font-semibold flex items-center gap-2 bg-red-500/10 p-2 rounded">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                            {snippetError}
                        </div>
                    ) : (
                        <p className="text-center text-sm text-purple-400 mt-3 font-semibold">Duration: {Math.round(snippet.end - snippet.start)} seconds</p>
                    )}
                </div>
                <audio ref={audioRef} src={audioSrc} preload="auto" />
            </div>
        );
      case 3:
        const hasEnoughCredits = userCredits >= Number(totalBudget);
        return (
            <div>
              <div className="flex flex-col md:flex-row items-start gap-6 mb-6">
                <div className="flex-shrink-0 w-full md:w-40">
                  <label className="block text-sm font-medium text-slate-400 mb-1">Artwork</label>
                  <div 
                    className={`aspect-square w-full bg-[#191924] border-2 border-dashed border-slate-700 rounded-lg flex items-center justify-center ${!isReadOnly ? 'cursor-pointer hover:border-purple-500' : ''} transition-colors`}
                    onClick={() => {
                        if (isReadOnly) return;
                        if(artworkInputRef.current) artworkInputRef.current.value = '';
                        artworkInputRef.current?.click();
                    }}
                    onDrop={(e) => { 
                        if (isReadOnly) return;
                        e.preventDefault(); handleArtworkSelect(e.dataTransfer.files); 
                    }}
                    onDragOver={(e) => e.preventDefault()}
                  >
                    <input type="file" accept="image/*" ref={artworkInputRef} onChange={(e) => handleArtworkSelect(e.target.files)} className="hidden" disabled={isReadOnly} />
                    {artworkUrl ? (
                      <img src={artworkUrl} alt="Campaign artwork" className="w-full h-full object-cover rounded-md" />
                    ) : (
                      <div className="text-center text-slate-400 p-2">
                        <div className="flex justify-center mb-1 text-slate-500">{ICONS.upload}</div>
                        <span className="text-xs font-semibold">Upload Cover</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex-1 w-full space-y-4">
                  <div>
                    <label htmlFor="title" className="block text-sm font-medium text-slate-400 mb-1">Campaign Title</label>
                    <input 
                        type="text" 
                        id="title" 
                        value={title} 
                        onChange={e => setTitle(e.target.value)} 
                        disabled={isReadOnly}
                        className={`w-full bg-[#191924] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`} 
                    />
                  </div>
                  <div>
                    <label htmlFor="artist" className="block text-sm font-medium text-slate-400 mb-1">Artist</label>
                    <input 
                        type="text" 
                        id="artist" 
                        value={artist} 
                        onChange={e => setArtist(e.target.value)} 
                        disabled={isReadOnly}
                        className={`w-full bg-[#191924] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`} 
                    />
                  </div>
                  
                  {/* External Links */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="spotifyUrl" className="block text-sm font-medium text-slate-400 mb-1">
                            Spotify Link <span className="text-slate-600 text-xs font-normal">(optional)</span>
                        </label>
                        <input 
                            type="text" 
                            id="spotifyUrl" 
                            value={spotifyUrl} 
                            onChange={e => setSpotifyUrl(e.target.value)} 
                            disabled={isReadOnly}
                            placeholder="https://open.spotify.com/..."
                            className={`w-full bg-[#191924] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`} 
                        />
                      </div>
                      <div>
                        <label htmlFor="soundcloudUrl" className="block text-sm font-medium text-slate-400 mb-1">
                            SoundCloud Link <span className="text-slate-600 text-xs font-normal">(optional)</span>
                        </label>
                        <input 
                            type="text" 
                            id="soundcloudUrl" 
                            value={soundcloudUrl} 
                            onChange={e => setSoundcloudUrl(e.target.value)} 
                            disabled={isReadOnly}
                            placeholder="https://soundcloud.com/..."
                            className={`w-full bg-[#191924] border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`} 
                        />
                      </div>
                  </div>

                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                     <label className="block text-sm font-medium text-slate-400 mb-2">Platforms</label>
                     <div className="grid grid-cols-3 gap-2">
                        {(['tiktok', 'youtube', 'instagram'] as Platform[]).map(p => (
                           <label key={p} className={`flex flex-col items-center justify-center gap-1 capitalize p-2 rounded-lg border-2 transition-colors ${platforms.includes(p) ? 'border-purple-500 bg-purple-500/10' : 'border-slate-700 bg-[#191924]'} ${!isReadOnly ? 'cursor-pointer hover:border-slate-500' : 'cursor-default opacity-70'}`}>
                             <input type="checkbox" checked={platforms.includes(p)} onChange={() => handlePlatformChange(p)} className="hidden" disabled={isReadOnly} />
                             <span className={platforms.includes(p) ? 'text-purple-400' : 'text-slate-400'}>{ICONS[p]}</span>
                             <span className="text-[10px] text-slate-400">{p}</span>
                           </label>
                        ))}
                     </div>
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-400 mb-2">Content Type</label>
                     <div className="grid grid-cols-3 gap-2">
                        {(Object.values(ContentType)).map(type => (
                           <label key={type} className={`text-center p-3 rounded-lg border-2 text-sm transition-colors ${contentType === type ? 'border-purple-500 bg-purple-500/10 text-white' : 'border-slate-700 bg-[#191924] text-slate-400'} ${!isReadOnly ? 'cursor-pointer hover:border-slate-500' : 'cursor-default opacity-70'}`}>
                             <input type="radio" name="contentType" value={type} checked={contentType === type} onChange={() => setContentType(type)} className="hidden" disabled={isReadOnly} />
                             {type}
                           </label>
                        ))}
                     </div>
                </div>
                <div className="md:col-span-2">
                    <label htmlFor="totalBudget" className="flex justify-between items-baseline text-sm font-medium text-slate-400 mb-1">
                        <span>Total Budget ($)</span>
                        {!hasEnoughCredits && Number(totalBudget) > 0 && !isReadOnly && <span className="text-red-400">Insufficient credits</span>}
                    </label>
                    <input 
                        type="number" 
                        id="totalBudget" 
                        value={totalBudget} 
                        min="20" 
                        step="10" 
                        onChange={e => setTotalBudget(Number(e.target.value))} 
                        disabled={isReadOnly}
                        className={`w-full bg-[#191924] border rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-colors ${!hasEnoughCredits && Number(totalBudget) > 0 && !isReadOnly ? 'border-red-500' : 'border-slate-700'} ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`} 
                    />
                </div>
              </div>
            </div>
        );
      default: return null;
    }
  }
  
  const canLaunch = step === 3 && userCredits >= Number(totalBudget) && totalBudget && Number(totalBudget) >= 20;
  const isEditing = !!initialData;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-[#111119] rounded-xl border border-slate-800 w-full max-w-2xl">
        <div className="p-6 md:p-8 border-b border-slate-800">
            <h2 className="text-xl font-bold text-white mb-1">
                {isReadOnly ? 'Campaign Details' : (isEditing ? 'Edit Campaign' : 'Create New Campaign')}
            </h2>
            <p className="text-sm text-slate-400">
                {isReadOnly ? 'View your campaign details.' : (isEditing ? 'Update your campaign details.' : 'Follow the steps to launch your song promotion.')}
            </p>
        </div>
        <div>
            <div className="p-6 md:p-8">
                {!isEditing && !isReadOnly && <ProgressBar step={step} />}
                {renderStep()}
            </div>
            <div className="flex justify-between items-center gap-4 mt-2 bg-[#0D0D14] p-6 rounded-b-xl border-t border-slate-800">
                <button type="button" onClick={onClose} disabled={isSubmitting || isProcessingAudio} className={`px-4 py-2 rounded-lg text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}>
                    {isReadOnly ? 'Close' : 'Cancel'}
                </button>
                
                <div className="flex gap-4">
                    {step > 1 && <button type="button" onClick={() => setStep(s => s - 1)} disabled={isSubmitting || isProcessingAudio} className="px-4 py-2 rounded-lg text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">Back</button>}
                    
                    {step < 3 ? (
                        <button type="button" onClick={() => setStep(s => s + 1)} disabled={(step === 1 && !songFile && !audioUrl) || isProcessingAudio || (step === 2 && !!snippetError)} className="px-6 py-2 rounded-lg bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">
                            {isReadOnly ? 'Next' : 'Continue'}
                        </button>
                    ) : (
                        !isReadOnly && (
                            <button type="button" onClick={handleSubmit} disabled={!canLaunch || isSubmitting} className="px-6 py-2 rounded-lg bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">
                                {isSubmitting ? (
                                    <div className="flex items-center gap-2">
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>{isEditing ? 'Saving...' : 'Launching...'}</span>
                                    </div>
                                ) : (
                                    isEditing ? 'Save Changes' : 'Launch Campaign'
                                )}
                            </button>
                        )
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default CreateCampaignModal;
