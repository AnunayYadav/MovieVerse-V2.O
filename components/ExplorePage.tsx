
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Award, TrendingUp, Tv, Film, Star, Play, Plus, LayoutGrid, Sparkles, ChevronRight, Check, AlertCircle, Loader2, ArrowLeft, ExternalLink, Globe, ChevronDown, Info, Search, X } from 'lucide-react';
import { Movie, UserProfile, Provider, GENRES_MAP } from '../types';
import { TMDB_BASE_URL, TMDB_IMAGE_BASE, TMDB_BACKDROP_BASE, MovieCard, MovieSkeleton, getWatchmodeKey, PosterMarquee, tvFetch } from './Shared';
import { useTvFocus, TvFocusButton, TvFocusInput } from '../tvNavigation';
import { ExpandedCategoryModal } from './Modals';

const fetch = tvFetch;

interface ExplorePageProps {
    apiKey: string;
    onMovieClick: (m: Movie) => void;
    userProfile: UserProfile;
    appRegion?: string;
    searchQuery?: string;
    setSearchQuery?: (q: string) => void;
    initialOtt?: number | null;
    initialProvider?: any | null;
    onClose?: () => void;
    onStudioClick?: (id: number, name: string) => void;
}

interface BrandConfig {
    id: string;
    companyId: number;
    name: string;
    bg: string;
    border: string;
    invertLogo?: boolean;
    pattern?: string;
}

const DISNEY_BRANDS: BrandConfig[] = [
    {
        id: 'disney',
        companyId: 2,
        name: 'Walt Disney Pictures',
        bg: 'from-[#081a42] via-[#0c265e] to-[#040b1e]',
        border: 'hover:border-blue-400 hover:shadow-[0_0_25px_rgba(59,130,246,0.5)]',
        invertLogo: true
    },
    {
        id: 'pixar',
        companyId: 3,
        name: 'Pixar',
        bg: 'from-[#0277bd] via-[#0288d1] to-[#014e82]',
        border: 'hover:border-sky-300 hover:shadow-[0_0_25px_rgba(56,189,248,0.5)]',
        invertLogo: true
    },
    {
        id: 'marvel',
        companyId: 420,
        name: 'Marvel Studios',
        bg: 'from-[#880d0d] via-[#5c0606] to-[#1a0202]',
        border: 'hover:border-red-500 hover:shadow-[0_0_25px_rgba(239,68,68,0.6)]',
        invertLogo: false
    },
    {
        id: 'starwars',
        companyId: 1,
        name: 'Lucasfilm',
        bg: 'from-[#141622] via-[#0c0e18] to-[#040509]',
        border: 'hover:border-yellow-400 hover:shadow-[0_0_25px_rgba(250,204,21,0.5)]',
        pattern: 'stars',
        invertLogo: true
    },
    {
        id: 'natgeo',
        companyId: 7521,
        name: 'National Geographic',
        bg: 'from-[#002747] via-[#001c34] to-[#000e1b]',
        border: 'hover:border-amber-400 hover:shadow-[0_0_25px_rgba(245,158,11,0.5)]',
        invertLogo: true
    },
    {
        id: '20th',
        companyId: 25,
        name: '20th Century Studios',
        bg: 'from-[#422904] via-[#291902] to-[#0e0901]',
        border: 'hover:border-amber-300 hover:shadow-[0_0_25px_rgba(245,158,11,0.5)]',
        invertLogo: true
    }
];

