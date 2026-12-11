import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Star, Play, Info, ChevronRight, AlertTriangle, AlertCircle, Tv, Loader2, Languages, ChevronDown, Check, Search, X } from 'lucide-react';
import { useTvFocus, TvFocusButton } from '../tvNavigation';
import { Movie } from '../types';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

interface DramaPageProps {
  apiKey: string;
  onMovieClick: (m: Movie) => void;
  searchQuery?: string;
  onSearchClear?: () => void;
  isAiSearchActive?: boolean;
  disableEntryAnimation?: boolean;
}

export interface MDLDramaSummary {
  title: string;
  slug: string;
  year?: string;
  image: string;
  backdrop?: string;
  rating?: string;
  url?: string;
  episode?: string;
  air_time?: string;
  network?: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
}

export const DramaPage: React.FC<DramaPageProps> = ({
  apiKey,
  onMovieClick,
  searchQuery: parentSearchQuery,
  onSearchClear,
  disableEntryAnimation
}) => {
  // Main Catalog States
  const [trending, setTrending] = useState<MDLDramaSummary[]>([]);
  const [seasonalRow1, setSeasonalRow1] = useState<MDLDramaSummary[]>([]);
  const [seasonalRow2, setSeasonalRow2] = useState<MDLDramaSummary[]>([]);
  const [calendarDramas, setCalendarDramas] = useState<Record<string, MDLDramaSummary[]>>({});
  
  // Regional Drama Categories
  const [kDramas, setKDramas] = useState<MDLDramaSummary[]>([]);
  const [cDramas, setCDramas] = useState<MDLDramaSummary[]>([]);
  const [jDramas, setJDramas] = useState<MDLDramaSummary[]>([]);
  const [otherDramas, setOtherDramas] = useState<MDLDramaSummary[]>([]);
  
  // Subcategories (Genres)
  const [romanceKDramas, setRomanceKDramas] = useState<MDLDramaSummary[]>([]);
  const [actionDramas, setActionDramas] = useState<MDLDramaSummary[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Title Language States
  const [titleLanguage, setTitleLanguage] = useState<'english' | 'romaji' | 'native'>('english');
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);

  // Calendar States
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const [selectedDay, setSelectedDay] = useState('Monday');

  // Hero Carousel Section States
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroDetails, setHeroDetails] = useState<any | null>(null);
  const [heroLoading, setHeroLoading] = useState(false);
  const [heroBackdrop, setHeroBackdrop] = useState<string | null>(null);
  const [dramaLogos, setDramaLogos] = useState<Record<number, string>>({});

  // Search States
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MDLDramaSummary[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Infinite Scroll / More Categories States
  const [infiniteRows, setInfiniteRows] = useState<Array<{ title: string; items: MDLDramaSummary[] }>>([]);
  const [currentLoadIndex, setCurrentLoadIndex] = useState(0);
  const [loadingMoreRows, setLoadingMoreRows] = useState(false);

  const additionalQuarters = [
    { year: 2024, title: "Best of 2024" },
    { year: 2023, title: "Best of 2023" },
    { year: 2022, title: "Best of 2022" },
    { year: 2021, title: "Best of 2021" },
    { year: 2020, title: "Best of 2020" }
  ];

  // TMDB matching overlay state
  const [matchingStatus, setMatchingStatus] = useState<{
    isActive: boolean;
    title: string;
    error: string | null;
  }>({ isActive: false, title: '', error: null });

  // Map TMDB items to MDL Summary format
  const mapTmdbToMdlSummary = useCallback((item: any): MDLDramaSummary => {
    return {
      title: item.name || item.title,
      slug: `tmdb-${item.id}`,
      year: (item.first_air_date || item.release_date || '').slice(0, 4),
      image: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : 'https://images.unsplash.com/photo-1574375927938-d5a98e8edd85?q=80&w=400',
      backdrop: item.backdrop_path ? `${TMDB_IMAGE_BASE}${item.backdrop_path}` : undefined,
      rating: item.vote_average ? item.vote_average.toFixed(1) : undefined,
      tmdbId: item.id,
      mediaType: item.first_air_date ? 'tv' : 'movie'
    };
  }, []);

  // Sync parent search query
  useEffect(() => {
    setSearchQuery(parentSearchQuery || '');
    setSearchInput(parentSearchQuery || '');
  }, [parentSearchQuery]);

  // Helper: fetch TMDB discover/trending and map to MDLDramaSummary
  const fetchTmdbDramas = useCallback(async (endpoint: string): Promise<MDLDramaSummary[]> => {
    const separator = endpoint.includes('?') ? '&' : '?';
    const res = await window.fetch(`${TMDB_BASE_URL}${endpoint}${separator}api_key=${apiKey}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((item: any) => !item.genre_ids?.includes(16))
      .map(mapTmdbToMdlSummary);
  }, [apiKey, mapTmdbToMdlSummary]);

  // Helper: fetch MDL seasonal and map to MDLDramaSummary
  const fetchMdlSeasonal = useCallback(async (year: number, quarter: number): Promise<MDLDramaSummary[]> => {
    const res = await window.fetch(`/api/drama/seasonal/${year}/${quarter}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.dramas || []).map((d: any) => ({
      title: d.title,
      slug: d.slug || (d.title ? d.title.toLowerCase().replace(/[^a-z0-9]/g, '-') : `mdl-${Math.random()}`),
      year: d.year || String(year),
      image: d.image || 'https://images.unsplash.com/photo-1574375927938-d5a98e8edd85?q=80&w=400',
      rating: d.rating,
      url: d.url,
    }));
  }, []);

  // Fetch initial catalog data
  useEffect(() => {
    const fetchCatalog = async () => {
      setLoading(true);
      setError(null);
      try {
        // 1. Fetch Calendar (MDL)
        const calRes = await window.fetch('/api/drama/calendar');
        if (calRes.ok) {
          const calData = await calRes.json();
          setCalendarDramas(calData.calendar || {});
          
          // Set selected day to current day if possible
          const currentDayStr = new Date().toLocaleDateString('en-US', { weekday: 'long' });
          if (calData.calendar && calData.calendar[currentDayStr]) {
            setSelectedDay(currentDayStr);
          }
        }

        // 2. Fetch Trending (TMDB trending TV in Asia)
        const trendingItems = await fetchTmdbDramas('/trending/tv/week?language=en-US&with_original_language=ko|zh|ja');
        setTrending(trendingItems);

        // 3. Fetch Regional Rows (TMDB discover with origin country filter)
        const [kdItems, cdItems, jdItems, otherItems] = await Promise.all([
          fetchTmdbDramas('/discover/tv?with_origin_country=KR&sort_by=popularity.desc&language=en-US'),
          fetchTmdbDramas('/discover/tv?with_origin_country=CN&sort_by=popularity.desc&language=en-US'),
          fetchTmdbDramas('/discover/tv?with_origin_country=JP&sort_by=popularity.desc&language=en-US'),
          fetchTmdbDramas('/discover/tv?with_origin_country=TH|TW|PH&sort_by=popularity.desc&language=en-US'),
        ]);
        setKDramas(kdItems);
        setCDramas(cdItems);
        setJDramas(jdItems);
        setOtherDramas(otherItems);

        // 4. Fetch Subcategories / Genres (TMDB discover with genre IDs)
        // Genre 10749 = Romance, Genre 10759 = Action & Adventure (TV)
        const [romanceItems, actionItems] = await Promise.all([
          fetchTmdbDramas('/discover/tv?with_genres=10749&with_origin_country=KR|CN|JP&sort_by=popularity.desc&language=en-US'),
          fetchTmdbDramas('/discover/tv?with_genres=10759&with_origin_country=KR|CN|JP&sort_by=popularity.desc&language=en-US'),
        ]);
        setRomanceKDramas(romanceItems);
        setActionDramas(actionItems);

        // 5. Fetch Seasonal Rows (MDL seasonal endpoint)
        const [s1Items, s2Items] = await Promise.all([
          fetchMdlSeasonal(2026, 1), // Winter 2026
          fetchMdlSeasonal(2025, 4), // Fall 2025
        ]);
        setSeasonalRow1(s1Items);
        setSeasonalRow2(s2Items);

      } catch (err: any) {
        console.error(err);
        setError("Unable to connect to the Asian drama service. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchCatalog();
  }, [fetchTmdbDramas, fetchMdlSeasonal]);

  // Fetch search results
  useEffect(() => {
    if (!searchQuery) {
      setSearchResults([]);
      return;
    }
    const performSearch = async () => {
      setSearchLoading(true);
      try {
        const res = await window.fetch(`/api/drama/search/q/${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setSearchLoading(false);
      }
    };

    performSearch();
  }, [searchQuery]);

  // Infinite Scroll / Lazy Load Category Rows
  const loadMoreQuarters = useCallback(async () => {
    if (currentLoadIndex >= additionalQuarters.length || loadingMoreRows) return;
    setLoadingMoreRows(true);
    const item = additionalQuarters[currentLoadIndex];
    try {
      let items = await fetchTmdbDramas(
        `/discover/tv?with_genres=18&with_origin_country=KR|CN|JP&first_air_date_year=${item.year}&sort_by=vote_average.desc&vote_count.gte=20`
      );
      if (items.length === 0) {
        items = await fetchTmdbDramas(
          `/discover/tv?with_genres=18&with_origin_country=KR|CN|JP&first_air_date_year=${item.year}&sort_by=popularity.desc`
        );
      }
      if (items.length > 0) {
        setInfiniteRows(prev => [...prev, { title: item.title, items }]);
      }
      setCurrentLoadIndex(prev => prev + 1);
    } catch (_) {}
    setLoadingMoreRows(false);
  }, [currentLoadIndex, loadingMoreRows, fetchTmdbDramas]);

  useEffect(() => {
    if (loading || searchQuery) return;
    const handleScroll = () => {
      if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 600) {
        loadMoreQuarters();
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [loadMoreQuarters, loading, searchQuery]);

  // Fetch details for Hero Carousel item
  const activeHero = trending[heroIndex] || null;
  useEffect(() => {
    if (!activeHero) return;
    setHeroDetails(null);
    setHeroBackdrop(null);
    setHeroLoading(true);

    const loadHero = async () => {
      try {
        let tmdbId = activeHero.tmdbId;
        const mediaType = activeHero.mediaType || 'tv';

        if (activeHero.slug.startsWith('tmdb-') && tmdbId) {
          // Fetch directly from TMDB for details, backdrop, and logo
          const tmdbRes = await window.fetch(`${TMDB_BASE_URL}/${mediaType}/${tmdbId}?api_key=${apiKey}&append_to_response=images`);
          if (tmdbRes.ok) {
            const tmdbData = await tmdbRes.json();
            setHeroDetails({
              title: tmdbData.name || tmdbData.title,
              synopsis: tmdbData.overview,
              aired: tmdbData.first_air_date || tmdbData.release_date,
              rating: tmdbData.vote_average ? tmdbData.vote_average.toFixed(1) : undefined
            });
            if (tmdbData.backdrop_path) {
              setHeroBackdrop(`https://image.tmdb.org/t/p/w1280${tmdbData.backdrop_path}`);
            }
            const logo = tmdbData.images?.logos?.find((l: any) => l.iso_639_1 === 'en') || tmdbData.images?.logos?.[0];
            if (logo) {
              setDramaLogos(prev => ({ ...prev, [tmdbId!]: logo.file_path }));
            }
          }
        } else {
          // MDL item: fetch MDL details, then resolve/fetch TMDB assets
          const res = await window.fetch(`/api/drama/id/${activeHero.slug}`);
          if (res.ok) {
            const details = await res.json();
            setHeroDetails(details);
            
            const matchCacheKey = `movieverse_drama_tmdb_match_${activeHero.slug}`;
            const cached = localStorage.getItem(matchCacheKey);
            let resolvedMediaType = 'tv';
            if (cached) {
              const data = JSON.parse(cached);
              tmdbId = data.id;
              resolvedMediaType = data.mediaType || 'tv';
            } else {
              // Find match
              const searchRes = await window.fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${encodeURIComponent(details.title.replace(/\(\d{4}\)/, '').trim())}`);
              if (searchRes.ok) {
                const tvData = await searchRes.json();
                const match = tvData.results?.find((x: any) => ['ko', 'zh', 'ja'].includes(x.original_language)) || tvData.results?.[0];
                if (match) {
                  tmdbId = match.id;
                  resolvedMediaType = 'tv';
                  localStorage.setItem(matchCacheKey, JSON.stringify({ id: match.id, mediaType: 'tv', name: match.name, poster_path: match.poster_path, backdrop_path: match.backdrop_path }));
                }
              }
            }

            if (tmdbId) {
              // Fetch TMDB images (backdrop/logo)
              const imgRes = await window.fetch(`${TMDB_BASE_URL}/${resolvedMediaType}/${tmdbId}?api_key=${apiKey}&append_to_response=images`);
              if (imgRes.ok) {
                const imgData = await imgRes.json();
                if (imgData.backdrop_path) {
                  setHeroBackdrop(`https://image.tmdb.org/t/p/w1280${imgData.backdrop_path}`);
                }
                const logo = imgData.images?.logos?.find((l: any) => l.iso_639_1 === 'en') || imgData.images?.logos?.[0];
                if (logo) {
                  setDramaLogos(prev => ({ ...prev, [tmdbId!]: logo.file_path }));
                }
              }
            }
          }
        }
      } catch (_) {}
      setHeroLoading(false);
    };

    loadHero();
  }, [activeHero, apiKey]);

  // Carousel timer effect
  useEffect(() => {
    if (trending.length === 0 || searchQuery) return;
    const interval = setInterval(() => {
      setHeroIndex(prev => (prev + 1) % Math.min(trending.length, 5));
    }, 8500);
    return () => clearInterval(interval);
  }, [trending, searchQuery]);

  // Click card handler (Resolves TMDB ID first, then calls onMovieClick)
  const handleDramaClick = async (drama: MDLDramaSummary) => {
    if (drama.tmdbId) {
      onMovieClick({
        id: drama.tmdbId,
        title: drama.title,
        name: drama.title,
        poster_path: drama.image ? drama.image.replace('https://image.tmdb.org/t/p/w500', '') : '',
        media_type: drama.mediaType || 'tv'
      } as any);
      return;
    }

    if (drama.slug.startsWith('tmdb-')) {
      const parsedId = parseInt(drama.slug.replace('tmdb-', ''), 10);
      onMovieClick({
        id: parsedId,
        title: drama.title,
        name: drama.title,
        poster_path: drama.image ? drama.image.replace('https://image.tmdb.org/t/p/w500', '') : '',
        media_type: drama.mediaType || 'tv'
      } as any);
      return;
    }

    const matchCacheKey = `movieverse_drama_tmdb_match_${drama.slug}`;
    const cached = localStorage.getItem(matchCacheKey);
    if (cached) {
      try {
        const data = JSON.parse(cached);
        if (data && data.id) {
          onMovieClick({
            id: data.id,
            title: data.name || drama.title,
            name: data.name || drama.title,
            poster_path: data.poster_path,
            media_type: data.mediaType || 'tv'
          } as any);
          return;
        }
      } catch (_) {}
    }

    // Trigger TMDB matching resolution overlay
    setMatchingStatus({ isActive: true, title: drama.title, error: null });

    try {
      // 1. Fetch MDL drama details first to get the title and aired year
      const detailsRes = await window.fetch(`/api/drama/id/${drama.slug}`);
      if (!detailsRes.ok) throw new Error("Failed to load drama details");
      const detailsData = await detailsRes.json();
      
      const year = detailsData.aired?.split(',').pop()?.trim() || drama.year;
      const title = detailsData.title || drama.title;

      let cleanTitle = title.replace(/\(\d{4}\)/g, '').trim();
      let queryStr = encodeURIComponent(cleanTitle);
      if (year) {
        queryStr += `&first_air_date_year=${year}`;
      }

      // Search TV Show
      const tvRes = await window.fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${queryStr}`);
      const tvData = await tvRes.json();
      let match = null;
      let matchedMediaType: 'tv' | 'movie' = 'tv';

      if (tvData && tvData.results && tvData.results.length > 0) {
        match = tvData.results.find((item: any) => 
          ['ko', 'zh', 'ja'].includes(item.original_language)
        ) || tvData.results[0];
      }

      if (!match) {
        // Search Movie
        const movieRes = await window.fetch(`${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
        const movieData = await movieRes.json();
        if (movieData && movieData.results && movieData.results.length > 0) {
          match = movieData.results.find((item: any) => 
            ['ko', 'zh', 'ja'].includes(item.original_language)
          ) || movieData.results[0];
          matchedMediaType = 'movie';
        }
      }

      if (match) {
        // Cache the match
        const matchData = {
          id: match.id,
          mediaType: matchedMediaType,
          poster_path: match.poster_path,
          backdrop_path: match.backdrop_path,
          name: match.name || match.title,
          original_name: match.original_name || match.original_title,
          vote_average: match.vote_average
        };
        localStorage.setItem(matchCacheKey, JSON.stringify(matchData));

        setMatchingStatus({ isActive: false, title: '', error: null });
        onMovieClick({
          id: match.id,
          title: match.name || match.title,
          name: match.name || match.title,
          poster_path: match.poster_path,
          media_type: matchedMediaType
        } as any);
      } else {
        throw new Error("No matching TMDB record found.");
      }
    } catch (err: any) {
      console.error(err);
      setMatchingStatus({ isActive: true, title: drama.title, error: err.message || "Failed to resolve TMDB ID" });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSearchQuery(searchInput.trim());
    }
  };

  const clearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    if (onSearchClear) onSearchClear();
  };

  if (loading) {
    return <DramaPageSkeleton />;
  }

  return (
    <div className="min-h-screen bg-[#030303] text-white pb-24 relative select-none font-sans">
      
      {/* TMDB Matching Loader Overlay */}
      {matchingStatus.isActive && (
        <div className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0c0c0e]/95 border border-white/10 rounded-3xl p-8 max-w-sm w-full text-center relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 to-amber-500 animate-pulse" />
            
            {matchingStatus.error ? (
              <div className="flex flex-col items-center gap-4">
                <AlertTriangle className="w-12 h-12 text-amber-500 animate-bounce" />
                <h3 className="text-lg font-bold">Show Not Found</h3>
                <p className="text-zinc-400 text-xs leading-relaxed">{matchingStatus.error}</p>
                <button
                  onClick={() => setMatchingStatus({ isActive: false, title: '', error: null })}
                  className="mt-2 px-5 py-2 rounded-full bg-white/5 hover:bg-white/10 text-xs font-semibold border border-white/10 transition-colors cursor-pointer"
                >
                  Go Back
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-5">
                <div className="relative flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full border-t-2 border-red-600 animate-spin absolute" />
                  <Tv className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Matching Stream Index</h3>
                  <p className="text-zinc-400 text-xs mt-1">Finding TMDB records for <span className="text-white font-semibold">"{matchingStatus.title}"</span>...</p>
                </div>
                <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-red-600 h-full w-1/2 rounded-full animate-[loading-bar_1.5s_infinite_ease-in-out]" />
                </div>
                <p className="text-[10px] text-zinc-500">Connecting to media providers...</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Catalog View */}
      <>
        {/* Custom Hero Banner Carousel */}
        {activeHero && (
          <div className="relative w-full h-[54vh] min-h-[400px] max-h-[500px] md:h-[84vh] md:min-h-[580px] md:max-h-[820px] overflow-hidden group select-none bg-[#030303]">
            {/* Cover Art Backdrop */}
            <div className="absolute inset-0">
              <img 
                src={heroBackdrop || activeHero.image} 
                alt={activeHero.title}
                className="w-full h-full object-cover object-center transition-transform duration-1000 group-hover:scale-[1.03]" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#030303] via-[#030303]/35 to-transparent" />
              <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#030303]/90 via-[#030303]/45 to-transparent" />
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
            </div>

            {/* Hero Content Overlay */}
            <div className="absolute bottom-8 md:bottom-16 left-0 w-full px-5 sm:px-8 md:px-14 lg:px-16 z-20 flex flex-col items-center text-center md:items-start md:text-left gap-3 md:gap-3.5 md:max-w-2xl animate-in slide-in-from-bottom-8 duration-700 font-sans">
              {/* Logo or Title */}
              {activeHero.tmdbId && dramaLogos[activeHero.tmdbId] ? (
                <img
                  src={`https://image.tmdb.org/t/p/w500${dramaLogos[activeHero.tmdbId]}`}
                  alt={activeHero.title}
                  className="max-h-14 md:max-h-24 max-w-[78%] md:max-w-[85%] object-contain object-center md:object-left mx-auto md:mx-0 mb-0.5 drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] animate-in fade-in duration-300"
                />
              ) : (
                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[2.75rem] font-extrabold text-white leading-[1.12] tracking-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
                  {activeHero.title}
                </h1>
              )}

              {/* Clean Metadata Row */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs sm:text-sm font-medium text-white/90 drop-shadow-sm">
                {activeHero.rating && (
                  <>
                    <span className="flex items-center gap-1 font-semibold text-white">
                      <Star size={13} className="text-amber-400" fill="currentColor" />
                      {activeHero.rating}
                    </span>
                    <span className="text-white/40">·</span>
                  </>
                )}
                {activeHero.year && (
                  <>
                    <span>{activeHero.year}</span>
                    <span className="text-white/40">·</span>
                  </>
                )}
                <span>Drama</span>
              </div>

              {heroDetails && (
                <p className="text-white/80 text-xs sm:text-sm md:text-[15px] line-clamp-2 md:line-clamp-3 max-w-xl leading-relaxed drop-shadow-sm">
                  {heroDetails.synopsis}
                </p>
              )}

              <div className="flex flex-row items-center justify-center md:justify-start gap-3 w-full md:w-auto mt-1">
                <TvFocusButton
                  onClick={() => handleDramaClick(activeHero)}
                  className="px-5 sm:px-6 py-2.5 text-xs sm:text-sm rounded-full font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-all hover:scale-[1.02] active:scale-95 shadow-lg bg-white text-black hover:bg-white/90"
                >
                  <Play size={15} fill="currentColor" />
                  <span>Play</span>
                </TvFocusButton>
                <TvFocusButton
                  onClick={() => handleDramaClick(activeHero)}
                  className="px-5 sm:px-6 py-2.5 text-xs sm:text-sm rounded-full font-semibold flex items-center justify-center gap-2 whitespace-nowrap bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition-all hover:scale-[1.02] active:scale-95"
                >
                  <Info size={15} />
                  <span>More info</span>
                </TvFocusButton>
              </div>
            </div>

            {/* Bottom-Right Trending Badge + Carousel Dots (Desktop) */}
            <div className="hidden md:flex flex-col items-end gap-3.5 absolute right-14 bottom-12 z-30">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur-md shadow-lg">
                <span className="px-1.5 py-0.5 rounded bg-red-600 text-[10px] font-black tracking-wider text-white uppercase">TOP 10</span>
                <span className="text-xs font-medium text-white/90">#{heroIndex + 1} in Dramas</span>
              </div>
              <div className="flex flex-row items-center gap-1.5 pr-1">
                {trending.slice(0, 5).map((_, i) => (
                  <button
                    key={i}
                    aria-label={`Slide ${i + 1}`}
                    onClick={() => setHeroIndex(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${heroIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'}`}
                  />
                ))}
              </div>
            </div>

            {/* Mobile Carousel Dots */}
            <div className="flex md:hidden absolute left-1/2 -translate-x-1/2 bottom-2.5 z-30 flex-row items-center gap-1.5">
              {trending.slice(0, 5).map((_, i) => (
                <button
                  key={i}
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setHeroIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${heroIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/55'}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Catalog Header & Language Selector */}
        <div className="max-w-7xl mx-auto px-4 md:px-12 mt-6 select-none">
          <div className="flex items-center justify-between gap-3 w-full">
            <h2 className="text-lg md:text-2xl font-bold text-white/95 tracking-tight">
              Drama Catalog
            </h2>
            {/* Title Language Dropdown Selector */}
            <div className="relative group shrink-0">
              <button 
                onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)} 
                className="flex items-center gap-2 px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] rounded-full text-xs font-semibold text-white/90 hover:text-white transition-all active:scale-95 justify-between cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <Languages size={13} className="text-white/80" /> 
                  <span>{titleLanguage === 'english' ? 'English' : titleLanguage === 'romaji' ? 'Romaji' : 'Native'}</span>
                </div>
                <ChevronDown size={12} className={`text-white/55 group-hover:text-white transition-transform duration-200 ${isLangDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              {isLangDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsLangDropdownOpen(false)} />
                  <div className="absolute right-0 mt-2 w-40 liquid-glass-panel rounded-2xl p-1.5 z-50 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-2 duration-200 origin-top-right">
                    {[
                      { value: 'english', label: 'English' },
                      { value: 'romaji', label: 'Romaji' },
                      { value: 'native', label: 'Native' }
                    ].map((opt) => (
                      <button 
                        key={opt.value} 
                        onClick={() => { 
                          setTitleLanguage(opt.value as any); 
                          setIsLangDropdownOpen(false); 
                        }} 
                        className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center justify-between cursor-pointer ${
                          titleLanguage === opt.value 
                            ? 'liquid-glass-active' 
                            : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {opt.label}
                        {titleLanguage === opt.value && <Check size={12} />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Catalog Body */}
        <div className="max-w-7xl mx-auto mt-8 flex flex-col gap-10 select-none pb-16">
          {error && (
            <div className="mx-3 md:mx-6 bg-red-500/10 border border-red-500/20 p-5 rounded-2xl flex items-center gap-4 text-sm text-red-400">
              <AlertCircle className="shrink-0 animate-pulse" />
              <p>{error}</p>
            </div>
          )}

          {/* Search Results Grid */}
          {searchQuery && (
            <div className="px-3 md:px-6">
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-3.5 mb-6 text-left">
                <span className="w-2.5 h-6 rounded-full bg-red-600"></span>
                Search Results for "{searchQuery}"
              </h2>
              {searchLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
                </div>
              ) : searchResults.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                  {searchResults.map(drama => (
                    <DramaCard key={drama.slug} drama={drama} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} widthClass="w-full" />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 border border-white/5 rounded-2xl bg-[#0c0c0e]/30">
                  <p className="text-zinc-500 text-sm">No dramas found matching your query.</p>
                </div>
              )}
            </div>
          )}

          {/* Catalog Content (when not searching) */}
          {!searchQuery && (
            <>
              {/* Airing Calendar Section */}
              {Object.keys(calendarDramas).length > 0 && (
                <div className="mx-3 md:mx-6 bg-[#0c0c0e]/50 border border-white/5 rounded-2xl p-4 md:p-6 shadow-xl text-left text-zinc-100 font-sans">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-white/5 pb-4 mb-5 gap-4">
                    <div>
                      <h2 className="text-lg md:text-xl font-black text-white tracking-tight flex items-center gap-2.5">
                        <Calendar size={18} className="text-red-500" />
                        Airing Calendar
                      </h2>
                      <p className="text-zinc-500 text-[11px] mt-0.5 font-medium">Currently airing Asian dramas scheduled by days of the week.</p>
                    </div>
                    
                    {/* Weekdays Tabs */}
                    <div className="flex flex-wrap items-center gap-2 select-none">
                      {weekdays.map(day => {
                        const count = calendarDramas[day]?.length || 0;
                        const isActive = selectedDay === day;
                        return (
                          <button
                            key={day}
                            onClick={() => setSelectedDay(day)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border ${
                              isActive 
                                ? 'bg-red-600 border-red-600 text-white shadow-[0_4px_12px_rgba(220,38,38,0.25)]' 
                                : 'bg-[#121214] border-white/5 text-zinc-400 hover:bg-[#18181c] hover:text-white hover:border-white/10'
                            }`}
                          >
                            <span>{day.slice(0, 3)}</span>
                            {count > 0 && (
                              <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold ${isActive ? 'bg-white text-red-600' : 'bg-white/10 text-zinc-400'}`}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Day Content Row */}
                  {calendarDramas[selectedDay] && calendarDramas[selectedDay].length > 0 ? (
                    <div className="flex gap-5 overflow-x-auto pb-4 hide-scrollbar scroll-smooth">
                      {calendarDramas[selectedDay].map(drama => (
                        <DramaCard key={drama.slug} drama={drama} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-10">
                      <p className="text-zinc-500 text-xs font-semibold">No dramas scheduled for {selectedDay}.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Regional / Categorized Rows */}
              <DramaRow title="Trending Right Now" items={trending} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/trending/tv/week?language=en-US&with_original_language=ko|zh|ja" />
              <DramaRow title="Korean Hits (K-Dramas)" items={kDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_origin_country=KR&sort_by=popularity.desc&language=en-US" />
              <DramaRow title="Chinese Hits (C-Dramas)" items={cDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_origin_country=CN&sort_by=popularity.desc&language=en-US" />
              <DramaRow title="Japanese Hits (J-Dramas)" items={jDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_origin_country=JP&sort_by=popularity.desc&language=en-US" />
              
              {/* Subcategories (Genres) Rows */}
              <DramaRow title="Popular Romance & Melodramas" items={romanceKDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_genres=10749&with_origin_country=KR|CN|JP&sort_by=popularity.desc&language=en-US" />
              <DramaRow title="Action & Thrillers" items={actionDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_genres=10759&with_origin_country=KR|CN|JP&sort_by=popularity.desc&language=en-US" />
              
              {/* Seasonal & Others Rows */}
              <DramaRow title="Winter 2026 Hits" items={seasonalRow1} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} />
              <DramaRow title="Fall 2025 Hits" items={seasonalRow2} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} />
              <DramaRow title="Popular Thai & Other Asian Shows" items={otherDramas} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} endpoint="/discover/tv?with_origin_country=TH|TW|PH&sort_by=popularity.desc&language=en-US" />

              {/* Infinite Loaded Rows */}
              {infiniteRows.map((row, idx) => (
                <DramaRow key={idx} title={row.title} items={row.items} onDramaClick={handleDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} />
              ))}

              {/* Scrolling loading indicator */}
              {loadingMoreRows && (
                <div className="flex items-center justify-center py-6 gap-2">
                  <Loader2 className="w-5 h-5 text-red-600 animate-spin" />
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Loading older hits...</span>
                </div>
              )}
            </>
          )}
        </div>
      </>
    </div>
  );
};

// --- SUB COMPONENTS ---

export interface DramaCardProps {
  drama: any;
  onDramaClick: (d: any) => void;
  titleLanguage: 'english' | 'romaji' | 'native';
  apiKey: string;
  widthClass?: string;
}

export const DramaCard: React.FC<DramaCardProps> = ({ drama, onDramaClick, titleLanguage, apiKey, widthClass }) => {
  const { ref } = useTvFocus({
    onEnterPress: () => onDramaClick(drama)
  });

  const [imageUrl, setImageUrl] = useState<string>(drama.image);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoLoading, setLogoLoading] = useState<boolean>(true);
  const [displayTitle, setDisplayTitle] = useState<string>(drama.title);
  const [rating, setRating] = useState<number | null>(drama.rating ? parseFloat(drama.rating) : null);

  useEffect(() => {
    setImageUrl(drama.image);
    setDisplayTitle(drama.title);
    setRating(drama.rating ? parseFloat(drama.rating) : null);
  }, [drama.title, drama.image, drama.rating]);

  // Asynchronously resolve TMDB high-res backdrop and logo
  useEffect(() => {
    let isMounted = true;
    
    const resolveTmdbAndLogo = async () => {
      let tmdbId = drama.tmdbId;
      let mediaType = drama.mediaType || 'tv';

      const safeSlug = (drama.slug && drama.slug !== 'undefined') 
        ? drama.slug 
        : (drama.title ? drama.title.toLowerCase().replace(/[^a-z0-9]/g, '-') : `drama-${Math.random()}`);

      if (!tmdbId && safeSlug.startsWith('tmdb-')) {
        tmdbId = parseInt(safeSlug.replace('tmdb-', ''), 10);
      }

      // If drama already has a valid full poster image, set it directly
      let resolvedPoster: string | null = drama.image || null;

      const matchCacheKey = `movieverse_drama_v3_match_${safeSlug}`;
      const logoCacheKey = `movieverse_drama_logo_${safeSlug}`;
      
      const cachedMatch = localStorage.getItem(matchCacheKey);
      const cachedLogo = localStorage.getItem(logoCacheKey);

      if (cachedMatch) {
        try {
          const matchData = JSON.parse(cachedMatch);
          tmdbId = matchData.id;
          mediaType = matchData.mediaType || mediaType;
          if (matchData.poster_path) {
            resolvedPoster = `https://image.tmdb.org/t/p/w500${matchData.poster_path}`;
          } else if (matchData.backdrop_path) {
            resolvedPoster = `https://image.tmdb.org/t/p/w500${matchData.backdrop_path}`;
          }
          if (isMounted && resolvedPoster) {
            setImageUrl(resolvedPoster);
          }
          if (isMounted) {
            if (titleLanguage === 'native' && matchData.original_name) {
              setDisplayTitle(matchData.original_name);
            } else {
              setDisplayTitle(drama.title);
            }
            if (matchData.vote_average) {
              setRating(matchData.vote_average);
            }
          }
        } catch (_) {}
      }

      if (!tmdbId) {
        try {
          const cleanTitle = drama.title.replace(/\(\d{4}\)/g, '').trim();
          const year = drama.year;
          let queryStr = encodeURIComponent(cleanTitle);
          if (year) {
            queryStr += `&first_air_date_year=${year}`;
          }
          
          const tvRes = await window.fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${queryStr}`);
          const tvData = await tvRes.json();
          let match = null;

          const cleanLower = cleanTitle.toLowerCase();

          if (tvData && tvData.results && tvData.results.length > 0) {
            // Find a result that actually matches Asian origin language and title
            match = tvData.results.find((item: any) => {
              const itemTitle = (item.name || item.original_name || '').toLowerCase();
              const isAsian = ['ko', 'zh', 'ja'].includes(item.original_language);
              return isAsian && (itemTitle.includes(cleanLower) || cleanLower.includes(itemTitle));
            }) || tvData.results.find((item: any) => ['ko', 'zh', 'ja'].includes(item.original_language));
          }

          if (!match) {
            const movieRes = await window.fetch(`${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
            const movieData = await movieRes.json();
            if (movieData && movieData.results && movieData.results.length > 0) {
              match = movieData.results.find((item: any) => {
                const itemTitle = (item.title || item.original_title || '').toLowerCase();
                const isAsian = ['ko', 'zh', 'ja'].includes(item.original_language);
                return isAsian && (itemTitle.includes(cleanLower) || cleanLower.includes(itemTitle));
              }) || movieData.results.find((item: any) => ['ko', 'zh', 'ja'].includes(item.original_language));
              if (match) mediaType = 'movie';
            }
          }

          if (match) {
            tmdbId = match.id;
            mediaType = match.first_air_date ? 'tv' : 'movie';
            if (match.poster_path) {
              resolvedPoster = `https://image.tmdb.org/t/p/w500${match.poster_path}`;
            } else if (match.backdrop_path) {
              resolvedPoster = `https://image.tmdb.org/t/p/w500${match.backdrop_path}`;
            }
            if (resolvedPoster && isMounted) {
              setImageUrl(resolvedPoster);
            }
            const matchData = {
              id: match.id,
              mediaType,
              poster_path: match.poster_path,
              backdrop_path: match.backdrop_path,
              name: drama.title, // Store canonical title to prevent overwrite
              original_name: match.original_name || match.original_title || drama.title,
              vote_average: match.vote_average
            };
            localStorage.setItem(matchCacheKey, JSON.stringify(matchData));
            
            if (isMounted) {
              if (titleLanguage === 'native' && matchData.original_name) {
                setDisplayTitle(matchData.original_name);
              } else {
                setDisplayTitle(drama.title);
              }
              if (match.vote_average) {
                setRating(match.vote_average);
              }
            }
          }
        } catch (e) {
          console.error("Failed resolving TMDB match in DramaCard:", e);
        }
      }

      if (isMounted) {
        if (resolvedPoster) {
          setImageUrl(resolvedPoster);
        } else if (drama.image) {
          setImageUrl(drama.image);
        } else if (drama.backdrop) {
          setImageUrl(drama.backdrop);
        }
      }

      if (tmdbId) {
        if (cachedLogo !== null) {
          if (isMounted) {
            setLogoUrl(cachedLogo || null);
            setLogoLoading(false);
          }
        } else {
          try {
            const imgRes = await window.fetch(`${TMDB_BASE_URL}/${mediaType}/${tmdbId}/images?api_key=${apiKey}`);
            const imgData = await imgRes.json();
            const logo = imgData.logos?.find((l: any) => l.iso_639_1 === 'en') || imgData.logos?.[0];
            if (logo && isMounted) {
              const logoPath = `https://image.tmdb.org/t/p/w300${logo.file_path}`;
              setLogoUrl(logoPath);
              localStorage.setItem(logoCacheKey, logoPath);
            } else if (isMounted) {
              setLogoUrl(null);
              localStorage.setItem(logoCacheKey, '');
            }
          } catch (e) {
            console.error("Logo fetch failed for DramaCard:", e);
            if (isMounted) {
              setLogoUrl(null);
              localStorage.setItem(logoCacheKey, '');
            }
          } finally {
            if (isMounted) {
              setLogoLoading(false);
            }
          }
        }
      } else {
        if (isMounted) {
          setLogoLoading(false);
        }
      }
    };

    resolveTmdbAndLogo();

    return () => {
      isMounted = false;
    };
  }, [drama.slug, drama.tmdbId, drama.image, drama.backdrop, drama.title, drama.rating, titleLanguage, apiKey]);

  return (
    <div
      ref={ref}
      onClick={() => onDramaClick(drama)}
      className={`group flex flex-col gap-2 shrink-0 ${widthClass || 'w-[125px] sm:w-[145px] md:w-[150px]'} cursor-pointer select-none text-left`}
    >
      {/* Vertical Poster Container */}
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 group-hover:border-red-500/50 group-hover:shadow-[0_0_20px_rgba(239,68,68,0.25)] group-hover:scale-[1.03] transition-all duration-500">
        <img
          src={imageUrl || "https://placehold.co/300x450/111/444?text=Loading..."}
          alt={displayTitle}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />

        {/* Episode Badge */}
        {drama.episode && (
          <div className="absolute top-2 right-2 bg-red-600/90 backdrop-blur-sm text-[8px] font-bold text-white px-1.5 py-0.5 rounded shadow-md z-10 font-sans">
            {drama.episode.replace('Episode ', 'Ep ')}
          </div>
        )}
      </div>

      {/* Details below poster */}
      <div className="flex flex-col px-1">
        <h4 className="text-xs md:text-sm font-medium text-zinc-200 line-clamp-2 group-hover:text-red-500 transition-colors duration-300 leading-snug min-h-[32px] md:min-h-[40px]">
          {displayTitle}
        </h4>
        <div className="flex items-center justify-between mt-1 text-[9px] text-zinc-400 font-semibold font-sans">
          <span>{drama.year || drama.network || 'Airing'}</span>
          {rating ? (
            <span className="flex items-center gap-1 font-bold text-white/90">
              <Star size={10} fill="currentColor" className="text-yellow-400" />
              {rating.toFixed(1)}
            </span>
          ) : drama.air_time ? (
            <span className="uppercase text-[8px] px-1 py-0.2 rounded bg-white/5 text-zinc-300 border border-white/5">
              {drama.air_time}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export interface DramaRowProps {
  title: string;
  items: any[];
  onDramaClick: (d: any) => void;
  titleLanguage: 'english' | 'romaji' | 'native';
  apiKey: string;
  endpoint?: string;
  onExpand?: () => void;
}

export const DramaRow: React.FC<DramaRowProps> = ({ title, items: initialItems, onDramaClick, titleLanguage, apiKey, endpoint, onExpand }) => {
  const [items, setItems] = useState<any[]>(initialItems);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Sync initial items when they change
  useEffect(() => {
    setItems(initialItems);
    setPage(1);
    setHasMore(true);
  }, [initialItems]);

  const loadNextPage = async () => {
    if (!endpoint || !apiKey || loadingMore || !hasMore) return;
    setLoadingMore(true);

    const nextPage = page + 1;
    const separator = endpoint.includes('?') ? '&' : '?';
    const url = `${TMDB_BASE_URL}${endpoint}${separator}api_key=${apiKey}&page=${nextPage}`;

    try {
      const res = await window.fetch(url);
      if (res.ok) {
        const data = await res.json();
        const results = (data.results || [])
          .filter((item: any) => !item.genre_ids?.includes(16)) // Exclude Animation
          .map((item: any) => ({
            title: item.name || item.title,
            slug: `tmdb-${item.id}`,
            year: (item.first_air_date || item.release_date || '').slice(0, 4),
            image: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : 'https://images.unsplash.com/photo-1574375927938-d5a98e8edd85?q=80&w=400',
            backdrop: item.backdrop_path ? `${TMDB_IMAGE_BASE}${item.backdrop_path}` : undefined,
            rating: item.vote_average ? item.vote_average.toFixed(1) : undefined,
            tmdbId: item.id,
            mediaType: item.first_air_date ? 'tv' : 'movie'
          }));

        if (results.length === 0) {
          setHasMore(false);
        } else {
          setItems(prev => {
            // Avoid duplicates
            const existingIds = new Set(prev.map(x => x.tmdbId));
            const uniqueResults = results.filter(x => !existingIds.has(x.tmdbId));
            return [...prev, ...uniqueResults];
          });
          setPage(nextPage);
        }
      } else {
        setHasMore(false);
      }
    } catch (e) {
      console.error("Error loading next page in DramaRow:", e);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!endpoint) return;
    const target = e.currentTarget;
    if (target.scrollWidth - target.scrollLeft - target.clientWidth < 800) {
      loadNextPage();
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <div className="animate-in fade-in duration-500 text-left font-sans select-none px-3 md:px-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2 select-none">
          {title}
        </h3>
        {onExpand && (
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
        className="flex gap-5 overflow-x-auto pb-4 hide-scrollbar scroll-smooth"
      >
        {items.map((drama) => (
          <DramaCard key={drama.slug} drama={drama} onDramaClick={onDramaClick} titleLanguage={titleLanguage} apiKey={apiKey} />
        ))}
        {loadingMore && (
          <div className="shrink-0 w-[80px] flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-red-600 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};

// --- SHIMMER SKELETON LOADER ---

export const DramaPageSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#030303] pb-24 text-white font-sans text-left overflow-hidden">
      {/* Hero Banner Skeleton */}
      <div className="relative w-full h-[65vh] md:h-[75vh] bg-zinc-900/40 flex flex-col justify-end p-8 md:p-16 border-b border-white/5">
        <div className="max-w-3xl space-y-4">
          <div className="h-6 w-32 bg-white/10 rounded-full animate-pulse" />
          <div className="h-12 w-3/4 bg-white/10 rounded-xl animate-pulse" />
          <div className="h-4 w-full bg-white/10 rounded-lg animate-pulse" />
          <div className="h-4 w-2/3 bg-white/10 rounded-lg animate-pulse" />
          <div className="flex gap-3 pt-2">
            <div className="h-10 w-28 bg-white/10 rounded-full animate-pulse" />
            <div className="h-10 w-28 bg-white/10 rounded-full animate-pulse" />
          </div>
        </div>
      </div>

      {/* Rows Skeletons */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 mt-12 space-y-12">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-4 text-left">
            <div className="h-6 w-48 bg-white/10 rounded-md animate-pulse" />
            <div className="flex gap-5 overflow-x-hidden pb-4">
              {[1, 2, 3, 4, 5, 6, 7].map((j) => (
                <div key={j} className="flex flex-col gap-2 shrink-0 w-[125px] sm:w-[145px] md:w-[150px]">
                  <div className="w-full aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl animate-pulse" />
                  <div className="h-3.5 bg-white/10 rounded-full w-3/4 animate-pulse" />
                  <div className="h-2.5 bg-white/5 rounded-full w-1/2 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
