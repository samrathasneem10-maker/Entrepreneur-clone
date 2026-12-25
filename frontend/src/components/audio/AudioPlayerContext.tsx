'use client';

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Play, Pause, ChevronDown, ChevronUp, X, AudioLines } from 'lucide-react';

export interface AudioArticlePayload {
  slug: string;
  title: string;
  subtitle?: string;
  content?: string;
}

interface AudioPlayerContextValue {
  isPlaying: boolean;
  isPaused: boolean;
  isMinimized: boolean;
  currentSlug: string | null;
  currentTitle: string;
  playbackTime: number;
  totalSeconds: number;
  togglePlayArticle: (article: AudioArticlePayload) => void;
  togglePlayPause: () => void;
  stopAudio: () => void;
  setIsMinimized: (val: boolean) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  }
  return ctx;
}

function stripHtmlForSpeech(html: string): string {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [currentSlug, setCurrentSlug] = useState<string | null>(null);
  const [currentTitle, setCurrentTitle] = useState('');
  const [playbackTime, setPlaybackTime] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(60);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    clearTimer();
    timerRef.current = setInterval(() => {
      setPlaybackTime((t) => t + 1);
    }, 1000);
  };

  const stopAudio = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    clearTimer();
    setIsPlaying(false);
    setIsPaused(false);
    setPlaybackTime(0);
    setIsMinimized(false);
  };

  const togglePlayPause = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!isPlaying) return;

    if (!isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      clearTimer();
    } else {
      window.speechSynthesis.resume();
      setIsPaused(false);
      startTimer();
    }
  };

  const togglePlayArticle = (article: AudioArticlePayload) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in this browser.');
      return;
    }

    // If clicking Listen on the same article already loaded, toggle pause/resume
    if (isPlaying && currentSlug === article.slug) {
      togglePlayPause();
      return;
    }

    window.speechSynthesis.cancel();
    clearTimer();

    const cleanTitle = String(article.title || '').trim();
    const cleanSubtitle = stripHtmlForSpeech(article.subtitle || '');
    const cleanBody = stripHtmlForSpeech(article.content || '');

    const parts = [cleanTitle];
    if (cleanSubtitle && cleanSubtitle.toLowerCase() !== cleanTitle.toLowerCase()) {
      parts.push(cleanSubtitle);
    }
    if (cleanBody) {
      parts.push(cleanBody);
    }

    const fullText = parts.join('. ').replace(/\.\s*\./g, '.').trim();
    const wordCount = fullText ? fullText.split(/\s+/).length : 0;
    const est = Math.max(30, Math.round((wordCount / 150) * 60));

    const utterance = new SpeechSynthesisUtterance(fullText);
    utteranceRef.current = utterance;
    utterance.rate = 1;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.includes('Natural') ||
          v.name.includes('Google') ||
          v.name.includes('Samantha') ||
          v.name.includes('English'))
    );
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      clearTimer();
      setIsPlaying(false);
      setIsPaused(false);
      setPlaybackTime(0);
    };

    utterance.onerror = () => {
      clearTimer();
      setIsPlaying(false);
      setIsPaused(false);
    };

    setCurrentSlug(article.slug);
    setCurrentTitle(cleanTitle);
    setTotalSeconds(est);
    setPlaybackTime(0);
    setIsPaused(false);
    setIsMinimized(false);
    setIsPlaying(true);

    window.speechSynthesis.speak(utterance);
    startTimer();
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{
        isPlaying,
        isPaused,
        isMinimized,
        currentSlug,
        currentTitle,
        playbackTime,
        totalSeconds,
        togglePlayArticle,
        togglePlayPause,
        stopAudio,
        setIsMinimized,
      }}
    >
      {children}
      <GlobalAudioPlayer />
    </AudioPlayerContext.Provider>
  );
};

function GlobalAudioPlayer() {
  const {
    isPlaying,
    isPaused,
    isMinimized,
    currentSlug,
    currentTitle,
    playbackTime,
    totalSeconds,
    togglePlayPause,
    stopAudio,
    setIsMinimized,
  } = useAudioPlayer();
  const pathname = usePathname();
  const router = useRouter();

  if (!isPlaying) return null;

  const handleBackToArticle = () => {
    const targetPath = currentSlug ? `/article/${currentSlug}` : '/';
    if (pathname === targetPath) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      router.push(targetPath);
    }
  };

  if (isMinimized) {
    return (
      <button
        type="button"
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-5 right-5 z-[90] w-12 h-12 rounded-full bg-[#0B2B5C] hover:bg-[#081F44] text-white shadow-2xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105 animate-in fade-in zoom-in-95 duration-200"
        aria-label="Expand audio player"
        title="Expand audio player"
      >
        {isPaused ? (
          <Play className="w-5 h-5 fill-white ml-0.5" />
        ) : (
          <AudioLines className="w-5 h-5 animate-pulse" />
        )}
        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-[#0B2B5C] border border-slate-200 flex items-center justify-center shadow-xs">
          <ChevronUp className="w-3 h-3 stroke-[2.5]" />
        </span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] w-[94%] max-w-[560px] bg-white rounded-2xl shadow-2xl border border-slate-200 px-4 py-3.5 animate-in fade-in slide-in-from-bottom-4 duration-200">
      {/* Back to Read Article Pill */}
      <button
        type="button"
        onClick={handleBackToArticle}
        className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#0B2B5C] hover:bg-[#081F44] text-white text-[10.5px] font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
      >
        <span>&larr; Back to Read Article</span>
        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 inline-block" />
      </button>

      <div className="flex items-center gap-3.5">
        {/* Left Equalizer Circle */}
        <div className="w-10 h-10 rounded-full bg-blue-50 text-[#0B2B5C] flex items-center justify-center shrink-0">
          {isPaused ? (
            <Play className="w-4 h-4 fill-[#0B2B5C] ml-0.5" />
          ) : (
            <AudioLines className="w-5 h-5 animate-pulse" />
          )}
        </div>

        {/* Center Info + Progress */}
        <div className="min-w-0 flex-1">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 truncate">
            UNITED STATES TODAY AUDIO &bull; AI JOURNALIST
          </div>
          <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate mt-0.5">
            {currentTitle}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[10px] font-mono text-slate-500 shrink-0">
              {formatTime(playbackTime)}
            </span>
            <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B2B5C] rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((playbackTime / Math.max(1, totalSeconds)) * 100))}%`,
                }}
              />
            </div>
            <span className="text-[10px] font-mono text-slate-500 shrink-0">
              {formatTime(totalSeconds)}
            </span>
          </div>
        </div>

        {/* Right Controls: Play/Pause, Minimize Down Arrow, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={togglePlayPause}
            className="w-9 h-9 rounded-full bg-[#0B2B5C] hover:bg-[#081F44] text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm"
            aria-label={isPaused ? 'Resume audio' : 'Pause audio'}
          >
            {isPaused ? (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            ) : (
              <Pause className="w-4 h-4 fill-white" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            aria-label="Minimize audio player"
            title="Minimize"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={stopAudio}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
            aria-label="Close audio player"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