const ProviderBrandCards: React.FC<{ providerId: number; apiKey?: string; onStudioClick?: (id: number, name: string) => void }> = ({ providerId, apiKey, onStudioClick }) => {
    const [companyDetailsMap, setCompanyDetailsMap] = useState<Record<number, { name: string; logo_path: string | null }>>({});

    let brands: BrandConfig[] = [];
    if (providerId === 337) { // Disney+
        brands = DISNEY_BRANDS;
    }

    useEffect(() => {
        if (!apiKey || brands.length === 0) return;
        let isMounted = true;

        const fetchCompanies = async () => {
            const detailsMap: Record<number, { name: string; logo_path: string | null }> = {};
            await Promise.all(
                brands.map(async (b) => {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/company/${b.companyId}?api_key=${apiKey}`);
                        if (res.ok) {
                            const data = await res.json();
                            detailsMap[b.companyId] = {
                                name: data.name || b.name,
                                logo_path: data.logo_path ? `${TMDB_IMAGE_BASE}${data.logo_path}` : null
                            };
                        }
                    } catch (e) {
                        console.error("Failed to fetch company info for id", b.companyId, e);
                    }
                })
            );
            if (isMounted) {
                setCompanyDetailsMap(detailsMap);
            }
        };

        fetchCompanies();

        return () => {
            isMounted = false;
        };
    }, [apiKey, providerId]);

    if (brands.length === 0) return null;

    return (
        <div className="mb-10 select-none">
            <div className="flex items-center justify-between mb-3.5 px-1">
                <h4 className="text-xs md:text-sm font-bold uppercase tracking-wider text-white/70">
                    Studio Collections
                </h4>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3.5 sm:gap-4">
                {brands.map((brand) => {
                    const info = companyDetailsMap[brand.companyId];
                    const logoUrl = info?.logo_path;
                    const studioName = info?.name || brand.name;

                    return (
                        <div
                            key={brand.id}
                            onClick={() => onStudioClick && onStudioClick(brand.companyId, studioName)}
                            className={`group relative aspect-[16/9] rounded-xl md:rounded-2xl overflow-hidden cursor-pointer border border-white/20 bg-gradient-to-br ${brand.bg} shadow-lg hover:shadow-2xl hover:scale-105 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center justify-center p-4 ${brand.border}`}
                        >
                            {/* Starfield overlay for Star Wars */}
                            {brand.pattern === 'stars' && (
                                <div className="absolute inset-0 bg-[radial-gradient(#fff_1.2px,transparent_1.2px)] [background-size:10px_10px] opacity-40 group-hover:opacity-70 transition-opacity pointer-events-none" />
                            )}
                            
                            {/* Metallic sheen */}
                            <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/20 opacity-40 group-hover:opacity-90 transition-opacity duration-500 pointer-events-none" />
                            
                            {/* Inset Border Highlight */}
                            <div className="absolute inset-0 ring-1 ring-inset ring-white/15 rounded-xl md:rounded-2xl pointer-events-none group-hover:ring-white/40 transition-all" />

                            {/* Transparent Logo directly over the colorful gradient card backdrop */}
                            <div className="relative z-10 w-full h-full flex items-center justify-center transform group-hover:scale-110 transition-transform duration-300">
                                {logoUrl ? (
                                    <img 
                                        src={logoUrl}
                                        alt={studioName}
                                        className={`max-h-[65%] max-w-[80%] object-contain filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] ${brand.invertLogo ? 'brightness-0 invert' : ''}`}
                                    />
                                ) : (
                                    <span className="text-xs font-extrabold text-white uppercase tracking-wider text-center line-clamp-1 font-sans drop-shadow-md">
                                        {studioName}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const REGION_NAMES: Record<string, string> = {
    'US': 'U.S.',
    'IN': 'India',
    'GB': 'U.K.',
    'JP': 'Japan',
    'KR': 'South Korea',
    'FR': 'France',
    'DE': 'Germany'
};

const BRAND_THEMES: Record<number, { accent: string, bg: string, text: string, gradient: string }> = {
    8: { accent: '#E50914', bg: '#000000', text: '#ffffff', gradient: 'from-[#E50914]/20 to-black' }, // Netflix
    337: { accent: '#0063e5', bg: '#040714', text: '#f9f9f9', gradient: 'from-[#0063e5]/20 to-[#040714]' }, // Disney+
    119: { accent: '#00A8E1', bg: '#00050d', text: '#ffffff', gradient: 'from-[#00A8E1]/20 to-[#00050d]' }, // Prime
    384: { accent: '#5b1da3', bg: '#000000', text: '#ffffff', gradient: 'from-[#5b1da3]/20 to-black' }, // Max
    350: { accent: '#ffffff', bg: '#000000', text: '#ffffff', gradient: 'from-gray-800 to-black' }, // Apple TV+
    15: { accent: '#1ce783', bg: '#0b0c0f', text: '#ffffff', gradient: 'from-[#1ce783]/10 to-[#0b0c0f]' }, // Hulu
    531: { accent: '#0064ff', bg: '#000000', text: '#ffffff', gradient: 'from-blue-900/40 to-black' }, // Paramount+
    386: { accent: '#ffff00', bg: '#000000', text: '#ffffff', gradient: 'from-yellow-500/10 to-black' }, // Peacock
};

const DEFAULT_THEME = { accent: '#ef4444', bg: '#030303', text: '#ffffff', gradient: 'from-white/5 to-[#030303]' };

const getBrandCardStyle = (providerId: number) => {
    switch (providerId) {
        case 8: // Netflix
            return "bg-gradient-to-br from-red-950/20 via-zinc-900 to-black border-red-950/40 hover:border-red-600/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 337: // Disney+
            return "bg-gradient-to-br from-blue-950/20 via-slate-900 to-black border-blue-950/40 hover:border-blue-500/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 119: // Prime Video
            return "bg-gradient-to-br from-sky-950/20 via-zinc-900 to-black border-sky-950/40 hover:border-sky-500/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 350: // Apple TV
            return "bg-gradient-to-br from-zinc-800/20 via-zinc-900 to-black border-zinc-800/40 hover:border-zinc-500 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 15: // Hulu
            return "bg-gradient-to-br from-emerald-950/15 via-zinc-900 to-black border-emerald-950/40 hover:border-emerald-500/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 384: // Max
            return "bg-gradient-to-br from-violet-950/20 via-zinc-900 to-black border-violet-950/40 hover:border-violet-500/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)]";
        case 531: // Paramount+
            return "bg-gradient-to-br from-blue-950/15 via-zinc-900 to-black border-blue-950/30 hover:border-blue-600/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.04)]";
        case 386: // Peacock
            return "bg-gradient-to-br from-amber-950/15 via-zinc-900 to-black border-amber-950/30 hover:border-amber-600/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.04)]";
        default:
            return "bg-gradient-to-br from-zinc-900/40 to-black border-zinc-800/40 hover:border-zinc-700/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.04)]";
    }
};

const getSubcategoriesConfig = (providerId: number, providerName: string) => {
    // 1. Start with the platform-specific curated base genres
    let baseCategories: Array<{ id: string, label: string, genres?: string, year?: number }> = [];
    
    switch (providerId) {
        case 8: // Netflix
            baseCategories = [
                { id: 'netflix_popular', label: 'Popular on Netflix', genres: '' },
                { id: 'netflix_action', label: 'Action & Adventure', genres: '28,12' },
                { id: 'netflix_drama', label: 'Award-Winning Dramas', genres: '18' },
                { id: 'netflix_comedy', label: 'Comedy & Romance', genres: '35,10749' },
                { id: 'netflix_scifi', label: 'Sci-Fi & Fantasy Blockbusters', genres: '878,14' },
                { id: 'netflix_thriller', label: 'Thrillers & Suspense', genres: '53' },
                { id: 'netflix_horror', label: 'Chilling Horror', genres: '27' },
                { id: 'netflix_mystery', label: 'Mystery & Crime', genres: '80,9648' },
                { id: 'netflix_doc', label: 'Insightful Documentaries', genres: '99' },
                { id: 'netflix_family', label: 'Family Movie Night', genres: '10751,16' }
            ];
            break;
        case 337: // Disney+
            baseCategories = [
                { id: 'disney_popular', label: 'Popular on Disney+', genres: '' },
                { id: 'disney_animation', label: 'Disney & Pixar Animation', genres: '16' },
                { id: 'disney_adventure', label: 'Marvel & Action Adventure', genres: '28,12' },
                { id: 'disney_scifi', label: 'Star Wars & Sci-Fi', genres: '878' },
                { id: 'disney_family', label: 'Family Classics', genres: '10751' },
                { id: 'disney_docs', label: 'Nature & Documentaries', genres: '99' },
                { id: 'disney_drama', label: 'Drama & Inspiring Stories', genres: '18' },
                { id: 'disney_fantasy', label: 'Fantasy & Magic', genres: '14' },
                { id: 'disney_musical', label: 'Music & Musicals', genres: '10402' },
                { id: 'disney_comedy', label: 'Comedy Hits', genres: '35' }
            ];
            break;
        case 119: // Prime Video
            baseCategories = [
                { id: 'prime_popular', label: 'Popular on Prime Video', genres: '' },
                { id: 'prime_action', label: 'Action Blockbusters', genres: '28,12' },
                { id: 'prime_drama', label: 'Award-Winning Dramas', genres: '18' },
                { id: 'prime_scifi', label: 'Sci-Fi & Thrillers', genres: '878,53' },
                { id: 'prime_family', label: 'Family & Animation', genres: '10751,16' },
                { id: 'prime_comedy', label: 'Laugh-Out-Loud Comedies', genres: '35' },
                { id: 'prime_mystery', label: 'Mystery & Crime Suspense', genres: '80,9648' },
                { id: 'prime_romance', label: 'Romance & Heartfelt Stories', genres: '10749' },
                { id: 'prime_horror', label: 'Horror & Dark Thrillers', genres: '27,53' },
                { id: 'prime_docs', label: 'Fascinating Documentaries', genres: '99' }
            ];
            break;
        case 384: // Max
            baseCategories = [
                { id: 'max_popular', label: 'Popular on Max', genres: '' },
                { id: 'max_drama', label: 'HBO & Max Drama Masterpieces', genres: '18' },
                { id: 'max_dc', label: 'DC & Action Blockbusters', genres: '28' },
                { id: 'max_mystery', label: 'Mystery, Crime & Noir', genres: '80,9648' },
                { id: 'max_comedy', label: 'Comedies & Variety', genres: '35' },
                { id: 'max_scifi', label: 'Sci-Fi & Mind-Bending Fantasy', genres: '878,14' },
                { id: 'max_thriller', label: 'Thrillers & High Suspense', genres: '53' },
                { id: 'max_docs', label: 'Gripping Documentaries', genres: '99' },
                { id: 'max_horror', label: 'Horror & Supernatural', genres: '27' },
                { id: 'max_family', label: 'Family & Adventure', genres: '10751,12' }
            ];
            break;
        case 350: // Apple TV+
            baseCategories = [
                { id: 'apple_popular', label: 'Popular on Apple TV+', genres: '' },
                { id: 'apple_drama', label: 'Acclaimed Dramas', genres: '18' },
                { id: 'apple_scifi', label: 'Sci-Fi & Thrillers', genres: '878,53' },
                { id: 'apple_comedy', label: 'Comedies & Feel-Good Hits', genres: '35' },
                { id: 'apple_docs', label: 'Documentaries & True Stories', genres: '99' },
                { id: 'apple_action', label: 'Action & High Stakes Adventure', genres: '28,12' },
                { id: 'apple_mystery', label: 'Mystery & Crime Noir', genres: '80,9648' },
                { id: 'apple_family', label: 'Family & Animation', genres: '10751,16' },
                { id: 'apple_romance', label: 'Romance & Drama', genres: '10749,18' }
            ];
            break;
        default: // Generalized
            baseCategories = [
                { id: 'gen_popular', label: `Popular on ${providerName}`, genres: '' },
                { id: 'gen_action', label: `Action & Adventure on ${providerName}`, genres: '28,12' },
                { id: 'gen_comedy', label: `Comedies on ${providerName}`, genres: '35' },
                { id: 'gen_drama', label: `Drama Masterpieces on ${providerName}`, genres: '18' },
                { id: 'gen_scifi', label: `Sci-Fi & Fantasy on ${providerName}`, genres: '878,14' },
                { id: 'gen_thriller', label: `Thrillers & Suspense on ${providerName}`, genres: '53' },
                { id: 'gen_horror', label: `Horror & Mystery on ${providerName}`, genres: '27,9648' },
                { id: 'gen_family', label: `Family Movie Night on ${providerName}`, genres: '10751,16' },
                { id: 'gen_romance', label: `Romance & Heartfelt on ${providerName}`, genres: '10749' },
                { id: 'gen_docs', label: `Documentaries on ${providerName}`, genres: '99' }
            ];
            break;
    }

    // 2. Dynamic Year-Wise Categories (Current year 2026 down to 2020)
    const years = [2026, 2025, 2024, 2023, 2022, 2020];
    const yearCategories = years.map(y => ({
        id: `yr_${y}_${providerId}`,
        label: `Best of ${y}`,
        genres: '',
        year: y
    }));

    // 3. Dynamic Genre + Year combinations
    const combinationCategories = [
        { id: `comb_act_2026_${providerId}`, label: 'Action Blockbusters (2026)', genres: '28,12', year: 2026 },
        { id: `comb_com_2026_${providerId}`, label: 'New Comedy Releases (2026)', genres: '35', year: 2026 },
        { id: `comb_dra_2026_${providerId}`, label: 'Dramatic Releases (2026)', genres: '18', year: 2026 },
        { id: `comb_act_2025_${providerId}`, label: 'Action Hits of 2025', genres: '28,12', year: 2025 },
        { id: `comb_com_2025_${providerId}`, label: 'Top Comedies of 2025', genres: '35', year: 2025 },
        { id: `comb_dra_2025_${providerId}`, label: 'Dramas of 2025', genres: '18', year: 2025 },
        { id: `comb_sci_2025_${providerId}`, label: 'Sci-Fi Hits of 2025', genres: '878', year: 2025 },
        { id: `comb_act_2024_${providerId}`, label: 'Action Hits of 2024', genres: '28,12', year: 2024 },
        { id: `comb_sci_2024_${providerId}`, label: 'Sci-Fi & Thrillers of 2024', genres: '878,53', year: 2024 },
        { id: `comb_com_2024_${providerId}`, label: 'Comedies of 2024', genres: '35', year: 2024 },
        { id: `comb_dra_2024_${providerId}`, label: 'Dramas of 2024', genres: '18', year: 2024 },
        { id: `comb_act_2023_${providerId}`, label: 'Action Hits of 2023', genres: '28,12', year: 2023 }
    ];

    // Combine them all: base genres, then years, then combination hits!
    return [...baseCategories, ...yearCategories, ...combinationCategories];
};

interface SubcategoryRowProps {
    title: string;
    items: Movie[];
    onMovieClick: (m: Movie) => void;
    onExpand?: () => void;
}

const SubcategoryRow: React.FC<SubcategoryRowProps> = ({ title, items, onMovieClick, onExpand }) => {
    if (!items || items.length === 0) return null;
    return (
        <div className="mb-10">
            <div className="flex items-center justify-between mb-4 px-1 select-none">
                <h4 className="text-sm md:text-base font-bold tracking-tight text-white/90">
                    {title}
                </h4>
                {onExpand && items.length > 0 && (
                    <button
                        onClick={onExpand}
                        className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors active:scale-95 select-none cursor-pointer"
                    >
                        <span>See All</span>
                        <ChevronRight size={12} />
                    </button>
                )}
            </div>
            <div className="flex gap-4 overflow-x-auto pb-4 pt-1 hide-scrollbar -mx-4 px-4 md:-mx-8 md:px-8">
                {items.map((movie) => (
                    <MovieCard 
                        key={movie.id} 
                        movie={movie} 
                        onClick={onMovieClick} 
                        isWatched={false} 
                        onToggleWatched={() => {}} 
                    />
                ))}
            </div>
        </div>
    );
};

const TrendingMovieItem = ({ movie, idx, onMovieClick }: { movie: Movie, idx: number, onMovieClick: (m: Movie) => void, key?: any }) => {
    const { ref } = useTvFocus({
        onEnterPress: () => onMovieClick(movie)
    });
    return (
        <div 
            ref={ref}
            key={movie.id} 
            className="relative shrink-0 w-[140px] md:w-[200px] flex items-end group cursor-pointer focus:outline-none" 
            onClick={() => onMovieClick(movie)}
        >
            <div className="absolute -bottom-6 left-0 z-0 text-[120px] md:text-[180px] font-black leading-none select-none pointer-events-none transition-all duration-700 transform group-hover:scale-105 opacity-70 group-hover:opacity-95"
                style={{ color: '#000', WebkitTextStroke: '1.5px rgba(255,255,255,0.3)', transform: 'translateX(-25%)', fontFamily: 'Inter, sans-serif' }}>
                {idx + 1}
            </div>
            <div className="relative z-10 w-[80%] ml-auto aspect-[2/3] rounded-lg overflow-hidden bg-zinc-900 shadow-xl transition-all duration-500 group-hover:-translate-y-2 border border-white/5 group-hover:border-white/10">
                <img src={movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : "https://placehold.co/300x450"} className="w-full h-full object-cover" alt={movie.title} loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
        </div>
    );
};

export const ExplorePage: React.FC<ExplorePageProps> = ({ apiKey, onMovieClick, userProfile, appRegion = "US", searchQuery, setSearchQuery, initialOtt = null, initialProvider = null, onClose, onStudioClick }) => {
    const [exploreRegion, setExploreRegion] = useState("Global");
    const [isRegionDropdownOpen, setIsRegionDropdownOpen] = useState(false);
    const [topMovies, setTopMovies] = useState<Movie[]>([]);
    const [topShows, setTopShows] = useState<Movie[]>([]);
    const [ottMovies, setOttMovies] = useState<Movie[]>([]);
    const [ottPage, setOttPage] = useState(1);
    const [hasMoreOtt, setHasMoreOtt] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [platforms, setPlatforms] = useState<any[]>(initialProvider ? [initialProvider] : []);
    const [activeOtt, setActiveOtt] = useState<number | null>(initialOtt);
    const [expandedCategory, setExpandedCategory] = useState<{ title: string; items: Movie[]; endpoint?: string } | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingPlatforms, setLoadingPlatforms] = useState(true);
    const [marqueeMovies, setMarqueeMovies] = useState<Movie[]>([]);

    const [ottSearchInput, setOttSearchInput] = useState("");
    const [ottSearchQuery, setOttSearchQuery] = useState("");
    const [ottSearchResults, setOttSearchResults] = useState<Movie[]>([]);
    const [searching, setSearching] = useState(false);
    const [ottScrolled, setOttScrolled] = useState(false);

    const [subcategoriesData, setSubcategoriesData] = useState<Record<string, Movie[]>>({});
    const [loadingSubcategories, setLoadingSubcategories] = useState(false);

    const sentinelRef = useRef<HTMLDivElement | null>(null);

    const isExclusive = true;
    const activeProvider = platforms.find(p => p.provider_id === activeOtt);
    const theme = activeOtt ? (BRAND_THEMES[activeOtt] || DEFAULT_THEME) : DEFAULT_THEME;
    const regionName = REGION_NAMES[exploreRegion] || 'Worldwide';

    // Fail-safe render-time filtering and deduplication
    const filteredForRender = (() => {
        const seenNames = new Set<string>();
        const result: any[] = [];
        for (const platform of platforms) {
            const name = platform.provider_name;
            if (!name) continue;
            const lowerName = name.toLowerCase();
            
            // Skip sub-channels, add-ons, and stores to keep it ultra premium and clean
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
            
            // Normalize names to group duplicates (e.g. Amazon Video vs Amazon Prime Video)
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
            result.push(platform);
        }
        return result; // Show all providers to allow endless scrolling without duplicates
    })();

    useEffect(() => {
        const fetchPlatforms = async () => {
            setLoadingPlatforms(true);
            const wmKey = getWatchmodeKey();
            try {
                // If region is Global, fetch watch providers from multiple popular countries to represent a comprehensive global list
                const regionsToFetch = exploreRegion === 'Global' 
                    ? ['US', 'IN', 'JP', 'KR', 'GB', 'FR', 'DE', 'CA', 'AU', 'BR', 'MX', 'ES', 'IT']
                    : [exploreRegion];

                // Fetch watch providers for each region in parallel
                const tmdbPromises = regionsToFetch.map(async (reg) => {
                    try {
                        const res = await fetch(`${TMDB_BASE_URL}/watch/providers/movie?api_key=${apiKey}&watch_region=${reg}`);
                        if (!res.ok) throw new Error(`Status ${res.status}`);
                        const data = await res.json();
                        return { region: reg, results: data.results || [] };
                    } catch (err) {
                        console.error(`Error fetching providers for region ${reg}:`, err);
                        return { region: reg, results: [] };
                    }
                });

                const responses = await Promise.all(tmdbPromises);
                
                // For Watchmode, fetch for default appRegion or 'US'
                let wmSources: any[] = [];
                if (wmKey) {
                    const targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
                    try {
                        const wmRes = await fetch(`https://api.watchmode.com/v1/sources/?apiKey=${wmKey}&regions=${targetRegion}`);
                        if (wmRes.ok) wmSources = await wmRes.json();
                    } catch (e) {
                        console.error("Watchmode fetch error:", e);
                    }
                }

                const seenIds = new Set<number>();
                const seenNormNames = new Set<string>();
                const combinedProviders: any[] = [];

                for (const resp of responses) {
                    const reg = resp.region;
                    for (const provider of resp.results) {
                        const providerId = provider.provider_id;
                        const providerName = provider.provider_name;
                        if (!providerName || !providerId) continue;

                        const lowerName = providerName.toLowerCase();
                        // Skip sub-channels, add-ons, and stores to keep it ultra premium and clean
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

                        if (seenIds.has(providerId) || seenNormNames.has(normName)) {
                            // Find the existing provider in the list and append this region
                            const existing = combinedProviders.find(p => p.provider_id === providerId || p.normName === normName);
                            if (existing && !existing.regions.includes(reg)) {
                                existing.regions.push(reg);
                            }
                            continue;
                        }

                        seenIds.add(providerId);
                        seenNormNames.add(normName);

                        const wmMatch = Array.isArray(wmSources) ? wmSources.find(s => 
                            s.name?.toLowerCase().replace(/\s+/g, '') === providerName.toLowerCase().replace(/\s+/g, '')
                        ) : null;

                        combinedProviders.push({
                            provider_id: providerId,
                            provider_name: providerName,
                            normName: normName,
                            logo_path: provider.logo_path ? `https://image.tmdb.org/t/p/original${provider.logo_path}` : (wmMatch?.logo_url || ""),
                            regions: [reg],
                            isWM: !!wmMatch
                        });
                    }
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

                // Do not slice so we show all providers (scrolling endlessly)
                setPlatforms(combinedProviders);
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingPlatforms(false);
            }
        };
        fetchPlatforms();
    }, [apiKey, appRegion, exploreRegion]);

    useEffect(() => {
        const fetchRankings = async () => {
            setLoading(true);
            try {
                const regionQuery = exploreRegion === 'Global' ? "" : `&region=${exploreRegion}`;
                const [moviesRes, showsRes] = await Promise.all([
                    fetch(`${TMDB_BASE_URL}/trending/movie/day?api_key=${apiKey}${regionQuery}`).then(r => r.json()),
                    fetch(`${TMDB_BASE_URL}/trending/tv/day?api_key=${apiKey}${regionQuery}`).then(r => r.json())
                ]);
                setMarqueeMovies(moviesRes.results || []);
                setTopMovies(moviesRes.results?.slice(0, 10) || []);
                setTopShows(showsRes.results?.slice(0, 10).map((s:any) => ({ ...s, media_type: 'tv', title: s.name })) || []);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        };
        fetchRankings();
    }, [apiKey, exploreRegion]);

    // Reset and fetch page 1 when provider changes or region changes
    useEffect(() => {
        setOttSearchInput("");
        setOttSearchQuery("");
        setOttSearchResults([]);
        setSearching(false);

        if (!activeOtt) {
            setOttMovies([]);
            setOttPage(1);
            setHasMoreOtt(true);
            return;
        }

        let isMounted = true;
        const fetchInitial = async () => {
            setLoading(true);
            setOttPage(1);
            setHasMoreOtt(true);
            
            // Choose the correct region for this specific provider when exploreRegion is Global
            let targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
            if (exploreRegion === 'Global' && activeProvider && activeProvider.regions) {
                const userReg = appRegion || 'US';
                if (activeProvider.regions.includes(userReg)) {
                    targetRegion = userReg;
                } else if (activeProvider.regions.length > 0) {
                    targetRegion = activeProvider.regions[0];
                }
            }

            try {
                const url = `${TMDB_BASE_URL}/discover/movie?api_key=${apiKey}&watch_region=${targetRegion}&with_watch_providers=${activeOtt}&sort_by=popularity.desc&page=1`;
                const response = await fetch(url);
                const data = await response.json();
                if (isMounted) {
                    const results = data.results || [];
                    setOttMovies(results);
                    setHasMoreOtt(results.length > 0 && data.total_pages > 1);
                }
            } catch (err) {
                console.error(err);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchInitial();

        return () => {
            isMounted = false;
        };
    }, [activeOtt, apiKey, appRegion, exploreRegion, activeProvider]);

    // Debounce OTT search input
    useEffect(() => {
        const handler = setTimeout(() => {
            setOttSearchQuery(ottSearchInput);
        }, 400);
        return () => clearTimeout(handler);
    }, [ottSearchInput]);

    // Fetch search results for active OTT
    useEffect(() => {
        if (!activeOtt || !ottSearchQuery.trim()) {
            setOttSearchResults([]);
            setSearching(false);
            return;
        }

        let isMounted = true;
        const searchOTT = async () => {
            setSearching(true);
            
            // Choose the correct region for this specific provider when exploreRegion is Global
            let targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
            if (exploreRegion === 'Global' && activeProvider && activeProvider.regions) {
                const userReg = appRegion || 'US';
                if (activeProvider.regions.includes(userReg)) {
                    targetRegion = userReg;
                } else if (activeProvider.regions.length > 0) {
                    targetRegion = activeProvider.regions[0];
                }
            }

            try {
                const searchUrl = `${TMDB_BASE_URL}/search/multi?api_key=${apiKey}&query=${encodeURIComponent(ottSearchQuery)}&language=en-US&page=1&include_adult=false`;
                const searchRes = await fetch(searchUrl);
                const searchData = await searchRes.json();
                const rawResults = searchData.results || [];
                
                const validResults = rawResults.filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv');
                const itemsToVerify = validResults.slice(0, 12);
                
                const verifiedResults = await Promise.all(itemsToVerify.map(async (item: any) => {
                    try {
                        const providerUrl = `${TMDB_BASE_URL}/${item.media_type}/${item.id}/watch/providers?api_key=${apiKey}`;
                        const providerRes = await fetch(providerUrl);
                        const providerData = await providerRes.json();
                        const providers = providerData.results || {};
                        const regionData = providers[targetRegion] || {};
                        const allProviders = [
                            ...(regionData.flatrate || []),
                            ...(regionData.free || []),
                            ...(regionData.ads || []),
                            ...(regionData.rent || []),
                            ...(regionData.buy || [])
                        ];
                        const hasProvider = allProviders.some((p: any) => p.provider_id === activeOtt);
                        if (hasProvider) {
                            return {
                                ...item,
                                title: item.title || item.name
                            } as Movie;
                        }
                        return null;
                    } catch (err) {
                        console.error("Error verifying watch provider for id", item.id, err);
                        return null;
                    }
                }));

                if (isMounted) {
                    const finalMatches = verifiedResults.filter((item): item is Movie => item !== null);
                    setOttSearchResults(finalMatches);
                }
            } catch (err) {
                console.error("Error in OTT search flow:", err);
            } finally {
                if (isMounted) {
                    setSearching(false);
                }
            }
        };

        searchOTT();

        return () => {
            isMounted = false;
        };
    }, [ottSearchQuery, activeOtt, apiKey, appRegion, exploreRegion, activeProvider]);

    // Fetch subcategories for active OTT
    useEffect(() => {
        if (!activeOtt) {
            setSubcategoriesData({});
            return;
        }

        let isMounted = true;
        const fetchSubcategories = async () => {
            setLoadingSubcategories(true);
            const config = getSubcategoriesConfig(activeOtt, activeProvider?.provider_name || 'this App');
            
            // Choose the correct region for this specific provider when exploreRegion is Global
            let targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
            if (exploreRegion === 'Global' && activeProvider && activeProvider.regions) {
                const userReg = appRegion || 'US';
                if (activeProvider.regions.includes(userReg)) {
                    targetRegion = userReg;
                } else if (activeProvider.regions.length > 0) {
                    targetRegion = activeProvider.regions[0];
                }
            }

            try {
                const promises = config.map(async (cat) => {
                    try {
                        const genreParam = cat.genres ? `&with_genres=${cat.genres}` : '';
                        const yearParam = cat.year ? `&primary_release_year=${cat.year}` : '';
                        const url = `${TMDB_BASE_URL}/discover/movie?api_key=${apiKey}&watch_region=${targetRegion}&with_watch_providers=${activeOtt}${genreParam}${yearParam}&sort_by=popularity.desc&page=1`;
                        const res = await fetch(url);
                        if (!res.ok) throw new Error(`Status ${res.status}`);
                        const data = await res.json();
                        return { id: cat.id, label: cat.label, movies: data.results || [] };
                    } catch (err) {
                        console.error(`Error fetching category ${cat.label}:`, err);
                        return { id: cat.id, label: cat.label, movies: [] };
                    }
                });

                const results = await Promise.all(promises);
                const newData: Record<string, Movie[]> = {};
                results.forEach(res => {
                    newData[res.id] = res.movies;
                });
                
                if (isMounted) {
                    setSubcategoriesData(newData);
                }
            } catch (err) {
                console.error("Error fetching subcategories:", err);
            } finally {
                if (isMounted) {
                    setLoadingSubcategories(false);
                }
            }
        };

        fetchSubcategories();

        return () => {
            isMounted = false;
        };
    }, [activeOtt, apiKey, appRegion, exploreRegion, activeProvider]);

    const loadMoreMovies = useCallback(async () => {
        if (loading || loadingMore || !hasMoreOtt || !activeOtt) return;

        setLoadingMore(true);
        const nextPage = ottPage + 1;
        
        // Choose the correct region for this specific provider when exploreRegion is Global
        let targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
        if (exploreRegion === 'Global' && activeProvider && activeProvider.regions) {
            const userReg = appRegion || 'US';
            if (activeProvider.regions.includes(userReg)) {
                targetRegion = userReg;
            } else if (activeProvider.regions.length > 0) {
                targetRegion = activeProvider.regions[0];
            }
        }

        try {
            const url = `${TMDB_BASE_URL}/discover/movie?api_key=${apiKey}&watch_region=${targetRegion}&with_watch_providers=${activeOtt}&sort_by=popularity.desc&page=${nextPage}`;
            const response = await fetch(url);
            const data = await response.json();
            const results = data.results || [];
            if (results.length > 0) {
                setOttMovies(prev => [...prev, ...results]);
                setOttPage(nextPage);
                setHasMoreOtt(nextPage < data.total_pages);
            } else {
                setHasMoreOtt(false);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingMore(false);
        }
    }, [activeOtt, apiKey, appRegion, exploreRegion, hasMoreOtt, loading, loadingMore, ottPage, activeProvider]);

    useEffect(() => {
        if (!activeOtt || !hasMoreOtt || loading || loadingMore) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    loadMoreMovies();
                }
            },
            { rootMargin: '800px' }
        );

        const currentSentinel = sentinelRef.current;
        if (currentSentinel) {
            observer.observe(currentSentinel);
        }

        return () => {
            if (currentSentinel) {
                observer.unobserve(currentSentinel);
            }
        };
    }, [activeOtt, hasMoreOtt, loading, loadingMore, loadMoreMovies]);


    const RankingRow = ({ title, items, icon: Icon }: { title: string, items: Movie[], icon: any }) => (
        <div className="mb-12">
            <div className="flex items-center justify-between mb-4 px-2">
                <h2 className="text-base md:text-lg font-bold tracking-tight text-white/95 flex items-center gap-2">
                    <Icon size={18} className="text-red-600 shrink-0" />
                    {title}
                </h2>
            </div>
            <div className="flex gap-4 md:gap-8 overflow-x-auto pb-6 pt-2 px-2 hide-scrollbar">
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

    if (activeOtt && activeProvider) {
        return (
            <div
                onScroll={(e) => setOttScrolled(e.currentTarget.scrollTop > 20)}
                className="fixed inset-0 z-[100] bg-black overflow-y-auto font-sans"
                style={{ backgroundColor: theme.bg }}
            >
                {/* Brand Header: Transparent over hero at top, blurred glass when scrolled */}
                <div className={`sticky top-0 left-0 right-0 z-50 px-3.5 py-3 md:px-6 md:py-4 flex items-center justify-between gap-2.5 transition-all duration-300 ${
                    ottSearchQuery ? '' : '-mb-[60px] md:-mb-[68px]'
                } ${
                    (ottScrolled || ottSearchQuery)
                        ? 'bg-black/60 backdrop-blur-2xl backdrop-saturate-150 shadow-lg'
                        : 'bg-gradient-to-b from-black/50 via-black/15 to-transparent backdrop-blur-none'
                }`}>
                    <div className="flex items-center gap-2.5 md:gap-4 min-w-0">
                        <TvFocusButton onClick={() => { if (onClose) { onClose(); } else { setActiveOtt(null); } }} className="p-2 hover:bg-white/10 rounded-full transition-all active:scale-95 text-white shrink-0">
                            <ArrowLeft size={18}/>
                        </TvFocusButton>
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img src={activeProvider.logo_path} className="h-7 md:h-9 w-auto object-contain rounded-lg shadow-lg shrink-0" alt={activeProvider.provider_name} />
                            <h2 className="text-sm sm:text-lg md:text-xl font-bold text-white tracking-tight truncate">{activeProvider.provider_name}</h2>
                        </div>
                    </div>

                    {/* Styled Search Bar inside OTT section */}
                    <div className="relative flex items-center w-[150px] sm:w-60 md:w-72 shrink-0 transition-all duration-300 focus-within:w-[175px] sm:focus-within:w-68 md:focus-within:w-80 z-50">
                        <Search 
                            className="absolute left-3 transition-colors duration-300 pointer-events-none" 
                            size={14} 
                            style={{ color: ottSearchInput ? theme.accent : 'rgba(255,255,255,0.4)' }} 
                        />
                        <TvFocusInput 
                            id="ott-section-search-input"
                            type="text" 
                            value={ottSearchInput}
                            onChange={(e: any) => setOttSearchInput(e.target.value)}
                            placeholder={`Search ${activeProvider.provider_name}...`} 
                            className="w-full bg-white/[0.06] border border-white/10 hover:border-white/20 rounded-full py-1.5 pl-8 pr-7 text-xs focus:outline-none focus:bg-black/70 focus:border-white/30 transition-all placeholder-white/35 text-white"
                            style={{ 
                                borderColor: ottSearchInput ? `${theme.accent}40` : undefined,
                                boxShadow: ottSearchInput ? `0 0 12px ${theme.accent}15` : undefined
                            }}
                        />
                        {ottSearchInput && (
                            <TvFocusButton 
                                onClick={() => setOttSearchInput("")} 
                                className="absolute right-2.5 p-1 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-all"
                            >
                                <X size={12} />
                            </TvFocusButton>
                        )}
                    </div>
                </div>

                {ottSearchQuery ? (
                    <div className="max-w-7xl mx-auto px-4 md:px-8 pb-28 md:pb-16 pt-6 sm:pt-8">
                        <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-4">
                            <h4 className="text-base md:text-lg font-bold tracking-tight text-white flex items-center gap-2">
                                <Search size={18} style={{ color: theme.accent }} />
                                <span>Search Results for "{ottSearchQuery}" on {activeProvider.provider_name}</span>
                            </h4>
                            {searching && (
                                <Loader2 size={16} className="text-white/60 animate-spin" />
                            )}
                        </div>

                        {searching && ottSearchResults.length === 0 ? (
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6 md:gap-8">
                                {[...Array(9)].map((_, i) => <MovieSkeleton key={i} />)}
                            </div>
                        ) : ottSearchResults.length > 0 ? (
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6 md:gap-8 animate-in fade-in duration-500">
                                {ottSearchResults.map(movie => (
                                    <MovieCard 
                                        key={movie.id} 
                                        movie={movie} 
                                        onClick={onMovieClick} 
                                        isWatched={false} 
                                        onToggleWatched={() => {}} 
                                        horizontal={false}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in zoom-in-95 duration-500">
                                <div className="p-4 rounded-full bg-white/5 border border-white/10 text-white/40 mb-4">
                                    <Search size={32} style={{ color: theme.accent }} />
                                </div>
                                <h3 className="text-lg font-bold text-white mb-2">No Matches Found</h3>
                                <p className="text-sm text-white/50 max-w-sm">
                                    We couldn't find any movies or shows matching "{ottSearchQuery}" on {activeProvider.provider_name} in your region.
                                </p>
                            </div>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Hero Movie Banner */}
                        {loading && ottMovies.length === 0 ? (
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
                        ) : ottMovies[0] ? (
                            <div className="relative w-full h-[52vh] min-h-[380px] max-h-[480px] md:h-[75vh] md:max-h-none overflow-hidden group cursor-pointer" onClick={() => onMovieClick(ottMovies[0])}>
                                <div className="absolute inset-0">
                                    <img 
                                        src={ottMovies[0].backdrop_path ? `${TMDB_BACKDROP_BASE}${ottMovies[0].backdrop_path}` : (ottMovies[0].poster_path ? `${TMDB_IMAGE_BASE}${ottMovies[0].poster_path}` : "https://placehold.co/1920x1080/111/FFF?text=No+Preview")} 
                                        className="w-full h-full object-cover object-center transition-transform duration-1000 group-hover:scale-105" 
                                        alt={ottMovies[0].title} 
                                    />
                                    {/* Gradients using the theme background color so it blends seamlessly */}
                                    <div 
                                        className="absolute inset-0" 
                                        style={{ 
                                            backgroundImage: `linear-gradient(to top, ${theme.bg} 0%, rgba(0, 0, 0, 0.55) 60%, transparent 100%), linear-gradient(to right, ${theme.bg} 0%, rgba(0, 0, 0, 0.2) 40%, transparent 100%)` 
                                        }} 
                                    />
                                </div>
                                
                                <div className="absolute bottom-0 left-0 w-full px-5 pt-6 pb-8 md:p-12 z-20 flex flex-col items-center text-center md:items-start md:text-left gap-2.5 md:gap-4 md:max-w-4xl animate-in slide-in-from-bottom-10 duration-700">
                                    <h3 className="text-3xl md:text-5xl font-black text-white leading-tight tracking-tight drop-shadow-2xl">
                                        {ottMovies[0].title || ottMovies[0].name}
                                    </h3>
                                    
                                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-4 text-xs sm:text-sm font-medium text-gray-300">
                                        <span className="text-green-400 font-bold">{ottMovies[0].vote_average ? ottMovies[0].vote_average.toFixed(1) : 'NR'} Rating</span>
                                        <span>•</span>
                                        <span>{ottMovies[0].release_date?.split('-')[0] || ottMovies[0].first_air_date?.split('-')[0] || 'TBA'}</span>
                                        {ottMovies[0].genre_ids && ottMovies[0].genre_ids[0] && (
                                            <>
                                                <span>•</span>
                                                <span>{Object.keys(GENRES_MAP).find(key => GENRES_MAP[key] === ottMovies[0].genre_ids?.[0]) || "Movie"}</span>
                                            </>
                                        )}
                                    </div>

                                    <p className="text-gray-300 text-xs md:text-lg line-clamp-2 max-w-2xl leading-relaxed drop-shadow-md">
                                        {ottMovies[0].overview}
                                    </p>
                                    
                                    <div className="flex flex-row items-center justify-center md:justify-start gap-2.5 sm:gap-3 w-full sm:w-auto mt-1 md:mt-2">
                                        {isExclusive && (
                                            <TvFocusButton 
                                                onClick={(e: any) => { e?.stopPropagation(); onMovieClick(ottMovies[0]); }}
                                                className="px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-base rounded-full font-bold flex items-center justify-center gap-2 whitespace-nowrap bg-white hover:bg-white/90 text-black transition-all hover:scale-[1.02] active:scale-95 shadow-md"
                                            >
                                                <Play size={16} fill="currentColor"/> Watch Now
                                            </TvFocusButton>
                                        )}
                                        <TvFocusButton 
                                            onClick={(e: any) => { e?.stopPropagation(); onMovieClick(ottMovies[0]); }}
                                            className="px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-base rounded-full font-bold flex items-center justify-center gap-2 whitespace-nowrap bg-white/20 hover:bg-white/35 backdrop-blur-md text-white transition-all hover:scale-[1.02] active:scale-95"
                                        >
                                            <Info size={16}/> More Info
                                        </TvFocusButton>
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        <div className="max-w-7xl mx-auto px-4 md:px-8 pb-28 md:pb-16 pt-8">

                            {/* Brand Studios Row (Disney+ / Max / Paramount style studio tiles) */}
                            <ProviderBrandCards providerId={activeOtt} apiKey={apiKey} onStudioClick={onStudioClick} />

                            {/* Horizontal scrollable subcategories */}
                            {loadingSubcategories ? (
                                <div className="space-y-10 mb-12 animate-pulse">
                                    {getSubcategoriesConfig(activeOtt, activeProvider?.provider_name || 'this App').slice(0, 4).map((cat, idx) => (
                                        <div key={idx} className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div className="h-5 bg-white/10 rounded-md w-44" />
                                                <div className="h-3.5 bg-white/10 rounded w-14" />
                                            </div>
                                            <div className="flex gap-4 overflow-x-hidden pb-2 -mx-4 px-4 md:-mx-8 md:px-8">
                                                {[...Array(7)].map((_, i) => (
                                                    <div key={i} className="shrink-0 w-[125px] sm:w-[145px] md:w-[150px] space-y-2">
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
                                <div className="mb-12">
                                    {getSubcategoriesConfig(activeOtt, activeProvider?.provider_name || 'this App').map(cat => {
                                        let targetRegion = exploreRegion === 'Global' ? (appRegion || 'US') : exploreRegion;
                                        if (exploreRegion === 'Global' && activeProvider && activeProvider.regions) {
                                            const userReg = appRegion || 'US';
                                            if (activeProvider.regions.includes(userReg)) {
                                                targetRegion = userReg;
                                            } else if (activeProvider.regions.length > 0) {
                                                targetRegion = activeProvider.regions[0];
                                            }
                                        }
                                        const genreParam = cat.genres ? `&with_genres=${cat.genres}` : '';
                                        const yearParam = cat.year ? `&primary_release_year=${cat.year}` : '';
                                        const endpoint = `${TMDB_BASE_URL}/discover/movie?watch_region=${targetRegion}&with_watch_providers=${activeOtt}${genreParam}${yearParam}&sort_by=popularity.desc`;

                                        return (
                                            <SubcategoryRow 
                                                key={cat.id} 
                                                title={cat.label} 
                                                items={subcategoriesData[cat.id] || []} 
                                                onMovieClick={onMovieClick}
                                                onExpand={() => setExpandedCategory({
                                                    title: cat.label,
                                                    items: subcategoriesData[cat.id] || [],
                                                    endpoint: endpoint
                                                })}
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            <div className="flex items-center justify-between mb-8">
                                <h4 className="text-base md:text-lg font-bold tracking-tight text-white">Top Picks for You</h4>
                                <span className="text-[9px] font-bold uppercase tracking-wider opacity-60 px-2 py-0.5 rounded bg-white/5 border border-white/10">Syncing...</span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 md:gap-5">
                                {loading ? [...Array(12)].map((_, i) => <MovieSkeleton key={i} />) : (
                                    <>
                                        {ottMovies.map(movie => (
                                            <MovieCard key={movie.id} movie={movie} onClick={onMovieClick} isWatched={false} onToggleWatched={() => {}} />
                                        ))}
                                        {loadingMore && [...Array(6)].map((_, i) => (
                                            <MovieSkeleton key={`skeleton-${i}`} />
                                        ))}
                                    </>
                                )}
                            </div>

                            {/* Infinite scroll sentinel */}
                            {activeOtt && hasMoreOtt && (
                                <div ref={sentinelRef} className="h-12 w-full flex items-center justify-center" />
                            )}
                        </div>
                    </>
                )}
                
                <ExpandedCategoryModal
                    isOpen={expandedCategory !== null}
                    onClose={() => setExpandedCategory(null)}
                    title={expandedCategory?.title || ""}
                    mode="movie"
                    initialItems={expandedCategory?.items || []}
                    apiKey={apiKey}
                    endpoint={expandedCategory?.endpoint}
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
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#030303] text-white p-6 md:p-8 animate-in fade-in duration-700 pt-6 pb-24 md:pb-8">
            <div className="max-w-7xl mx-auto">
                {/* Search Bar on Mobile */}
                {setSearchQuery && (
                    <div className="md:hidden relative group mb-6">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-white transition-colors" size={16} />
                        <input 
                            type="text" 
                            value={searchQuery || ""}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search movies, shows..." 
                            className="w-full bg-white/5 border border-white/5 hover:border-white/10 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:bg-white/10 focus:border-white/20 transition-all placeholder-gray-500 text-white"
                        />
                    </div>
                )}
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4 border-b border-white/5 pb-6">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                            Trending <span className="text-red-600">Now</span>
                        </h1>
                        <p className="text-white/60 text-xs md:text-sm mt-1 max-w-xl font-normal">The most watched movies and TV shows across all networks right now.</p>
                    </div>
                    
                    <div className="relative shrink-0 self-end md:self-auto">
                        <TvFocusButton 
                            onClick={() => setIsRegionDropdownOpen(!isRegionDropdownOpen)}
                            className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-gray-200 transition-all hover:border-white/20 active:scale-95 min-w-[100px] justify-between"
                        >
                            <div className="flex items-center gap-2"><Globe size={14}/> <span>{exploreRegion === 'Global' ? 'Worldwide' : exploreRegion}</span></div>
                            <ChevronDown size={12} className="text-gray-500 transition-colors"/>
                        </TvFocusButton>
                        {isRegionDropdownOpen && (
                            <div className="absolute top-full right-0 mt-2 w-48 bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 rounded-xl overflow-hidden shadow-2xl transition-all origin-top-right z-50 max-h-60 overflow-y-auto custom-scrollbar p-1">
                                {['Global', 'US', 'IN', 'JP', 'KR', 'GB', 'FR', 'DE'].map(region => (
                                    <TvFocusButton 
                                        key={region} 
                                        onClick={() => {
                                            setExploreRegion(region);
                                            setIsRegionDropdownOpen(false);
                                        }} 
                                        className={`w-full text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors flex items-center justify-between ${exploreRegion === region ? 'bg-white/10 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
                                    >
                                        {region === 'Global' ? 'Worldwide' : region === 'IN' ? 'India' : region}
                                        {exploreRegion === region && <Check size={12} className="text-red-600"/>}
                                    </TvFocusButton>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Moving Posters (PosterMarquee) */}
                <div className="-mx-6 md:-mx-8 mb-8 animate-in fade-in duration-1000">
                    <PosterMarquee movies={marqueeMovies} onMovieClick={onMovieClick} />
                </div>

                {/* Trending Content First */}
                <div className="space-y-2">
                    <RankingRow title={`Today's Top 10 Movies`} items={topMovies} icon={TrendingUp} />
                    <RankingRow title={`Global Trending TV Series`} items={topShows} icon={Tv} />
                </div>

                {/* Platforms Hub Second */}
                <div className="mt-16 mb-12 animate-in slide-in-from-bottom-6 duration-1000">
                    <div className="mb-6 px-2">
                        <h2 className="text-base md:text-lg font-bold tracking-tight text-white">Your Apps</h2>
                        <p className="text-xs text-white/60 mt-1 font-normal">Explore detailed streaming collections from your favorite providers.</p>
                    </div>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 px-2">
                        {loadingPlatforms ? (
                            [...Array(12)].map((_, i) => (
                                <div key={i} className="aspect-[16/10] bg-white/5 rounded-2xl animate-pulse border border-white/5"></div>
                            ))
                        ) : (
                            filteredForRender.map(platform => (
                                <div key={platform.provider_id} className="flex flex-col group cursor-pointer">
                                    <TvFocusButton 
                                        onClick={() => setActiveOtt(platform.provider_id)}
                                        className={`w-full aspect-[16/10] rounded-2xl border flex items-center justify-center p-6 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] relative overflow-hidden shadow-lg group-hover:shadow-2xl group-hover:scale-105 active:scale-95 ${getBrandCardStyle(platform.provider_id)}`}
                                    >
                                        <img 
                                            src={platform.logo_path} 
                                            className="h-[55%] w-auto max-w-[80%] object-contain rounded-xl transition-all duration-500 transform group-hover:scale-110 drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]" 
                                            alt={platform.provider_name}
                                            onError={(e: any) => { e.currentTarget.src = "https://placehold.co/200x200/111/FFF?text=" + platform.provider_name; }}
                                        />
                                        {/* Cinematic overlay sheen */}
                                        <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
                                        {/* Thin inset border */}
                                        <div className="absolute inset-0 ring-1 ring-inset ring-black/35 rounded-2xl pointer-events-none" />
                                    </TvFocusButton>
                                    <span className="text-[10px] md:text-[11px] font-bold text-gray-500 group-hover:text-white transition-colors duration-300 mt-3 text-center uppercase tracking-wider font-sans">
                                        {platform.provider_name}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
