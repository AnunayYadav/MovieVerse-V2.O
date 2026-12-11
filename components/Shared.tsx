
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Film, Star, Eye, Download, X, Check, ArrowLeft, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import { useTvFocus } from '../tvNavigation';

export const TMDB_BASE_URL = "/api/tmdb";
export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
export const TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";

// Global in-memory logo cache to eliminate repetitive TMDB network waterfalls
const logoCache = new Map<string, string | null>();

export async function getMovieLogo(id: number | string, mediaType: string = 'movie', apiKey?: string): Promise<string | null> {
  const key = apiKey || getTmdbKey();
  if (!id || !key) return null;
  const cacheKey = `${mediaType}_${id}`;
  if (logoCache.has(cacheKey)) {
    return logoCache.get(cacheKey) || null;
  }
  try {
    const res = await fetch(`${TMDB_BASE_URL}/${mediaType}/${id}/images?api_key=${key}`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    const logo = data.logos?.find((l: any) => l.iso_639_1 === 'en') || data.logos?.[0];
    const url = logo ? `https://image.tmdb.org/t/p/w300${logo.file_path}` : null;
    logoCache.set(cacheKey, url);
    return url;
  } catch {
    logoCache.set(cacheKey, null);
    return null;
  }
}

// Standard, high-performance in-memory cache for fetch requests
const fetchCache = new Map<string, any>();
export async function cachedFetch(url: string) {
  if (fetchCache.has(url)) {
    return fetchCache.get(url);
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  const data = await response.json();
  fetchCache.set(url, data);
  return data;
}

export const tvFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  return fetch(input, init);
};

// --- CENTRALIZED CONFIGURATION ---

// Helper to safely access env vars in various environments (Vite, CRA, Browser)
export const safeEnv = (key: string) => {
  try {
    // @ts-ignore
    if (typeof process !== 'undefined' && process.env && process.env[key]) return process.env[key];
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) return import.meta.env[key];
  } catch (e) { }
  return "";
};

export const getTmdbKey = (): string => {
  return localStorage.getItem('movieverse_tmdb_key') ||
    safeEnv('VITE_TMDB_API_KEY') ||
    safeEnv('REACT_APP_TMDB_API_KEY') ||
    safeEnv('TMDB_API_KEY') ||
    "";
};

export const getWatchmodeKey = (): string => {
  return safeEnv('VITE_WATCHMODE_API_KEY') || safeEnv('WATCHMODE_API_KEY') || "";
};

// --- UTILITIES ---

export const formatCurrency = (value: number | undefined, region: string = 'US') => {
  if (!value || value === 0) return "N/A";

  if (region === 'IN') {
    const inrValue = value * 84;
    if (inrValue >= 10000000) {
      return `₹${(inrValue / 10000000).toFixed(2)} Cr`;
    }
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(inrValue);
  }

  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
};

export interface BrandLogoProps {
  className?: string;
  size?: number;
  accentColor?: string;
  variant?: 'responsive' | 'full' | 'icon';
}

export const BrandLogo = ({
  className = "",
  size = 32,
  accentColor = "text-red-600",
  variant = "responsive"
}: BrandLogoProps) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return <Film size={size} className={`${accentColor} ${className}`} />;
  }

  if (variant === 'icon') {
    return (
      <img
        src="/movieverse_icon.png"
        alt="MovieVerse"
        className={`object-contain select-none shrink-0 ${className}`}
        style={{ height: size, width: 'auto' }}
        onError={() => setImgError(true)}
      />
    );
  }

  if (variant === 'full') {
    return (
      <img
        src="/movieverse_logo.png"
        alt="MovieVerse"
        className={`object-contain select-none shrink-0 ${className}`}
        style={{ height: size, width: 'auto' }}
        onError={() => setImgError(true)}
      />
    );
  }

  // Responsive: Compact icon on mobile (<md), full logo with brand text on laptop/desktop (>=md)
  return (
    <div className={`inline-flex items-center shrink-0 select-none ${className}`}>
      {/* Mobile Icon */}
      <img
        src="/movieverse_icon.png"
        alt="MovieVerse"
        className="block md:hidden object-contain"
        style={{ height: size, width: 'auto' }}
        onError={() => setImgError(true)}
      />
      {/* Laptop / Desktop Full Text Logo */}
      <img
        src="/movieverse_logo.png"
        alt="MovieVerse"
        className="hidden md:block object-contain"
        style={{ height: size, width: 'auto' }}
        onError={() => setImgError(true)}
      />
    </div>
  );
};

