import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, Sparkles, Folder, User, Film, Tv, BookOpen, Star, Ghost, Radio } from 'lucide-react';
import { TMDB_BASE_URL, TMDB_IMAGE_BASE, getSearchRelevanceScore, sortSearchItems, useSlidingPill } from './Shared';
import { LiveChannel } from '../types';
import { LiveTVCard, LiveTVCountryFilter, searchLiveTVChannels } from './LiveTV';
import { LiveTVPlayer } from './LiveTVPlayer';

export type SearchTab = 'Content' | 'Collections' | 'Cast & Crew' | 'Live TV';

export interface CategorizedSearchResults {
    movies: any[];
    tvShows: any[];
    anime: any[];
    manga: any[];
    collections: any[];
    cast: any[];
    liveTv: LiveChannel[];
}

const emptyResults: CategorizedSearchResults = {
    movies: [],
    tvShows: [],
    anime: [],
    manga: [],
    collections: [],
    cast: [],
    liveTv: []
};

interface SearchPageProps {
    initialQuery: string;
    onQueryChange: (query: string) => void;
    onClearSearch: () => void;
    apiKey: string;
    isAiSearchActive: boolean;
    onToggleAiSearch: () => void;
    onSelectMovie: (movie: any) => void;
    onSelectManga: (mangaId: string) => void;
    onSelectPerson: (personId: number) => void;
    onSelectCollection: (collectionId: number | string, name: string) => void;
    watched?: any[];
    onToggleWatched?: (movie: any) => void;
}

