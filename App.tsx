import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Search, Film, Menu, TrendingUp, Tv, Ghost, Calendar, Star, X, Sparkles, Settings, Globe, Bookmark, Heart, Folder, Languages, Filter, ChevronDown, Info, Plus, Cloud, CloudOff, Clock, Bell, History, Users, Tag, Dice5, Crown, Radio, LayoutGrid, Award, Baby, ChevronRight, PlayCircle, Play, Megaphone, CalendarDays, Compass, Home, Loader2, Trophy, RefreshCcw, Check, MonitorPlay, Layers, LogOut, Download, User, FileText, MessageSquare, Zap, ArrowLeft, Inbox, Flame, MoreHorizontal } from 'lucide-react';
import { Movie, UserProfile, GENRES_MAP, GENRES_LIST, INDIAN_LANGUAGES, MaturityRating, Keyword } from './types';
import { LogoLoader, MovieSkeleton, MovieCard, PersonCard, UserAvatar, TMDB_BASE_URL, TMDB_BACKDROP_BASE, TMDB_IMAGE_BASE, getTmdbKey, BrandLogo, getMovieVerseRating, MVRatingBadge, tvFetch, getMovieLogo, AnimeNavIcon, MangaNavIcon, useSlidingPill } from './components/Shared';
import { SearchDrawer } from './components/SearchDrawer';
import { SearchPage } from './components/SearchPage';
import { MoviePage } from './components/MovieDetails';
import { PersonPage, NotificationModal, ComparisonModal, ExpandedCategoryModal, CharacterPage, StudioPage } from './components/Modals';
import { CollectionPage } from './components/CollectionPage';
import { SettingsPage } from './components/SettingsModal';
import { LoginPage } from './components/LoginPage';
import { getSupabase, syncUserData, fetchUserData, signOut, getNotifications, markNotificationsRead, triggerSystemNotification, upsertWatchProgress, createWatchPartyRoom, getWatchPartyRoom, updateWatchPartyRoom, deleteWatchPartyRoom } from './services/supabase';
import { WatchPartySection } from './components/WatchParty';
import { WatchPartyRoomsPage } from './components/WatchPartyRoomsPage';
import { InstallAppPrompt } from './components/InstallAppPrompt';
const MoviePlayer = React.lazy(() => import('./components/MoviePlayer').then(m => ({ default: m.MoviePlayer })));
import { PROVIDERS } from './components/Providers';
import { LiveTV } from './components/LiveTV';
import { ExplorePage } from './components/ExplorePage';
import { GenrePage } from './components/GenrePage';
import { AnimePage } from './components/AnimePage';
import { MangaPage } from './components/MangaPage';
import { NovelPage } from './components/NovelPage';
import { DramaPage } from './components/DramaPage';
import { BookOpen, Drama } from 'lucide-react';
import { useTvFocus, TvFocusButton, TvFocusInput } from './tvNavigation';
import { syncWatchlistToAniList } from './services/anilistSync';

const fetch = tvFetch;

const DEFAULT_COLLECTIONS: any = {
    "srk": { title: "King Khan", params: { with_cast: "35742", sort_by: "popularity.desc" }, icon: "👑", backdrop: "https://image.tmdb.org/t/p/original/2uiMdrO15s597M3E27az2Z2gSgD.jpg", description: "The Badshah of Bollywood. Romance, Action, and Charm." },
    "rajini": { title: "Thalaivar", params: { with_cast: "3223", sort_by: "popularity.desc" }, icon: "🕶️", backdrop: "https://image.tmdb.org/t/p/original/m8125601132601726.jpg", description: "Mass, Style, and Swag. The One and Only Super Star." },
    "90s": { title: "90s Nostalgia", params: { "primary_release_date.gte": "1990-01-01", "primary_release_date.lte": "1999-12-31", sort_by: "vote_average.desc", "vote_count.gte": 200 }, icon: "📼", backdrop: "https://image.tmdb.org/t/p/original/yF1eOkaYvwy45m42pSycYYFuPka.jpg", description: "Golden era of melodies, romance, and indie cinema." },
    "south_mass": { title: "South Mass", params: { with_genres: "28", with_original_language: "te|ta|kn", sort_by: "popularity.desc" }, icon: "🔥", backdrop: "https://image.tmdb.org/t/p/original/1E5baAaEse26fej7uHcjOgEE2t2.jpg", description: "High-octane action from the southern powerhouse." },
    "korean": { title: "K-Wave", params: { with_original_language: "ko", sort_by: "popularity.desc" }, icon: "🇰🇷", backdrop: "https://image.tmdb.org/t/p/original/7CAl1uP0r6qfK325603665.jpg", description: "Thrillers, Romance, and Drama from South Korea." },
};

const FRANCHISE_IDS = [86311, 131292, 131296, 131295, 115575, 10, 1241, 558216, 1060085, 894562, 1060096, 9485, 295, 645, 119, 121, 87359, 52984, 472535, 712282, 531241, 10194, 2150, 8354, 86066, 77816, 10593, 163313, 8265, 748, 131635, 33514, 8650, 84, 1575, 472761, 3573, 115570, 328, 8091, 8093, 528, 2344, 403374, 1570, 2155, 262, 3260, 1639, 264, 1733, 373722, 250329, 207923, 2289, 2661, 2660, 2656, 2342, 912503];

const GENRE_COLORS: Record<string, string> = { "Action": "from-red-600 to-red-900", "Adventure": "from-orange-500 to-orange-800", "Animation": "from-pink-500 to-rose-800", "Comedy": "from-yellow-500 to-yellow-800", "Crime": "from-slate-700 to-slate-900", "Documentary": "from-emerald-600 to-emerald-900", "Drama": "from-purple-600 to-purple-900", "Family": "from-cyan-500 to-blue-800", "Fantasy": "from-indigo-500 to-indigo-900", "History": "from-amber-700 to-amber-950", "Horror": "from-gray-800 to-black", "Music": "from-fuchsia-600 to-fuchsia-900", "Mystery": "from-violet-800 to-black", "Romance": "from-rose-500 to-pink-900", "Sci-Fi": "from-teal-600 to-teal-900", "TV Movie": "from-blue-600 to-blue-900", "Thriller": "from-zinc-800 to-black", "War": "from-stone-600 to-stone-800", "Western": "from-orange-800 to-brown-900" };

