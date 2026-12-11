
import React, { useState, useEffect, Suspense, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Info, Calendar, Clock, Star, Play, Bookmark, Heart, Share2, Clapperboard, Sparkles, Loader2, Tag, MessageCircle, Globe, Facebook, Instagram, Twitter, Film, PlayCircle, Eye, Volume2, VolumeX, Users, ArrowLeft, Lightbulb, DollarSign, Trophy, Tv, Check, Mic2, Video, PenTool, ChevronRight, ChevronDown, Search, Monitor, Plus, Layers, Shield, Building2, Languages, Headphones, Activity, Target, TrendingUp, Cast, AlertCircle, Pause, Download, PieChart as PieChartIcon, Send, BookOpen, Music, Maximize, Newspaper, ExternalLink, ThumbsUp, MoreVertical, ArrowUpRight } from 'lucide-react';
import { Movie, MovieDetails, Season, UserProfile, Keyword, Review, CastMember, CrewMember, CollectionDetails, Genre } from '../types';
import { TMDB_BASE_URL, TMDB_IMAGE_BASE, TMDB_BACKDROP_BASE, formatCurrency, ImageLightbox, PersonCard, MovieCard, tvFetch, useSlidingPill } from '../components/Shared';
import { AwardBadge, FamilyFriendlyBadge, CreditSceneBadge } from './MovieBadges';
import { FullCreditsModal } from './Modals';
import { triggerSystemNotification } from '../services/supabase';
import { useTvFocus, TvFocusButton } from '../tvNavigation';

const fetch = tvFetch;

const isTV = false;

const MoviePlayer = React.lazy(() => import('./MoviePlayer').then(module => ({ default: module.MoviePlayer })));
import { PROVIDERS, getFilteredProviders } from './Providers';
import { useScreenWakeLock } from '../utils/screenWakeLock';

const LANGUAGES_FULL_MAP: Record<string, string> = {
    en: "English",
    hi: "Hindi",
    ja: "Japanese",
    ko: "Korean",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    zh: "Chinese",
    cn: "Chinese",
    ru: "Russian",
    pt: "Portuguese",
    ml: "Malayalam",
    ta: "Tamil",
    te: "Telugu",
    kn: "Kannada",
    pa: "Punjabi",
    bn: "Bengali",
    gu: "Gujarati",
    mr: "Marathi",
    ar: "Arabic",
    tr: "Turkish",
    vi: "Vietnamese",
    th: "Thai",
    id: "Indonesian",
    pl: "Polish",
    nl: "Dutch",
    sv: "Swedish",
    no: "Norwegian",
    da: "Danish",
    fi: "Finnish"
};

const COUNTRIES_FULL_MAP: Record<string, string> = {
    US: "United States",
    IN: "India",
    GB: "United Kingdom",
    CA: "Canada",
    AU: "Australia",
    FR: "France",
    DE: "Germany",
    IT: "Italy",
    JP: "Japan",
    KR: "South Korea",
    ES: "Spain",
    MX: "Mexico",
    BR: "Brazil",
    CN: "China",
    RU: "Russia",
    HK: "Hong Kong",
    TW: "Taiwan",
    SE: "Sweden",
    NL: "Netherlands",
    DK: "Denmark",
    NO: "Norway",
    FI: "Finland",
    NZ: "New Zealand",
    IE: "Ireland",
    ZA: "South Africa",
    CH: "Switzerland",
    AT: "Austria",
    BE: "Belgium"
};

interface MoviePageProps {
    movie: Movie;
    onClose: () => void;
    apiKey: string;
    onPersonClick: (id: number, name?: string, isAniList?: boolean) => void;
    onStudioClick: (id: number | null, name: string, isAnime?: boolean) => void;
    onToggleWatchlist: (m: Movie) => void;
    isWatchlisted: boolean;
    onSwitchMovie: (m: Movie) => void;
    onOpenListModal: (m: Movie) => void;
    onToggleFavorite: (m: Movie) => void;
    isFavorite: boolean;
    isWatched: boolean;
    onToggleWatched: (m: Movie) => void;
    userProfile: UserProfile;
    onKeywordClick: (keyword: Keyword) => void;
    onCollectionClick: (collectionId: number) => void;
    onCompare?: (m: Movie) => void;
    appRegion?: string;
    onProgress?: (movie: Movie, progressData: any) => void;
    onStartWatchParty?: (movie: Movie, season?: number, episode?: number) => void;
    
    // Routing-related props
    initialShowPlayer?: boolean;
    initialPlayParams?: { season: number; episode: number };
    onPlayStateChange?: (playing: boolean, season?: number, episode?: number) => void;
    activeTab?: string;
    onTabChange?: (tab: string) => void;
    showFullCast?: boolean;
    onShowFullCastChange?: (show: boolean) => void;
    showFullCrew?: boolean;
    onShowFullCrewChange?: (show: boolean) => void;
    onCharacterClick?: (id: number) => void;
    onScrollChange?: (scrolled: boolean) => void;
}

const PopularityMeter = ({ score, count }: { score: number; count: number }) => {
    const percentage = Math.round(score * 10);
    const positiveVotes = Math.round((score / 10) * count);
    
    let category = "Unknown";
    let categoryColor = "text-gray-400";
    let categoryBg = "bg-white/5";
    
    if (percentage < 50) {
        category = "SKIP";
        categoryColor = "text-red-500";
        categoryBg = "bg-red-500/10 border-red-500/20";
    } else if (percentage < 70) {
        category = "ONE TIME WATCH";
        categoryColor = "text-orange-400";
        categoryBg = "bg-orange-500/10 border-orange-500/20";
    } else if (percentage < 85) {
        category = "GO FOR IT";
        categoryColor = "text-emerald-400";
        categoryBg = "bg-emerald-500/10 border-emerald-500/20";
    } else {
        category = "PERFECTION";
        categoryColor = "text-purple-400";
        categoryBg = "bg-purple-500/10 border-purple-500/20";
    }

    const radius = 80;
    const circumference = Math.PI * radius;
    const [offset, setOffset] = useState(circumference);

    useEffect(() => {
        const timer = setTimeout(() => {
            const progress = (percentage / 100) * circumference;
            setOffset(circumference - progress);
        }, 400);
        return () => clearTimeout(timer);
    }, [percentage, circumference]);

    const stop1 = "#ef4444"; 
    const stop2 = "#f59e0b"; 
    const stop3 = "#10b981"; 
    const stop4 = "#a855f7"; 

    return (
        <div className="p-5 md:p-10 bg-[#0d0d0d] rounded-3xl md:rounded-[2.5rem] border border-white/5 flex flex-col items-center text-center relative overflow-hidden group shadow-2xl h-full">
            <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[100px] opacity-20 bg-red-600"></div>
            
            <div className="flex items-center gap-3 mb-6 md:mb-10 relative z-10 w-full">
                <div className="p-2.5 rounded-2xl shadow-lg flex items-center justify-center bg-red-500/10 text-red-500 border border-red-500/20">
                    <TrendingUp size={22}/>
                </div>
                <div className="text-left">
                    <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.4em]">Popularity Meter</h3>
                    <p className="text-[9px] text-gray-600 font-bold uppercase tracking-[0.1em] mt-0.5">Audience Analytics</p>
                </div>
            </div>

            <div className="relative w-48 h-28 sm:w-64 sm:h-36 md:w-72 md:h-40 flex-1 flex items-center justify-center">
                <svg className="w-full h-full" viewBox="0 0 200 120" style={{ overflow: 'visible' }}>
                    <defs>
                        <linearGradient id="meterGradientRefined" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor={stop1} />
                            <stop offset="33%" stopColor={stop2} />
                            <stop offset="66%" stopColor={stop3} />
                            <stop offset="100%" stopColor={stop4} />
                        </linearGradient>
                        <filter id="meterGlow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="3.5" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>
                    <path d="M 20 110 A 80 80 0 0 1 180 110" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="16" strokeLinecap="round" />
                    <path d="M 20 110 A 80 80 0 0 1 180 110" fill="none" stroke="url(#meterGradientRefined)" strokeWidth="16" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} filter={isTV ? "none" : "url(#meterGlow)"} className="transition-all duration-[2200ms] ease-out" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-end pb-2">
                    <span className="text-4xl md:text-6xl font-black text-white tracking-tighter drop-shadow-2xl">{percentage}%</span>
                </div>
            </div>
            
            <div className="mt-6 md:mt-8 space-y-3.5 md:space-y-4 relative z-10 w-full flex flex-col items-center">
                <div className={`text-[9px] md:text-[10px] font-black tracking-[0.25em] px-5 py-1.5 md:px-6 md:py-2 rounded-full border shadow-2xl transition-all duration-700 delay-300 animate-in zoom-in-95 ${categoryBg} ${categoryColor}`}>
                    {category}
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                    <span className="text-white text-base md:text-lg font-black">{positiveVotes.toLocaleString()}</span>
                    <span className="opacity-40">/</span>
                    <span>{count.toLocaleString()}</span>
                    <span className="text-[9px] uppercase tracking-widest font-black ml-1">Votes</span>
                </div>
            </div>
        </div>
    );
};