const SearchPosterCard: React.FC<{
    item: any;
    type: 'movie' | 'tv' | 'anime' | 'manga';
    onClick: () => void;
}> = ({ item, type, onClick }) => {
    const title = item.title || item.name || 'Untitled';
    const year = item.year || (item.release_date || item.first_air_date || '').split('-')[0];
    const rating = item.vote_average ? Number(item.vote_average) : 0;

    let poster = item.poster_path;
    if (poster && !poster.startsWith('http') && !poster.startsWith('/api/')) {
        poster = `${TMDB_IMAGE_BASE}${poster.startsWith('/') ? poster : `/${poster}`}`;
    }

    const [imgFailed, setImgFailed] = useState(false);

    return (
        <div
            onClick={onClick}
            className="group flex flex-col gap-2 cursor-pointer select-none text-left font-sans transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97]"
        >
            {/* Poster container */}
            <div className="relative w-full aspect-[2/3] rounded-2xl overflow-hidden bg-white/[0.04] group-hover:shadow-[0_16px_40px_rgba(0,0,0,0.65)] group-hover:scale-[1.03] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
                {poster && !imgFailed ? (
                    <img
                        src={poster}
                        alt={title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                            const img = e.currentTarget;
                            if (item.raw_poster && img.src !== item.raw_poster) {
                                img.src = item.raw_poster;
                            } else {
                                setImgFailed(true);
                            }
                        }}
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent">
                        <Film size={24} className="text-white/25 mb-2" />
                        <span className="text-xs font-medium text-white/55 line-clamp-3 leading-snug">{title}</span>
                    </div>
                )}

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                {/* Format / Type Tag on top right */}
                {item.format && (
                    <div className="absolute top-2 right-2 z-10 pointer-events-none">
                        <span className="bg-black/55 backdrop-blur-md text-[10px] font-semibold text-white/85 px-2 py-0.5 rounded-full uppercase tracking-wider">
                            {item.format}
                        </span>
                    </div>
                )}
            </div>

            {/* Details below poster */}
            <div className="flex flex-col px-0.5 pt-0.5">
                <h4 className="text-xs sm:text-sm font-semibold text-white/90 line-clamp-1 group-hover:text-white transition-colors duration-200 leading-snug tracking-tight">
                    {title}
                </h4>
                <div className="flex items-center justify-between mt-1 text-[11px] text-white/50 font-medium font-sans">
                    <span>
                        {year || (type === 'manga' ? 'Manga' : 'TBA')}
                    </span>
                    {rating > 0 && (
                        <span className="flex items-center gap-1 font-semibold text-white/80">
                            <Star size={11} fill="currentColor" className="text-amber-400" />
                            {rating.toFixed(1)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export const SearchPage: React.FC<SearchPageProps> = ({
    initialQuery,
    onQueryChange,
    onClearSearch,
    apiKey,
    isAiSearchActive,
    onToggleAiSearch,
    onSelectMovie,
    onSelectManga,
    onSelectPerson,
    onSelectCollection,
    watched = [],
    onToggleWatched
}) => {
    const [query, setQuery] = useState(initialQuery);
    const [activeTab, setActiveTab] = useState<SearchTab>('Content');
    const [contentFilter, setContentFilter] = useState<'all' | 'movies' | 'tv' | 'anime' | 'manga'>('all');
    const [results, setResults] = useState<CategorizedSearchResults>(emptyResults);
    const [loading, setLoading] = useState(false);
    const [selectedLiveChannel, setSelectedLiveChannel] = useState<LiveChannel | null>(null);
    const [liveTvCountry, setLiveTvCountry] = useState<string>(() => localStorage.getItem('livetv_selected_country') || 'ALL');
    const inputRef = useRef<HTMLInputElement>(null);
    const cacheRef = useRef<Record<string, CategorizedSearchResults>>({});

    // Keep internal query in sync if parent initialQuery changes
    useEffect(() => {
        setQuery(initialQuery);
        setContentFilter('all');
    }, [initialQuery]);

    // Perform multi-source search
    const performSearch = useCallback(async (searchQuery: string, tab: SearchTab) => {
        const trimmed = searchQuery.trim();
        if (!trimmed) {
            setResults(emptyResults);
            setLoading(false);
            return;
        }

        const cacheKey = `${tab}:${tab === 'Live TV' ? `${liveTvCountry}:` : ''}${trimmed.toLowerCase()}`;
        if (cacheRef.current[cacheKey]) {
            setResults(cacheRef.current[cacheKey]);
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const newResults: CategorizedSearchResults = { ...emptyResults };
            const keyParam = apiKey ? `api_key=${encodeURIComponent(apiKey)}&` : '';

            if (tab === 'Content') {
                // 1. TMDB Movies search (filter out Japanese anime movies to prevent duplication)
                const moviesPromise = (async () => {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/search/movie?${keyParam}query=${encodeURIComponent(trimmed)}&include_adult=false&page=1`);
                        if (!res.ok) return [];
                        const data = await res.json();
                        return (data.results || [])
                            .filter((m: any) => {
                                const isAnimation = m.genre_ids?.includes(16) || m.genres?.some((g: any) => g.id === 16);
                                const isJapanese = m.original_language === 'ja';
                                return !(isAnimation && isJapanese);
                            })
                            .map((m: any) => ({ ...m, media_type: 'movie' }))
                            .slice(0, 18);
                    } catch {
                        return [];
                    }
                })();

                // 2. TMDB TV Shows search (filter out Japanese anime shows)
                const tvPromise = (async () => {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/search/tv?${keyParam}query=${encodeURIComponent(trimmed)}&include_adult=false&page=1`);
                        if (!res.ok) return [];
                        const data = await res.json();
                        return (data.results || [])
                            .filter((m: any) => {
                                const isAnimation = m.genre_ids?.includes(16) || m.genres?.some((g: any) => g.id === 16);
                                const isJapanese = m.original_language === 'ja';
                                return !(isAnimation && isJapanese);
                            })
                            .map((m: any) => ({ ...m, media_type: 'tv' }))
                            .slice(0, 18);
                    } catch {
                        return [];
                    }
                })();

                // 3. AniList Anime search
                const anilistPromise = (async () => {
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
                                      Page(page: 1, perPage: 18) {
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
                                          popularity
                                        }
                                      }
                                    }
                                `,
                                variables: { search: trimmed }
                            })
                        });
                        if (!aniRes.ok) return [];
                        const aniData = await aniRes.json();
                        return (aniData?.data?.Page?.media || []).map((anime: any) => ({
                            id: anime.id,
                            aniListId: anime.id,
                            isAnimeDirect: true,
                            media_type: anime.format === 'MOVIE' ? 'movie' : 'tv',
                            title: anime.title?.english || anime.title?.romaji || anime.title?.userPreferred || 'Anime',
                            name: anime.title?.english || anime.title?.romaji || anime.title?.userPreferred || 'Anime',
                            poster_path: anime.coverImage?.large || anime.coverImage?.medium,
                            backdrop_path: anime.bannerImage || anime.coverImage?.large,
                            year: anime.startDate?.year ? String(anime.startDate.year) : '',
                            vote_average: anime.averageScore ? anime.averageScore / 10 : 0,
                            format: anime.format,
                            badgeType: 'Anime'
                        }));
                    } catch {
                        return [];
                    }
                })();

                // 4. MangaDex Manga search
                const mangaPromise = (async () => {
                    try {
                        const mangaRes = await fetch(`/api/mangadex/manga?limit=18&title=${encodeURIComponent(trimmed)}&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive`);
                        if (!mangaRes.ok) return [];
                        const mangaData = await mangaRes.json();
                        return (mangaData?.data || []).map((m: any) => {
                            const title = m.attributes?.title?.en || m.attributes?.title?.['ja-ro'] || Object.values(m.attributes?.title || {})[0] || 'Manga';
                            const coverRel = m.relationships?.find((r: any) => r.type === 'cover_art');
                            const fileName = coverRel?.attributes?.fileName;
                            const rawPoster = fileName ? `https://uploads.mangadex.org/covers/${m.id}/${fileName}.256.jpg` : '';
                            const poster = rawPoster ? `/api/manga-novels?action=proxy-image&url=${encodeURIComponent(rawPoster)}` : '';
                            return {
                                id: m.id,
                                mangaId: m.id,
                                isMangaDirect: true,
                                title,
                                name: title,
                                poster_path: poster,
                                raw_poster: rawPoster,
                                year: m.attributes?.year ? String(m.attributes.year) : '',
                                badgeType: 'Manga'
                            };
                        });
                    } catch {
                        return [];
                    }
                })();

                const [movieList, tvList, animeList, mangaList] = await Promise.all([
                    moviesPromise,
                    tvPromise,
                    anilistPromise,
                    mangaPromise
                ]);

                newResults.movies = movieList;
                newResults.tvShows = tvList;
                newResults.anime = animeList;
                newResults.manga = mangaList;
            } else if (tab === 'Collections') {
                const res = await fetch(`${TMDB_BASE_URL}/search/collection?${keyParam}query=${encodeURIComponent(trimmed)}`);
                if (res.ok) {
                    const data = await res.json();
                    newResults.collections = (data.results || []).slice(0, 24);
                }
            } else if (tab === 'Cast & Crew') {
                const res = await fetch(`${TMDB_BASE_URL}/search/person?${keyParam}query=${encodeURIComponent(trimmed)}&include_adult=false`);
                if (res.ok) {
                    const data = await res.json();
                    newResults.cast = (data.results || []).slice(0, 24);
                }
            } else if (tab === 'Live TV') {
                newResults.liveTv = await searchLiveTVChannels(trimmed, liveTvCountry, 60);
            }

            cacheRef.current[cacheKey] = newResults;
            setResults(newResults);
        } catch (err) {
            console.error('SearchPage fetch error:', err);
            setResults(emptyResults);
        } finally {
            setLoading(false);
        }
    }, [apiKey, liveTvCountry]);

    // Debounce search when query or activeTab changes
    useEffect(() => {
        if (!query.trim()) {
            setResults(emptyResults);
            setLoading(false);
            return;
        }

        setLoading(true);
        const timer = setTimeout(() => {
            performSearch(query, activeTab);
        }, 250);

        return () => clearTimeout(timer);
    }, [query, activeTab, performSearch]);

    // Handle search input form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = query.trim();
        if (trimmed) {
            onQueryChange(trimmed);
            performSearch(trimmed, activeTab);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setQuery(val);
        onQueryChange(val);
    };

    const handleClearInput = () => {
        setQuery('');
        onQueryChange('');
        setResults(emptyResults);
        inputRef.current?.focus();
    };

    const tabs: SearchTab[] = ['Content', 'Collections', 'Cast & Crew', 'Live TV'];

    const totalContentMatches =
        results.movies.length +
        results.tvShows.length +
        results.anime.length +
        results.manga.length;

    const tabPill = useSlidingPill(activeTab, [query]);
    const filterPill = useSlidingPill(contentFilter, [activeTab, totalContentMatches, results.movies.length, results.tvShows.length, results.anime.length, results.manga.length]);

    // Poster Card component for segregated rows
    const renderPosterCard = (
        item: any,
        type: 'movie' | 'tv' | 'anime' | 'manga'
    ) => (
        <SearchPosterCard
            key={`${type}-${item.id}`}
            item={item}
            type={type}
            onClick={() => {
                if (type === 'manga' || item.isMangaDirect) {
                    onSelectManga(item.mangaId || item.id);
                } else {
                    onSelectMovie(item);
                }
            }}
        />
    );

    return (
        <div className="w-full max-w-7xl mx-auto pt-3 md:pt-5 animate-in fade-in slide-in-from-top-3 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
            {/* 1. Prominent Liquid-Glass Search Bar Pill */}
            <form onSubmit={handleSubmit} className="relative w-full mb-5">
                <div className="liquid-glass-pill flex items-center w-full rounded-full px-5 py-3 transition-all">
                    <Search size={18} className="relative z-10 text-white/60 shrink-0 mr-3" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={handleInputChange}
                        placeholder="Search Movies, Shows, Anime, Manga, Live TV, Cast..."
                        className="relative z-10 w-full bg-transparent border-none outline-none text-sm sm:text-base text-white placeholder-white/45 font-normal selection:bg-white/20"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={handleClearInput}
                            className="relative z-10 p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors mr-1 cursor-pointer"
                            title="Clear input"
                        >
                            <X size={15} />
                        </button>
                    )}
                    {onToggleAiSearch && (
                        <button
                            type="button"
                            onClick={onToggleAiSearch}
                            className={`relative z-10 ml-1 px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                                isAiSearchActive
                                    ? 'liquid-glass-active'
                                    : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                            }`}
                            title={isAiSearchActive ? 'Smart Semantic Search Enabled' : 'Enable Smart Semantic Search'}
                        >
                            <Sparkles size={13} className={isAiSearchActive ? 'text-amber-500' : ''} />
                            <span className="hidden sm:inline">AI</span>
                        </button>
                    )}
                </div>
            </form>

            {/* 2. Liquid-Glass Category Pill Tabs */}
            <div className="flex items-center justify-between flex-wrap gap-3 pb-2 select-none">
                <div ref={tabPill.containerRef} className="relative flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5">
                    <div
                        aria-hidden="true"
                        className={`absolute top-0.5 bottom-0.5 left-0 rounded-full liquid-glass-active pointer-events-none ${tabPill.indicatorClass}`}
                        style={tabPill.indicatorStyle}
                    />
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab;
                        return (
                            <button
                                key={tab}
                                ref={tabPill.registerItem(tab)}
                                type="button"
                                onClick={() => setActiveTab(tab)}
                                className={`relative z-10 shrink-0 px-4 py-1.5 rounded-full font-semibold transition-colors duration-200 cursor-pointer text-xs whitespace-nowrap ${
                                    isActive
                                        ? 'text-white'
                                        : 'bg-white/[0.05] text-white/65 hover:text-white hover:bg-white/[0.1]'
                                }`}
                            >
                                <span>{tab}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 3. Tab Content Area */}
            <div className="mt-3">
                {loading ? (
                    /* Loading Skeleton Grid */
                    <div className="space-y-8 animate-pulse py-4">
                        <div className="space-y-3">
                            <div className="h-5 bg-white/10 rounded-full w-28" />
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                                {[...Array(6)].map((_, i) => (
                                    <div key={`skel-c-${i}`} className="flex flex-col gap-2">
                                        <div className="w-full aspect-[2/3] bg-white/[0.06] rounded-2xl" />
                                        <div className="h-4 bg-white/[0.06] rounded-full w-3/4" />
                                        <div className="h-3 bg-white/[0.04] rounded-full w-1/2" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* TAB 1: CONTENT (Segregated Rows for Movies, TV Series, Anime, Manga) */}
                        {activeTab === 'Content' && (
                            <div className="space-y-7 animate-in fade-in duration-300">
                                {totalContentMatches > 0 && (
                                    <div ref={filterPill.containerRef} className="relative flex items-center gap-2 overflow-x-auto py-0.5 hide-scrollbar select-none">
                                        <div
                                            aria-hidden="true"
                                            className={`absolute top-0.5 bottom-0.5 left-0 rounded-full liquid-glass-active pointer-events-none ${filterPill.indicatorClass}`}
                                            style={filterPill.indicatorStyle}
                                        />
                                        {[
                                            { id: 'all' as const, label: 'All', count: totalContentMatches },
                                            ...(results.movies.length > 0 ? [{ id: 'movies' as const, label: 'Movies', count: results.movies.length }] : []),
                                            ...(results.tvShows.length > 0 ? [{ id: 'tv' as const, label: 'TV Shows', count: results.tvShows.length }] : []),
                                            ...(results.anime.length > 0 ? [{ id: 'anime' as const, label: 'Anime', count: results.anime.length }] : []),
                                            ...(results.manga.length > 0 ? [{ id: 'manga' as const, label: 'Manga', count: results.manga.length }] : []),
                                        ].map((f) => {
                                            const active = contentFilter === f.id;
                                            return (
                                                <button
                                                    key={f.id}
                                                    ref={filterPill.registerItem(f.id)}
                                                    type="button"
                                                    onClick={() => setContentFilter(f.id)}
                                                    className={`relative z-10 shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                                                        active
                                                            ? 'text-white font-semibold'
                                                            : 'bg-white/[0.05] text-white/65 hover:bg-white/[0.1] hover:text-white'
                                                    }`}
                                                >
                                                    <span>{f.label}</span>
                                                    <span className={`text-[10px] ${active ? 'text-white/80' : 'text-white/45'}`}>
                                                        {f.count}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {(() => {
                                    const sections = [
                                        { id: 'movies' as const, type: 'movie' as const, label: 'Movies', Icon: Film, items: sortSearchItems(results.movies, query) },
                                        { id: 'tv' as const, type: 'tv' as const, label: 'TV Series', Icon: Tv, items: sortSearchItems(results.tvShows, query) },
                                        { id: 'anime' as const, type: 'anime' as const, label: 'Anime', Icon: Sparkles, items: sortSearchItems(results.anime, query) },
                                        { id: 'manga' as const, type: 'manga' as const, label: 'Manga', Icon: BookOpen, items: results.manga },
                                    ]
                                        .filter(s => s.items.length > 0 && (contentFilter === 'all' || contentFilter === s.id))
                                        .sort((a, b) => {
                                            const topA = a.items[0] ? getSearchRelevanceScore(a.items[0], query) : 0;
                                            const topB = b.items[0] ? getSearchRelevanceScore(b.items[0], query) : 0;
                                            return topB - topA;
                                        });

                                    return sections.map(({ id, type, label, Icon, items }) => (
                                        <div key={id} className="space-y-3">
                                            <div className="flex items-center gap-2 select-none">
                                                <Icon size={16} className="text-zinc-400" />
                                                <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                                    {label}
                                                </h2>
                                                <span className="text-xs text-zinc-500 font-medium">
                                                    ({items.length})
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-5 sm:gap-y-6">
                                                {items.map((item) => renderPosterCard(item, type))}
                                            </div>
                                        </div>
                                    ));
                                })()}

                                {/* Empty state if no content results */}
                                {totalContentMatches === 0 && query.trim() && (
                                    <div className="py-20 text-center text-zinc-500 text-sm select-none flex flex-col items-center">
                                        <Ghost size={44} className="mb-3 text-zinc-600 opacity-60" />
                                        <p className="font-medium text-zinc-400">
                                            No content matches found for "{query}".
                                        </p>
                                        <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                                            Try searching with alternate keywords or check the Collections and Cast & Crew tabs.
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 2: COLLECTIONS (Franchises) */}
                        {activeTab === 'Collections' && (
                            <div className="space-y-6">
                                {results.collections.length > 0 ? (
                                    <div>
                                        <div className="flex items-center gap-2 mb-4 select-none">
                                            <Folder size={16} className="text-zinc-400" />
                                            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                                Franchise Collections
                                            </h2>
                                            <span className="text-xs text-zinc-500 font-medium">
                                                ({results.collections.length})
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-5 sm:gap-y-6">
                                            {results.collections.map((item) => {
                                                const title = item.name || 'Collection';
                                                const poster = item.poster_path
                                                    ? `${TMDB_IMAGE_BASE}${item.poster_path}`
                                                    : `https://placehold.co/320x480/121214/555?text=${encodeURIComponent(title.slice(0, 16))}`;

                                                return (
                                                    <div
                                                        key={`col-${item.id}`}
                                                        onClick={() => onSelectCollection(item.id, item.name)}
                                                        className="group flex flex-col gap-2 cursor-pointer select-none text-left font-sans transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97]"
                                                    >
                                                        <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#121214] border border-white/5 group-hover:border-white/20 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.8)] group-hover:scale-[1.03] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
                                                            <img
                                                                src={poster}
                                                                alt={title}
                                                                loading="lazy"
                                                                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                                            />
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                                                            <div className="absolute bottom-2 left-2 right-2">
                                                                <span className="inline-flex items-center gap-1 text-[10px] text-zinc-300 font-medium bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-md border border-white/10">
                                                                    <Folder size={10} className="text-zinc-400" />
                                                                    <span>Franchise</span>
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col px-0.5">
                                                            <h4 className="text-xs sm:text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors duration-200 line-clamp-1 leading-snug">
                                                                {title}
                                                            </h4>
                                                            <p className="text-[11px] text-zinc-500 mt-0.5">
                                                                Universe & Anthology
                                                            </p>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="py-20 text-center text-zinc-500 text-sm select-none flex flex-col items-center">
                                        <Folder size={44} className="mb-3 text-zinc-600 opacity-60" />
                                        <p className="font-medium text-zinc-400">
                                            No collections found for "{query}".
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 3: CAST & CREW */}
                        {activeTab === 'Cast & Crew' && (
                            <div className="space-y-6">
                                {results.cast.length > 0 ? (
                                    <div>
                                        <div className="flex items-center gap-2 mb-4 select-none">
                                            <User size={16} className="text-zinc-400" />
                                            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                                Cast & Crew
                                            </h2>
                                            <span className="text-xs text-zinc-500 font-medium">
                                                ({results.cast.length})
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-5 sm:gap-y-6">
                                            {results.cast.map((item) => {
                                                const name = item.name || 'Artist';
                                                const dept = item.known_for_department || 'Artist';
                                                const knownFor = item.known_for?.[0]?.title || item.known_for?.[0]?.name;
                                                const photo = item.profile_path
                                                    ? `${TMDB_IMAGE_BASE}${item.profile_path}`
                                                    : `https://placehold.co/320x480/121214/555?text=${encodeURIComponent(name.slice(0, 16))}`;

                                                return (
                                                    <div
                                                        key={`person-${item.id}`}
                                                        onClick={() => onSelectPerson(item.id)}
                                                        className="group flex flex-col gap-2 cursor-pointer select-none text-left font-sans transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97]"
                                                    >
                                                        <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#121214] border border-white/5 group-hover:border-white/20 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.8)] group-hover:scale-[1.03] transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
                                                            <img
                                                                src={photo}
                                                                alt={name}
                                                                loading="lazy"
                                                                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                                                            />
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                                                            <div className="absolute bottom-2 left-2 right-2">
                                                                <span className="inline-flex items-center gap-1 text-[10px] text-zinc-300 font-medium bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-md border border-white/10">
                                                                    <User size={10} className="text-zinc-400" />
                                                                    <span>{dept}</span>
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col px-0.5">
                                                            <h4 className="text-xs sm:text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors duration-200 line-clamp-1 leading-snug">
                                                                {name}
                                                            </h4>
                                                            {knownFor && (
                                                                <p className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5">
                                                                    {knownFor}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="py-20 text-center text-zinc-500 text-sm select-none flex flex-col items-center">
                                        <User size={44} className="mb-3 text-zinc-600 opacity-60" />
                                        <p className="font-medium text-zinc-400">
                                            No cast or crew found for "{query}".
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* TAB 4: LIVE TV */}
                        {activeTab === 'Live TV' && (
                            <div className="space-y-6">
                                <div className="flex items-center justify-between gap-2 select-none">
                                    <div className="flex items-center gap-2">
                                        <Radio size={16} className="text-zinc-400" />
                                        <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                                            Live TV Channels
                                        </h2>
                                        <span className="text-xs text-zinc-500 font-medium">
                                            ({results.liveTv.length})
                                        </span>
                                    </div>
                                    <LiveTVCountryFilter
                                        selectedCountry={liveTvCountry}
                                        onChange={setLiveTvCountry}
                                    />
                                </div>
                                {results.liveTv.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                                        {results.liveTv.map((channel, idx) => (
                                            <LiveTVCard
                                                key={`${channel.id}-${idx}`}
                                                channel={channel}
                                                index={idx}
                                                onPlay={(c) => setSelectedLiveChannel(c)}
                                                className="w-full"
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="py-20 text-center text-zinc-500 text-sm select-none flex flex-col items-center">
                                        <Radio size={44} className="mb-3 text-zinc-600 opacity-60" />
                                        <p className="font-medium text-zinc-400">
                                            No Live TV channels found for "{query}".
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>

            {selectedLiveChannel && (
                <LiveTVPlayer
                    channel={selectedLiveChannel}
                    playlist={results.liveTv}
                    onSelectChannel={(c) => setSelectedLiveChannel(c)}
                    onClose={() => setSelectedLiveChannel(null)}
                />
            )}
        </div>
    );
};