export const AnimeNavIcon = ({ size = 20, className = "" }: { size?: number; className?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M13.5 0.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8 0-5.39-2.5-9.33L13.5 0.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z" />
  </svg>
);

export const MangaNavIcon = ({ size = 20, className = "" }: { size?: number; className?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.41.21.75-.19.75-.55V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z" />
    <path d="M17.5 10.5c.88 0 1.73.09 2.5.26V9.24c-.79-.15-1.64-.24-2.5-.24-1.7 0-3.24.29-4.5.83v1.66c1.13-.64 2.7-.99 4.5-.99z" />
    <path d="M17.5 13.5c.88 0 1.73.09 2.5.26v-1.52c-.79-.15-1.64-.24-2.5-.24-1.7 0-3.24.29-4.5.83v1.66c1.13-.64 2.7-.99 4.5-.99z" />
    <path d="M17.5 16.5c.88 0 1.73.09 2.5.26v-1.52c-.79-.15-1.64-.24-2.5-.24-1.7 0-3.24.29-4.5.83v1.66c1.13-.64 2.7-.99 4.5-.99z" />
  </svg>
);

export const LogoLoader = ({
  className = "",
  onComplete
}: {
  className?: string;
  onComplete?: () => void;
  speed?: number;
} = {}) => {
  React.useEffect(() => {
    if (onComplete) {
      onComplete();
    }
  }, [onComplete]);

  return (
    <div className={`flex items-center justify-center py-12 ${className}`}>
      <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
    </div>
  );
};

export const MovieSkeleton = ({ isAi = false }: { isAi?: boolean; key?: React.Key }) => {
  if (isAi) {
    return (
      <div className="group relative bg-white/5 border border-purple-500/10 rounded-xl overflow-hidden aspect-[16/9] shadow-[0_0_10px_rgba(168,85,247,0.03)]">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 via-purple-500/5 via-pink-500/5 via-white/5 to-transparent -translate-x-full animate-[shimmer_1.6s_infinite]" />
        <div className="absolute bottom-0 left-0 w-full p-4 space-y-3">
          <div className="h-4 bg-white/10 rounded-full w-3/4" />
          <div className="flex justify-between">
            <div className="h-3 bg-white/10 rounded-full w-1/3" />
            <div className="h-3 bg-white/10 rounded-full w-1/4" />
          </div>
        </div>
        <style>{`
          @keyframes shimmer {
            100% { transform: translateX(100%); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="group flex flex-col gap-2 shrink-0 w-full select-none font-sans">
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
      </div>
      <div className="flex flex-col gap-1 px-0.5">
        <div className="h-3.5 bg-white/10 rounded-full w-3/4 animate-pulse" />
        <div className="h-2.5 bg-white/5 rounded-full w-1/2 mt-1 animate-pulse" />
      </div>
      <style>{`
        @keyframes shimmer {
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export const StarRating = ({ rating }: { rating: number | undefined }) => {
  if (rating === undefined || rating === null) return <span className="text-white/30 text-xs italic">NR</span>;
  const numRating = typeof rating === 'number' ? rating : parseFloat(rating);
  if (isNaN(numRating)) return <span className="text-white/30 text-xs italic">NR</span>;

  return (
    <div className="flex items-center gap-1.5 text-yellow-500/90 font-sans">
      <Star size={12} fill="currentColor" />
      <span className="text-sm font-bold text-white/90">
        {numRating.toFixed(1)}
      </span>
    </div>
  );
};

const getMovieAgeInYears = (releaseDateStr?: string): number => {
  if (!releaseDateStr) return 5; // Default to 5 years (classic) if date is unknown
  try {
    const releaseDate = new Date(releaseDateStr);
    const currentDate = new Date();
    const diffMs = currentDate.getTime() - releaseDate.getTime();
    if (isNaN(diffMs) || diffMs < 0) return 0;
    return diffMs / (1000 * 60 * 60 * 24 * 365.25);
  } catch (e) {
    return 5;
  }
};

export const getMovieVerseRating = (
  id: number,
  voteAverage: number,
  popularity: number = 0,
  voteCount: number = 0,
  releaseDate?: string
): number => {
  if (!voteAverage) return 0;

  // 1. Bayesian Quality Score
  const C = 6.8; // average rating
  const M = 1500; // confidence threshold
  const Q = (voteCount * voteAverage + M * C) / (voteCount + M);

  // 2. Confidence Multiplier
  const conf = 1 + 0.05 * Math.min(1, Math.log10(voteCount + 1) / 5);

  // 3. Age Stability Factor
  const ageInYears = getMovieAgeInYears(releaseDate);
  const age = 0.96 + 0.04 * Math.min(1, ageInYears / 5);

  // 4. Popularity Relevance
  const pop = 1 + 0.02 * Math.min(1, Math.log10(popularity + 1) / 4);

  // Final MovieVerse platform score
  let mvRating = Q * conf * age * pop;
  mvRating = Math.max(1.0, Math.min(10.0, mvRating));
  return parseFloat(mvRating.toFixed(1));
};

export const MVRatingBadge = ({ rating, size = 14 }: { rating: number | undefined, size?: number }) => {
  if (rating === undefined || rating === null) return <span className="text-white/30 text-xs italic">NR</span>;
  const numRating = typeof rating === 'number' ? rating : parseFloat(rating);
  if (isNaN(numRating)) return <span className="text-white/30 text-xs italic">NR</span>;

  return (
    <div className="flex items-center gap-1 font-sans">
      <Star size={10} fill="currentColor" className="text-yellow-400" />
      <span className="text-xs font-bold text-white/90">
        {numRating.toFixed(1)}
      </span>
    </div>
  );
};

const MarqueeMovieCard = ({
  movie,
  onClick
}: {
  movie: Movie;
  onClick: () => void;
  key?: string | number;
}) => {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoLoading, setLogoLoading] = useState(true);

  React.useEffect(() => {
    let isMounted = true;
    const type = movie.media_type === 'tv' || (!movie.release_date && movie.first_air_date) ? 'tv' : 'movie';

    getMovieLogo(movie.id, type)
      .then(url => {
        if (isMounted) {
          setLogoUrl(url);
          setLogoLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setLogoLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [movie.id]);

  const backdropUrl = movie.backdrop_path
    ? `${TMDB_IMAGE_BASE}${movie.backdrop_path}`
    : (movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : `https://placehold.co/600x338?text=${encodeURIComponent(movie.title || movie.name || 'No Image')}`);

  return (
    <div
      onClick={onClick}
      className="flex-shrink-0 w-[180px] md:w-[240px] mx-2 aspect-[16/9] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 cursor-pointer shadow-lg hover:scale-105 hover:border-white/15 transition-all duration-500 group relative"
    >
      <img
        src={backdropUrl}
        alt={movie.title || movie.name}
        className="w-full h-full object-cover opacity-60 grayscale group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500"
        loading="lazy"
      />
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

      <div className="absolute inset-0 p-3 flex flex-col justify-end text-left select-none pointer-events-none">
        <div className="min-h-[25px] flex items-end">
          {!logoLoading && logoUrl ? (
            <img
              src={logoUrl}
              alt={movie.title || movie.name}
              className="max-h-[24px] max-w-[85%] object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform duration-300 origin-left"
              loading="lazy"
            />
          ) : (
            <h4 className="text-xs font-bold text-white line-clamp-1 group-hover:text-red-500 transition-colors duration-300 drop-shadow-md">
              {movie.title || movie.name}
            </h4>
          )}
        </div>
      </div>
    </div>
  );
};

export const PosterMarquee = React.memo(({ movies, onMovieClick }: { movies: Movie[], onMovieClick: (m: Movie) => void }) => {
  if (!movies || movies.length === 0) return null;

  // Performance: Take top 20 movies max, then duplicate for marquee effect
  const sourceMovies = movies.slice(0, 20);
  const marqueeMovies = [...sourceMovies, ...sourceMovies];

  return (
    <div className="relative w-full overflow-hidden py-6 border-y border-white/5 bg-black/40 backdrop-blur-sm mb-8 transition-all duration-500">
      <div className="absolute top-0 bottom-0 left-0 w-32 z-10 bg-gradient-to-r from-black to-transparent pointer-events-none" />
      <div className="absolute top-0 bottom-0 right-0 w-32 z-10 bg-gradient-to-l from-black to-transparent pointer-events-none" />
      <div className="flex animate-marquee hover:[animation-play-state:paused]" style={{ width: 'max-content' }}>
        {marqueeMovies.map((movie, index) => (
          <MarqueeMovieCard
            key={`${movie.id}-${index}`}
            movie={movie}
            onClick={() => onMovieClick(movie)}
          />
        ))}
      </div>
      <style>{`
          @keyframes marquee {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
          }
          .animate-marquee {
            animation: marquee 60s linear infinite;
          }
        `}</style>
    </div>
  );
});

export const ImageLightbox = ({ src, images, onClose }: { src: string; images?: string[]; onClose: () => void }) => {
  const [downloading, setDownloading] = useState(false);
  const gallery = React.useMemo(() => {
    const list = (images && images.length > 0 ? images : [src]).filter(Boolean);
    return list.includes(src) ? list : [src, ...list];
  }, [src, images]);

  const [currentIndex, setCurrentIndex] = useState(() => {
    const idx = gallery.indexOf(src);
    return idx >= 0 ? idx : 0;
  });

  useEffect(() => {
    const idx = gallery.indexOf(src);
    setCurrentIndex(idx >= 0 ? idx : 0);
  }, [src, gallery]);

  const hasMultiple = gallery.length > 1;
  const activeSrc = gallery[currentIndex] || src;

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setCurrentIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  }, [hasMultiple, gallery.length]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setCurrentIndex((prev) => (prev + 1) % gallery.length);
  }, [hasMultiple, gallery.length]);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, goPrev, goNext]);

  if (!activeSrc) return null;

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(activeSrc);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `movie-image-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(activeSrc, '_blank');
    } finally {
      setDownloading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[500] bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200 select-none font-sans"
      onClick={onClose}
      onTouchStart={(e) => {
        if (e.touches.length === 1) {
          touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
      }}
      onTouchEnd={(e) => {
        if (!touchStartRef.current || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
        const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
        touchStartRef.current = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) goPrev();
          else goNext();
        }
      }}
    >
      {/* Top Bar: Counter Pill & Close Pill */}
      <div className="fixed top-4 inset-x-4 sm:top-6 sm:inset-x-6 z-30 flex items-center justify-between pointer-events-none">
        {hasMultiple ? (
          <div className="pointer-events-auto liquid-glass-pill px-3.5 py-1.5 rounded-full text-xs font-semibold text-white/85">
            <span className="relative z-10">{currentIndex + 1} / {gallery.length}</span>
          </div>
        ) : <div />}

        <button
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          className="pointer-events-auto w-10 h-10 rounded-full liquid-glass-pill flex items-center justify-center text-white/80 hover:text-white transition-all hover:scale-105 active:scale-95 cursor-pointer"
          title="Close (Esc)"
        >
          <X size={18} className="relative z-10" />
        </button>
      </div>

      {/* Desktop Left / Right Floating Glass Arrows */}
      {hasMultiple && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            className="hidden sm:flex fixed left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full liquid-glass-pill items-center justify-center text-white/80 hover:text-white transition-all hover:scale-105 active:scale-95 cursor-pointer"
            title="Previous (Left Arrow)"
          >
            <ChevronLeft size={20} className="relative z-10" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            className="hidden sm:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full liquid-glass-pill items-center justify-center text-white/80 hover:text-white transition-all hover:scale-105 active:scale-95 cursor-pointer"
            title="Next (Right Arrow)"
          >
            <ChevronRight size={20} className="relative z-10" />
          </button>
        </>
      )}

      {/* Centered Modal Content */}
      <div
        className="relative max-w-full flex flex-col items-center justify-center animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative rounded-2xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.9)] bg-black/40 max-w-[90vw] md:max-w-3xl lg:max-w-4xl max-h-[68vh] flex items-center justify-center">
          <img
            key={activeSrc}
            src={activeSrc}
            className="max-w-full max-h-[68vh] w-auto h-auto object-contain animate-in fade-in duration-200"
            alt="Preview"
          />
        </div>

        {/* Liquid-Glass Action Pill Bar */}
        <div className="mt-4 sm:mt-5 liquid-glass-pill rounded-full p-1.5 flex items-center gap-1.5">
          {hasMultiple && (
            <button
              onClick={(e) => { e.stopPropagation(); goPrev(); }}
              className="relative z-10 sm:hidden w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              title="Previous"
            >
              <ChevronLeft size={16} />
            </button>
          )}
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2 rounded-full liquid-glass-active hover:bg-white/[0.16] text-xs font-semibold tracking-wide transition-all active:scale-95 cursor-pointer"
          >
            {downloading ? <Loader2 size={14} className="animate-spin text-white/80" /> : <Download size={14} className="text-white/90" />}
            <span>{downloading ? 'Downloading...' : 'Download High-Res'}</span>
          </button>
          {hasMultiple && (
            <button
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              className="relative z-10 sm:hidden w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              title="Next"
            >
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

interface MovieCardProps {
  movie: Movie;
  onClick: (m: Movie) => void;
  isWatched: boolean;
  onToggleWatched: (m: Movie) => void;
  horizontal?: boolean;
  className?: string;
}

export const MovieCard = React.memo(React.forwardRef<HTMLDivElement, MovieCardProps>(({ movie, onClick, isWatched, onToggleWatched, horizontal = false, className = '' }, ref) => {
  if (!movie) return null;

  const { ref: focusRef } = useTvFocus({
    onEnterPress: () => onClick(movie)
  });

  const combinedRef = (node: HTMLDivElement | null) => {
    focusRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as any).current = node;
    }
  };

  const resolveImageUrl = (path: any, isBackdrop = false) => {
    if (!path || typeof path !== 'string') return null;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/api/') || path.startsWith('data:')) return path;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${isBackdrop ? TMDB_BACKDROP_BASE : TMDB_IMAGE_BASE}${clean}`;
  };

  const animeCover = (movie as any).coverImage?.extraLarge || (movie as any).coverImage?.large || (movie as any).image;

  const posterUrl = horizontal
    ? (resolveImageUrl(movie.backdrop_path, true) || resolveImageUrl(movie.poster_path) || resolveImageUrl(animeCover) || `https://placehold.co/600x338/111/444?text=${encodeURIComponent(movie.title || movie.name || "Movie")}`)
    : (resolveImageUrl(movie.poster_path) || resolveImageUrl(animeCover) || resolveImageUrl(movie.backdrop_path, true) || `https://placehold.co/320x480/111/444?text=${encodeURIComponent(movie.title || movie.name || "Movie")}`);

  const rating = movie.vote_average;
  const year = (movie.release_date || movie.first_air_date || movie.year || (movie as any).startDate?.year || (movie as any).seasonYear || "").toString().split('-')[0];
  const isFuture = new Date(movie.release_date || `${movie.year || year}-01-01`) > new Date();

  // Progress Bar Logic
  const progress = movie.play_progress || 0;
  const showProgress = progress > 0 && progress < 98;

  if (horizontal) {
    return (
      <div
        ref={combinedRef}
        className="group relative w-full aspect-[16/9] rounded-xl overflow-hidden cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:z-20 hover:scale-[1.03] active:scale-[0.965] hover:shadow-[0_12px_40px_rgba(0,0,0,0.6)] border border-white/5 hover:border-red-500/50 font-sans select-none gpu-layer"
        onClick={() => onClick(movie)}
      >
        <div className="w-full h-full relative bg-white/5">
          <img
            src={posterUrl}
            alt={movie.title || movie.name || "Movie Poster"}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />

          {showProgress && (
            <div className="absolute bottom-0 left-0 w-full h-[3px] bg-white/10 z-20">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-red-600 shadow-[0_0_10px_rgba(255,50,0,0.8)] transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {/* Liquid Glass Overlay on Hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

          {/* Content Overlay */}
          <div className="absolute inset-0 p-3 flex flex-col justify-end select-none pointer-events-none">
            <div className="flex flex-col gap-1">
              {isFuture && (
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-fit bg-red-600/90 backdrop-blur-sm text-white text-[9px] font-bold px-2 py-0.5 rounded-md shadow-lg animate-pulse">COMING SOON</span>
                </div>
              )}
              <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-2 group-hover:text-red-400 transition-colors duration-200 drop-shadow-md leading-tight">
                {movie.title || movie.name}
              </h4>
              <div className="max-h-0 overflow-hidden group-hover:max-h-10 group-hover:mt-1 transition-all duration-300 ease-out opacity-0 group-hover:opacity-100 flex items-center justify-between text-[10px] text-zinc-400 font-semibold">
                <span>{year || 'TBA'}</span>
                {rating && rating > 0 ? (
                  <span className="flex items-center gap-1 font-bold text-zinc-100">
                    <Star size={10} fill="currentColor" className="text-amber-400" />
                    {rating.toFixed(1)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

      </div>
    );
  }

  // Vertical Poster Layout with Details Below
  return (
    <div
      ref={combinedRef}
      className={`group flex flex-col gap-2 shrink-0 ${className || 'w-[125px] sm:w-[145px] md:w-[150px]'} cursor-pointer select-none text-left font-sans transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.965] gpu-layer`}
      onClick={() => onClick(movie)}
    >
      {/* Vertical Poster Container */}
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#0c0d12] border border-white/5 group-hover:border-white/20 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.8)] group-hover:scale-[1.03] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
        <img
          src={posterUrl}
          alt={movie.title || movie.name || "Movie Poster"}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />

        {/* Coming Soon pill */}
        {isFuture && (
          <div className="absolute top-2 left-2 z-20 pointer-events-none">
            <span className="w-fit bg-red-600/90 backdrop-blur-sm text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow tracking-wider uppercase">SOON</span>
          </div>
        )}

        {showProgress && (
          <div className="absolute bottom-0 left-0 w-full h-[3px] bg-white/10 z-20">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-red-600 shadow-[0_0_10px_rgba(255,50,0,0.8)] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

        {/* Details below poster */}
        <div className="flex flex-col px-1 pt-0.5">
          <h4 className="text-xs md:text-sm font-semibold text-zinc-100 line-clamp-2 group-hover:text-red-400 transition-colors duration-200 leading-snug min-h-[32px] md:min-h-[38px] tracking-tight">
            {movie.title || movie.name}
          </h4>
          <div className="flex items-center justify-between mt-1 text-[10px] text-zinc-400 font-medium font-sans">
            <span className="text-zinc-500 font-mono">{year || 'TBA'}</span>
            {rating && rating > 0 ? (
              <span className="flex items-center gap-1 font-bold text-zinc-200">
                <Star size={10} fill="currentColor" className="text-amber-400" />
                {rating.toFixed(1)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    );
}));

interface PersonCardProps {
  person: Movie;
  onClick: (p: any) => void;
}

export const PersonCard = React.memo(React.forwardRef<HTMLDivElement, PersonCardProps>(({ person, onClick }, ref) => {
  if (!person) return null;

  const { ref: focusRef } = useTvFocus({
    onEnterPress: () => onClick(person.id)
  });

  const combinedRef = (node: HTMLDivElement | null) => {
    focusRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as any).current = node;
    }
  };

  const imageUrl = person.profile_path
    ? (person.profile_path.startsWith('http') ? person.profile_path : `${TMDB_IMAGE_BASE}${person.profile_path}`)
    : `https://placehold.co/500x750/111/444?text=${encodeURIComponent(person.name || "Person")}`;

  return (
    <div
      ref={combinedRef}
      className="group relative rounded-full md:rounded-xl overflow-hidden cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-105 active:scale-95 hover:z-20 hover:shadow-xl font-sans gpu-layer"
      onClick={() => onClick(person.id)}
    >
      <div className="aspect-square md:aspect-[2/3] overflow-hidden bg-white/5 relative">
        <img
          src={imageUrl}
          alt={person.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />
        <div className="absolute bottom-0 left-0 w-full p-4 text-center md:text-left">
          <h3 className="text-white font-bold text-xs md:text-lg leading-tight mb-1 line-clamp-1">{person.name}</h3>
          <p className="text-red-400 text-[10px] md:text-xs font-medium uppercase tracking-wider hidden md:block">{person.known_for_department || "Artist"}</p>
        </div>
      </div>
    </div>
  );
}));

export const UserAvatar: React.FC<{
  src?: string | null;
  name?: string;
  className?: string;
}> = ({ src, name, className = 'w-full h-full object-cover' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        key={src}
        src={src}
        alt={name || 'User'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  const initial = (name || 'M').trim().charAt(0).toUpperCase() || 'M';
  return <span aria-hidden="true">{initial}</span>;
};

/**
 * Scores a search result by exact/prefix title match, popularity, vote count, and poster presence.
 */
export const getSearchRelevanceScore = (item: any, rawQuery: string): number => {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return Number(item?.popularity || 0);

  const title = (item?.title || item?.name || '').toLowerCase().trim();
  const exactBoost = title === q ? 2.6 : title.startsWith(q) ? 1.45 : 1;
  const basePop = Number(item?.popularity || 0);
  const normalizedPop = item?.isAnimeDirect ? basePop / 1000 : basePop;
  const voteBoost = Math.log10((Number(item?.vote_count || 0)) + 1) * 12;
  const posterBoost = item?.poster_path ? 1 : 0.25;

  return (normalizedPop + voteBoost) * exactBoost * posterBoost;
};

export const sortSearchItems = (items: any[], query: string): any[] =>
  [...items].sort((a, b) => getSearchRelevanceScore(b, query) - getSearchRelevanceScore(a, query));

/**
 * Zero-lag GPU-accelerated sliding pill indicator.
 * Snaps immediately on initial mount (no page-load slide/lag) and animates smoothly on tab changes.
 */
export function useSlidingPill(activeKey: string | number | null, deps: any[] = []) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });
  const [animate, setAnimate] = useState(false);
  const mountedRef = useRef(false);

  const registerItem = useCallback((key: string | number) => (el: HTMLElement | null) => {
    itemRefs.current[String(key)] = el;
  }, []);

  const measure = useCallback(() => {
    if (activeKey === null || activeKey === undefined) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const el = itemRefs.current[String(activeKey)];
    if (!el) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const left = el.offsetLeft;
    const width = el.offsetWidth;
    setIndicator((prev) => {
      if (prev.left === left && prev.width === width && prev.visible) return prev;
      return { left, width, visible: width > 0 };
    });
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();
    if (!mountedRef.current) {
      mountedRef.current = true;
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setAnimate(true));
      });
      return () => cancelAnimationFrame(raf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  const indicatorStyle: React.CSSProperties = {
    width: indicator.width,
    transform: `translate3d(${indicator.left}px, 0, 0)`,
    opacity: indicator.visible ? 1 : 0,
    willChange: 'transform, width',
  };

  const indicatorClass = animate
    ? 'transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
    : 'transition-none';

  return { containerRef, registerItem, indicatorStyle, indicatorClass };
}