const VibeChart = ({ genres }: { genres: Genre[] }) => {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [animate, setAnimate] = useState(false);

    const chartData = useMemo(() => {
        if (!genres || genres.length === 0) return [];
        
        const displayGenres = genres.slice(0, 4);
        const count = displayGenres.length;
        const baseWeights = count === 1 ? [100] : count === 2 ? [60, 40] : count === 3 ? [50, 30, 20] : [40, 30, 20, 10];
        
        // Use vibrant colors regardless of isGold theme for the chart arcs themselves, as requested
        const palette = ['#f43f5e', '#3b82f6', '#8b5cf6', '#10b981']; 

        return displayGenres.map((g, i) => ({
            name: g.name,
            value: baseWeights[i],
            color: palette[i] || '#333'
        }));
    }, [genres]);

    const total = useMemo(() => chartData.reduce((acc, d) => acc + d.value, 0), [chartData]);
    const radius = 70;
    const circumference = 2 * Math.PI * radius;

    useEffect(() => {
        const timer = setTimeout(() => setAnimate(true), 600);
        return () => clearTimeout(timer);
    }, []);

    const activeItem = hoveredIndex !== null ? chartData[hoveredIndex] : null;

    return (
        <div className="p-5 md:p-10 bg-[#0d0d0d] rounded-3xl md:rounded-[2.5rem] border border-white/5 flex flex-col items-center relative overflow-hidden group shadow-2xl h-full">
            {/* Background Glow consistent with Popularity Meter - stays themed to container */}
            <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[100px] opacity-20 bg-purple-600"></div>
            
            <div className="flex items-center gap-3 mb-6 md:mb-8 relative z-10 w-full">
                <div className="p-2.5 rounded-2xl shadow-lg flex items-center justify-center bg-purple-500/10 text-purple-500 border border-purple-500/20">
                    <PieChartIcon size={22}/>
                </div>
                <div className="text-left">
                    <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-[0.4em]">Vibe Chart</h3>
                    <p className="text-[9px] text-gray-600 font-bold uppercase tracking-[0.1em] mt-0.5">Genre Identity</p>
                </div>
            </div>

            <div className="relative w-40 h-40 md:w-56 md:h-56 flex items-center justify-center mb-6 md:mb-8 z-10">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200" style={{ overflow: 'visible' }}>
                    <defs>
                        <filter id="vibeGlow" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="4" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>
                    {chartData.reduce((acc, segment, i) => {
                        const prevSegments = chartData.slice(0, i);
                        const prevSum = prevSegments.reduce((sum, s) => sum + s.value, 0);
                        const dashArray = (segment.value / total) * circumference;
                        const dashOffset = -(prevSum / total) * circumference;
                        const isHovered = hoveredIndex === i;
                        
                        acc.push(
                            <circle
                                key={i}
                                cx="100"
                                cy="100"
                                r={radius}
                                fill="transparent"
                                stroke={segment.color}
                                strokeWidth={isHovered ? 28 : 22}
                                strokeDasharray={`${animate ? dashArray : 0} ${circumference}`}
                                strokeDashoffset={animate ? dashOffset : 0}
                                strokeLinecap="butt"
                                filter={!isTV && isHovered ? "url(#vibeGlow)" : "none"}
                                pointerEvents="stroke"
                                className="transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer"
                                style={{ opacity: hoveredIndex === null || isHovered ? 1 : 0.4 }}
                                onMouseEnter={() => setHoveredIndex(i)}
                                onMouseLeave={() => setHoveredIndex(null)}
                            />
                        );
                        return acc;
                    }, [] as React.ReactElement[])}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    {/* By default no value is written. Only shows on hover. */}
                    {activeItem && (
                        <div className="animate-in fade-in zoom-in-95 duration-300 flex flex-col items-center" key={`active-${hoveredIndex}`}>
                            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-1">
                                {activeItem.name}
                            </span>
                            <span className="text-2xl md:text-4xl font-black text-white tracking-tighter">
                                {activeItem.value}%
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 md:gap-x-8 gap-y-3 w-full px-1 md:px-2 mt-auto relative z-10">
                {chartData.map((segment, i) => (
                    <div 
                        key={i} 
                        className="flex items-center justify-between gap-3 group/item cursor-pointer"
                        onMouseEnter={() => setHoveredIndex(i)}
                        onMouseLeave={() => setHoveredIndex(null)}
                    >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                            <div 
                                className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all duration-300 ${hoveredIndex === i ? 'scale-125' : 'scale-100'}`} 
                                style={{ 
                                    backgroundColor: segment.color, 
                                    boxShadow: hoveredIndex === i ? `0 0 12px ${segment.color}` : 'none' 
                                }} 
                            />
                            <span className={`text-xs font-bold transition-colors truncate ${hoveredIndex === i ? 'text-white' : 'text-gray-500 group-hover/item:text-gray-300'}`}>{segment.name}</span>
                        </div>
                        <span className={`text-xs font-black transition-colors ${hoveredIndex === i ? 'text-white' : 'text-gray-400 group-hover/item:text-gray-200'}`}>{segment.value}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const MovieDetailsSkeleton = () => (
    <div className="w-full min-h-screen flex flex-col bg-[#0a0a0a] animate-pulse">
        {/* Hero Media Skeleton (matches min-h-[460px] sm:min-h-[500px] md:h-[70vh]) */}
        <div className="relative w-full min-h-[460px] sm:min-h-[500px] md:h-[70vh] shrink-0 bg-white/[0.04] overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.04] to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/45 to-transparent" />

            <div className="absolute bottom-0 left-0 w-full max-w-7xl inset-x-0 mx-auto px-4 sm:px-8 md:px-10 pb-5 sm:pb-10 pt-12 flex flex-col items-center sm:items-start gap-3 sm:gap-3.5">
                {/* Metadata line */}
                <div className="h-3.5 w-36 bg-white/10 rounded-full" />
                {/* Title / Logo */}
                <div className="h-10 sm:h-14 w-56 sm:w-80 bg-white/10 rounded-xl" />
                {/* Spec grid: Directed By | Country | Language */}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-8 gap-y-2 py-1">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="flex flex-col items-center sm:items-start gap-1.5">
                            <div className="h-2.5 w-14 bg-white/10 rounded" />
                            <div className="h-3.5 w-20 bg-white/10 rounded" />
                        </div>
                    ))}
                </div>
                {/* Badges row */}
                <div className="flex items-center justify-center sm:justify-start gap-2">
                    <div className="h-7 w-16 bg-white/10 rounded-lg" />
                    <div className="h-7 w-14 bg-white/10 rounded-lg" />
                    <div className="h-7 w-12 bg-white/10 rounded-lg" />
                </div>
                {/* Action buttons bar */}
                <div className="flex items-center justify-center sm:justify-start gap-2.5 pt-1">
                    <div className="h-10 w-32 bg-white/15 rounded-full" />
                    <div className="h-10 w-24 bg-white/10 rounded-full" />
                    <div className="w-9 h-9 bg-white/10 rounded-full" />
                    <div className="w-9 h-9 bg-white/10 rounded-full" />
                </div>
            </div>
        </div>

        {/* Lower Page Body Skeleton */}
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 md:px-10 pt-6 pb-20 space-y-10">
            {/* Synopsis */}
            <div className="space-y-3 max-w-3xl">
                <div className="h-5 w-28 bg-white/10 rounded-md" />
                <div className="space-y-2">
                    <div className="h-3.5 w-full bg-white/[0.07] rounded" />
                    <div className="h-3.5 w-11/12 bg-white/[0.07] rounded" />
                    <div className="h-3.5 w-3/4 bg-white/[0.07] rounded" />
                </div>
            </div>

            {/* Cast Row */}
            <div className="space-y-4">
                <div className="h-5 w-32 bg-white/10 rounded-md" />
                <div className="flex gap-4 overflow-hidden">
                    {[...Array(7)].map((_, i) => (
                        <div key={i} className="w-24 sm:w-28 shrink-0 flex flex-col items-center gap-2">
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/[0.06] border border-white/5" />
                            <div className="h-3 w-16 bg-white/[0.08] rounded" />
                            <div className="h-2.5 w-12 bg-white/[0.05] rounded" />
                        </div>
                    ))}
                </div>
            </div>

            {/* Similar / Recommendations Row */}
            <div className="space-y-4">
                <div className="h-5 w-40 bg-white/10 rounded-md" />
                <div className="flex gap-4 overflow-hidden">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="w-[125px] sm:w-[145px] md:w-[150px] shrink-0 space-y-2">
                            <div className="w-full aspect-[2/3] rounded-xl bg-white/[0.06] border border-white/5" />
                            <div className="h-3.5 w-4/5 bg-white/[0.08] rounded" />
                            <div className="h-2.5 w-1/2 bg-white/[0.05] rounded" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

const EpisodeListItem = ({ episode, selectedSeason, isExclusive, movie, onPlayStateChangeRef, onProgress, onClick, epThumbnail, epRuntime, epAirDate }: any) => {
    const { ref } = useTvFocus({
        onEnterPress: onClick
    });
    return (
        <div 
            ref={ref}
            onClick={onClick}
            className="flex gap-3 sm:gap-4 p-3 sm:p-4 bg-white/[0.03] hover:bg-white/[0.07] rounded-2xl transition-all cursor-pointer group relative overflow-hidden text-left"
        >
            {/* Thumbnail */}
            <div className="relative aspect-video w-28 sm:w-36 md:w-44 shrink-0 rounded-xl overflow-hidden shadow-md bg-white/[0.04]">
                <img 
                    src={epThumbnail} 
                    alt={episode.name} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                    loading="lazy"
                />
                <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[9px] sm:text-[10px] font-semibold text-white z-10">
                    EP {episode.episode_number}
                </div>
                {isExclusive && (
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                        <div className="p-2 sm:p-2.5 bg-white text-black rounded-full scale-90 group-hover:scale-100 transition-all duration-200 shadow-lg">
                            <Play size={11} fill="currentColor" className="ml-0.5" />
                        </div>
                    </div>
                )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 flex flex-col justify-center">
                <h4 className="text-xs sm:text-sm md:text-base font-semibold text-white leading-tight mb-1 truncate">
                    {episode.name}
                </h4>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] md:text-xs text-white/50 mb-1.5 font-medium">
                    {epRuntime && (
                        <span className="flex items-center gap-1"><Clock size={11} className="text-white/45" /> {epRuntime}</span>
                    )}
                    {epAirDate && (
                        <span className="flex items-center gap-1"><Calendar size={11} className="text-white/45" /> {epAirDate}</span>
                    )}
                    {episode.vote_average > 0 && (
                        <span className="flex items-center gap-1 text-amber-400"><Star size={11} fill="currentColor" /> {episode.vote_average.toFixed(1)}</span>
                    )}
                </div>
                <p className="text-[11px] sm:text-xs text-white/55 leading-relaxed line-clamp-2">
                    {episode.overview || "No synopsis available for this episode."}
                </p>
            </div>
        </div>
    );
};

export const MoviePage: React.FC<MoviePageProps> = ({ 
    movie, onClose, apiKey, onPersonClick, onStudioClick, onToggleWatchlist, isWatchlisted, 
    onSwitchMovie, onOpenListModal, onToggleFavorite, isFavorite, isWatched, onToggleWatched, userProfile,
    onKeywordClick, onCollectionClick, onCompare, appRegion = "US", onProgress, onStartWatchParty,
    initialShowPlayer = false,
    initialPlayParams = { season: 1, episode: 1 },
    onPlayStateChange,
    activeTab: activeTabProp = "overview",
    onTabChange,
    showFullCast: showFullCastProp = false,
    onShowFullCastChange,
    showFullCrew: showFullCrewProp = false,
    onShowFullCrewChange,
    onCharacterClick,
    onScrollChange
}) => {
    const resolvedMediaType = movie.media_type === 'tv' || (!movie.release_date && movie.first_air_date) ? 'tv' : 'movie';
    const onPlayStateChangeRef = useRef(onPlayStateChange);
    const isInitialMountRef = useRef(true);
    const tabChangedByUserRef = useRef(false);
    useEffect(() => {
        onPlayStateChangeRef.current = onPlayStateChange;
    }, [onPlayStateChange]);
    const [details, setDetails] = useState<MovieDetails | null>(null);
    const [collection, setCollection] = useState<CollectionDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);
    const [activeTab, setActiveTab] = useState(activeTabProp || "overview");
    const [selectedSeason, setSelectedSeason] = useState(1);
    const [episodes, setEpisodes] = useState<any[]>([]);
    const [episodesLoading, setEpisodesLoading] = useState(false);
    const [episodeSearch, setEpisodeSearch] = useState("");
    const [viewingImage, setViewingImage] = useState<string | null>(null);
    const [viewingTrailerKey, setViewingTrailerKey] = useState<string | null>(null);

    // Lock body scroll when viewing trailer
    useEffect(() => {
        if (viewingTrailerKey) {
            const originalOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            return () => {
                document.body.style.overflow = originalOverflow;
            };
        }
    }, [viewingTrailerKey]);

    // Keep screen awake while viewing movie trailers
    useScreenWakeLock({
        isActive: !!viewingTrailerKey,
        title: (details?.title || details?.name || movie?.title || movie?.name) ? `${details?.title || details?.name || movie?.title || movie?.name} (Trailer)` : 'Movie Trailer',
        artworkUrl: (details?.poster_path || movie?.poster_path) ? `${TMDB_IMAGE_BASE}${details?.poster_path || movie?.poster_path}` : undefined
    });

    const [localPlayerDismissed, setLocalPlayerDismissed] = useState(false);
    const prevInitialShowPlayerRef = useRef(initialShowPlayer);
    useEffect(() => {
        if (initialShowPlayer && !prevInitialShowPlayerRef.current) {
            setLocalPlayerDismissed(false);
        }
        prevInitialShowPlayerRef.current = initialShowPlayer;
    }, [initialShowPlayer]);

    const showPlayer = !!initialShowPlayer && !localPlayerDismissed;
    const [playParams, setPlayParams] = useState(initialPlayParams);
    const [isTmdbSource, setIsTmdbSource] = useState(false);
    const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});

    const hasAnimationGenre = (details?.genres || movie?.genres)?.some((g: any) => g.id === 16 || g.name === 'Animation') || (movie as any)?.genre_ids?.includes(16);
    const isJapaneseLang = (details?.original_language || movie?.original_language || (movie as any)?.original_language) === 'ja';
    const isAnime = !!((movie as any).isAnimeDirect || (details as any)?.isAnimeDirect || (hasAnimationGenre && isJapaneseLang));

    const isAnimeDirect = !!((movie as any).isAnimeDirect || (details as any)?.isAnimeDirect);

    const isDrama = !!(
      !isAnime &&
      ((details?.original_language || movie?.original_language) === 'ko' || 
       (details?.original_language || movie?.original_language) === 'zh' || 
       (details?.original_language || movie?.original_language) === 'ja' || 
       (details?.original_language || movie?.original_language) === 'th')
    );

    const [aniListId, setAniListId] = useState<number | null>(null);
    const [aniListMedia, setAniListMedia] = useState<any | null>(null);
    const [socialActivities, setSocialActivities] = useState<any[]>([]);
    const [socialActivitiesLoading, setSocialActivitiesLoading] = useState(false);
    const [socialRecommendations, setSocialRecommendations] = useState<any[]>([]);
    const [socialRecommendationsLoading, setSocialRecommendationsLoading] = useState(false);
    const [socialRelations, setSocialRelations] = useState<any[]>([]);
    const [socialPostText, setSocialPostText] = useState("");
    const [aniListReviews, setAniListReviews] = useState<any[]>([]);
    const [aniListReviewsLoading, setAniListReviewsLoading] = useState(false);
    
    // Anime News Network (ANN) states
    const [annNews, setAnnNews] = useState<any[]>([]);
    const [annNewsLoading, setAnnNewsLoading] = useState(false);
    const [annNewsError, setAnnNewsError] = useState<string | null>(null);
    
    // MyDramaList (MDL) states for Asian Dramas
    const [mdlSlug, setMdlSlug] = useState<string | null>(null);
    const [mdlDetails, setMdlDetails] = useState<any | null>(null);
    const [mdlCast, setMdlCast] = useState<any[]>([]);
    const [mdlEpisodes, setMdlEpisodes] = useState<any[]>([]);
    const [mdlEpisodesLoading, setMdlEpisodesLoading] = useState(false);
    const [mdlReviews, setMdlReviews] = useState<any[]>([]);
    const [mdlRecs, setMdlRecs] = useState<any[]>([]);
    const [mdlLoading, setMdlLoading] = useState(false);
    
    // Custom Seasons Dropdown State
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isCastApiAvailable, setIsCastApiAvailable] = useState(false);
    const [autoPlayChecked, setAutoPlayChecked] = useState(true);
    const [autoNextChecked, setAutoNextChecked] = useState(true);
    const [autoSkipChecked, setAutoSkipChecked] = useState(false);

    useEffect(() => {
        if (showPlayer && playParams.season) {
            setSelectedSeason(playParams.season);
        }
    }, [showPlayer, playParams.season]);
    const [castDeviceName, setCastDeviceName] = useState("");
    const [isCasting, setIsCasting] = useState(false);
    const [showCastModal, setShowCastModal] = useState(false);
    const [isCastPlaying, setIsCastPlaying] = useState(true);
    const [castVolume, setCastVolume] = useState(1);
    const [selectedCastProviderId, setSelectedCastProviderId] = useState(() => {
        const defaultId = isAnime ? 'vidnest_animepahe' : 'vidstuck';
        if (typeof window !== 'undefined') {
            const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
            const stored = localStorage.getItem(key);
            if (!stored || stored === 'auto' || stored === 'auto_select' || !PROVIDERS.some(p => p.id === stored)) {
                return defaultId;
            }
            if (isAnime && !getFilteredProviders(true, false, true).some(p => p.id === stored)) {
                return defaultId;
            }
            return stored;
        }
        return defaultId;
    });
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [selectedProviderId, setSelectedProviderId] = useState(() => {
        const defaultId = isAnime ? 'vidnest_animepahe' : 'vidstuck';
        if (typeof window !== 'undefined') {
            const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
            const stored = localStorage.getItem(key);
            if (!stored || stored === 'auto' || stored === 'auto_select' || !PROVIDERS.some(p => p.id === stored)) {
                return defaultId;
            }
            if (isAnime && !getFilteredProviders(true, false, true).some(p => p.id === stored)) {
                return defaultId;
            }
            return stored;
        }
        return defaultId;
    });
    const [isProviderDropdownOpen, setIsProviderDropdownOpen] = useState(false);
    const [isMobileProviderDropdownOpen, setIsMobileProviderDropdownOpen] = useState(false);
    const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
    const providerDropdownRef = useRef<HTMLDivElement>(null);
    const mobileProviderDropdownRef = useRef<HTMLDivElement>(null);
    const moreActionsRef = useRef<HTMLDivElement>(null);

    const [showDownloadModal, setShowDownloadModal] = useState(false);
    const [downloadSeason, setDownloadSeason] = useState(1);
    const [downloadEpisode, setDownloadEpisode] = useState(1);
    const [activeDownloadUrl, setActiveDownloadUrl] = useState<string | null>(null);
    const [nyaaTorrents, setNyaaTorrents] = useState<any[]>([]);
    const [nyaaLoading, setNyaaLoading] = useState(false);
    const [nyaaError, setNyaaError] = useState<string | null>(null);
    const [visibleNyaaCount, setVisibleNyaaCount] = useState(10);

    const handleProviderChange = (providerId: string) => {
        setSelectedProviderId(providerId);
        setSelectedCastProviderId(providerId);
        if (typeof window !== 'undefined') {
            const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
            localStorage.setItem(key, providerId);
        }
    };

    useEffect(() => {
        const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
        const defaultId = isAnime ? 'vidnest_animepahe' : 'vidstuck';
        let preferred = defaultId;
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem(key);
            preferred = (!stored || stored === 'auto' || stored === 'auto_select') ? defaultId : stored;
            if (!PROVIDERS.some(p => p.id === preferred) || (isAnime && !getFilteredProviders(true, false, true).some(p => p.id === preferred))) {
                preferred = defaultId;
                localStorage.setItem(key, defaultId);
            }
        }
        setSelectedProviderId(preferred);
        setSelectedCastProviderId(preferred);
    }, [isAnime]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
            if (providerDropdownRef.current && !providerDropdownRef.current.contains(event.target as Node)) {
                setIsProviderDropdownOpen(false);
            }
            if (mobileProviderDropdownRef.current && !mobileProviderDropdownRef.current.contains(event.target as Node)) {
                setIsMobileProviderDropdownOpen(false);
            }
            if (moreActionsRef.current && !moreActionsRef.current.contains(event.target as Node)) {
                setIsMoreActionsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);
    // Media category and pagination states
    const [mediaCategory, setMediaCategory] = useState<'backdrops' | 'posters' | 'logos'>('backdrops');
    const [visibleImagesCount, setVisibleImagesCount] = useState(12);

    useEffect(() => {
        setVisibleImagesCount(12);
    }, [mediaCategory, activeTab]);

    // Next Airing Episode and Characters for Anime
    const [nextAiringEpisode, setNextAiringEpisode] = useState<any | null>(null);
    const [animeCharacters, setAnimeCharacters] = useState<any[]>([]);
    const [animeStaff, setAnimeStaff] = useState<any[]>([]);
    const [charactersLoading, setCharactersLoading] = useState(false);
    const [charactersError, setCharactersError] = useState<string | null>(null);
    const [animeRelations, setAnimeRelations] = useState<any[]>([]);
    const [matchingRelationId, setMatchingRelationId] = useState<number | null>(null);
    const lastFetchedAnimeRef = useRef<string | null>(null);
    const lastFetchedEpisodesRef = useRef<string | null>(null);
    const [animeThemes, setAnimeThemes] = useState<{ openings: string[], endings: string[] } | null>(null);
    const [themesLoading, setThemesLoading] = useState(false);

    useEffect(() => {
        if (!details) {
            lastFetchedAnimeRef.current = null;
            setNextAiringEpisode(null);
            setAnimeCharacters([]);
            setAnimeRelations([]);
            setAniListId(null);
            return;
        }

        const isAnimeLocal = (details as any).isAnimeDirect || (details.genres?.some((g: any) => g.id === 16) && details.original_language === 'ja');
        if (!isAnimeLocal) {
            lastFetchedAnimeRef.current = null;
            setNextAiringEpisode(null);
            setAnimeCharacters([]);
            setAnimeRelations([]);
            setAniListId(null);
            return;
        }

        if (lastFetchedAnimeRef.current === details.id.toString()) {
            return; // Prevent duplicate fetch / infinite loop
        }
        lastFetchedAnimeRef.current = details.id.toString();

        const title = details.name || details.original_name || details.title || details.original_title;
        if (!title) return;

        const cleanTitle = title.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();

        setCharactersLoading(true);
        setCharactersError(null);

        // Check if there is a cached map
        const cachedId = (details as any).isAnimeDirect ? details.id.toString() : localStorage.getItem(`movieverse_anilist_map_${details.id}`);
        const variables: any = {};
        let query = "";

        if (cachedId) {
            setAniListId(parseInt(cachedId, 10));
            variables.id = parseInt(cachedId, 10);
            query = `
              query ($id: Int) {
                Media(id: $id, type: ANIME) {
                  id
                  idMal
                  format
                  source
                  season
                  seasonYear
                  averageScore
                  popularity
                  duration
                  status
                  bannerImage
                  coverImage { extraLarge large medium }
                  trailer { id site thumbnail }
                  studios(isMain: true) { edges { node { id name } } }
                  nextAiringEpisode {
                    airingAt
                    timeUntilAiring
                    episode
                  }
                  characters(sort: [ROLE, RELEVANCE, ID], perPage: 18) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                      voiceActors(language: JAPANESE) {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                    }
                  }
                  staff(perPage: 12) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                        }
                        image {
                          large
                        }
                      }
                    }
                  }
                  relations {
                    edges {
                      relationType
                      node {
                        id
                        title {
                          userPreferred
                          english
                          romaji
                        }
                        type
                        status
                        format
                        startDate {
                          year
                        }
                        coverImage {
                          large
                        }
                        bannerImage
                      }
                    }
                  }
                }
              }
            `;
        } else {
            variables.search = cleanTitle;
            query = `
              query ($search: String) {
                Media(search: $search, type: ANIME) {
                  id
                  idMal
                  format
                  source
                  season
                  seasonYear
                  averageScore
                  popularity
                  duration
                  status
                  bannerImage
                  coverImage { extraLarge large medium }
                  trailer { id site thumbnail }
                  studios(isMain: true) { edges { node { id name } } }
                  nextAiringEpisode {
                    airingAt
                    timeUntilAiring
                    episode
                  }
                  characters(sort: [ROLE, RELEVANCE, ID], perPage: 18) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                      voiceActors(language: JAPANESE) {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                    }
                  }
                  staff(perPage: 12) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                        }
                        image {
                          large
                        }
                      }
                    }
                  }
                  relations {
                    edges {
                      relationType
                      node {
                        id
                        title {
                          userPreferred
                          english
                          romaji
                        }
                        type
                        status
                        format
                        startDate {
                          year
                        }
                        coverImage {
                          large
                        }
                        bannerImage
                      }
                    }
                  }
                }
              }
            `;
        }

        fetch('/api/anilist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                query,
                variables
            })
        })
        .then(res => res.json())
        .then(json => {
            const media = json?.data?.Media;
            if (media) {
                setAniListId(media.id);
                setAniListMedia(media);
                localStorage.setItem(`movieverse_anilist_map_${details.id}`, media.id.toString());

                if (media.nextAiringEpisode) {
                    setNextAiringEpisode(media.nextAiringEpisode);
                } else {
                    setNextAiringEpisode(null);
                }

                if (media.characters?.edges) {
                    setAnimeCharacters(media.characters.edges);
                } else {
                    setAnimeCharacters([]);
                }

                if (media.staff?.edges) {
                    setAnimeStaff(media.staff.edges);
                } else {
                    setAnimeStaff([]);
                }

                if (media.relations?.edges) {
                    setAnimeRelations(media.relations.edges);
                } else {
                    setAnimeRelations([]);
                }

                // Enrich details
                setDetails((prev: any) => {
                    if (!prev) return prev;
                    
                    // Map voice actors to cast
                    const cast = (media.characters?.edges || []).map((edge: any) => {
                        const voiceActor = edge.voiceActors?.[0];
                        const charNode = edge.node;
                        return {
                            id: voiceActor?.id || charNode.id,
                            name: voiceActor?.name?.userPreferred || voiceActor?.name?.full || charNode.name.userPreferred || 'Unknown Actor',
                            character: charNode.name.userPreferred || charNode.name.full || 'Character',
                            profile_path: voiceActor?.image?.large || charNode.image.large || null,
                            isAnimeCharacter: true,
                            characterId: charNode.id,
                            isAniListStaff: true
                        };
                    });

                    // Map staff to crew
                    const crew = (media.staff?.edges || []).map((edge: any) => {
                        const staffNode = edge.node;
                        return {
                            id: staffNode.id,
                            name: staffNode.name.userPreferred || staffNode.name.full || 'Unknown Staff',
                            job: edge.role || 'Staff',
                            profile_path: staffNode.image?.large || null,
                            isAniListStaff: true
                        };
                    });

                    return {
                        ...prev,
                        idMal: prev.idMal || media.idMal,
                        status: prev.status || media.status,
                        format: prev.format || media.format,
                        source: prev.source || media.source,
                        studio: prev.studio || media.studios?.edges?.[0]?.node?.name,
                        studioId: prev.studioId || media.studios?.edges?.[0]?.node?.id,
                        season: prev.season || media.season,
                        seasonYear: prev.seasonYear || media.seasonYear,
                        averageScore: prev.averageScore || media.averageScore,
                        popularity: prev.popularity || media.popularity,
                        duration: prev.duration || media.duration,
                        credits: {
                            ...prev.credits,
                            cast: prev.credits?.cast?.length ? prev.credits.cast : cast,
                            crew: prev.credits?.crew?.length ? prev.credits.crew : crew
                        }
                    };
                });
            } else {
                setNextAiringEpisode(null);
                setAnimeCharacters([]);
                setAnimeStaff([]);
                setAnimeRelations([]);
                setAniListId(null);
            }
            setCharactersLoading(false);
        })
        .catch(err => {
            console.error("Error fetching AniList anime details:", err);
            setNextAiringEpisode(null);
            setAnimeCharacters([]);
            setAnimeStaff([]);
            setAnimeRelations([]);
            setCharactersError(err.message || "Failed to load anime characters");
            setCharactersLoading(false);
        });
    }, [details?.id]);
 
    useEffect(() => {
        const malId = (details as any)?.idMal;
        if (!malId || !isAnime) {
            setAnimeThemes(null);
            return;
        }

        let isMounted = true;
        setThemesLoading(true);

        fetch(`https://api.jikan.moe/v4/anime/${malId}/themes`)
            .then(res => {
                if (!res.ok) throw new Error();
                return res.json();
            })
            .then(data => {
                if (isMounted && data?.data) {
                    setAnimeThemes({
                        openings: data.data.openings || [],
                        endings: data.data.endings || []
                    });
                }
            })
            .catch(() => {
                if (isMounted) setAnimeThemes(null);
            })
            .finally(() => {
                if (isMounted) setThemesLoading(false);
            });

        return () => { isMounted = false; };
    }, [details?.idMal, isAnime]);

    const handleVoiceActorClick = useCallback(async (e: React.MouseEvent, vaName: string) => {
        e.stopPropagation();
        if (!apiKey) return;
        try {
            const res = await fetch(`${TMDB_BASE_URL}/search/person?api_key=${apiKey}&query=${encodeURIComponent(vaName)}`);
            if (res.ok) {
                const searchData = await res.json();
                const person = searchData.results?.[0];
                if (person) {
                    onPersonClick(person.id);
                } else {
                    console.warn(`No TMDB person found for voice actor: ${vaName}`);
                }
            }
        } catch (err) {
            console.error("Failed to search voice actor on TMDB:", err);
        }
    }, [apiKey, onPersonClick]);

    const toggleReviewExpand = (reviewId: string) => {
        setExpandedReviews(prev => ({
            ...prev,
            [reviewId]: !prev[reviewId]
        }));
    };

    // Fetch MyDramaList details for Asian Dramas
    useEffect(() => {
        if (!details) {
            setMdlSlug(null);
            setMdlDetails(null);
            setMdlCast([]);
            setMdlEpisodes([]);
            setMdlEpisodesLoading(false);
            setMdlReviews([]);
            setMdlRecs([]);
            return;
        }

        if (!isDrama) {
            setMdlSlug(null);
            setMdlDetails(null);
            setMdlCast([]);
            setMdlEpisodes([]);
            setMdlEpisodesLoading(false);
            setMdlReviews([]);
            setMdlRecs([]);
            return;
        }

        const title = details.name || details.original_name || details.title || details.original_title;
        if (!title) return;

        const cleanTitle = title.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();

        setMdlLoading(true);

        // Check if there is a cached map for this TMDB ID to MDL Slug
        const cacheKey = `movieverse_drama_mdl_slug_map_${details.id}`;
        const cachedSlug = localStorage.getItem(cacheKey);

        const fetchAllMdlData = async (slug: string) => {
            setMdlSlug(slug);
            // 1. Fetch Details
            try {
                const detRes = await window.fetch(`/api/drama/api/id/${slug}`);
                if (detRes.ok) {
                    const detData = await detRes.json();
                    setMdlDetails(detData);
                }
            } catch (err) {
                console.error("MDL Details fetch error:", err);
            }

            // 2. Fetch Cast
            try {
                const castRes = await window.fetch(`/api/drama/api/id/${slug}/cast`);
                if (castRes.ok) {
                    const castData = await castRes.json();
                    setMdlCast(castData.cast || []);
                }
            } catch (err) {
                console.error("MDL Cast fetch error:", err);
            }

            // 3. Fetch Episodes
            try {
                setMdlEpisodesLoading(true);
                const epRes = await window.fetch(`/api/drama/api/id/${slug}/episodes/all`);
                if (epRes.ok) {
                    const epData = await epRes.json();
                    setMdlEpisodes(epData.episodes || []);
                }
            } catch (err) {
                console.error("MDL Episodes fetch error:", err);
            } finally {
                setMdlEpisodesLoading(false);
            }

            // 4. Fetch Reviews
            try {
                const revRes = await window.fetch(`/api/drama/api/id/${slug}/reviews`);
                if (revRes.ok) {
                    const revData = await revRes.json();
                    setMdlReviews(revData.reviews || []);
                }
            } catch (err) {
                console.error("MDL Reviews fetch error:", err);
            }

            // 5. Fetch Recs
            try {
                const recRes = await window.fetch(`/api/drama/api/id/${slug}/recs`);
                if (recRes.ok) {
                    const recData = await recRes.json();
                    setMdlRecs(recData.recs || []);
                }
            } catch (err) {
                console.error("MDL Recs fetch error:", err);
            }

            setMdlLoading(false);
        };

        if (cachedSlug) {
            fetchAllMdlData(cachedSlug);
        } else {
            // Search MDL scraper by title
            window.fetch(`/api/drama/api/search/q/${encodeURIComponent(cleanTitle)}`)
                .then(res => {
                    if (!res.ok) throw new Error("Search failed");
                    return res.json();
                })
                .then(data => {
                    if (data.results && data.results.length > 0) {
                        const slug = data.results[0].slug;
                        localStorage.setItem(cacheKey, slug);
                        fetchAllMdlData(slug);
                    } else {
                        setMdlLoading(false);
                    }
                })
                .catch(err => {
                    console.error("Error searching MDL:", err);
                    setMdlLoading(false);
                });
        }
    }, [details, isDrama]);

    useEffect(() => {
      if (aniListId) {
        // Fetch recommendations & relations
        const fetchRecommendations = async () => {
          setSocialRecommendationsLoading(true);
          try {
            const q = `
              query ($mediaId: Int) {
                Media(id: $mediaId) {
                  relations {
                    edges {
                      relationType
                      node {
                        id
                        type
                        format
                        title {
                          userPreferred
                          english
                          romaji
                          native
                        }
                        coverImage { large }
                        startDate { year }
                      }
                    }
                  }
                  recommendations(page: 1, perPage: 12, sort: RATING_DESC) {
                    nodes {
                      id
                      rating
                      mediaRecommendation {
                        id
                        title {
                          userPreferred
                          english
                          romaji
                          native
                        }
                        coverImage { large }
                        bannerImage
                        startDate { year }
                      }
                    }
                  }
                }
              }
            `;
            const res = await window.fetch('/api/anilist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({ query: q, variables: { mediaId: aniListId } })
            });
            const json = await res.json();
            setSocialRecommendations(json.data?.Media?.recommendations?.nodes || []);
            setSocialRelations(json.data?.Media?.relations?.edges || []);
          } catch (e) {
            console.error("Failed to fetch recommendations and relations:", e);
          } finally {
            setSocialRecommendationsLoading(false);
          }
        };

        fetchRecommendations();

        if (activeTab === 'social') {
          // Fetch activities
          const fetchActivities = async () => {
            setSocialActivitiesLoading(true);
            try {
              const q = `
                query ($mediaId: Int) {
                  Page(page: 1, perPage: 15) {
                    activities(mediaId: $mediaId, sort: ID_DESC) {
                      ... on ListActivity {
                        id
                        userId
                        type
                        status
                        progress
                        replyCount
                        likeCount
                        createdAt
                        user {
                          name
                          avatar { large }
                        }
                      }
                      ... on TextActivity {
                        id
                        userId
                        type
                        text
                        replyCount
                        likeCount
                        createdAt
                        user {
                          name
                          avatar { large }
                        }
                      }
                    }
                  }
                }
              `;
              const res = await window.fetch('/api/anilist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ query: q, variables: { mediaId: aniListId } })
              });
              const json = await res.json();
              setSocialActivities(json.data?.Page?.activities || []);
            } catch (e) {
              console.error("Failed to fetch social activities:", e);
            } finally {
              setSocialActivitiesLoading(false);
            }
          };
          fetchActivities();
        }
      }
    }, [activeTab, aniListId]);

    useEffect(() => {
      if (activeTab === 'reviews' && aniListId) {
        const fetchReviews = async () => {
          setAniListReviewsLoading(true);
          try {
            const q = `
              query ($mediaId: Int) {
                Media(id: $mediaId) {
                  reviews(limit: 10, sort: [RATING_DESC, ID]) {
                    nodes {
                      id
                      summary
                      body(asHtml: false)
                      rating
                      ratingAmount
                      score
                      createdAt
                      user {
                        name
                        avatar { large }
                      }
                    }
                  }
                }
              }
            `;
            const res = await window.fetch('/api/anilist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({ query: q, variables: { mediaId: aniListId } })
            });
            const json = await res.json();
            setAniListReviews(json.data?.Media?.reviews?.nodes || []);
          } catch (e) {
            console.error("Failed to fetch AniList reviews:", e);
          } finally {
            setAniListReviewsLoading(false);
          }
        };
        fetchReviews();
      }
    }, [activeTab, aniListId]);

    const localPostsForThisAnime = React.useMemo(() => {
      try {
        const saved = localStorage.getItem('movieverse_local_posts');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.filter((p: any) => p.media?.id === aniListId);
          }
        }
      } catch (e) {}
      return [];
    }, [aniListId, socialActivities]);

    const [likedSocialIds, setLikedSocialIds] = useState<number[]>(() => {
      try {
        const saved = localStorage.getItem('movieverse_local_likes');
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    });

    const handleToggleSocialLike = useCallback((activityId: number) => {
      setLikedSocialIds((prev) => {
        const exists = prev.includes(activityId);
        const next = exists ? prev.filter((id) => id !== activityId) : [...prev, activityId];
        try {
          localStorage.setItem('movieverse_local_likes', JSON.stringify(next));
        } catch {}
        return next;
      });
    }, []);

    const combinedSocialActivities = React.useMemo(() => {
      const seen = new Set<number>();
      const merged: any[] = [];
      [...localPostsForThisAnime, ...socialActivities].forEach((item) => {
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      });
      return merged.sort((a, b) => b.createdAt - a.createdAt);
    }, [localPostsForThisAnime, socialActivities]);

    const handleSocialPostSubmit = () => {
      if (!socialPostText.trim() || !aniListId || !details) return;
      
      let currentUser = { name: "Guest User", avatar: "" };
      try {
        const savedProfile = localStorage.getItem('movieverse_profile');
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile);
          if (parsed && parsed.name) {
            currentUser = { name: parsed.name, avatar: parsed.avatar };
          }
        }
      } catch (e) {}

      const newPost = {
        id: Date.now(),
        userId: 999999,
        type: 'TEXT',
        text: socialPostText,
        replyCount: 0,
        likeCount: 0,
        createdAt: Math.floor(Date.now() / 1000),
        user: {
          id: 999999,
          name: currentUser.name,
          avatar: {
            large: currentUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name)}&background=ef4444&color=fff`
          }
        },
        media: {
          id: aniListId,
          title: {
            userPreferred: details.name || details.title,
            english: details.title || details.name
          },
          coverImage: {
            large: details.poster_path ? `https://image.tmdb.org/t/p/w500${details.poster_path}` : ''
          }
        },
        isLocal: true
      };

      try {
        const saved = localStorage.getItem('movieverse_local_posts');
        const currentPosts = saved ? JSON.parse(saved) : [];
        const updated = [newPost, ...currentPosts];
        localStorage.setItem('movieverse_local_posts', JSON.stringify(updated));
      } catch (e) {}

      setSocialActivities(prev => [newPost, ...prev]);
      setSocialPostText("");
    };
    
    const [showFullCast, setShowFullCast] = useState(showFullCastProp);
    const [showFullCrew, setShowFullCrew] = useState(showFullCrewProp);

    useEffect(() => {
        const origHtmlOverflow = document.documentElement.style.overflow;
        const origBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        return () => {
            document.documentElement.style.overflow = origHtmlOverflow;
            document.body.style.overflow = origBodyOverflow;
        };
    }, []);

    useEffect(() => { setActiveTab(activeTabProp || "overview"); }, [activeTabProp]);
    useEffect(() => {
        const isUrlDriven = typeof window !== 'undefined' && window.location.pathname.includes('/watch');
        if (!isUrlDriven) return;

        setPlayParams(initialPlayParams);
        if (initialPlayParams.season) {
            setSelectedSeason(initialPlayParams.season);
            setDownloadSeason(initialPlayParams.season);
        }
        if (initialPlayParams.episode) {
            setDownloadEpisode(initialPlayParams.episode);
        }
    }, [initialPlayParams.season, initialPlayParams.episode]);
    useEffect(() => { setShowFullCast(showFullCastProp); }, [showFullCastProp]);
    useEffect(() => { setShowFullCrew(showFullCrewProp); }, [showFullCrewProp]);

    // Only notify parent of tab changes that were initiated by the USER (clicking a tab),
    // not by prop-sync or movie-fetch resets. This prevents the ping-pong loop.
    useEffect(() => {
        if (tabChangedByUserRef.current && onTabChange && activeTab !== activeTabProp) {
            tabChangedByUserRef.current = false;
            onTabChange(activeTab);
        }
    }, [activeTab, onTabChange, activeTabProp]);

    useEffect(() => {
        if (onShowFullCastChange && showFullCast !== showFullCastProp) {
            onShowFullCastChange(showFullCast);
        }
    }, [showFullCast, onShowFullCastChange, showFullCastProp]);

    useEffect(() => {
        if (onShowFullCrewChange && showFullCrew !== showFullCrewProp) {
            onShowFullCrewChange(showFullCrew);
        }
    }, [showFullCrew, onShowFullCrewChange, showFullCrewProp]);

    const [videoLoaded, setVideoLoaded] = useState(false);
    const [isMuted, setIsMuted] = useState(true);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    
    const timelineContainerRef = useRef<HTMLDivElement>(null);
    const activeTimelineItemRef = useRef<HTMLDivElement>(null);
    const hasCenteredTimeline = useRef<number | null>(null);

    const isExclusive = true;
    const accentText = "text-red-500";
    const accentBg = "bg-red-500";
    const accentShadow = "shadow-red-600/50";

    const [isClosing, setIsClosing] = useState(false);
    const handleClose = () => {
        setIsClosing(true);
        setTimeout(onClose, 240);
    };

    const handleShare = () => {
        const type = isAnime ? 'anime' : resolvedMediaType;
        const shareUrl = `${window.location.origin}/${type}/${movie.id}`;
        navigator.clipboard.writeText(shareUrl)
            .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
                triggerSystemNotification("Link Copied!", `Share link for "${displayData.title}" copied to clipboard.`);
            })
            .catch((err) => {
                console.error("Failed to copy link: ", err);
            });
    };

    // Initialize Chromecast SDK
    useEffect(() => {
        const initializeCast = () => {
            try {
                const castContext = (window as any).cast?.framework?.CastContext.getInstance();
                if (castContext) {
                    const appId = (window as any).chrome?.cast?.media?.DEFAULT_MEDIA_RECEIVER_APP_ID || 'CC1AD845';
                    const joinPolicy = (window as any).chrome?.cast?.AutoJoinPolicy?.ORIGIN_SCOPED || 'origin_scoped';
                    castContext.setOptions({
                        receiverApplicationId: appId,
                        autoJoinPolicy: joinPolicy
                    });
                    
                    // Listen for session events
                    const contextEvent = (window as any).cast.framework.CastContextEventType;
                    castContext.addEventListener(contextEvent.SESSION_STATE_CHANGED, (event: any) => {
                        const state = event.sessionState;
                        const sessionState = (window as any).cast.framework.SessionState;
                        
                        if (state === sessionState.SESSION_STARTED || state === sessionState.SESSION_RESUMED) {
                            const session = castContext.getCurrentSession();
                            if (session) {
                                const device = session.getCastDevice();
                                setCastDeviceName(device?.friendlyName || "Chromecast Device");
                                setIsCasting(true);
                                triggerSystemNotification("Chromecast Connected", `Casting to ${device?.friendlyName || "TV"}`);
                            }
                        } else if (state === sessionState.SESSION_ENDED || state === sessionState.NO_SESSION) {
                            setIsCasting(false);
                            setCastDeviceName("");
                        }
                    });
                    
                    setIsCastApiAvailable(true);
                    
                    // Check if already connected
                    const activeSession = castContext.getCurrentSession();
                    if (activeSession) {
                        const device = activeSession.getCastDevice();
                        setCastDeviceName(device?.friendlyName || "Chromecast Device");
                        setIsCasting(true);
                    }
                }
            } catch (err) {
                console.warn("Failed to initialize Chromecast SDK:", err);
            }
        };

        // If Cast API is already loaded
        if ((window as any).chrome?.cast && (window as any).cast?.framework) {
            initializeCast();
        } else {
            // Set global callback for Cast framework loading
            const existingCallback = (window as any).__onGCastApiAvailable;
            (window as any).__onGCastApiAvailable = (isAvailable: boolean) => {
                if (existingCallback) existingCallback(isAvailable);
                if (isAvailable) {
                    initializeCast();
                }
            };
        }
    }, []);

    useEffect(() => {
        return () => {
            // Stop casting when the MovieDetails modal is closed/unmounted
            try {
                const castContext = (window as any).cast?.framework?.CastContext.getInstance();
                if (castContext) {
                    const activeSession = castContext.getCurrentSession();
                    if (activeSession) {
                        castContext.endCurrentSession(true);
                    }
                }
            } catch (e) {
                console.warn("Error stopping cast session on unmount:", e);
            }
        };
    }, []);

    const handleStartCast = async () => {
        try {
            const castContext = (window as any).cast?.framework?.CastContext.getInstance();
            if (castContext) {
                let session = castContext.getCurrentSession();
                if (!session) {
                    await castContext.requestSession();
                    session = castContext.getCurrentSession();
                }
                if (session) {
                    setShowCastModal(false);
                    handleWatchClick(); // Opens local player which automatically casts the direct decrypted stream
                }
            }
        } catch (err) {
            console.error("Failed to request Cast session:", err);
            setShowCastModal(false);
            handleWatchClick();
        }
    };

    const handleCastPlayPause = () => {
        try {
            const session = (window as any).cast?.framework?.CastContext.getInstance()?.getCurrentSession();
            const mediaSession = session?.getSessionObj()?.media?.[0];
            if (mediaSession) {
                if (isCastPlaying) {
                    mediaSession.pause(null, () => setIsCastPlaying(false), (err: any) => console.error(err));
                } else {
                    mediaSession.play(null, () => setIsCastPlaying(true), (err: any) => console.error(err));
                }
            } else {
                setIsCastPlaying(!isCastPlaying);
            }
        } catch (e) {
            console.warn("Error toggling cast playback:", e);
        }
    };

    const handleCastVolumeChange = (newVolume: number) => {
        try {
            setCastVolume(newVolume);
            const session = (window as any).cast?.framework?.CastContext.getInstance()?.getCurrentSession();
            if (session) {
                session.setReceiverVolumeLevel(newVolume);
            }
        } catch (e) {
            console.warn("Error setting receiver volume:", e);
        }
    };

    const handleStopCasting = () => {
        try {
            const castContext = (window as any).cast?.framework?.CastContext.getInstance();
            if (castContext) {
                castContext.endCurrentSession(true);
                setIsCasting(false);
                setCastDeviceName("");
            }
        } catch (e) {
            console.warn("Error stopping cast session:", e);
        }
    };

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showDownloadModal) {
                    if (activeDownloadUrl) {
                        setActiveDownloadUrl(null);
                    } else {
                        setShowDownloadModal(false);
                    }
                    e.stopPropagation();
                    return;
                }
                if (viewingImage) {
                    setViewingImage(null);
                    e.stopPropagation();
                    return;
                }
                if (showFullCast) {
                    setShowFullCast(false);
                    e.stopPropagation();
                    return;
                }
                if (showFullCrew) {
                    setShowFullCrew(false);
                    e.stopPropagation();
                    return;
                }
                if (showPlayer && isTV) {
                    onPlayStateChangeRef.current?.(false);
                    e.stopPropagation();
                    return;
                }
                handleClose();
                e.stopPropagation();
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [showPlayer, showFullCast, showFullCrew, viewingImage, showDownloadModal, activeDownloadUrl]);

    useEffect(() => {
        if (movie.last_watched_data?.season) {
            setPlayParams({ 
                season: movie.last_watched_data.season, 
                episode: movie.last_watched_data.episode || 1 
            });
            setSelectedSeason(movie.last_watched_data.season);
        } else if ((movie as any).initial_season) {
            setPlayParams({
                season: (movie as any).initial_season,
                episode: 1
            });
            setSelectedSeason((movie as any).initial_season);
        }
    }, [movie]);

    useEffect(() => {
        if (!apiKey || !movie.id) return;
        setLoading(true);
        setDetails(null);
        setCollection(null);
        hasCenteredTimeline.current = null;
        
        const type = resolvedMediaType;

        if ((movie as any).isAnimeDirect) {
            // Fetch from AniList directly
            const query = `
              query ($id: Int) {
                Media(id: $id, type: ANIME) {
                  id
                  idMal
                  title {
                    userPreferred
                    english
                    romaji
                    native
                  }
                  coverImage {
                    extraLarge
                    large
                    color
                  }
                  bannerImage
                  description
                  season
                  seasonYear
                  status
                  episodes
                  duration
                  averageScore
                  popularity
                  genres
                  startDate { year month day }
                  trailer { id site }
                  nextAiringEpisode { episode }
                  format
                  source
                  studios(isMain: true) { edges { node { id name } } }
                  characters(sort: [ROLE, RELEVANCE, ID], perPage: 18) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                      voiceActors(language: JAPANESE) {
                        id
                        name {
                          userPreferred
                          full
                        }
                        image {
                          large
                          medium
                        }
                      }
                    }
                  }
                  staff(perPage: 12) {
                    edges {
                      role
                      node {
                        id
                        name {
                          userPreferred
                        }
                        image {
                          large
                        }
                      }
                    }
                  }
                }
              }
            `;
            fetch('/api/anilist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ query, variables: { id: movie.id } })
            })
            .then(res => res.json())
            .then(json => {
                const media = json?.data?.Media;
                if (media) {
                    // Map voice actors to cast
                    const cast = (media.characters?.edges || []).map((edge: any) => {
                        const voiceActor = edge.voiceActors?.[0];
                        const charNode = edge.node;
                        return {
                            id: voiceActor?.id || charNode.id,
                            name: voiceActor?.name?.userPreferred || voiceActor?.name?.full || charNode.name.userPreferred || 'Unknown Actor',
                            character: charNode.name.userPreferred || charNode.name.full || 'Character',
                            profile_path: voiceActor?.image?.large || charNode.image.large || null,
                            isAnimeCharacter: true,
                            characterId: charNode.id,
                            isAniListStaff: true
                        };
                    });

                    // Map staff to crew
                    const crew = (media.staff?.edges || []).map((edge: any) => {
                        const staffNode = edge.node;
                        return {
                            id: staffNode.id,
                            name: staffNode.name.userPreferred || staffNode.name.full || 'Unknown Staff',
                            job: edge.role || 'Staff',
                            profile_path: staffNode.image?.large || null,
                            isAniListStaff: true
                        };
                    });

                    const mappedDetails: any = {
                        id: media.id,
                        idMal: media.idMal,
                        name: media.title.english || media.title.userPreferred,
                        original_name: media.title.romaji,
                        title: media.title.english || media.title.userPreferred,
                        original_title: media.title.romaji,
                        overview: media.description?.replace(/<\/?[^>]+(>|$)/g, "") || '',
                        backdrop_path: media.bannerImage || media.coverImage?.extraLarge || media.coverImage?.large,
                        poster_path: media.coverImage?.large || media.coverImage?.extraLarge,
                        genres: media.genres?.map((g: string, idx: number) => ({ id: idx, name: g })) || [],
                        vote_average: media.averageScore ? media.averageScore / 10 : 0,
                        vote_count: media.popularity || 100,
                        popularity: media.popularity || 0,
                        first_air_date: media.startDate?.year ? `${media.startDate.year}-${String(media.startDate.month || 1).padStart(2, '0')}-${String(media.startDate.day || 1).padStart(2, '0')}` : '',
                        release_date: media.startDate?.year ? `${media.startDate.year}-${String(media.startDate.month || 1).padStart(2, '0')}-${String(media.startDate.day || 1).padStart(2, '0')}` : '',
                        number_of_seasons: 1,
                        number_of_episodes: media.episodes || (media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : null),
                        seasons: [{
                            id: media.id,
                            season_number: 1,
                            name: media.title.english || media.title.userPreferred,
                            episode_count: media.episodes || (media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : null),
                            air_date: media.startDate?.year ? `${media.startDate.year}-01-01` : ''
                        }],
                        isAnimeDirect: true,
                        original_language: 'ja',
                        status: media.status,
                        format: media.format,
                        source: media.source,
                        studio: media.studios?.edges?.[0]?.node?.name,
                        studioId: media.studios?.edges?.[0]?.node?.id,
                        season: media.season,
                        seasonYear: media.seasonYear,
                        averageScore: media.averageScore,
                        duration: media.duration,
                        credits: {
                            cast,
                            crew
                        }
                    };
                    setDetails(mappedDetails);
                    setAniListId(media.id);
                    setAniListMedia(media);

                    // Match with TMDB TV Show to get full TMDB Seasons structure and auto-select matched season
                    if (apiKey) {
                        const titleToSearch = (media.title.english || media.title.userPreferred || media.title.romaji || '')
                            .replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();

                        fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${encodeURIComponent(titleToSearch)}`)
                            .then(res => res.json())
                            .then(searchData => {
                                const targetYear = media.startDate?.year || media.seasonYear;
                                const fullTitle = (media.title.english || media.title.userPreferred || media.title.romaji || '').toLowerCase();

                                // For animated media, strictly prefer TMDB Animation genre (genre ID 16) across all languages
                                const animeCandidates = (searchData.results || []).filter((item: any) => 
                                    item.genre_ids?.includes(16)
                                );
                                const candidates = animeCandidates.length > 0 ? animeCandidates : (searchData.results || []);

                                // 1. First priority: Filter candidate with closest release year to AniList start date
                                let bestMatch: any = null;
                                if (targetYear) {
                                    let minDiff = Infinity;
                                    for (const item of candidates) {
                                        if (!item.first_air_date) continue;
                                        const itemYear = new Date(item.first_air_date).getFullYear();
                                        const diff = Math.abs(itemYear - targetYear);
                                        if (diff < minDiff) {
                                            minDiff = diff;
                                            bestMatch = item;
                                        }
                                    }
                                }

                                // 2. Second priority: Candidate with exact/subtitle title match
                                if (!bestMatch) {
                                    bestMatch = candidates.find((item: any) => {
                                        if (!item.name) return false;
                                        const nameLower = item.name.toLowerCase();
                                        return fullTitle.includes(nameLower) || nameLower.includes(fullTitle);
                                    });
                                }

                                const tmdbMatch = bestMatch || candidates[0] || searchData.results?.[0];

                                 if (tmdbMatch && tmdbMatch.id) {
                                    fetch(`${TMDB_BASE_URL}/tv/${tmdbMatch.id}?api_key=${apiKey}`)
                                        .then(res => res.json())
                                        .then(tvData => {
                                            if (tvData && tvData.seasons && tvData.seasons.length > 0) {
                                                const activeSeasons = tvData.seasons.filter((s: any) => s.season_number > 0 && s.episode_count > 0);
                                                const allSeasons = tvData.seasons.filter((s: any) => s.season_number > 0);

                                                setDetails((prev: any) => {
                                                    if (!prev) return prev;
                                                    return {
                                                        ...prev,
                                                        tmdbShowId: tvData.id,
                                                        number_of_seasons: allSeasons.length,
                                                        seasons: allSeasons,
                                                    };
                                                });

                                                // Check if user has valid saved watch history for this show
                                                const hasValidLastWatched = movie.last_watched_data?.season && activeSeasons.some((s: any) => s.season_number === movie.last_watched_data.season);

                                                if (hasValidLastWatched) {
                                                    setSelectedSeason(movie.last_watched_data.season);
                                                    setPlayParams(prev => ({ ...prev, season: movie.last_watched_data.season }));
                                                } else {
                                                    const startDateObj = media.startDate;
                                                    const targetTime = (startDateObj?.year && startDateObj?.month && startDateObj?.day) 
                                                        ? new Date(startDateObj.year, startDateObj.month - 1, startDateObj.day).getTime() 
                                                        : null;

                                                    const validSeasonsToScan = activeSeasons.length > 0 ? activeSeasons : allSeasons;

                                                    if (targetTime && !isNaN(targetTime) && validSeasonsToScan.length > 1) {
                                                        setEpisodesLoading(true);
                                                        Promise.all(validSeasonsToScan.map((s: any) => 
                                                            fetch(`${TMDB_BASE_URL}/tv/${tvData.id}/season/${s.season_number}?api_key=${apiKey}`)
                                                                .then(r => r.json())
                                                                .catch(() => null)
                                                        )).then(seasonsData => {
                                                            let bestSeasonNumber = validSeasonsToScan[0].season_number;
                                                            let minDiff = Infinity;

                                                            seasonsData.forEach(seasonRes => {
                                                                if (!seasonRes || !seasonRes.episodes) return;
                                                                for (const ep of seasonRes.episodes) {
                                                                    if (!ep.air_date) continue;
                                                                    const epTime = new Date(ep.air_date).getTime();
                                                                    if (isNaN(epTime)) continue;
                                                                    const diff = Math.abs(epTime - targetTime);
                                                                    if (diff < minDiff) {
                                                                        minDiff = diff;
                                                                        bestSeasonNumber = seasonRes.season_number;
                                                                    }
                                                                }
                                                            });

                                                            setSelectedSeason(bestSeasonNumber);
                                                            setPlayParams(prev => ({ ...prev, season: bestSeasonNumber }));
                                                        }).catch(() => {
                                                            const fallback = matchLocalSeason({ title: media.title, seasonYear: media.seasonYear, startDate: media.startDate }, tvData.seasons);
                                                            setSelectedSeason(fallback);
                                                            setPlayParams(prev => ({ ...prev, season: fallback }));
                                                        });
                                                    } else {
                                                        const matchedSeasonNumber = matchLocalSeason({ title: media.title, seasonYear: media.seasonYear, startDate: media.startDate }, tvData.seasons);
                                                        setSelectedSeason(matchedSeasonNumber);
                                                        setPlayParams(prev => ({ ...prev, season: matchedSeasonNumber }));
                                                    }
                                                }
                                            }
                                        })
                                        .catch(err => console.error("TMDB TV detail fetch failed for anime:", err));
                                }
                            })
                            .catch(err => console.error("TMDB TV search failed for anime:", err));
                    }
                }
                setLoading(false);
            })
            .catch(() => setLoading(false));
        } else {
            fetch(`${TMDB_BASE_URL}/${type}/${movie.id}?api_key=${apiKey}&append_to_response=credits,reviews,videos,release_dates,watch/providers,external_ids,similar,images,content_ratings,seasons,keywords`)
                .then(res => {
                    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                    return res.json();
                })
                .then(data => {
                    setDetails(data);
                    if (data.belongs_to_collection?.id) {
                        fetch(`${TMDB_BASE_URL}/collection/${data.belongs_to_collection.id}?api_key=${apiKey}`)
                            .then(res => {
                                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                                return res.json();
                            })
                            .then(colData => {
                                if (colData.parts) {
                                    colData.parts.sort((a: Movie, b: Movie) => {
                                        return new Date(a.release_date || '9999').getTime() - new Date(b.release_date || '9999').getTime();
                                    });
                                }
                                setCollection(colData);
                            })
                            .catch(err => console.error("Collection fetch error", err));
                    }
                    setLoading(false);
                    if (data.seasons && data.seasons.length > 0) {
                        const validSeasons = data.seasons.filter((s: Season) => s.season_number > 0 && (s.episode_count === undefined || s.episode_count === null || s.episode_count > 0));
                        const isCurrentValid = validSeasons.some((s: Season) => s.season_number === selectedSeason);
                        if (!isCurrentValid && validSeasons.length > 0) {
                            const firstSeason = validSeasons.find((s: Season) => s.season_number === 1) || validSeasons[0];
                            setSelectedSeason(firstSeason.season_number);
                            setPlayParams(prev => ({ ...prev, season: firstSeason.season_number }));
                        }
                    }
                })
                .catch(() => setLoading(false));
        }

        // On initial mount, RESPECT the props (initialShowPlayer, activeTabProp)
        // so that URL-driven state like /tv/123/watch/1/3 or /tv/123/seasons works.
        // Only reset on subsequent movie switches (e.g., clicking a similar movie).
        if (isInitialMountRef.current) {
            isInitialMountRef.current = false;
        } else {
            setActiveTab("overview");
            onPlayStateChangeRef.current?.(false);
        }

        setVideoLoaded(false); 
        setIsMuted(true); 
        setEpisodes([]);
        lastFetchedEpisodesRef.current = null;
        setEpisodeSearch("");
        setExpandedReviews({});
        setAnimeThemes(null);
    }, [movie.id, apiKey, resolvedMediaType]);



    useEffect(() => {
        const isTvShow = movie.media_type === 'tv' || !!(details && details.first_air_date);
        if (!isTvShow || !movie.id || (activeTab !== 'seasons' && !showPlayer)) return;
        
        const targetTvId = details?.tmdbShowId || (!((movie as any).isAnimeDirect) ? movie.id : null);
        const currentKey = `${movie.id}-${targetTvId || 'no-tmdb'}-${selectedSeason}`;
        if (lastFetchedEpisodesRef.current === currentKey) {
            return;
        }
        lastFetchedEpisodesRef.current = currentKey;

        let isMounted = true;
        setEpisodesLoading(true);

        const fetchConsumetFallback = () => {
            if (!details) {
                if (isMounted) setEpisodesLoading(false);
                return;
            }
            fetch(`/api/anime?action=episodes&anilistId=${details.id}`)
                .then(res => res.json())
                .then(data => {
                    if (isMounted) {
                        const fetchedEpisodes = (data.episodes || []).map((ep: any) => ({
                            episode_number: ep.number,
                            name: ep.title || `Episode ${ep.number}`,
                            overview: ep.description || '',
                            still_path: ep.image || null,
                            air_date: ep.airdate || '',
                            id: ep.id
                        }));
                        if (fetchedEpisodes.length > 0) {
                            setEpisodes(fetchedEpisodes);
                        }
                    }
                })
                .catch(err => console.error("Error fetching Consumet fallback episodes", err))
                .finally(() => {
                    if (isMounted) setEpisodesLoading(false);
                });
        };

        if (targetTvId && apiKey) {
            fetch(`${TMDB_BASE_URL}/tv/${targetTvId}/season/${selectedSeason}?api_key=${apiKey}`)
                .then(res => {
                    if (!res.ok) throw new Error("Failed to fetch TMDB season");
                    return res.json();
                })
                .then(data => {
                    if (isMounted) {
                        if (data.episodes && data.episodes.length > 0) {
                            setEpisodes(data.episodes);
                            setEpisodesLoading(false);
                        } else if ((movie as any).isAnimeDirect) {
                            fetchConsumetFallback();
                        } else {
                            setEpisodes([]);
                            setEpisodesLoading(false);
                        }
                    }
                })
                .catch(err => {
                    console.error("TMDB episode fetch error:", err);
                    if (isMounted) {
                        if ((movie as any).isAnimeDirect) {
                            fetchConsumetFallback();
                        } else {
                            setEpisodes([]);
                            setEpisodesLoading(false);
                        }
                    }
                });
        } else if ((movie as any).isAnimeDirect && details) {
            fetchConsumetFallback();
        } else {
            setEpisodesLoading(false);
        }
            
        return () => { isMounted = false; };
    }, [movie.id, selectedSeason, apiKey, activeTab, details, showPlayer]);

    useEffect(() => {
        if (!episodes || episodes.length === 0 || !details) return;
        const startDateObj = (details as any).startDate;
        const targetDateStr = (startDateObj?.year ? `${startDateObj.year}-${String(startDateObj.month || 1).padStart(2, '0')}-${String(startDateObj.day || 1).padStart(2, '0')}` : null) || details.first_air_date || details.release_date;
        if (!targetDateStr) return;

        const targetTime = new Date(targetDateStr).getTime();
        if (isNaN(targetTime)) return;

        let matchedEpNumber: number | null = null;
        let minDiff = Infinity;

        for (const ep of episodes) {
            if (!ep.air_date) continue;
            const epTime = new Date(ep.air_date).getTime();
            if (isNaN(epTime)) continue;
            const diff = Math.abs(epTime - targetTime);
            if (diff < minDiff) {
                minDiff = diff;
                matchedEpNumber = ep.episode_number;
            }
        }

        if (!matchedEpNumber && episodes.length > 0) {
            matchedEpNumber = episodes[episodes.length - 1].episode_number;
        }

        if (matchedEpNumber) {
            const epNum = matchedEpNumber;
            setDownloadEpisode(epNum);
            setTimeout(() => {
                const el = document.getElementById(`episode-card-${epNum}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.classList.add('ring-2', 'ring-red-500', 'ring-offset-2', 'ring-offset-black');
                    setTimeout(() => {
                        el.classList.remove('ring-2', 'ring-red-500', 'ring-offset-2', 'ring-offset-black');
                    }, 2500);
                }
            }, 350);
        }
    }, [episodes, details]);

    useEffect(() => {
        if (!timelineContainerRef.current || !activeTimelineItemRef.current || hasCenteredTimeline.current === movie.id) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) {
                const container = timelineContainerRef.current;
                const item = activeTimelineItemRef.current;
                if (container && item) {
                    const scrollLeft = item.offsetLeft - (container.offsetWidth / 2) + (item.offsetWidth / 2);
                    container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
                    hasCenteredTimeline.current = movie.id;
                    observer.disconnect();
                }
            }
        }, { threshold: 0.1 });
        observer.observe(timelineContainerRef.current);
        return () => observer.disconnect();
    }, [collection, movie.id]);

    const handleWatchClick = () => {
        setIsTmdbSource(false);
        const hasResume = movie.last_watched_data && movie.last_watched_data.current_time && movie.last_watched_data.current_time > 0;
        const isCurrentResumable = hasResume && (!isTv || (movie.last_watched_data.season === playParams.season && movie.last_watched_data.episode === playParams.episode));
        const currentResumeTime = isCurrentResumable ? (movie.last_watched_data?.current_time || 0) : 0;

        setLocalPlayerDismissed(false);
        onPlayStateChangeRef.current?.(true, playParams.season, playParams.episode);
        if (onProgress) {
            onProgress(movie, { 
                currentTime: currentResumeTime, 
                duration: movie.last_watched_data?.duration || 3600, 
                event: 'time', 
                season: playParams.season, 
                episode: playParams.episode 
            });
        }
    };
    const handlePlayerProgress = (data: any) => {
        if (onProgress) {
            onProgress(movie, { ...data, season: playParams.season, episode: playParams.episode });
        }
    };

    const toggleMute = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (iframeRef.current && iframeRef.current.contentWindow) {
            const newMuted = !isMuted;
            setIsMuted(newMuted);
            iframeRef.current.contentWindow.postMessage(JSON.stringify({ 'event': 'command', 'func': newMuted ? 'mute' : 'unMute', 'args': [] }), '*');
        }
    };

    const displayData = { ...movie, ...details } as MovieDetails;
    if (movie.backdrop_path) {
        displayData.backdrop_path = movie.backdrop_path;
    }
    if (movie.title) {
        displayData.title = movie.title;
    }
    if (movie.name) {
        displayData.name = movie.name;
    }
    const sortedRelations = useMemo(() => {
        if (!animeRelations || animeRelations.length === 0) return [];
        const animeOnly = animeRelations.filter((edge: any) => edge.node?.type === 'ANIME');
        return animeOnly.sort((a: any, b: any) => {
            const yA = a.node?.startDate?.year || 9999;
            const yB = b.node?.startDate?.year || 9999;
            return yA - yB;
        });
    }, [animeRelations]);

    const relationCategories = useMemo(() => {
        if (!sortedRelations || sortedRelations.length === 0) return [];
        
        const categories: { key: string; title: string; formats: string[]; items: any[] }[] = [
            { key: 'TV', title: 'TV Series', formats: ['TV', 'TV_SHORT'], items: [] },
            { key: 'MOVIE', title: 'Movies', formats: ['MOVIE'], items: [] },
            { key: 'OVA', title: 'OVAs', formats: ['OVA'], items: [] },
            { key: 'SPECIAL', title: 'Specials', formats: ['SPECIAL'], items: [] },
            { key: 'ONA', title: 'ONAs & Web Anime', formats: ['ONA'], items: [] },
            { key: 'OTHER', title: 'Music & Other Relations', formats: [], items: [] },
        ];

        sortedRelations.forEach((edge: any) => {
            const fmt = (edge.node?.format || '').toUpperCase();
            const matched = categories.find(c => c.formats.includes(fmt));
            if (matched) {
                matched.items.push(edge);
            } else {
                const otherCat = categories.find(c => c.key === 'OTHER');
                if (otherCat) otherCat.items.push(edge);
            }
        });

        return categories.filter(cat => cat.items.length > 0);
    }, [sortedRelations]);

    const RELATION_COLORS: Record<string, string> = {
        PREQUEL: 'bg-emerald-600/80 text-white border-emerald-500/30',
        SEQUEL: 'bg-red-600/80 text-white border-red-500/30',
        PARENT: 'bg-blue-600/80 text-white border-blue-500/30',
        SIDE_STORY: 'bg-purple-600/80 text-white border-purple-500/30',
        SPIN_OFF: 'bg-indigo-600/80 text-white border-indigo-500/30',
        ALTERNATIVE: 'bg-amber-600/80 text-white border-amber-500/30',
        SUMMARY: 'bg-zinc-600/80 text-white border-zinc-500/30',
    };

    const getRelationBadgeClass = (rel: string) => {
        return RELATION_COLORS[rel] || 'bg-zinc-800/80 text-zinc-300 border-white/5';
    };

    const formatRelationType = (rel: string) => {
        return rel.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    };

    const formatMediaFormat = (fmt: string) => {
        if (!fmt) return 'Anime';
        const clean = fmt.replace(/_/g, ' ');
        return clean.split(' ').map(w => {
            const u = w.toUpperCase();
            if (u === 'TV' || u === 'OVA' || u === 'ONA') return u;
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        }).join(' ');
    };

    const matchLocalSeason = (anime: any, tmdbSeasons: any[]): number => {
        if (!tmdbSeasons || tmdbSeasons.length === 0) return 1;

        // Filter out season 0 (Specials) AND filter out unreleased empty future seasons (episode_count === 0 or air_date in far future)
        const validSeasons = tmdbSeasons.filter(s => 
            s.season_number > 0 && 
            (s.episode_count === undefined || s.episode_count === null || s.episode_count > 0) &&
            (!s.air_date || new Date(s.air_date).getTime() <= Date.now() + 60 * 86400 * 1000)
        );

        const activeSeasons = validSeasons.length > 0 
            ? validSeasons 
            : tmdbSeasons.filter(s => s.season_number > 0 && s.episode_count > 0);

        const fallbackSeason = activeSeasons.length > 0 
            ? activeSeasons[activeSeasons.length - 1].season_number 
            : (tmdbSeasons.find(s => s.season_number > 0)?.season_number || 1);

        if (activeSeasons.length === 0) return 1;
        if (activeSeasons.length === 1) return activeSeasons[0].season_number;

        const startDateObj = anime?.startDate;
        const targetYear = anime?.seasonYear || startDateObj?.year || anime?.year;
        const titles = [
          typeof anime?.title === 'string' ? anime.title : null,
          anime?.title?.english,
          anime?.title?.romaji,
          anime?.title?.userPreferred
        ].filter((t: any): t is string => typeof t === 'string' && t.length > 0);

        // 1. HIGHEST PRIORITY: Title exact/subtitle season name match (e.g. "Thousand-Year Blood War", "Separation", "Conflict", "Calamity")
        for (const s of activeSeasons) {
            if (!s.name) continue;
            const sName = s.name.toLowerCase().trim();
            if (sName === 'specials' || sName.startsWith('season') || sName.length < 3) continue;
            for (const title of titles) {
                const t = title.toLowerCase();
                if (t.includes(sName) || sName.includes(t)) {
                    return s.season_number;
                }
            }
        }

        // 2. SECOND PRIORITY: Air Date / Season Year matching against valid active seasons
        if (startDateObj?.year && startDateObj?.month && startDateObj?.day) {
            const targetDate = new Date(startDateObj.year, startDateObj.month - 1, startDateObj.day).getTime();
            if (!isNaN(targetDate)) {
                let closestSeason: any = null;
                let minDiff = Infinity;

                for (const s of activeSeasons) {
                    if (!s.air_date) continue;
                    const sDate = new Date(s.air_date).getTime();
                    if (isNaN(sDate)) continue;
                    
                    const diff = Math.abs(sDate - targetDate);
                    if (diff < minDiff) {
                        minDiff = diff;
                        closestSeason = s;
                    }
                }

                if (closestSeason) {
                    return closestSeason.season_number;
                }
            }
        }

        if (targetYear) {
            const matchedByYear = activeSeasons.filter(s => {
                if (!s.air_date) return false;
                const tmdbYear = new Date(s.air_date).getFullYear();
                return tmdbYear === targetYear;
            });
            if (matchedByYear.length > 0) {
                return matchedByYear[0].season_number;
            }
        }

        // 3. THIRD PRIORITY: Try parsing season/part number from title
        for (const title of titles) {
          const t = title.toLowerCase();
          const match1 = t.match(/\b(?:season|part)\s*(\d+)\b/i);
          if (match1 && match1[1]) {
            const parsedNum = parseInt(match1[1], 10);
            const match = activeSeasons.find(s => s.season_number === parsedNum);
            if (match) return match.season_number;
          }
        }

        return fallbackSeason;
    };

    const handleRelationClick = async (relationNode: any) => {
        if (!apiKey) return;
        const title = relationNode.title.english || relationNode.title.userPreferred || relationNode.title.romaji;
        if (!title) return;

        // Check local cache first to allow instant switching
        const matchCacheKey = `movieverse_anilist_tmdb_match_${relationNode.id}`;
        const cachedMatch = localStorage.getItem(matchCacheKey);
        if (cachedMatch) {
            try {
                const parsed = JSON.parse(cachedMatch);
                if (parsed && parsed.id && parsed.mediaType) {
                    onSwitchMovie?.({
                        id: parsed.id,
                        media_type: parsed.mediaType,
                        title: title,
                        name: title,
                        backdrop_path: parsed.backdropPath,
                        initial_season: parsed.initial_season
                    } as any);
                    return;
                }
            } catch (_) {}
        }
        
        setMatchingRelationId(relationNode.id);
        const cleanTitle = title.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();

        // 1. Try TV search
        try {
            const res = await fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
            const data = await res.json();
            const animeCandidates = (data.results || []).filter((item: any) => 
                item.genre_ids?.includes(16)
            );
            const candidates = animeCandidates.length > 0 ? animeCandidates : (data.results || []);

            const relYear = relationNode.startDate?.year;
            let match = candidates.find((item: any) => {
                if (!item.first_air_date || !relYear) return false;
                return Math.abs(new Date(item.first_air_date).getFullYear() - relYear) <= 2;
            }) || candidates[0];
            
            if (match) {
                let resolvedSeason = 1;
                try {
                    const detailRes = await fetch(`${TMDB_BASE_URL}/tv/${match.id}?api_key=${apiKey}`);
                    const detailData = await detailRes.json();
                    if (detailData && detailData.seasons) {
                        const mockAnime = {
                            title: relationNode.title,
                            seasonYear: relationNode.startDate?.year,
                            episodes: null
                        };
                        resolvedSeason = matchLocalSeason(mockAnime, detailData.seasons);
                    }
                } catch (e) {
                    console.error("TV details fetch failed for relation season matching:", e);
                }

                const backdropPath = relationNode.bannerImage || match.backdrop_path;
                
                const matchCacheKey = `movieverse_anilist_tmdb_match_${relationNode.id}`;
                localStorage.setItem(matchCacheKey, JSON.stringify({
                    id: match.id,
                    mediaType: 'tv',
                    backdropPath,
                    initial_season: resolvedSeason
                }));

                onSwitchMovie?.({
                    id: match.id,
                    media_type: 'tv',
                    title: title,
                    name: title,
                    backdrop_path: backdropPath,
                    initial_season: resolvedSeason
                } as any);
                setMatchingRelationId(null);
                return;
            }
        } catch (e) {
            console.error("TV search failed for relation:", e);
        }

        // 2. Try Movie search
        try {
            const res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
            const data = await res.json();
            let match = data.results?.find((item: any) => 
                item.genre_ids?.includes(16) && item.original_language === 'ja'
            ) || data.results?.find((item: any) => 
                item.genre_ids?.includes(16)
            ) || data.results?.[0];

            if (match) {
                const backdropPath = relationNode.bannerImage || match.backdrop_path;

                const matchCacheKey = `movieverse_anilist_tmdb_match_${relationNode.id}`;
                localStorage.setItem(matchCacheKey, JSON.stringify({
                    id: match.id,
                    mediaType: 'movie',
                    backdropPath
                }));

                onSwitchMovie?.({
                    id: match.id,
                    media_type: 'movie',
                    title: title,
                    name: title,
                    backdrop_path: backdropPath
                } as any);
                setMatchingRelationId(null);
                return;
            }
        } catch (e) {
            console.error("Movie search failed for relation:", e);
        }

        setMatchingRelationId(null);
    };
    const isTv = movie.media_type === 'tv' || displayData.first_air_date;
    const title = displayData.title || displayData.name;
    const runtime = displayData.runtime ? `${Math.floor(displayData.runtime/60)}h ${displayData.runtime%60}m` : (displayData.episode_run_time?.[0] ? `${displayData.episode_run_time[0]}m / ep` : "N/A");
    
    const releaseDate = displayData.release_date 
        ? new Date(displayData.release_date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })
        : (displayData.first_air_date ? new Date(displayData.first_air_date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : 'TBA');

    const logo = displayData.images?.logos?.find((l) => l.iso_639_1 === 'en') || displayData.images?.logos?.[0];
    const trailer = displayData.videos?.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube') || displayData.videos?.results?.find(v => v.site === 'YouTube');

    const { ratingLabel, ratingColor } = useMemo(() => {
        let inCert = '';
        let usCert = '';

        if (isTv) {
            inCert = displayData.content_ratings?.results?.find((r: any) => r.iso_3166_1 === 'IN')?.rating || '';
            usCert = displayData.content_ratings?.results?.find((r: any) => r.iso_3166_1 === 'US')?.rating || '';
        } else {
            const inRelease = displayData.release_dates?.results?.find((r: any) => r.iso_3166_1 === 'IN');
            const usRelease = displayData.release_dates?.results?.find((r: any) => r.iso_3166_1 === 'US');
            inCert = inRelease?.release_dates?.find((x: any) => x.certification)?.certification || '';
            usCert = usRelease?.release_dates?.find((x: any) => x.certification)?.certification || '';
        }

        // Standardize Indian certification formats (e.g. UA -> U/A)
        let formattedIn = inCert.trim();
        if (formattedIn.toUpperCase() === 'UA') formattedIn = 'U/A';
        const formattedUs = usCert.trim();

        let label = 'NR';
        if (formattedIn && formattedUs && formattedIn.toUpperCase() !== formattedUs.toUpperCase()) {
            label = `${formattedIn} • ${formattedUs}`;
        } else {
            label = formattedIn || formattedUs || 'NR';
        }

        // Clean, minimal matching other badges without colored outlines
        const color = 'border border-white/10 bg-white/[0.03] text-zinc-200';

        return { ratingLabel: label, ratingColor: color };
    }, [displayData, isTv]);

    const tabs = [
        { id: 'overview', label: 'Overview' },
        ...(isTv ? [{ id: 'seasons', label: 'Seasons' }] : []),
        ...(isDrama && mdlEpisodes.length > 0 ? [{ id: 'mdlEpisodes', label: 'Episodes' }] : []),
        { id: 'reviews', label: 'Reviews' },
        { id: 'media', label: 'Media' },
        ...(isAnime ? [{ id: 'social', label: 'Social' }] : []),
        ...(isAnime ? [{ id: 'characters', label: 'Characters' }] : []),
        ...(isAnime && animeThemes && (animeThemes.openings.length > 0 || animeThemes.endings.length > 0) ? [{ id: 'themes', label: 'Theme Songs' }] : []),
        ...(isDrama && mdlCast.length > 0 ? [{ id: 'mdlCast', label: 'MDL Cast' }] : []),
        ...(isAnime && sortedRelations.length > 0 ? [{ id: 'relations', label: 'Relations' }] : []),
        ...(isDrama && mdlRecs.length > 0 ? [{ id: 'recs', label: 'Recommendations' }] : []),
        ...(displayData.similar?.results && displayData.similar.results.length > 0 ? [{ id: 'similar', label: 'Similar' }] : []),
    ];
    const detailsTabPill = useSlidingPill(activeTab || 'overview', [tabs.length]);

    // Fetch Torrents for Anime Only
    useEffect(() => {
        if (!showDownloadModal || !isAnime) return;
        
        let active = true;
        setVisibleNyaaCount(10);
        const fetchTorrents = async () => {
            setNyaaLoading(true);
            setNyaaError(null);
            try {
                const title = displayData.name || displayData.title || displayData.original_title || displayData.original_name || "";
                const cleanTitle = title.replace(/[^\w\s-]/g, '').trim();
                let q = cleanTitle;
                if (isTv) {
                    const episodeStr = downloadEpisode < 10 ? `0${downloadEpisode}` : `${downloadEpisode}`;
                    q = `${cleanTitle} ${episodeStr}`;
                }
                
                const res = await fetch(`/api/anime?action=nyaa&q=${encodeURIComponent(q)}`);
                if (!res.ok) throw new Error("Failed to fetch torrents");
                const data = await res.json();
                
                if (active) {
                    const sorted = (data || []).sort((a: any, b: any) => {
                        const seasonStr = downloadSeason < 10 ? `0${downloadSeason}` : `${downloadSeason}`;
                        const episodeStr = downloadEpisode < 10 ? `0${downloadEpisode}` : `${downloadEpisode}`;
                        
                        const titleA = a.title.toLowerCase();
                        const titleB = b.title.toLowerCase();
                        
                        const sFormat = `s${seasonStr}e${episodeStr}`;
                        const matchA_S = titleA.includes(sFormat);
                        const matchB_S = titleB.includes(sFormat);
                        
                        if (matchA_S && !matchB_S) return -1;
                        if (!matchA_S && matchB_S) return 1;
                        
                        if (isTv && downloadSeason === 1) {
                            const hasOtherSeasonA = /s0[2-9]|s[1-9]\d|season\s*[2-9]/i.test(titleA);
                            const hasOtherSeasonB = /s0[2-9]|s[1-9]\d|season\s*[2-9]/i.test(titleB);
                            
                            if (!hasOtherSeasonA && hasOtherSeasonB) return -1;
                            if (hasOtherSeasonA && !hasOtherSeasonB) return 1;
                        }
                        
                        return b.seeders - a.seeders;
                    });
                    setNyaaTorrents(sorted);
                }
            } catch (err: any) {
                if (active) {
                    setNyaaError(err.message || "Failed to search torrents");
                }
            } finally {
                if (active) {
                    setNyaaLoading(false);
                }
            }
        };
        
        fetchTorrents();
        return () => { active = false; };
    }, [showDownloadModal, isAnime, downloadSeason, downloadEpisode, isTv, displayData.id]);

    // Fetch Anime News Network news feed
    useEffect(() => {
        if (activeTab !== 'news' || !isAnime) return;
        
        let active = true;
        setAnnNewsLoading(true);
        setAnnNewsError(null);

        const fetchNews = async () => {
            try {
                const baseTitle = displayData.name || displayData.title || "";
                const cleanTitle = baseTitle
                    .replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '')
                    .replace(/[^\w\s-]/g, '')
                    .trim();

                if (!cleanTitle) {
                    throw new Error("No valid title for search");
                }

                // Query Google News RSS search for site:animenewsnetwork.com + cleanTitle
                const targetRssUrl = `https://news.google.com/rss/search?q=site:animenewsnetwork.com+${encodeURIComponent(cleanTitle)}&hl=en-US&gl=US&ceid=US:en`;
                const requestUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(targetRssUrl)}`;

                const res = await fetch(requestUrl);
                if (!res.ok) throw new Error("Failed to fetch news feed");
                const data = await res.json();

                if (active) {
                    if (data && data.status === 'ok' && data.items && data.items.length > 0) {
                        setAnnNews(data.items);
                    } else {
                        // Fallback: Fetch general ANN news feed and filter client-side
                        const generalRssUrl = "https://www.animenewsnetwork.com/news/rss.xml";
                        const fallbackUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(generalRssUrl)}`;
                        const fRes = await fetch(fallbackUrl);
                        if (fRes.ok) {
                            const fData = await fRes.json();
                            if (fData && fData.status === 'ok' && fData.items) {
                                const keywords = cleanTitle.toLowerCase().split(/\s+/).filter(k => k.length > 2);
                                const filtered = fData.items.filter((item: any) => {
                                    const text = ((item.title || '') + ' ' + (item.description || '')).toLowerCase();
                                    return keywords.some(kw => text.includes(kw));
                                });
                                setAnnNews(filtered);
                                if (filtered.length === 0) {
                                    setAnnNewsError(`No recent Anime News Network articles found for "${cleanTitle}".`);
                                }
                                return;
                            }
                        }
                        setAnnNewsError(`No news articles found for "${cleanTitle}".`);
                    }
                }
            } catch (err: any) {
                if (active) {
                    setAnnNewsError(err.message || "Failed to load news.");
                }
            } finally {
                if (active) {
                    setAnnNewsLoading(false);
                }
            }
        };

        fetchNews();
        return () => { active = false; };
    }, [activeTab, isAnime, displayData.id]);

    const handleNyaaScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const container = e.currentTarget;
        if (!container) return;
        const { scrollTop, scrollHeight, clientHeight } = container;
        if (scrollHeight - scrollTop - clientHeight < 40) {
            setVisibleNyaaCount(prev => Math.min(prev + 10, nyaaTorrents.length));
        }
    };

    const director = displayData.credits?.crew?.find(c => c.job === 'Director') || displayData.created_by?.[0];
    
    // Watch providers with global fallback
    const allResults = displayData["watch/providers"]?.results || {};
    let providers = allResults[appRegion || 'US'] || allResults['US'];
    let isGlobalProvidersFallback = false;
    
    if (!providers || (!providers.flatrate && !providers.rent && !providers.buy)) {
        const aggregated: any = { link: "", flatrate: [], rent: [], buy: [] };
        const seenFlat = new Set<number>();
        const seenRentBuy = new Set<number>();
        
        for (const country of Object.keys(allResults)) {
            const countryProviders = allResults[country];
            if (countryProviders.flatrate) {
                for (const p of countryProviders.flatrate) {
                    if (!seenFlat.has(p.provider_id)) {
                        seenFlat.add(p.provider_id);
                        aggregated.flatrate.push(p);
                    }
                }
            }
            if (countryProviders.rent) {
                for (const p of countryProviders.rent) {
                    if (!seenRentBuy.has(p.provider_id)) {
                        seenRentBuy.add(p.provider_id);
                        aggregated.rent.push(p);
                    }
                }
            }
            if (countryProviders.buy) {
                for (const p of countryProviders.buy) {
                    if (!seenRentBuy.has(p.provider_id)) {
                        seenRentBuy.add(p.provider_id);
                        aggregated.buy.push(p);
                    }
                }
            }
        }
        
        if (aggregated.flatrate.length > 0 || aggregated.rent.length > 0 || aggregated.buy.length > 0) {
            providers = aggregated;
            isGlobalProvidersFallback = true;
        }
    }

    const SocialLink = ({ url, icon: Icon, hoverColor }: { url?: string, icon: any, hoverColor: string }) => {
        if (!url) return null;
        return (
            <a 
                href={url} 
                target="_blank" 
                rel="noopener noreferrer" 
                className={`p-2.5 rounded-full bg-transparent border border-white/10 hover:border-white/30 text-gray-400 transition-all duration-300 hover:scale-105 active:scale-95 flex items-center justify-center ${hoverColor}`}
            >
                <Icon size={16} />
            </a>
        );
    };

    const originalLangCode = displayData.original_language?.toLowerCase() || 'en';
    const spokenLangMatch = displayData.spoken_languages?.find(lang => lang.iso_639_1 === originalLangCode);
    const originalLangFull = spokenLangMatch?.english_name || spokenLangMatch?.name || LANGUAGES_FULL_MAP[originalLangCode] || originalLangCode.toUpperCase();

    const productionCountries = (() => {
        if (displayData.production_countries && displayData.production_countries.length > 0) {
            return displayData.production_countries.map(c => COUNTRIES_FULL_MAP[c.iso_3166_1.toUpperCase()] || c.name);
        }
        if (displayData.origin_country && displayData.origin_country.length > 0) {
            return displayData.origin_country.map(code => COUNTRIES_FULL_MAP[code.toUpperCase()] || code.toUpperCase());
        }
        return [];
    })();

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const scrolled = e.currentTarget.scrollTop > 20;
        onScrollChange?.(scrolled);
    };

    return (
        <div onScroll={handleScroll} className={`fixed inset-0 ${showPlayer || showFullCast || showFullCrew || viewingImage || viewingTrailerKey || showCastModal ? 'z-[140]' : 'z-[110]'} bg-[#0a0a0a] ${showPlayer || showFullCast || showFullCrew || viewingTrailerKey || viewingImage ? 'overflow-hidden' : 'overflow-y-auto'} overflow-x-hidden custom-scrollbar ${isClosing ? 'ios-sheet-exit' : (showPlayer ? '' : 'ios-sheet-enter')}`}>
            <div className={`relative w-full ${showPlayer ? 'h-full overflow-hidden' : 'min-h-screen'} flex flex-col`}>
                {!showPlayer && (
                    <TvFocusButton 
                        onClick={handleClose} 
                        className="absolute top-5 sm:top-6 left-4 sm:left-6 md:left-8 z-[40] w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-xl flex items-center justify-center text-white/85 hover:text-white transition-all duration-200 active:scale-90 shadow-lg cursor-pointer group"
                        title="Go back"
                    >
                        <ArrowLeft size={18} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                    </TvFocusButton>
                )}
                
                {loading && !details ? (
                    <MovieDetailsSkeleton />
                ) : showPlayer ? (
                    <div className="fixed inset-0 z-[150] bg-black overflow-hidden select-none">
                        <Suspense fallback={<div className="w-full h-full flex items-center justify-center bg-black"><Loader2 className="animate-spin text-red-600" size={32}/></div>}>
                             <MoviePlayer 
                                tmdbId={displayData.id} 
                                onClose={() => {
                                    if (isCasting) {
                                        handleStopCasting();
                                    }
                                    if (document.fullscreenElement && document.exitFullscreen) {
                                        document.exitFullscreen().catch(() => {});
                                    }
                                    setLocalPlayerDismissed(true);
                                    if (onPlayStateChangeRef.current) {
                                        onPlayStateChangeRef.current(false);
                                    } else {
                                        handleClose();
                                    }
                                    if (typeof window !== 'undefined' && window.location.pathname.includes('/watch')) {
                                        const cleanPath = window.location.pathname.replace(/\/watch.*$/, '');
                                        if (cleanPath && window.location.pathname !== cleanPath) {
                                            window.history.replaceState(null, '', cleanPath);
                                        }
                                    }
                                }} 
                                mediaType={isTv ? 'tv' : 'movie'} 
                                isAnime={isAnime || false} 
                                isAnimeDirect={(movie as any).isAnimeDirect || (details as any)?.isAnimeDirect || (isAnime && !isTmdbSource)} 
                                apiKey={apiKey} 
                                onProgress={handlePlayerProgress} 
                                initialSeason={playParams.season}
                                initialEpisode={playParams.episode}
                                color="EF4444"
                                title={displayData.title || displayData.name}
                                forceProgress={movie.last_watched_data && movie.last_watched_data.current_time && movie.last_watched_data.current_time > 0 && (!isTv || (movie.last_watched_data.season === playParams.season && movie.last_watched_data.episode === playParams.episode)) ? (movie.last_watched_data.current_time) : 0}
                                providerId={selectedProviderId}
                                episodes={episodes}
                                details={displayData}
                                isTmdbSource={isTmdbSource}
                                onToggleWatchlist={() => onToggleWatchlist(movie)}
                                isWatchlisted={isWatchlisted}
                                onEpisodeChange={(season, episode) => {
                                    setPlayParams({ season, episode });
                                    if (showPlayer && !localPlayerDismissed) {
                                        onPlayStateChangeRef.current?.(true, season, episode);
                                    }
                                }}
                            />
                        </Suspense>
                    </div>
                ) : (
                    <div className="flex flex-col pb-20">
                        {/* Responsive Hero Media Container */}
                        <div className={`relative w-full shrink-0 bg-[#030303] group/hero overflow-hidden ${isAnime ? 'min-h-[340px] sm:min-h-[380px] md:min-h-[400px] flex flex-col justify-end' : 'min-h-[460px] sm:min-h-[500px] md:h-[70vh]'}`}>
                             <div className="absolute inset-0 w-full h-full overflow-hidden">
                                {trailer && !isTV && !showPlayer && !isCasting && (
                                     <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden">
                                         <iframe 
                                            ref={iframeRef} 
                                            src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailer.key}&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&playsinline=1&enablejsapi=1&origin=${window.location.origin}`} 
                                            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-opacity duration-1000 ease-in-out w-[300%] h-[300%] min-w-[180vh] min-h-[60vw] max-w-none scale-125 sm:scale-110 object-cover ${videoLoaded ? 'opacity-90' : 'opacity-0'}`} 
                                            allow="autoplay; encrypted-media; gyroscope; picture-in-picture" 
                                            title="Background Trailer" 
                                            loading="lazy" 
                                            onLoad={() => setTimeout(() => setVideoLoaded(true), 1500)} 
                                        />
                                     </div>
                                )}
                                <img src={displayData.backdrop_path ? (displayData.backdrop_path.startsWith('http') ? displayData.backdrop_path : `${TMDB_BACKDROP_BASE}${displayData.backdrop_path}`) : displayData.poster_path ? (displayData.poster_path.startsWith('http') ? displayData.poster_path : `${TMDB_IMAGE_BASE}${displayData.poster_path}`) : "https://placehold.co/1200x600"} alt={title} className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${isAnime ? 'opacity-40 blur-[2px] scale-105' : ''} ${trailer && !isTV && videoLoaded ? 'opacity-0' : ''}`} />
                                <div className={`absolute inset-0 -z-20 ${isAnime ? 'bg-black/40' : 'bg-black/10'}`}></div>
                                <div className={`absolute inset-0 pointer-events-none ${isAnime ? 'bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/75 to-black/35' : 'bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/40 to-transparent'}`}></div>
                                <div className={`absolute inset-0 pointer-events-none ${isAnime ? 'bg-gradient-to-r from-[#0a0a0a]/90 via-[#0a0a0a]/45 to-transparent' : 'bg-gradient-to-r from-[#0a0a0a]/60 via-transparent to-transparent'}`}></div>
                                 {trailer && videoLoaded && (
                                     <TvFocusButton onClick={toggleMute} className="absolute top-5 right-4 sm:top-6 sm:right-6 md:bottom-6 md:right-6 z-30 w-10 h-10 bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-xl rounded-full text-white transition-all active:scale-95 group/mute flex items-center justify-center shrink-0 cursor-pointer" title={isMuted ? "Unmute" : "Mute"}>{isMuted ? <VolumeX size={18} strokeWidth={1.5} /> : <Volume2 size={18} strokeWidth={1.5} />}</TvFocusButton>
                                 )}
                             </div>

                             {/* Hero Content Overlay: Poster on Left (Anime Only), Info & Controls on Right */}
                             <div className={isAnime
                                 ? "relative w-full max-w-7xl mx-auto px-4 sm:px-8 md:px-10 pt-16 sm:pt-20 md:pt-24 pb-6 sm:pb-8 flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-7 z-30 pointer-events-auto"
                                 : "absolute bottom-0 left-0 w-full max-w-7xl inset-x-0 mx-auto px-4 sm:px-8 md:px-10 pb-5 sm:pb-10 pt-12 flex flex-col sm:flex-row items-center sm:items-end gap-3 sm:gap-8 z-30 pointer-events-auto"
                             }>
                                {/* Left Poster Image Card (Anime Only) */}
                                {isAnime && (
                                    <div className="w-28 sm:w-36 md:w-40 lg:w-44 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl bg-white/[0.05] group/poster relative">
                                        <img
                                            src={displayData.poster_path ? (displayData.poster_path.startsWith('http') ? displayData.poster_path : `${TMDB_IMAGE_BASE}${displayData.poster_path}`) : "https://placehold.co/300x450"}
                                            alt={title}
                                            className="w-full h-full object-cover transition-transform duration-500 group-hover/poster:scale-105"
                                        />
                                    </div>
                                )}

                                {/* Right Section: Studio-grade Title, Subtitle, Spec Grid & Outlined Badges */}
                                <div className="flex-1 flex flex-col items-center sm:items-start justify-end gap-2 sm:gap-2.5 min-w-0 text-center sm:text-left">
                                    {/* 1. Subtitle metadata line */}
                                    <div className="flex items-center gap-2 text-xs sm:text-sm text-white/55 font-medium">
                                        <span>{isAnime ? 'Anime' : (displayData.title ? 'Movie' : 'Series')}</span>
                                        {(displayData.release_date || displayData.first_air_date) && (
                                            <>
                                                <span className="text-white/25">•</span>
                                                <span>{(displayData.release_date || displayData.first_air_date).slice(0, 4)}</span>
                                            </>
                                        )}
                                        {runtime && runtime !== 'N/A' && (
                                            <>
                                                <span className="text-white/25">•</span>
                                                <span>{runtime}</span>
                                            </>
                                        )}
                                    </div>

                                    {/* 2. Bold Clean Title / Logo */}
                                    <div className="flex flex-col items-center sm:items-start gap-1">
                                        {!isAnime && logo ? (
                                            <img 
                                                src={`${TMDB_IMAGE_BASE}${logo.file_path}`} 
                                                alt={title} 
                                                className="max-h-16 sm:max-h-24 md:max-h-28 max-w-[240px] sm:max-w-xs md:max-w-md w-auto object-contain drop-shadow-2xl mb-1" 
                                            />
                                        ) : (
                                            <h1 className={`${isAnime ? 'text-2xl sm:text-3xl lg:text-4xl font-bold' : 'text-2xl sm:text-4xl lg:text-5xl font-black'} text-white tracking-tight leading-tight`}>
                                                {title}
                                            </h1>
                                        )}
                                        {isAnime && displayData.name && displayData.name !== title && (
                                            <span className="text-xs sm:text-sm font-medium text-zinc-400">
                                                {displayData.name}
                                            </span>
                                        )}
                                    </div>

                                    {/* 3. MovieVerse Spec Grid: Directed By | Country | Language */}
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-8 gap-y-2 py-1 text-left">
                                        {director?.name && (
                                            <div className="flex flex-col">
                                                <span className="text-[11px] text-zinc-400 font-normal">Directed By</span>
                                                <span className="text-xs sm:text-sm font-semibold text-white tracking-tight">{director.name}</span>
                                            </div>
                                        )}
                                        {productionCountries.length > 0 && (
                                            <div className="flex flex-col">
                                                <span className="text-[11px] text-zinc-400 font-normal">Country</span>
                                                <span className="text-xs sm:text-sm font-semibold text-white tracking-tight">{productionCountries[0]}</span>
                                            </div>
                                        )}
                                        {originalLangFull && (
                                            <div className="flex flex-col">
                                                <span className="text-[11px] text-zinc-400 font-normal">Language</span>
                                                <span className="text-xs sm:text-sm font-semibold text-white tracking-tight">{originalLangFull}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* 4. Sleek Outlined Badges Row (Screenshot 2: Award, Family Friendly, Credit Scene) */}
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-2.5 pt-0.5">
                                        <AwardBadge movie={displayData} />
                                        <FamilyFriendlyBadge movie={displayData} />
                                        <CreditSceneBadge keywordsData={displayData.keywords} releaseDate={displayData.release_date || displayData.first_air_date} />
                                        {ratingLabel !== 'NR' && (
                                            <span className={`h-7 inline-flex items-center px-2.5 rounded-lg text-xs font-semibold leading-none shadow-sm ${ratingColor}`}>
                                                {ratingLabel}
                                            </span>
                                        )}
                                        {displayData.vote_average > 0 && (
                                            <div className="h-7 inline-flex items-center gap-1.5 px-3 rounded-full bg-white/[0.08] text-xs font-semibold text-white leading-none backdrop-blur-md">
                                                <Star size={12} className="text-yellow-400" fill="currentColor"/>
                                                <span>{displayData.vote_average.toFixed(1)}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Buttons Bar */}
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3 mt-1.5 sm:mt-2.5">
                                        {isExclusive && (
                                            <TvFocusButton 
                                                onClick={handleWatchClick} 
                                                className="flex items-center justify-center gap-2 px-6 sm:px-7 py-2 sm:py-2.5 font-semibold text-xs sm:text-sm transition-all active:scale-95 bg-white hover:bg-white/90 text-black rounded-full shadow-xl hover:scale-[1.02] cursor-pointer"
                                            >
                                                <Play size={16} fill="currentColor" /> 
                                                {movie.play_progress && movie.play_progress > 0 ? 'Resume' : 'Watch'}
                                            </TvFocusButton>
                                        )}

                                        {/* Desktop Watch Party Button */}
                                        {isExclusive && (
                                            <TvFocusButton onClick={() => onStartWatchParty && onStartWatchParty(displayData, playParams.season, playParams.episode)} className="hidden sm:flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-all hover:scale-[1.02] active:scale-95 bg-white/[0.09] hover:bg-white/[0.16] text-white backdrop-blur-md shadow-md cursor-pointer" title="Start a Watch Party">
                                                <Users size={17} /> Watch Party
                                            </TvFocusButton>
                                        )}

                                        {(() => {
                                            const aniListTrailerKey = (aniListMedia?.trailer?.site === 'youtube' || aniListMedia?.trailer?.site === 'YouTube') ? aniListMedia?.trailer?.id : null;
                                            const effectiveTrailerKey = displayData.videos?.results?.find((v: any) => v.type === 'Trailer' && v.site === 'YouTube')?.key 
                                               || displayData.videos?.results?.find((v: any) => v.site === 'YouTube')?.key 
                                               || aniListTrailerKey 
                                               || details?.videos?.results?.[0]?.key;

                                            return (
                                                <div className="flex items-center gap-2">
                                                    {/* Desktop only buttons: Watchlist, Favorites, Share, Download */}
                                                    <div className="hidden sm:flex items-center gap-2">
                                                        <TvFocusButton onClick={() => onToggleWatchlist(displayData)} className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 backdrop-blur-md cursor-pointer ${isWatchlisted ? 'text-emerald-400 bg-emerald-500/20' : 'text-white/85 hover:text-white bg-white/[0.08] hover:bg-white/[0.16]'}`} title="Add to Watchlist">{isWatchlisted ? <Bookmark size={17} fill="currentColor"/> : <Bookmark size={17}/>}</TvFocusButton>
                                                        <TvFocusButton onClick={() => onToggleFavorite(displayData)} className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 backdrop-blur-md cursor-pointer ${isFavorite ? 'text-rose-400 bg-rose-500/20' : 'text-white/85 hover:text-white bg-white/[0.08] hover:bg-white/[0.16]'}`} title="Add to Favorites"><Heart size={17} fill={isFavorite ? "currentColor" : "none"}/></TvFocusButton>
                                                        <TvFocusButton onClick={handleShare} className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 backdrop-blur-md cursor-pointer ${copied ? 'text-emerald-400 bg-emerald-500/20' : 'text-white/85 hover:text-white bg-white/[0.08] hover:bg-white/[0.16]'}`} title="Share Movie">{copied ? <Check size={17} strokeWidth={2.5}/> : <Share2 size={17}/>}</TvFocusButton>
                                                        <TvFocusButton onClick={() => setShowDownloadModal(true)} className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-md flex items-center justify-center transition-all active:scale-95 text-white/85 hover:text-white cursor-pointer" title="Download Options"><Download size={17} /></TvFocusButton>
                                                    </div>

                                                    {/* Parents Guide */}
                                                    <TvFocusButton 
                                                        onClick={() => details?.external_ids?.imdb_id && window.open(`https://www.imdb.com/title/${details.external_ids.imdb_id}/parentalguide`, '_blank')} 
                                                        disabled={!details?.external_ids?.imdb_id} 
                                                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-md flex items-center justify-center transition-all active:scale-95 text-white/85 hover:text-white cursor-pointer ${!details?.external_ids?.imdb_id ? 'opacity-30 cursor-not-allowed' : ''}`} 
                                                        title="Parents Guide (IMDb)"
                                                    >
                                                        <Shield size={16}/>
                                                    </TvFocusButton>

                                                    {/* Trailer Play */}
                                                    {effectiveTrailerKey && (
                                                        <TvFocusButton 
                                                            onClick={() => setViewingTrailerKey(effectiveTrailerKey)} 
                                                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-md flex items-center justify-center transition-all active:scale-95 text-white/85 hover:text-white cursor-pointer" 
                                                            title="Watch Trailer"
                                                        >
                                                            <Play size={15} fill="currentColor" className="ml-0.5"/>
                                                        </TvFocusButton>
                                                    )}

                                                    {/* Mobile Three Dots Menu */}
                                                    <div className="relative sm:hidden" ref={moreActionsRef}>
                                                        <TvFocusButton
                                                            onClick={() => setIsMoreActionsOpen(!isMoreActionsOpen)}
                                                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 backdrop-blur-md cursor-pointer ${
                                                                isMoreActionsOpen 
                                                                    ? 'bg-white/[0.2] text-white shadow-lg' 
                                                                    : 'text-white/85 hover:text-white bg-white/[0.08] hover:bg-white/[0.16]'
                                                            }`}
                                                            title="More Options"
                                                        >
                                                            <MoreVertical size={16} />
                                                        </TvFocusButton>

                                                        {isMoreActionsOpen && (
                                                            <div className="absolute right-0 bottom-full mb-2 w-52 liquid-glass-panel rounded-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                                                                {isExclusive && onStartWatchParty && (
                                                                    <button
                                                                        onClick={() => {
                                                                            setIsMoreActionsOpen(false);
                                                                            onStartWatchParty(displayData, playParams.season, playParams.episode);
                                                                        }}
                                                                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left"
                                                                    >
                                                                        <Users size={15} className="text-indigo-400" />
                                                                        <span>Watch Party</span>
                                                                    </button>
                                                                )}

                                                                <button
                                                                    onClick={() => {
                                                                        setIsMoreActionsOpen(false);
                                                                        onToggleWatchlist(displayData);
                                                                    }}
                                                                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left"
                                                                >
                                                                    <Bookmark size={15} className={isWatchlisted ? "text-emerald-400 fill-emerald-400" : "text-zinc-400"} />
                                                                    <span className={isWatchlisted ? "text-emerald-400 font-medium" : ""}>
                                                                        {isWatchlisted ? 'In Watchlist' : 'Add to Watchlist'}
                                                                    </span>
                                                                </button>

                                                                <button
                                                                    onClick={() => {
                                                                        setIsMoreActionsOpen(false);
                                                                        onToggleFavorite(displayData);
                                                                    }}
                                                                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left"
                                                                >
                                                                    <Heart size={15} className={isFavorite ? "text-rose-500 fill-rose-500" : "text-zinc-400"} />
                                                                    <span className={isFavorite ? "text-rose-400 font-medium" : ""}>
                                                                        {isFavorite ? 'Favorited' : 'Add to Favorites'}
                                                                    </span>
                                                                </button>

                                                                <button
                                                                    onClick={() => {
                                                                        setIsMoreActionsOpen(false);
                                                                        handleShare();
                                                                    }}
                                                                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left"
                                                                >
                                                                    {copied ? <Check size={15} className="text-emerald-400" /> : <Share2 size={15} className="text-sky-400" />}
                                                                    <span>{copied ? 'Link Copied!' : 'Share Movie'}</span>
                                                                </button>

                                                                <button
                                                                    onClick={() => {
                                                                        setIsMoreActionsOpen(false);
                                                                        setShowDownloadModal(true);
                                                                    }}
                                                                    className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left"
                                                                >
                                                                    <Download size={15} className="text-amber-400" />
                                                                    <span>Download</span>
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>
                             </div>
                        </div>

                        {/* Details and Tabs section wrapper */}
                        <div className="max-w-7xl mx-auto w-full px-4 py-4 md:px-8 md:py-6 relative z-20">
                            {/* Liquid-Glass Sliding Pill Tabs */}
                            <div className="mb-6 overflow-x-auto hide-scrollbar select-none">
                                <div
                                    ref={detailsTabPill.containerRef}
                                    className="relative inline-flex items-center gap-1 p-1 rounded-full liquid-glass-pill"
                                >
                                    <div
                                        aria-hidden="true"
                                        className={`absolute top-1 bottom-1 left-0 rounded-full liquid-glass-active pointer-events-none ${detailsTabPill.indicatorClass}`}
                                        style={detailsTabPill.indicatorStyle}
                                    />
                                    {tabs.map(tab => {
                                        const isActive = (activeTab || 'overview') === tab.id;
                                        return (
                                            <button 
                                                key={tab.id} 
                                                type="button"
                                                ref={detailsTabPill.registerItem(tab.id)}
                                                onClick={() => {
                                                    tabChangedByUserRef.current = true;
                                                    setActiveTab(tab.id);
                                                }} 
                                                className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors active:scale-95 cursor-pointer ${
                                                    isActive 
                                                        ? 'text-white' 
                                                        : 'text-white/55 hover:text-white/85'
                                                }`}
                                            >
                                                <span>{tab.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="w-full space-y-8">
                                    {(activeTab || 'overview') === 'overview' && (
                                        <div className="animate-in fade-in space-y-7">
                                            {nextAiringEpisode && (
                                                <div className="p-5 bg-gradient-to-r from-red-950/10 to-zinc-900/30 border border-red-500/15 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in slide-in-from-top-3 duration-500 shadow-md">
                                                    <div className="flex items-center gap-3">
                                                        <div className="p-2.5 bg-red-600/10 border border-red-500/25 text-red-500 rounded-xl flex items-center justify-center shrink-0">
                                                            <Tv size={18} className="animate-pulse" />
                                                        </div>
                                                        <div className="text-left select-none">
                                                            <span className="text-[9px] font-bold text-red-500 uppercase tracking-widest block">Next Episode Release</span>
                                                            <h4 className="text-sm font-semibold text-white mt-0.5">
                                                                Episode {nextAiringEpisode.episode}
                                                            </h4>
                                                            <p className="text-[11px] text-zinc-400 font-light mt-0.5">
                                                                Airing on {new Date(nextAiringEpisode.airingAt * 1000).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })} at {new Date(nextAiringEpisode.airingAt * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="shrink-0 flex items-center bg-white/5 border border-white/5 px-3.5 py-1.5 rounded-xl">
                                                        <AiringCountdown airingAt={nextAiringEpisode.airingAt} />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Details & Production */}
                                            <div className="space-y-4 text-left">
                                                <h3 className="text-base md:text-lg font-semibold text-white tracking-tight">
                                                    Details
                                                </h3>
                                                <p className="text-zinc-300 leading-relaxed text-sm md:text-base font-normal">{displayData.overview || "No overview available."}</p>

                                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-4 pt-1">
                                                    {displayData.budget > 0 && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Budget</span>
                                                            <span className="text-sm text-zinc-200 font-normal">{formatCurrency(displayData.budget, appRegion)}</span>
                                                        </div>
                                                    )}
                                                    {displayData.revenue > 0 && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Box office</span>
                                                            <span className="text-sm text-emerald-400 font-normal">{formatCurrency(displayData.revenue, appRegion)}</span>
                                                        </div>
                                                    )}
                                                    {displayData.status && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Status</span>
                                                            <span className={`text-sm font-normal ${displayData.status === 'Released' || displayData.status === 'FINISHED' ? 'text-emerald-400' : 'text-zinc-200'}`}>
                                                                {displayData.status}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <div>
                                                        <span className="text-xs text-zinc-500 font-normal block mb-1">Original language</span>
                                                        <span className="text-sm text-zinc-200 font-normal">{originalLangFull}</span>
                                                    </div>
                                                    {productionCountries.length > 0 && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Country of origin</span>
                                                            <span className="text-sm text-zinc-200 font-normal truncate block" title={productionCountries.join(', ')}>
                                                                {productionCountries.join(', ')}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {isAnime && displayData.format && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Format</span>
                                                            <span className="text-sm text-zinc-200 font-normal">{displayData.format}</span>
                                                        </div>
                                                    )}
                                                    {isAnime && displayData.source && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Source</span>
                                                            <span className="text-sm text-zinc-200 font-normal">{displayData.source.replace(/_/g, ' ')}</span>
                                                        </div>
                                                    )}
                                                    {isAnime && displayData.season && (
                                                        <div>
                                                            <span className="text-xs text-zinc-500 font-normal block mb-1">Season</span>
                                                            <span className="text-sm text-zinc-200 font-normal">{displayData.season} {displayData.seasonYear}</span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Production Studios / Companies */}
                                                {displayData.production_companies && displayData.production_companies.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                                        <span className="text-xs text-zinc-500 font-normal mr-1">Production:</span>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {displayData.production_companies.map((company: any) => (
                                                                <button
                                                                    key={company.id}
                                                                    onClick={() => onStudioClick(company.id, company.name, false)}
                                                                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-all text-xs font-normal cursor-pointer border-0 outline-none active:scale-95"
                                                                    title={`View ${company.name}`}
                                                                >
                                                                    {company.logo_path ? (
                                                                        <div className="w-4 h-4 bg-white/90 rounded-[3px] p-0.5 flex items-center justify-center shrink-0">
                                                                            <img src={`${TMDB_IMAGE_BASE}${company.logo_path}`} alt={company.name} className="max-w-full max-h-full object-contain" />
                                                                        </div>
                                                                    ) : (
                                                                        <Building2 size={12} className="text-zinc-500 shrink-0" />
                                                                    )}
                                                                    <span>{company.name}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Watch Online - Clean Minimal Inline Row */}
                                                {(providers?.flatrate || providers?.rent || providers?.buy) && (
                                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                                        <span className="text-xs text-zinc-500 font-normal mr-1">Watch Online:</span>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {(() => {
                                                                const streamList: Array<{ id: number; name: string; logo: string; tier: string }> = [];
                                                                (providers.flatrate || []).forEach((p: any) => {
                                                                    if (!streamList.find(x => x.id === p.provider_id)) {
                                                                        streamList.push({
                                                                            id: p.provider_id,
                                                                            name: p.provider_name,
                                                                            logo: p.logo_path,
                                                                            tier: 'Stream'
                                                                        });
                                                                    }
                                                                });
                                                                [...(providers.rent || []), ...(providers.buy || [])].forEach((p: any) => {
                                                                    if (!streamList.find(x => x.id === p.provider_id) && streamList.length < 5) {
                                                                        streamList.push({
                                                                            id: p.provider_id,
                                                                            name: p.provider_name,
                                                                            logo: p.logo_path,
                                                                            tier: 'Rent/Buy'
                                                                        });
                                                                    }
                                                                });
                                                                return streamList.slice(0, 5).map(provider => (
                                                                    <a
                                                                        key={provider.id}
                                                                        href={providers.link || `https://www.google.com/search?q=watch+${encodeURIComponent(title)}+${encodeURIComponent(provider.name)}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-all text-xs font-normal border border-white/5 hover:border-white/15 active:scale-95 group"
                                                                        title={`${provider.name} (${provider.tier})`}
                                                                    >
                                                                        {provider.logo ? (
                                                                            <div className="w-4 h-4 rounded-[3px] overflow-hidden shrink-0">
                                                                                <img src={`${TMDB_IMAGE_BASE}${provider.logo}`} alt={provider.name} className="w-full h-full object-cover" />
                                                                            </div>
                                                                        ) : null}
                                                                        <span>{provider.name}</span>
                                                                        <span className="text-[10px] text-zinc-500 font-normal">({provider.tier})</span>
                                                                        <ArrowUpRight size={11} className="text-zinc-500 group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                                                    </a>
                                                                ));
                                                            })()}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* MyDramaList extra if drama */}
                                                {isDrama && mdlDetails && (
                                                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                                                        <div className="flex flex-wrap items-center gap-4">
                                                            {mdlDetails.score_details && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="text-xs text-zinc-500 font-normal">MDL score:</span>
                                                                    <span className="text-amber-400 font-normal">★ {mdlDetails.score_details}</span>
                                                                </div>
                                                            )}
                                                            {mdlDetails.ranked && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="text-xs text-zinc-500 font-normal">Ranking:</span>
                                                                    <span className="text-zinc-200 font-normal">#{mdlDetails.ranked}</span>
                                                                </div>
                                                            )}
                                                            {mdlDetails.original_network && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="text-xs text-zinc-500 font-normal">Network:</span>
                                                                    <span className="text-zinc-200 font-normal">{mdlDetails.original_network}</span>
                                                                </div>
                                                            )}
                                                            {mdlDetails.aired && (
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="text-xs text-zinc-500 font-normal">Aired:</span>
                                                                    <span className="text-zinc-200 font-normal">{mdlDetails.aired}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        {mdlDetails.url && (
                                                            <a
                                                                href={mdlDetails.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-xs text-zinc-400 hover:text-white transition-colors underline underline-offset-4"
                                                            >
                                                                View on MyDramaList →
                                                            </a>
                                                        )}
                                                    </div>
                                                )}
                                            </div>


                                            {/* Movie & Genre Tags - strictly 2 rows max */}
                                            {((displayData.genres && displayData.genres.length > 0) || (displayData.keywords?.keywords || displayData.keywords?.results || (displayData as any).tags)) && (
                                                <div>
                                                    <div className="flex flex-wrap gap-2 max-h-[64px] overflow-hidden">
                                                        {displayData.genres?.slice(0, 3).map((genre: any) => (
                                                             <button 
                                                                key={genre.id || genre.name} 
                                                                onClick={() => {
                                                                    onClose();
                                                                    if (onKeywordClick) onKeywordClick({ id: genre.id || 0, name: genre.name });
                                                                }}
                                                                className="h-7 inline-flex items-center px-3 rounded-full text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200 hover:text-white transition-all cursor-pointer border-0 outline-none active:scale-95 shrink-0"
                                                            >
                                                                {genre.name}
                                                            </button>
                                                        ))}
                                                        {(displayData.keywords?.keywords || displayData.keywords?.results || (displayData as any).tags || [])
                                                            .slice(0, 5)
                                                            .map((tag: any, idx: number) => {
                                                                const tagName = typeof tag === 'string' ? tag : tag.name;
                                                                const tagId = typeof tag === 'object' && tag.id ? tag.id : 0;
                                                                if (!tagName) return null;
                                                                return (
                                                                    <button 
                                                                        key={idx} 
                                                                        onClick={() => {
                                                                            onClose();
                                                                            if (onKeywordClick) onKeywordClick({ id: tagId, name: tagName });
                                                                        }}
                                                                        className="h-7 inline-flex items-center px-2.5 rounded-full text-xs font-medium bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-zinc-200 transition-all cursor-pointer border-0 outline-none active:scale-95 shrink-0"
                                                                    >
                                                                        #{tagName}
                                                                    </button>
                                                                );
                                                            })}
                                                    </div>
                                                </div>
                                            )}

                                            {displayData.external_ids && (
                                                <div className="flex gap-2.5">
                                                    {displayData.external_ids.imdb_id && <SocialLink url={`https://www.imdb.com/title/${details.external_ids.imdb_id}`} icon={Film} hoverColor="hover:text-yellow-500 hover:border-yellow-500/30"/>}
                                                    {displayData.external_ids.instagram_id && <SocialLink url={`https://instagram.com/${displayData.external_ids.instagram_id}`} icon={Instagram} hoverColor="hover:text-pink-500 hover:border-pink-500/30"/>}
                                                    {displayData.external_ids.twitter_id && <SocialLink url={`https://twitter.com/${displayData.external_ids.twitter_id}`} icon={Twitter} hoverColor="hover:text-sky-400 hover:border-sky-400/30"/>}
                                                    {displayData.external_ids.facebook_id && <SocialLink url={`https://facebook.com/${displayData.external_ids.facebook_id}`} icon={Facebook} hoverColor="hover:text-blue-500 hover:border-blue-500/30"/>}
                                                    {displayData.homepage && <SocialLink url={displayData.homepage} icon={Globe} hoverColor="hover:text-emerald-400 hover:border-emerald-400/30"/>}
                                                </div>
                                            )}

                                            {/* Top Cast */}
                                            <div className="pt-2">
                                                <div className="flex items-center justify-between mb-3.5">
                                                    <h3 className="text-base md:text-lg font-semibold text-white tracking-tight">
                                                        Top Cast
                                                    </h3>
                                                    {displayData.credits?.cast && displayData.credits.cast.length > 10 && (
                                                        <button onClick={() => setShowFullCast(true)} className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer bg-transparent border-0 outline-none">
                                                            View All
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="flex overflow-x-auto gap-5 pb-2 hide-scrollbar">
                                                     {displayData.credits?.cast?.slice(0, 14).map((person) => (
                                                         <TvFocusButton key={person.id} onClick={() => onPersonClick(person.id, person.name, person.isAniListStaff)} className="flex flex-col items-center text-center group cursor-pointer shrink-0 w-20 bg-transparent p-0 border border-transparent">
                                                             <div className="w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden mb-2.5 bg-white/5 transition-all duration-500 border border-transparent shadow-lg"><img src={person.profile_path ? (person.profile_path.startsWith('http') ? person.profile_path : `${TMDB_IMAGE_BASE}${person.profile_path}`) : `https://ui-avatars.com/api/?name=${person.name}&background=333&color=fff`} alt={person.name} className="w-full h-full object-cover"/></div>
                                                             <h4 className="text-xs font-medium text-zinc-100 leading-tight mb-1 line-clamp-2">{person.name}</h4>
                                                             <p className="text-[11px] text-zinc-400 line-clamp-1">{person.character}</p>
                                                         </TvFocusButton>
                                                     ))}
                                                </div>
                                            </div>

                                            {/* Crew */}
                                            <div>
                                                <div className="flex items-center justify-between mb-3.5">
                                                    <h3 className="text-base md:text-lg font-semibold text-white tracking-tight">
                                                        Crew
                                                    </h3>
                                                    {displayData.credits?.crew && displayData.credits.crew.length > 10 && (
                                                         <button onClick={() => setShowFullCrew(true)} className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer bg-transparent border-0 outline-none">
                                                             View All
                                                         </button>
                                                    )}
                                                </div>
                                                <div className="flex overflow-x-auto gap-5 pb-2 hide-scrollbar">
                                                     {displayData.credits?.crew?.slice(0, 14).map((person) => (
                                                          <TvFocusButton key={`${person.id}-${person.job}`} onClick={() => onPersonClick(person.id, person.name, person.isAniListStaff)} className="flex flex-col items-center text-center shrink-0 w-20 cursor-pointer group bg-transparent p-0 border border-transparent"><div className="w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden mb-2.5 bg-white/5 transition-all duration-500 border border-transparent"><img src={person.profile_path ? (person.profile_path.startsWith('http') ? person.profile_path : `${TMDB_IMAGE_BASE}${person.profile_path}`) : `https://ui-avatars.com/api/?name=${person.name}&background=333&color=fff`} alt={person.name} className="w-full h-full object-cover"/></div><h4 className="text-xs font-medium text-zinc-100 leading-tight mb-1 line-clamp-2">{person.name}</h4><p className="text-[11px] text-zinc-400 line-clamp-1">{person.job}</p></TvFocusButton>
                                                     ))}
                                                </div>
                                            </div>

                                             {/* Collection (Inside Overview Tab) */}
{collection && collection.parts && collection.parts.length > 0 && (
                                <div className="pt-6 border-t border-white/[0.06]">
                                    <div className="flex items-center gap-2.5 mb-4">
                                        <h3 className="text-base md:text-lg font-semibold text-white tracking-tight flex items-baseline gap-2">
                                            <span>{collection.name}</span>
                                            <span className="text-xs text-zinc-500 font-normal">• {collection.parts.length} Films</span>
                                        </h3>
                                    </div>
                                    <div className="relative w-full">
                                        <div ref={timelineContainerRef} className="flex overflow-x-auto gap-4 md:gap-5 pb-3 pt-1 hide-scrollbar relative z-10 px-0.5 scroll-smooth">
                                            {collection.parts.map((part) => {
                                                const isCurrent = part.id === movie.id;
                                                const partYear = part.release_date?.split('-')[0] || 'TBA';
                                                return (
                                                    <div 
                                                        key={part.id} 
                                                        ref={isCurrent ? activeTimelineItemRef : null} 
                                                        className="flex flex-col items-center shrink-0 w-32 sm:w-36 md:w-40 group cursor-pointer"
                                                        onClick={() => { if(!isCurrent) { onSwitchMovie(part); } }}
                                                    >
                                                        {/* Poster Card */}
                                                        <div className={`relative aspect-[2/3] w-full rounded-xl overflow-hidden transition-all duration-300 ${
                                                            isCurrent 
                                                                ? 'ring-1 ring-white/30 shadow-lg scale-[1.01]' 
                                                                : 'ring-1 ring-white/5 hover:ring-white/20 hover:scale-[1.01] opacity-75 hover:opacity-100 shadow-sm'
                                                        }`}>
                                                            <img 
                                                                src={part.poster_path ? `${TMDB_IMAGE_BASE}${part.poster_path}` : "https://placehold.co/300x450"} 
                                                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                                                                alt={part.title}
                                                            />
                                                        </div>

                                                        {/* Movie Title & Release Year */}
                                                        <div className="mt-2.5 text-center px-0.5 w-full">
                                                            <h4 className={`text-xs md:text-sm font-medium leading-snug line-clamp-2 transition-colors ${
                                                                isCurrent ? 'text-white font-semibold' : 'text-zinc-300 group-hover:text-white'
                                                            }`}>
                                                                {part.title}
                                                            </h4>
                                                            <span className={`text-[11px] block mt-1 transition-colors ${
                                                                isCurrent ? 'text-zinc-400 font-medium' : 'text-zinc-500 group-hover:text-zinc-400 font-normal'
                                                            }`}>
                                                                {partYear}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                                        </div>
                                    )}
                                    {activeTab === 'characters' && (
                                        <div className="animate-in fade-in text-left">
                                            {charactersLoading ? (
                                                <div className="flex flex-col items-center justify-center py-16 gap-3">
                                                    <Loader2 className="animate-spin text-red-500" size={24} />
                                                    <span className="text-[10px] text-zinc-500 font-medium tracking-wider uppercase">Summoning characters...</span>
                                                </div>
                                            ) : charactersError ? (
                                                <div className="text-zinc-500 text-xs py-3 px-1 italic">{charactersError}</div>
                                            ) : animeCharacters.length === 0 ? (
                                                <div className="text-zinc-500 text-xs py-3 px-1 italic">No character data found for this anime.</div>
                                            ) : (
                                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                                    {animeCharacters.map((edge: any) => {
                                                        const charNode = edge.node;
                                                        const charName = charNode.name.userPreferred || charNode.name.full;
                                                        const charImage = charNode.image.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(charName)}&background=333&color=fff`;
                                                        const charRole = edge.role === 'MAIN' ? 'Main' : 'Supporting';
                                                        const voiceActor = edge.voiceActors?.[0];
                                                        const vaName = voiceActor?.name?.userPreferred || voiceActor?.name?.full;
                                                        
                                                        return (
                                                            <div
                                                                key={charNode.id}
                                                                onClick={() => onCharacterClick?.(charNode.id)}
                                                                className="group relative aspect-[2/3] rounded-2xl overflow-hidden bg-zinc-950 border border-white/5 hover:border-red-500/40 hover:shadow-[0_4px_15px_rgba(239,68,68,0.15)] hover:scale-[1.02] transition-all duration-500 animate-in fade-in cursor-pointer"
                                                            >
                                                                <img
                                                                    src={charImage}
                                                                    alt={charName}
                                                                    loading="lazy"
                                                                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                                                />
                                                                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-90 transition-opacity duration-300 pointer-events-none" />
                                                                
                                                                {/* Role Badge */}
                                                                <div className="absolute top-2 left-2 z-10 select-none">
                                                                    <span className={`px-2 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wider ${edge.role === 'MAIN' ? 'bg-red-600/90 text-white shadow-md shadow-red-600/10' : 'bg-black/60 text-zinc-300 border border-white/5'} backdrop-blur-sm`}>
                                                                        {charRole}
                                                                    </span>
                                                                </div>

                                                                <div className="absolute inset-0 p-3 flex flex-col justify-end text-left select-none">
                                                                    <h4 className="text-xs font-semibold text-white line-clamp-1 leading-tight group-hover:text-red-500 transition-colors duration-300 pointer-events-none">
                                                                        {charName}
                                                                    </h4>
                                                                    {vaName && (
                                                                        <span 
                                                                            onClick={(e) => handleVoiceActorClick(e, vaName)}
                                                                            className="text-[9px] text-zinc-400 hover:text-red-400 mt-1 cursor-pointer transition-colors line-clamp-1 font-medium relative z-20 pointer-events-auto"
                                                                        >
                                                                            VA: {vaName}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'relations' && (
                                        <div className="animate-in fade-in text-left space-y-6 pb-6 select-none">
                                            {relationCategories.length === 0 ? (
                                                <div className="text-zinc-500 text-xs py-3 px-1 italic">No relation data found.</div>
                                            ) : (
                                                relationCategories.map((cat) => (
                                                    <div key={cat.key} className="space-y-2">
                                                        {/* Category Title Header */}
                                                        <div className="flex items-center justify-between border-b border-white/5 pb-1.5">
                                                            <h3 className="text-xs sm:text-sm font-semibold text-zinc-300 tracking-wide flex items-center gap-2">
                                                                <span>{cat.title}</span>
                                                                <span className="text-[10px] font-medium text-zinc-500 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                                                                    {cat.items.length}
                                                                </span>
                                                            </h3>
                                                        </div>

                                                        {/* Horizontal Scroll Row */}
                                                        <div className="flex gap-3 sm:gap-4 overflow-x-auto hide-scrollbar scroll-smooth py-1.5 pr-2">
                                                            {cat.items.map((edge: any) => {
                                                                const relNode = edge.node;
                                                                const relTitle = relNode.title.userPreferred || relNode.title.english || relNode.title.romaji;
                                                                const relYear = relNode.startDate?.year || 'TBA';
                                                                const relType = edge.relationType;
                                                                const relFormat = relNode.format || 'Anime';
                                                                const isMatching = matchingRelationId === relNode.id;

                                                                return (
                                                                    <div 
                                                                        key={relNode.id} 
                                                                        onClick={() => {
                                                                            if (!isMatching) handleRelationClick(relNode);
                                                                        }}
                                                                        className="w-28 sm:w-32 md:w-36 shrink-0 group/rel cursor-pointer flex flex-col transition-all duration-300"
                                                                    >
                                                                        {/* Poster Box */}
                                                                        <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-zinc-950 border border-white/10 group-hover/rel:border-red-500/40 group-hover/rel:scale-[1.02] transition-all duration-300">
                                                                            <img
                                                                                src={relNode.coverImage?.large || relNode.coverImage?.extraLarge || "https://placehold.co/300x450"}
                                                                                alt={relTitle}
                                                                                loading="lazy"
                                                                                className="w-full h-full object-cover transition-transform duration-500 group-hover/rel:scale-105"
                                                                            />

                                                                            {isMatching && (
                                                                                <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm z-30">
                                                                                    <Loader2 className="animate-spin text-red-600" size={20} />
                                                                                </div>
                                                                            )}

                                                                            {/* Relation Type Badge on Poster */}
                                                                            {relType && (
                                                                                <div className="absolute top-1.5 left-1.5 z-10 select-none">
                                                                                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-medium ${getRelationBadgeClass(relType)} shadow-sm backdrop-blur-md opacity-90`}>
                                                                                        {formatRelationType(relType)}
                                                                                    </span>
                                                                                </div>
                                                                            )}
                                                                        </div>

                                                                        {/* Text & Details Below Poster */}
                                                                        <div className="mt-1.5 px-0.5 text-left space-y-0.5">
                                                                            <h4 className="text-[11px] sm:text-xs font-medium text-zinc-300 group-hover/rel:text-red-400 transition-colors line-clamp-1 leading-snug">
                                                                                {relTitle}
                                                                            </h4>
                                                                            <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 font-normal">
                                                                                <span>{formatMediaFormat(relFormat)}</span>
                                                                                <span>•</span>
                                                                                <span>{relYear}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'news' && (
                                        <div className="space-y-4 animate-in fade-in max-h-[820px] overflow-y-auto pr-1.5 custom-scrollbar text-left">
                                            {annNewsLoading ? (
                                                <div className="flex flex-col items-center justify-center py-16 gap-3">
                                                    <Loader2 className="animate-spin text-red-500" size={24} />
                                                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Fetching industry news...</span>
                                                </div>
                                            ) : annNewsError ? (
                                                <div className="text-center py-12 text-zinc-500 border border-white/5 rounded-2xl text-xs italic">
                                                    {annNewsError}
                                                </div>
                                            ) : annNews.length === 0 ? (
                                                <div className="text-center py-12 text-zinc-500 border border-white/5 rounded-2xl text-xs italic">
                                                    No recent news articles found for this anime.
                                                </div>
                                            ) : (
                                                <div className="space-y-4">
                                                    {annNews.map((item, idx) => {
                                                        const cleanTitle = item.title
                                                            ? item.title.replace(/\s*-\s*Anime\s*News\s*Network$/i, '')
                                                            : 'Anime News Article';
                                                        
                                                        const pubDateFormatted = item.pubDate
                                                            ? new Date(item.pubDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                                                            : 'Recent';

                                                        return (
                                                            <a
                                                                key={idx}
                                                                href={item.link}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="block bg-white/5 border border-white/5 hover:border-white/10 p-5 rounded-2xl transition-all duration-300 hover:scale-[1.005] group animate-in fade-in"
                                                            >
                                                                <div className="flex items-start gap-4">
                                                                    <div className="p-3 bg-red-600/10 border border-red-500/20 text-red-500 rounded-xl flex items-center justify-center shrink-0">
                                                                        <Newspaper size={18} />
                                                                    </div>
                                                                    <div className="flex-1 min-w-0">
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{pubDateFormatted}</span>
                                                                            <span className="w-1 h-1 rounded-full bg-zinc-700" />
                                                                            <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider">ANN News</span>
                                                                        </div>
                                                                        <h4 className="font-bold text-white text-sm sm:text-base leading-snug group-hover:text-red-500 transition-colors duration-300">
                                                                            {cleanTitle}
                                                                        </h4>
                                                                        {item.description && (
                                                                            <p className="text-zinc-400 text-xs mt-2 line-clamp-3 leading-relaxed font-light font-sans">
                                                                                {item.description.replace(/<\/?[^>]+(>|$)/g, "")}
                                                                            </p>
                                                                        )}
                                                                        <div className="mt-3 flex items-center gap-1.5 text-red-500 text-[10px] font-extrabold uppercase tracking-wider">
                                                                            <span>Read full story</span>
                                                                            <ExternalLink size={10} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </a>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'reviews' && (() => {
                                        const tmdbScore10 = displayData.vote_average || 0;
                                        const score5 = tmdbScore10 > 0 ? (tmdbScore10 / 2).toFixed(1) : "4.7";
                                        const totalCountRaw = displayData.vote_count || (displayData.reviews?.results?.length ? displayData.reviews.results.length * 150 : 4300);
                                        const countFormatted = totalCountRaw >= 1000 ? `${(totalCountRaw / 1000).toFixed(1)}K` : `${totalCountRaw}`;

                                        const numScore = parseFloat(score5);
                                        const p5 = Math.max(5, Math.min(90, Math.round(Math.pow(numScore / 5, 4) * 82)));
                                        const p4 = Math.max(3, Math.min(45, Math.round((100 - p5) * 0.65)));
                                        const p3 = Math.max(2, Math.min(25, Math.round((100 - p5 - p4) * 0.6)));
                                        const p2 = Math.max(1, Math.min(15, Math.round((100 - p5 - p4 - p3) * 0.5)));
                                        const p1 = Math.max(1, 100 - p5 - p4 - p3 - p2);
                                        const percentages: Record<number, number> = { 5: p5, 4: p4, 3: p3, 2: p2, 1: p1 };

                                        const tmdbReviews = displayData.reviews?.results || [];
                                        const hasAnyReviews = tmdbReviews.length > 0 || (isAnime && aniListReviews.length > 0) || (isDrama && mdlReviews.length > 0);

                                        return (
                                            <div className="space-y-6 animate-in fade-in max-h-[820px] overflow-y-auto pr-1.5 custom-scrollbar text-left">
                                                {/* Rating Summary Header */}
                                                <div className="liquid-glass-panel rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-6">
                                                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                                                        <span className="text-[11px] uppercase tracking-wider font-semibold text-white/45 mb-1">Overall Rating</span>
                                                        <div className="text-4xl sm:text-5xl font-bold text-white tracking-tight mb-2">
                                                            {score5}
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="flex items-center gap-1 text-amber-400">
                                                                {[1, 2, 3, 4, 5].map((star) => (
                                                                    <Star 
                                                                        key={star} 
                                                                        size={15} 
                                                                        className={star <= Math.round(numScore) ? "fill-amber-400 text-amber-400" : "fill-white/10 text-white/10"} 
                                                                    />
                                                                ))}
                                                            </div>
                                                            <span className="text-xs font-medium text-white/50">
                                                                ({countFormatted} ratings)
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Star Percentage Breakdown */}
                                                    <div className="w-full md:w-72 space-y-2">
                                                        {[5, 4, 3, 2, 1].map((starNum) => {
                                                            const pct = percentages[starNum];
                                                            return (
                                                                <div key={starNum} className="flex items-center gap-3 text-xs font-medium text-white/75">
                                                                    <div className="flex items-center gap-1 w-6 justify-end font-medium text-white/55">
                                                                        <span>{starNum}</span>
                                                                        <Star size={10} className="fill-amber-400 text-amber-400" />
                                                                    </div>
                                                                    <div className="flex-1 bg-white/[0.06] h-2 rounded-full overflow-hidden">
                                                                        <div 
                                                                            className="bg-gradient-to-r from-amber-400/90 to-amber-300/80 h-full rounded-full transition-all duration-700 ease-out" 
                                                                            style={{ width: `${pct}%` }}
                                                                        />
                                                                    </div>
                                                                    <span className="w-9 text-right text-xs font-medium text-white/55">
                                                                        {pct}%
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Reviews Cards in 2-Column Grid */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {tmdbReviews.map(review => {
                                                        const rating10 = review.author_details?.rating;
                                                        const starVal = rating10 ? Math.min(5, Math.max(1, Math.round(rating10 / 2))) : 5;
                                                        const dateStr = new Date(review.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                                        const isExpanded = expandedReviews[review.id];

                                                        return (
                                                            <div key={review.id} className="bg-white/[0.03] hover:bg-white/[0.05] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3 transition-colors">
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <div className="flex items-center gap-3 min-w-0">
                                                                            <div className="w-9 h-9 rounded-full bg-white/[0.08] flex items-center justify-center font-semibold text-xs text-white uppercase shrink-0">
                                                                                {review.author.charAt(0)}
                                                                            </div>
                                                                            <div className="min-w-0 flex-1">
                                                                                <h4 className="font-semibold text-white text-sm truncate">{review.author}</h4>
                                                                                <p className="text-[11px] text-white/45 font-normal">{dateStr} • TMDB Review</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-0.5 text-amber-400 shrink-0 px-2.5 py-1 rounded-full bg-white/[0.05]">
                                                                            {[1, 2, 3, 4, 5].map((s) => (
                                                                                <Star 
                                                                                    key={s} 
                                                                                    size={11} 
                                                                                    className={s <= starVal ? "fill-amber-400 text-amber-400" : "fill-white/10 text-white/10"} 
                                                                                />
                                                                            ))}
                                                                        </div>
                                                                    </div>

                                                                    <p className={`text-white/70 text-xs sm:text-sm leading-relaxed font-normal whitespace-pre-line ${isExpanded ? '' : 'line-clamp-4'}`}>
                                                                        {review.content}
                                                                    </p>
                                                                </div>

                                                                {review.content.length > 240 && (
                                                                    <div className="pt-1">
                                                                        <TvFocusButton
                                                                            onClick={() => toggleReviewExpand(review.id)}
                                                                            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer"
                                                                        >
                                                                            {isExpanded ? 'Show Less' : 'Read More'}
                                                                        </TvFocusButton>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}

                                                    {isAnime && aniListReviewsLoading ? (
                                                        <div className="col-span-full flex items-center justify-center py-6 gap-2">
                                                            <Loader2 className="animate-spin text-white/60" size={16} />
                                                            <span className="text-[11px] text-white/45 font-medium">Loading reviews...</span>
                                                        </div>
                                                    ) : isAnime && aniListReviews.length ? aniListReviews.map(rev => {
                                                        const starVal = rev.score ? Math.min(5, Math.max(1, Math.round((rev.score / 100) * 5))) : 5;
                                                        const dateStr = new Date(rev.createdAt * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                                        const isExpanded = expandedReviews[rev.id.toString()];
                                                        const cleanBody = (rev.body || '').replace(/<br\s*\/?>/gi, '\n').replace(/[_*~`#]+/g, '').replace(/\n{3,}/g, '\n\n').trim();

                                                        return (
                                                            <div key={rev.id} className="bg-white/[0.03] hover:bg-white/[0.05] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3 transition-colors">
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <div className="flex items-center gap-3 min-w-0">
                                                                            <img 
                                                                                src={rev.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(rev.user?.name || 'User')}&background=333&color=fff`} 
                                                                                className="w-9 h-9 rounded-full object-cover bg-white/[0.06] shrink-0" 
                                                                                alt="" 
                                                                            />
                                                                            <div className="min-w-0 flex-1">
                                                                                <h4 className="font-semibold text-white text-sm truncate">{rev.user?.name}</h4>
                                                                                <p className="text-[11px] text-white/45 font-normal">{dateStr} • Community Review</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-0.5 text-amber-400 shrink-0 px-2.5 py-1 rounded-full bg-white/[0.05]">
                                                                            {[1, 2, 3, 4, 5].map((s) => (
                                                                                <Star 
                                                                                    key={s} 
                                                                                    size={11} 
                                                                                    className={s <= starVal ? "fill-amber-400 text-amber-400" : "fill-white/10 text-white/10"} 
                                                                                />
                                                                            ))}
                                                                        </div>
                                                                    </div>

                                                                    {rev.summary && (
                                                                        <h5 className="font-semibold text-white text-xs sm:text-sm leading-snug">{rev.summary}</h5>
                                                                    )}
                                                                    <p className={`text-white/70 text-xs sm:text-sm leading-relaxed font-normal whitespace-pre-line ${isExpanded ? '' : 'line-clamp-4'}`}>
                                                                        {cleanBody}
                                                                    </p>
                                                                </div>

                                                                {cleanBody.length > 240 && (
                                                                    <div className="pt-1">
                                                                        <TvFocusButton
                                                                            onClick={() => toggleReviewExpand(rev.id.toString())}
                                                                            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/75 hover:text-white transition-all cursor-pointer"
                                                                        >
                                                                            {isExpanded ? 'Show Less' : 'Read More'}
                                                                        </TvFocusButton>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    }) : null}

                                                    {isDrama && mdlLoading ? (
                                                        <div className="col-span-full flex items-center justify-center py-6 gap-2">
                                                            <Loader2 className="w-4 h-4 text-zinc-400 animate-spin" size={16} />
                                                            <span className="text-[10px] text-zinc-400 font-medium tracking-wider uppercase">Fetching MyDramaList reviews...</span>
                                                        </div>
                                                    ) : isDrama && mdlReviews.length ? mdlReviews.map((rev, idx) => {
                                                        const starVal = rev.rating ? Math.min(5, Math.max(1, Math.round(parseFloat(rev.rating) / 2))) : 5;
                                                        const isExpanded = expandedReviews[`mdl-${idx}`];

                                                        return (
                                                            <div key={`mdl-rev-${idx}`} className="border-b border-white/[0.06] pb-5 text-left flex flex-col justify-between space-y-3">
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center gap-3">
                                                                        <img 
                                                                            src={rev.user_avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(rev.username || 'User')}&background=333&color=fff`} 
                                                                            className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0" 
                                                                            alt="" 
                                                                        />
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="flex items-center gap-2">
                                                                                <h4 className="font-semibold text-white text-sm truncate">{rev.username}</h4>
                                                                                <span className="text-amber-500/80 text-xs font-medium tracking-wide shrink-0">• MDL Fan</span>
                                                                            </div>
                                                                            <p className="text-[11px] text-zinc-400 font-normal">{rev.date}</p>
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center gap-1 text-amber-400">
                                                                        {[1, 2, 3, 4, 5].map((s) => (
                                                                            <Star 
                                                                                key={s} 
                                                                                size={12} 
                                                                                className={s <= starVal ? "fill-amber-400 text-amber-400" : "fill-zinc-800 text-zinc-800"} 
                                                                            />
                                                                        ))}
                                                                    </div>

                                                                    <p className={`text-zinc-300 text-xs sm:text-sm leading-relaxed font-normal whitespace-pre-line ${isExpanded ? '' : 'line-clamp-4'}`}>
                                                                        {rev.review}
                                                                    </p>
                                                                </div>

                                                                {rev.review && rev.review.length > 240 && (
                                                                    <div className="pt-1">
                                                                        <TvFocusButton
                                                                            onClick={() => toggleReviewExpand(`mdl-${idx}`)}
                                                                            className="text-xs font-semibold text-zinc-300 hover:text-white transition-colors focus:outline-none cursor-pointer bg-transparent border-0 p-0"
                                                                        >
                                                                            {isExpanded ? 'Show Less' : 'Read More'}
                                                                        </TvFocusButton>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    }) : null}

                                                    {!hasAnyReviews && (
                                                        <div className="col-span-full text-center py-12 text-zinc-500 text-xs italic">
                                                            No reviews available yet.
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                    
                                    {activeTab === 'media' && (() => {
                                        const aniListTrailerKey = (aniListMedia?.trailer?.site === 'youtube' || aniListMedia?.trailer?.site === 'YouTube') ? aniListMedia?.trailer?.id : null;
                                        let allVideos = displayData.videos?.results?.filter((v: any) => v.site === 'YouTube') || [];
                                        if (allVideos.length === 0 && aniListTrailerKey) {
                                            allVideos = [{
                                                id: aniListTrailerKey,
                                                key: aniListTrailerKey,
                                                name: `${title} Official Trailer`,
                                                site: 'YouTube',
                                                type: 'Trailer'
                                            }];
                                        }
                                        const featuredVideo = allVideos.find((v: any) => v.type === 'Trailer') || allVideos[0];
                                        const otherVideos = allVideos.filter((v: any) => v.key !== featuredVideo?.key);

                                        let backdrops = displayData.images?.backdrops || [];
                                        if (backdrops.length === 0 && aniListMedia?.bannerImage) {
                                            backdrops = [{ file_path: aniListMedia.bannerImage, isFullUrl: true }];
                                        }

                                        let posters = displayData.images?.posters || [];
                                        if (posters.length === 0 && (aniListMedia?.coverImage?.extraLarge || aniListMedia?.coverImage?.large)) {
                                            posters = [{ file_path: aniListMedia.coverImage?.extraLarge || aniListMedia.coverImage?.large, isFullUrl: true }];
                                        }

                                        const logos = displayData.images?.logos || [];

                                        return (
                                            <div className="space-y-8 animate-in fade-in text-left pb-6">
                                                {/* Section 1: Trailers & More */}
                                                {allVideos.length > 0 && (
                                                    <div className="space-y-4">
                                                        <div className="flex items-center justify-between">
                                                            <h3 className="text-base md:text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                                                                <span>Trailers & More</span>
                                                                <span className="text-xs font-medium text-white/65 bg-white/[0.07] px-2.5 py-0.5 rounded-full">
                                                                    {allVideos.length}
                                                                </span>
                                                            </h3>
                                                        </div>

                                                        <div className={`grid grid-cols-1 ${otherVideos.length > 0 ? 'lg:grid-cols-[1.45fr_1fr] gap-4 items-start' : ''}`}>
                                                            {featuredVideo && (
                                                                <div
                                                                    onClick={() => setViewingTrailerKey(featuredVideo.key)}
                                                                    className={`relative w-full ${otherVideos.length === 0 ? 'max-w-2xl' : ''} aspect-video rounded-2xl overflow-hidden group bg-white/[0.03] shadow-xl cursor-pointer`}
                                                                >
                                                                    <img 
                                                                        src={`https://img.youtube.com/vi/${featuredVideo.key}/maxresdefault.jpg`}
                                                                        onError={(e) => {
                                                                            (e.target as HTMLImageElement).src = `https://img.youtube.com/vi/${featuredVideo.key}/hqdefault.jpg`;
                                                                        }}
                                                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                                                                        alt={featuredVideo.name}
                                                                    />
                                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-between p-4 sm:p-5">
                                                                        <div className="flex justify-end">
                                                                            <span className="bg-black/60 backdrop-blur-md text-white/90 text-[10px] uppercase font-semibold tracking-wider px-3 py-1 rounded-full">
                                                                                {featuredVideo.type || 'Official Trailer'}
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-end justify-between gap-3">
                                                                            <div className="min-w-0 flex-1">
                                                                                <h4 className="font-semibold text-white text-sm sm:text-base drop-shadow-md line-clamp-1">
                                                                                    {featuredVideo.name}
                                                                                </h4>
                                                                                <p className="text-[11px] text-white/65 font-normal mt-0.5">YouTube HD Video</p>
                                                                            </div>
                                                                            <TvFocusButton 
                                                                                onClick={(e: any) => { e?.stopPropagation?.(); setViewingTrailerKey(featuredVideo.key); }}
                                                                                className="w-11 h-11 rounded-full bg-white hover:bg-white/90 text-black flex items-center justify-center shadow-xl transition-all duration-300 group-hover:scale-105 active:scale-95 flex-shrink-0 cursor-pointer border-0 outline-none"
                                                                            >
                                                                                <Play size={16} className="fill-black text-black translate-x-0.5" />
                                                                            </TvFocusButton>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {otherVideos.length > 0 && (
                                                                <div className="liquid-glass-panel rounded-2xl p-3 flex flex-col gap-2 lg:max-h-[410px]">
                                                                    <div className="flex items-center justify-between px-1.5 pb-1">
                                                                        <span className="text-xs font-semibold text-white/75">More Videos</span>
                                                                        <span className="text-[11px] text-white/40">{otherVideos.length} clips</span>
                                                                    </div>
                                                                    <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto hide-scrollbar lg:custom-scrollbar pr-0.5">
                                                                        {otherVideos.map((video: any) => (
                                                                            <TvFocusButton 
                                                                                key={video.id || video.key}
                                                                                onClick={() => setViewingTrailerKey(video.key)}
                                                                                className="w-60 lg:w-full flex-shrink-0 group flex flex-col lg:flex-row lg:items-center gap-2.5 rounded-xl overflow-hidden lg:overflow-visible cursor-pointer bg-white/[0.03] hover:bg-white/[0.08] text-left p-0 lg:p-2 transition-all duration-200"
                                                                            >
                                                                                <div className="relative w-full lg:w-32 aspect-video rounded-xl lg:rounded-lg overflow-hidden shrink-0 bg-black/40">
                                                                                    <img 
                                                                                        src={`https://img.youtube.com/vi/${video.key}/hqdefault.jpg`}
                                                                                        className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-85"
                                                                                        alt={video.name}
                                                                                    />
                                                                                    <div className="absolute inset-0 bg-black/35 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                                                                                        <div className="w-7 h-7 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white transition-transform group-hover:scale-110">
                                                                                            <Play size={12} className="fill-white translate-x-0.5" />
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="min-w-0 flex-1 px-2.5 pb-2.5 lg:p-0">
                                                                                    <p className="text-xs font-medium text-white/90 group-hover:text-white line-clamp-2 leading-snug">{video.name}</p>
                                                                                    <p className="text-[10px] text-white/45 font-medium uppercase tracking-wider mt-1">{video.type}</p>
                                                                                </div>
                                                                            </TvFocusButton>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Section 2: Images / Snapshots */}
                                                {backdrops.length > 0 && (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center justify-between">
                                                            <h3 className="text-base md:text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                                                                <span>Images</span>
                                                                <span className="text-xs font-medium text-white/65 bg-white/[0.07] px-2.5 py-0.5 rounded-full">
                                                                    {backdrops.length}
                                                                </span>
                                                            </h3>
                                                        </div>
                                                        <div className="flex gap-3.5 overflow-x-auto hide-scrollbar scroll-smooth py-2 pr-2">
                                                            {backdrops.map((img: any, i: number) => (
                                                                <TvFocusButton 
                                                                    key={i} 
                                                                    onClick={() => setViewingImage(img.isFullUrl ? img.file_path : `${TMDB_BACKDROP_BASE}${img.file_path}`)}
                                                                    className="w-64 sm:w-72 aspect-video flex-shrink-0 rounded-2xl overflow-hidden cursor-pointer bg-white/[0.03] shadow-md group relative p-0 transition-all duration-300 hover:scale-[1.02]"
                                                                >
                                                                    <img 
                                                                        src={img.isFullUrl ? img.file_path : `${TMDB_IMAGE_BASE}${img.file_path}`} 
                                                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                                                                        alt="Snapshot"
                                                                        loading="lazy"
                                                                    />
                                                                    <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                                                                        <span className="text-[10px] uppercase font-semibold tracking-wider text-white bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-full">View Full</span>
                                                                    </div>
                                                                </TvFocusButton>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Section 3: Posters */}
                                                {posters.length > 0 && (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center justify-between">
                                                            <h3 className="text-base md:text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                                                                <span>Posters</span>
                                                                <span className="text-xs font-medium text-zinc-400 bg-white/[0.06] border border-white/[0.08] px-2.5 py-0.5 rounded-full">
                                                                    {posters.length}
                                                                </span>
                                                            </h3>
                                                        </div>
                                                        <div className="flex gap-4 overflow-x-auto hide-scrollbar scroll-smooth py-2 pr-2">
                                                            {posters.map((img: any, i: number) => (
                                                                <TvFocusButton 
                                                                    key={i} 
                                                                    onClick={() => setViewingImage(img.isFullUrl ? img.file_path : `${TMDB_BACKDROP_BASE}${img.file_path}`)}
                                                                    className="w-36 sm:w-40 aspect-[2/3] flex-shrink-0 rounded-xl overflow-hidden cursor-pointer bg-white/[0.03] border border-white/[0.08] hover:border-white/20 shadow-md group relative p-0 transition-all duration-300 hover:scale-[1.02]"
                                                                >
                                                                    <img 
                                                                        src={img.isFullUrl ? img.file_path : `${TMDB_IMAGE_BASE}${img.file_path}`} 
                                                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                                                                        alt="Poster"
                                                                        loading="lazy"
                                                                    />
                                                                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                                                                        <span className="text-[10px] uppercase font-semibold tracking-wider text-white bg-black/70 backdrop-blur-md border border-white/15 px-3 py-1.5 rounded-full">View Full</span>
                                                                    </div>
                                                                </TvFocusButton>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Section 4: Logos */}
                                                {logos.length > 0 && (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center justify-between">
                                                            <h3 className="text-base md:text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                                                                <span>Logos</span>
                                                                <span className="text-xs font-medium text-zinc-400 bg-white/[0.06] border border-white/[0.08] px-2.5 py-0.5 rounded-full">
                                                                    {logos.length}
                                                                </span>
                                                            </h3>
                                                        </div>
                                                        <div className="flex gap-4 overflow-x-auto hide-scrollbar scroll-smooth py-2 pr-2">
                                                            {logos.map((img: any, i: number) => (
                                                                <TvFocusButton 
                                                                    key={i} 
                                                                    onClick={() => setViewingImage(`${TMDB_BACKDROP_BASE}${img.file_path}`)}
                                                                    className="w-48 sm:w-52 aspect-[2/1] flex-shrink-0 rounded-xl overflow-hidden cursor-pointer flex items-center justify-center p-4 bg-white/[0.03] border border-white/[0.08] hover:border-white/20 shadow-md group relative transition-all duration-300 hover:scale-[1.02]"
                                                                >
                                                                    <img 
                                                                        src={`${TMDB_IMAGE_BASE}${img.file_path}`} 
                                                                        className="max-w-full max-h-full object-contain filter drop-shadow-lg transition-transform duration-300 group-hover:scale-105" 
                                                                        alt="Logo"
                                                                        loading="lazy"
                                                                    />
                                                                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                                                                        <span className="text-[10px] uppercase font-semibold tracking-wider text-white bg-black/70 backdrop-blur-md border border-white/15 px-3 py-1.5 rounded-full">View Full</span>
                                                                    </div>
                                                                </TvFocusButton>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {allVideos.length === 0 && backdrops.length === 0 && posters.length === 0 && logos.length === 0 && (
                                                    <div className="text-center py-12 text-zinc-400 rounded-2xl text-xs font-medium bg-white/[0.02] border border-white/[0.05]">
                                                        No media items available yet.
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    {activeTab === 'social' && isAnime && (
                                        <div className="space-y-6 animate-in fade-in select-none text-left">
                                            {/* Activities list */}
                                            <div className="space-y-4">
                                                <h4 className="font-semibold text-xs sm:text-sm text-white/75 uppercase tracking-wider">Community Feed</h4>
                                                {socialActivitiesLoading ? (
                                                    <div className="flex items-center justify-center py-8 gap-2">
                                                        <Loader2 className="animate-spin text-white/60" size={16} />
                                                        <span className="text-[11px] text-white/45 font-medium">Loading discussion feed...</span>
                                                    </div>
                                                ) : combinedSocialActivities.length === 0 ? (
                                                    <p className="text-white/45 text-xs italic py-6">No discussions about this anime yet. Be the first to share your thoughts!</p>
                                                ) : (
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                                        {combinedSocialActivities.map((act) => {
                                                            const isText = act.type === 'TEXT';
                                                            const statusText = (act.status || '').toLowerCase().replace(/_/g, ' ');
                                                            const progressText = act.progress ? ` ${act.progress} of` : '';
                                                            const actionText = isText
                                                                ? act.text
                                                                : `${statusText.charAt(0).toUpperCase() + statusText.slice(1)}${progressText} ${title}`;
                                                            const isLiked = likedSocialIds.includes(act.id);
                                                            const displayLikes = (act.likeCount || 0) + (isLiked ? 1 : 0);

                                                            return (
                                                                <div key={act.id} className="bg-white/[0.03] hover:bg-white/[0.06] p-4 rounded-2xl text-left flex flex-col justify-between h-full transition-colors">
                                                                    <div>
                                                                        <div className="flex items-center gap-2.5 mb-3">
                                                                            <img 
                                                                                src={act.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(act.user?.name || 'User')}&background=333&color=fff`} 
                                                                                className="w-8 h-8 rounded-full object-cover bg-white/[0.06]" 
                                                                                alt="" 
                                                                            />
                                                                            <div className="min-w-0 flex-1">
                                                                                <h5 className="font-semibold text-xs text-white leading-tight truncate">{act.user?.name}</h5>
                                                                                <p className="text-[10px] text-white/40 font-normal mt-0.5">{new Date(act.createdAt * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}</p>
                                                                            </div>
                                                                            {act.isLocal && (
                                                                                <span className="ml-auto px-2 py-0.5 rounded-full text-[9px] bg-white/[0.08] text-white/75 font-medium">You</span>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-white/75 text-xs leading-relaxed line-clamp-4 font-normal whitespace-pre-line break-words">
                                                                            {actionText}
                                                                        </p>
                                                                    </div>
                                                                    <div className="flex items-center justify-between pt-3 mt-3.5 text-[11px] font-medium">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleToggleSocialLike(act.id)}
                                                                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] transition-colors cursor-pointer ${
                                                                                isLiked ? 'text-rose-400' : 'text-white/55 hover:text-white/85'
                                                                            }`}
                                                                        >
                                                                            <Heart size={11} className={isLiked ? 'fill-current' : 'fill-none'} />
                                                                            <span>{displayLikes} {displayLikes === 1 ? 'Like' : 'Likes'}</span>
                                                                        </button>
                                                                        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] text-white/50">
                                                                            <MessageCircle size={11} />
                                                                            <span>{act.replyCount || 0}</span>
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Recommendations list */}
                                            {socialRecommendations.length > 0 && (
                                                <div className="space-y-4 pt-4">
                                                    <h4 className="font-semibold text-xs sm:text-sm text-white/75 uppercase tracking-wider">Fans Also Recommended</h4>
                                                    <div className="grid grid-cols-3 md:grid-cols-6 gap-3 sm:gap-4">
                                                        {socialRecommendations.map((node) => {
                                                            const isMatching = matchingRelationId === node.mediaRecommendation?.id;
                                                            return (
                                                                <div 
                                                                    key={node.id} 
                                                                    onClick={() => {
                                                                        if (node.mediaRecommendation?.id && !isMatching) {
                                                                            handleRelationClick(node.mediaRecommendation);
                                                                        }
                                                                    }}
                                                                    className="cursor-pointer group/rec"
                                                                >
                                                                    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-white/[0.04] group-hover/rec:scale-[1.03] transition-transform duration-200 mb-1.5 shadow-sm">
                                                                        <img src={node.mediaRecommendation?.coverImage?.large} className="w-full h-full object-cover" alt="" />
                                                                        {isMatching && (
                                                                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm z-30">
                                                                                <Loader2 className="animate-spin text-white/80" size={20} />
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <h5 className="font-medium text-[11px] text-white/75 group-hover/rec:text-white transition-colors line-clamp-2 leading-tight">
                                                                        {node.mediaRecommendation?.title?.english || node.mediaRecommendation?.title?.userPreferred}
                                                                    </h5>
                                                                    <span className="text-[10px] text-amber-400/90 font-medium">★ {node.rating}</span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {activeTab === 'themes' && isAnime && (
                                        <div className="space-y-6 animate-in fade-in select-none text-left">
                                            {themesLoading ? (
                                                <div className="flex flex-col items-center justify-center py-16 gap-3">
                                                    <Loader2 className="animate-spin text-zinc-400" size={24} />
                                                    <span className="text-[10px] text-zinc-400 font-medium tracking-wider uppercase">Loading theme songs...</span>
                                                </div>
                                            ) : !animeThemes || (animeThemes.openings.length === 0 && animeThemes.endings.length === 0) ? (
                                                <div className="text-zinc-400 text-xs py-3 px-1 italic">No theme songs found for this anime.</div>
                                            ) : (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                    {animeThemes.openings.length > 0 && (
                                                        <div className="space-y-3">
                                                            <h4 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2 mb-2">
                                                                <Headphones size={15} className="text-zinc-400" />
                                                                <span>Openings (OP)</span>
                                                            </h4>
                                                            <div className="space-y-1">
                                                                {animeThemes.openings.map((op, idx) => (
                                                                    <div key={idx} className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-white/[0.04] border border-transparent hover:border-white/[0.06] transition-all gap-3">
                                                                        <span className="text-xs sm:text-sm text-zinc-200 font-medium leading-relaxed">{op}</span>
                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            <a
                                                                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(op)}`}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 hover:text-white rounded-lg border border-white/[0.06] transition-all"
                                                                                title="Search on YouTube"
                                                                            >
                                                                                <Play size={13} fill="currentColor" />
                                                                            </a>
                                                                            <a
                                                                                href={`https://open.spotify.com/search/${encodeURIComponent(op)}`}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 hover:text-white rounded-lg border border-white/[0.06] transition-all"
                                                                                title="Search on Spotify"
                                                                            >
                                                                                <Music size={13} />
                                                                            </a>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {animeThemes.endings.length > 0 && (
                                                        <div className="space-y-3">
                                                            <h4 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2 mb-2">
                                                                <Headphones size={15} className="text-zinc-400" />
                                                                <span>Endings (ED)</span>
                                                            </h4>
                                                            <div className="space-y-1">
                                                                {animeThemes.endings.map((ed, idx) => (
                                                                    <div key={idx} className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-white/[0.04] border border-transparent hover:border-white/[0.06] transition-all gap-3">
                                                                        <span className="text-xs sm:text-sm text-zinc-200 font-medium leading-relaxed">{ed}</span>
                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            <a
                                                                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ed)}`}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 hover:text-white rounded-lg border border-white/[0.06] transition-all"
                                                                                title="Search on YouTube"
                                                                            >
                                                                                <Play size={13} fill="currentColor" />
                                                                            </a>
                                                                            <a
                                                                                href={`https://open.spotify.com/search/${encodeURIComponent(ed)}`}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                className="p-1.5 bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 hover:text-white rounded-lg border border-white/[0.06] transition-all"
                                                                                title="Search on Spotify"
                                                                            >
                                                                                <Music size={13} />
                                                                            </a>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {activeTab === 'seasons' && isTv && (
                                        <div className="space-y-4 animate-in fade-in select-none text-left">
                                            {/* Season and Episode Control Header */}
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
                                                <h3 className="text-sm sm:text-base font-semibold text-white tracking-wide">Episodes</h3>
                                                <div className="flex items-center gap-2 w-full sm:w-auto">
                                                    {/* Season Selector Dropdown */}
                                                    <div className="relative shrink-0 z-30" ref={dropdownRef}>
                                                        <TvFocusButton
                                                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                                            className="flex items-center justify-between gap-3 bg-white/[0.07] hover:bg-white/[0.13] px-4 py-2 rounded-full text-white text-[11px] sm:text-xs font-semibold cursor-pointer transition-all duration-200 focus:outline-none select-none min-w-[140px] sm:min-w-[160px] active:scale-[0.98]"
                                                        >
                                                            <span className="truncate">
                                                                {displayData.seasons?.find(s => s.season_number === selectedSeason)?.name || `Season ${selectedSeason}`} 
                                                                {(() => {
                                                                    const s = displayData.seasons?.find(s => s.season_number === selectedSeason);
                                                                    return s && s.episode_count ? ` (${s.episode_count} Ep)` : '';
                                                                })()}
                                                            </span>
                                                            <ChevronDown size={14} className={`text-white/55 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180 text-white' : ''}`} />
                                                        </TvFocusButton>

                                                        {isDropdownOpen && (
                                                            <div className="absolute right-0 mt-2 min-w-[170px] sm:min-w-[190px] liquid-glass-panel rounded-2xl p-1.5 z-50 transition-all duration-200 transform origin-top-right max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2 space-y-0.5">
                                                                {displayData.seasons?.filter(s => s.season_number > 0).map((s) => {
                                                                    const isActive = s.season_number === selectedSeason;
                                                                    return (
                                                                        <TvFocusButton
                                                                            key={s.id}
                                                                            onClick={() => {
                                                                                setSelectedSeason(s.season_number);
                                                                                setIsDropdownOpen(false);
                                                                            }}
                                                                            className={`w-full text-left px-3 py-2 text-xs font-medium rounded-xl transition-all flex items-center justify-between gap-4 cursor-pointer ${
                                                                                isActive 
                                                                                    ? 'liquid-glass-active font-semibold' 
                                                                                    : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                                                                            }`}
                                                                        >
                                                                            <span className="truncate">{s.name}</span>
                                                                            <span className={`text-[10px] shrink-0 ${isActive ? 'text-white/75' : 'text-white/40'}`}>
                                                                                {s.episode_count ? `${s.episode_count} Ep` : ''}
                                                                            </span>
                                                                        </TvFocusButton>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Episode Search Bar */}
                                                    <div className="relative flex-1 sm:flex-none sm:min-w-[190px]">
                                                        <Search size={12} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
                                                        <input
                                                            type="text"
                                                            placeholder="Search episode..."
                                                            value={episodeSearch}
                                                            onChange={(e) => setEpisodeSearch(e.target.value)}
                                                            className="w-full bg-white/[0.06] hover:bg-white/[0.08] focus:bg-white/[0.1] pl-9 pr-12 py-2 rounded-full text-xs text-white placeholder-white/40 focus:outline-none transition-all"
                                                        />
                                                        {episodeSearch && (
                                                            <button
                                                                onClick={() => setEpisodeSearch("")}
                                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/55 hover:text-white font-medium cursor-pointer"
                                                            >
                                                                Clear
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Episodes List */}
                                            {episodesLoading ? (
                                                <div className="flex flex-col items-center justify-center py-12 gap-3">
                                                    <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
                                                    <p className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider">Loading episodes...</p>
                                                </div>
                                            ) : (
                                                <div className="space-y-3 max-h-[820px] overflow-y-auto pr-1.5 custom-scrollbar">
                                                    {(() => {
                                                        const filtered = episodes.filter(ep => {
                                                            const query = episodeSearch.toLowerCase();
                                                            return (ep.name || "").toLowerCase().includes(query) || (ep.overview || "").toLowerCase().includes(query);
                                                        });

                                                        if (filtered.length === 0) {
                                                            return (
                                                                <div className="text-center py-10 text-zinc-400 border border-white/[0.06] rounded-xl text-xs bg-white/[0.02]">
                                                                    No episodes found.
                                                                </div>
                                                            );
                                                        }

                                                        return filtered.map((episode) => {
                                                            const epThumbnail = episode.still_path 
                                                                ? (episode.still_path.startsWith('http') ? episode.still_path : `${TMDB_IMAGE_BASE}${episode.still_path}`)
                                                                : (displayData.backdrop_path 
                                                                    ? (displayData.backdrop_path.startsWith('http') ? displayData.backdrop_path : `${TMDB_IMAGE_BASE}${displayData.backdrop_path}`) 
                                                                    : "https://placehold.co/320x180");
                                                            
                                                            const epRuntime = episode.runtime 
                                                                ? `${episode.runtime} min` 
                                                                : (displayData.episode_run_time?.[0] ? `${displayData.episode_run_time[0]} min` : null);
                                                                
                                                            const epAirDate = episode.air_date 
                                                                ? new Date(episode.air_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                                                                : null;

                                                            return (
                                                                <div 
                                                                    key={episode.id}
                                                                    id={`episode-card-${episode.episode_number}`}
                                                                    onClick={() => {
                                                                        if (isExclusive) {
                                                                            setIsTmdbSource(true);
                                                                            setPlayParams({ season: selectedSeason, episode: episode.episode_number });
                                                                            onPlayStateChangeRef.current?.(true, selectedSeason, episode.episode_number);
                                                                            if (onProgress) {
                                                                                onProgress(movie, { currentTime: 0, duration: 3600, event: 'time', season: selectedSeason, episode: episode.episode_number });
                                                                            }
                                                                        }
                                                                    }}
                                                                    className="flex gap-3 sm:gap-4 p-3 sm:p-4 bg-white/[0.03] hover:bg-white/[0.06] rounded-xl sm:rounded-2xl border border-white/[0.07] hover:border-white/[0.15] transition-all cursor-pointer group relative overflow-hidden text-left shadow-sm"
                                                                >
                                                                    {/* Thumbnail */}
                                                                    <div className="relative aspect-video w-28 sm:w-36 md:w-44 shrink-0 rounded-lg sm:rounded-xl overflow-hidden shadow-md bg-black/40">
                                                                        <img 
                                                                            src={epThumbnail} 
                                                                            alt={episode.name} 
                                                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                                                                            loading="lazy"
                                                                            referrerPolicy="no-referrer"
                                                                        />
                                                                        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-md text-[9px] sm:text-[10px] font-semibold text-white z-10 border border-white/10 shadow">
                                                                            EP {episode.episode_number}
                                                                        </div>
                                                                        {isExclusive && (
                                                                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[2px]">
                                                                                <div className="p-2 sm:p-2.5 bg-white text-black rounded-full scale-90 group-hover:scale-100 transition-all duration-300 shadow-xl">
                                                                                    <Play size={12} className="fill-black text-black translate-x-0.5 sm:scale-110" />
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* Info */}
                                                                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                                        <h4 className="text-xs sm:text-sm font-semibold text-white group-hover:text-zinc-200 transition-colors leading-tight mb-1 truncate">
                                                                            {episode.name}
                                                                        </h4>
                                                                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 text-[9px] sm:text-[11px] text-zinc-400 mb-1.5 font-medium">
                                                                            {epRuntime && (
                                                                                <span className="flex items-center gap-1"><Clock size={10} className="text-zinc-400" /> {epRuntime}</span>
                                                                            )}
                                                                            {epAirDate && (
                                                                                <span className="flex items-center gap-1"><Calendar size={10} /> {epAirDate}</span>
                                                                            )}
                                                                            {episode.vote_average > 0 && (
                                                                                <span className="flex items-center gap-1 text-amber-400"><Star size={10} className="fill-amber-400 text-amber-400" /> {episode.vote_average.toFixed(1)}</span>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-[11px] sm:text-xs text-zinc-400 leading-relaxed line-clamp-2 font-normal">
                                                                            {episode.overview || "No synopsis available for this episode."}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            );
                                                        });
                                                    })()}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {activeTab === 'similar' && displayData.similar?.results && displayData.similar.results.length > 0 && (() => {
                                        const validSimilar = displayData.similar.results.filter((m: any) => m.poster_path || m.backdrop_path);
                                        if (validSimilar.length === 0) {
                                            return (
                                                <div className="py-12 text-center text-zinc-500 text-xs italic">
                                                    No similar titles available.
                                                </div>
                                            );
                                        }
                                        return (
                                            <div className="animate-in fade-in select-none text-left">
                                                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-x-3 gap-y-5 sm:gap-4 md:gap-5">
                                                    {validSimilar.slice(0, 21).map((sim: any) => {
                                                        const simWithMediaType = { ...sim, media_type: isTv ? 'tv' as const : 'movie' as const };
                                                        return (
                                                            <MovieCard 
                                                                key={sim.id}
                                                                className="w-full"
                                                                movie={simWithMediaType} 
                                                                onClick={() => { onSwitchMovie(simWithMediaType); }} 
                                                                isWatched={false} 
                                                                onToggleWatched={() => {}} 
                                                            />
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                    
                                    {activeTab === 'mdlCast' && isDrama && (
                                        <div className="space-y-6 animate-in fade-in select-none text-left">
                                            {mdlLoading ? (
                                                <div className="flex items-center justify-center py-12 gap-2">
                                                    <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                                                    <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Loading cast...</span>
                                                </div>
                                            ) : mdlCast.length > 0 ? (
                                                <div className="flex gap-6 overflow-x-auto pb-4 hide-scrollbar scroll-smooth">
                                                    {mdlCast.map((actor: any, idx) => (
                                                        <a
                                                            key={idx}
                                                            href={actor.profile_url || '#'}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex flex-col items-center text-center shrink-0 w-20 group cursor-pointer"
                                                        >
                                                            <div className="w-16 h-16 rounded-full overflow-hidden mb-3 bg-zinc-900 border border-white/5 transition-all group-hover:border-red-500/50 shadow-md">
                                                                <img
                                                                    src={actor.image || `https://ui-avatars.com/api/?name=${encodeURIComponent(actor.name)}&background=333&color=fff`}
                                                                    alt={actor.name}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            </div>
                                                            <h4 className="text-[10px] font-black text-white leading-tight mb-0.5 line-clamp-2 group-hover:text-red-500 transition-colors">{actor.name}</h4>
                                                            <p className="text-[9px] text-zinc-500 line-clamp-1 font-light">{actor.character || 'Cast'}</p>
                                                        </a>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-zinc-500 text-xs italic">No cast information available.</p>
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'mdlEpisodes' && isDrama && (
                                        <div className="space-y-4 animate-in fade-in select-none text-left">
                                            <div className="pb-3 border-b border-white/[0.08]">
                                                <h3 className="text-sm sm:text-base font-semibold text-white tracking-wide">Episodes</h3>
                                            </div>

                                            {mdlEpisodesLoading ? (
                                                <div className="flex flex-col items-center justify-center py-12 gap-3">
                                                    <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
                                                    <p className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider">Loading episodes...</p>
                                                </div>
                                            ) : mdlEpisodes.length > 0 ? (
                                                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1.5 custom-scrollbar">
                                                    {mdlEpisodes.map((episode, idx) => {
                                                        const epThumbnail = episode.image 
                                                            ? episode.image 
                                                            : (displayData.backdrop_path 
                                                                ? (displayData.backdrop_path.startsWith('http') ? displayData.backdrop_path : `${TMDB_IMAGE_BASE}${displayData.backdrop_path}`) 
                                                                : "https://images.unsplash.com/photo-1574375927938-d5a98e8edd85?q=80&w=400");
                                                        
                                                        return (
                                                            <div 
                                                                key={idx}
                                                                className="flex gap-3 sm:gap-4 p-3 sm:p-4 bg-white/[0.03] hover:bg-white/[0.06] rounded-xl sm:rounded-2xl border border-white/[0.07] hover:border-white/[0.15] transition-all group relative overflow-hidden text-left shadow-sm"
                                                            >
                                                                {/* Thumbnail */}
                                                                <div className="relative aspect-video w-28 sm:w-36 md:w-44 shrink-0 rounded-lg sm:rounded-xl overflow-hidden shadow-md bg-black/40">
                                                                    <img 
                                                                        src={epThumbnail} 
                                                                        alt={episode.title || `Episode ${episode.episode_number}`} 
                                                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                                                                        loading="lazy"
                                                                        referrerPolicy="no-referrer"
                                                                    />
                                                                    <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-md text-[9px] sm:text-[10px] font-semibold text-white z-10 border border-white/10 shadow">
                                                                        EP {episode.episode_number}
                                                                    </div>
                                                                </div>

                                                                {/* Info */}
                                                                <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                                    <h4 className="text-xs sm:text-sm font-semibold text-white group-hover:text-zinc-200 transition-colors leading-tight mb-1 truncate">
                                                                        {episode.title || `Episode ${episode.episode_number}`}
                                                                    </h4>
                                                                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 text-[9px] sm:text-[11px] text-zinc-400 mb-1.5 font-medium">
                                                                        {episode.air_date && (
                                                                            <span className="flex items-center gap-1"><Calendar size={10} /> {episode.air_date}</span>
                                                                        )}
                                                                        {episode.rating && episode.rating !== "N/A" && (
                                                                            <span className="flex items-center gap-1 text-amber-400 font-medium"><Star size={10} className="fill-amber-400 text-amber-400" /> {episode.rating}</span>
                                                                        )}
                                                                    </div>
                                                                    {episode.description && (
                                                                        <p className="text-[11px] sm:text-xs text-zinc-400 font-normal line-clamp-2 md:line-clamp-3 leading-relaxed">
                                                                            {episode.description}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <p className="text-zinc-400 text-xs italic">No episode information available.</p>
                                            )}
                                        </div>
                                    )}

                                    {activeTab === 'recs' && isDrama && (
                                        <div className="space-y-6 animate-in fade-in select-none text-left">
                                            {mdlLoading ? (
                                                <div className="flex items-center justify-center py-12 gap-2">
                                                    <Loader2 className="w-6 h-6 text-red-500 animate-spin" />
                                                    <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Loading recommendations...</span>
                                                </div>
                                            ) : mdlRecs.length > 0 ? (
                                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                                                    {mdlRecs.map((rec, idx) => (
                                                        <DramaRecCard
                                                            key={idx}
                                                            rec={rec}
                                                            apiKey={apiKey}
                                                            onSwitchMovie={onSwitchMovie}
                                                        />
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-zinc-500 text-xs italic">No recommendations available.</p>
                                            )}
                                        </div>
                                    )}
                                </div>



                            
                        </div>
                    </div>
                )}
            </div>
            {viewingImage && (
                <ImageLightbox
                    src={viewingImage}
                    images={[
                        ...(displayData?.images?.backdrops || []),
                        ...(displayData?.images?.posters || []),
                        ...(displayData?.images?.logos || []),
                    ].map((img: any) =>
                        img.isFullUrl ? img.file_path : `${TMDB_BACKDROP_BASE}${img.file_path}`
                    )}
                    onClose={() => setViewingImage(null)}
                />
            )}
            {viewingTrailerKey && createPortal(
                <div className="fixed inset-0 z-[500] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 animate-in fade-in" onClick={() => setViewingTrailerKey(null)}>
                    <div className="relative w-full max-w-4xl aspect-video rounded-3xl overflow-hidden bg-black shadow-2xl" onClick={e => e.stopPropagation()}>
                        <button 
                            onClick={() => setViewingTrailerKey(null)}
                            className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/[0.12] hover:bg-white/[0.22] backdrop-blur-xl text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                            <X size={18} />
                        </button>
                        <iframe 
                            src={`https://www.youtube.com/embed/${viewingTrailerKey}?autoplay=1&rel=0`}
                            className="w-full h-full border-0"
                            allow="autoplay; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            title="Trailer Player"
                        />
                    </div>
                </div>,
                document.body
            )}
            <FullCreditsModal isOpen={showFullCast} onClose={() => setShowFullCast(false)} title="Full Cast" credits={displayData.credits?.cast || []} onPersonClick={onPersonClick} />
            <FullCreditsModal isOpen={showFullCrew} onClose={() => setShowFullCrew(false)} title="Full Crew" credits={displayData.credits?.crew || []} onPersonClick={onPersonClick} />
            
            {showCastModal && (
                <div className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className="bg-[#0c0c0e]/95 border border-white/10 rounded-3xl p-6 max-w-md w-full shadow-2xl relative overflow-hidden text-center select-none animate-in zoom-in-95 duration-300 animate-slide-in-bottom">
                        <button 
                            onClick={() => setShowCastModal(false)}
                            className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
                            title="Close"
                        >
                            <X size={18} />
                        </button>

                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10 shadow-inner">
                            <Cast size={32} className={`${isCasting ? 'text-red-500 animate-[pulse_2s_infinite]' : 'text-gray-300'}`} />
                        </div>

                        <h3 className="text-xl font-bold text-white mb-1">Chromecast</h3>
                        <p className="text-[10px] text-gray-500 mb-5 leading-normal max-w-[280px] mx-auto">
                            Casting lets you project media and video player links directly from this app to a Chromecast, Google TV, or smart display.
                        </p>

                        {!isCastApiAvailable ? (
                            <div className="text-left space-y-4 animate-in fade-in duration-300">
                                <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-4 text-xs text-yellow-500 flex items-start gap-2.5 leading-relaxed">
                                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                    <span>Google Cast API is loading or not supported by this browser. Make sure you are using a Cast-compatible browser like Google Chrome or Microsoft Edge.</span>
                                </div>
                                
                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-left">
                                    <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5"><Info size={12} /> How to Cast:</h4>
                                    <ol className="list-decimal pl-4 text-[11px] text-gray-400 space-y-2 leading-relaxed">
                                        <li>Open the browser menu (<span className="text-white">︙</span> in Chrome, <span className="text-white">⋯</span> in Edge).</li>
                                        <li>Click on <span className="font-semibold text-white">"Cast..."</span> or <span className="font-semibold text-white">"Cast media to device"</span>.</li>
                                        <li>Select your TV or smart display from the list to cast the entire browser tab.</li>
                                        <li>Enter fullscreen on the player to enjoy the movie on your big screen.</li>
                                    </ol>
                                </div>
                            </div>
                        ) : !isCasting ? (
                            <div className="space-y-5 animate-in fade-in duration-300">
                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center gap-3.5 text-left">
                                    <img 
                                        src={displayData.poster_path ? `${TMDB_IMAGE_BASE}${displayData.poster_path}` : "https://placehold.co/300x450"} 
                                        className="w-12 h-18 object-cover rounded-md border border-white/10 shadow-md animate-in fade-in"
                                        alt={title}
                                    />
                                    <div>
                                        <h4 className="text-sm font-bold text-white line-clamp-1">{title}</h4>
                                        <p className="text-[11px] text-gray-500 mt-0.5">{releaseDate.split(',')[1]?.trim() || releaseDate} • {runtime}</p>
                                    </div>
                                </div>

                                <div className="space-y-3 text-left">
                                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">Select Streaming Provider:</h4>
                                    <div className="grid grid-cols-2 gap-2">
                                        {PROVIDERS.map((prov) => (
                                            <TvFocusButton
                                                key={prov.id}
                                                onClick={() => {
                                                    setSelectedCastProviderId(prov.id);
                                                }}
                                                className={`py-2.5 px-3.5 rounded-xl text-xs font-bold transition-all border flex items-center justify-between active:scale-95 ${
                                                    selectedCastProviderId === prov.id 
                                                        ? 'bg-red-600/20 text-red-500 border-red-500/30' 
                                                        : 'bg-white/5 text-gray-300 border-white/5 hover:border-white/10 hover:bg-white/10'
                                                }`}
                                            >
                                                <span>{prov.name}</span>
                                                {selectedCastProviderId === prov.id && <Check size={12} />}
                                            </TvFocusButton>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-left">
                                    <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5"><Info size={12} /> Note on Casting Iframe:</h4>
                                    <p className="text-[11px] text-gray-400 leading-relaxed">
                                        Selecting a provider starts the Cast session. If the TV displays a loading/CORS error, please use the browser's built-in <span className="text-white">Cast Tab</span> function (Browser Menu &rarr; <span className="text-white">"Cast..."</span>) to mirror the player page.
                                    </p>
                                </div>

                                <TvFocusButton 
                                    onClick={handleStartCast}
                                    className="w-full py-2.5 px-4 bg-white hover:bg-white/90 text-black font-semibold text-xs rounded-full transition-all hover:scale-[1.01] active:scale-95 shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <Cast size={14} /> Connect & Cast Player
                                </TvFocusButton>
                            </div>
                        ) : (
                            <div className="space-y-6 animate-in fade-in duration-300">
                                <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-3 text-[11px] font-bold text-green-400 flex items-center justify-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                                    Connected to {castDeviceName}
                                </div>

                                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col items-center gap-3">
                                    <img 
                                        src={displayData.poster_path ? `${TMDB_IMAGE_BASE}${displayData.poster_path}` : "https://placehold.co/300x450"} 
                                        className="w-20 h-30 object-cover rounded-lg border border-white/10 shadow-lg"
                                        alt={title}
                                    />
                                    <div className="text-center">
                                        <h4 className="text-sm font-bold text-white">{title}</h4>
                                        <p className="text-[11px] text-gray-500 mt-1 font-semibold">Now Casting on {castDeviceName}</p>
                                    </div>
                                </div>

                                {/* Controls */}
                                <div className="flex flex-col gap-4 bg-white/5 border border-white/5 rounded-2xl p-4">
                                    <div className="flex items-center justify-center gap-6">
                                        <TvFocusButton 
                                            onClick={handleCastPlayPause} 
                                            className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full border border-white/5 hover:border-white/15 text-white active:scale-90 transition-all flex items-center justify-center"
                                            title={isCastPlaying ? "Pause" : "Play"}
                                        >
                                            {isCastPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                                        </TvFocusButton>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <button 
                                            onClick={() => handleCastVolumeChange(castVolume === 0 ? 0.5 : 0)} 
                                            className="text-gray-400 hover:text-white transition-colors"
                                        >
                                            {castVolume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                                        </button>
                                        <input 
                                            type="range"
                                            min="0"
                                            max="1"
                                            step="0.05"
                                            value={castVolume}
                                            onChange={(e) => handleCastVolumeChange(parseFloat(e.target.value))}
                                            className="flex-1 h-1 bg-white/10 rounded-lg cursor-pointer accent-red-500"
                                        />
                                    </div>
                                </div>

                                <TvFocusButton 
                                    onClick={handleStopCasting}
                                    className="w-full py-2.5 px-4 bg-white/[0.07] hover:bg-red-500/15 hover:text-red-400 text-white/80 font-semibold text-xs rounded-full transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <X size={14} /> Stop Casting
                                </TvFocusButton>
                            </div>
                        )}
                    </div>
                </div>
            )}
            
            {showDownloadModal && (
                <div className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <div className={`liquid-glass-panel rounded-3xl p-6 shadow-2xl relative overflow-hidden select-none animate-in zoom-in-95 duration-300 animate-slide-in-bottom flex flex-col transition-all duration-300 ${activeDownloadUrl ? 'max-w-4xl w-full h-[80vh]' : isAnime ? 'max-w-xl w-full max-h-[90vh] overflow-y-auto custom-scrollbar' : 'max-w-md w-full'}`}>
                        {activeDownloadUrl ? (
                            // Embedded Iframe view
                            <div className="w-full h-full flex flex-col min-h-0 text-left">
                                {/* Header bar */}
                                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                                    <div className="flex items-center gap-3">
                                        <button 
                                            onClick={() => setActiveDownloadUrl(null)}
                                            className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
                                            title="Back to Servers"
                                        >
                                            <ArrowLeft size={18} />
                                        </button>
                                        <div>
                                            <h3 className="font-bold text-white text-sm md:text-base leading-none">Downloader Portal</h3>
                                            <p className="text-[10px] text-gray-500 mt-1 truncate max-w-[200px] sm:max-w-xs md:max-w-md">
                                                {activeDownloadUrl.includes('02moviedownloader') ? 'Server 1: 02MovieDownloader' : 'Server 2: Peachify'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            onClick={() => window.open(activeDownloadUrl, '_blank')}
                                            className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
                                            title="Open in New Tab"
                                        >
                                            <Globe size={16} />
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setActiveDownloadUrl(null);
                                                setShowDownloadModal(false);
                                            }}
                                            className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
                                            title="Close"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>

                                {/* Iframe */}
                                <iframe 
                                    src={activeDownloadUrl} 
                                    className="w-full flex-1 rounded-2xl bg-black border border-white/5 shadow-inner"
                                    allow="autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                    allowFullScreen={true}
                                    webkitallowfullscreen="true"
                                    mozallowfullscreen="true"
                                    title="Downloader Interface"
                                />
                            </div>
                        ) : (
                            // Server selection view
                            <>
                                <button 
                                    onClick={() => {
                                        setActiveDownloadUrl(null);
                                        setShowDownloadModal(false);
                                    }}
                                    className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
                                    title="Close"
                                >
                                    <X size={18} />
                                </button>

                                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10 shadow-inner">
                                    <Download size={32} className="text-red-500" />
                                </div>

                                <h3 className="text-xl font-bold text-white mb-1 text-center">{isTv ? "Download Episode" : "Download Movie"}</h3>
                                <p className="text-[10px] text-gray-500 mb-5 leading-normal max-w-[280px] mx-auto text-center">
                                    Choose a server to download this {isTv ? "episode" : "movie"}.
                                </p>

                                <div className="space-y-5">
                                    {/* Movie/Show Poster Preview */}
                                    <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center gap-3.5 text-left">
                                        <img 
                                            src={displayData.poster_path ? `${TMDB_IMAGE_BASE}${displayData.poster_path}` : "https://placehold.co/300x450"} 
                                            className="w-12 h-18 object-cover rounded-md border border-white/10 shadow-md animate-in fade-in"
                                            alt={title}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <h4 className="text-sm font-bold text-white line-clamp-1">{title}</h4>
                                            <p className="text-[11px] text-gray-500 mt-0.5">
                                                {releaseDate.split(',')[1]?.trim() || releaseDate} • {runtime}
                                            </p>
                                            {isTv && (
                                                <p className="text-[11px] text-red-400 font-semibold mt-1">
                                                    Season {downloadSeason}, Episode {downloadEpisode}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* TV Episode Selector inside Modal */}
                                    {isTv && (
                                        <div className="grid grid-cols-2 gap-3 text-left">
                                            {/* Season select */}
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block px-1">Season</label>
                                                <div className="relative">
                                                    <select
                                                        value={downloadSeason}
                                                        onChange={(e) => {
                                                            const sNum = Number(e.target.value);
                                                            setDownloadSeason(sNum);
                                                            setDownloadEpisode(1); // Reset episode
                                                        }}
                                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-bold focus:outline-none appearance-none cursor-pointer"
                                                    >
                                                        {displayData.seasons?.filter(s => s.season_number > 0).map(s => (
                                                            <option key={s.id} value={s.season_number} className="bg-[#0c0c0e]">
                                                                {s.name || `Season ${s.season_number}`}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                </div>
                                            </div>

                                            {/* Episode select */}
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block px-1">Episode</label>
                                                <div className="relative">
                                                    <select
                                                        value={downloadEpisode}
                                                        onChange={(e) => setDownloadEpisode(Number(e.target.value))}
                                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-bold focus:outline-none appearance-none cursor-pointer"
                                                    >
                                                        {Array.from({ length: displayData.seasons?.find(s => s.season_number === downloadSeason)?.episode_count || 1 }, (_, idx) => idx + 1).map(epNum => (
                                                            <option key={epNum} value={epNum} className="bg-[#0c0c0e]">
                                                                Episode {epNum}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Download Buttons */}
                                    <div className="space-y-3 pt-2 text-left">
                                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">Available Servers:</h4>
                                        
                                        {/* 02MovieDownloader */}
                                        <button
                                            onClick={() => {
                                                const url = isTv
                                                    ? `https://02moviedownloader.site/api/download/tv/${displayData.id}/${downloadSeason}/${downloadEpisode}`
                                                    : `https://02moviedownloader.site/api/download/movie/${displayData.id}`;
                                                setActiveDownloadUrl(url);
                                            }}
                                            className="w-full py-3 px-4 bg-white hover:bg-white/90 text-black font-semibold text-sm rounded-2xl transition-all hover:scale-[1.01] active:scale-95 shadow-md flex items-center justify-between cursor-pointer"
                                        >
                                            <span>Server 1: 02MovieDownloader</span>
                                            <Download size={14} />
                                        </button>

                                        {/* Peachify Downloader */}
                                        <button
                                            onClick={() => {
                                                const url = isTv
                                                    ? `https://dl.peachify.top/tv/${displayData.id}/${downloadSeason}/${downloadEpisode}`
                                                    : `https://dl.peachify.top/movie/${displayData.id}`;
                                                setActiveDownloadUrl(url);
                                            }}
                                            className="w-full py-3 px-4 bg-white/[0.07] hover:bg-white/[0.13] text-white/85 hover:text-white font-medium text-sm rounded-2xl transition-all hover:scale-[1.01] active:scale-95 shadow-md flex items-center justify-between cursor-pointer"
                                        >
                                            <span>Server 2: Peachify Downloader</span>
                                            <Download size={14} />
                                        </button>
                                    </div>

                                    {/* Nyaa.si Torrents Section (Anime Only) */}
                                    {isAnime && (
                                        <div className="mt-5 pt-4 border-t border-white/10 text-left">
                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1 mb-2">Direct Torrent Downloads (Nyaa.si):</h4>
                                            {nyaaLoading ? (
                                                <div className="flex items-center gap-2 text-zinc-500 text-xs py-3 px-1">
                                                    <Loader2 className="animate-spin text-red-500" size={14} />
                                                    <span>Searching Nyaa.si for torrents...</span>
                                                </div>
                                            ) : nyaaError ? (
                                                <div className="text-red-500 text-[10px] py-2 px-1">{nyaaError}</div>
                                            ) : nyaaTorrents.length === 0 ? (
                                                <div className="text-zinc-500 text-xs py-3 px-1 italic">No torrents found for this episode on Nyaa.si.</div>
                                            ) : (
                                                <div onScroll={handleNyaaScroll} className="space-y-2 max-h-[450px] overflow-y-auto pr-1 custom-scrollbar">
                                                    {nyaaTorrents.slice(0, visibleNyaaCount).map((t, idx) => {
                                                        const formattedDate = t.pubDate
                                                            ? new Date(t.pubDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                                                            : 'TBA';
                                                        
                                                        const categoryBadge = t.category?.includes('English-translated')
                                                            ? <span className="bg-purple-600/15 text-purple-400 border border-purple-500/20 px-1.5 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wide">English Sub/Dub</span>
                                                            : t.category?.includes('Raw')
                                                            ? <span className="bg-emerald-600/15 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wide">Raw</span>
                                                            : t.category?.includes('Non-English-translated')
                                                            ? <span className="bg-blue-600/15 text-blue-400 border border-blue-500/20 px-1.5 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wide">Non-Eng</span>
                                                            : <span className="bg-zinc-800 text-zinc-400 border border-zinc-700/50 px-1.5 py-0.5 rounded text-[8px] font-semibold uppercase tracking-wide">Anime</span>;

                                                        return (
                                                            <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-all text-xs flex flex-col gap-2">
                                                                {/* Badges Row */}
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    {categoryBadge}
                                                                    <span className="flex items-center gap-1 bg-white/5 text-[9px] text-zinc-400 px-1.5 py-0.5 rounded border border-white/5 font-normal">
                                                                        <Clock size={10} className="text-zinc-500" />
                                                                        {formattedDate}
                                                                    </span>
                                                                    <span className="flex items-center gap-1 bg-white/5 text-[9px] text-zinc-400 px-1.5 py-0.5 rounded border border-white/5 font-normal" title="Completed Downloads">
                                                                        <Check size={10} className="text-zinc-500" strokeWidth={3} />
                                                                        {t.downloads}
                                                                    </span>
                                                                </div>

                                                                {/* Release Title */}
                                                                <div className="font-medium text-zinc-200 line-clamp-2 leading-snug">{t.title}</div>

                                                                {/* Metrics (Size, Seeds, Leech) */}
                                                                <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1 border-t border-white/5">
                                                                    <span className="font-normal text-zinc-400">Size: {t.size}</span>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-green-500 font-medium">▲ {t.seeders}</span>
                                                                        <span className="text-red-500 font-medium">▼ {t.leechers}</span>
                                                                    </div>
                                                                </div>

                                                                {/* Download & Magnet Links */}
                                                                <div className="flex items-center gap-2 pt-1.5 text-[10px] text-zinc-500 font-medium">
                                                                    <a 
                                                                        href={t.link}
                                                                        download
                                                                        className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 hover:underline transition-all active:scale-95"
                                                                    >
                                                                        <Download size={11} className="shrink-0" /> Download Torrent
                                                                    </a>
                                                                    {t.magnet && (
                                                                        <>
                                                                            <span className="text-zinc-600">or</span>
                                                                            <a 
                                                                                href={t.magnet}
                                                                                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 hover:underline transition-all active:scale-95"
                                                                            >
                                                                                <span className="text-xs shrink-0">🧲</span> Magnet
                                                                            </a>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <p className="text-[9px] text-gray-500 italic mt-3 text-center">
                                        Downloader portal will open inside the application frame.
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

interface AiringCountdownProps {
    airingAt: number;
}

const AiringCountdown: React.FC<AiringCountdownProps> = ({ airingAt }) => {
    const calculateTimeLeft = () => {
        const diff = airingAt * 1000 - Date.now();
        if (diff <= 0) return null;

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / 1000 / 60) % 60);

        return { days, hours, minutes };
    };

    const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

    useEffect(() => {
        setTimeLeft(calculateTimeLeft());
        const timer = setInterval(() => {
            setTimeLeft(calculateTimeLeft());
        }, 60000); // update every minute

        return () => clearInterval(timer);
    }, [airingAt]);

    if (!timeLeft) {
        return <span className="text-zinc-500 font-semibold text-xs">Recently Aired</span>;
    }

    const { days, hours, minutes } = timeLeft;
    let text = '';
    if (days > 0) {
        text = `${days}d ${hours}h`;
    } else if (hours > 0) {
        text = `${hours}h ${minutes}m`;
    } else {
        text = `${minutes}m`;
    }

    return (
        <span className="text-red-500 font-semibold text-xs flex items-center gap-1.5 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping inline-block"></span>
            Airing in {text}
        </span>
    );
};

const DramaRecCard: React.FC<{
  rec: any;
  apiKey: string;
  onSwitchMovie: (m: any) => void;
}> = ({ rec, apiKey, onSwitchMovie }) => {
  const [posterUrl, setPosterUrl] = useState<string>(rec.image);
  const [rating, setRating] = useState<number | null>(rec.rating ? parseFloat(rec.rating) : null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const resolveRec = async () => {
      const cacheKey = `movieverse_drama_tmdb_match_${rec.slug}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const data = JSON.parse(cached);
          if (isMounted) {
            if (data.poster_path) {
              setPosterUrl(`https://image.tmdb.org/t/p/w500${data.poster_path}`);
            }
            if (data.vote_average) {
              setRating(data.vote_average);
            }
          }
          return;
        } catch (_) {}
      }

      try {
        const cleanTitle = rec.title.replace(/\(\d{4}\)/g, '').trim();
        const tvRes = await window.fetch(`https://api.themoviedb.org/3/search/tv?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
        const tvData = await tvRes.json();
        let match = tvData.results?.find((x: any) => ['ko', 'zh', 'ja'].includes(x.original_language)) || tvData.results?.[0];
        
        if (!match) {
          const movieRes = await window.fetch(`https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
          const movieData = await movieRes.json();
          match = movieData.results?.find((x: any) => ['ko', 'zh', 'ja'].includes(x.original_language)) || movieData.results?.[0];
        }

        if (match && isMounted) {
          const matchData = {
            id: match.id,
            mediaType: match.first_air_date ? 'tv' : 'movie',
            poster_path: match.poster_path,
            vote_average: match.vote_average
          };
          localStorage.setItem(cacheKey, JSON.stringify(matchData));
          if (match.poster_path) {
            setPosterUrl(`https://image.tmdb.org/t/p/w500${match.poster_path}`);
          }
          if (match.vote_average) {
            setRating(match.vote_average);
          }
        }
      } catch (_) {}
    };

    resolveRec();
    return () => { isMounted = false; };
  }, [rec.slug, rec.title, apiKey]);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    const cacheKey = `movieverse_drama_tmdb_match_${rec.slug}`;
    let cached = localStorage.getItem(cacheKey);
    let resolved = cached ? JSON.parse(cached) : null;

    if (!resolved) {
      try {
        const cleanTitle = rec.title.replace(/\(\d{4}\)/g, '').trim();
        const tvRes = await window.fetch(`https://api.themoviedb.org/3/search/tv?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
        const tvData = await tvRes.json();
        let match = tvData.results?.find((x: any) => ['ko', 'zh', 'ja'].includes(x.original_language)) || tvData.results?.[0];

        if (!match) {
          const movieRes = await window.fetch(`https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
          const movieData = await movieRes.json();
          match = movieData.results?.find((x: any) => ['ko', 'zh', 'ja'].includes(x.original_language)) || movieData.results?.[0];
        }

        if (match) {
          resolved = {
            id: match.id,
            mediaType: match.first_air_date ? 'tv' : 'movie',
            poster_path: match.poster_path,
            vote_average: match.vote_average
          };
          localStorage.setItem(cacheKey, JSON.stringify(resolved));
        }
      } catch (_) {}
    }

    setLoading(false);
    if (resolved) {
      onSwitchMovie({
        id: resolved.id,
        media_type: resolved.mediaType || 'tv',
        title: rec.title,
        name: rec.title,
        poster_path: resolved.poster_path
      });
    }
  };

  return (
    <div 
      onClick={handleClick}
      className="cursor-pointer group flex flex-col items-start gap-1"
    >
      <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden border border-white/5 group-hover:border-red-500/50 transition-all shadow-md bg-zinc-900 flex items-center justify-center">
        <img 
          src={posterUrl} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
          alt={rec.title} 
        />
        {rating && (
          <div className="absolute top-2 left-2 z-10 bg-black/75 backdrop-blur-md text-[9px] font-bold text-amber-500 px-1.5 py-0.5 rounded shadow-md border border-white/5 flex items-center gap-0.5 font-sans">
            ★ {rating.toFixed(1)}
          </div>
        )}
        {loading && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm z-30">
            <Loader2 className="animate-spin text-red-500" size={16} />
          </div>
        )}
      </div>
      <h5 className="font-bold text-[10px] text-zinc-300 group-hover:text-red-400 transition-colors line-clamp-1 leading-tight w-full">
        {rec.title}
      </h5>
    </div>
  );
};
