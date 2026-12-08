import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Search, Play, Info, X, Loader2, ChevronRight } from 'lucide-react';
import { Movie, GENRES_MAP } from '../types';
import { MovieCard, MovieSkeleton, TMDB_BASE_URL, TMDB_BACKDROP_BASE, TMDB_IMAGE_BASE, tvFetch } from './Shared';
import { TvFocusButton, TvFocusInput } from '../tvNavigation';
import { ExpandedCategoryModal } from './Modals';

const fetch = tvFetch;

interface GenrePageProps {
  genreName: string;
  apiKey: string;
  onMovieClick: (movie: Movie) => void;
  onClose: () => void;
  isExclusive?: boolean;
}

// Map movie genre IDs to TMDB TV genre IDs where TMDB differs
const getTvGenreId = (movieGenreId: number): number => {
  if (movieGenreId === 28 || movieGenreId === 12) return 10759; // Action & Adventure
  if (movieGenreId === 878 || movieGenreId === 14) return 10765; // Sci-Fi & Fantasy
  if (movieGenreId === 10752) return 10768; // War & Politics
  return movieGenreId;
};

interface GenreRowConfig {
  id: string;
  title: string;
  endpoint: string;
  mediaType: 'movie' | 'tv';
}

export const GenrePage: React.FC<GenrePageProps> = ({
  genreName,
  apiKey,
  onMovieClick,
  onClose,
  isExclusive = false,
}) => {
  const genreId = GENRES_MAP[genreName] || 28;
  const tvGenreId = getTvGenreId(genreId);

  const [heroMovie, setHeroMovie] = useState<Movie | null>(null);
  const [rowsData, setRowsData] = useState<Record<string, Movie[]>>({});
  const [loading, setLoading] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Movie[]>([]);
  const [searching, setSearching] = useState(false);

  const [expandedCategory, setExpandedCategory] = useState<{
    title: string;
    items: Movie[];
    endpoint?: string;
    mediaType?: 'movie' | 'tv';
  } | null>(null);

  const rowConfigs: GenreRowConfig[] = [
    {
      id: 'popular',
      title: `Popular in ${genreName}`,
      endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=popularity.desc`,
      mediaType: 'movie',
    },
    {
      id: 'top_rated',
      title: `Top Rated ${genreName}`,
      endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=vote_average.desc&vote_count.gte=250`,
      mediaType: 'movie',
    },
    {
      id: 'tv_series',
      title: `${genreName} TV Series`,
      endpoint: `${TMDB_BASE_URL}/discover/tv?with_genres=${tvGenreId}&sort_by=popularity.desc`,
      mediaType: 'tv',
    },
    {
      id: 'new_releases',
      title: `New ${genreName} Releases`,
      endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&sort_by=primary_release_date.desc&vote_count.gte=20`,
      mediaType: 'movie',
    },
    {
      id: 'classics',
      title: `Classic ${genreName}`,
      endpoint: `${TMDB_BASE_URL}/discover/movie?with_genres=${genreId}&primary_release_date.lte=2008-12-31&sort_by=vote_average.desc&vote_count.gte=300`,
      mediaType: 'movie',
    },
  ];

  // Debounce in-genre search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset on genre change
  useEffect(() => {
    setSearchInput('');
    setSearchQuery('');
    setHeroMovie(null);
    setRowsData({});
    setScrolled(false);
  }, [genreName]);

  // Fetch genre rows + hero
  useEffect(() => {
    if (!apiKey) return;
    let active = true;
    setLoading(true);

    const loadGenre = async () => {
      try {
        const responses = await Promise.all(
          rowConfigs.map(async (row) => {
            const sep = row.endpoint.includes('?') ? '&' : '?';
            const res = await fetch(`${row.endpoint}${sep}api_key=${apiKey}&page=1`);
            if (!res.ok) return { id: row.id, items: [] as Movie[] };
            const data = await res.json();
            const items: Movie[] = (data.results || [])
              .filter((m: any) => m.poster_path || m.backdrop_path)
              .map((m: any) => ({
                ...m,
                media_type: row.mediaType,
                title: m.title || m.name,
              }));
            return { id: row.id, items };
          })
        );

        if (!active) return;

        const map: Record<string, Movie[]> = {};
        responses.forEach((r) => {
          map[r.id] = r.items;
        });

        const popularItems = map['popular'] || [];
        const heroCandidate =
          popularItems.find((m) => m.backdrop_path) || popularItems[0] || null;

        setHeroMovie(heroCandidate);
        setRowsData(map);
      } catch (err) {
        console.error('GenrePage fetch error:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadGenre();
    return () => {
      active = false;
    };
  }, [genreName, genreId, tvGenreId, apiKey]);

  // Search inside this genre
  const runGenreSearch = useCallback(async () => {
    if (!searchQuery || !apiKey) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const [movieRes, tvRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(searchQuery)}&include_adult=false`),
        fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${encodeURIComponent(searchQuery)}&include_adult=false`),
      ]);
      const movieData = movieRes.ok ? await movieRes.json() : { results: [] };
      const tvData = tvRes.ok ? await tvRes.json() : { results: [] };

      const combined = [
        ...(movieData.results || [])
          .filter((m: any) => !m.genre_ids?.length || m.genre_ids.includes(genreId))
          .map((m: any) => ({ ...m, media_type: 'movie' as const })),
        ...(tvData.results || [])
          .filter((t: any) => !t.genre_ids?.length || t.genre_ids.includes(tvGenreId))
          .map((t: any) => ({ ...t, media_type: 'tv' as const })),
      ].filter((item) => item.poster_path || item.backdrop_path);

      setSearchResults(combined);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, [searchQuery, apiKey, genreId, tvGenreId]);

  useEffect(() => {
    runGenreSearch();
  }, [runGenreSearch]);

  return createPortal(
    <div
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 20)}
      className="fixed inset-0 z-[100] bg-[#030303] overflow-y-auto font-sans text-white"
    >
      {/* Sticky Transparent-to-Blurred Header */}
      <div
        className={`sticky top-0 left-0 right-0 z-50 px-3.5 py-3 md:px-6 md:py-4 flex items-center justify-between gap-2.5 transition-all duration-300 ${
          searchQuery ? '' : '-mb-[60px] md:-mb-[68px]'
        } ${
          scrolled || searchQuery
            ? 'bg-black/60 backdrop-blur-2xl backdrop-saturate-150 shadow-lg'
            : 'bg-gradient-to-b from-black/50 via-black/15 to-transparent backdrop-blur-none'
        }`}
      >
        <div className="flex items-center gap-2.5 md:gap-4 min-w-0">
          <TvFocusButton
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-all active:scale-95 text-white shrink-0"
          >
            <ArrowLeft size={18} />
          </TvFocusButton>
          <h2 className="text-sm sm:text-lg md:text-xl font-bold text-white tracking-tight truncate">
            {genreName}
          </h2>
        </div>

        {/* Genre Search Bar */}
        <div className="relative flex items-center w-[150px] sm:w-60 md:w-72 shrink-0 transition-all duration-300 focus-within:w-[175px] sm:focus-within:w-68 md:focus-within:w-80 z-50">
          <Search
            className="absolute left-3 transition-colors duration-300 pointer-events-none text-white/40"
            size={14}
          />
          <TvFocusInput
            type="text"
            value={searchInput}
            onChange={(e: any) => setSearchInput(e.target.value)}
            placeholder={`Search ${genreName}...`}
            className="w-full bg-white/[0.06] border border-white/10 hover:border-white/20 rounded-full py-1.5 pl-8 pr-7 text-xs focus:outline-none focus:bg-black/70 focus:border-white/30 transition-all placeholder-white/35 text-white"
          />
          {searchInput && (
            <TvFocusButton
              onClick={() => setSearchInput('')}
              className="absolute right-2.5 p-1 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-all"
            >
              <X size={12} />
            </TvFocusButton>
          )}
        </div>
      </div>

      {searchQuery ? (
        <div className="max-w-7xl mx-auto px-4 md:px-8 pb-28 md:pb-16 pt-6 sm:pt-8">
          <div className="flex items-center justify-between mb-6 border-b border-white/5 pb-4">
            <h4 className="text-sm md:text-lg font-bold tracking-tight text-white">
              Search Results for "{searchQuery}" in {genreName}
            </h4>
            {searching && <Loader2 size={16} className="text-white/60 animate-spin" />}
          </div>

          {searching && searchResults.length === 0 ? (
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6">
              {[...Array(9)].map((_, i) => (
                <MovieSkeleton key={i} />
              ))}
            </div>
          ) : searchResults.length > 0 ? (
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6 animate-in fade-in duration-300">
              {searchResults.map((movie) => (
                <MovieCard
                  key={`${movie.media_type}-${movie.id}`}
                  movie={movie}
                  onClick={onMovieClick}
                  isWatched={false}
                  onToggleWatched={() => {}}
                  className="w-full"
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Search size={32} className="text-zinc-600 mb-3" />
              <h3 className="text-base font-bold text-white mb-1">No Matches Found</h3>
              <p className="text-xs text-zinc-400 max-w-sm">
                No {genreName} titles matched "{searchQuery}".
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Hero Banner or Skeleton */}
          {loading && !heroMovie ? (
            <div className="relative w-full h-[52vh] min-h-[380px] max-h-[480px] md:h-[75vh] md:max-h-none bg-zinc-900/40 overflow-hidden animate-pulse">
              <div className="absolute bottom-0 left-0 w-full px-5 pt-6 pb-8 md:p-12 flex flex-col items-center text-center md:items-start md:text-left gap-3 md:gap-4 md:max-w-4xl">
                <div className="h-9 md:h-14 w-52 md:w-80 bg-white/10 rounded-xl" />
                <div className="h-3.5 w-44 bg-white/10 rounded-full" />
                <div className="space-y-1.5 w-full max-w-xl">
                  <div className="h-3 w-full bg-white/[0.07] rounded" />
                  <div className="h-3 w-4/5 mx-auto md:mx-0 bg-white/[0.07] rounded" />
                </div>
                <div className="flex items-center justify-center md:justify-start gap-2.5 pt-1">
                  <div className="h-10 w-32 bg-white/15 rounded-full" />
                  <div className="h-10 w-28 bg-white/10 rounded-full" />
                </div>
              </div>
            </div>
          ) : heroMovie ? (
            <div
              className="relative w-full h-[52vh] min-h-[380px] max-h-[480px] md:h-[75vh] md:max-h-none overflow-hidden group cursor-pointer"
              onClick={() => onMovieClick(heroMovie)}
            >
              <div className="absolute inset-0">
                <img
                  src={
                    heroMovie.backdrop_path
                      ? `${TMDB_BACKDROP_BASE}${heroMovie.backdrop_path}`
                      : `${TMDB_IMAGE_BASE}${heroMovie.poster_path}`
                  }
                  className="w-full h-full object-cover object-center transition-transform duration-1000 group-hover:scale-105"
                  alt={heroMovie.title || heroMovie.name}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#030303] via-[#030303]/60 to-transparent" />
                <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#030303] via-[#030303]/35 to-transparent" />
              </div>

              <div className="absolute bottom-0 left-0 w-full px-5 pt-6 pb-8 md:p-12 z-20 flex flex-col items-center text-center md:items-start md:text-left gap-2.5 md:gap-4 md:max-w-4xl animate-in slide-in-from-bottom-10 duration-700">
                <h3 className="text-3xl md:text-5xl font-black text-white leading-tight tracking-tight drop-shadow-2xl">
                  {heroMovie.title || heroMovie.name}
                </h3>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-4 text-xs sm:text-sm font-medium text-gray-300">
                  <span className="text-green-400 font-bold">
                    {heroMovie.vote_average ? heroMovie.vote_average.toFixed(1) : 'NR'} Rating
                  </span>
                  <span>•</span>
                  <span>
                    {heroMovie.release_date?.split('-')[0] ||
                      heroMovie.first_air_date?.split('-')[0] ||
                      'TBA'}
                  </span>
                  <span>•</span>
                  <span>{genreName}</span>
                </div>

                <p className="text-gray-300 text-xs md:text-lg line-clamp-2 max-w-2xl leading-relaxed drop-shadow-md">
                  {heroMovie.overview}
                </p>

                <div className="flex flex-row items-center justify-center md:justify-start gap-2.5 sm:gap-3 w-full sm:w-auto mt-1 md:mt-2">
                  {isExclusive && (
                    <TvFocusButton
                      onClick={(e: any) => {
                        e?.stopPropagation();
                        onMovieClick(heroMovie);
                      }}
                      className="px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-base rounded-full font-bold flex items-center justify-center gap-2 whitespace-nowrap bg-white hover:bg-white/90 text-black transition-all hover:scale-[1.02] active:scale-95 shadow-md"
                    >
                      <Play size={16} fill="currentColor" /> Watch Now
                    </TvFocusButton>
                  )}
                  <TvFocusButton
                    onClick={(e: any) => {
                      e?.stopPropagation();
                      onMovieClick(heroMovie);
                    }}
                    className="px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-base rounded-full font-bold flex items-center justify-center gap-2 whitespace-nowrap bg-white/20 hover:bg-white/35 backdrop-blur-md text-white transition-all hover:scale-[1.02] active:scale-95"
                  >
                    <Info size={16} /> More Info
                  </TvFocusButton>
                </div>
              </div>
            </div>
          ) : null}

          {/* Subcategory Rows or Skeleton */}
          <div className="max-w-7xl mx-auto px-4 md:px-8 pb-28 md:pb-16 pt-8">
            {loading ? (
              <div className="space-y-10 animate-pulse">
                {[...Array(3)].map((_, idx) => (
                  <div key={idx} className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-44 bg-white/10 rounded-md" />
                      <div className="h-3.5 w-14 bg-white/10 rounded" />
                    </div>
                    <div className="flex gap-4 overflow-hidden pb-2">
                      {[...Array(7)].map((__, i) => (
                        <div
                          key={i}
                          className="shrink-0 w-[125px] sm:w-[145px] md:w-[150px] space-y-2"
                        >
                          <div className="w-full aspect-[2/3] bg-white/[0.06] rounded-xl border border-white/5" />
                          <div className="h-3.5 w-4/5 bg-white/[0.08] rounded" />
                          <div className="h-2.5 w-1/2 bg-white/[0.05] rounded" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-10">
                {rowConfigs.map((row) => {
                  const items = rowsData[row.id] || [];
                  if (items.length === 0) return null;
                  return (
                    <div key={row.id} className="text-left">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm md:text-base font-bold tracking-tight text-white/90">
                          {row.title}
                        </h4>
                        <button
                          onClick={() =>
                            setExpandedCategory({
                              title: row.title,
                              items,
                              endpoint: row.endpoint,
                              mediaType: row.mediaType,
                            })
                          }
                          className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors active:scale-95 select-none cursor-pointer"
                        >
                          <span>See All</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>
                      <div className="flex gap-4 overflow-x-auto pb-4 pt-1 hide-scrollbar -mx-4 px-4 md:-mx-8 md:px-8">
                        {items.map((movie) => (
                          <MovieCard
                            key={`${row.id}-${movie.id}`}
                            movie={movie}
                            onClick={onMovieClick}
                            isWatched={false}
                            onToggleWatched={() => {}}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      <ExpandedCategoryModal
        isOpen={expandedCategory !== null}
        onClose={() => setExpandedCategory(null)}
        title={expandedCategory?.title || ''}
        mode="movie"
        initialItems={expandedCategory?.items || []}
        apiKey={apiKey}
        endpoint={expandedCategory?.endpoint}
        mediaType={expandedCategory?.mediaType}
        onItemClick={onMovieClick}
        renderItem={(item) => (
          <MovieCard
            movie={item}
            onClick={onMovieClick}
            isWatched={false}
            onToggleWatched={() => {}}
            className="w-full"
          />
        )}
      />
    </div>,
    document.body
  );
};