// Sub-component for horizontal scrolling rows of movies
const MovieRowCard = ({
    movie,
    onClick
}: {
    movie: Movie;
    onClick: () => void;
    key?: string | number;
}) => {
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [logoLoading, setLogoLoading] = useState(true);

    const { ref } = useTvFocus({
        onEnterPress: () => onClick()
    });

    useEffect(() => {
        let isMounted = true;
        if ((movie as any).isAnimeDirect) {
            setLogoLoading(false);
            return;
        }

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

    return (
        <div
            ref={ref}
            onClick={onClick}
            className="relative w-[220px] md:w-[260px] shrink-0 aspect-[16/9] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 cursor-pointer shadow-lg hover:scale-105 active:scale-[0.965] hover:border-white/15 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group gpu-layer"
        >
            <img
                src={movie.backdrop_path ? `https://image.tmdb.org/t/p/w500${movie.backdrop_path}` : (movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : `https://placehold.co/600x338?text=${encodeURIComponent(movie.title || movie.name || 'No Image')}`)}
                alt={movie.title || movie.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                loading="lazy"
            />

            {/* Bottom Gradient overlay - always visible at the very bottom, gets stronger/darker on hover */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300" />

            {/* Content overlay */}
            <div className="absolute inset-0 p-3 flex flex-col justify-end text-left select-none">
                <div className="min-h-[35px] flex items-end">
                    {!logoLoading && logoUrl ? (
                        <img
                            src={logoUrl}
                            alt={movie.title || movie.name}
                            className="max-h-[32px] max-w-[85%] object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform duration-300 origin-left"
                            loading="lazy"
                        />
                    ) : (
                        <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-red-500 transition-colors duration-300 drop-shadow-md">
                            {movie.title || movie.name}
                        </h4>
                    )}
                </div>

                <div className="flex items-center justify-between mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300 transform translate-y-1 group-hover:translate-y-0 transition-transform duration-300">
                    <span className="text-[10px] text-gray-300 font-medium">
                        {movie.release_date ? movie.release_date.split('-')[0] : (movie.first_air_date ? movie.first_air_date.split('-')[0] : '')}
                    </span>
                    {movie.vote_average > 0 && (
                        <span className="text-xs font-bold text-white/90 flex items-center gap-1">
                            <Star size={10} fill="currentColor" className="text-yellow-400" />
                            {movie.vote_average.toFixed(1)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

const ComingSoonCard = ({
    movie,
    reminders,
    toggleReminder,
    setSelectedMovie,
    apiKey,
    isFirstOfDate,
    formattedDate
}: {
    movie: Movie;
    reminders: number[];
    toggleReminder: (id: number) => void;
    setSelectedMovie: (m: Movie) => void;
    apiKey?: string;
    isFirstOfDate?: boolean;
    formattedDate?: any;
    formatted?: any;
    key?: string | number;
}) => {
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [logoLoading, setLogoLoading] = useState(true);

    const { ref } = useTvFocus({
        onEnterPress: () => setSelectedMovie(movie)
    });

    useEffect(() => {
        let isMounted = true;
        if ((movie as any).isAnimeDirect) {
            setLogoLoading(false);
            return;
        }

        const type = movie.media_type === 'tv' || (!movie.release_date && movie.first_air_date) ? 'tv' : 'movie';

        getMovieLogo(movie.id, type, apiKey)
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
    }, [movie.id, apiKey]);

    const genreName = movie.genre_ids && movie.genre_ids.length > 0 ? GENRES_MAP[movie.genre_ids[0]] : null;

    return (
        <div
            ref={ref}
            onClick={() => setSelectedMovie(movie)}
            className="group relative flex flex-col gap-2 w-full cursor-pointer select-none text-left font-sans"
        >
            {/* Big Date Number behind the left of the poster (clearly visible, only a little hidden behind the poster) */}
            {isFirstOfDate && formattedDate && formattedDate.day && formattedDate.day !== 'TBA' && (
                <div className="absolute -left-16 sm:-left-20 md:-left-24 top-3 md:top-5 z-0 pointer-events-none select-none flex flex-col items-start leading-none">
                    <span
                        className="text-6xl sm:text-7xl md:text-8xl font-black text-white/85 group-hover:text-white transition-colors tracking-tighter leading-none select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]"
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    >
                        {formattedDate.day}
                    </span>
                    <div className="flex flex-col items-start leading-tight mt-1.5 pl-1 z-10">
                        <span className="text-[11px] sm:text-xs font-black text-red-500 uppercase tracking-wider drop-shadow-sm">
                            {formattedDate.month}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-zinc-300 drop-shadow-sm">
                            {formattedDate.year}
                        </span>
                    </div>
                </div>
            )}

            {/* Clean Vertical 2:3 Movie Poster */}
            <div className="relative z-10 w-full aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 group-hover:border-red-500/50 group-hover:shadow-[0_8px_25px_rgba(239,68,68,0.22)] group-hover:scale-[1.03] group-active:scale-[0.965] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] gpu-layer">
                <img
                    src={movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : (movie.backdrop_path ? `${TMDB_BACKDROP_BASE}${movie.backdrop_path}` : "https://placehold.co/500x750/111/FFF?text=No+Poster")}
                    alt={movie.title || movie.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-85 transition-opacity duration-300" />

                {/* Logo overlay on poster bottom */}
                <div className="absolute inset-0 p-2.5 flex flex-col justify-end text-left select-none pointer-events-none">
                    <div className="min-h-[22px] flex items-end">
                        {!logoLoading && logoUrl ? (
                            <img
                                src={logoUrl}
                                alt={movie.title || movie.name}
                                className="max-h-[24px] max-w-[85%] object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] transition-transform duration-300 origin-left group-hover:scale-105"
                            />
                        ) : null}
                    </div>
                </div>

                <span className="absolute top-2 left-2 font-bold text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded shadow-sm font-sans bg-red-600/90 text-white backdrop-blur-sm">
                    Soon
                </span>

                {/* Bell Reminder toggle button */}
                <button
                    onClick={(e) => { e.stopPropagation(); toggleReminder(movie.id); }}
                    className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-md shadow-md transition-all duration-200 active:scale-95 z-20 ${reminders.includes(movie.id)
                        ? 'bg-red-600 text-white opacity-100'
                        : 'bg-black/60 text-zinc-300 hover:bg-white hover:text-black opacity-0 group-hover:opacity-100'
                        }`}
                    title={reminders.includes(movie.id) ? "Reminder Set" : "Notify Me"}
                >
                    <Bell size={11} fill={reminders.includes(movie.id) ? "currentColor" : "none"} />
                </button>
            </div>

            {/* Clean Details directly underneath poster (home tab row style) */}
            <div className="flex flex-col px-0.5">
                <h4
                    className="text-xs md:text-sm font-medium text-zinc-200 line-clamp-1 group-hover:text-red-500 transition-colors duration-200 leading-snug"
                    title={movie.title || movie.name}
                >
                    {movie.title || movie.name}
                </h4>
                <div className="flex items-center justify-between mt-1 text-[10px] text-zinc-400 font-medium">
                    <span className="truncate">
                        {genreName || (movie.release_date ? movie.release_date.split('-')[0] : 'Upcoming')}
                    </span>
                    {movie.vote_average > 0 ? (
                        <span className="flex items-center gap-1 font-semibold text-white/90 shrink-0">
                            <Star size={9} fill="currentColor" className="text-yellow-400" />
                            {movie.vote_average.toFixed(1)}
                        </span>
                    ) : null}
                </div>
            </div>
        </div>
    );
};

const FranchiseHeroLogo = ({ id, fallbackName, apiKey }: { id: number, fallbackName: string, apiKey: string }) => {
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        if (!id || !apiKey) {
            setLoading(false);
            return;
        }
        fetch(`${TMDB_BASE_URL}/collection/${id}/images?api_key=${apiKey}`)
            .then(res => res.json())
            .then(data => {
                if (!isMounted) return;
                const logo = data.logos?.find((l: any) => l.iso_639_1 === 'en') || data.logos?.[0];
                if (logo) {
                    setLogoUrl(`https://image.tmdb.org/t/p/original${logo.file_path}`);
                }
            })
            .catch(() => { })
            .finally(() => {
                if (isMounted) setLoading(false);
            });
        return () => { isMounted = false; };
    }, [id, apiKey]);

    if (!loading && logoUrl) {
        return (
            <img
                src={logoUrl}
                alt={fallbackName}
                className="max-h-20 md:max-h-32 max-w-[85%] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] mb-2 animate-in fade-in duration-300"
            />
        );
    }

    return (
        <h1 className="text-3xl md:text-5xl font-black text-white leading-tight tracking-tight drop-shadow-2xl font-sans mb-1">
            {fallbackName}
        </h1>
    );
};

const FranchiseCard = ({
    franchise,
    onClick,
    refProp,
    apiKey
}: {
    franchise: any;
    onClick: () => void;
    refProp?: any;
    apiKey: string;
    key?: any;
}) => {
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [logoLoading, setLogoLoading] = useState(true);

    const { ref: focusRef } = useTvFocus({
        onEnterPress: () => onClick()
    });

    const combinedRef = (node: HTMLDivElement | null) => {
        focusRef.current = node;
        if (typeof refProp === 'function') {
            refProp(node);
        } else if (refProp) {
            refProp.current = node;
        }
    };

    useEffect(() => {
        let isMounted = true;
        if (!apiKey || !franchise?.id) {
            setLogoLoading(false);
            return;
        }

        fetch(`${TMDB_BASE_URL}/collection/${franchise.id}/images?api_key=${apiKey}`)
            .then(res => {
                if (!res.ok) throw new Error();
                return res.json();
            })
            .then(data => {
                if (!isMounted) return;
                const logo = data.logos?.find((l: any) => l.iso_639_1 === 'en') || data.logos?.[0];
                if (logo) {
                    setLogoUrl(`https://image.tmdb.org/t/p/w300${logo.file_path}`);
                }
            })
            .catch(() => { })
            .finally(() => {
                if (isMounted) setLogoLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [franchise.id, apiKey]);

    return (
        <div
            ref={combinedRef}
            onClick={onClick}
            className="group cursor-pointer bg-[#0c0c0e]/60 border border-white/5 rounded-xl md:rounded-2xl overflow-hidden transition-all duration-500 hover:scale-[1.03] hover:bg-zinc-900/40 hover:border-white/15 hover:shadow-2xl shadow-xl flex flex-col backdrop-blur-md"
        >
            <div className="aspect-[16/9] relative overflow-hidden bg-zinc-900">
                <img
                    src={franchise.backdrop_path ? `https://image.tmdb.org/t/p/w500${franchise.backdrop_path}` : (franchise.poster_path ? `https://image.tmdb.org/t/p/w500${franchise.poster_path}` : "https://placehold.co/600x338/111/FFF?text=No+Preview")}
                    alt={franchise.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0e] via-transparent to-transparent opacity-90"></div>
                <span className="absolute top-2 left-2 md:top-3.5 md:left-3.5 px-2 py-0.5 rounded text-[8px] md:text-[9px] font-black uppercase tracking-wider bg-red-600 text-white shadow-md">
                    {franchise.parts?.length || 0} Films
                </span>
            </div>
            <div className="p-3 md:p-5 flex-1 flex flex-col justify-between">
                <div>
                    <div className="min-h-[28px] md:min-h-[36px] flex items-center mb-1.5 md:mb-2">
                        {!logoLoading && logoUrl ? (
                            <img
                                src={logoUrl}
                                alt={franchise.name}
                                className="max-h-[24px] md:max-h-[32px] max-w-[85%] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] transition-transform duration-300 origin-left group-hover:scale-105"
                            />
                        ) : (
                            <h3 className="text-sm md:text-base font-extrabold text-white group-hover:text-red-500 transition-colors duration-300 drop-shadow-md line-clamp-1">
                                {franchise.name}
                            </h3>
                        )}
                    </div>
                    <p className="text-gray-400 text-[10px] md:text-xs line-clamp-2 md:line-clamp-3 leading-relaxed font-normal hidden sm:block">
                        {franchise.overview || "Dive into this incredible collection of movies and follow the epic storyline."}
                    </p>
                </div>
                <div className="mt-3 md:mt-5 pt-2.5 md:pt-4 border-t border-white/5 flex items-center justify-between">
                    <span className="text-[8px] md:text-[9px] font-bold text-zinc-500 group-hover:text-zinc-300 transition-colors uppercase tracking-widest font-sans flex items-center gap-1">
                        Explore
                    </span>
                    <div className="p-1 rounded-full bg-white/5 group-hover:bg-white text-zinc-400 group-hover:text-black transition-all duration-300 group-hover:translate-x-0.5">
                        <ChevronRight size={12} />
                    </div>
                </div>
            </div>
        </div>
    );
};

const MovieRow = ({
    title,
    movies: staticMovies,
    endpoint,
    mediaType,
    onMovieClick,
    apiKey,
    sortOption,
    selectedLanguage,
    onExpand
}: {
    title: string;
    movies?: Movie[];
    endpoint?: string;
    mediaType?: 'movie' | 'tv';
    onMovieClick: (m: Movie) => void;
    apiKey?: string;
    key?: string | number;
    sortOption?: string;
    selectedLanguage?: string;
    onExpand?: () => void;
}) => {
    const [movies, setMovies] = useState<Movie[]>(staticMovies || []);
    const [loading, setLoading] = useState(endpoint ? true : false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [isVisible, setIsVisible] = useState(false);
    const rowRef = useRef<HTMLDivElement | null>(null);

    const sortMovies = useCallback((moviesList: Movie[], option?: string) => {
        if (!moviesList || !option) return moviesList;
        if (option === 'relevance') return moviesList;
        const sorted = [...moviesList];
        switch (option) {
            case "popularity.desc": return sorted.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
            case "revenue.desc": return sorted.sort((a: any, b: any) => (b.revenue || 0) - (a.revenue || 0));
            case "primary_release_date.desc": return sorted.sort((a, b) => new Date(b.release_date || b.first_air_date || "").getTime() - new Date(a.release_date || a.first_air_date || "").getTime());
            case "primary_release_date.asc": return sorted.sort((a, b) => new Date(a.release_date || a.first_air_date || "").getTime() - new Date(b.release_date || b.first_air_date || "").getTime());
            case "vote_average.desc": return sorted.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
            default: return sorted;
        }
    }, []);

    // Sync static movies if passed
    useEffect(() => {
        if (staticMovies) {
            let results = [...staticMovies];
            if (selectedLanguage && selectedLanguage !== 'All') {
                results = results.filter((item: any) => item.original_language === selectedLanguage);
            }
            if (sortOption) {
                results = sortMovies(results, sortOption);
            }
            setMovies(results);
        }
    }, [staticMovies, selectedLanguage, sortOption, sortMovies]);

    // Intersection Observer to detect visibility
    useEffect(() => {
        if (!endpoint) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.05, rootMargin: '200px' }
        );
        if (rowRef.current) {
            observer.observe(rowRef.current);
        }
        return () => observer.disconnect();
    }, [endpoint]);

    const getFinalEndpoint = useCallback((baseEndpoint: string) => {
        let finalEndpoint = baseEndpoint;
        if (finalEndpoint.includes('/discover/') || finalEndpoint.includes('/trending/')) {
            const searchParams = new URLSearchParams();
            if (sortOption) {
                if (finalEndpoint.includes('sort_by=')) {
                    finalEndpoint = finalEndpoint.replace(/([?&])sort_by=[^&]*/, '');
                }
                searchParams.set('sort_by', sortOption);
                if (sortOption === 'vote_average.desc') {
                    if (finalEndpoint.includes('vote_count.gte=')) {
                        finalEndpoint = finalEndpoint.replace(/([?&])vote_count\.gte=[^&]*/, '');
                    }
                    searchParams.set('vote_count.gte', '100');
                } else if (sortOption === 'revenue.desc') {
                    if (finalEndpoint.includes('vote_count.gte=')) {
                        finalEndpoint = finalEndpoint.replace(/([?&])vote_count\.gte=[^&]*/, '');
                    }
                    searchParams.set('vote_count.gte', '300');
                }
            }

            if (selectedLanguage && selectedLanguage !== 'All') {
                if (finalEndpoint.includes('with_original_language=')) {
                    finalEndpoint = finalEndpoint.replace(/([?&])with_original_language=[^&]*/, '');
                }
                searchParams.set('with_original_language', selectedLanguage);
            }

            finalEndpoint = finalEndpoint.replace(/\?&/, '?').replace(/&&+/, '&');
            const newParams = searchParams.toString();
            if (newParams) {
                finalEndpoint = `${finalEndpoint}${finalEndpoint.includes('?') ? '&' : '?'}${newParams}`;
            }
        }
        return finalEndpoint;
    }, [sortOption, selectedLanguage]);

    // Fetch page 1 when row becomes visible or when sort/filter options change
    useEffect(() => {
        if (!endpoint || !isVisible || !apiKey) return;

        let isMounted = true;
        setLoading(true);
        setPage(1);
        setHasMore(true);

        const finalEndpoint = getFinalEndpoint(endpoint);
        const separator = finalEndpoint.includes('?') ? '&' : '?';
        const url = `${finalEndpoint}${separator}api_key=${apiKey}&page=1`;

        fetch(url)
            .then(res => res.json())
            .then(data => {
                if (!isMounted) return;
                let results = data.results || [];
                results = results.map((item: any) => ({
                    ...item,
                    media_type: mediaType || item.media_type || (finalEndpoint.includes('/tv/') ? 'tv' : 'movie'),
                    title: item.title || item.name
                }));

                // Secondary Client-side filtering as a fallback
                if (selectedLanguage && selectedLanguage !== 'All' && !finalEndpoint.includes('/discover/')) {
                    results = results.filter((item: any) => item.original_language === selectedLanguage);
                }

                // Client-side sorting for perfect order
                if (sortOption) {
                    results = sortMovies(results, sortOption);
                }

                setMovies(results);
            })
            .catch(err => console.error("Error fetching page 1: ", err))
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [endpoint, isVisible, apiKey, mediaType, sortOption, selectedLanguage, sortMovies, getFinalEndpoint]);

    const loadNextPage = async () => {
        if (!endpoint || !apiKey || loadingMore || !hasMore) return;
        setLoadingMore(true);

        const nextPage = page + 1;
        const finalEndpoint = getFinalEndpoint(endpoint);
        const separator = finalEndpoint.includes('?') ? '&' : '?';
        const url = `${finalEndpoint}${separator}api_key=${apiKey}&page=${nextPage}`;

        try {
            const res = await fetch(url);
            const data = await res.json();
            let results = data.results || [];
            if (results.length === 0) {
                setHasMore(false);
            } else {
                results = results.map((item: any) => ({
                    ...item,
                    media_type: mediaType || item.media_type || (finalEndpoint.includes('/tv/') ? 'tv' : 'movie'),
                    title: item.title || item.name
                }));

                if (selectedLanguage && selectedLanguage !== 'All' && !finalEndpoint.includes('/discover/')) {
                    results = results.filter((item: any) => item.original_language === selectedLanguage);
                }

                setMovies(prev => {
                    const combined = [...prev, ...results];
                    return sortOption ? sortMovies(combined, sortOption) : combined;
                });
                setPage(nextPage);
            }
        } catch (e) {
            console.error("Error fetching next page: ", e);
        } finally {
            setLoadingMore(false);
        }
    };

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        if (!endpoint) return;
        const target = e.currentTarget;
        if (target.scrollWidth - target.scrollLeft - target.clientWidth < 1000) {
            loadNextPage();
        }
    };

    if (!loading && (!movies || movies.length === 0)) return null;

    return (
        <div ref={rowRef} className="mb-10 animate-in fade-in duration-500">
            <div className="flex items-center justify-between px-4 md:px-12 mb-4">
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2 select-none">
                    {title}
                </h3>
                {onExpand && movies.length > 0 && (
                    <button
                        onClick={onExpand}
                        className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors active:scale-95 select-none cursor-pointer"
                    >
                        <span>See All</span>
                        <ChevronRight size={14} />
                    </button>
                )}
            </div>
            <div
                onScroll={handleScroll}
                className="flex gap-5 overflow-x-auto px-4 md:px-12 pb-4 hide-scrollbar scroll-smooth"
            >
                {loading ? (
                    [...Array(6)].map((_, i) => (
                        <div key={i} className="w-[125px] sm:w-[145px] md:w-[150px] shrink-0 aspect-[2/3] bg-zinc-900/45 rounded-xl animate-pulse border border-white/5"></div>
                    ))
                ) : (
                    <>
                        {movies.map((movie, idx) => (
                            <MovieCard
                                key={`${movie.id}-${idx}`}
                                movie={movie}
                                onClick={onMovieClick}
                                isWatched={false}
                                onToggleWatched={() => { }}
                            />
                        ))}
                        {loadingMore && (
                            [...Array(3)].map((_, i) => (
                                <div key={`loadmore-${i}`} className="w-[125px] sm:w-[145px] md:w-[150px] shrink-0 aspect-[2/3] bg-zinc-900/45 rounded-xl animate-pulse border border-white/5 flex items-center justify-center">
                                    <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            ))
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

const ContinueWatchingCard = ({
    movie,
    onClick
}: {
    movie: Movie;
    onClick: () => void;
    key?: string | number;
}) => {
    const { ref } = useTvFocus({
        onEnterPress: () => onClick()
    });

    const progress = movie.play_progress || 0;
    const year = (movie.release_date || movie.first_air_date || movie.year || (movie as any).startDate?.year || (movie as any).seasonYear || "").toString().split('-')[0];
    const isFuture = new Date(movie.release_date || `${movie.year || year}-01-01`) > new Date();
    const mvRating = getMovieVerseRating(movie.id, movie.vote_average, movie.popularity, movie.vote_count, movie.release_date || movie.first_air_date);

    const resolveImageUrl = (path: any) => {
        if (!path || typeof path !== 'string') return null;
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        const clean = path.startsWith('/') ? path : `/${path}`;
        return `${TMDB_IMAGE_BASE}${clean}`;
    };

    const animeCover = (movie as any).coverImage?.extraLarge || (movie as any).coverImage?.large || (movie as any).image;
    const posterUrl = resolveImageUrl(movie.poster_path) || resolveImageUrl(animeCover) || resolveImageUrl(movie.backdrop_path) || `https://placehold.co/320x480/111/444?text=${encodeURIComponent(movie.title || movie.name || "Movie")}`;

    return (
        <div
            ref={ref}
            onClick={onClick}
            className="group flex flex-col gap-2 shrink-0 w-[125px] sm:w-[145px] md:w-[150px] cursor-pointer select-none text-left font-sans"
        >
            {/* Vertical Poster Container */}
            <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 group-hover:border-red-500/50 group-hover:shadow-[0_0_20px_rgba(239,68,68,0.25)] group-hover:scale-[1.03] transition-all duration-500">
                <img
                    src={posterUrl}
                    alt={movie.title || movie.name || "Movie Poster"}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    referrerPolicy="no-referrer"
                />

                {/* Progress Bar Overlay inside Poster */}
                {progress > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/15 z-10 overflow-hidden">
                        <div className="h-full bg-red-500 transition-all duration-500 rounded-r-full" style={{ width: `${progress}%` }}></div>
                    </div>
                )}
            </div>

            {/* Details Below Poster */}
            <div className="flex flex-col px-0.5">
                <h4 className="text-xs md:text-sm font-medium text-zinc-200 line-clamp-2 group-hover:text-red-500 transition-colors duration-300 leading-snug min-h-[32px] md:min-h-[40px]">
                    {movie.title || movie.name}
                </h4>

                <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-zinc-400 font-sans">
                    <span>{year || (isFuture ? 'Upcoming' : '')}</span>
                    {movie.vote_average > 0 && (
                        <span className="flex items-center gap-1 font-bold text-white/90">
                            <Star size={10} fill="currentColor" className="text-yellow-400" />
                            {movie.vote_average.toFixed(1)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

// Sub-components for Trending ranked rows (1, 2, 3, 4 style)
const TrendingMovieItem = ({ movie, idx, onMovieClick }: { movie: Movie, idx: number, onMovieClick: (m: Movie) => void, key?: any }) => {
    const { ref } = useTvFocus({
        onEnterPress: () => onMovieClick(movie)
    });

    return (
        <div
            ref={ref}
            key={movie.id}
            className="relative shrink-0 w-[130px] sm:w-[148px] md:w-[158px] flex items-end group cursor-pointer focus:outline-none select-none"
            onClick={() => onMovieClick(movie)}
        >
            <div
                className="absolute bottom-0 left-0 z-0 text-[86px] sm:text-[102px] md:text-[116px] font-black leading-[0.9] select-none pointer-events-none transition-all duration-500 transform group-hover:scale-105 tracking-tighter"
                style={{
                    transform: 'translateX(-18%)',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    color: '#030303',
                    WebkitTextStroke: '3px rgba(161, 161, 170, 0.45)',
                    paintOrder: 'stroke fill',
                }}
            >
                {idx + 1}
            </div>
            <div className="relative z-10 w-[105px] sm:w-[120px] md:w-[128px] ml-auto aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 shadow-xl transition-all duration-500 group-hover:-translate-y-2 border border-white/5 group-hover:border-red-500/50 group-hover:shadow-[0_0_20px_rgba(239,68,68,0.25)]">
                {(() => {
                    const rawPath = movie.poster_path || (movie as any).coverImage?.extraLarge || (movie as any).coverImage?.large || (movie as any).image;
                    const posterSrc = rawPath ? (rawPath.startsWith('http://') || rawPath.startsWith('https://') ? rawPath : `${TMDB_IMAGE_BASE}${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`) : "https://placehold.co/300x450";
                    return (
                        <img src={posterSrc} className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" alt={movie.title || movie.name} loading="lazy" />
                    );
                })()}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
        </div>
    );
};

const RankingRow = ({ title, items, onMovieClick }: { title: string, items: Movie[], icon?: any, onMovieClick: (m: Movie) => void }) => (
    <div className="mb-8 px-4 md:px-12 animate-in fade-in duration-500">
        <div className="flex items-center mb-4">
            <h3 className="text-lg font-bold text-white tracking-tight select-none">
                {title}
            </h3>
        </div>
        <div className="flex gap-3 md:gap-6 overflow-x-auto overflow-y-hidden pb-6 pt-3 px-2 hide-scrollbar scroll-smooth">
            {items.map((movie, idx) => (
                <TrendingMovieItem
                    key={movie.id}
                    movie={movie}
                    idx={idx}
                    onMovieClick={onMovieClick}
                />
            ))}
        </div>
    </div>
);

const OttPlatformItem = ({ platform, onClick }: { platform: any, onClick: () => void, key?: any }) => {
    const { ref } = useTvFocus({
        onEnterPress: onClick
    });
    return (
        <div
            ref={ref}
            onClick={onClick}
            className="shrink-0 w-20 h-20 rounded-2xl overflow-hidden cursor-pointer bg-zinc-900 border border-white/5 hover:border-red-500/50 hover:scale-105 active:scale-95 transition-all duration-300 shadow-lg relative group focus:outline-none"
        >
            {platform.logo_path ? (
                <img
                    src={platform.logo_path}
                    alt={platform.provider_name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
            ) : (
                <div className="w-full h-full flex items-center justify-center text-center p-2 text-[10px] font-bold text-white uppercase bg-zinc-800">
                    {platform.provider_name}
                </div>
            )}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-center p-1 text-[9px] font-bold text-white transition-opacity duration-300">
                {platform.provider_name}
            </div>
        </div>
    );
};

// Sub-component for Continue Watching row with visual progress
const ContinueWatchingRow = ({
    watchedMovies,
    onMovieClick,
    onExpand
}: {
    watchedMovies: Movie[];
    onMovieClick: (m: Movie) => void;
    onExpand?: () => void;
}) => {
    const activeProgress = watchedMovies.filter(m => m.play_progress && m.play_progress > 0 && m.play_progress < 95);
    if (activeProgress.length === 0) return null;
    return (
        <div className="mb-10 animate-in fade-in duration-500">
            <div className="flex items-center justify-between px-4 md:px-12 mb-4">
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2 select-none">
                    Continue Watching
                </h3>
                {onExpand && activeProgress.length > 0 && (
                    <button
                        onClick={onExpand}
                        className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors active:scale-95 select-none cursor-pointer"
                    >
                        <span>See All</span>
                        <ChevronRight size={14} />
                    </button>
                )}
            </div>
            <div className="flex gap-5 overflow-x-auto px-4 md:px-12 pb-4 hide-scrollbar scroll-smooth">
                {activeProgress.map(movie => (
                    <ContinueWatchingCard
                        key={movie.id}
                        movie={movie}
                        onClick={() => onMovieClick(movie)}
                    />
                ))}
            </div>
        </div>
    );
};

const GENRE_CURATED_BACKDROPS: Record<string, string> = {
    "Action": "https://image.tmdb.org/t/p/w780/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
    "Adventure": "https://image.tmdb.org/t/p/w780/r2J02Z2OpNTctfOSN2Ydgii51I3.jpg",
    "Animation": "https://image.tmdb.org/t/p/w780/4HodYYKEIsGOdinkGi2Ucz6X9i0.jpg",
    "Comedy": "https://image.tmdb.org/t/p/w780/9l1eZiJHmhr5jYmsVha2N9ImzSu.jpg",
    "Drama": "https://image.tmdb.org/t/p/w780/nb3xI8XI3w4pMVZ38VijbsyBqP4.jpg",
    "Sci-Fi": "https://image.tmdb.org/t/p/w780/xOMo8BRK7PfcJv9JCnx7s520QIq.jpg",
    "Thriller": "https://image.tmdb.org/t/p/w780/7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg",
    "Horror": "https://image.tmdb.org/t/p/w780/h9r5v2a7g6fT0565860q876.jpg",
    "Romance": "https://image.tmdb.org/t/p/w780/qJeU7KM4o0Zeq80M6t0xU0082qM.jpg"
};

const genreBackdropCache = new Map<number, string>();

const GenreCard = ({
    genreName,
    genreId,
    onClick,
    apiKey
}: {
    genreName: string;
    genreId: number;
    onClick: () => void;
    apiKey?: string;
    key?: string | number;
}) => {
    const [imgSrc, setImgSrc] = useState<string | null>(
        () => genreBackdropCache.get(genreId) || GENRE_CURATED_BACKDROPS[genreName] || null
    );
    const [hidden, setHidden] = useState(false);

    const fetchFallbackBackdrop = useCallback(async () => {
        const cached = genreBackdropCache.get(genreId);
        if (cached) {
            setImgSrc(cached);
            setHidden(false);
            return;
        }
        if (!apiKey) return;
        try {
            const res = await fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${apiKey}&with_genres=${genreId}&sort_by=popularity.desc&page=1`);
            if (!res.ok) return;
            const data = await res.json();
            const match = (data.results || []).find((m: any) => m.backdrop_path);
            if (match?.backdrop_path) {
                const url = `https://image.tmdb.org/t/p/w780${match.backdrop_path}`;
                genreBackdropCache.set(genreId, url);
                setImgSrc(url);
                setHidden(false);
            }
        } catch {
            // Keep clean dark card if offline
        }
    }, [genreId, apiKey]);

    useEffect(() => {
        if (!imgSrc && apiKey) {
            fetchFallbackBackdrop();
        }
    }, [imgSrc, apiKey, fetchFallbackBackdrop]);

    const { ref } = useTvFocus({
        onEnterPress: () => onClick()
    });

    return (
        <div
            ref={ref}
            onClick={onClick}
            className="relative w-[180px] md:w-[220px] shrink-0 aspect-[16/9] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 cursor-pointer shadow-lg hover:scale-105 hover:border-white/20 transition-all duration-300 group"
        >
            {imgSrc && !hidden && (
                <img
                    src={imgSrc}
                    alt={genreName}
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-85 transition-all duration-500"
                    loading="lazy"
                    onError={() => {
                        setHidden(true);
                        fetchFallbackBackdrop();
                    }}
                />
            )}
            {/* Overlay with high-contrast text */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-center justify-center p-3 text-center">
                <span className="text-white text-xs md:text-sm font-black uppercase tracking-[0.2em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform duration-300">
                    {genreName}
                </span>
            </div>
        </div>
    );
};

// Sub-component for popular genres placeholders
const PopularGenresRow = ({
    onGenreSelect,
    apiKey
}: {
    onGenreSelect: (genreName: string) => void;
    apiKey?: string;
}) => {
    const popular = [
        { name: "Action", id: 28 },
        { name: "Adventure", id: 12 },
        { name: "Animation", id: 16 },
        { name: "Comedy", id: 35 },
        { name: "Drama", id: 18 },
        { name: "Sci-Fi", id: 878 },
        { name: "Thriller", id: 53 },
        { name: "Horror", id: 27 },
        { name: "Romance", id: 10749 }
    ];
    return (
        <div className="mb-10 animate-in fade-in duration-500">
            <h3 className="text-lg font-bold text-white mb-4 px-4 md:px-12 tracking-tight flex items-center gap-2">
                Explore Genres
            </h3>
            <div className="flex gap-5 overflow-x-auto px-4 md:px-12 pb-4 hide-scrollbar scroll-smooth">
                {popular.map(genre => (
                    <GenreCard
                        key={genre.name}
                        genreName={genre.name}
                        genreId={genre.id}
                        apiKey={apiKey}
                        onClick={() => onGenreSelect(genre.name)}
                    />
                ))}
            </div>
        </div>
    );
};

const PREDEFINED_CATEGORIES = [
    { id: 'trending_movies', title: 'Trending Movies', type: 'row', endpoint: `${TMDB_BASE_URL}/trending/movie/week` },
    { id: 'top_rated_acclaimed', title: 'Critically Acclaimed Masterpieces', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?vote_average.gte=8.2&vote_count.gte=800&sort_by=vote_average.desc` },
    { id: 'trending_tv', title: 'Trending TV Shows', type: 'row', endpoint: `${TMDB_BASE_URL}/trending/tv/week`, mediaType: 'tv' as const },
    { id: 'highly_recommended', title: 'Highly Recommended', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?vote_average.gte=7.2&vote_average.lte=8.1&vote_count.gte=400&sort_by=popularity.desc` },
    { id: 'new_popular', title: 'New & Popular', type: 'row', endpoint: `${TMDB_BASE_URL}/movie/popular` },
    { id: 'binge_worthy', title: 'Binge-Worthy Hits', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?vote_average.gte=6.0&vote_average.lte=7.1&with_genres=35|28|12&sort_by=popularity.desc` },
    { id: 'netflix', title: 'Netflix Originals', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_watch_providers=8&watch_region=US` },
    { id: 'prime', title: 'Prime Video Picks', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_watch_providers=119&watch_region=US` },
    { id: 'disney', title: 'Disney+ Collection', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_watch_providers=337&watch_region=US` },
    { id: 'hbo', title: 'HBO Hits', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_watch_providers=384&watch_region=US` },
    { id: 'apple', title: 'Apple TV+ Originals', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_watch_providers=350&watch_region=US` },
    { id: 'crunchyroll', title: 'Crunchyroll Anime', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=16&with_original_language=ja` },
    { id: 'popular_platforms_row', title: 'Popular Across Platforms', type: 'row', endpoint: `${TMDB_BASE_URL}/trending/all/week` },
    { id: 'hindi', title: 'Hindi Hits', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=hi&sort_by=popularity.desc` },
    { id: 'south', title: 'South Indian Blockbusters', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=te|ta|kn&sort_by=popularity.desc` },
    { id: 'punjabi', title: 'Punjabi Collection', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=pa&sort_by=popularity.desc` },
    { id: 'korean', title: 'Korean Dramas', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=ko&sort_by=popularity.desc` },
    { id: 'japanese_cinema', title: 'Japanese Cinema', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=ja&sort_by=popularity.desc` },
    { id: 'international', title: 'International Picks', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?with_original_language=en&sort_by=popularity.desc` },
    { id: 'dubbed', title: 'Watch in Your Language (Dubbed Collection)', type: 'row', endpoint: `${TMDB_BASE_URL}/discover/movie?sort_by=popularity.desc&with_original_language=hi|te|ta` }
];

const DYNAMIC_GENRES = [
    { name: 'Action Thrillers', genres: '28|53' },
    { name: 'Sci-Fi & Fantasy', genres: '878|14' },
    { name: 'Crime & Mystery dramas', genres: '80|9648' },
    { name: 'Romantic Comedies', genres: '10749|35' },
    { name: 'Chilling Horrors', genres: '27' },
    { name: 'Family & Kids Specials', genres: '10751|16' },
    { name: 'Historical Dramas', genres: '36|18' },
    { name: 'Action & Adventure', genres: '28|12' },
    { name: 'Documentaries', genres: '99' },
    { name: 'War & History', genres: '10752|36' },
    { name: 'Oscar Winners', params: { sort_by: 'vote_average.desc', 'vote_count.gte': '2000' } },
    { name: 'Oscar Nominated', params: { sort_by: 'vote_average.desc', 'vote_count.gte': '1000' } },
    { name: 'IMDb 8+ Movies', params: { 'vote_average.gte': '8', 'vote_count.gte': '1000', sort_by: 'vote_average.desc' } },
    { name: 'Cult Classics', params: { 'primary_release_date.lte': '2010-01-01', 'vote_average.gte': '7.5', 'vote_count.gte': '800', sort_by: 'popularity.desc' } },
    { name: 'Mind-Bending Movies', params: { with_genres: '9648|878', 'vote_average.gte': '7.2', 'vote_count.gte': '500', sort_by: 'popularity.desc' } },
    { name: 'Feel Good Movies', params: { with_genres: '35|10751|10749', sort_by: 'popularity.desc' } },
    { name: 'Dark Thrillers', params: { with_genres: '53|80|27', sort_by: 'popularity.desc' } },
    { name: 'Family Night', params: { with_genres: '10751|16', sort_by: 'popularity.desc' } },
    { name: 'Weekend Binge', params: { sort_by: 'popularity.desc' }, type: 'tv' as const },
    { name: 'Based on True Story', params: { with_keywords: '9672', sort_by: 'popularity.desc' } },
    { name: 'Superhero Movies', params: { with_keywords: '9715', sort_by: 'popularity.desc' } },
    { name: 'Anime Movies', params: { with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc' } },
    { name: 'Anime Series', params: { with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc' }, type: 'tv' as const }
];

const DYNAMIC_YEARS = [2024, 2023, 2022, 2021, 2020, 2019, 2018, 2015, 2010, 2005, 2000, 1995, 1990];

export default function App() {
    const [apiKey, setApiKey] = useState(getTmdbKey());

    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const isTV = false;


    const [authChecking, setAuthChecking] = useState(true);
    const [isCloudSync, setIsCloudSync] = useState(false);
    const [dataLoaded, setDataLoaded] = useState(false);

    const [movies, setMovies] = useState<Movie[]>([]);
    const [activeCategoryRows, setActiveCategoryRows] = useState<any[]>([]);
    const [franchiseList, setFranchiseList] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [isAiSearchActive, setIsAiSearchActive] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [searchHistory, setSearchHistory] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState("All");

    const [loading, setLoading] = useState(false);
    const [fetchError, setFetchError] = useState(false);
    const [selectedMovieVal, setSelectedMovieVal] = useState<Movie | null>(null);
    const [isMovieDetailsScrolled, setIsMovieDetailsScrolled] = useState(false);
    const setSelectedMovie = (movie: Movie | null) => {
        setSelectedMovieVal(movie);
        if (!movie) {
            setIsMovieDetailsScrolled(false);
        }
    };
    const selectedMovie = selectedMovieVal;
    const [modalHistory, setModalHistory] = useState<Array<{ type: 'movie' | 'person'; data: any }>>([]);
    const [featuredMovie, setFeaturedMovie] = useState<Movie | null>(null);
    const [featuredMovies, setFeaturedMovies] = useState<Movie[]>([]);
    const [featuredIndex, setFeaturedIndex] = useState(0);

    useEffect(() => {
        const current = featuredMovies[featuredIndex] || null;
        setFeaturedMovie(current);
    }, [featuredMovies, featuredIndex]);

    useEffect(() => {
        if (featuredMovies.length <= 1) return;
        const interval = setInterval(() => {
            setFeaturedIndex(prev => (prev + 1) % featuredMovies.length);
        }, 6000);
        return () => clearInterval(interval);
    }, [featuredMovies]);
    const [featuredLogo, setFeaturedLogo] = useState<string | null>(null);
    const [expandedCategory, setExpandedCategory] = useState<{ title: string; items: Movie[]; endpoint?: string; mediaType?: 'movie' | 'tv' } | null>(null);

    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [mobileNavReady, setMobileNavReady] = useState(false);
    useEffect(() => {
        const raf = requestAnimationFrame(() => {
            requestAnimationFrame(() => setMobileNavReady(true));
        });
        return () => cancelAnimationFrame(raf);
    }, []);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);

    const [sortOption, setSortOption] = useState("popularity.desc");
    const [appRegion, setAppRegion] = useState("US");

    const [currentCollection, setCurrentCollection] = useState<string | null>(null);
    const [tmdbCollectionId, setTmdbCollectionId] = useState<number | null>(null);
    const [activeKeyword, setActiveKeyword] = useState<Keyword | null>(null);
    const [activeCountry, setActiveCountry] = useState<{ code: string, name: string } | null>(null);

    const [filterPeriod, setFilterPeriod] = useState("all");
    const [selectedRegion, setSelectedRegion] = useState("Global");
    const [selectedLanguage, setSelectedLanguage] = useState("All");
    const [maturityRating, setMaturityRating] = useState<MaturityRating>('NC-17');
    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
    const [isLanguageDropdownOpen, setIsLanguageDropdownOpen] = useState(false);

    const [comingFilter, setComingFilter] = useState("upcoming");

    const [franchiseSearchQuery, setFranchiseSearchQuery] = useState("");
    const [activeFranchiseCategory, setActiveFranchiseCategory] = useState("All");
    const [dynamicFranchiseIds, setDynamicFranchiseIds] = useState<number[]>([]);

    const [watchlist, setWatchlist] = useState<Movie[]>([]);
    const [favorites, setFavorites] = useState<Movie[]>([]);
    const [watched, setWatched] = useState<Movie[]>([]);
    const [missedSequels, setMissedSequels] = useState<Movie[]>([]);
    const [loadingMissedSequels, setLoadingMissedSequels] = useState(false);

    const [userProfile, setUserProfile] = useState<UserProfile>({ name: "Guest", age: "", genres: [], enableHistory: true });
    const [hasUnread, setHasUnread] = useState(false);
    const [lastNotificationId, setLastNotificationId] = useState<string | null>(null);


    const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
    const [selectedPersonName, setSelectedPersonName] = useState<string | null>(null);
    const [isPersonAniListStaff, setIsPersonAniListStaff] = useState<boolean>(false);
    const [selectedStudioId, setSelectedStudioId] = useState<number | null>(null);
    const [selectedStudioName, setSelectedStudioName] = useState<string | null>(null);
    const [isAnimeStudio, setIsAnimeStudio] = useState<boolean>(false);
    const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null);
    const [topMovies, setTopMovies] = useState<Movie[]>([]);
    const [topShows, setTopShows] = useState<Movie[]>([]);
    const [ottPlatforms, setOttPlatforms] = useState<any[]>([]);
    const [loadingPlatforms, setLoadingPlatforms] = useState(false);
    const [activeOtt, setActiveOtt] = useState<number | null>(null);
    const [activeProvider, setActiveProvider] = useState<any | null>(null);
    const [selectedMangaId, setSelectedMangaId] = useState<string | null>(null);
    const [activeMangaChapterId, setActiveMangaChapterId] = useState<string | null>(null);
    const [selectedDramaSlug, setSelectedDramaSlug] = useState<string | null>(null);


    // Routing-related details & player states
    const [activeDetailsTab, setActiveDetailsTab] = useState("overview");
    const [showDetailsCast, setShowDetailsCast] = useState(false);
    const [showDetailsCrew, setShowDetailsCrew] = useState(false);
    const [isWatching, setIsWatching] = useState(false);
    const [watchSeason, setWatchSeason] = useState(1);
    const [watchEpisode, setWatchEpisode] = useState(1);
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const [isComparisonOpen, setIsComparisonOpen] = useState(false);
    const [comparisonBaseMovie, setComparisonBaseMovie] = useState<Movie | null>(null);
    const [currentUserId, setCurrentUserId] = useState<string>('');
    const [reminders, setReminders] = useState<number[]>([]);

    // Tab visibility handling
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                console.log("MovieVerse: Tab hidden.");
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, []);



    // Homepage sections states
    const [activeCategories, setActiveCategories] = useState<any[]>(() => PREDEFINED_CATEGORIES.slice(0, 3));
    const [recommendations, setRecommendations] = useState<Movie[]>([]);
    const [recBaseMovie, setRecBaseMovie] = useState<Movie | null>(null);

    // --- WATCH PARTY STATE ---
    const [activeWatchPartyRoom, setActiveWatchPartyRoom] = useState<string | null>(null);
    const [watchPartyHostId, setWatchPartyHostId] = useState<string | null>(null);
    const [watchPartyMovie, setWatchPartyMovie] = useState<Movie | null>(null);
    const [watchPartyParams, setWatchPartyParams] = useState({ season: 1, episode: 1 });
    const [watchPartyCurrentTime, setWatchPartyCurrentTime] = useState(0);
    const [watchPartyForceProgress, setWatchPartyForceProgress] = useState<number | undefined>(undefined);
    const [watchPartyGuestTime, setWatchPartyGuestTime] = useState(0);
    const [watchPartyPlayerState, setWatchPartyPlayerState] = useState<'play' | 'pause'>('play');
    const [watchPartyProviderId, setWatchPartyProviderId] = useState(() => {
        if (typeof window !== 'undefined') {
            const preferred = localStorage.getItem('movieverse_preferred_provider') || 'vidstuck';
            const prov = PROVIDERS.find(p => p.id === preferred);
            if (prov && prov.supportsPostMessage) {
                return preferred;
            }
        }
        return 'vidstuck';
    });
    const [isWatchPartyJoinOpen, setIsWatchPartyJoinOpen] = useState(false);
    const [joinRoomCode, setJoinRoomCode] = useState('');
    const [joinRoomError, setJoinRoomError] = useState('');
    const [watchPartyIsLoading, setWatchPartyIsLoading] = useState(false);
    const [isWatchPartyImmersive, setIsWatchPartyImmersive] = useState(false);

    const loadedUserIdRef = useRef<string | null>(null);

    // Scroll Lock Controller
    useEffect(() => {
        const isAnyModalOpen = Boolean(selectedMovie || isSettingsOpen || selectedPersonId || selectedCharacterId || isNotificationOpen || isComparisonOpen || tmdbCollectionId);
        if (isAnyModalOpen) {
            document.documentElement.style.overflow = 'hidden';
            document.body.style.overflow = 'hidden';
        } else {
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
        }
        return () => {
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
        };
    }, [selectedMovie, isSettingsOpen, selectedPersonId, selectedCharacterId, isNotificationOpen, isComparisonOpen, tmdbCollectionId]);

    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            if (window.scrollY > 20) {
                setIsScrolled(true);
            } else {
                setIsScrolled(false);
            }
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        setIsScrolled(window.scrollY > 20);
    }, [selectedMangaId]);

    const [isBrowseOpen, setIsBrowseOpen] = useState(false);
    const activeDesktopNavKey = (selectedCategory === "All" && !searchQuery && !isBrowseOpen)
        ? "Home"
        : selectedCategory === "Anime" && !isBrowseOpen
            ? "Anime"
            : selectedCategory === "Manga" && !isBrowseOpen
                ? "Manga"
                : (isBrowseOpen || ["Awards", "AnimeCommunity", "Family", "TV Shows", "Coming", "LiveTV", "WatchParty", "Novels", "Dramas"].includes(selectedCategory))
                    ? "Browse"
                    : null;
    const desktopNavPill = useSlidingPill(activeDesktopNavKey, [isTV, selectedCategory, searchQuery, isBrowseOpen]);
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
    const [profileMenuTab, setProfileMenuTab] = useState<'menu' | 'notifications'>('menu');
    const [dropdownNotifications, setDropdownNotifications] = useState<any[]>([]);
    const [loadingDropdownNotifs, setLoadingDropdownNotifs] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const watchlistRef = useRef<Movie[]>([]);
    const favoritesRef = useRef<Movie[]>([]);
    const watchedRef = useRef<Movie[]>([]);

    useEffect(() => { watchlistRef.current = watchlist; }, [watchlist]);
    useEffect(() => { favoritesRef.current = favorites; }, [favorites]);
    useEffect(() => { watchedRef.current = watched; }, [watched]);

    const [librarySort, setLibrarySort] = useState<'recent' | 'oldest' | 'rating' | 'release_new' | 'title'>('recent');
    const [isLibrarySortOpen, setIsLibrarySortOpen] = useState(false);

    const sortLibraryList = useCallback((list: Movie[], sortKey: 'recent' | 'oldest' | 'rating' | 'release_new' | 'title') => {
        const copy = [...list];
        switch (sortKey) {
            case 'oldest':
                return copy
                    .map((item, idx) => ({ item, idx, ts: Number(item?.last_watched_data?.updated_at || 0) }))
                    .sort((a, b) => {
                        if (a.ts && b.ts) return a.ts - b.ts;
                        if (a.ts) return 1;
                        if (b.ts) return -1;
                        return b.idx - a.idx;
                    })
                    .map(x => x.item);
            case 'rating':
                return copy.sort((a, b) => Number(b.vote_average || 0) - Number(a.vote_average || 0));
            case 'release_new':
                return copy.sort((a, b) => {
                    const da = (a.release_date || a.first_air_date || '0000').slice(0, 10);
                    const db = (b.release_date || b.first_air_date || '0000').slice(0, 10);
                    return db.localeCompare(da);
                });
            case 'title':
                return copy.sort((a, b) => (a.title || a.name || '').localeCompare(b.title || b.name || ''));
            case 'recent':
            default:
                return copy
                    .map((item, idx) => ({ item, idx, ts: Number(item?.last_watched_data?.updated_at || 0) }))
                    .sort((a, b) => {
                        if (a.ts && b.ts) return b.ts - a.ts;
                        if (a.ts) return -1;
                        if (b.ts) return 1;
                        return a.idx - b.idx;
                    })
                    .map(x => x.item);
        }
    }, []);

    useEffect(() => {
        if (selectedCategory === "Watchlist") setMovies(sortLibraryList(watchlist, librarySort));
        if (selectedCategory === "Favorites") setMovies(sortLibraryList(favorites, librarySort));
        if (selectedCategory === "History") setMovies(sortLibraryList(watched, librarySort));
    }, [watchlist, favorites, watched, selectedCategory, librarySort, sortLibraryList]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [selectedCategory]);

    const isWatchingRef = useRef(false);
    const selectedMovieRef = useRef<Movie | null>(null);
    const selectedPersonIdRef = useRef<number | null>(null);
    const selectedCharacterIdRef = useRef<number | null>(null);
    const selectedStudioIdRef = useRef<number | null>(null);
    const selectedStudioNameRef = useRef<string | null>(null);
    const selectedMangaIdRef = useRef<string | null>(null);
    const activeMangaChapterIdRef = useRef<string | null>(null);
    const selectedDramaSlugRef = useRef<string | null>(null);
    const tmdbCollectionIdRef = useRef<number | null>(null);

    useEffect(() => { isWatchingRef.current = isWatching; }, [isWatching]);

    // Keep mobile bottom bars above browser toolbars on resize without scroll-bounce jitter
    useEffect(() => {
        const updateMobileViewport = () => {
            if (typeof window === 'undefined') return;
            const vv = window.visualViewport;
            if (vv) {
                const bottomDiff = Math.max(0, window.innerHeight - vv.height);
                // Browser toolbars are typically 15px-100px; ignore >120px (virtual keyboard)
                const toolbarOffset = (bottomDiff > 0 && bottomDiff <= 120) ? bottomDiff : 0;
                document.documentElement.style.setProperty('--mobile-viewport-offset', `${Math.round(toolbarOffset)}px`);
            }
        };

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', updateMobileViewport);
        }
        window.addEventListener('resize', updateMobileViewport);
        window.addEventListener('orientationchange', updateMobileViewport);
        updateMobileViewport();

        return () => {
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', updateMobileViewport);
            }
            window.removeEventListener('resize', updateMobileViewport);
            window.removeEventListener('orientationchange', updateMobileViewport);
        };
    }, []);
    useEffect(() => { selectedMovieRef.current = selectedMovie; }, [selectedMovie]);
    useEffect(() => { selectedPersonIdRef.current = selectedPersonId; }, [selectedPersonId]);
    useEffect(() => { selectedCharacterIdRef.current = selectedCharacterId; }, [selectedCharacterId]);
    useEffect(() => { selectedStudioIdRef.current = selectedStudioId; }, [selectedStudioId]);
    useEffect(() => { selectedStudioNameRef.current = selectedStudioName; }, [selectedStudioName]);
    useEffect(() => { selectedMangaIdRef.current = selectedMangaId; }, [selectedMangaId]);
    useEffect(() => { activeMangaChapterIdRef.current = activeMangaChapterId; }, [activeMangaChapterId]);
    useEffect(() => { selectedDramaSlugRef.current = selectedDramaSlug; }, [selectedDramaSlug]);
    useEffect(() => { tmdbCollectionIdRef.current = tmdbCollectionId; }, [tmdbCollectionId]);

    const isPopStateNavigating = useRef(false);

    const selectedCategoryRef = useRef("All");
    useEffect(() => {
        selectedCategoryRef.current = selectedCategory;
    }, [selectedCategory]);

    const [isNavigatingBack, setIsNavigatingBack] = useState(false);
    const currentHistoryIdxRef = useRef(window.history.state?.idx || 0);

    const isSyncingPath = useRef(false);
    const urlPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastPushedPathRef = useRef<string>(window.location.pathname);

    const syncStateFromPath = useCallback(async () => {
        const syncPath = window.location.pathname || '/';
        isSyncingPath.current = true;

        try {
            const prevIdx = currentHistoryIdxRef.current;
            const newIdx = window.history.state?.idx || 0;
            const isBack = newIdx < prevIdx;
            setIsNavigatingBack(isBack);
            if (isBack) {
                setTimeout(() => setIsNavigatingBack(false), 350);
            }
            currentHistoryIdxRef.current = newIdx;

            const path = window.location.pathname || '/';
            lastPushedPathRef.current = path;
            const parts = path.split('/');
            // parts[0] is always '' (before leading /), so parts[1] is the first segment

            // Reset all sub-filters and item states to clean state before parsing path
            setCurrentCollection(null);
            setTmdbCollectionId(null);
            setActiveKeyword(null);
            setActiveCountry(null);
            setSelectedMangaId(null);
            setActiveMangaChapterId(null);
            setSelectedDramaSlug(null);
            setSelectedMovie(null);
            setSelectedPersonId(null);
            setSelectedPersonName(null);
            setIsPersonAniListStaff(false);
            setSelectedStudioId(null);
            setSelectedStudioName(null);
            setSelectedCharacterId(null);
            setActiveWatchPartyRoom(null);
            setIsWatching(false);
            setShowDetailsCast(false);
            setShowDetailsCrew(false);
            setActiveDetailsTab("overview");

            let searchQueryToSelect = "";
            let category = selectedCategoryRef.current || "All";
            let movieToSelect: Movie | null = null;
            let watchPartyRoomId: string | null = null;
            let keywordToSelect: Keyword | null = null;
            let collectionIdToSelect: number | null = null;
            let countryToSelect: { code: string, name: string } | null = null;
            let customCollectionKey: string | null = null;
            let personIdToSelect: number | null = null;
            let characterIdToSelect: number | null = null;
            let mangaIdToSelect: string | null = null;
            let mangaChapterIdToSelect: string | null = null;
            let dramaSlugToSelect: string | null = null;
            let studioIdToSelect: number | null = null;
            let studioNameToSelect: string | null = null;

            // Details-related states to sync
            let detailsTab = "overview";
            let showCast = false;
            let showCrew = false;
            let watching = false;
            let season = 1;
            let episode = 1;

            if (path === '/' || path === '') {
                category = "All";
            } else if (path === '/anime' || path === '/explore') {
                category = "Anime";
            } else if (path === '/manga' || path === '/browse/manga') {
                category = "Manga";
            } else if (path === '/novels' || path === '/browse/novels' || path === '/novel') {
                category = "Novels";
            } else if (path.startsWith('/novel/') || path.startsWith('/novels/')) {
                category = "Novels";
            } else if (path === '/live-tv') {
                category = "LiveTV";
            } else if (path === '/dramas' || path === '/browse/dramas') {
                category = "Dramas";
            } else if (path.startsWith('/drama/')) {
                category = "Dramas";
                const dramaSlug = parts[2];
                if (dramaSlug) {
                    dramaSlugToSelect = dramaSlug;
                    if (dramaSlug.startsWith('tmdb-')) {
                        const parsedId = parseInt(dramaSlug.replace('tmdb-', ''), 10);
                        movieToSelect = { id: parsedId, media_type: 'tv' } as any;
                    }
                }
            } else if (path.startsWith('/manga/')) {
                category = "Manga";
                const mangaId = parts[2];
                if (mangaId) {
                    mangaIdToSelect = mangaId;
                    if (parts[3] === 'chapter') {
                        mangaChapterIdToSelect = decodeURIComponent(parts.slice(4).join('/')) || null;
                    }
                }

            } else if (path.startsWith('/browse/')) {
                const sub = parts[2];
                if (sub === 'awards') category = "Awards";
                else if (sub === 'anime') category = "Anime";
                else if (sub === 'anime-forum') category = "AnimeCommunity";
                else if (sub === 'family') category = "Family";
                else if (sub === 'tv-shows') category = "TV Shows";
                else if (sub === 'coming') category = "Coming";
                else if (sub === 'franchise') category = "Franchise";
            } else if (path.startsWith('/library/')) {
                const sub = parts[2];
                if (sub === 'watchlist') category = "Watchlist";
                else if (sub === 'favorites') category = "Favorites";
                else if (sub === 'history') category = "History";
            } else if (path.startsWith('/character/')) {
                const characterIdStr = parts[2];
                const characterId = parseInt(characterIdStr, 10);
                if (!isNaN(characterId)) {
                    characterIdToSelect = characterId;
                }
            } else if (path.startsWith('/person/')) {
                const personIdStr = parts[2];
                const personId = parseInt(personIdStr, 10);
                if (!isNaN(personId)) {
                    personIdToSelect = personId;
                }
            } else if (path.startsWith('/movie/') || path.startsWith('/tv/') || path.startsWith('/anime/')) {
                const isTv = path.startsWith('/tv/');
                const isAnime = path.startsWith('/anime/');
                const movieIdStr = parts[2];
                const movieId = parseInt(movieIdStr, 10);
                if (!isNaN(movieId)) {
                    if (isAnime) {
                        const currentMovie = selectedMovieRef.current;
                        if (currentMovie && currentMovie.id === movieId) {
                            movieToSelect = currentMovie;
                        } else {
                            let data: any = null;
                            let type: 'tv' | 'movie' = 'tv';
                            try {
                                const res = await fetch(`${TMDB_BASE_URL}/tv/${movieId}?api_key=${apiKey}`);
                                if (window.location.pathname !== syncPath) return;
                                if (res.ok) {
                                    data = await res.json();
                                    type = 'tv';
                                }
                            } catch (e) { }

                            if (!data || !data.id) {
                                try {
                                    const res = await fetch(`${TMDB_BASE_URL}/movie/${movieId}?api_key=${apiKey}`);
                                    if (window.location.pathname !== syncPath) return;
                                    if (res.ok) {
                                        data = await res.json();
                                        type = 'movie';
                                    }
                                } catch (e) { }
                            }

                            if (data && data.id) {
                                movieToSelect = { ...data, media_type: type };
                            } else {
                                movieToSelect = { id: movieId, isAnimeDirect: true, media_type: 'tv' } as any;
                            }
                        }
                    } else {
                        const currentMovie = selectedMovieRef.current;
                        const currentMovieType = currentMovie ? (currentMovie.media_type === 'tv' || (!currentMovie.release_date && currentMovie.first_air_date) ? 'tv' : 'movie') : null;
                        const targetType = isTv ? 'tv' : 'movie';
                        if (currentMovie && currentMovie.id === movieId && currentMovieType === targetType) {
                            movieToSelect = currentMovie;
                        } else {
                            try {
                                const type = isTv ? 'tv' : 'movie';
                                const res = await fetch(`${TMDB_BASE_URL}/${type}/${movieId}?api_key=${apiKey}`);
                                if (window.location.pathname !== syncPath) return;
                                const data = await res.json();
                                if (data && data.id) {
                                    movieToSelect = { ...data, media_type: type };
                                }
                            } catch (e) {
                                console.error("Failed to fetch movie details from path", e);
                            }
                        }
                    }
                }

                // Parse details path segments
                const action = parts[3];
                if (action === 'watch') {
                    watching = true;
                    if ((isTv || isAnime) && parts[4] && parts[5]) {
                        season = parseInt(parts[4], 10) || 1;
                        episode = parseInt(parts[5], 10) || 1;
                    }
                } else if (action === 'cast') {
                    showCast = true;
                } else if (action === 'crew') {
                    showCrew = true;
                } else if (['reviews', 'media', 'seasons', 'social', 'characters', 'similar'].includes(action)) {
                    detailsTab = action;
                }
            } else if (path.startsWith('/watch-party/')) {
                const roomId = parts[2];
                if (roomId) {
                    try {
                        const room = await getWatchPartyRoom(roomId);
                        if (window.location.pathname !== syncPath) return;
                        if (room) {
                            watchPartyRoomId = room.id;
                            setWatchPartyHostId(room.host_id);
                            setWatchPartyParams({ season: room.season || 1, episode: room.episode || 1 });
                            if (room.movie_id) {
                                const res = await fetch(`${TMDB_BASE_URL}/movie/${room.movie_id}?api_key=${apiKey}`);
                                if (window.location.pathname !== syncPath) return;
                                const mData = await res.json();
                                if (mData && mData.id) {
                                    movieToSelect = mData;
                                }
                            }
                        }
                    } catch (e) {
                        console.error("Failed to sync watch party from path", e);
                    }
                }
            } else if (path.startsWith('/keyword/')) {
                const keywordIdStr = parts[2];
                const keywordId = parseInt(keywordIdStr, 10);
                if (!isNaN(keywordId)) {
                    category = "Deep Dive";
                    keywordToSelect = { id: keywordId, name: parts[3] ? decodeURIComponent(parts[3]) : `Keyword ${keywordId}` };
                }
            } else if (path.startsWith('/collection/')) {
                const collIdStr = parts[2];
                const collId = parseInt(collIdStr, 10);
                if (!isNaN(collId)) {
                    category = "Deep Dive";
                    collectionIdToSelect = collId;
                }
            } else if (path.startsWith('/country/')) {
                const code = parts[2];
                if (code) {
                    category = "Countries";
                    countryToSelect = { code, name: parts[3] ? decodeURIComponent(parts[3]) : code };
                }
            } else if (path.startsWith('/custom-collection/')) {
                const key = parts[2];
                if (key) {
                    category = "Collection";
                    customCollectionKey = key;
                }
            } else if (path.startsWith('/search/')) {
                category = "All";
                const query = parts[2];
                if (query) {
                    searchQueryToSelect = decodeURIComponent(query);
                }
            } else if (path.startsWith('/studio/')) {
                const studioIdStr = parts[2];
                const studioId = parseInt(studioIdStr, 10);
                const studioNameStr = parts[3];
                if (!isNaN(studioId)) {
                    studioIdToSelect = studioId === 0 ? null : studioId;
                }
                if (studioNameStr) {
                    studioNameToSelect = decodeURIComponent(studioNameStr);
                }
            }

            if (window.location.pathname !== syncPath) return;

            setSelectedCategory(category);
            setSelectedMovie(movieToSelect);
            setActiveWatchPartyRoom(watchPartyRoomId);
            setActiveKeyword(keywordToSelect);
            setTmdbCollectionId(collectionIdToSelect);
            setActiveCountry(countryToSelect);
            setCurrentCollection(customCollectionKey);
            setSelectedPersonId(personIdToSelect);
            setSelectedMangaId(mangaIdToSelect);
            setActiveMangaChapterId(mangaChapterIdToSelect);
            setSelectedDramaSlug(dramaSlugToSelect);
            setSelectedCharacterId(characterIdToSelect);
            setSelectedStudioId(studioIdToSelect);
            setSelectedStudioName(studioNameToSelect);

            if (!personIdToSelect) {
                setSelectedPersonName(null);
                setIsPersonAniListStaff(false);
            }



            setActiveDetailsTab(detailsTab);
            setShowDetailsCast(showCast);
            setShowDetailsCrew(showCrew);
            setIsWatching(watching);
            setWatchSeason(season);
            setWatchEpisode(episode);
            setSearchQuery(searchQueryToSelect);
            setSearchInput(searchQueryToSelect);
        } catch (error) {
            console.error("Error in syncStateFromPath:", error);
        } finally {
            // Keep isSyncingPath active across the full React commit cycle to prevent
            // the state→URL effect from firing before all state updates settle.
            setTimeout(() => {
                isSyncingPath.current = false;
            }, 100);
        }
    }, [apiKey]);

    const handlePopState = useCallback(() => {
        isPopStateNavigating.current = true;
        setIsNavigatingBack(true);
        setTimeout(() => setIsNavigatingBack(false), 350);

        if (isWatchingRef.current) {
            setIsWatching(false);
        } else if (selectedCharacterIdRef.current) {
            setSelectedCharacterId(null);
        } else if (selectedPersonIdRef.current) {
            setSelectedPersonId(null);
            setSelectedPersonName(null);
            setIsPersonAniListStaff(false);
        } else if (selectedMovieRef.current) {
            setSelectedMovie(null);
            setShowDetailsCast(false);
            setShowDetailsCrew(false);
            setActiveDetailsTab("overview");
        } else if (tmdbCollectionIdRef.current) {
            setTmdbCollectionId(null);
        } else if (selectedStudioIdRef.current || selectedStudioNameRef.current) {
            setSelectedStudioId(null);
            setSelectedStudioName(null);
        } else if (activeMangaChapterIdRef.current) {
            setActiveMangaChapterId(null);
        } else if (selectedMangaIdRef.current) {
            setSelectedMangaId(null);
        } else if (selectedDramaSlugRef.current) {
            setSelectedDramaSlug(null);
        } else {
            syncStateFromPath();
        }

        setTimeout(() => {
            isPopStateNavigating.current = false;
        }, 100);
    }, [syncStateFromPath]);

    useEffect(() => {
        if (isAuthenticated) {
            syncStateFromPath();
            window.addEventListener('popstate', handlePopState);
            return () => window.removeEventListener('popstate', handlePopState);
        }
    }, [isAuthenticated, syncStateFromPath, handlePopState]);

    // Synchronous URL sync: aligns pathname with app state on render commit.
    useEffect(() => {
        if (authChecking || !isAuthenticated) return;
        if (isPopStateNavigating.current || isSyncingPath.current) return;

        let newPath = '/';
        if (activeWatchPartyRoom) {
            newPath = `/watch-party/${activeWatchPartyRoom}`;
        } else if (selectedCharacterId) {
            newPath = `/character/${selectedCharacterId}`;
        } else if (selectedPersonId) {
            newPath = `/person/${selectedPersonId}`;
        } else if (selectedMovie) {
            const isAnime = !!((selectedMovie as any).isAnimeDirect || (selectedMovie.genres?.some((g: any) => g.id === 16) && (selectedMovie.original_language === 'ja' || (selectedMovie as any).original_language === 'ja')));
            const type = isAnime ? 'anime' : (selectedMovie.media_type === 'tv' || (!selectedMovie.release_date && selectedMovie.first_air_date) ? 'tv' : 'movie');
            if (isWatching) {
                if (type === 'anime') {
                    newPath = `/anime/${selectedMovie.id}/watch/${watchSeason}/${watchEpisode}`;
                } else if (type === 'tv') {
                    newPath = `/tv/${selectedMovie.id}/watch/${watchSeason}/${watchEpisode}`;
                } else {
                    newPath = `/movie/${selectedMovie.id}/watch`;
                }
            } else if (showDetailsCast) {
                newPath = `/${type}/${selectedMovie.id}/cast`;
            } else if (showDetailsCrew) {
                newPath = `/${type}/${selectedMovie.id}/crew`;
            } else if (activeDetailsTab !== 'overview') {
                newPath = `/${type}/${selectedMovie.id}/${activeDetailsTab}`;
            } else {
                newPath = `/${type}/${selectedMovie.id}`;
            }
        } else if (searchQuery) {
            newPath = `/search/${encodeURIComponent(searchQuery)}`;
        } else if (selectedCategory === 'LiveTV') {
            newPath = '/live-tv';
        } else if (selectedCategory === 'Awards') {
            newPath = '/browse/awards';
        } else if (selectedCategory === 'Anime') {
            newPath = '/anime';
        } else if (selectedCategory === 'AnimeCommunity') {
            newPath = '/browse/anime-forum';
        } else if (selectedCategory === 'Family') {
            newPath = '/browse/family';
        } else if (selectedCategory === 'TV Shows') {
            newPath = '/browse/tv-shows';
        } else if (selectedCategory === 'Coming') {
            newPath = '/browse/coming';
        } else if (selectedCategory === 'Categories') {
            newPath = '/browse/categories';
        } else if (selectedCategory === 'Franchise') {
            newPath = '/browse/franchise';
        } else if (selectedCategory === 'Watchlist') {
            newPath = '/library/watchlist';
        } else if (selectedCategory === 'Favorites') {
            newPath = '/library/favorites';
        } else if (selectedCategory === 'History') {
            newPath = '/library/history';
        } else if (selectedCategory === 'Deep Dive' && activeKeyword) {
            newPath = `/keyword/${activeKeyword.id}/${encodeURIComponent(activeKeyword.name)}`;
        } else if (tmdbCollectionId) {
            newPath = `/collection/${tmdbCollectionId}`;
        } else if (selectedCategory === 'Countries' && activeCountry) {
            newPath = `/country/${activeCountry.code}/${encodeURIComponent(activeCountry.name)}`;
        } else if (selectedCategory === 'Manga') {
            if (selectedMangaId) {
                if (activeMangaChapterId) {
                    newPath = `/manga/${selectedMangaId}/chapter/${activeMangaChapterId}`;
                } else {
                    newPath = `/manga/${selectedMangaId}`;
                }
            } else {
                newPath = '/manga';
            }
        } else if (selectedCategory === 'Novels') {
            if (!window.location.pathname.startsWith('/novel')) {
                newPath = '/novels';
            } else {
                newPath = window.location.pathname;
            }
        } else if (selectedCategory === 'Dramas') {
            if (selectedDramaSlug) {
                newPath = `/drama/${selectedDramaSlug}`;
            } else {
                newPath = '/browse/dramas';
            }
        } else if (selectedCategory === 'Collection' && currentCollection) {
            newPath = `/custom-collection/${currentCollection}`;
        }

        if (window.location.pathname !== newPath) {
            history.pushState(null, '', newPath);
        }
    }, [selectedCategory, selectedMovie, selectedPersonId, selectedCharacterId, activeWatchPartyRoom, activeKeyword, tmdbCollectionId, activeCountry, currentCollection, isWatching, watchSeason, watchEpisode, showDetailsCast, showDetailsCrew, activeDetailsTab, selectedMangaId, activeMangaChapterId, selectedDramaSlug, searchQuery]);


    // Dedicated effect to dynamically update document.title based on the active route/state
    useEffect(() => {
        if (authChecking || !isAuthenticated) return;

        let pageTitle = 'MovieVerse AI';
        if (activeWatchPartyRoom) {
            pageTitle = `Watch Party - MovieVerse AI`;
        } else if (selectedPersonId) {
            pageTitle = `Person Details - MovieVerse AI`;
        } else if (selectedMovie) {
            const name = selectedMovie.title || selectedMovie.name || 'Movie';
            if (isWatching) {
                const type = selectedMovie.media_type === 'tv' || (!selectedMovie.release_date && selectedMovie.first_air_date) ? 'tv' : 'movie';
                if (type === 'tv') {
                    pageTitle = `Watching ${name} S${watchSeason}E${watchEpisode} - MovieVerse AI`;
                } else {
                    pageTitle = `Watching ${name} - MovieVerse AI`;
                }
            } else if (showDetailsCast) {
                pageTitle = `Cast of ${name} - MovieVerse AI`;
            } else if (showDetailsCrew) {
                pageTitle = `Crew of ${name} - MovieVerse AI`;
            } else if (activeDetailsTab !== 'overview') {
                pageTitle = `${activeDetailsTab.charAt(0).toUpperCase() + activeDetailsTab.slice(1)} - ${name} - MovieVerse AI`;
            } else {
                pageTitle = `${name} - MovieVerse AI`;
            }
        } else if (selectedCategory === 'Explore') {
            pageTitle = 'Explore - MovieVerse AI';
        } else if (selectedCategory === 'LiveTV') {
            pageTitle = 'Live TV - MovieVerse AI';
        } else if (selectedCategory === 'Awards') {
            pageTitle = 'Awards - MovieVerse AI';
        } else if (selectedCategory === 'Anime') {
            pageTitle = 'Anime - MovieVerse AI';
        } else if (selectedCategory === 'AnimeCommunity') {
            pageTitle = 'Anime Forum - MovieVerse AI';
        } else if (selectedCategory === 'Family') {
            pageTitle = 'Family - MovieVerse AI';
        } else if (selectedCategory === 'TV Shows') {
            pageTitle = 'TV Shows - MovieVerse AI';
        } else if (selectedCategory === 'Coming') {
            pageTitle = 'Coming Soon - MovieVerse AI';
        } else if (selectedCategory === 'Franchise') {
            pageTitle = 'Franchises - MovieVerse AI';
        } else if (selectedCategory === 'Watchlist') {
            pageTitle = 'Watchlist - MovieVerse AI';
        } else if (selectedCategory === 'Favorites') {
            pageTitle = 'Favorites - MovieVerse AI';
        } else if (selectedCategory === 'History') {
            pageTitle = 'History - MovieVerse AI';
        } else if (selectedCategory === 'Deep Dive' && activeKeyword) {
            pageTitle = `Deep Dive: ${activeKeyword.name} - MovieVerse AI`;
        } else if (selectedCategory === 'Deep Dive' && tmdbCollectionId) {
            pageTitle = `Collection - MovieVerse AI`;
        } else if (selectedCategory === 'Countries' && activeCountry) {
            pageTitle = `Country: ${activeCountry.name} - MovieVerse AI`;
        } else if (selectedCategory === 'Manga') {
            pageTitle = 'Manga - MovieVerse AI';
        } else if (selectedCategory === 'Dramas') {
            pageTitle = 'Dramas - MovieVerse AI';
        } else if (selectedCategory === 'Collection' && currentCollection) {
            pageTitle = `Collection: ${currentCollection} - MovieVerse AI`;
        } else if (searchQuery) {
            pageTitle = `Search: "${searchQuery}" - MovieVerse AI`;
        } else if (selectedCategory === 'All') {
            pageTitle = 'Home - MovieVerse AI';
        }

        document.title = pageTitle;
    }, [authChecking, isAuthenticated, selectedCategory, selectedMovie, selectedPersonId, activeWatchPartyRoom, activeKeyword, tmdbCollectionId, activeCountry, currentCollection, isWatching, watchSeason, watchEpisode, showDetailsCast, showDetailsCrew, activeDetailsTab, selectedMangaId, activeMangaChapterId, selectedDramaSlug, searchQuery]);


    // Load recommendations based on watch history
    useEffect(() => {
        const fetchRecommendations = async () => {
            if (watched.length > 0 && apiKey && isAuthenticated) {
                const baseMovie = watched[0];
                setRecBaseMovie(baseMovie);
                try {
                    const res = await fetch(`${TMDB_BASE_URL}/movie/${baseMovie.id}/recommendations?api_key=${apiKey}`);
                    const data = await res.json();
                    setRecommendations(data.results?.slice(0, 12) || []);
                } catch (e) {
                    console.error("Failed to load recommendations: ", e);
                }
            }
        };
        fetchRecommendations();
    }, [watched, apiKey, isAuthenticated]);

    // Load top movies and shows for homepage ranking
    useEffect(() => {
        const fetchRankings = async () => {
            if (apiKey && isAuthenticated) {
                try {
                    const [moviesRes, showsRes] = await Promise.all([
                        fetch(`${TMDB_BASE_URL}/trending/movie/day?api_key=${apiKey}`).then(r => r.json()),
                        fetch(`${TMDB_BASE_URL}/trending/tv/day?api_key=${apiKey}`).then(r => r.json())
                    ]);
                    setTopMovies(moviesRes.results?.slice(0, 10) || []);
                    setTopShows(showsRes.results?.slice(0, 10).map((s: any) => ({ ...s, media_type: 'tv', title: s.name })) || []);
                } catch (e) {
                    console.error("Failed to load rankings: ", e);
                }
            }
        };
        fetchRankings();
    }, [apiKey, isAuthenticated]);

    // Fetch popular OTT platforms for the homepage
    useEffect(() => {
        const fetchPlatforms = async () => {
            if (!apiKey || !isAuthenticated) return;
            setLoadingPlatforms(true);
            try {
                const reg = appRegion || 'US';
                const res = await fetch(`${TMDB_BASE_URL}/watch/providers/movie?api_key=${apiKey}&watch_region=${reg}`);
                if (!res.ok) throw new Error(`Status ${res.status}`);
                const data = await res.json();
                const results = data.results || [];

                const seenNames = new Set<string>();
                const combinedProviders: any[] = [];

                for (const provider of results) {
                    const providerId = provider.provider_id;
                    const providerName = provider.provider_name;
                    if (!providerName || !providerId) continue;

                    const lowerName = providerName.toLowerCase();
                    // Skip sub-channels, add-ons, and stores to keep it premium
                    if (
                        lowerName.includes('channel') ||
                        lowerName.includes('on prime') ||
                        lowerName.includes('on apple') ||
                        lowerName.includes('add-on') ||
                        lowerName.includes('addon') ||
                        lowerName.includes('via') ||
                        lowerName.includes('subscription') ||
                        lowerName.includes('store') ||
                        lowerName.includes('freevee')
                    ) {
                        continue;
                    }

                    // Normalize names to group duplicates
                    let normName = lowerName
                        .replace('plus', '')
                        .replace('+', '')
                        .replace('amazon video', 'prime video')
                        .replace('amazon prime video', 'prime video')
                        .trim()
                        .replace(/\s+/g, '');

                    if (seenNames.has(normName)) {
                        continue;
                    }

                    seenNames.add(normName);

                    combinedProviders.push({
                        provider_id: providerId,
                        provider_name: providerName,
                        normName: normName,
                        logo_path: provider.logo_path ? `https://image.tmdb.org/t/p/original${provider.logo_path}` : "",
                        regions: [reg]
                    });
                }

                // Sort so popular platforms are displayed first
                combinedProviders.sort((a: any, b: any) => {
                    const aPri = [8, 337, 119, 384, 350, 15].indexOf(a.provider_id);
                    const bPri = [8, 337, 119, 384, 350, 15].indexOf(b.provider_id);
                    if (aPri !== -1 && bPri !== -1) return aPri - bPri;
                    if (aPri !== -1) return -1;
                    if (bPri !== -1) return 1;
                    return 0;
                });

                setOttPlatforms(combinedProviders);
            } catch (e) {
                console.error("Failed to load platforms:", e);
            } finally {
                setLoadingPlatforms(false);
            }
        };
        fetchPlatforms();
    }, [apiKey, appRegion, isAuthenticated]);

    const isCategoriesLoading = useRef(false);
    const isCategoryRowsLoading = useRef(false);

    const loadMoreCategories = useCallback(() => {
        setActiveCategories(prev => {
            const nextIndex = prev.length;
            const batchSize = 3;
            const newBatch: any[] = [];

            for (let i = 0; i < batchSize; i++) {
                const idx = nextIndex + i;
                if (idx < PREDEFINED_CATEGORIES.length) {
                    newBatch.push(PREDEFINED_CATEGORIES[idx]);
                } else {
                    const dynamicIdx = idx - PREDEFINED_CATEGORIES.length;
                    if (dynamicIdx < DYNAMIC_YEARS.length) {
                        const year = DYNAMIC_YEARS[dynamicIdx];
                        newBatch.push({
                            id: `dynamic_year_${year}`,
                            title: `Best of ${year}`,
                            type: 'row',
                            endpoint: `${TMDB_BASE_URL}/discover/movie?primary_release_year=${year}&sort_by=popularity.desc`
                        });
                    } else if (dynamicIdx < DYNAMIC_YEARS.length + DYNAMIC_GENRES.length) {
                        const genreObj = DYNAMIC_GENRES[dynamicIdx - DYNAMIC_YEARS.length];
                        let endpoint = "";
                        if (genreObj.genres) {
                            endpoint = `${TMDB_BASE_URL}/discover/movie?with_genres=${genreObj.genres}&sort_by=popularity.desc`;
                        } else if (genreObj.params) {
                            const queryParams = new URLSearchParams();
                            Object.entries(genreObj.params).forEach(([k, v]) => queryParams.append(k, v));
                            const base = genreObj.type === 'tv' ? 'tv' : 'movie';
                            endpoint = `${TMDB_BASE_URL}/discover/${base}?${queryParams.toString()}`;
                        }
                        newBatch.push({
                            id: `dynamic_genre_${genreObj.name.replace(/\s+/g, '_')}`,
                            title: genreObj.name,
                            type: 'row',
                            mediaType: genreObj.type,
                            endpoint: endpoint
                        });
                    } else {
                        const combIdx = dynamicIdx - DYNAMIC_YEARS.length - DYNAMIC_GENRES.length;
                        const yearIdx = Math.floor(combIdx / DYNAMIC_GENRES.length) % DYNAMIC_YEARS.length;
                        const genreIdx = combIdx % DYNAMIC_GENRES.length;
                        const year = DYNAMIC_YEARS[yearIdx];
                        const genreObj = DYNAMIC_GENRES[genreIdx];

                        let endpoint = "";
                        if (genreObj.genres) {
                            endpoint = `${TMDB_BASE_URL}/discover/movie?with_genres=${genreObj.genres}&primary_release_year=${year}&sort_by=popularity.desc`;
                        } else if (genreObj.params) {
                            const queryParams = new URLSearchParams();
                            Object.entries(genreObj.params).forEach(([k, v]) => queryParams.append(k, v));
                            const yearParamKey = genreObj.type === 'tv' ? 'first_air_date_year' : 'primary_release_year';
                            queryParams.append(yearParamKey, year.toString());
                            const base = genreObj.type === 'tv' ? 'tv' : 'movie';
                            endpoint = `${TMDB_BASE_URL}/discover/${base}?${queryParams.toString()}`;
                        }

                        newBatch.push({
                            id: `dynamic_combined_${year}_${genreObj.name.replace(/\s+/g, '_')}`,
                            title: `${genreObj.name} of ${year}`,
                            type: 'row',
                            mediaType: genreObj.type,
                            endpoint: endpoint
                        });
                    }
                }
            }
            return [...prev, ...newBatch];
        });
    }, []);

    // Infinite scroll listener for categories is now combined and defined below loadMoreCategoryRows

    const abortControllerRef = useRef<AbortController | null>(null);
    const isExclusive = true;
    const accentText = "text-red-600";
    const accentBg = "bg-red-600";
    const accentBgLow = "bg-red-600/20";

    const hasHeroBanner = !!(
        (!searchQuery && featuredMovie && !["People", "Coming", "Collections", "Genres", "Franchise", "LiveTV", "Anime", "AnimeCommunity", "Manga", "Deep Dive", "Watchlist", "Favorites", "History"].includes(selectedCategory)) ||
        (selectedCategory === "Franchise" && franchiseList.length > 0) ||
        (!searchQuery && (selectedCategory === "Anime" || selectedCategory === "AnimeCommunity" || selectedCategory === "Manga" || selectedCategory === "LiveTV" || selectedCategory === "Dramas" || selectedCategory === "Novels"))
    );

    const matchingCollections = searchQuery
        ? PREDEFINED_CATEGORIES.filter(cat =>
            cat.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
        )
        : [];

    // Shortcut Handler
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const isTyping = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

            if (e.key === 'Escape') {
                if (isWatching && !isTV) {
                    // Ignore Escape key to prevent closing the movie player on laptops/desktops
                    return;
                }
                if (isComparisonOpen) return setIsComparisonOpen(false);
                if (selectedCharacterId) return setSelectedCharacterId(null);
                if (selectedPersonId) return setSelectedPersonId(null);
                if (isSettingsOpen) return setIsSettingsOpen(false);
                if (isNotificationOpen) return setIsNotificationOpen(false);
                if (selectedMovie) return setSelectedMovie(null);
                if (tmdbCollectionId) return setTmdbCollectionId(null);
            }

            if (isTyping) return;

            if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                setIsSearchOpen(prev => !prev);
            }

            if (e.altKey) {
                switch (e.key.toLowerCase()) {
                    case 'h': resetToHome(); break;
                    case 's': setIsSettingsOpen(true); break;
                    case 'w': resetFilters(); setSelectedCategory("Watchlist"); break;
                    case 'e': resetFilters(); setSelectedCategory("Anime"); break;
                    case 't': resetFilters(); setSelectedCategory("LiveTV"); break;
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isComparisonOpen, selectedPersonId, selectedCharacterId, isSettingsOpen, isNotificationOpen, selectedMovie, isWatching, isTV]);

    const resetAuthState = useCallback(() => {
        loadedUserIdRef.current = null;
        localStorage.removeItem('movieverse_auth');
        setIsAuthenticated(false);
        setCurrentUserId('');
        setIsCloudSync(false);
        setDataLoaded(false);
        setIsSettingsOpen(false);
        setWatchlist([]);
        setFavorites([]);
        setWatched([]);
        setHasUnread(false);
        setLastNotificationId(null);
        setUserProfile({ name: "Guest", age: "", genres: [], enableHistory: true });
        setSearchHistory([]);
        setMaturityRating('NC-17');
        setAppRegion('US');
    }, []);

    const resetFilters = () => {
        setIsSearchOpen(false);
        setSearchQuery("");
        setSearchInput("");
        setFranchiseSearchQuery("");
        setActiveFranchiseCategory("All");
        setCurrentCollection(null);
        setTmdbCollectionId(null);
        setActiveKeyword(null);
        setActiveCountry(null);
        setIsNavigatingBack(false);
        setSelectedMovie(null);
        setIsWatching(false);
        setSelectedPersonId(null);
        setSelectedPersonName(null);
        setIsPersonAniListStaff(false);
        setSelectedStudioId(null);
        setSelectedStudioName(null);
        setSelectedCharacterId(null);
        setSelectedMangaId(null);
        setActiveMangaChapterId(null);
        setSelectedDramaSlug(null);
        setActiveWatchPartyRoom(null);
        setActiveOtt(null);
        setActiveProvider(null);
    };

    const resetToHome = () => {
        resetFilters();
        setSelectedCategory("All");
        setSortOption("popularity.desc");
        setFilterPeriod("all");
        setSelectedRegion("Global");
        setSelectedLanguage("All");
    };

    const handleBrowseEnter = () => {
        setIsBrowseOpen(true);
    };

    const handleBrowseLeave = () => {
        setIsBrowseOpen(false);
    };

    const handleBrowseAction = (action: () => void) => {
        action();
        setIsBrowseOpen(false);
    };

    useEffect(() => {
        let authListener: any = null;
        const initApp = async () => {
            try {
                setApiKey(getTmdbKey());
                const savedHistory = localStorage.getItem('movieverse_search_history');
                if (savedHistory) setSearchHistory(JSON.parse(savedHistory));
                const loadLocalState = () => {
                    const savedWatchlist = localStorage.getItem('movieverse_watchlist');
                    if (savedWatchlist) setWatchlist(JSON.parse(savedWatchlist));
                    const savedFavs = localStorage.getItem('movieverse_favorites');
                    if (savedFavs) setFavorites(JSON.parse(savedFavs));
                    const savedWatched = localStorage.getItem('movieverse_watched');
                    if (savedWatched) setWatched(JSON.parse(savedWatched));
                    const savedProfile = localStorage.getItem('movieverse_profile');
                    if (savedProfile) setUserProfile(JSON.parse(savedProfile));
                    setDataLoaded(true);
                };
                const handleSessionFound = async (session: any) => {
                    if (loadedUserIdRef.current === session.user.id) return;
                    loadedUserIdRef.current = session.user.id;
                    setIsAuthenticated(true);
                    setCurrentUserId(session.user.id);

                    // Clean up OAuth hash fragment from URL after successful auth
                    if (window.location.hash && (window.location.hash.includes('access_token=') || window.location.hash.includes('token_type='))) {
                        // Remove the OAuth hash fragment, keep the current pathname
                        history.replaceState(null, '', window.location.pathname);
                    }

                    try {
                        const cloudData = await fetchUserData();
                        let profileToSet = { name: "Guest", age: "", genres: [], enableHistory: true } as UserProfile;
                        if (cloudData) {
                            setWatchlist(cloudData.watchlist);
                            setFavorites(cloudData.favorites);
                            setWatched(cloudData.watched);
                            setSearchHistory(cloudData.searchHistory || []);
                            if (cloudData.profile) {
                                profileToSet = cloudData.profile;
                                if (profileToSet.maturityRating) setMaturityRating(profileToSet.maturityRating);
                                if (profileToSet.region) setAppRegion(profileToSet.region);
                            }
                            if (cloudData.settings) {
                                if (cloudData.settings.tmdbKey && !getTmdbKey()) {
                                    setApiKey(cloudData.settings.tmdbKey);
                                    localStorage.setItem('movieverse_tmdb_key', cloudData.settings.tmdbKey);
                                }
                            }
                            setIsCloudSync(true);

                            const meta = session.user.user_metadata;
                            if (meta) {
                                if (profileToSet.name === "Guest" || !profileToSet.name) {
                                    profileToSet.name = meta.full_name || meta.name || profileToSet.name;
                                }
                                if (!profileToSet.avatar) {
                                    profileToSet.avatar = meta.avatar_url || meta.picture;
                                }
                            }
                            setUserProfile(profileToSet);
                        } else {
                            console.warn("Failed to retrieve user data from cloud (cloudData was null). Falling back to local storage and disabling cloud sync to prevent data overwrite.");
                            loadLocalState();
                            setIsCloudSync(false);
                        }
                    } catch (err) {
                        console.error("Cloud fetch error", err);
                        loadLocalState();
                        setIsCloudSync(false);
                    }
                    setDataLoaded(true);
                    setAuthChecking(false);
                };
                const supabase = getSupabase();
                if (supabase) {
                    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
                        if (session) {
                            handleSessionFound(session);
                        } else if (event === 'SIGNED_OUT') {
                            resetAuthState();
                            setAuthChecking(false);
                        }
                    });
                    authListener = subscription;
                    // Check if we're in an OAuth callback — the hash contains access_token
                    // With pathname routing, Supabase OAuth tokens arrive in the hash fragment
                    // while the app routes live in the pathname — no conflict.
                    const isOAuthCallback = window.location.hash.includes('access_token=');

                    try {
                        const { data: { session } } = await supabase.auth.getSession();
                        if (session) {
                            handleSessionFound(session);
                        } else if (isOAuthCallback) {
                            // OAuth callback: Supabase's onAuthStateChange will fire shortly
                            // with the session parsed from the hash fragment.
                            // Keep authChecking = true so we show the loader, not the login page.
                            setTimeout(() => {
                                setAuthChecking(prev => prev ? false : prev);
                            }, 8000);
                        } else {
                            const localAuth = localStorage.getItem('movieverse_auth');
                            if (localAuth) {
                                loadLocalState();
                                setIsAuthenticated(true);
                            }
                            setAuthChecking(false);
                        }
                    } catch (supaError) {
                        const localAuth = localStorage.getItem('movieverse_auth');
                        if (localAuth) {
                            loadLocalState();
                            setIsAuthenticated(true);
                        }
                        setAuthChecking(false);
                    }

                    // Daily Keep-Alive Ping for Supabase
                    const lastPing = localStorage.getItem('movieverse_supabase_ping');
                    const todayStr = new Date().toDateString();
                    if (lastPing !== todayStr) {
                        supabase.from('user_data').select('id').limit(1).then(({ error }) => {
                            if (!error) localStorage.setItem('movieverse_supabase_ping', todayStr);
                        });
                    }
                } else {
                    const localAuth = localStorage.getItem('movieverse_auth');
                    if (localAuth) {
                        loadLocalState();
                        setIsAuthenticated(true);
                    }
                    setAuthChecking(false);
                }
                const params = new URLSearchParams(window.location.search);
                const movieId = params.get('movie');
                if (movieId && getTmdbKey()) {
                    fetch(`${TMDB_BASE_URL}/movie/${movieId}?api_key=${getTmdbKey()}`).then(res => res.ok ? res.json() : null).then(data => { if (data?.id) setSelectedMovie(data); });
                }
            } catch (criticalError) {
                setAuthChecking(false);
            }
        };
        initApp();
        return () => { if (authListener) authListener.unsubscribe(); };
    }, [resetAuthState]);



    useEffect(() => {
        if (isCloudSync && isAuthenticated && dataLoaded) {
            const timeoutId = setTimeout(() => {
                syncUserData({
                    watchlist, favorites, watched,
                    customLists: {},
                    profile: { ...userProfile, maturityRating, region: appRegion },
                    settings: { tmdbKey: apiKey },
                    searchHistory: searchHistory
                });
            }, 1000);
            return () => clearTimeout(timeoutId);
        }
    }, [watchlist, favorites, watched, userProfile, isCloudSync, isAuthenticated, apiKey, dataLoaded, searchHistory, maturityRating, appRegion]);

    useEffect(() => {
        fetchMovies(1, false);
    }, [selectedCategory, comingFilter, selectedRegion, filterPeriod, selectedLanguage, sortOption, activeCountry, activeKeyword, tmdbCollectionId, userProfile.age]);

    const checkUnreadNotifications = async () => {
        try {
            const notifs = await getNotifications();
            setHasUnread(notifs.some(n => !n.read));
            const latest = notifs[0];
            if (latest && !latest.read) {
                if (lastNotificationId && latest.id !== lastNotificationId) triggerSystemNotification(latest.title, latest.message);
                if (lastNotificationId !== latest.id) setLastNotificationId(latest.id);
            }
        } catch (e) { }
    };

    useEffect(() => {
        if (isAuthenticated) {
            checkUnreadNotifications();
            const interval = setInterval(checkUnreadNotifications, 60000);
            return () => clearInterval(interval);
        }
    }, [isAuthenticated, lastNotificationId]);

    // Effect to fetch logo for featuredMovie
    useEffect(() => {
        if (featuredMovie && apiKey) {
            setFeaturedLogo(null);
            const type = featuredMovie.media_type === 'tv' ? 'tv' : 'movie';
            fetch(`${TMDB_BASE_URL}/${type}/${featuredMovie.id}/images?api_key=${apiKey}`)
                .then(res => res.json())
                .then(data => {
                    const logo = data.logos?.find((l: any) => l.iso_639_1 === 'en') || data.logos?.[0];
                    if (logo) setFeaturedLogo(logo.file_path);
                })
                .catch(() => { });
        }
    }, [featuredMovie?.id, apiKey]);

    const handleLogin = (profileData?: UserProfile) => {
        localStorage.setItem('movieverse_auth', 'true');
        if (profileData) {
            setUserProfile(profileData);
            localStorage.setItem('movieverse_profile', JSON.stringify(profileData));
        }
        setIsAuthenticated(true);
    };

    const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = () => {
        setIsLogoutConfirmOpen(true);
    };

    const confirmLogout = async () => {
        setIsLoggingOut(true);
        try {
            await signOut();
            await new Promise((resolve) => setTimeout(resolve, 800));
        } catch (e) {
        } finally {
            resetAuthState();
            window.location.reload();
        }
    };

    const saveSettings = (newTmdb: string) => {
        if (!newTmdb) {
            localStorage.removeItem('movieverse_tmdb_key');
            setApiKey(getTmdbKey());
        } else {
            setApiKey(newTmdb);
            localStorage.setItem('movieverse_tmdb_key', newTmdb);
        }
    };

    useEffect(() => {
        if (userProfile && userProfile.name !== "Guest") {
            localStorage.setItem('movieverse_profile', JSON.stringify(userProfile));
        }
    }, [userProfile]);

    const addToSearchHistory = (query: string) => {
        if (!query.trim() || userProfile.enableHistory === false) return;
        const newHistory = [query, ...searchHistory.filter(h => h !== query)].slice(0, 10);
        setSearchHistory(newHistory);
        localStorage.setItem('movieverse_search_history', JSON.stringify(newHistory));
    };

    const handleClearSearchHistory = () => {
        setSearchHistory([]);
        localStorage.removeItem('movieverse_search_history');
    };

    const handleRemoveSearchHistoryItem = (itemToRemove: string) => {
        const updated = searchHistory.filter(h => h !== itemToRemove);
        setSearchHistory(updated);
        localStorage.setItem('movieverse_search_history', JSON.stringify(updated));
    };

    // Debounce dynamic search history logging
    useEffect(() => {
        const query = searchQuery.trim();
        if (!query || query.length < 2) return;
        const timeoutId = setTimeout(() => {
            addToSearchHistory(query);
        }, 2000);
        return () => clearTimeout(timeoutId);
    }, [searchQuery]);

    // Calculate missed sequels and next seasons from user's watch history
    useEffect(() => {
        if (!apiKey || watched.length === 0) {
            setMissedSequels([]);
            return;
        }

        const loadMissedSequels = async () => {
            setLoadingMissedSequels(true);
            try {
                const list: Movie[] = [];
                const seenIds = new Set<number>();

                // 1. Scan TV shows recently watched for new seasons
                const watchedTvShows = watched.filter(m => m.name && !m.title);
                for (const show of watchedTvShows.slice(0, 5)) {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/tv/${show.id}?api_key=${apiKey}`);
                        const details = await res.json();
                        if (details && details.seasons) {
                            const lastWatchedSeason = show.last_watched_data?.season || 1;
                            const nextSeason = details.seasons.find((s: any) => s.season_number === lastWatchedSeason + 1);
                            if (nextSeason && nextSeason.air_date && new Date(nextSeason.air_date) < new Date()) {
                                if (!seenIds.has(show.id)) {
                                    seenIds.add(show.id);
                                    list.push({
                                        ...show,
                                        title: show.name || show.title,
                                        customRecommendationLabel: `Next Season: ${nextSeason.name}`
                                    });
                                }
                            }
                        }
                    } catch (_) { }
                }

                // 2. Scan Movies recently watched for sequels in collections
                const watchedMovies = watched.filter(m => m.title && !m.name);
                for (const movie of watchedMovies.slice(0, 5)) {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/movie/${movie.id}?api_key=${apiKey}`);
                        const details = await res.json();
                        if (details && details.belongs_to_collection) {
                            const colId = details.belongs_to_collection.id;
                            const colRes = await fetch(`${TMDB_BASE_URL}/collection/${colId}?api_key=${apiKey}`);
                            const colDetails = await colRes.json();
                            if (colDetails && colDetails.parts) {
                                const parts = colDetails.parts.sort((a: any, b: any) => {
                                    return new Date(a.release_date).getTime() - new Date(b.release_date).getTime();
                                });
                                const watchedIndex = parts.findIndex((p: any) => p.id === movie.id);
                                if (watchedIndex !== -1) {
                                    for (let i = watchedIndex + 1; i < parts.length; i++) {
                                        const nextPart = parts[i];
                                        const alreadyWatched = watched.some(w => w.id === nextPart.id);
                                        if (!alreadyWatched && nextPart.release_date && new Date(nextPart.release_date) < new Date()) {
                                            if (!seenIds.has(nextPart.id)) {
                                                seenIds.add(nextPart.id);
                                                list.push({
                                                    ...nextPart,
                                                    customRecommendationLabel: `Sequel to ${movie.title}`
                                                });
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    } catch (_) { }
                }

                setMissedSequels(list);
            } catch (error) {
                console.error("Failed to load missed sequels:", error);
            } finally {
                setLoadingMissedSequels(false);
            }
        };

        const timer = setTimeout(loadMissedSequels, 1500);
        return () => clearTimeout(timer);
    }, [watched, apiKey]);

    const toggleList = (list: Movie[], setList: (l: Movie[]) => void, key: string, movie: Movie) => {
        const exists = list.some(m => m.id === movie.id);
        const newList = exists ? list.filter(m => m.id !== movie.id) : [...list, movie];
        setList(newList);
        localStorage.setItem(key, JSON.stringify(newList));

        // Sync to AniList Planning status if added to watchlist and token is linked (anime only)
        const isMovieAnime = !!((movie as any).isAnimeDirect || ((movie.genre_ids?.includes(16) || movie.genres?.some((g: any) => g.id === 16 || g.name === 'Animation')) && (movie.original_language === 'ja' || (movie as any).original_language === 'ja')));
        if (!exists && key === 'movieverse_watchlist' && userProfile.anilistToken && isMovieAnime) {
            const cachedId = localStorage.getItem(`movieverse_anilist_map_${movie.id}`) || localStorage.getItem(`movieverse_anilist_tmdb_match_${movie.id}`);
            if (cachedId) {
                try {
                    let anilistId: number | null = null;
                    if (cachedId.startsWith('{')) {
                        const parsed = JSON.parse(cachedId);
                        anilistId = parsed.id;
                    } else {
                        anilistId = parseInt(cachedId, 10);
                    }
                    if (anilistId) {
                        syncWatchlistToAniList(anilistId, userProfile.anilistToken);
                    }
                } catch (e) {
                    console.error("Failed to parse cached AniList ID for sync:", e);
                }
            } else {
                const searchTitle = movie.title || movie.name;
                if (searchTitle) {
                    const cleanTitle = searchTitle.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();
                    fetch('https://graphql.anilist.co', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            query: `
                                query ($search: String) {
                                    Media (search: $search, type: ANIME) {
                                        id
                                    }
                                }
                            `,
                            variables: { search: cleanTitle }
                        })
                    })
                        .then(res => res.json())
                        .then(data => {
                            const id = data.data?.Media?.id;
                            if (id) {
                                localStorage.setItem(`movieverse_anilist_map_${movie.id}`, String(id));
                                syncWatchlistToAniList(id, userProfile.anilistToken);
                            }
                        })
                        .catch(err => console.error("Background AniList lookup failed for sync:", err));
                }
            }
        }
    };

    const handleToggleWatched = (movie: Movie) => {
        const exists = watched.some(m => m.id === movie.id);
        if (!exists && userProfile.enableHistory === false) return;
        toggleList(watched, setWatched, 'movieverse_watched', movie);
    };

    const handleProgressUpdate = (movie: Movie, progressData: any) => {
        if (!movie || !progressData || userProfile.enableHistory === false) return;
        const { currentTime, duration, event, season, episode } = progressData;
        if (event !== 'time' && event !== 'pause' && event !== 'play' && event !== 'complete') return;
        if (!duration || duration <= 0) return;
        const progressPercent = Math.min(100, Math.max(0, (currentTime / duration) * 100));
        setWatched(prevWatched => {
            const existingIndex = prevWatched.findIndex(m => m.id === movie.id);
            const existingMovie = existingIndex >= 0 ? prevWatched[existingIndex] : null;
            if (existingMovie && event === 'time' && Math.abs((existingMovie.play_progress || 0) - progressPercent) < 1) {
                return prevWatched;
            }
            const updatedMovie: Movie = {
                ...movie,
                ...existingMovie,
                play_progress: progressPercent,
                last_watched_data: {
                    season: season || existingMovie?.last_watched_data?.season || 1,
                    episode: episode || existingMovie?.last_watched_data?.episode || 1,
                    current_time: currentTime,
                    duration: duration,
                    updated_at: Date.now()
                }
            };
            let newWatched;
            if (existingIndex >= 0) {
                newWatched = [...prevWatched];
                newWatched[existingIndex] = updatedMovie;
            } else {
                newWatched = [updatedMovie, ...prevWatched];
            }
            localStorage.setItem('movieverse_watched', JSON.stringify(newWatched));

            // Direct sync to watch_progress table in Supabase
            if (isCloudSync && isAuthenticated) {
                const mediaType = movie.media_type === 'tv' || movie.first_air_date ? 'tv' : 'movie';
                upsertWatchProgress(
                    movie.id,
                    mediaType,
                    progressPercent,
                    currentTime,
                    duration,
                    season,
                    episode
                );
            }

            return newWatched;
        });
    };

    const handleStartWatchParty = async (movie: Movie, season?: number, episode?: number) => {
        const isTv = movie.media_type === 'tv' || movie.first_air_date;
        const code = await createWatchPartyRoom(movie.id, isTv ? 'tv' : 'movie', season, episode);
        if (code) {
            const supabase = getSupabase();
            let hostId = currentUserId;
            if (supabase && !hostId) {
                const { data: { session } } = await supabase.auth.getSession();
                hostId = session?.user?.id || '';
            }

            setActiveWatchPartyRoom(code);
            setWatchPartyHostId(hostId || null);
            setWatchPartyMovie(movie);
            setWatchPartyParams({ season: season || 1, episode: episode || 1 });
            setWatchPartyCurrentTime(0);
            setWatchPartyForceProgress(undefined);
            setWatchPartyGuestTime(0);
            setWatchPartyPlayerState('play');
            const preferred = localStorage.getItem('movieverse_preferred_provider') || 'vidstuck';
            const prov = PROVIDERS.find(p => p.id === preferred);
            setWatchPartyProviderId(prov && prov.supportsPostMessage ? preferred : 'vidstuck');
            setSelectedMovie(null); // Close Details modal
        }
    };

    const handleJoinWatchParty = async (roomCode: string) => {
        if (!roomCode.trim()) return;
        setWatchPartyIsLoading(true);
        setJoinRoomError('');

        try {
            const room = await getWatchPartyRoom(roomCode);
            if (!room) {
                setJoinRoomError('Room not found! Check code.');
                setWatchPartyIsLoading(false);
                return;
            }

            const type = room.media_type;
            const apiKey = getTmdbKey();
            const res = await fetch(`${TMDB_BASE_URL}/${type}/${room.media_id}?api_key=${apiKey}`);
            if (!res.ok) {
                setJoinRoomError('Failed to fetch movie info.');
                setWatchPartyIsLoading(false);
                return;
            }
            const movieData = await res.json();
            const movie: Movie = {
                ...movieData,
                media_type: type,
                title: movieData.title || movieData.name,
                release_date: movieData.release_date || movieData.first_air_date
            };

            setActiveWatchPartyRoom(room.id);
            setWatchPartyHostId(room.host_id);
            setWatchPartyMovie(movie);
            setWatchPartyParams({ season: room.season || 1, episode: room.episode || 1 });
            setWatchPartyCurrentTime(room.current_time || 0);
            setWatchPartyGuestTime(0);
            if (room.current_time && room.current_time > 0) {
                setWatchPartyForceProgress(room.current_time);
            } else {
                setWatchPartyForceProgress(undefined);
            }
            setWatchPartyPlayerState(room.is_playing === false ? 'pause' : 'play');
            const preferred = localStorage.getItem('movieverse_preferred_provider') || 'vidstuck';
            const prov = PROVIDERS.find(p => p.id === preferred);
            setWatchPartyProviderId(prov && prov.supportsPostMessage ? preferred : 'vidstuck');

            setIsWatchPartyJoinOpen(false);
            setJoinRoomCode('');
            setSelectedMovie(null);
        } catch (err) {
            setJoinRoomError('An error occurred joining the room.');
        } finally {
            setWatchPartyIsLoading(false);
        }
    };

    const handleLeaveWatchParty = async () => {
        if (!activeWatchPartyRoom) return;

        const supabase = getSupabase();
        let hostId = currentUserId;
        if (supabase && !hostId) {
            const { data: { session } } = await supabase.auth.getSession();
            hostId = session?.user?.id || '';
        }

        if (hostId && hostId === watchPartyHostId) {
            await deleteWatchPartyRoom(activeWatchPartyRoom);
        }

        setActiveWatchPartyRoom(null);
        setWatchPartyHostId(null);
        setWatchPartyMovie(null);
        setWatchPartyCurrentTime(0);
        setWatchPartyForceProgress(undefined);
        setWatchPartyGuestTime(0);
        setIsWatchPartyImmersive(false);
    };

    const handleWatchPartySync = useCallback((time: number) => {
        setWatchPartyForceProgress(time);
        setTimeout(() => setWatchPartyForceProgress(undefined), 1000);
    }, []);

    const handleWatchPartyEpisodeChange = useCallback((season: number, episode: number) => {
        setWatchPartyParams({ season, episode });
        setWatchPartyCurrentTime(0);
        setWatchPartyForceProgress(undefined);
        setWatchPartyGuestTime(0);

        if (watchPartyHostId === currentUserId && activeWatchPartyRoom) {
            updateWatchPartyRoom(activeWatchPartyRoom, { season, episode, current_time: 0 });
        }
    }, [watchPartyHostId, currentUserId, activeWatchPartyRoom]);

    const sortMovies = useCallback((moviesList: Movie[], option: string) => {
        if (!moviesList || !option) return moviesList;
        if (option === 'relevance') return moviesList;
        const sorted = [...moviesList];
        switch (option) {
            case "popularity.desc": return sorted.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
            case "revenue.desc": return sorted.sort((a: any, b: any) => (b.revenue || 0) - (a.revenue || 0));
            case "primary_release_date.desc": return sorted.sort((a, b) => new Date(b.release_date || b.first_air_date || "").getTime() - new Date(a.release_date || a.first_air_date || "").getTime());
            case "primary_release_date.asc": return sorted.sort((a, b) => new Date(a.release_date || a.first_air_date || "").getTime() - new Date(b.release_date || b.first_air_date || "").getTime());
            case "vote_average.desc": return sorted.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
            default: return sorted;
        }
    }, []);

    const fetchWithRetry = async (url: string, signal?: AbortSignal, retries = 3, delay = 1500): Promise<Response> => {
        const timeout = 10000;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);
        const combinedSignal = signal || controller.signal;
        try {
            const res = await fetch(url, { signal: combinedSignal });
            clearTimeout(timeoutId);
            if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
            return res;
        } catch (err: any) {
            clearTimeout(timeoutId);
            if (err.name === 'AbortError') {
                if (signal && signal.aborted) throw err;
            }
            if (retries <= 0) throw err;
            await new Promise(r => setTimeout(r, delay));
            return fetchWithRetry(url, signal, retries - 1, delay * 2);
        }
    };

    const fetchMovies = useCallback(async (pageNum: number = 1, isLoadMore = false, overrideQuery?: string) => {
        if (!apiKey) return;
        if (selectedCategory === "Manga" || selectedCategory === "Anime" || selectedCategory === "AnimeCommunity") return;
        setFetchError(false);
        if (["Watchlist", "Favorites", "History"].includes(selectedCategory)) {
            const list = selectedCategory === "Watchlist" ? watchlistRef.current : selectedCategory === "Favorites" ? favoritesRef.current : watchedRef.current;
            setMovies(sortLibraryList(list, librarySort));
            setFeaturedMovie(selectedCategory === "Watchlist" ? list[0] : null);
            setHasMore(false); return;
        }
        if (["LiveTV", "Collections", "Countries"].includes(selectedCategory) && !activeCountry) return;
        if (abortControllerRef.current) abortControllerRef.current.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        if (pageNum === 1) setMovies([]);
        setLoading(true);
        const userAge = parseInt(userProfile.age || "0");
        const isAdult = !isNaN(userAge) && userAge >= 18;
        try {
            let endpoint = "/discover/movie";
            const params = new URLSearchParams({ api_key: apiKey, page: pageNum.toString(), language: "en-US", include_adult: "false" });
            const isStrictFilter = !isAdult || maturityRating !== 'NC-17';
            const isGeneralDiscovery = !activeCountry && !activeKeyword && !tmdbCollectionId && !currentCollection && !["People", "Franchise"].includes(selectedCategory);
            if (isGeneralDiscovery) {
                if (selectedRegion !== "Global") {
                    params.append("region", selectedRegion);
                }
                if (isStrictFilter) {
                    params.append("certification_country", "US");
                    params.append("certification.lte", maturityRating);
                }
            }

            const activeQuery = overrideQuery !== undefined ? overrideQuery : searchQuery;

            if (activeQuery) {
                if (isAiSearchActive) {
                    try {
                        const aiRes = await fetch(`/api/ai-search?query=${encodeURIComponent(activeQuery)}&category=${selectedCategory}`);
                        if (!aiRes.ok) throw new Error("AI search failed");
                        const aiData = await aiRes.json();
                        const titles = aiData.results || [];

                        const promises = titles.map(async (t: string) => {
                            const searchEndpoint = selectedCategory === "People" ? "/search/person" : "/search/multi";
                            const searchParams = new URLSearchParams({
                                api_key: apiKey,
                                query: t,
                                language: "en-US",
                                include_adult: "false"
                            });
                            try {
                                const searchRes = await fetch(`${TMDB_BASE_URL}${searchEndpoint}?${searchParams.toString()}`, { signal: controller.signal });
                                if (searchRes.ok) {
                                    const searchData = await searchRes.json();
                                    return searchData.results?.[0];
                                }
                            } catch (e) {
                                console.warn(`TMDB fetch failed for title ${t}:`, e);
                            }
                            return null;
                        });

                        const results = await Promise.all(promises);
                        const validResults = results.filter((r: any) => r !== null && r !== undefined);
                        setMovies(validResults);
                        setLoading(false);
                        setHasMore(false);
                        return;
                    } catch (err) {
                        console.error("AI Search Mode failed, falling back to standard search:", err);
                    }
                }

                endpoint = selectedCategory === "People" ? "/search/person" : "/search/multi";
                params.delete("certification_country");
                params.delete("certification.lte");
                params.set("query", activeQuery);
            }
            else if (tmdbCollectionId) {
                const res = await fetchWithRetry(`${TMDB_BASE_URL}/collection/${tmdbCollectionId}?api_key=${apiKey}`, controller.signal);
                const data = await res.json();
                const sortedParts = (data.parts || []).sort((a: any, b: any) => new Date(a.release_date || "").getTime() - new Date(b.release_date || "").getTime());
                setMovies(sortedParts);
                setLoading(false); setHasMore(false); return;
            }
            else if (activeKeyword) {
                endpoint = "/discover/movie";
                params.append("with_keywords", activeKeyword.id.toString());
                params.append("sort_by", sortOption);
            }
            else if (currentCollection && DEFAULT_COLLECTIONS[currentCollection]) {
                const colParams = DEFAULT_COLLECTIONS[currentCollection].params;
                Object.keys(colParams).forEach(key => params.append(key, colParams[key]));
                if (selectedRegion === "IN" && !colParams.with_origin_country) params.append("with_origin_country", "IN");
            }
            else if (selectedCategory === "People") {
                endpoint = "/person/popular";
            }
            else if (selectedCategory === "Franchise") {
                const ITEMS_PER_PAGE = 12;
                let finalIds = dynamicFranchiseIds;

                // Step 1: Auto-discover trending collections
                if (pageNum === 1 && (!dynamicFranchiseIds || dynamicFranchiseIds.length === 0)) {
                    try {
                        const trendRes = await fetch(`${TMDB_BASE_URL}/trending/movie/week?api_key=${apiKey}`, { signal: controller.signal });
                        const trendData = await trendRes.json();
                        const trendingMovies = trendData.results || [];

                        const detailsPromises = trendingMovies.slice(0, 20).map((m: any) =>
                            fetch(`${TMDB_BASE_URL}/movie/${m.id}?api_key=${apiKey}`, { signal: controller.signal })
                                .then(r => r.json())
                                .catch(() => null)
                        );
                        const details = await Promise.all(detailsPromises);
                        const discoveredCollectionIds = details
                            .filter((d: any) => d && d.belongs_to_collection && d.belongs_to_collection.id)
                            .map((d: any) => d.belongs_to_collection.id);

                        const combined = Array.from(new Set([...discoveredCollectionIds, ...FRANCHISE_IDS]));
                        setDynamicFranchiseIds(combined);
                        finalIds = combined;
                    } catch (e) {
                        console.error("Error discovering trending collections:", e);
                        setDynamicFranchiseIds(FRANCHISE_IDS);
                        finalIds = FRANCHISE_IDS;
                    }
                } else if (!finalIds || finalIds.length === 0) {
                    finalIds = FRANCHISE_IDS;
                }

                // Step 2: Handle search queries for Franchise collections
                if (franchiseSearchQuery) {
                    try {
                        const searchRes = await fetch(`${TMDB_BASE_URL}/search/collection?api_key=${apiKey}&query=${encodeURIComponent(franchiseSearchQuery)}&page=${pageNum}`, { signal: controller.signal });
                        const searchData = await searchRes.json();
                        const searchResults = searchData.results || [];

                        const promises = searchResults.map((col: any) =>
                            fetch(`${TMDB_BASE_URL}/collection/${col.id}?api_key=${apiKey}`, { signal: controller.signal })
                                .then(r => r.json())
                                .catch(() => null)
                        );
                        const fullCollections = await Promise.all(promises);
                        const valid = fullCollections.filter(d => d && d.id);

                        if (isLoadMore) setFranchiseList(prev => [...prev, ...valid]);
                        else setFranchiseList(valid);

                        setHasMore(pageNum < searchData.total_pages);
                        setLoading(false);
                        return;
                    } catch (e) {
                        console.error("Error searching collections:", e);
                        setFranchiseList([]);
                        setLoading(false);
                        setHasMore(false);
                        return;
                    }
                }

                // Step 3: Load regular / filtered collections
                const start = (pageNum - 1) * ITEMS_PER_PAGE;
                const end = start + ITEMS_PER_PAGE;
                const idsToFetch = finalIds.slice(start, end);

                if (idsToFetch.length === 0) {
                    if (pageNum === 1) setFranchiseList([]);
                    setLoading(false); setHasMore(false); return;
                }

                const promises = idsToFetch.map(id =>
                    fetchWithRetry(`${TMDB_BASE_URL}/collection/${id}?api_key=${apiKey}`, controller.signal)
                        .then(r => r.json())
                        .catch(() => null)
                );
                const data = await Promise.all(promises);
                const valid = data.filter(d => d && d.id);

                if (isLoadMore) setFranchiseList(prev => [...prev, ...valid]);
                else setFranchiseList(valid);

                setHasMore(end < finalIds.length);
                setLoading(false);
                return;
            }
            else if (selectedCategory === "TV Shows") {
                endpoint = "/discover/tv";
                params.append("sort_by", sortOption === 'relevance' ? 'popularity.desc' : sortOption);
                if (selectedLanguage !== "All") params.append("with_original_language", selectedLanguage);
                params.append("vote_count.gte", "50");
            }
            else if (selectedCategory === "Anime") {
                endpoint = "/discover/tv";
                params.set("with_genres", "16");
                params.set("with_original_language", "ja");
                params.append("sort_by", "popularity.desc");
            }
            else if (selectedCategory === "Family") {
                params.append("with_genres", "10751");
                params.append("sort_by", "popularity.desc");
                params.append("vote_count.gte", "25");
            }
            else if (selectedCategory === "Awards") {
                params.set("sort_by", "vote_average.desc");
                params.append("vote_count.gte", "1000");
            }
            else if (activeCountry) {
                params.append("with_origin_country", activeCountry.code);
                params.append("sort_by", "popularity.desc");
            }
            else if (selectedCategory === "India") {
                params.append("with_origin_country", "IN");
                params.append("sort_by", "popularity.desc");
                params.append("vote_count.gte", "10");
            }
            else if (selectedCategory === "Coming") {
                const today = new Date();
                const todayStr = today.toISOString().split('T')[0];
                const future = new Date();
                future.setFullYear(future.getFullYear() + 2);
                const futureStr = future.toISOString().split('T')[0];

                const pagesToFetch = pageNum === 1 ? [1, 2, 3, 4] : [pageNum];

                // 1. Fetch from /movie/upcoming to capture curated upcoming theatrical and digital releases
                const upcomingPromises = pagesToFetch.map(p => {
                    const uParams = new URLSearchParams({
                        api_key: apiKey,
                        page: p.toString(),
                        language: "en-US",
                        include_adult: "false"
                    });
                    if (selectedRegion !== "Global") uParams.append("region", selectedRegion);
                    return fetchWithRetry(`${TMDB_BASE_URL}/movie/upcoming?${uParams.toString()}`, controller.signal)
                        .then(r => r.ok ? r.json() : { results: [] })
                        .catch(() => ({ results: [] }));
                });

                // 2. Fetch from /discover/movie sorted chronologically by primary_release_date.asc to capture all dates in between
                const discoverPromises = pagesToFetch.map(p => {
                    const dParams = new URLSearchParams({
                        api_key: apiKey,
                        page: p.toString(),
                        language: "en-US",
                        include_adult: "false",
                        "primary_release_date.gte": todayStr,
                        "primary_release_date.lte": futureStr,
                        sort_by: "primary_release_date.asc"
                    });
                    if (selectedRegion !== "Global") dParams.append("with_origin_country", selectedRegion);
                    return fetchWithRetry(`${TMDB_BASE_URL}/discover/movie?${dParams.toString()}`, controller.signal)
                        .then(r => r.ok ? r.json() : { results: [] })
                        .catch(() => ({ results: [] }));
                });

                // 3. Fetch from /discover/movie sorted by popularity.desc to include major blockbusters
                const popPromises = pagesToFetch.slice(0, 2).map(p => {
                    const pParams = new URLSearchParams({
                        api_key: apiKey,
                        page: p.toString(),
                        language: "en-US",
                        include_adult: "false",
                        "primary_release_date.gte": todayStr,
                        "primary_release_date.lte": futureStr,
                        sort_by: "popularity.desc"
                    });
                    if (selectedRegion !== "Global") pParams.append("with_origin_country", selectedRegion);
                    return fetchWithRetry(`${TMDB_BASE_URL}/discover/movie?${pParams.toString()}`, controller.signal)
                        .then(r => r.ok ? r.json() : { results: [] })
                        .catch(() => ({ results: [] }));
                });

                const allResponses = await Promise.all([...upcomingPromises, ...discoverPromises, ...popPromises]);
                const combinedList: any[] = [];
                const seenIds = new Set<number>();

                allResponses.forEach(data => {
                    (data.results || []).forEach((m: any) => {
                        if (m && m.id && !seenIds.has(m.id)) {
                            const rDate = m.release_date;
                            if (rDate && rDate >= todayStr && m.poster_path) {
                                seenIds.add(m.id);
                                combinedList.push({
                                    ...m,
                                    media_type: 'movie',
                                    title: m.title || m.name
                                });
                            }
                        }
                    });
                });

                combinedList.sort((a, b) => {
                    const dA = a.release_date || "9999-99-99";
                    const dB = b.release_date || "9999-99-99";
                    return dA.localeCompare(dB);
                });

                if (isLoadMore) {
                    setMovies(prev => {
                        const existing = new Set(prev.map(p => p.id));
                        return [...prev, ...combinedList.filter(m => !existing.has(m.id))];
                    });
                } else {
                    setMovies(combinedList);
                }
                setLoading(false);
                setHasMore(true);
                return;
            }
            else {
                params.append("sort_by", sortOption === 'relevance' ? 'popularity.desc' : sortOption);
                if (sortOption !== "revenue.desc" && sortOption !== "primary_release_date.desc") {
                    params.append("vote_count.gte", "25");
                } else if (sortOption === "primary_release_date.desc") {
                    params.append("vote_count.gte", "5");
                    params.append("with_runtime.gte", "40");
                }
                if (sortOption === "revenue.desc") params.append("vote_count.gte", "300");
                if (selectedCategory !== "All" && GENRES_MAP[selectedCategory]) params.append("with_genres", GENRES_MAP[selectedCategory].toString());
                if (selectedRegion !== "Global") params.append("with_origin_country", selectedRegion);
                if (selectedLanguage !== "All") params.append("with_original_language", selectedLanguage);
                if (filterPeriod === "future") { params.set("sort_by", "popularity.desc"); params.append("primary_release_date.gte", new Date().toISOString().split('T')[0]); }
                else if (filterPeriod === "thisYear") { params.append("primary_release_year", new Date().getFullYear().toString()); }
            }
            const res = await fetchWithRetry(`${TMDB_BASE_URL}${endpoint}?${params.toString()}`, controller.signal);
            const data = await res.json();
            let results = data.results || [];
            if (selectedCategory !== "People") {
                if (endpoint.includes("/search/multi")) {
                    results = results.filter((m: any) => {
                        if (m.media_type !== 'movie' && m.media_type !== 'tv') return false;
                        const isAnimation = m.genre_ids?.includes(16) || m.genres?.some((g: any) => g.id === 16);
                        const isJapanese = m.original_language === 'ja';
                        return !(isAnimation && isJapanese);
                    });
                }
                if (searchQuery) {
                    const seasonPattern = /\s*[:\-]?\s*\(?(season\s*\d+|part\s*\d+|\d+(st|nd|rd|th)\s*season)\)?\s*$/i;
                    results = results.filter((m: any) => {
                        const name = m.name || m.title || '';
                        if (seasonPattern.test(name)) {
                            const baseTitle = name.replace(seasonPattern, '').trim().toLowerCase();
                            if (baseTitle) {
                                const hasMasterShow = results.some((other: any) => {
                                    if (other.id === m.id) return false;
                                    const otherName = (other.name || other.title || '').toLowerCase();
                                    return otherName === baseTitle || otherName.replace(seasonPattern, '').trim().toLowerCase() === baseTitle;
                                });
                                if (hasMasterShow) {
                                    return false;
                                }
                            }
                        }
                        return true;
                    });

                    if (!isLoadMore) {
                        try {
                            const aniRes = await fetch('https://graphql.anilist.co', {
                                method: 'POST',
                                headers: {
                                    'Content-Type': 'application/json',
                                    'Accept': 'application/json',
                                },
                                body: JSON.stringify({
                                    query: `
                                        query ($search: String) {
                                          Page(page: 1, perPage: 8) {
                                            media(type: ANIME, isAdult: false, search: $search) {
                                              id
                                              title {
                                                english
                                                romaji
                                                userPreferred
                                              }
                                              coverImage {
                                                large
                                                medium
                                              }
                                              bannerImage
                                              format
                                              startDate {
                                                year
                                              }
                                              averageScore
                                            }
                                          }
                                        }
                                    `,
                                    variables: { search: searchQuery }
                                })
                            });
                            if (aniRes.ok) {
                                const aniData = await aniRes.json();
                                const aniMedia = (aniData?.data?.Page?.media || []).map((anime: any) => ({
                                    id: anime.id,
                                    aniListId: anime.id,
                                    isAnimeDirect: true,
                                    media_type: anime.format === 'MOVIE' ? 'movie' : 'tv',
                                    title: anime.title?.english || anime.title?.romaji || anime.title?.userPreferred || 'Anime',
                                    name: anime.title?.english || anime.title?.romaji || anime.title?.userPreferred || 'Anime',
                                    overview: '',
                                    poster_path: anime.coverImage?.large || anime.coverImage?.medium,
                                    backdrop_path: anime.bannerImage || anime.coverImage?.large,
                                    vote_average: anime.averageScore ? anime.averageScore / 10 : 0,
                                    vote_count: 0,
                                    popularity: 100,
                                    release_date: anime.startDate?.year ? `${anime.startDate.year}-01-01` : undefined,
                                    first_air_date: anime.startDate?.year ? `${anime.startDate.year}-01-01` : undefined,
                                }));
                                results = [...aniMedia, ...results];
                            }
                        } catch (e) {
                            console.error("AniList search merge error", e);
                        }
                    }
                }
                results = results.filter((m: any) => {
                    if (!m.poster_path) return false;
                    if (m.adult === true) return false;
                    if (m.media_type === 'movie' && m.runtime > 0 && m.runtime < 40 && !m.genre_ids?.includes(16)) return false;
                    return true;
                });
                if (selectedCategory === "TV Shows" || selectedCategory === "Anime") results = results.map((m: any) => ({ ...m, media_type: 'tv', title: m.name, release_date: m.first_air_date }));
            }
            if (results.length > 0) {
                results = results.map((r: Movie) => {
                    const watchedItem = watchedRef.current.find(w => w.id === r.id);
                    return watchedItem ? { ...r, play_progress: watchedItem.play_progress } : r;
                });
            }
            const finalResults = (selectedCategory === "Coming") ? results : (selectedCategory === "People" ? results : sortMovies(results, sortOption));
            if (isLoadMore) {
                setMovies(prev => {
                    const existingIds = new Set(prev.map(m => m.id));
                    const uniqueNew = finalResults.filter((m: Movie) => !existingIds.has(m.id));
                    return [...prev, ...uniqueNew];
                });
            } else {
                setMovies(finalResults);
                const hasHero = !["People", "Coming", "Collections", "Franchise", "Anime", "AnimeCommunity", "Manga"].includes(selectedCategory) && !searchQuery;
                if (hasHero && finalResults.length > 0) {
                    const pool = finalResults.filter((m: Movie) => m.backdrop_path).slice(0, 5);
                    const selectedPool = pool.length > 0 ? pool : finalResults.slice(0, 5);
                    setFeaturedMovies(selectedPool);
                    setFeaturedIndex(0);
                } else {
                    setFeaturedMovies([]);
                }
            }
            setHasMore(data.page < data.total_pages);
        } catch (error: any) {
            if (error.name !== 'AbortError') {
                setFetchError(true);
            }
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }, [apiKey, searchQuery, selectedCategory, sortOption, appRegion, currentCollection, filterPeriod, selectedLanguage, selectedRegion, userProfile, maturityRating, sortMovies, tmdbCollectionId, activeKeyword, activeCountry, comingFilter, franchiseSearchQuery, dynamicFranchiseIds, isAiSearchActive]);

    // Debounce searchInput to searchQuery for standard search
    useEffect(() => {
        if (isAiSearchActive) return;
        const timeout = setTimeout(() => {
            setSearchQuery(searchInput);
        }, searchInput ? 800 : 300);
        return () => clearTimeout(timeout);
    }, [searchInput, isAiSearchActive]);

    useEffect(() => {
        if (isAiSearchActive) return;
        const timeout = setTimeout(() => fetchMovies(1, false), searchQuery ? 800 : 300);
        return () => clearTimeout(timeout);
    }, [fetchMovies, searchQuery, selectedCategory, isAiSearchActive]);

    useEffect(() => {
        if (selectedCategory === "Franchise") {
            const timeout = setTimeout(() => fetchMovies(1, false), franchiseSearchQuery ? 600 : 300);
            return () => clearTimeout(timeout);
        }
    }, [fetchMovies, franchiseSearchQuery, selectedCategory]);

    const handleLoadMore = () => { const nextPage = page + 1; setPage(nextPage); fetchMovies(nextPage, true); };
    const handleCollectionClick = (key: string) => { resetFilters(); setCurrentCollection(key); setSelectedCategory("Collection"); };
    const handleTmdbCollectionClick = (id: number) => { setSelectedMovie(null); setTmdbCollectionId(id); };
    const handleKeywordClick = (keyword: Keyword) => {
        setSelectedMovie(null);
        resetFilters();
        const genreMatch = Object.keys(GENRES_MAP).find(
            g => g.toLowerCase() === keyword.name.toLowerCase() ||
                (g === 'Sci-Fi' && keyword.name.toLowerCase().includes('sci'))
        );
        if (genreMatch) {
            setSelectedCategory(genreMatch);
        } else {
            setActiveKeyword(keyword);
            setSelectedCategory("Deep Dive");
        }
    };
    const handleCountryClick = (country: { code: string, name: string }) => { resetFilters(); setActiveCountry(country); setSelectedCategory("Countries"); };
    const handleSearchSubmit = (query: string) => {
        resetFilters();
        if (selectedCategory === "Manga") {
            setSelectedMangaId(null);
            setActiveMangaChapterId(null);
        }
        setSearchQuery(query);
        setSearchInput(query);
        addToSearchHistory(query);
        if (isAiSearchActive) {
            fetchMovies(1, false, query);
        }
    };

    const observer = useRef<IntersectionObserver | null>(null);
    const lastMovieElementRef = useCallback((node: HTMLDivElement) => {
        if (loading) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(
            entries => { if (entries[0].isIntersecting && hasMore) handleLoadMore(); },
            { rootMargin: '800px' }
        );
        if (node) observer.current.observe(node);
    }, [loading, hasMore]);

    const getBaseCategoryRows = useCallback(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        const rows: Array<{ id: string; title: string; endpoint: string; mediaType?: 'movie' | 'tv' }> = [];
        const getLangParam = () => {
            return selectedLanguage !== "All" ? `&with_original_language=${selectedLanguage}` : "";
        };

        // 1. Check Custom Collection
        if (currentCollection && DEFAULT_COLLECTIONS[currentCollection]) {
            const baseParams = DEFAULT_COLLECTIONS[currentCollection].params;
            const toQueryString = (params: any) => {
                const urlParams = new URLSearchParams();
                Object.keys(params).forEach(key => urlParams.append(key, params[key]));
                return urlParams.toString();
            };

            rows.push({
                id: `${currentCollection}_popular`,
                title: `Popular Hits`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?${toQueryString({ ...baseParams, sort_by: "popularity.desc" })}${getLangParam()}`
            });
            rows.push({
                id: `${currentCollection}_top_rated`,
                title: `Highly Rated`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?${toQueryString({ ...baseParams, sort_by: "vote_average.desc", "vote_count.gte": 20 })}${getLangParam()}`
            });
            rows.push({
                id: `${currentCollection}_action`,
                title: `Action & Thrillers`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?${toQueryString({ ...baseParams, with_genres: "28|53", sort_by: "popularity.desc" })}${getLangParam()}`
            });
            rows.push({
                id: `${currentCollection}_drama`,
                title: `Drama & Romance`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?${toQueryString({ ...baseParams, with_genres: "18|10749", sort_by: "popularity.desc" })}${getLangParam()}`
            });
            return rows;
        }

        // 2. Check Keyword
        if (activeKeyword) {
            const kid = activeKeyword.id;
            const kname = activeKeyword.name;
            rows.push({
                id: `keyword_${kid}_trending`,
                title: `Trending in "${kname}"`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `keyword_${kid}_top_rated`,
                title: `Top Rated "${kname}"`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}&sort_by=vote_average.desc&vote_count.gte=10${getLangParam()}`
            });
            rows.push({
                id: `keyword_${kid}_action`,
                title: `Action & Adventure`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}&with_genres=28|12&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `keyword_${kid}_scifi`,
                title: `Sci-Fi & Fantasy`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}&with_genres=878|14&sort_by=popularity.desc${getLangParam()}`
            });
            return rows;
        }

        // 3. Check Country
        if (activeCountry) {
            const code = activeCountry.code;
            const name = activeCountry.name;
            rows.push({
                id: `country_${code}_trending`,
                title: `Trending in ${name}`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `country_${code}_top_rated`,
                title: `Top Rated from ${name}`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}&sort_by=vote_average.desc&vote_count.gte=20${getLangParam()}`
            });
            rows.push({
                id: `country_${code}_action`,
                title: `Action & Thrillers`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}&with_genres=28|53&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `country_${code}_comedy`,
                title: `Comedies`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}&with_genres=35&sort_by=popularity.desc${getLangParam()}`
            });
            return rows;
        }

        // 4. Check TV Shows
        if (selectedCategory === "TV Shows") {
            rows.push({
                id: `tv_trending`,
                title: `Trending TV Shows`,
                endpoint: `${TMDB_BASE_URL}/trending/tv/week`,
                mediaType: 'tv'
            });
            rows.push({
                id: `tv_top_rated`,
                title: `Top Rated TV Shows`,
                endpoint: `${TMDB_BASE_URL}/tv/top_rated`,
                mediaType: 'tv'
            });
            rows.push({
                id: `tv_drama`,
                title: `Popular TV Dramas`,
                endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=18&sort_by=popularity.desc${getLangParam()}`,
                mediaType: 'tv'
            });
            rows.push({
                id: `tv_comedy`,
                title: `Popular TV Comedies`,
                endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=35&sort_by=popularity.desc${getLangParam()}`,
                mediaType: 'tv'
            });
            return rows;
        }

        // 5. Check Anime
        if (selectedCategory === "Anime") {
            rows.push({
                id: `anime_trending`,
                title: `Trending Anime Series`,
                endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=16&with_original_language=ja&sort_by=popularity.desc`,
                mediaType: 'tv'
            });
            rows.push({
                id: `anime_movies`,
                title: `Anime Movies`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=16&with_original_language=ja&sort_by=popularity.desc`
            });
            rows.push({
                id: `anime_top_rated`,
                title: `Top Rated Anime`,
                endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=16&with_original_language=ja&sort_by=vote_average.desc&vote_count.gte=50`,
                mediaType: 'tv'
            });
            return rows;
        }

        // 6. Check Awards
        if (selectedCategory === "Awards") {
            rows.push({
                id: `awards_oscars`,
                title: `Oscar Winners & Contenders`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?sort_by=vote_average.desc&vote_count.gte=1000${getLangParam()}`
            });
            rows.push({
                id: `awards_all_time`,
                title: `All-Time Greats`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?sort_by=vote_average.desc&vote_count.gte=3000${getLangParam()}`
            });
            rows.push({
                id: `awards_modern`,
                title: `Modern Classics`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?primary_release_date.gte=2010-01-01&sort_by=vote_average.desc&vote_count.gte=1500${getLangParam()}`
            });
            return rows;
        }

        // 7. Check India
        if (selectedCategory === "India") {
            rows.push({
                id: `india_trending`,
                title: `Trending in India`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `india_top_rated`,
                title: `Top Rated Indian Cinema`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN&sort_by=vote_average.desc&vote_count.gte=50${getLangParam()}`
            });
            rows.push({
                id: `india_hindi`,
                title: `Bollywood Hits (Hindi)`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN&with_original_language=hi&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `india_south`,
                title: `South Indian Mass`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN&with_original_language=te|ta|kn&sort_by=popularity.desc${getLangParam()}`
            });
            return rows;
        }

        // 8. Standard Genre
        const genreId = GENRES_MAP[selectedCategory] || (selectedCategory === "Family" ? 10751 : null);
        if (genreId) {
            rows.push({
                id: `genre_${genreId}_trending`,
                title: `Trending in ${selectedCategory}`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=popularity.desc${getLangParam()}`
            });
            rows.push({
                id: `genre_${genreId}_top_rated`,
                title: `Top Rated ${selectedCategory}`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=vote_average.desc&vote_count.gte=100${getLangParam()}`
            });
            rows.push({
                id: `genre_${genreId}_blockbusters`,
                title: `Blockbusters`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=revenue.desc&vote_count.gte=50${getLangParam()}`
            });
            rows.push({
                id: `genre_${genreId}_classics`,
                title: `Classics`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&primary_release_date.lte=2015-01-01&sort_by=vote_average.desc&vote_count.gte=200${getLangParam()}`
            });
            rows.push({
                id: `genre_${genreId}_international`,
                title: `International Hits`,
                endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=popularity.desc&with_original_language=ja|ko|es|fr|hi|te|ta`
            });
            return rows;
        }

        return rows;
    }, [selectedCategory, activeKeyword, activeCountry, currentCollection, selectedLanguage]);

    const getCategoryRowAt = useCallback((index: number) => {
        const getLangParam = () => {
            return selectedLanguage !== "All" ? `&with_original_language=${selectedLanguage}` : "";
        };

        const baseRows = getBaseCategoryRows();
        if (index < baseRows.length) {
            return baseRows[index];
        }

        const genreId = GENRES_MAP[selectedCategory] || (selectedCategory === "Family" ? 10751 : null);
        const filteredGenres = genreId
            ? DYNAMIC_GENRES.filter(g => !g.genres || !g.genres.split('|').includes(genreId.toString()))
            : DYNAMIC_GENRES;

        const dynamicIdx = index - baseRows.length;

        // Determine if we do Year-only, Genre-only, or Combined
        let rowType: 'year' | 'genre' | 'combined' = 'combined';
        let year = DYNAMIC_YEARS[0];
        let genreObj = DYNAMIC_GENRES[0];

        if (dynamicIdx < DYNAMIC_YEARS.length) {
            rowType = 'year';
            year = DYNAMIC_YEARS[dynamicIdx];
        } else if (dynamicIdx < DYNAMIC_YEARS.length + filteredGenres.length) {
            rowType = 'genre';
            genreObj = filteredGenres[dynamicIdx - DYNAMIC_YEARS.length];
        } else {
            rowType = 'combined';
            const combIdx = dynamicIdx - DYNAMIC_YEARS.length - filteredGenres.length;
            const yearIdx = Math.floor(combIdx / filteredGenres.length) % DYNAMIC_YEARS.length;
            const genreIdx = combIdx % filteredGenres.length;
            year = DYNAMIC_YEARS[yearIdx];
            genreObj = filteredGenres[genreIdx];
        }

        const getDynamicRowEndpoint = (baseEndpoint: string, isCombined: boolean) => {
            if (genreObj.genres) {
                const separator = baseEndpoint.includes('?') ? '&' : '?';
                let end = `${baseEndpoint}${separator}with_genres=${genreObj.genres}&sort_by=popularity.desc`;
                if (isCombined) {
                    const yearParamKey = genreObj.type === 'tv' ? 'first_air_date_year' : 'primary_release_year';
                    end += `&${yearParamKey}=${year}`;
                }
                return end;
            }
            if (genreObj.params) {
                const urlParts = baseEndpoint.split('?');
                const path = urlParts[0];
                const queryParams = new URLSearchParams(urlParts[1] || '');
                Object.entries(genreObj.params).forEach(([k, v]) => queryParams.set(k, v));
                if (isCombined) {
                    const yearParamKey = genreObj.type === 'tv' ? 'first_air_date_year' : 'primary_release_year';
                    queryParams.set(yearParamKey, year.toString());
                }
                return `${path}?${queryParams.toString()}`;
            }
            return baseEndpoint;
        };

        const sanitizeId = (name: string) => name.replace(/\s+/g, '_');

        // A. Custom Collection
        if (currentCollection && DEFAULT_COLLECTIONS[currentCollection]) {
            const baseParams = DEFAULT_COLLECTIONS[currentCollection].params;
            const toQueryString = (params: any) => {
                const urlParams = new URLSearchParams();
                Object.keys(params).forEach(key => urlParams.append(key, params[key]));
                return urlParams.toString();
            };
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?${toQueryString(baseParams)}${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `${currentCollection}_year_${year}`,
                    title: `Best of ${year}`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?${toQueryString(baseParams)}&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                return {
                    id: `${currentCollection}_genre_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `${currentCollection}_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} of ${year}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // B. Keyword
        if (activeKeyword) {
            const kid = activeKeyword.id;
            const kname = activeKeyword.name;
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `keyword_${kid}_year_${year}`,
                    title: `Best of ${year} - ${kname}`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?with_keywords=${kid}&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                return {
                    id: `keyword_${kid}_genre_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} (${kname})`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `keyword_${kid}_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} of ${year} (${kname})`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // C. Country
        if (activeCountry) {
            const code = activeCountry.code;
            const name = activeCountry.name;
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `country_${code}_year_${year}`,
                    title: `Best of ${year} from ${name}`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=${code}&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                return {
                    id: `country_${code}_genre_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} from ${name}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `country_${code}_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} of ${year} from ${name}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // D. TV Shows
        if (selectedCategory === "TV Shows") {
            const baseEndpoint = `${TMDB_BASE_URL}/discover/tv?${getLangParam().replace('&', '')}`;

            if (rowType === 'year') {
                return {
                    id: `tv_year_${year}`,
                    title: `Best TV Shows of ${year}`,
                    endpoint: `${TMDB_BASE_URL}/discover/tv?first_air_date_year=${year}&sort_by=popularity.desc${getLangParam()}`,
                    mediaType: 'tv' as const
                };
            } else if (rowType === 'genre') {
                return {
                    id: `tv_genre_${sanitizeId(genreObj.name)}`,
                    title: `TV ${genreObj.name}`,
                    mediaType: 'tv' as const,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `tv_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `TV ${genreObj.name} of ${year}`,
                    mediaType: 'tv' as const,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // E. Anime
        if (selectedCategory === "Anime") {
            const baseEndpoint = `${TMDB_BASE_URL}/discover/tv?with_genres=16&with_original_language=ja`;

            if (rowType === 'year') {
                return {
                    id: `anime_year_${year}`,
                    title: `Anime Hits of ${year}`,
                    endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=16&with_original_language=ja&first_air_date_year=${year}&sort_by=popularity.desc`,
                    mediaType: 'tv' as const
                };
            } else if (rowType === 'genre') {
                return {
                    id: `anime_genre_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} Anime`,
                    mediaType: 'tv' as const,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `anime_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} Anime of ${year}`,
                    mediaType: 'tv' as const,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // F. Awards
        if (selectedCategory === "Awards") {
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?sort_by=vote_average.desc&vote_count.gte=100${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `awards_year_${year}`,
                    title: `Award Winners of ${year}`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?primary_release_year=${year}&sort_by=vote_average.desc&vote_count.gte=100${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                return {
                    id: `awards_genre_${sanitizeId(genreObj.name)}`,
                    title: `Acclaimed ${genreObj.name}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `awards_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `Acclaimed ${genreObj.name} of ${year}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // G. India
        if (selectedCategory === "India") {
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `india_year_${year}`,
                    title: `Best of ${year} (Indian Cinema)`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?with_origin_country=IN&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                return {
                    id: `india_genre_${sanitizeId(genreObj.name)}`,
                    title: `Indian ${genreObj.name}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, false)
                };
            } else {
                return {
                    id: `india_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `Indian ${genreObj.name} of ${year}`,
                    mediaType: genreObj.type,
                    endpoint: getDynamicRowEndpoint(baseEndpoint, true)
                };
            }
        }

        // H. Standard Genre
        if (genreId) {
            const baseEndpoint = `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}${getLangParam()}`;

            if (rowType === 'year') {
                return {
                    id: `genre_${genreId}_year_${year}`,
                    title: `Best of ${year} (${selectedCategory})`,
                    endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`
                };
            } else if (rowType === 'genre') {
                let endpoint = "";
                if (genreObj.genres) {
                    let finalGenres = `${genreId}`;
                    if (!genreObj.genres.split('|').includes(genreId.toString())) {
                        finalGenres = `${genreId},${genreObj.genres}`;
                    }
                    endpoint = `${TMDB_BASE_URL}/discover/movie?with_genres=${finalGenres}&sort_by=popularity.desc${getLangParam()}`;
                } else if (genreObj.params) {
                    const queryParams = new URLSearchParams();
                    Object.entries(genreObj.params).forEach(([k, v]) => queryParams.set(k, v));
                    if (!queryParams.has('with_genres')) {
                        queryParams.set('with_genres', genreId.toString());
                    } else {
                        const currentVal = queryParams.get('with_genres') || '';
                        if (!currentVal.split(',').includes(genreId.toString())) {
                            queryParams.set('with_genres', `${genreId},${currentVal}`);
                        }
                    }
                    const base = genreObj.type === 'tv' ? 'tv' : 'movie';
                    endpoint = `${TMDB_BASE_URL}/discover/${base}?${queryParams.toString()}${getLangParam()}`;
                }
                return {
                    id: `genre_${genreId}_mix_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} in ${selectedCategory}`,
                    mediaType: genreObj.type,
                    endpoint: endpoint
                };
            } else {
                let endpoint = "";
                if (genreObj.genres) {
                    let finalGenres = `${genreId}`;
                    if (!genreObj.genres.split('|').includes(genreId.toString())) {
                        finalGenres = `${genreId},${genreObj.genres}`;
                    }
                    endpoint = `${TMDB_BASE_URL}/discover/movie?with_genres=${finalGenres}&primary_release_year=${year}&sort_by=popularity.desc${getLangParam()}`;
                } else if (genreObj.params) {
                    const queryParams = new URLSearchParams();
                    Object.entries(genreObj.params).forEach(([k, v]) => queryParams.set(k, v));
                    if (!queryParams.has('with_genres')) {
                        queryParams.set('with_genres', genreId.toString());
                    } else {
                        const currentVal = queryParams.get('with_genres') || '';
                        if (!currentVal.split(',').includes(genreId.toString())) {
                            queryParams.set('with_genres', `${genreId},${currentVal}`);
                        }
                    }
                    const yearParamKey = genreObj.type === 'tv' ? 'first_air_date_year' : 'primary_release_year';
                    queryParams.set(yearParamKey, year.toString());
                    const base = genreObj.type === 'tv' ? 'tv' : 'movie';
                    endpoint = `${TMDB_BASE_URL}/discover/${base}?${queryParams.toString()}${getLangParam()}`;
                }
                return {
                    id: `genre_${genreId}_comb_${year}_${sanitizeId(genreObj.name)}`,
                    title: `${genreObj.name} of ${year} in ${selectedCategory}`,
                    mediaType: genreObj.type,
                    endpoint: endpoint
                };
            }
        }

        return {
            id: `fallback_${index}`,
            title: `More Releases`,
            endpoint: `${TMDB_BASE_URL}/discover/movie?sort_by=popularity.desc${getLangParam()}`
        };
    }, [selectedCategory, activeKeyword, activeCountry, currentCollection, selectedLanguage, getBaseCategoryRows]);

    useEffect(() => {
        const initialRows = [
            getCategoryRowAt(0),
            getCategoryRowAt(1),
            getCategoryRowAt(2)
        ];
        setActiveCategoryRows(initialRows);
    }, [selectedCategory, activeKeyword, activeCountry, currentCollection, selectedLanguage, getCategoryRowAt]);

    const loadMoreCategoryRows = useCallback(() => {
        setActiveCategoryRows(prev => {
            const nextIndex = prev.length;
            const batchSize = 3;
            const newBatch: any[] = [];
            for (let i = 0; i < batchSize; i++) {
                newBatch.push(getCategoryRowAt(nextIndex + i));
            }
            return [...prev, ...newBatch];
        });
    }, [getCategoryRowAt]);

    useEffect(() => {
        const isHomepage = selectedCategory === 'All' && !searchQuery && !currentCollection && !activeCountry && !activeKeyword && !tmdbCollectionId;
        const isDynamicCategory = !searchQuery && !["People", "Coming", "Collections", "Franchise", "Anime", "AnimeCommunity", "Manga", "Watchlist", "Favorites", "History"].includes(selectedCategory) && !tmdbCollectionId;

        if (!isHomepage && !isDynamicCategory) return;

        const handleScroll = () => {
            const threshold = 1400;
            const isNearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - threshold;

            if (isNearBottom) {
                if (isHomepage && !isCategoriesLoading.current) {
                    isCategoriesLoading.current = true;
                    loadMoreCategories();
                    setTimeout(() => { isCategoriesLoading.current = false; }, 1200);
                } else if (isDynamicCategory && !isCategoryRowsLoading.current) {
                    isCategoryRowsLoading.current = true;
                    loadMoreCategoryRows();
                    setTimeout(() => { isCategoryRowsLoading.current = false; }, 1200);
                }
            }
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [selectedCategory, searchQuery, currentCollection, activeCountry, activeKeyword, tmdbCollectionId, loadMoreCategories, loadMoreCategoryRows]);

    const groupMoviesByDate = (movieList: Movie[]) => {
        const groups: Record<string, Movie[]> = {};
        movieList.forEach(m => { const date = m.release_date || "TBA"; if (!groups[date]) groups[date] = []; groups[date].push(m); });
        return Object.entries(groups).sort((a, b) => { if (a[0] === "TBA") return 1; if (b[0] === "TBA") return -1; return a[0].localeCompare(b[0]); });
    };

    const filteredFranchises = franchiseList.filter(franchise => {
        if (activeFranchiseCategory === "All") return true;
        const name = (franchise.name || "").toLowerCase();
        if (activeFranchiseCategory === "Superheroes") {
            return name.includes("marvel") || name.includes("avengers") || name.includes("spider-man") ||
                name.includes("iron man") || name.includes("captain america") || name.includes("thor") ||
                name.includes("x-men") || name.includes("batman") || name.includes("superman") ||
                name.includes("justice league") || name.includes("wolverine") || name.includes("deadpool") ||
                name.includes("suicide squad") || name.includes("wonder woman") || name.includes("guardians of the");
        }
        if (activeFranchiseCategory === "Sci-Fi") {
            return name.includes("star wars") || name.includes("star trek") || name.includes("matrix") ||
                name.includes("terminator") || name.includes("alien") || name.includes("predator") ||
                name.includes("avatar") || name.includes("dune") || name.includes("transformers") ||
                name.includes("jurassic") || name.includes("planet of the apes") || name.includes("back to the future") ||
                name.includes("blade runner") || name.includes("men in black") || name.includes("resident evil");
        }
        if (activeFranchiseCategory === "Fantasy") {
            return name.includes("harry potter") || name.includes("lord of the rings") || name.includes("hobbit") ||
                name.includes("chronicles of narnia") || name.includes("percy jackson") || name.includes("twilight") ||
                name.includes("pirates of the caribbean") || name.includes("jumanji") || name.includes("hunger games") ||
                name.includes("wizarding world") || name.includes("middle-earth") || name.includes("clash of the titans");
        }
        if (activeFranchiseCategory === "Action") {
            return name.includes("fast & furious") || name.includes("mission: impossible") || name.includes("james bond") ||
                name.includes("john wick") || name.includes("bourne") || name.includes("indiana jones") ||
                name.includes("die hard") || name.includes("lethal weapon") || name.includes("mad max") ||
                name.includes("ocean's") || name.includes("sherlock holmes") || name.includes("expendables") ||
                name.includes("taken") || name.includes("transporter") || name.includes("kingsman") || name.includes("bad boys");
        }
        if (activeFranchiseCategory === "Animation") {
            return name.includes("toy story") || name.includes("shrek") || name.includes("ice age") ||
                name.includes("madagascar") || name.includes("kung fu panda") || name.includes("how to train your dragon") ||
                name.includes("despicable me") || name.includes("minions") || name.includes("cars") ||
                name.includes("finding nemo") || name.includes("monsters, inc.") || name.includes("hotel transylvania") ||
                name.includes("lion king") || name.includes("frozen") || name.includes("aladdin") ||
                name.includes("spider-verse") || name.includes("incredibles") || name.includes("megamind") ||
                name.includes("despicable") || name.includes("kung fu");
        }
        return true;
    });

    const toggleReminder = (movieId: number) => {
        setReminders(prev => {
            const exists = prev.includes(movieId);
            const next = exists ? prev.filter(id => id !== movieId) : [...prev, movieId];
            triggerSystemNotification(
                exists ? "Reminder Cancelled" : "Reminder Set!",
                exists ? "We won't notify you when this is released." : "You will receive a notification when this title is available."
            );
            return next;
        });
    };

    const formatReleaseDate = (dateStr: string) => {
        if (!dateStr || dateStr === 'TBA') return { month: 'TBA', day: 'TBA', year: '', full: 'Date to be Announced' };
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return { month: 'TBA', day: 'TBA', year: '', full: dateStr };
            const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
            const monthFull = date.toLocaleDateString('en-US', { month: 'long' });
            const day = date.getDate();
            const year = date.getFullYear();
            return {
                month: months[date.getMonth()],
                monthLong: monthFull,
                day: day.toString(),
                year: year.toString(),
                full: `${monthFull} ${day}, ${year}`
            };
        } catch {
            return { month: 'TBA', day: 'TBA', year: '', full: dateStr };
        }
    };

    const browseOptions = [
        { id: "Dramas", icon: Film, label: "Dramas", action: () => { resetFilters(); setSelectedDramaSlug(null); setSelectedCategory("Dramas"); } },
        { id: "LiveTV", icon: Tv, label: "Live TV", action: () => { resetFilters(); setSelectedCategory("LiveTV"); } },
        { id: "WatchParty", icon: Users, label: "Watch Party", action: () => { resetFilters(); setSelectedCategory("WatchParty"); } },
        { id: "Coming", icon: CalendarDays, label: "Coming Soon", action: () => { resetFilters(); setLoading(true); setSelectedCategory("Coming"); } },
        { id: "AnimeCommunity", icon: MessageSquare, label: "Anime Forum", action: () => { resetFilters(); setSelectedCategory("AnimeCommunity"); } },
        { id: "Novels", icon: BookOpen, label: "Novels", action: () => { resetFilters(); setSelectedCategory("Novels"); } }
    ];

    if (authChecking) {
        return (
            <div className="fixed inset-0 bg-[#030303] flex items-center justify-center z-[9999]">
                <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
            </div>
        );
    }
    if (!isAuthenticated) return (<> <LoginPage onLogin={handleLogin} onOpenSettings={() => setIsSettingsOpen(true)} /> <SettingsPage isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} apiKey={apiKey} setApiKey={(k) => saveSettings(k)} maturityRating={maturityRating} setMaturityRating={setMaturityRating} profile={userProfile} onUpdateProfile={setUserProfile} onLogout={handleLogout} searchHistory={searchHistory} setSearchHistory={(h) => { setSearchHistory(h); localStorage.setItem('movieverse_search_history', JSON.stringify(h)); }} watchedMovies={watched} setWatchedMovies={(m) => { setWatched(m); localStorage.setItem('movieverse_watched', JSON.stringify(m)); }} watchlist={watchlist} setWatchlist={(w) => { setWatchlist(w); localStorage.setItem('movieverse_watchlist', JSON.stringify(w)); }} favorites={favorites} setFavorites={(f) => { setFavorites(f); localStorage.setItem('movieverse_favorites', JSON.stringify(f)); }} onSelectMovie={setSelectedMovie} /> </>);


    return (
        <div className="min-h-screen bg-[#030303] text-white font-sans selection:bg-amber-500/30 selection:text-white">


            {!(activeWatchPartyRoom && watchPartyMovie) && selectedCategory !== "Multiverse" && !selectedMovie && !selectedMangaId && !isWatching && !showDetailsCast && !showDetailsCrew && !activeMangaChapterId && (
                <nav className={`fixed top-0 left-0 right-0 z-[60] h-20 ${isTV ? 'flex' : 'hidden md:flex'} items-center justify-center px-5 md:px-10 transition-all duration-300 ${(selectedMovie ? isMovieDetailsScrolled : isScrolled)
                        ? 'bg-gradient-to-b from-black/60 via-black/20 to-transparent'
                        : 'bg-gradient-to-b from-black/35 via-transparent to-transparent'
                    }`}>
                    {/* Center: Unified Liquid Glass Pill Navbar */}
                    <div className={`${isTV ? 'flex' : 'hidden md:flex'} items-center gap-1.5 liquid-glass-pill rounded-full px-2.5 py-2 shrink-0`}>
                        {/* Brand Logo inside Pill */}
                        <div
                            className="relative z-10 flex items-center justify-center pl-2.5 pr-2 py-1 cursor-pointer group select-none"
                            onClick={resetToHome}
                            title="MovieVerse Home"
                        >
                            <BrandLogo size={24} variant="responsive" className="transition-all duration-300 group-hover:opacity-90 active:scale-95" />
                        </div>

                        <div className="relative z-10 w-px h-4.5 bg-white/15 mx-0.5" />

                        {/* Sliding Pill Group for Home, Anime, Manga, Browse */}
                        <div ref={desktopNavPill.containerRef} className="relative z-10 flex items-center gap-1">
                            <div
                                aria-hidden="true"
                                className={`absolute top-0 bottom-0 left-0 rounded-full liquid-glass-active pointer-events-none ${desktopNavPill.indicatorClass}`}
                                style={desktopNavPill.indicatorStyle}
                            />
                            <div ref={desktopNavPill.registerItem("Home")} className="relative z-10">
                                <TvFocusButton onClick={resetToHome} className={`px-4.5 py-2 rounded-full text-[13px] font-semibold tracking-normal transition-colors duration-200 active:scale-95 gpu-layer ${activeDesktopNavKey === "Home" ? "text-white" : "text-white/65 hover:text-white hover:bg-white/[0.06]"}`}>
                                    <span>Home</span>
                                </TvFocusButton>
                            </div>
                            <div ref={desktopNavPill.registerItem("Anime")} className="relative z-10">
                                <TvFocusButton onClick={() => { resetFilters(); setSelectedCategory("Anime"); }} className={`px-4.5 py-2 rounded-full text-[13px] font-semibold tracking-normal transition-colors duration-200 active:scale-95 gpu-layer ${activeDesktopNavKey === "Anime" ? "text-white" : "text-white/65 hover:text-white hover:bg-white/[0.06]"}`}>
                                    <span>Anime</span>
                                </TvFocusButton>
                            </div>
                            <div ref={desktopNavPill.registerItem("Manga")} className="relative z-10">
                                <TvFocusButton onClick={() => { resetFilters(); setSelectedMangaId(null); setActiveMangaChapterId(null); setSelectedCategory("Manga"); }} className={`px-4.5 py-2 rounded-full text-[13px] font-semibold tracking-normal transition-colors duration-200 active:scale-95 gpu-layer ${activeDesktopNavKey === "Manga" ? "text-white" : "text-white/65 hover:text-white hover:bg-white/[0.06]"}`}>
                                    <span>Manga</span>
                                </TvFocusButton>
                            </div>
                            <div
                                ref={desktopNavPill.registerItem("Browse")}
                                className="relative z-10 flex items-center h-full"
                                onMouseEnter={handleBrowseEnter}
                                onMouseLeave={handleBrowseLeave}
                            >
                                <TvFocusButton onClick={() => setIsBrowseOpen(!isBrowseOpen)} className={`flex items-center gap-1.5 px-4.5 py-2 rounded-full text-[13px] font-semibold tracking-normal transition-colors duration-200 active:scale-95 gpu-layer ${activeDesktopNavKey === "Browse"
                                    ? "text-white"
                                    : "text-white/65 hover:text-white hover:bg-white/[0.06]"
                                    }`}>
                                    <span>Browse</span>
                                    <ChevronDown size={13} className={`transition-transform duration-300 opacity-70 ${isBrowseOpen ? 'rotate-180' : ''}`} />
                                </TvFocusButton>

                                <div className={`absolute top-full left-1/2 -translate-x-1/2 w-[276px] h-[14px] bg-transparent z-[55] transition-opacity duration-200 ${isBrowseOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} />
                                <div className={`absolute top-[calc(100%+0.65rem)] left-1/2 -translate-x-1/2 w-[276px] liquid-glass-panel rounded-3xl p-2 grid grid-cols-3 gap-1 z-[60] transition-all duration-300 transform origin-top select-none ${isBrowseOpen ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto' : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'}`}>
                                    {browseOptions.map(opt => {
                                        const isActive = selectedCategory === opt.id ||
                                            (opt.id === "WatchParty" && (activeWatchPartyRoom !== null || isWatchPartyJoinOpen));

                                        return (
                                            <TvFocusButton
                                                key={opt.id}
                                                onClick={() => handleBrowseAction(opt.action)}
                                                className={`relative z-10 group flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-2xl transition-all duration-200 text-center cursor-pointer ${isActive
                                                    ? 'bg-white/15 text-white'
                                                    : 'text-white/80 hover:text-white hover:bg-white/10'
                                                    }`}
                                            >
                                                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${isActive
                                                    ? 'liquid-glass-active'
                                                    : 'bg-white/[0.08] text-white/85 group-hover:text-white group-hover:bg-white/[0.15] group-hover:scale-105'
                                                    }`}>
                                                    <opt.icon size={16} className="transition-transform duration-200" />
                                                </div>
                                                <span className={`text-[11px] font-medium tracking-normal truncate max-w-full transition-colors duration-200 ${isActive ? 'text-white' : 'text-white/75 group-hover:text-white'
                                                    }`}>
                                                    {opt.label}
                                                </span>
                                            </TvFocusButton>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                            {/* Subtle Divider */}
                            <div className="relative z-10 w-px h-4.5 bg-white/15 mx-0.5" />

                            {/* Search Icon inside Pill */}
                            <TvFocusButton
                                onClick={() => setIsSearchOpen(!isSearchOpen)}
                                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${isSearchOpen
                                    ? 'liquid-glass-active'
                                    : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                                    }`}
                                title={isSearchOpen ? "Close Search (Esc)" : "Search (/ or Ctrl+K)"}
                            >
                                {isSearchOpen ? <X size={16} /> : <Search size={16} />}
                            </TvFocusButton>

                            {/* Settings Icon inside Pill */}
                            <TvFocusButton
                                onClick={() => setIsSettingsOpen(true)}
                                className="relative z-10 w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer"
                                title="Settings"
                            >
                                <Settings size={16} />
                            </TvFocusButton>

                            {/* Profile Dropdown inside Pill */}
                            <div className="relative z-10 flex items-center ml-0.5">
                                <button
                                    onClick={() => {
                                        if (isProfileDropdownOpen) {
                                            setProfileMenuTab('menu');
                                        }
                                        setIsProfileDropdownOpen(!isProfileDropdownOpen);
                                    }}
                                    className={`relative w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white transition-all duration-300 overflow-hidden hover:scale-105 ${isProfileDropdownOpen ? 'ring-2 ring-white/60' : ''
                                        } ${userProfile.avatarBackground || 'bg-gradient-to-br from-red-600 to-red-900'}`}
                                >
                                    <UserAvatar src={userProfile.avatar} name={userProfile.name} />
                                    {hasUnread && (
                                        <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-red-600 ring-2 ring-black" />
                                    )}
                                </button>

                                {isProfileDropdownOpen && (
                                    <div
                                        className="fixed inset-0 z-[65]"
                                        onClick={() => {
                                            setIsProfileDropdownOpen(false);
                                            setProfileMenuTab('menu');
                                        }}
                                    />
                                )}
                                <div className={`absolute top-[calc(100%+0.75rem)] right-0 ${profileMenuTab === 'notifications' ? 'w-[calc(100vw-2rem)] max-w-xs sm:w-80' : 'w-52'} bg-[#0c0c0e]/95 backdrop-blur-3xl border border-white/10 rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.8)] p-2.5 z-[70] transition-all duration-300 transform origin-top-right select-none ${isProfileDropdownOpen ? 'visible opacity-100 scale-100 translate-y-0 pointer-events-auto' : 'invisible opacity-0 scale-95 -translate-y-2 pointer-events-none'}`}>
                                    {/* Dropdown Arrow */}
                                    <div className="absolute -top-1 right-3 w-2.5 h-2.5 rotate-45 bg-[#0c0c0e] border-t border-l border-white/10 z-[-1]" />

                                    {profileMenuTab === 'menu' ? (
                                        <div className="animate-in fade-in duration-200">
                                            <div className="px-3 py-2 border-b border-white/5 mb-1 text-left">
                                                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Signed in as</p>
                                                <p className="text-xs font-semibold text-white truncate mt-0.5">{userProfile.name || 'Guest'}</p>
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setIsSettingsOpen(true);
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 rounded-xl transition-all duration-200 text-left"
                                            >
                                                <User size={15} className="text-zinc-400" />
                                                Edit Profile
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setIsSettingsOpen(true);
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 rounded-xl transition-all duration-200 text-left"
                                            >
                                                <Settings size={15} className="text-zinc-400" />
                                                Settings
                                            </button>

                                            <button
                                                onClick={async () => {
                                                    setProfileMenuTab('notifications');
                                                    setLoadingDropdownNotifs(true);
                                                    const data = await getNotifications();
                                                    setDropdownNotifications(data);
                                                    setLoadingDropdownNotifs(false);
                                                }}
                                                className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 rounded-xl transition-all duration-200 text-left"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <Bell size={15} className={hasUnread ? "text-red-500" : "text-zinc-400"} />
                                                    <span>Notifications</span>
                                                </div>
                                                {hasUnread && (
                                                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                                )}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="animate-in fade-in duration-200">
                                            <div className="flex items-center justify-between pb-2.5 border-b border-white/5 mb-2 px-1">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => setProfileMenuTab('menu')}
                                                        className="text-zinc-400 hover:text-white p-1 hover:bg-white/10 rounded-lg transition-all"
                                                        title="Back to profile menu"
                                                    >
                                                        <ArrowLeft size={16} />
                                                    </button>
                                                    <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                                                        <Bell size={13} className="text-red-500" /> Notifications
                                                    </h3>
                                                </div>
                                                {dropdownNotifications.some(n => !n.read) && (
                                                    <button
                                                        onClick={async () => {
                                                            setDropdownNotifications(prev => prev.map(n => ({ ...n, read: true })));
                                                            await markNotificationsRead();
                                                            checkUnreadNotifications();
                                                        }}
                                                        className="text-[10px] text-red-500 hover:text-red-400 font-bold uppercase tracking-wider hover:underline transition-all"
                                                    >
                                                        Mark all read
                                                    </button>
                                                )}
                                            </div>

                                            <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-1.5 mt-1 px-0.5">
                                                {loadingDropdownNotifs ? (
                                                    <div className="space-y-2.5 py-3">
                                                        {[...Array(3)].map((_, i) => (
                                                            <div key={i} className="h-12 bg-white/5 rounded-xl animate-pulse" />
                                                        ))}
                                                    </div>
                                                ) : dropdownNotifications.length === 0 ? (
                                                    <div className="py-8 flex flex-col items-center justify-center text-zinc-500 text-center">
                                                        <Inbox size={22} className="mb-1.5 opacity-40 text-zinc-400" />
                                                        <p className="text-xs font-medium text-zinc-400">Your inbox is empty</p>
                                                        <p className="text-[10px] text-zinc-600 mt-0.5">No new notifications</p>
                                                    </div>
                                                ) : (
                                                    dropdownNotifications.map(n => (
                                                        <div
                                                            key={n.id}
                                                            className={`p-2.5 rounded-xl border border-transparent transition-all relative flex flex-col text-left ${!n.read ? 'bg-white/[0.06] border-l-2 border-l-red-600' : 'bg-transparent hover:bg-white/[0.04]'
                                                                }`}
                                                        >
                                                            <div className="flex justify-between items-start gap-2 mb-0.5">
                                                                <p className={`text-xs leading-snug ${!n.read ? 'text-white font-bold' : 'text-zinc-300 font-medium'}`}>
                                                                    {n.title}
                                                                </p>
                                                                {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1 shrink-0" />}
                                                            </div>
                                                            <p className="text-[11px] text-zinc-400 leading-normal line-clamp-2">{n.message}</p>
                                                            <p className="text-[9px] text-zinc-600 mt-1 font-medium">{n.time}</p>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                </nav>
            )}

            {/* Expanding Search Drawer Overlay */}
            <SearchDrawer
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
                disableEscClose={!!selectedMovie || !!selectedPersonId}
                apiKey={apiKey}
                searchHistory={searchHistory}
                onClearHistory={handleClearSearchHistory}
                onRemoveHistoryItem={handleRemoveSearchHistoryItem}
                onSelectMovie={(movie) => {
                    setSelectedMovie(movie);
                }}
                onSelectManga={(mangaId) => {
                    resetFilters();
                    setSelectedCategory("Manga");
                    setSelectedMangaId(mangaId);
                }}
                onSelectPerson={(personId) => {
                    setSelectedPersonId(personId);
                }}
                onSelectCollection={(collectionId) => {
                    handleTmdbCollectionClick(Number(collectionId));
                    setIsSearchOpen(false);
                }}
                onSearchSubmit={(query) => {
                    handleSearchSubmit(query);
                    setIsSearchOpen(false);
                }}
                isAiSearchActive={isAiSearchActive}
                onToggleAiSearch={() => setIsAiSearchActive(!isAiSearchActive)}
                userProfile={userProfile}
            />

            <div className={`flex ${(hasHeroBanner || (activeWatchPartyRoom && watchPartyMovie) || (selectedCategory === "Manga" && activeMangaChapterId)) ? 'pt-0' : 'pt-safe pt-3 md:pt-16'}`}>
                <main className={`flex-1 w-full ${(activeWatchPartyRoom && watchPartyMovie)
                    ? 'h-screen overflow-hidden'
                    : `min-h-[calc(100vh-4rem)] ${isTV ? 'pb-0' : 'pb-24 md:pb-0'}`
                    }`}>
                    {activeWatchPartyRoom && watchPartyMovie ? (
                        <div className={`relative w-full h-full bg-black overflow-hidden animate-in fade-in duration-500 ${isWatchPartyImmersive ? '' : 'flex flex-col lg:flex-row'}`}>
                            <div className={`bg-black transition-all duration-500 ${isWatchPartyImmersive
                                ? 'absolute inset-0 w-full h-full z-0'
                                : 'flex-1 relative h-[56.25vw] max-h-[60vh] lg:h-full lg:max-h-none overflow-y-auto custom-scrollbar'
                                }`}>
                                <Suspense fallback={<div className="w-full h-full flex items-center justify-center bg-black"><Loader2 className="animate-spin text-red-600" size={32} /></div>}>
                                    <MoviePlayer
                                        tmdbId={watchPartyMovie.id}
                                        onClose={handleLeaveWatchParty}
                                        mediaType={watchPartyMovie.media_type || (watchPartyMovie.first_air_date ? 'tv' : 'movie')}
                                        isAnime={!!((watchPartyMovie.genre_ids?.includes(16) || watchPartyMovie.genres?.some((g: any) => g.id === 16)) && watchPartyMovie.original_language === 'ja')}
                                        initialSeason={watchPartyParams.season}
                                        initialEpisode={watchPartyParams.episode}
                                        apiKey={apiKey}
                                        isWatchParty={true}
                                        playState={watchPartyPlayerState}
                                        providerId={watchPartyProviderId}
                                        onProviderChange={setWatchPartyProviderId}
                                        onEpisodeChange={handleWatchPartyEpisodeChange}
                                        onProgress={(data) => {
                                            // Always track local playback time for drift calculation
                                            setWatchPartyGuestTime(data.currentTime);

                                            if (watchPartyHostId === currentUserId) {
                                                setWatchPartyCurrentTime(data.currentTime);

                                                const newState = data.event === 'pause' ? 'pause' : 'play';
                                                if (watchPartyPlayerState !== newState) {
                                                    setWatchPartyPlayerState(newState);
                                                }

                                                const now = Date.now();
                                                if (!(window as any).lastWatchPartyDbUpdate || now - (window as any).lastWatchPartyDbUpdate > 5000) {
                                                    (window as any).lastWatchPartyDbUpdate = now;
                                                    updateWatchPartyRoom(activeWatchPartyRoom, {
                                                        current_time: data.currentTime,
                                                        is_playing: newState === 'play'
                                                    });
                                                }
                                            }

                                            if (watchPartyMovie) {
                                                handleProgressUpdate(watchPartyMovie, data);
                                            }
                                        }}
                                        color="EF4444"
                                        forceProgress={watchPartyForceProgress}
                                        title={watchPartyMovie.title || watchPartyMovie.name}
                                    />
                                </Suspense>
                            </div>
                            <div className={`transition-all duration-500 ${isWatchPartyImmersive
                                ? 'absolute right-4 top-16 bottom-24 w-72 sm:w-80 z-50 rounded-2xl overflow-hidden border-none shadow-none opacity-40 hover:opacity-100'
                                : 'w-full lg:w-80 xl:w-96 shrink-0 h-[calc(100vh-4rem-56.25vw)] lg:h-full border-t lg:border-t-0 border-white/[0.08]'
                                }`}>
                                <WatchPartySection
                                    roomCode={activeWatchPartyRoom}
                                    onLeaveParty={handleLeaveWatchParty}
                                    hostId={watchPartyHostId || ''}
                                    currentUserId={currentUserId}
                                    currentUserName={userProfile.name || 'Guest'}
                                    supabaseClient={getSupabase()}
                                    currentTime={watchPartyCurrentTime}
                                    guestCurrentTime={watchPartyGuestTime}
                                    onSyncProgress={handleWatchPartySync}
                                    hostPlayerState={watchPartyPlayerState}
                                    onSyncState={(state) => setWatchPartyPlayerState(state)}
                                    selectedProviderId={watchPartyProviderId}
                                    onProviderChange={setWatchPartyProviderId}
                                    isImmersive={isWatchPartyImmersive}
                                    onToggleImmersive={() => setIsWatchPartyImmersive(!isWatchPartyImmersive)}
                                    season={watchPartyParams.season}
                                    episode={watchPartyParams.episode}
                                    onSyncEpisode={(s, ep) => setWatchPartyParams({ season: s, episode: ep })}
                                />
                            </div>
                        </div>
                    ) : (
                        <div
                            key={selectedCategory + (currentCollection || '') + (activeCountry?.code || '') + (activeKeyword?.id || '') + (tmdbCollectionId || '') + (searchQuery ? '_search_active' : '')}
                            className={`w-full min-h-full ${isNavigatingBack ? 'ios-page-enter-back' : 'ios-page-enter'}`}
                        >
                            {selectedCategory === "WatchParty" ? (
                                <WatchPartyRoomsPage
                                    apiKey={apiKey}
                                    onJoinRoom={handleJoinWatchParty}
                                />
                            ) : (!searchQuery && selectedCategory !== "History" && GENRES_LIST.includes(selectedCategory) && !currentCollection && !activeCountry && !activeKeyword && !tmdbCollectionId) ? (
                                <GenrePage
                                    genreName={selectedCategory}
                                    apiKey={apiKey}
                                    onMovieClick={setSelectedMovie}
                                    onClose={resetToHome}
                                    isExclusive={isExclusive}
                                />
                            ) : selectedCategory === "LiveTV" ? (<LiveTV userProfile={userProfile} searchQuery={searchQuery} />) : selectedCategory === "Anime" ? (
                                <AnimePage
                                    apiKey={apiKey}
                                    onMovieClick={(m: any) => {
                                        if (m.initial_season) {
                                            setWatchSeason(m.initial_season);
                                            setWatchEpisode(1);
                                        }
                                        setSelectedMovie(m);
                                    }}
                                    searchQuery={searchQuery}
                                    onSearchClear={() => setSearchQuery('')}
                                    initialTab="catalog"
                                    isAiSearchActive={isAiSearchActive}
                                    disableEntryAnimation={isNavigatingBack}
                                    profile={userProfile}
                                />
                            ) : selectedCategory === "AnimeCommunity" ? (
                                <AnimePage
                                    apiKey={apiKey}
                                    onMovieClick={(m: any) => {
                                        if (m.initial_season) {
                                            setWatchSeason(m.initial_season);
                                            setWatchEpisode(1);
                                        }
                                        setSelectedMovie(m);
                                    }}
                                    searchQuery={searchQuery}
                                    onSearchClear={() => setSearchQuery('')}
                                    initialTab="community"
                                    isAiSearchActive={isAiSearchActive}
                                    disableEntryAnimation={isNavigatingBack}
                                    profile={userProfile}
                                />
                            ) : selectedCategory === "Manga" ? (
                                <MangaPage
                                    apiKey={apiKey}
                                    selectedMangaId={selectedMangaId}
                                    onMangaSelect={setSelectedMangaId}
                                    activeChapterId={activeMangaChapterId}
                                    onChapterSelect={setActiveMangaChapterId}
                                    onMovieClick={setSelectedMovie}
                                    onPersonClick={(id, name, isAniList) => {
                                        setSelectedPersonId(id);
                                        setSelectedPersonName(name || null);
                                        setIsPersonAniListStaff(!!isAniList);
                                    }}
                                    onCharacterClick={(id) => {
                                        setSelectedCharacterId(id);
                                    }}
                                    onStudioClick={(id, name, isAnime) => {
                                        setSelectedStudioId(id);
                                        setSelectedStudioName(name);
                                        setIsAnimeStudio(!!isAnime);
                                    }}
                                    searchQuery={searchQuery}
                                    onSearchClear={() => setSearchQuery('')}
                                    isAiSearchActive={isAiSearchActive}
                                    onCloseDetails={() => {
                                        setSelectedMangaId(null);
                                        setActiveMangaChapterId(null);
                                    }}
                                    disableEntryAnimation={isNavigatingBack}
                                    profile={userProfile}
                                />
                            ) : selectedCategory === "Novels" ? (
                                <NovelPage
                                    searchQuery={searchQuery}
                                    onSearchClear={() => setSearchQuery('')}
                                />
                            ) : selectedCategory === "Dramas" ? (
                                <DramaPage
                                    apiKey={apiKey}
                                    onMovieClick={(m: any) => {
                                        if (m.initial_season) {
                                            setWatchSeason(m.initial_season);
                                            setWatchEpisode(1);
                                        }
                                        setSelectedMovie(m);
                                    }}
                                    searchQuery={searchQuery}
                                    onSearchClear={() => setSearchQuery('')}
                                    isAiSearchActive={isAiSearchActive}
                                    disableEntryAnimation={isNavigatingBack}
                                />
                            ) : selectedCategory === "Franchise" ? (
                                <div className="animate-in fade-in duration-750 min-h-screen pb-16 pt-2">
                                    {/* Hero Spotlight Collection */}
                                    {franchiseList.length > 0 && (
                                        (() => {
                                            const heroFranchise = filteredFranchises.find(f => f.backdrop_path) || franchiseList.find(f => f.backdrop_path) || franchiseList[0];
                                            if (!heroFranchise) return null;
                                            return (
                                                <div className="relative w-full h-[55vh] md:h-[65vh] overflow-hidden group mb-10 -mt-4 border-b border-white/5 shadow-inner">
                                                    <div className="absolute inset-0">
                                                        <img
                                                            src={heroFranchise.backdrop_path ? `${TMDB_BACKDROP_BASE}${heroFranchise.backdrop_path}` : `${TMDB_IMAGE_BASE}${heroFranchise.poster_path}`}
                                                            alt={heroFranchise.name}
                                                            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-103"
                                                        />
                                                        <div className="absolute inset-0 bg-gradient-to-t from-[#030303] via-[#030303]/60 to-transparent"></div>
                                                        <div className="absolute inset-0 bg-gradient-to-r from-[#030303] via-[#030303]/40 to-transparent"></div>
                                                    </div>
                                                    <div className="absolute bottom-0 left-0 w-full p-6 md:p-12 z-20 flex flex-col items-start gap-3.5 md:max-w-4xl animate-in slide-in-from-bottom-8 duration-700">
                                                        <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-red-600 text-white shadow-lg shadow-red-600/20">
                                                            Spotlight Franchise
                                                        </span>
                                                        {/* Dynamic Collection Logo in Hero */}
                                                        <FranchiseHeroLogo id={heroFranchise.id} fallbackName={heroFranchise.name} apiKey={apiKey} />
                                                        <div className="flex items-center gap-3 text-xs font-bold text-gray-300">
                                                            <span className="text-green-400 font-extrabold">{heroFranchise.parts?.length || 0} Films</span>
                                                            <span>•</span>
                                                            <span className="px-2 py-0.5 rounded bg-white/10 text-white uppercase text-[9px] tracking-wider">Ultimate Collection</span>
                                                        </div>
                                                        <p className="text-gray-300 text-xs md:text-sm line-clamp-3 md:line-clamp-2 max-w-2xl leading-relaxed drop-shadow-md font-medium">
                                                            {heroFranchise.overview || "Explore the ultimate collection of films in this cinematic universe."}
                                                        </p>
                                                        <div className="flex flex-row items-center gap-3 w-full sm:w-auto mt-2">
                                                            <TvFocusButton
                                                                onClick={() => handleTmdbCollectionClick(heroFranchise.id)}
                                                                className="flex-1 sm:flex-none px-6 py-2.5 text-sm sm:text-base rounded-md font-bold flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] active:scale-95 shadow-md bg-white text-black hover:bg-white/90"
                                                            >
                                                                <Sparkles size={18} /> Deep Dive Universe
                                                            </TvFocusButton>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()
                                    )}

                                    <div className="px-4 md:px-12 max-w-7xl mx-auto">
                                        {/* Title and Search Section */}
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b border-white/5 pb-6">
                                            <div>
                                                <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                                                    <span className="w-2.5 h-8 rounded-full bg-red-600"></span>
                                                    Explore Universes
                                                </h2>
                                                <p className="text-zinc-500 text-xs md:text-sm mt-1">Immerse yourself in cinema's most iconic and expansive film franchises.</p>
                                            </div>

                                            {/* Search bar inside the explorer */}
                                            <div className="relative group w-full md:w-80">
                                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-white transition-colors" size={16} />
                                                <input
                                                    type="text"
                                                    value={franchiseSearchQuery}
                                                    onChange={(e) => setFranchiseSearchQuery(e.target.value)}
                                                    placeholder="Search franchises..."
                                                    className="w-full bg-[#121214] border border-white/5 hover:border-white/10 rounded-full py-2.5 pl-10 pr-4 text-xs md:text-sm focus:outline-none focus:bg-[#161619] focus:border-white/20 transition-all placeholder-gray-500 text-white shadow-inner"
                                                />
                                                {franchiseSearchQuery && (
                                                    <button
                                                        onClick={() => setFranchiseSearchQuery("")}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors"
                                                    >
                                                        <X size={12} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Apple-style Filter Chips */}
                                        <div className="flex gap-2.5 overflow-x-auto pb-4 mb-8 -mx-2 px-2 hide-scrollbar select-none">
                                            {[
                                                { id: "All", label: "All Franchises" },
                                                { id: "Superheroes", label: "Marvel & DC" },
                                                { id: "Sci-Fi", label: "Sci-Fi & Space" },
                                                { id: "Fantasy", label: "Fantasy & Magic" },
                                                { id: "Action", label: "Action & Thrillers" },
                                                { id: "Animation", label: "Animation & Family" }
                                            ].map((chip) => (
                                                <button
                                                    key={chip.id}
                                                    onClick={() => {
                                                        setActiveFranchiseCategory(chip.id);
                                                        setFranchiseSearchQuery("");
                                                    }}
                                                    className={`shrink-0 px-5 py-2 rounded-full text-xs font-bold transition-all duration-300 border ${activeFranchiseCategory === chip.id
                                                        ? 'bg-white border-white text-black shadow-lg shadow-white/10'
                                                        : 'bg-white/5 border-white/5 text-zinc-400 hover:text-white hover:bg-white/10 hover:border-white/10'
                                                        }`}
                                                >
                                                    {chip.label}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Franchise Grid */}
                                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6 lg:gap-8">
                                            {filteredFranchises.map((franchise, idx) => {
                                                const isLast = idx === filteredFranchises.length - 1;
                                                return (
                                                    <FranchiseCard
                                                        key={franchise.id}
                                                        franchise={franchise}
                                                        onClick={() => handleTmdbCollectionClick(franchise.id)}
                                                        refProp={isLast ? lastMovieElementRef : null}
                                                        apiKey={apiKey}
                                                    />
                                                );
                                            })}

                                            {/* Loading skeleton placeholders */}
                                            {loading && [...Array(6)].map((_, i) => (
                                                <div key={i} className="aspect-[16/10] bg-white/5 rounded-2xl animate-pulse border border-white/5"></div>
                                            ))}
                                        </div>

                                        {/* Empty search results fallback */}
                                        {!loading && filteredFranchises.length === 0 && (
                                            <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in duration-500">
                                                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 text-zinc-500 border border-white/5">
                                                    <Layers size={24} />
                                                </div>
                                                <h3 className="text-lg font-bold text-white mb-1">No collections found</h3>
                                                <p className="text-zinc-500 text-xs md:text-sm max-w-sm">Try searching for other popular movie franchises or change the category filter.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : selectedCategory === "Coming" ? (
                                <div className="animate-in fade-in duration-500 px-4 sm:px-8 md:px-12 py-4 md:py-10">
                                    {/* Clean Minimalist Header */}
                                    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 pb-2 text-left">
                                        <div>
                                            <div className="flex items-center gap-2.5 mb-1.5">
                                                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                                                    Upcoming Releases
                                                </h1>
                                                <span className="px-2.5 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-semibold text-white/70 uppercase tracking-wider">
                                                    Calendar
                                                </span>
                                            </div>
                                            <p className="text-xs md:text-sm text-white/55 font-normal">
                                                Track confirmed premiere schedules for upcoming cinematic releases worldwide.
                                            </p>
                                        </div>

                                        {/* Stats Badges */}
                                        <div className="flex items-center gap-2 shrink-0">
                                            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] text-xs text-white/80 font-medium">
                                                <CalendarDays size={13} className="text-red-400" />
                                                <span>{loading && movies.length === 0 ? 'Loading...' : `${movies.length} Premieres`}</span>
                                            </div>
                                            {reminders.length > 0 && (
                                                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/15 text-xs text-red-300 font-medium">
                                                    <Bell size={12} className="text-red-400" fill="currentColor" />
                                                    <span>{reminders.length} Reminders</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {loading && movies.length === 0 ? (
                                        /* Proper Loading Skeleton */
                                        <div className="space-y-8 pt-2 animate-pulse">
                                            {[0, 1].map((g) => (
                                                <div key={g} className="space-y-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="h-7 w-32 rounded-full bg-white/[0.08]" />
                                                        <div className="h-4 w-16 rounded-full bg-white/[0.05]" />
                                                    </div>
                                                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-2.5 sm:gap-x-3.5 gap-y-5 sm:gap-y-6">
                                                        {[...Array(6)].map((_, idx) => (
                                                            <div key={idx} className="flex flex-col gap-2">
                                                                <div className="w-full aspect-[2/3] rounded-2xl bg-white/[0.06]" />
                                                                <div className="h-3.5 w-3/4 rounded-full bg-white/[0.06]" />
                                                                <div className="h-3 w-1/2 rounded-full bg-white/[0.04]" />
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : movies.length > 0 ? (
                                        /* Date-Segregated Release Groups */
                                        <div className="flex flex-col gap-8 md:gap-10 pt-2">
                                            {(() => {
                                                const sorted = [...movies].sort((a, b) => {
                                                    const dateA = a.release_date || "9999-99-99";
                                                    const dateB = b.release_date || "9999-99-99";
                                                    return dateA.localeCompare(dateB);
                                                });

                                                const groups: { date: string; formatted: any; list: Movie[] }[] = [];
                                                sorted.forEach((m) => {
                                                    const d = m.release_date || "TBA";
                                                    const last = groups[groups.length - 1];
                                                    if (last && last.date === d) {
                                                        last.list.push(m);
                                                    } else {
                                                        groups.push({
                                                            date: d,
                                                            formatted: formatReleaseDate(d),
                                                            list: [m]
                                                        });
                                                    }
                                                });

                                                return groups.map((group) => (
                                                    <div key={group.date} className="space-y-3.5">
                                                        {/* Explicit Date Section Header */}
                                                        <div className="flex items-center gap-2.5 select-none">
                                                            <span className="px-3.5 py-1 rounded-full bg-white/[0.08] text-xs font-bold text-white tracking-tight">
                                                                {group.formatted?.day && group.formatted.day !== 'TBA'
                                                                    ? `${group.formatted.day} ${group.formatted.month} ${group.formatted.year}`
                                                                    : 'TBA'}
                                                            </span>
                                                            <span className="text-xs text-white/45 font-medium">
                                                                {group.list.length} {group.list.length === 1 ? 'Release' : 'Releases'}
                                                            </span>
                                                        </div>

                                                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-2.5 sm:gap-x-3.5 gap-y-5 sm:gap-y-6">
                                                            {group.list.map((movie) => (
                                                                <ComingSoonCard
                                                                    key={movie.id}
                                                                    movie={movie}
                                                                    reminders={reminders}
                                                                    toggleReminder={toggleReminder}
                                                                    setSelectedMovie={setSelectedMovie}
                                                                    apiKey={apiKey}
                                                                    isFirstOfDate={false}
                                                                    formattedDate={group.formatted}
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>
                                                ));
                                            })()}
                                        </div>
                                    ) : (
                                        <div className="py-16 flex items-center justify-center">
                                            <div className="liquid-glass-panel rounded-3xl p-7 max-w-sm w-full flex flex-col items-center text-center">
                                                <div className="w-12 h-12 rounded-full bg-white/[0.08] text-white/70 flex items-center justify-center mb-4">
                                                    <CalendarDays size={22} />
                                                </div>
                                                <h3 className="text-base font-bold text-white mb-1.5">No upcoming releases scheduled</h3>
                                                <p className="text-xs text-white/55 leading-relaxed">Check back soon as theatrical schedules update regularly.</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {selectedCategory !== "Coming" && selectedCategory !== "Genres" && selectedCategory !== "Franchise" && (
                                        <>
                                            {!searchQuery && featuredMovie && !tmdbCollectionId && !["People", "Coming", "Collections", "Genres", "Franchise", "Anime", "AnimeCommunity", "Manga", "Deep Dive", "Watchlist", "Favorites", "History"].includes(selectedCategory) && (
                                                <div className="relative w-full h-[54vh] min-h-[400px] max-h-[500px] md:h-[84vh] md:min-h-[580px] md:max-h-[820px] overflow-hidden group select-none bg-[#030303]">
                                                    {/* Backdrop Background */}
                                                    <div className="absolute inset-0">
                                                        <img
                                                            src={featuredMovie.backdrop_path ? `${TMDB_BACKDROP_BASE}${featuredMovie.backdrop_path}` : `${TMDB_IMAGE_BASE}${featuredMovie.poster_path}`}
                                                            alt={featuredMovie.title || featuredMovie.name}
                                                            className="w-full h-full object-cover object-center transition-transform duration-1000 group-hover:scale-[1.03]"
                                                        />
                                                        {/* Clean Cinematic Scrims */}
                                                        <div className="absolute inset-0 bg-gradient-to-t from-[#030303] via-[#030303]/35 to-transparent" />
                                                        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#030303]/90 via-[#030303]/45 to-transparent" />
                                                        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
                                                    </div>

                                                    {/* Foreground Details Overlay */}
                                                    <div className="absolute bottom-8 md:bottom-16 left-0 w-full px-5 sm:px-8 md:px-14 lg:px-16 z-20 flex flex-col items-center text-center md:items-start md:text-left gap-3 md:gap-3.5 md:max-w-2xl animate-in slide-in-from-bottom-8 duration-700 font-sans">
                                                        {featuredLogo ? (
                                                            <img
                                                                src={`https://image.tmdb.org/t/p/w500${featuredLogo}`}
                                                                alt={featuredMovie.title || featuredMovie.name}
                                                                className="max-h-14 md:max-h-24 max-w-[78%] md:max-w-[85%] object-contain object-center md:object-left mx-auto md:mx-0 mb-0.5 drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] animate-in fade-in duration-300"
                                                            />
                                                        ) : (
                                                            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white leading-[1.08] tracking-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
                                                                {featuredMovie.title || featuredMovie.name}
                                                            </h1>
                                                        )}

                                                        {/* Clean Metadata Row */}
                                                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs sm:text-sm font-medium text-white/90 drop-shadow-sm">
                                                            {featuredMovie.vote_average ? (
                                                                <>
                                                                    <span className="flex items-center gap-1 font-semibold text-white">
                                                                        <Star size={13} className="text-amber-400" fill="currentColor" />
                                                                        {featuredMovie.vote_average.toFixed(1)}
                                                                    </span>
                                                                    <span className="text-white/40">·</span>
                                                                </>
                                                            ) : null}
                                                            <span>{featuredMovie.release_date?.split('-')[0] || featuredMovie.first_air_date?.split('-')[0] || 'TBA'}</span>
                                                            <span className="text-white/40">·</span>
                                                            <span>{featuredMovie.media_type === 'tv' || (!featuredMovie.release_date && featuredMovie.first_air_date) ? 'TV Series' : 'Movie'}</span>
                                                            {(() => {
                                                                const genres = (featuredMovie.genre_ids || []).map(id => GENRES_MAP[id]).filter(Boolean).slice(0, 2);
                                                                return genres.length > 0 ? (
                                                                    <>
                                                                        <span className="text-white/40">·</span>
                                                                        <span className="text-white/85">{genres.join(', ')}</span>
                                                                    </>
                                                                ) : null;
                                                            })()}
                                                        </div>

                                                        {/* Concise Overview */}
                                                        <p className="text-white/80 text-xs sm:text-sm md:text-[15px] line-clamp-2 md:line-clamp-3 max-w-xl leading-relaxed drop-shadow-sm">
                                                            {featuredMovie.overview}
                                                        </p>

                                                        {/* Action Buttons */}
                                                        <div className="flex flex-row items-center justify-center md:justify-start gap-3 w-full md:w-auto mt-1">
                                                            {isExclusive && (
                                                                <TvFocusButton
                                                                    onClick={() => setSelectedMovie(featuredMovie)}
                                                                    className="px-5 sm:px-6 py-2.5 text-xs sm:text-sm rounded-full font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-all hover:scale-[1.02] active:scale-95 shadow-lg bg-white text-black hover:bg-white/90"
                                                                >
                                                                    <Play size={15} fill="currentColor" />
                                                                    <span>Play</span>
                                                                </TvFocusButton>
                                                            )}
                                                            <TvFocusButton
                                                                onClick={() => setSelectedMovie(featuredMovie)}
                                                                className="px-5 sm:px-6 py-2.5 text-xs sm:text-sm rounded-full font-semibold flex items-center justify-center gap-2 whitespace-nowrap bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition-all hover:scale-[1.02] active:scale-95"
                                                            >
                                                                <Info size={15} />
                                                                <span>More info</span>
                                                            </TvFocusButton>
                                                        </div>
                                                    </div>

                                                    {/* Bottom-Right Trending Badge + Carousel Dots */}
                                                    <div className="hidden md:flex flex-col items-end gap-3.5 absolute right-14 bottom-12 z-30">
                                                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur-md shadow-lg">
                                                            <span className="px-1.5 py-0.5 rounded bg-red-600 text-[10px] font-black tracking-wider text-white uppercase">TOP 10</span>
                                                            <span className="text-xs font-medium text-white/90">#{featuredIndex + 1} in Trending</span>
                                                        </div>
                                                        {featuredMovies.length > 1 && (
                                                            <div className="flex flex-row items-center gap-1.5 pr-1">
                                                                {featuredMovies.map((_, i) => (
                                                                    <button
                                                                        key={i}
                                                                        aria-label={`Slide ${i + 1}`}
                                                                        onClick={() => setFeaturedIndex(i)}
                                                                        className={`h-1.5 rounded-full transition-all duration-300 ${featuredIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'}`}
                                                                    />
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Mobile Carousel Dots */}
                                                    {featuredMovies.length > 1 && (
                                                        <div className="flex md:hidden absolute left-1/2 -translate-x-1/2 bottom-2.5 z-30 flex-row items-center gap-1.5">
                                                            {featuredMovies.map((_, i) => (
                                                                <button
                                                                    key={i}
                                                                    aria-label={`Slide ${i + 1}`}
                                                                    onClick={() => setFeaturedIndex(i)}
                                                                    className={`h-1.5 rounded-full transition-all duration-300 ${featuredIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/55'}`}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {!searchQuery && !featuredMovie && loading && !tmdbCollectionId && !["People", "Coming", "Collections", "Genres", "Franchise", "Anime", "AnimeCommunity", "Manga", "Deep Dive", "Watchlist", "Favorites", "History"].includes(selectedCategory) && (
                                                <div className="relative w-full h-[54vh] min-h-[400px] max-h-[500px] md:h-[84vh] md:min-h-[580px] md:max-h-[820px] bg-zinc-900/40 overflow-hidden animate-pulse">
                                                    <div className="absolute bottom-8 md:bottom-16 left-0 w-full px-5 sm:px-8 md:px-14 lg:px-16 flex flex-col items-center text-center md:items-start md:text-left gap-3 md:gap-3.5 md:max-w-2xl">
                                                        <div className="h-10 md:h-16 w-56 md:w-96 bg-white/10 rounded-xl" />
                                                        <div className="h-3.5 w-48 bg-white/10 rounded-full" />
                                                        <div className="space-y-1.5 w-full max-w-xl">
                                                            <div className="h-3 w-full bg-white/[0.07] rounded" />
                                                            <div className="h-3 w-4/5 mx-auto md:mx-0 bg-white/[0.07] rounded" />
                                                        </div>
                                                        <div className="flex items-center justify-center md:justify-start gap-3 pt-1">
                                                            <div className="h-10 w-28 bg-white/15 rounded-full" />
                                                            <div className="h-10 w-32 bg-white/10 rounded-full" />
                                                        </div>
                                                    </div>
                                                    <div className="hidden md:flex items-center gap-1.5 absolute right-14 bottom-12">
                                                        <div className="h-1.5 w-5 bg-white/25 rounded-full" />
                                                        <div className="h-1.5 w-1.5 bg-white/10 rounded-full" />
                                                        <div className="h-1.5 w-1.5 bg-white/10 rounded-full" />
                                                    </div>
                                                </div>
                                            )}



                                            <div className="px-4 md:px-12 pt-3 pb-8 md:py-8 space-y-8 relative z-10">
                                                {fetchError && !loading && !searchQuery && movies.length === 0 && (
                                                    <div className="px-4 py-20 flex items-center justify-center">
                                                        <div className="liquid-glass-panel rounded-3xl p-7 max-w-sm w-full flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-300">
                                                            <div className="w-12 h-12 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center mb-4">
                                                                <CloudOff size={22} />
                                                            </div>
                                                            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mb-1.5">Connection Issues</h3>
                                                            <p className="text-xs text-white/55 leading-relaxed mb-5">We're having trouble reaching the movie database. Your internet might be unstable.</p>
                                                            <button onClick={() => fetchMovies(1, false)} className="flex items-center gap-2 px-5 py-2.5 liquid-glass-active hover:bg-white/[0.16] rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer">
                                                                <RefreshCcw size={14} />
                                                                <span>Retry Connection</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}

                                                {!searchQuery && selectedCategory === "All" && !currentCollection && !activeCountry && !activeKeyword && !tmdbCollectionId ? (
                                                    <div className="space-y-4 animate-in fade-in duration-700 -mx-4 md:-mx-12">
                                                        {topMovies.length === 0 && loading ? (
                                                            <div className="mb-8 px-4 md:px-12 animate-pulse">
                                                                <div className="h-5 w-48 bg-white/10 rounded mb-4" />
                                                                <div className="flex gap-3 md:gap-6 overflow-hidden pb-4">
                                                                    {[...Array(7)].map((_, i) => (
                                                                        <div key={i} className="w-[105px] sm:w-[120px] md:w-[128px] shrink-0 aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl" />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ) : topMovies.length > 0 && (
                                                            <RankingRow title="Today's Top 10 Movies" items={topMovies} icon={TrendingUp} onMovieClick={setSelectedMovie} />
                                                        )}
                                                        {topShows.length > 0 && (
                                                            <RankingRow title="Global Trending TV Series" items={topShows} icon={Tv} onMovieClick={setSelectedMovie} />
                                                        )}

                                                        {/* OTT Platforms Hub Row */}
                                                        {ottPlatforms.length > 0 && (
                                                            <div className="mb-10 px-4 md:px-12">
                                                                <div className="flex items-center mb-4">
                                                                    <h3 className="text-lg font-bold text-white tracking-tight select-none">
                                                                        Your Platforms
                                                                    </h3>
                                                                </div>
                                                                {loadingPlatforms ? (
                                                                    <div className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar">
                                                                        {[...Array(6)].map((_, i) => (
                                                                            <div key={i} className="shrink-0 w-20 h-20 bg-white/5 rounded-2xl animate-pulse border border-white/5"></div>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <div className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar scroll-smooth">
                                                                        {ottPlatforms.map(platform => (
                                                                            <OttPlatformItem
                                                                                key={platform.provider_id}
                                                                                platform={platform}
                                                                                onClick={() => {
                                                                                    setActiveOtt(platform.provider_id);
                                                                                    setActiveProvider(platform);
                                                                                }}
                                                                            />
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        <ContinueWatchingRow
                                                            watchedMovies={watched}
                                                            onMovieClick={setSelectedMovie}
                                                            onExpand={() => setExpandedCategory({ title: "Continue Watching", items: watched.filter(m => m.play_progress && m.play_progress > 0 && m.play_progress < 95) })}
                                                        />

                                                        {missedSequels.length > 0 && (
                                                            <MovieRow
                                                                title="Missed Sequels & Next Seasons"
                                                                movies={missedSequels}
                                                                onMovieClick={setSelectedMovie}
                                                                sortOption={sortOption}
                                                                selectedLanguage={selectedLanguage}
                                                                onExpand={() => setExpandedCategory({ title: "Missed Sequels & Next Seasons", items: missedSequels })}
                                                            />
                                                        )}

                                                        {watched.length > 0 && (
                                                            <MovieRow
                                                                title="Watch Again"
                                                                movies={watched.filter(m => !m.play_progress || m.play_progress >= 95)}
                                                                onMovieClick={setSelectedMovie}
                                                                sortOption={sortOption}
                                                                selectedLanguage={selectedLanguage}
                                                                onExpand={() => setExpandedCategory({ title: "Watch Again", items: watched.filter(m => !m.play_progress || m.play_progress >= 95) })}
                                                            />
                                                        )}

                                                        {recBaseMovie && recommendations.length > 0 && (
                                                            <MovieRow
                                                                title={`Because You Watched ${recBaseMovie.title || recBaseMovie.name}`}
                                                                movies={recommendations}
                                                                onMovieClick={setSelectedMovie}
                                                                sortOption={sortOption}
                                                                selectedLanguage={selectedLanguage}
                                                                onExpand={() => setExpandedCategory({
                                                                    title: `Because You Watched ${recBaseMovie.title || recBaseMovie.name}`,
                                                                    items: recommendations,
                                                                    endpoint: `${TMDB_BASE_URL}/${recBaseMovie.media_type || (recBaseMovie.first_air_date ? 'tv' : 'movie')}/${recBaseMovie.id}/recommendations`,
                                                                    mediaType: recBaseMovie.media_type || (recBaseMovie.first_air_date ? 'tv' : 'movie')
                                                                })}
                                                            />
                                                        )}

                                                        <PopularGenresRow apiKey={apiKey} onGenreSelect={(genreName) => { resetFilters(); setSelectedCategory(genreName); }} />

                                                        {activeCategories.slice(2).map(cat => {
                                                            if (cat.type === 'header') {
                                                                return (
                                                                    <div key={cat.id} className="pt-10 pb-1 px-4 md:px-12 animate-in fade-in duration-500 text-left">
                                                                        <h2 className="text-xs md:text-sm font-semibold tracking-[0.25em] text-zinc-500 uppercase">
                                                                            {cat.title}
                                                                        </h2>
                                                                    </div>
                                                                );
                                                            }
                                                            return (
                                                                <MovieRow
                                                                    key={cat.id}
                                                                    title={cat.title}
                                                                    endpoint={cat.endpoint}
                                                                    mediaType={cat.mediaType}
                                                                    apiKey={apiKey}
                                                                    onMovieClick={setSelectedMovie}
                                                                    sortOption={sortOption}
                                                                    selectedLanguage={selectedLanguage}
                                                                    onExpand={() => setExpandedCategory({ title: cat.title, items: [], endpoint: cat.endpoint, mediaType: cat.mediaType })}
                                                                />
                                                            );
                                                        })}
                                                        {/* Category Row Skeletons as Loader at the bottom */}
                                                        <div className="space-y-4 animate-pulse mt-8 pb-10">
                                                            <div className="flex items-center gap-2 px-4 md:px-12 mb-4">
                                                                <div className="w-1.5 h-5 bg-zinc-800 rounded-full"></div>
                                                                <div className="h-5 w-40 bg-zinc-800 rounded-full"></div>
                                                            </div>
                                                            <div className="flex gap-5 overflow-hidden px-4 md:px-12">
                                                                {[...Array(6)].map((_, i) => (
                                                                    <div key={i} className="w-[125px] sm:w-[145px] md:w-[150px] shrink-0 aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl"></div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-8">
                                                        {!searchQuery && !["People", "Coming", "Collections", "Genres", "Franchise", "Anime", "AnimeCommunity", "Manga", "Watchlist", "Favorites", "History"].includes(selectedCategory) && !tmdbCollectionId ? (
                                                            <div className="space-y-4 animate-in fade-in duration-700 -mx-4 md:-mx-12">
                                                                {activeCategoryRows.map(cat => (
                                                                    <MovieRow
                                                                        key={cat.id}
                                                                        title={cat.title}
                                                                        endpoint={cat.endpoint}
                                                                        mediaType={cat.mediaType}
                                                                        apiKey={apiKey}
                                                                        onMovieClick={setSelectedMovie}
                                                                        sortOption={sortOption}
                                                                        selectedLanguage={selectedLanguage}
                                                                        onExpand={() => setExpandedCategory({ title: cat.title, items: [], endpoint: cat.endpoint, mediaType: cat.mediaType })}
                                                                    />
                                                                ))}
                                                                <div className="space-y-4 animate-pulse mt-8 pb-10">
                                                                    <div className="flex items-center gap-2 px-4 md:px-12 mb-4">
                                                                        <div className="w-1.5 h-5 bg-zinc-800 rounded-full"></div>
                                                                        <div className="h-5 w-40 bg-zinc-800 rounded-full"></div>
                                                                    </div>
                                                                    <div className="flex gap-5 overflow-hidden px-4 md:px-12">
                                                                        {[...Array(6)].map((_, i) => (
                                                                            <div key={i} className="w-[125px] sm:w-[145px] md:w-[150px] shrink-0 aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl"></div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                {searchQuery ? (
                                                                    <SearchPage
                                                                        initialQuery={searchQuery}
                                                                        onQueryChange={(q) => {
                                                                            setSearchQuery(q);
                                                                            setSearchInput(q);
                                                                        }}
                                                                        onClearSearch={() => {
                                                                            resetFilters();
                                                                            resetToHome();
                                                                        }}
                                                                        apiKey={apiKey}
                                                                        isAiSearchActive={isAiSearchActive}
                                                                        onToggleAiSearch={() => setIsAiSearchActive(!isAiSearchActive)}
                                                                        onSelectMovie={setSelectedMovie}
                                                                        onSelectManga={(mangaId) => {
                                                                            resetFilters();
                                                                            setSelectedCategory("Manga");
                                                                            setSelectedMangaId(mangaId);
                                                                        }}
                                                                        onSelectPerson={(personId) => setSelectedPersonId(personId)}
                                                                        onSelectCollection={(colId) => handleTmdbCollectionClick(Number(colId))}
                                                                        watched={watched}
                                                                        onToggleWatched={handleToggleWatched}
                                                                    />
                                                                ) : (
                                                                    <>
                                                                        {matchingCollections.length > 0 && (
                                                                            <div className="space-y-6 -mx-4 md:-mx-12">
                                                                                {matchingCollections.map(cat => (
                                                                                    <MovieRow
                                                                                        key={cat.id}
                                                                                        title={cat.title}
                                                                                        endpoint={cat.endpoint}
                                                                                        mediaType={cat.mediaType}
                                                                                        apiKey={apiKey}
                                                                                        onMovieClick={setSelectedMovie}
                                                                                        sortOption={sortOption}
                                                                                        selectedLanguage={selectedLanguage}
                                                                                        onExpand={() => setExpandedCategory({ title: cat.title, items: [], endpoint: cat.endpoint, mediaType: cat.mediaType })}
                                                                                    />
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                        {["Watchlist", "Favorites", "History"].includes(selectedCategory) && (
                                                                            <div className="relative z-30 mb-6 pt-2 md:pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-in fade-in duration-300">
                                                                                <div className="flex items-center gap-3.5">
                                                                                    <div className="w-10 h-10 rounded-full bg-white/[0.08] text-white/85 flex items-center justify-center shrink-0">
                                                                                        {selectedCategory === "Watchlist" ? <Bookmark size={18} /> : selectedCategory === "Favorites" ? <Heart size={18} /> : <History size={18} />}
                                                                                    </div>
                                                                                    <div>
                                                                                        <div className="flex items-center gap-2.5">
                                                                                            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                                                                                                {selectedCategory === "Watchlist" ? "My Watchlist" : selectedCategory === "Favorites" ? "My Favorites" : "Watch History"}
                                                                                            </h1>
                                                                                            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.07] text-[11px] font-semibold text-white/70">
                                                                                                {movies.length}
                                                                                            </span>
                                                                                        </div>
                                                                                        <p className="text-xs text-white/50 mt-0.5">
                                                                                            {selectedCategory === "Watchlist"
                                                                                                ? "Titles you saved to watch later"
                                                                                                : selectedCategory === "Favorites"
                                                                                                    ? "Your favorite movies and series"
                                                                                                    : "Recently watched titles"}
                                                                                        </p>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                                                    <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                                                                                        {(["Watchlist", "Favorites", "History"] as const).map((tab) => {
                                                                                            const active = selectedCategory === tab;
                                                                                            return (
                                                                                                <button
                                                                                                    key={tab}
                                                                                                    onClick={() => { resetFilters(); setSelectedCategory(tab); }}
                                                                                                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${active
                                                                                                        ? 'liquid-glass-active'
                                                                                                        : 'bg-white/[0.06] text-white/65 hover:text-white hover:bg-white/[0.12]'
                                                                                                        }`}
                                                                                                >
                                                                                                    {tab}
                                                                                                </button>
                                                                                            );
                                                                                        })}
                                                                                    </div>

                                                                                    {/* Library Sort Dropdown */}
                                                                                    <div className="relative shrink-0">
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => setIsLibrarySortOpen(!isLibrarySortOpen)}
                                                                                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/85 hover:text-white transition-all active:scale-95 cursor-pointer"
                                                                                        >
                                                                                            <Filter size={12} className="text-white/65" />
                                                                                            <span>
                                                                                                {librarySort === 'recent'
                                                                                                    ? 'Newest'
                                                                                                    : librarySort === 'oldest'
                                                                                                        ? 'Oldest'
                                                                                                        : librarySort === 'rating'
                                                                                                            ? 'Top Rated'
                                                                                                            : librarySort === 'release_new'
                                                                                                                ? 'Release Year'
                                                                                                                : 'A–Z'}
                                                                                            </span>
                                                                                            <ChevronDown size={12} className={`text-white/55 transition-transform duration-200 ${isLibrarySortOpen ? 'rotate-180' : ''}`} />
                                                                                        </button>

                                                                                        {isLibrarySortOpen && (
                                                                                            <>
                                                                                                <div className="fixed inset-0 z-40" onClick={() => setIsLibrarySortOpen(false)} />
                                                                                                <div className="absolute right-0 mt-2 w-48 liquid-glass-panel rounded-2xl p-1.5 z-50 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-2 duration-200 origin-top-right">
                                                                                                    {[
                                                                                                        { id: 'recent' as const, label: 'Newest to Oldest' },
                                                                                                        { id: 'oldest' as const, label: 'Oldest to Newest' },
                                                                                                        { id: 'rating' as const, label: 'Highest Rated' },
                                                                                                        { id: 'release_new' as const, label: 'Release Year' },
                                                                                                        { id: 'title' as const, label: 'Title (A–Z)' },
                                                                                                    ].map((opt) => (
                                                                                                        <button
                                                                                                            key={opt.id}
                                                                                                            type="button"
                                                                                                            onClick={() => {
                                                                                                                setLibrarySort(opt.id);
                                                                                                                setIsLibrarySortOpen(false);
                                                                                                            }}
                                                                                                            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center justify-between cursor-pointer ${
                                                                                                                librarySort === opt.id
                                                                                                                    ? 'liquid-glass-active'
                                                                                                                    : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                                                                                                            }`}
                                                                                                        >
                                                                                                            <span>{opt.label}</span>
                                                                                                            {librarySort === opt.id && <Check size={12} />}
                                                                                                        </button>
                                                                                                    ))}
                                                                                                </div>
                                                                                            </>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                        {["Watchlist", "Favorites", "History"].includes(selectedCategory) && movies.length === 0 ? (
                                                                            <div className="py-16 flex items-center justify-center">
                                                                                <div className="liquid-glass-panel rounded-3xl p-7 max-w-sm w-full flex flex-col items-center text-center">
                                                                                    <div className="w-12 h-12 rounded-full bg-white/[0.08] text-white/70 flex items-center justify-center mb-4">
                                                                                        {selectedCategory === "Watchlist" ? <Bookmark size={20} /> : selectedCategory === "Favorites" ? <Heart size={20} /> : <History size={20} />}
                                                                                    </div>
                                                                                    <h3 className="text-base font-bold text-white mb-1.5">
                                                                                        No {selectedCategory.toLowerCase()} yet
                                                                                    </h3>
                                                                                    <p className="text-xs text-white/55 leading-relaxed mb-5">
                                                                                        {selectedCategory === "Watchlist"
                                                                                            ? "Save movies and shows to your watchlist to find them easily here."
                                                                                            : selectedCategory === "Favorites"
                                                                                                ? "Heart your favorite titles and they will appear here."
                                                                                                : "Titles you watch will show up in your history."}
                                                                                    </p>
                                                                                    <button
                                                                                        onClick={resetToHome}
                                                                                        className="px-5 py-2 rounded-full liquid-glass-active hover:bg-white/[0.16] text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                                                                                    >
                                                                                        Explore Titles
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-2.5 sm:gap-x-3.5 gap-y-5 sm:gap-y-6 animate-in fade-in duration-700">
                                                                            {movies.map((movie, idx) => (
                                                                                <div key={`${movie.id}-${idx}`} ref={idx === movies.length - 1 ? lastMovieElementRef : null} className="animate-in fade-in zoom-in-95 duration-500" style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}>
                                                                                    {selectedCategory !== "People" ? (
                                                                                        <MovieCard
                                                                                            movie={movie}
                                                                                            onClick={setSelectedMovie}
                                                                                            isWatched={watched.some(m => m.id === movie.id)}
                                                                                            onToggleWatched={handleToggleWatched}
                                                                                            horizontal={false}
                                                                                            className="w-full"
                                                                                        />
                                                                                    ) : (
                                                                                        <PersonCard person={movie} onClick={(id) => setSelectedPersonId(id)} />
                                                                                    )}
                                                                                </div>
                                                                            ))}
                                                                            {loading && [...Array(12)].map((_, i) => <MovieSkeleton key={`skel-${i}`} isAi={isAiSearchActive} />)}
                                                                        </div>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                )}

                                                {!loading && !fetchError && !searchQuery && movies.length === 0 && !["Watchlist", "Favorites", "History"].includes(selectedCategory) && (
                                                    <div className="text-center py-20 opacity-50 flex flex-col items-center animate-in fade-in zoom-in">
                                                        <Ghost size={48} className="mb-4 text-white/20" /> <p>No results found.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </main>
            </div>

            {tmdbCollectionId && (
                <CollectionPage
                    key={tmdbCollectionId}
                    collectionId={tmdbCollectionId}
                    onClose={() => {
                        setTmdbCollectionId(null);
                    }}
                    apiKey={apiKey}
                    onMovieClick={(m) => {
                        setSelectedMovie(m);
                    }}
                    watched={watched}
                    onToggleWatched={handleToggleWatched}
                />
            )}

            {selectedMovie && (
                <MoviePage
                    key={selectedMovie.id}
                    movie={watched.find(m => m.id === selectedMovie.id) || selectedMovie}
                    onScrollChange={setIsMovieDetailsScrolled}
                    onClose={() => {
                        setSelectedMovie(null);
                        setIsMovieDetailsScrolled(false);
                        setActiveDetailsTab("overview");
                        setShowDetailsCast(false);
                        setShowDetailsCrew(false);
                        setIsWatching(false);
                    }}
                    apiKey={apiKey}
                    onPersonClick={(id, name, isAniList) => {
                        setSelectedPersonId(id);
                        setSelectedPersonName(name || null);
                        setIsPersonAniListStaff(!!isAniList);
                    }}
                    onStudioClick={(id, name, isAnime) => {
                        setSelectedStudioId(id);
                        setSelectedStudioName(name);
                        setIsAnimeStudio(!!isAnime);
                    }}
                    onCharacterClick={(id) => {
                        setSelectedCharacterId(id);
                    }}
                    onToggleWatchlist={(m) => toggleList(watchlist, setWatchlist, 'movieverse_watchlist', m)}
                    isWatchlisted={watchlist.some(m => m.id === selectedMovie.id)}
                    onToggleFavorite={(m) => toggleList(favorites, setFavorites, 'movieverse_favorites', m)}
                    isFavorite={favorites.some(m => m.id === selectedMovie.id)}
                    onToggleWatched={handleToggleWatched}
                    isWatched={watched.some(m => m.id === selectedMovie.id)}
                    onSwitchMovie={(m) => {
                        setSelectedMovie(m);
                        setActiveDetailsTab("overview");
                        setShowDetailsCast(false);
                        setShowDetailsCrew(false);
                        setIsWatching(false);
                    }}
                    onOpenListModal={() => { }}
                    userProfile={userProfile}
                    onKeywordClick={handleKeywordClick}
                    onCollectionClick={handleTmdbCollectionClick}
                    onCompare={(m) => { setIsComparisonOpen(true); setComparisonBaseMovie(m); }}
                    appRegion={appRegion}
                    onProgress={handleProgressUpdate}
                    onStartWatchParty={handleStartWatchParty}
                    initialShowPlayer={isWatching}
                    initialPlayParams={{ season: watchSeason, episode: watchEpisode }}
                    onPlayStateChange={(playing, s, e) => {
                        setIsWatching(playing);
                        if (s !== undefined) setWatchSeason(s);
                        if (e !== undefined) setWatchEpisode(e);
                        if (!playing && typeof window !== 'undefined' && window.location.pathname.includes('/watch')) {
                            const cleanPath = window.location.pathname.replace(/\/watch.*$/, '');
                            if (cleanPath && window.location.pathname !== cleanPath) {
                                window.history.replaceState(null, '', cleanPath);
                            }
                        }
                    }}
                    activeTab={activeDetailsTab}
                    onTabChange={setActiveDetailsTab}
                    showFullCast={showDetailsCast}
                    onShowFullCastChange={setShowDetailsCast}
                    showFullCrew={showDetailsCrew}
                    onShowFullCrewChange={setShowDetailsCrew}
                />
            )}
            <PersonPage
                key={(selectedPersonId || 0) + (selectedPersonName || '')}
                personId={selectedPersonId || 0}
                personName={selectedPersonName}
                isAniListStaff={isPersonAniListStaff}
                onClose={() => {
                    setSelectedPersonId(null);
                    setSelectedPersonName(null);
                    setIsPersonAniListStaff(false);
                }}
                apiKey={apiKey}
                onMovieClick={(m) => { setSelectedPersonId(null); setSelectedPersonName(null); setIsPersonAniListStaff(false); setSelectedMovie(m); }}
                onCharacterClick={(id) => { setSelectedPersonId(null); setSelectedPersonName(null); setIsPersonAniListStaff(false); setSelectedCharacterId(id); }}
                onMangaSelect={(id) => {
                    setSelectedPersonId(null);
                    setSelectedPersonName(null);
                    setIsPersonAniListStaff(false);
                    setSelectedMovie(null);
                    setSelectedCategory("Manga");
                    setSelectedMangaId(String(id));
                }}
            />
            {selectedCharacterId && (
                <CharacterPage
                    key={selectedCharacterId}
                    characterId={selectedCharacterId}
                    onClose={() => {
                        setSelectedCharacterId(null);
                    }}
                    apiKey={apiKey}
                    onMovieClick={(m) => {
                        setSelectedCharacterId(null);
                        setSelectedMovie(m);
                    }}
                    onPersonClick={(id, name, isAniList) => {
                        setSelectedCharacterId(null);
                        setSelectedPersonId(id);
                        setSelectedPersonName(name || null);
                        setIsPersonAniListStaff(!!isAniList);
                    }}
                    onMangaSelect={(id) => {
                        setSelectedCharacterId(null);
                        setSelectedMovie(null);
                        setSelectedCategory("Manga");
                        setSelectedMangaId(String(id));
                    }}
                />
            )}
            {(selectedStudioId || selectedStudioName) && (
                <StudioPage
                    studioId={selectedStudioId}
                    studioName={selectedStudioName}
                    isAnime={isAnimeStudio}
                    onClose={() => {
                        setSelectedStudioId(null);
                        setSelectedStudioName(null);
                        setIsAnimeStudio(false);
                    }}
                    apiKey={apiKey}
                    onMovieClick={(m) => {
                        setSelectedStudioId(null);
                        setSelectedStudioName(null);
                        setIsAnimeStudio(false);
                        setSelectedMovie(m);
                    }}
                    onMangaSelect={(id) => {
                        setSelectedStudioId(null);
                        setSelectedStudioName(null);
                        setIsAnimeStudio(false);
                        setSelectedMovie(null);
                        setSelectedCategory("Manga");
                        setSelectedMangaId(String(id));
                    }}
                />
            )}
            {activeOtt && activeProvider && (
                <ExplorePage
                    apiKey={apiKey}
                    onMovieClick={setSelectedMovie}
                    userProfile={userProfile}
                    appRegion={appRegion}
                    initialOtt={activeOtt}
                    initialProvider={activeProvider}
                    onClose={() => { setActiveOtt(null); setActiveProvider(null); }}
                    onStudioClick={(id, name, isAnime) => {
                        setSelectedStudioId(id);
                        setSelectedStudioName(name);
                        setIsAnimeStudio(!!isAnime);
                    }}
                />
            )}
            <ComparisonModal isOpen={isComparisonOpen} onClose={() => setIsComparisonOpen(false)} baseMovie={comparisonBaseMovie} apiKey={apiKey} />
            <ExpandedCategoryModal
                isOpen={expandedCategory !== null}
                onClose={() => setExpandedCategory(null)}
                title={expandedCategory?.title || ""}
                mode="movie"
                initialItems={expandedCategory?.items || []}
                apiKey={apiKey}
                endpoint={expandedCategory?.endpoint}
                mediaType={expandedCategory?.mediaType}
                onItemClick={setSelectedMovie}
                onToggleWatched={handleToggleWatched}
                watched={watched}
                sortOption={sortOption}
                selectedLanguage={selectedLanguage}
                renderItem={(item) => (
                    <MovieCard
                        movie={item}
                        onClick={setSelectedMovie}
                        isWatched={watched.some(m => m.id === item.id)}
                        onToggleWatched={handleToggleWatched}
                        className="w-full"
                    />
                )}
            />
            <SettingsPage isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} apiKey={apiKey} setApiKey={(k) => saveSettings(k)} maturityRating={maturityRating} setMaturityRating={setMaturityRating} profile={userProfile} onUpdateProfile={setUserProfile} onLogout={handleLogout} searchHistory={searchHistory} setSearchHistory={(h) => { setSearchHistory(h); localStorage.setItem('movieverse_search_history', JSON.stringify(h)); }} watchedMovies={watched} setWatchedMovies={(m) => { setWatched(m); localStorage.setItem('movieverse_watched', JSON.stringify(m)); }} watchlist={watchlist} setWatchlist={(w) => { setWatchlist(w); localStorage.setItem('movieverse_watchlist', JSON.stringify(w)); }} favorites={favorites} setFavorites={(f) => { setFavorites(f); localStorage.setItem('movieverse_favorites', JSON.stringify(f)); }} onSelectMovie={setSelectedMovie} />
            <NotificationModal isOpen={isNotificationOpen} onClose={() => setIsNotificationOpen(false)} onUpdate={checkUnreadNotifications} userProfile={userProfile} />

            {/* Join Watch Party Modal */}
            <div className={`fixed inset-0 z-[120] flex items-center justify-center p-4 transition-all duration-300 ${isWatchPartyJoinOpen ? 'visible opacity-100 pointer-events-auto bg-black/80 backdrop-blur-xl' : 'invisible opacity-0 pointer-events-none bg-black/0 backdrop-blur-none'}`}>
                <div className={`bg-[#0f0f10] border border-white/10 p-8 rounded-3xl w-full max-w-[400px] shadow-2xl relative transition-all duration-300 transform ${isWatchPartyJoinOpen ? 'scale-100 opacity-100 pointer-events-auto' : 'scale-95 opacity-0 translate-y-4 pointer-events-none'}`}>
                    <button
                        onClick={() => { setIsWatchPartyJoinOpen(false); setJoinRoomCode(''); setJoinRoomError(''); }}
                        className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"
                    >
                        <X size={20} />
                    </button>
                    <h3 className="text-xl font-black text-white mb-2 flex items-center gap-2">
                        <Users className="text-purple-500" /> Join Watch Party
                    </h3>
                    <p className="text-xs text-gray-500 mb-6 font-light">Enter a room code below to join a synchronized watch session.</p>

                    {joinRoomError && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold p-3 rounded-xl mb-4">
                            {joinRoomError}
                        </div>
                    )}

                    <div className="space-y-4">
                        <input
                            type="text"
                            maxLength={5}
                            value={joinRoomCode}
                            onChange={(e) => setJoinRoomCode(e.target.value.toUpperCase())}
                            placeholder="e.g. A8B9C"
                            className="w-full h-12 bg-black/40 border border-white/10 rounded-xl px-4 text-center text-lg font-black tracking-widest text-purple-400 focus:outline-none focus:border-purple-500/50 transition-colors uppercase placeholder-gray-700"
                        />
                        <button
                            onClick={() => handleJoinWatchParty(joinRoomCode)}
                            disabled={watchPartyIsLoading || !joinRoomCode.trim()}
                            className="w-full h-12 bg-purple-600 hover:bg-purple-700 active:scale-95 disabled:bg-white/5 disabled:text-gray-500 text-white font-bold text-sm tracking-wide rounded-xl shadow-lg shadow-purple-900/20 transition-all flex items-center justify-center gap-2"
                        >
                            {watchPartyIsLoading ? <Loader2 className="animate-spin" size={18} /> : 'Enter Room'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile More Sheet Backdrop */}
            <div
                className={`fixed inset-0 z-[75] ${isTV ? 'hidden' : 'md:hidden'} transition-all duration-300 ${isBrowseOpen ? 'visible opacity-100 pointer-events-auto bg-black/55 backdrop-blur-sm' : 'invisible opacity-0 pointer-events-none bg-black/0 backdrop-blur-none'}`}
                onClick={() => setIsBrowseOpen(false)}
            />

            {/* Mobile Merged "More" Sheet (Browse + Profile & Library) */}
            <div
                style={{
                    bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))'
                }}
                className={`fixed left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-[380px] z-[85] max-h-[74vh] overflow-y-auto hide-scrollbar ${isTV ? 'hidden' : 'md:hidden'} liquid-glass-panel rounded-3xl p-4 pb-5 space-y-4 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] transform origin-bottom select-none ${isBrowseOpen ? 'visible opacity-100 scale-100 translate-y-0 pointer-events-auto' : 'invisible opacity-0 scale-95 translate-y-4 pointer-events-none'}`}
            >
                {/* Drag Handle */}
                <div className="w-9 h-1 rounded-full bg-white/15 mx-auto -mt-0.5 mb-1" />

                {/* 1. Profile Header Card */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.06]">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white overflow-hidden shrink-0 ${userProfile?.avatarBackground || 'bg-gradient-to-br from-red-600 to-red-950'}`}>
                            <UserAvatar src={userProfile?.avatar} name={userProfile?.name} />
                        </div>
                        <div className="flex flex-col min-w-0">
                            <span className="text-sm font-semibold text-white truncate">
                                {userProfile?.name || 'MovieVerse Member'}
                            </span>
                            <span className="text-xs text-white/55 truncate">
                                {userProfile?.genres?.slice(0, 2).join(' · ') || 'Cinephile Explorer'}
                            </span>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            setIsBrowseOpen(false);
                            setIsSettingsOpen(true);
                        }}
                        className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white/75 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                        title="Settings"
                    >
                        <Settings size={16} />
                    </button>
                </div>

                {/* 2. Library Quick Shortcuts */}
                <div className="grid grid-cols-3 gap-2">
                    {[
                        {
                            label: 'Watchlist',
                            icon: Bookmark,
                            action: () => {
                                resetFilters();
                                setSelectedCategory("Watchlist");
                                setIsBrowseOpen(false);
                            },
                            count: watchlist.length,
                            active: selectedCategory === "Watchlist"
                        },
                        {
                            label: 'Favorites',
                            icon: Heart,
                            action: () => {
                                resetFilters();
                                setSelectedCategory("Favorites");
                                setIsBrowseOpen(false);
                            },
                            count: favorites.length,
                            active: selectedCategory === "Favorites"
                        },
                        {
                            label: 'History',
                            icon: History,
                            action: () => {
                                resetFilters();
                                setSelectedCategory("History");
                                setIsBrowseOpen(false);
                            },
                            count: watched.length,
                            active: selectedCategory === "History"
                        }
                    ].map((item) => (
                        <button
                            key={item.label}
                            onClick={item.action}
                            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl transition-all text-center cursor-pointer active:scale-95 ${item.active
                                ? 'liquid-glass-active'
                                : 'bg-white/[0.05] text-white/75 hover:text-white hover:bg-white/[0.1]'
                                }`}
                        >
                            <item.icon size={15} className={item.active ? 'text-white' : 'text-white/60'} />
                            <span className="text-[11px] font-medium leading-none">{item.label}</span>
                            <span className="text-[10px] text-white/45 leading-none">{item.count}</span>
                        </button>
                    ))}
                </div>

                {/* 3. Explore Categories Grid */}
                <div className="space-y-2">
                    <span className="text-[10px] font-bold tracking-wider text-white/45 uppercase px-1">
                        EXPLORE CATEGORIES
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                        {browseOptions.map(opt => {
                            const isActive = selectedCategory === opt.id ||
                                (opt.id === "WatchParty" && (activeWatchPartyRoom !== null || selectedCategory === "WatchParty"));

                            return (
                                <button
                                    key={opt.id}
                                    onClick={() => {
                                        handleBrowseAction(opt.action);
                                        setIsBrowseOpen(false);
                                    }}
                                    className={`group flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-2xl transition-all duration-200 text-center active:scale-95 cursor-pointer ${isActive
                                        ? 'bg-white/10 text-white'
                                        : 'text-white/75 hover:text-white hover:bg-white/[0.07]'
                                        }`}
                                >
                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${isActive
                                        ? 'liquid-glass-active'
                                        : 'bg-white/[0.08] text-white/80 group-hover:text-white group-hover:bg-white/[0.15] group-hover:scale-105'
                                        }`}>
                                        <opt.icon size={16} className="transition-transform duration-200" />
                                    </div>
                                    <span className={`text-[11px] font-medium tracking-normal truncate max-w-full ${isActive ? 'text-white' : 'text-white/75 group-hover:text-white'
                                        }`}>
                                        {opt.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 4. Account Actions (Sign Out) */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                    <button
                        onClick={() => {
                            setIsBrowseOpen(false);
                            handleLogout();
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all cursor-pointer"
                    >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                    </button>
                    <span className="text-[10px] text-zinc-600 font-medium">
                        MovieVerse AI v2.0
                    </span>
                </div>
            </div>

            {/* Mobile 5-Tab Floating Pill Navigation Bar */}
            {(() => {
                const activeBottomTabIndex = (() => {
                    if (isBrowseOpen) return 4;
                    if (isSearchOpen || (!!searchQuery && !isBrowseOpen)) return 3;
                    if (selectedCategory === "Manga") return 2;
                    if (selectedCategory === "Anime") return 1;
                    if (["Awards", "AnimeCommunity", "Family", "TV Shows", "Coming", "Novels", "WatchParty", "Dramas", "Watchlist", "Favorites", "History"].includes(selectedCategory)) return 4;
                    return 0; // Default: Home ("All")
                })();

                const mobileNavTabs = [
                    {
                        id: 'Home',
                        label: 'Home',
                        icon: Home,
                        action: () => {
                            setIsBrowseOpen(false);
                            setIsSearchOpen(false);
                            resetToHome();
                        },
                        index: 0
                    },
                    {
                        id: 'Anime',
                        label: 'Anime',
                        icon: AnimeNavIcon,
                        action: () => {
                            setIsBrowseOpen(false);
                            setIsSearchOpen(false);
                            resetFilters();
                            setSelectedCategory("Anime");
                        },
                        index: 1
                    },
                    {
                        id: 'Manga',
                        label: 'Manga',
                        icon: MangaNavIcon,
                        action: () => {
                            setIsBrowseOpen(false);
                            setIsSearchOpen(false);
                            resetFilters();
                            setSelectedMangaId(null);
                            setActiveMangaChapterId(null);
                            setSelectedCategory("Manga");
                        },
                        index: 2
                    },
                    {
                        id: 'Search',
                        label: 'Search',
                        icon: Search,
                        action: () => {
                            setIsBrowseOpen(false);
                            setIsSearchOpen(!isSearchOpen);
                        },
                        index: 3
                    },
                    {
                        id: 'More',
                        label: 'More',
                        icon: MoreHorizontal,
                        action: () => {
                            setIsSearchOpen(false);
                            setIsBrowseOpen(!isBrowseOpen);
                        },
                        index: 4
                    }
                ];

                return (
                    <div
                        style={{
                            bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))'
                        }}
                        className={`fixed left-1/2 -translate-x-1/2 z-[80] ${(isTV || activeMangaChapterId || isWatching) ? 'hidden' : 'md:hidden'} w-[calc(100%-1.5rem)] max-w-[380px] h-[58px] p-1.5 liquid-glass-panel rounded-full select-none`}
                    >
                        <div className="relative h-full w-full flex items-center justify-between">
                            {/* Smooth sliding active indicator */}
                            <div
                                aria-hidden="true"
                                className={`absolute top-0 bottom-0 pointer-events-none ${mobileNavReady ? 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform' : 'transition-none'}`}
                                style={{
                                    width: '20%',
                                    left: 0,
                                    transform: `translate3d(${activeBottomTabIndex * 100}%, 0, 0)`,
                                }}
                            >
                                <div className="w-full h-full rounded-full liquid-glass-active" />
                            </div>

                            {/* Nav Tab Buttons */}
                            {mobileNavTabs.map((tab) => {
                                const Icon = tab.icon;
                                const isActive = activeBottomTabIndex === tab.index;

                                return (
                                    <button
                                        key={tab.id}
                                        onClick={tab.action}
                                        className="relative z-10 flex-1 h-full flex flex-col items-center justify-center rounded-full select-none cursor-pointer transition-transform duration-150 active:scale-95 group"
                                    >
                                        <Icon
                                            size={18}
                                            className={`transition-all duration-200 ${isActive ? 'scale-105 text-white' : 'text-zinc-400 group-hover:text-zinc-200'
                                                }`}
                                        />
                                        <span className={`text-[10px] mt-0.5 tracking-tight transition-colors duration-200 ${isActive ? 'font-semibold text-white' : 'font-medium text-zinc-400 group-hover:text-zinc-200'
                                            }`}>
                                            {tab.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                );
            })()}


            {!apiKey && loading && (
                <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center">
                    <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                </div>
            )}

            <InstallAppPrompt disabled={isTV || isWatching || !!activeMangaChapterId} />

            {/* Liquid-Glass Sign Out Confirmation Modal */}
            {isLogoutConfirmOpen && (
                <div
                    className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
                    onClick={() => { if (!isLoggingOut) setIsLogoutConfirmOpen(false); }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Confirm Sign Out"
                        onClick={(e) => e.stopPropagation()}
                        className="liquid-glass-panel rounded-3xl p-6 max-w-sm w-full flex flex-col items-center text-center animate-in zoom-in-95 fade-in duration-200"
                    >
                        <div className="w-12 h-12 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center mb-4">
                            <LogOut size={20} />
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mb-1.5">
                            Sign out of MovieVerse?
                        </h3>
                        <p className="text-xs text-white/55 leading-relaxed mb-6">
                            Your watchlist, favorites, and viewing history remain safely synced to your account.
                        </p>
                        <div className="flex items-center gap-2.5 w-full">
                            <button
                                type="button"
                                disabled={isLoggingOut}
                                onClick={() => setIsLogoutConfirmOpen(false)}
                                className="flex-1 px-4 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-white/80 hover:text-white transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isLoggingOut}
                                onClick={confirmLogout}
                                className="flex-1 px-4 py-2.5 rounded-full bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-300 hover:text-red-200 transition-all active:scale-95 disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                {isLoggingOut ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        <span>Signing out...</span>
                                    </>
                                ) : (
                                    <>
                                        <LogOut size={14} />
                                        <span>Sign Out</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
