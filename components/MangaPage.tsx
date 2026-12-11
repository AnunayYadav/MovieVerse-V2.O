import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Play, Info, Search, Star, BookOpen, X, ChevronLeft, ChevronRight, FileText, LayoutList, RefreshCcw, Loader2, AlertCircle, Sparkles, Trophy, Calendar, Download, TrendingUp, ArrowLeft, Users, Globe, Bookmark, AlertTriangle, Settings, Heart, Maximize, Minimize, Languages, ChevronDown, Check, Send, CheckCircle2, MessageCircle } from 'lucide-react';
import { useTvFocus, TvFocusButton, TvFocusInput } from '../tvNavigation';
import { ExpandedCategoryModal } from './Modals';
import { useSlidingPill } from './Shared';
import { fetchAniListUserList } from '../services/anilistSync';
import JSZip from 'jszip';


export interface MangaDexManga {
  id: string;
  attributes: {
    title: {
      en?: string;
      [key: string]: string | undefined;
    };
    altTitles?: {
      [key: string]: string | undefined;
    }[];
    description: {
      en?: string;
      [key: string]: string | undefined;
    };
    status: string;
    year: number | null;
    contentRating: string;
    publicationDemographic?: string;
    relevance?: number;
    tags?: {
      id: string;
      attributes: {
        name: {
          en: string;
        };
        group: string;
      };
    }[];
    links?: Record<string, string | undefined>;
    originalLanguage?: string;
  };
  relationships: any[];
}

interface MangaDexChapter {
  id: string;
  attributes: {
    title: string | null;
    chapter: string | null;
    pages: number;
    publishAt: string;
  };
}

interface MangaPageProps {
  apiKey: string;
  selectedMangaId: string | null;
  onMangaSelect: (id: string | null) => void;
  activeChapterId: string | null;
  onChapterSelect: (id: string | null) => void;
  onMovieClick: (m: any) => void; // Unused but kept to match props shape of other tabs
  onPersonClick?: (id: number, name?: string, isAniList?: boolean) => void;
  onCharacterClick?: (id: number) => void;
  onStudioClick?: (id: number | null, name: string | null, isAnime?: boolean) => void;
  searchQuery?: string;
  onSearchClear?: () => void;
  isAiSearchActive?: boolean;
  onCloseDetails?: () => void;
  disableEntryAnimation?: boolean;
  profile?: any;
}

const MANGA_GENRES = [
  { name: "Romance", id: "423e2eae-a7a2-4a8b-ac03-a8351462d71d" },
  { name: "Action", id: "391b0423-d847-456f-aff0-8b0cfc03066b" },
  { name: "Mystery", id: "ee968100-4191-4968-93d3-f82d72be7e46" },
  { name: "Comedy", id: "4d32cc48-9f00-4cca-9b5a-a839f0764984" },
  { name: "Sci-Fi", id: "256c8bd9-4904-4360-bf4f-508a76d67183" },
  { name: "Fantasy", id: "cdc58593-87dd-415e-bbc0-2ec27bf404cc" },
  { name: "Sports", id: "69964a64-2f90-4d33-beeb-f3ed2f12bbe2" },
  { name: "Supernatural", id: "eabc5b4c-6aff-42f3-b657-3e90cbd00b75" },
  { name: "Slice of Life", id: "e5301a23-ebd9-49dd-a0cb-2add944c7fe9" },
  { name: "Horror", id: "cdad7e68-07dd-4270-a397-c2c60d7d323a" },
  { name: "Psychological", id: "3b60b75c-a2d7-4860-ab56-05f391bb889c" },
  { name: "Drama", id: "b9af3a63-f058-46de-a9a0-e0c13906197a" },
  { name: "Thriller", id: "07251805-a27e-4d59-b488-f0bfbec15168" },
  { name: "Adventure", id: "87cc87cd-a395-47af-b27a-93258283bbc6" }
];

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English (EN)',
  es: 'Spanish (ES)',
  'es-la': 'Spanish LatAm (ES-LA)',
  fr: 'French (FR)',
  ja: 'Japanese (JA)',
  'pt-br': 'Portuguese Br (PT-BR)',
  ru: 'Russian (RU)',
  de: 'German (DE)',
  it: 'Italian (IT)',
  zh: 'Chinese (ZH)',
  ko: 'Korean (KO)',
  id: 'Indonesian (ID)',
  vi: 'Vietnamese (VI)'
};

const RELATION_NAMES: Record<string, string> = {
  prequel: 'Prequel',
  sequel: 'Sequel',
  spin_off: 'Spin-off',
  side_story: 'Side Story',
  adapted_from: 'Adapted From',
  alternative_version: 'Alternative Version',
  alternative_setting: 'Alternative Setting',
  doujinshi: 'Doujinshi',
  colored: 'Colored Version',
  same_franchise: 'Same Franchise',
  shared_universe: 'Shared Universe',
  monologue: 'Monologue',
  main_story: 'Main Story'
};

export const getMangaTitleHelper = (manga: MangaDexManga, lang: 'english' | 'romaji' | 'native') => {
  if (!manga.attributes) return "Untitled Manga";
  const titleObj = manga.attributes.title || {};
  const altTitles = manga.attributes.altTitles || [];

  const findAltTitle = (l: string) => {
    const found = altTitles.find(t => t[l] !== undefined);
    return found ? found[l] : null;
  };

  if (lang === 'english') {
    return titleObj.en || findAltTitle('en') || titleObj['ja-ro'] || findAltTitle('ja-ro') || Object.values(titleObj)[0] || "Untitled Manga";
  } else if (lang === 'romaji') {
    return titleObj['ja-ro'] || findAltTitle('ja-ro') || titleObj.en || findAltTitle('en') || Object.values(titleObj)[0] || "Untitled Manga";
  } else {
    // Native (usually ja, ko, zh)
  }
};

export const translateAniListToManga = (aniMedia: any): MangaDexManga => {
  return {
    id: `anilist-${aniMedia.id}`,
    attributes: {
      title: {
        en: aniMedia.title?.english || aniMedia.title?.romaji || aniMedia.title?.native || "Untitled Manga",
        'ja-ro': aniMedia.title?.romaji
      },
      description: {
        en: aniMedia.description || ""
      },
      status: aniMedia.status?.toLowerCase() || "ongoing",
      year: aniMedia.startDate?.year || null,
      contentRating: "safe",
      tags: aniMedia.genres?.map((g: string) => ({
        id: g,
        attributes: { name: { en: g } }
      })) || []
    },
    relationships: [
      {
        type: "cover_art",
        attributes: {
          fileName: aniMedia.coverImage?.extraLarge || aniMedia.coverImage?.large || ""
        }
      }
    ],
    // Custom markers to recognize it's AniList
    isAniList: true,
    aniListId: aniMedia.id,
    bannerImage: aniMedia.bannerImage || null
  } as any;
};

const parseChapterNumber = (ch: any): number => {
  if (!ch) return NaN;
  const obj = ch.attributes || ch;
  if (obj.chapter !== undefined && obj.chapter !== null && obj.chapter !== '') {
    const num = parseFloat(obj.chapter);
    if (!isNaN(num)) return num;
  }
  if (obj.number !== undefined && obj.number !== null && obj.number !== '') {
    const num = parseFloat(obj.number);
    if (!isNaN(num)) return num;
  }
  const fieldsToSearch = [obj.title, obj.chapter, obj.number, obj.id, ch.title, ch.chapter, ch.id].filter(Boolean);
  for (const field of fieldsToSearch) {
    const match = String(field).match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const num = parseFloat(match[1]);
      if (!isNaN(num)) return num;
    }
  }
  return NaN;
};

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string; triggerLabel?: string }[];
  icon?: React.ReactNode;
  className?: string;
  dropdownClassName?: string;
  menuAlign?: 'left' | 'right' | 'center';
  maxHeight?: string;
  containerClassName?: string;
}

const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  icon,
  className = '',
  dropdownClassName = '',
  menuAlign = 'left',
  maxHeight = 'max-h-60',
  containerClassName = 'w-full'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeOptionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeOptionRef.current) {
      activeOptionRef.current.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];
  const displayLabel = selectedOption?.triggerLabel || selectedOption?.label || '';

  const alignmentClass =
    menuAlign === 'right' ? 'right-0 origin-top-right' :
      menuAlign === 'center' ? 'left-1/2 -translate-x-1/2 origin-top' :
        'left-0 origin-top-left';

  return (
    <div className={`relative inline-block text-left ${containerClassName}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between w-full text-white rounded-full transition-all focus:outline-none cursor-pointer ${
          className.includes('bg-') ? '' : 'bg-white/[0.07]'
        } ${
          className.includes('hover:bg-') ? '' : 'hover:bg-white/[0.13]'
        } ${className}`}
      >
        <div className="flex items-center gap-2 truncate pr-2">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="truncate">{displayLabel}</span>
        </div>
        <ChevronDown size={14} className={`text-white/55 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} shrink-0`} />
      </button>

      {isOpen && (
        <div className={`absolute z-[150] mt-1.5 w-full min-w-[180px] liquid-glass-panel rounded-2xl p-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 ${alignmentClass} ${dropdownClassName}`}>
          <div className={`overflow-y-auto pr-1 custom-scrollbar space-y-0.5 ${maxHeight}`}>
            {options.length === 0 ? (
              <div className="px-4 py-2.5 text-xs text-white/45 font-medium">No options available</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    ref={isSelected ? activeOptionRef : null}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium rounded-xl transition-all duration-150 flex items-center justify-between cursor-pointer ${isSelected
                        ? 'liquid-glass-active font-semibold'
                        : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                      }`}
                  >
                    <span className="truncate mr-2">{opt.label}</span>
                    {isSelected && <Check size={12} className="shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const GigaViewerPage: React.FC<{ page: any; pageNum: number; className?: string }> = ({ page, pageNum, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!page || !page.src) return;
    let isMounted = true;
    const img = new Image();
    img.src = `/api/manga?action=proxy-gigaviewer-image&url=${encodeURIComponent(page.src)}`;
    img.crossOrigin = "anonymous";
    
    img.onload = () => {
      if (!isMounted) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const width = page.width || img.width;
      const height = page.height || img.height;
      
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const div = 4;
      const mul = 8;
      const fixedWidth = Math.floor(width / (div * mul)) * mul;
      const fixedHeight = Math.floor(height / (div * mul)) * mul;

      ctx.drawImage(img, 0, 0);

      for (let col = 0; col < div; col++) {
        for (let row = 0; row < div; row++) {
          ctx.drawImage(
            img,
            fixedWidth * col, fixedHeight * row, fixedWidth, fixedHeight,
            fixedWidth * row, fixedHeight * col, fixedWidth, fixedHeight
          );
        }
      }
      setLoading(false);
    };

    img.onerror = () => {
      if (isMounted) setError(true);
    };

    return () => {
      isMounted = false;
    };
  }, [page]);

  if (error) {
    return (
      <div className="w-full aspect-[2/3] bg-zinc-900 flex items-center justify-center border border-white/5 rounded-xl font-sans">
        <span className="text-zinc-500 text-xs">Failed to load page {pageNum}</span>
      </div>
    );
  }

  return (
    <div className="w-full relative overflow-hidden bg-transparent flex justify-center font-sans">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-955/20 min-h-[300px]">
          <Loader2 className="animate-spin text-red-600" size={24} />
        </div>
      )}
      <canvas ref={canvasRef} className={className || "w-full h-auto block max-w-full"} style={{ display: loading ? 'none' : 'block' }} />
    </div>
  );
};

const descrambleGigaViewerPageToBlob = async (page: any): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = `/api/manga?action=proxy-gigaviewer-image&url=${encodeURIComponent(page.src)}`;
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const width = page.width || img.width;
        const height = page.height || img.height;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error("Failed to get 2D canvas context"));
          return;
        }
        const div = 4;
        const mul = 8;
        const fixedWidth = Math.floor(width / (div * mul)) * mul;
        const fixedHeight = Math.floor(height / (div * mul)) * mul;

        ctx.drawImage(img, 0, 0);

        for (let col = 0; col < div; col++) {
          for (let row = 0; row < div; row++) {
            ctx.drawImage(
              img,
              fixedWidth * col, fixedHeight * row, fixedWidth, fixedHeight,
              fixedWidth * row, fixedHeight * col, fixedWidth, fixedHeight
            );
          }
        }
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to export canvas to blob"));
          }
        }, 'image/jpeg', 0.9);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error("Failed to fetch/load GigaViewer image for download"));
    };
  });
};



export const MangaPage: React.FC<MangaPageProps> = ({
  apiKey,
  selectedMangaId,
  onMangaSelect,
  activeChapterId,
  onChapterSelect,
  onMovieClick,
  onPersonClick,
  onCharacterClick,
  onStudioClick,
  searchQuery: parentSearchQuery,
  onSearchClear,
  isAiSearchActive,
  onCloseDetails,
  disableEntryAnimation,
  profile
}) => {
  const [trending, setTrending] = useState<MangaDexManga[]>([]);
  const [latest, setLatest] = useState<MangaDexManga[]>([]);
  const [popular, setPopular] = useState<MangaDexManga[]>([]);
  const [topRated, setTopRated] = useState<MangaDexManga[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<{ title: string; items: MangaDexManga[] } | null>(null);

  // Personalization States
  const [anilistPlanning, setAnilistPlanning] = useState<MangaDexManga[]>([]);
  const [malPlanning, setMalPlanning] = useState<MangaDexManga[]>([]);
  const [missedMangaSequels, setMissedMangaSequels] = useState<MangaDexManga[]>([]);

  // Character Details Modal States
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null);
  const [characterDetails, setCharacterDetails] = useState<any | null>(null);
  const [characterDetailsLoading, setCharacterDetailsLoading] = useState(false);
  const [characterDetailsError, setCharacterDetailsError] = useState<string | null>(null);
  const [isCharacterModalClosing, setIsCharacterModalClosing] = useState(false);
  const [characterModalMediaManga, setCharacterModalMediaManga] = useState<MangaDexManga[]>([]);
  const [characterModalMediaLoading, setCharacterModalMediaLoading] = useState(false);

  // Staff Details States
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [staffDetails, setStaffDetails] = useState<any | null>(null);
  const [staffDetailsLoading, setStaffDetailsLoading] = useState(false);
  const [staffDetailsError, setStaffDetailsError] = useState<string | null>(null);
  const [staffMedia, setStaffMedia] = useState<MangaDexManga[]>([]);
  const [staffMediaLoading, setStaffMediaLoading] = useState(false);

  // Studio Details States
  const [selectedStudioId, setSelectedStudioId] = useState<number | null>(null);
  const [studioDetails, setStudioDetails] = useState<any | null>(null);
  const [studioDetailsLoading, setStudioDetailsLoading] = useState(false);
  const [studioDetailsError, setStudioDetailsError] = useState<string | null>(null);
  const [studioMedia, setStudioMedia] = useState<MangaDexManga[]>([]);
  const [studioMediaLoading, setStudioMediaLoading] = useState(false);

  // Reviews States
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // AniList Media Details
  const [aniListMangaData, setAniListMangaData] = useState<any | null>(null);
  const [aniListMangaLoading, setAniListMangaLoading] = useState(false);
  const [isReaderSettingsOpen, setIsReaderSettingsOpen] = useState(false);
  const [isMenuVisible, setIsMenuVisible] = useState(true);
  const [showTopBar, setShowTopBar] = useState(true);
  const [showBottomBar, setShowBottomBar] = useState(false);
  const lastScrollTopRef = useRef(0);

  // Endless scroll genre rows
  const [genreRows, setGenreRows] = useState<{ genre: string; media: MangaDexManga[] }[]>([]);
  const [loadingGenreRows, setLoadingGenreRows] = useState(false);
  const currentGenreIndexRef = useRef(0);
  const isFetchingGenreRef = useRef(false);
  const seenMangaIdsRef = useRef(new Set<string>());

  const [heroIndex, setHeroIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MangaDexManga[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Title Language settings
  const [titleLanguage, setTitleLanguage] = useState<'english' | 'romaji' | 'native'>('english');
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [includeNsfw, setIncludeNsfw] = useState(false);

  const getMangaTitle = useCallback((manga: MangaDexManga) => {
    return getMangaTitleHelper(manga, titleLanguage);
  }, [titleLanguage]);

  // Details screen
  const [selectedManga, setSelectedManga] = useState<MangaDexManga | null>(null);
  const [chapters, setChapters] = useState<MangaDexChapter[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [detailsTab, setDetailsTab] = useState<'overview' | 'chapters' | 'relations' | 'recommendations' | 'characters' | 'staff' | 'reviews' | 'social'>('chapters');
  const mangaDetailsTabPill = useSlidingPill(detailsTab, [selectedManga?.id]);
  const [characters, setCharacters] = useState<any[]>([]);
  const [charactersLoading, setCharactersLoading] = useState(false);
  const [charactersError, setCharactersError] = useState<string | null>(null);
  const [chapterFilter, setChapterFilter] = useState('');
  const [chapterSort, setChapterSort] = useState<'asc' | 'desc'>('desc');



  // Resolve AniList ID and load social tab details for Manga
  const [aniListMangaId, setAniListMangaId] = useState<number | null>(null);
  const [socialActivities, setSocialActivities] = useState<any[]>([]);
  const [socialActivitiesLoading, setSocialActivitiesLoading] = useState(false);
  const [socialRecommendations, setSocialRecommendations] = useState<any[]>([]);
  const [socialRecommendationsLoading, setSocialRecommendationsLoading] = useState(false);
  const [socialPostText, setSocialPostText] = useState("");

  // Load personalized AniList manga watchlist and missed sequels
  useEffect(() => {
    if (!profile?.anilistUsername) {
      setAnilistPlanning([]);
      setMissedMangaSequels([]);
      return;
    }

    const loadPersonalizedManga = async () => {
      try {
        const userEntries = await fetchAniListUserList(profile.anilistUsername, 'MANGA');

        // 1. Planning list
        const planningList = userEntries
          .filter(e => e.status === 'PLANNING')
          .map(e => translateAniListToManga(e.media));
        setAnilistPlanning(planningList);

        // 2. Missed sequels
        const completedList = userEntries.filter(e => e.status === 'COMPLETED');
        const completedIds = new Set(completedList.map(e => e.media.id));
        const plannedOrWatchingIds = new Set(
          userEntries.filter(e => e.status === 'PLANNING' || e.status === 'CURRENT').map(e => e.media.id)
        );

        const missed: MangaDexManga[] = [];
        const seenIds = new Set<number>();

        for (const entry of completedList.slice(0, 10)) {
          const relationQuery = `
            query ($id: Int) {
              Media(id: $id) {
                relations {
                  edges {
                    relationType
                    node {
                      id
                      title {
                        romaji
                        english
                        native
                        userPreferred
                      }
                      coverImage {
                        extraLarge
                        large
                        medium
                        color
                      }
                      format
                      chapters
                      averageScore
                      bannerImage
                      popularity
                      genres
                    }
                  }
                }
              }
            }
          `;
          try {
            const res = await window.fetch('https://graphql.anilist.co', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: relationQuery, variables: { id: entry.media.id } })
            });
            const json = await res.json();
            const edges = json.data?.Media?.relations?.edges || [];
            for (const edge of edges) {
              if (edge.relationType === 'SEQUEL' || edge.relationType === 'ALTERNATIVE') {
                const sequelMedia = edge.node;
                if (sequelMedia && !completedIds.has(sequelMedia.id) && !plannedOrWatchingIds.has(sequelMedia.id)) {
                  if (!seenIds.has(sequelMedia.id)) {
                    seenIds.add(sequelMedia.id);
                    missed.push(translateAniListToManga(sequelMedia));
                  }
                }
              }
            }
          } catch (_) { }
        }
        setMissedMangaSequels(missed);
      } catch (error) {
        console.error("Failed to load AniList personalized manga:", error);
      }
    };

    loadPersonalizedManga();
  }, [profile?.anilistUsername]);

  // Load MyAnimeList Manga Watchlist via Jikan API
  useEffect(() => {
    if (!profile?.malUsername) {
      setMalPlanning([]);
      return;
    }

    const fetchMalManga = async () => {
      try {
        const res = await window.fetch(`https://api.jikan.moe/v4/users/${profile.malUsername}/mangalist?status=plan_to_read`);
        const json = await res.json();
        const malItems = json.data || [];

        const mapped: MangaDexManga[] = malItems.map((item: any) => {
          const manga = item.manga;
          return {
            id: `mal-manga-${manga.mal_id}`,
            attributes: {
              title: {
                en: manga.title,
                'ja-ro': manga.title
              },
              description: {
                en: manga.synopsis || ""
              },
              status: manga.status?.toLowerCase() || "ongoing",
              year: manga.publishing ? manga.published?.prop?.from?.year : null,
              contentRating: "safe",
              tags: manga.genres?.map((g: any) => ({
                id: g.name,
                attributes: { name: { en: g.name } }
              })) || []
            },
            relationships: [
              {
                type: "cover_art",
                attributes: {
                  fileName: manga.images?.jpg?.large_image_url || manga.images?.jpg?.image_url || ""
                }
              }
            ],
            isMAL: true,
            malId: manga.mal_id
          } as any;
        });
        setMalPlanning(mapped);
      } catch (error) {
        console.error("Failed to load MyAnimeList manga watchlist:", error);
      }
    };

    const timer = setTimeout(fetchMalManga, 1500);
    return () => clearTimeout(timer);
  }, [profile?.malUsername]);

  useEffect(() => {
    if (!selectedManga) {
      setAniListMangaId(null);
      return;
    }

    const title = getMangaTitle(selectedManga);
    if (!title) return;

    const resolveAniListManga = async () => {
      try {
        const cached = localStorage.getItem(`movieverse_anilist_manga_map_${selectedManga.id}`);
        if (cached) {
          setAniListMangaId(parseInt(cached, 10));
          return;
        }

        const q = `
          query ($search: String) {
            Media(search: $search, type: MANGA) {
              id
            }
          }
        `;
        const res = await fetch('/api/anilist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ query: q, variables: { search: title } })
        });
        const json = await res.json();
        const id = json.data?.Media?.id;
        if (id) {
          setAniListMangaId(id);
          localStorage.setItem(`movieverse_anilist_manga_map_${selectedManga.id}`, id.toString());
        }
      } catch (e) {
        console.error("Failed to map MangaDex to AniList ID", e);
      }
    };

    resolveAniListManga();
  }, [selectedManga]);

  // Load activities and recommendations for Manga when the social tab is selected
  useEffect(() => {
    if (detailsTab === 'social' && aniListMangaId) {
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
          const res = await fetch('/api/anilist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ query: q, variables: { mediaId: aniListMangaId } })
          });
          const json = await res.json();
          setSocialActivities(json.data?.Page?.activities || []);
        } catch (e) {
          console.error("Failed to fetch Manga activities:", e);
        } finally {
          setSocialActivitiesLoading(false);
        }
      };

      const fetchRecommendations = async () => {
        setSocialRecommendationsLoading(true);
        try {
          const q = `
            query ($mediaId: Int) {
              Media(id: $mediaId) {
                recommendations(page: 1, perPage: 6, sort: RATING_DESC) {
                  nodes {
                    id
                    rating
                    mediaRecommendation {
                      id
                      title {
                        userPreferred
                        english
                      }
                      coverImage { large }
                    }
                  }
                }
              }
            }
          `;
          const res = await fetch('/api/anilist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ query: q, variables: { mediaId: aniListMangaId } })
          });
          const json = await res.json();
          setSocialRecommendations(json.data?.Media?.recommendations?.nodes || []);
        } catch (e) {
          console.error("Failed to fetch recommendations:", e);
        } finally {
          setSocialRecommendationsLoading(false);
        }
      };

      fetchActivities();
      fetchRecommendations();
    }
  }, [detailsTab, aniListMangaId]);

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
      } catch { }
      return next;
    });
  }, []);

  const localPostsForThisManga = useMemo(() => {
    if (!aniListMangaId) return [];
    try {
      const saved = localStorage.getItem('movieverse_local_posts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((p: any) => p.media?.id === aniListMangaId);
        }
      }
    } catch (e) { }
    return [];
  }, [aniListMangaId, socialActivities]);

  const combinedSocialActivities = useMemo(() => {
    const seen = new Set<number>();
    const merged: any[] = [];
    [...localPostsForThisManga, ...socialActivities].forEach((item) => {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    });
    return merged.sort((a, b) => b.createdAt - a.createdAt);
  }, [localPostsForThisManga, socialActivities]);

  const handleSocialPostSubmit = () => {
    if (!socialPostText.trim() || !aniListMangaId || !selectedManga) return;

    let currentUser = { name: "Guest User", avatar: "" };
    try {
      const savedProfile = localStorage.getItem('movieverse_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        if (parsed && parsed.name) {
          currentUser = { name: parsed.name, avatar: parsed.avatar };
        }
      }
    } catch (e) { }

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
        id: aniListMangaId,
        title: {
          userPreferred: getMangaTitle(selectedManga),
          english: getMangaTitle(selectedManga)
        },
        coverImage: {
          large: selectedManga.coverImage || ''
        }
      },
      isLocal: true
    };

    try {
      const saved = localStorage.getItem('movieverse_local_posts');
      const currentPosts = saved ? JSON.parse(saved) : [];
      const updated = [newPost, ...currentPosts];
      localStorage.setItem('movieverse_local_posts', JSON.stringify(updated));
    } catch (e) { }

    setSocialActivities(prev => [newPost, ...prev]);
    setSocialPostText("");
  };

  // MangaPill states (generalized for all Consumet providers)
  const [readingSource, setReadingSource] = useState<string>('weebcentral');
  const [providerRanges, setProviderRanges] = useState<Record<string, { min: number; max: number }>>({});
  const [mangapillMangaId, setMangapillMangaId] = useState<string | null>(null);
  const [mangapillChapters, setMangapillChapters] = useState<any[]>([]);
  const [mangapillLoading, setMangapillLoading] = useState(false);
  const [mangapillError, setMangapillError] = useState<string | null>(null);
  const [resolvedProvider, setResolvedProvider] = useState<string | null>(null);
  const [isAutoResolving, setIsAutoResolving] = useState(false);
  const [recommendations, setRecommendations] = useState<MangaDexManga[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const [relations, setRelations] = useState<any[]>([]);
  const [relationsLoading, setRelationsLoading] = useState(false);
  const [statistics, setStatistics] = useState<any>(null);
  const [selectedLanguage, setSelectedLanguage] = useState('en');

  const [useNativeGigaViewer, setUseNativeGigaViewer] = useState(false);
  const useNativeGigaViewerRef = useRef(useNativeGigaViewer);
  useEffect(() => {
    useNativeGigaViewerRef.current = useNativeGigaViewer;
  }, [useNativeGigaViewer]);
  const [pastedGigaViewerUrl, setPastedGigaViewerUrl] = useState('');
  const [resolvedGigaViewerUrl, setResolvedGigaViewerUrl] = useState<string | null>(null);
  const [isResolvingGigaViewer, setIsResolvingGigaViewer] = useState(false);
  const [gigaViewerMappingError, setGigaViewerMappingError] = useState<string | null>(null);
  const [gigaViewerHost, setGigaViewerHost] = useState('shonenjumpplus.com');

  // Reader Overlay
  const [activeChapter, setActiveChapter] = useState<MangaDexChapter | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [loadedStripPages, setLoadedStripPages] = useState<Record<number, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);
  const [readerMode, setReaderMode] = useState<'single' | 'strip' | 'double'>('strip');
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [isDataSaver, setIsDataSaver] = useState(false);
  const [chapterServerData, setChapterServerData] = useState<any | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);

  // Premium Reader settings states
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<'normal' | 'wide' | 'full'>('wide');
  const [readerBg, setReaderBg] = useState<'black' | 'gray' | 'darker' | 'white' | 'sepia'>(() => {
    try {
      const saved = localStorage.getItem('movieverse_reader_bg');
      if (saved && ['black', 'gray', 'darker', 'white', 'sepia'].includes(saved)) {
        return saved as any;
      }
    } catch (_) {}
    return 'black';
  });

  const handleSetReaderBg = (bg: 'black' | 'gray' | 'darker' | 'white' | 'sepia') => {
    setReaderBg(bg);
    try {
      localStorage.setItem('movieverse_reader_bg', bg);
    } catch (_) {}
  };
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isDetailsExiting, setIsDetailsExiting] = useState(false);
  const [isReaderExiting, setIsReaderExiting] = useState(false);
  const [scrollPercent, setScrollPercent] = useState(0);
  const readerScrollContainerRef = useRef<HTMLDivElement>(null);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Downloader States
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'fetching' | 'downloading' | 'zipping' | 'done' | 'error'>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadProgressText, setDownloadProgressText] = useState('');
  const [downloadCancelRef] = useState<{ cancel: boolean }>({ cancel: false });
  const [downloadBatchStart, setDownloadBatchStart] = useState<string>('');
  const [downloadBatchEnd, setDownloadBatchEnd] = useState<string>('');
  const [isDownloadShrunk, setIsDownloadShrunk] = useState(false);







  const pageOptions = useMemo(() => {
    if (readerMode === 'double') {
      const opts = [{ value: '0', label: 'Page 1 (Cover)' }];
      for (let i = 1; i < pages.length; i += 2) {
        const next = Math.min(pages.length, i + 2);
        opts.push({
          value: String(i),
          label: `Pages ${i + 1} - ${next}`
        });
      }
      return opts;
    } else {
      return pages.map((_, i) => ({
        value: String(i),
        label: `Page ${i + 1} / ${pages.length}`
      }));
    }
  }, [readerMode, pages]);

  const sourceOptions = useMemo(() => {
    const defaultSources = [
      { value: 'mangadex', label: 'MangaDex (Official)' },
      { value: 'comick', label: 'ComicK (Recommended)' },
      { value: 'mangapill', label: 'MangaPill (Mainstream)' },
      { value: 'mangareader', label: 'MangaReader' },
      { value: 'mangakakalot', label: 'MangaKakalot' },
      { value: 'asurascans', label: 'AsuraScans' },
      { value: 'weebcentral', label: 'WeebCentral' },
      { value: 'mangahere', label: 'MangaHere' }
    ];

    return defaultSources.map(src => {
      const range = providerRanges[src.value];
      if (range && range.min !== undefined && range.max !== undefined && range.min !== Infinity && range.max !== -Infinity) {
        const rangeStr = range.min === range.max ? `(${range.min})` : `(${range.min}-${range.max})`;
        return {
          ...src,
          label: `${rangeStr} ${src.label}`
        };
      }
      return src;
    });
  }, [providerRanges]);

  const languageOptions = useMemo(() => {
    return Object.entries(LANGUAGE_NAMES).map(([code, name]) => ({
      value: code,
      label: name as string
    }));
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error("Error attempting to enable fullscreen mode:", err);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => {
          setIsFullscreen(false);
        }).catch(err => {
          console.error("Error attempting to exit fullscreen mode:", err);
        });
      }
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);


  const prevMangaIdRef = useRef<string | null>(null);
  const prevCharIdRef = useRef<number | null>(null);
  const prevStaffIdRef = useRef<number | null>(null);
  const prevStudioIdRef = useRef<number | null>(null);

  // Reset scroll to top on mount and view transitions
  useEffect(() => {
    const isNewManga = selectedMangaId && selectedMangaId !== prevMangaIdRef.current;
    const isNewChar = selectedCharacterId && selectedCharacterId !== prevCharIdRef.current;
    const isNewStaff = selectedStaffId && selectedStaffId !== prevStaffIdRef.current;
    const isNewStudio = selectedStudioId && selectedStudioId !== prevStudioIdRef.current;

    if (isNewManga || isNewChar || isNewStaff || isNewStudio) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    prevMangaIdRef.current = selectedMangaId;
    prevCharIdRef.current = selectedCharacterId;
    prevStaffIdRef.current = selectedStaffId;
    prevStudioIdRef.current = selectedStudioId;
  }, [selectedMangaId, selectedCharacterId, selectedStaffId, selectedStudioId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleCloseDetails = useCallback(() => {
    setIsDetailsExiting(true);
    setTimeout(() => {
      if (onCloseDetails) {
        onCloseDetails();
      } else {
        onMangaSelect(null);
      }
      setIsDetailsExiting(false);
    }, 300);
  }, [onMangaSelect, onCloseDetails]);

  const handleCloseReader = useCallback(() => {
    setIsReaderExiting(true);
    setTimeout(() => {
      onChapterSelect(null);
      setIsReaderExiting(false);
    }, 240);
  }, [onChapterSelect]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);




  // Sync bookmark status
  useEffect(() => {
    if (!selectedManga) {
      setIsBookmarked(false);
      return;
    }
    const bookmarks = JSON.parse(localStorage.getItem('movieverse_manga_bookmarks') || '[]');
    setIsBookmarked(bookmarks.includes(selectedManga.id));
  }, [selectedManga]);

  const toggleBookmark = useCallback(() => {
    if (!selectedManga) return;
    const bookmarks = JSON.parse(localStorage.getItem('movieverse_manga_bookmarks') || '[]');
    let newBookmarks = [...bookmarks];
    if (newBookmarks.includes(selectedManga.id)) {
      newBookmarks = newBookmarks.filter(id => id !== selectedManga.id);
      setIsBookmarked(false);
      showToast('Removed from Bookmarks');
    } else {
      newBookmarks.push(selectedManga.id);
      setIsBookmarked(true);
      showToast('Added to Bookmarks');
    }
    localStorage.setItem('movieverse_manga_bookmarks', JSON.stringify(newBookmarks));
  }, [selectedManga, showToast]);



  // Fetch helper
  const fetchMangaDex = useCallback(async (endpoint: string) => {
    const res = await window.fetch(`/api/mangadex${endpoint}`);
    if (!res.ok) throw new Error(`MangaDex request failed: ${res.statusText}`);
    return res.json();
  }, []);

  // GraphQL fetch helper for AniList
  const fetchAniList = useCallback(async (query: string, variables: any = {}) => {
    const url = '/api/anilist';
    const response = await window.fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ query, variables })
    });

    const json = await response.json();
    if (json.errors) {
      throw new Error(json.errors[0]?.message || 'GraphQL Error');
    }
    return json.data;
  }, []);

  const handleMangaSelect = useCallback(async (id: string | null, optionalTitle?: string) => {
    if (!id) {
      onMangaSelect(null);
      return;
    }

    if (id.startsWith('anilist-')) {
      const aniIdStr = id.replace('anilist-', '');
      const aniId = parseInt(aniIdStr, 10);

      onMangaSelect(id);

      try {
        const genreItems = genreRows.flatMap(r => r.media || []);
        const allItems = [...trending, ...latest, ...popular, ...topRated, ...genreItems, ...characterModalMediaManga, ...staffMedia, ...studioMedia];
        const item = allItems.find((x: any) => x.id === id) as any;
        let title = optionalTitle || item?.attributes?.title?.en || item?.attributes?.title?.['ja-ro'] || "";

        if (!title && aniId) {
          try {
            const aniData = await fetchAniList(`query($id: Int) { Media(id: $id, type: MANGA) { title { english romaji } } }`, { id: aniId });
            title = aniData?.Media?.title?.english || aniData?.Media?.title?.romaji || "";
          } catch {}
        }

        console.log(`[AniList-to-MangaDex] Resolving MangaDex ID for AniList ID ${aniId} ("${title}")...`);

        const searchRes = await fetchMangaDex(`/manga?title=${encodeURIComponent(title)}&limit=10&includes[]=cover_art`);
        const searchList = searchRes.data || [];

        const match = searchList.find((m: any) => m.attributes?.links?.al === String(aniId)) || searchList[0];

        if (match) {
          console.log(`[AniList-to-MangaDex] Resolved to MangaDex ID: ${match.id}`);
          onMangaSelect(match.id);
        } else {
          throw new Error("No matching MangaDex entry found");
        }
      } catch (err) {
        console.error("[AniList-to-MangaDex] Resolution failed:", err);
        showToast("Manga not found on MangaDex");
        onMangaSelect(null);
      }
    } else {
      onMangaSelect(id);
    }
  }, [onMangaSelect, trending, latest, popular, topRated, genreRows, characterModalMediaManga, staffMedia, studioMedia, fetchAniList, fetchMangaDex, showToast]);

  const mapAniListToMangaDex = useCallback(async (aniListMedia: any[], ratings: string) => {
    if (!aniListMedia || aniListMedia.length === 0) return [];
    const ids = aniListMedia.map(m => m.id);
    const externalIdParams = ids.map(id => `externalIds[al][]=${id}`).join('&');
    try {
      const endpoint = `/manga?limit=100&includes[]=cover_art&includes[]=author&includes[]=artist&includes[]=serialization&availableTranslatedLanguage[]=en${ratings}&${externalIdParams}`;
      const res = await fetchMangaDex(endpoint);
      const mangadexList: MangaDexManga[] = res.data || [];
      const mapped: MangaDexManga[] = [];
      for (const media of aniListMedia) {
        const found = mangadexList.find(m => m.attributes?.links?.al === String(media.id));
        if (found) {
          mapped.push(found);
        }
      }
      return mapped;
    } catch (err) {
      console.error("Failed to map AniList to MangaDex:", err);
      return [];
    }
  }, [fetchMangaDex]);

  const fetchMangaCharacters = useCallback(async (manga: MangaDexManga) => {
    setCharactersLoading(true);
    setCharactersError(null);
    try {
      const links = manga.attributes.links || {};
      const alId = links.al ? parseInt(links.al, 10) : null;
      const malId = links.mal ? parseInt(links.mal, 10) : null;

      let query = '';
      let variables: any = {};

      if (alId && !isNaN(alId)) {
        query = `
          query ($id: Int) {
            Media(id: $id, type: MANGA) {
              characters(sort: [ROLE, RELEVANCE, ID], perPage: 24) {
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
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { id: alId };
      } else if (malId && !isNaN(malId)) {
        query = `
          query ($idMal: Int) {
            Media(idMal: $idMal, type: MANGA) {
              characters(sort: [ROLE, RELEVANCE, ID], perPage: 24) {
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
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { idMal: malId };
      } else {
        const title = getMangaTitle(manga);
        query = `
          query ($search: String) {
            Media(search: $search, type: MANGA) {
              characters(sort: [ROLE, RELEVANCE, ID], perPage: 24) {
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
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { search: title };
      }

      const res = await fetchAniList(query, variables);
      if (res && res.Media && res.Media.characters && res.Media.characters.edges) {
        setCharacters(res.Media.characters.edges);
      } else {
        setCharacters([]);
      }
    } catch (err: any) {
      console.error("Failed to load manga characters:", err);
      setCharactersError(err.message || "Failed to load characters");
      setCharacters([]);
    } finally {
      setCharactersLoading(false);
    }
  }, [fetchAniList, getMangaTitle]);

  const fetchMangaRecommendations = useCallback(async (manga: MangaDexManga) => {
    setRecLoading(true);
    try {
      const links = manga.attributes.links || {};
      const alId = links.al ? parseInt(links.al, 10) : null;
      const malId = links.mal ? parseInt(links.mal, 10) : null;

      let query = '';
      let variables: any = {};

      if (alId && !isNaN(alId)) {
        query = `
          query ($id: Int) {
            Media(id: $id, type: MANGA) {
              recommendations(sort: [RATING_DESC, ID], perPage: 12) {
                nodes {
                  mediaRecommendation {
                    id
                    title {
                      userPreferred
                      english
                      romaji
                    }
                    coverImage {
                      large
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { id: alId };
      } else if (malId && !isNaN(malId)) {
        query = `
          query ($idMal: Int) {
            Media(idMal: $idMal, type: MANGA) {
              recommendations(sort: [RATING_DESC, ID], perPage: 12) {
                nodes {
                  mediaRecommendation {
                    id
                    title {
                      userPreferred
                      english
                      romaji
                    }
                    coverImage {
                      large
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { idMal: malId };
      } else {
        const title = getMangaTitle(manga);
        query = `
          query ($search: String) {
            Media(search: $search, type: MANGA) {
              recommendations(sort: [RATING_DESC, ID], perPage: 12) {
                nodes {
                  mediaRecommendation {
                    id
                    title {
                      userPreferred
                      english
                      romaji
                    }
                    coverImage {
                      large
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { search: title };
      }

      const res = await fetchAniList(query, variables);
      if (res && res.Media && res.Media.recommendations && res.Media.recommendations.nodes) {
        const nodes = res.Media.recommendations.nodes;
        const validNodes = nodes
          .map((n: any) => n.mediaRecommendation)
          .filter(Boolean);

        // Translate all recommended AniList items to MangaDexManga format
        const mapped = validNodes.map((aniMedia: any) => translateAniListToManga(aniMedia));
        setRecommendations(mapped);
      } else {
        setRecommendations([]);
      }
    } catch (err) {
      console.error("Failed to load manga recommendations:", err);
      setRecommendations([]);
    } finally {
      setRecLoading(false);
    }
  }, [fetchAniList, getMangaTitle]);

  const fetchMangaReviews = useCallback(async (manga: MangaDexManga) => {
    setReviewsLoading(true);
    try {
      const links = manga.attributes.links || {};
      const alId = links.al ? parseInt(links.al, 10) : null;
      const malId = links.mal ? parseInt(links.mal, 10) : null;

      let query = '';
      let variables: any = {};

      if (alId && !isNaN(alId)) {
        query = `
          query ($id: Int) {
            Media(id: $id, type: MANGA) {
              reviews(limit: 8, sort: [RATING_DESC, ID]) {
                nodes {
                  id
                  summary
                  body
                  rating
                  score
                  user {
                    id
                    name
                    avatar {
                      medium
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { id: alId };
      } else if (malId && !isNaN(malId)) {
        query = `
          query ($idMal: Int) {
            Media(idMal: $idMal, type: MANGA) {
              reviews(limit: 8, sort: [RATING_DESC, ID]) {
                nodes {
                  id
                  summary
                  body
                  rating
                  score
                  user {
                    id
                    name
                    avatar {
                      medium
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { idMal: malId };
      } else {
        const title = getMangaTitle(manga);
        query = `
          query ($search: String) {
            Media(search: $search, type: MANGA) {
              reviews(limit: 8, sort: [RATING_DESC, ID]) {
                nodes {
                  id
                  summary
                  body
                  rating
                  score
                  user {
                    id
                    name
                    avatar {
                      medium
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { search: title };
      }

      const res = await fetchAniList(query, variables);
      if (res && res.Media && res.Media.reviews && res.Media.reviews.nodes) {
        setReviews(res.Media.reviews.nodes);
      } else {
        setReviews([]);
      }
    } catch (err) {
      console.error("Failed to load manga reviews:", err);
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [fetchAniList, getMangaTitle]);

  const fetchAniListMangaDetails = useCallback(async (manga: MangaDexManga) => {
    setAniListMangaLoading(true);
    try {
      const links = manga.attributes.links || {};
      const alId = links.al ? parseInt(links.al, 10) : null;
      const malId = links.mal ? parseInt(links.mal, 10) : null;

      let query = '';
      let variables: any = {};

      if (alId && !isNaN(alId)) {
        query = `
          query ($id: Int) {
            Media(id: $id, type: MANGA) {
              id
              nextAiringEpisode {
                episode
                airingAt
                timeUntilAiring
              }
              staff {
                edges {
                  role
                  node {
                    id
                    name {
                      full
                      native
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
                    type
                    title {
                      userPreferred
                    }
                    nextAiringEpisode {
                      episode
                      airingAt
                      timeUntilAiring
                    }
                    studios(isMain: true) {
                      edges {
                        isMain
                        node {
                          id
                          name
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { id: alId };
      } else if (malId && !isNaN(malId)) {
        query = `
          query ($idMal: Int) {
            Media(idMal: $idMal, type: MANGA) {
              id
              nextAiringEpisode {
                episode
                airingAt
                timeUntilAiring
              }
              staff {
                edges {
                  role
                  node {
                    id
                    name {
                      full
                      native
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
                    type
                    title {
                      userPreferred
                    }
                    nextAiringEpisode {
                      episode
                      airingAt
                      timeUntilAiring
                    }
                    studios(isMain: true) {
                      edges {
                        isMain
                        node {
                          id
                          name
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { idMal: malId };
      } else {
        const title = getMangaTitle(manga);
        query = `
          query ($search: String) {
            Media(search: $search, type: MANGA) {
              id
              nextAiringEpisode {
                episode
                airingAt
                timeUntilAiring
              }
              staff {
                edges {
                  role
                  node {
                    id
                    name {
                      full
                      native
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
                    type
                    title {
                      userPreferred
                    }
                    nextAiringEpisode {
                      episode
                      airingAt
                      timeUntilAiring
                    }
                    studios(isMain: true) {
                      edges {
                        isMain
                        node {
                          id
                          name
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        `;
        variables = { search: title };
      }

      const res = await fetchAniList(query, variables);
      if (res && res.Media) {
        setAniListMangaData(res.Media);
      } else {
        setAniListMangaData(null);
      }
    } catch (err) {
      console.error("Failed to load AniList manga details:", err);
      setAniListMangaData(null);
    } finally {
      setAniListMangaLoading(false);
    }
  }, [fetchAniList, getMangaTitle]);

  const fetchStaffDetails = useCallback(async (id: number) => {
    setStaffDetailsLoading(true);
    setStaffDetailsError(null);
    setStaffMedia([]);
    setStaffMediaLoading(true);
    try {
      const query = `
        query ($id: Int) {
          Staff(id: $id) {
            id
            name {
              full
              native
              alternative
            }
            image {
              large
            }
            description
            homeTown
            dateOfBirth {
              year
              month
              day
            }
            dateOfDeath {
              year
              month
              day
            }
            language
            staffMedia(perPage: 24, type: MANGA) {
              nodes {
                id
                title {
                  english
                  romaji
                  userPreferred
                }
                coverImage {
                  large
                }
              }
            }
          }
        }
      `;
      const res = await fetchAniList(query, { id });
      if (res && res.Staff) {
        setStaffDetails(res.Staff);
        const nodes = res.Staff.staffMedia?.nodes || [];
        const mapped = nodes.map((m: any) => translateAniListToManga(m));
        setStaffMedia(mapped);
      } else {
        setStaffDetails(null);
      }
    } catch (err: any) {
      console.error("Failed to load staff details:", err);
      setStaffDetailsError(err.message || "Failed to load staff details");
    } finally {
      setStaffDetailsLoading(false);
      setStaffMediaLoading(false);
    }
  }, [fetchAniList]);

  const fetchStudioDetails = useCallback(async (id: number) => {
    setStudioDetailsLoading(true);
    setStudioDetailsError(null);
    setStudioMedia([]);
    setStudioMediaLoading(true);
    try {
      const query = `
        query ($id: Int) {
          Studio(id: $id) {
            id
            name
            favourites
            media(isMain: true, perPage: 24, sort: [POPULARITY_DESC]) {
              nodes {
                id
                title {
                  english
                  romaji
                  userPreferred
                }
                coverImage {
                  large
                }
                type
              }
            }
          }
        }
      `;
      const res = await fetchAniList(query, { id });
      if (res && res.Studio) {
        setStudioDetails(res.Studio);
        const nodes = res.Studio.media?.nodes || [];
        const mapped = nodes.map((m: any) => translateAniListToManga(m));
        setStudioMedia(mapped);
      } else {
        setStudioDetails(null);
      }
    } catch (err: any) {
      console.error("Failed to load studio details:", err);
      setStudioDetailsError(err.message || "Failed to load studio details");
    } finally {
      setStudioDetailsLoading(false);
      setStudioMediaLoading(false);
    }
  }, [fetchAniList]);

  const handleStaffSearchAndSelect = useCallback(async (name: string) => {
    if (!name) return;
    const cleanName = name.replace(/\([^)]*\)/g, '').trim();
    const isStudio = /\b(studio|production|animation|comics|entertainment)\b/i.test(cleanName);
    if (isStudio && onStudioClick) {
      onStudioClick(null, cleanName, true);
      return;
    }

    if (onPersonClick) {
      try {
        const query = `
          query ($search: String) {
            Page(perPage: 1) {
              staff(search: $search) {
                id
                name { full }
              }
            }
          }
        `;
        const res = await fetchAniList(query, { search: cleanName });
        const staffList = res?.Page?.staff || [];
        if (staffList.length > 0) {
          onPersonClick(staffList[0].id, staffList[0].name?.full || cleanName, true);
          return;
        } else {
          const parts = cleanName.split(/\s+/);
          if (parts.length > 1) {
            const res2 = await fetchAniList(query, { search: parts[parts.length - 1] });
            const staffList2 = res2?.Page?.staff || [];
            if (staffList2.length > 0) {
              onPersonClick(staffList2[0].id, staffList2[0].name?.full || cleanName, true);
              return;
            }
          }
        }
      } catch (e) {
        console.warn("AniList staff search error in handleStaffSearchAndSelect:", e);
      }
      onPersonClick(0, cleanName, true);
      return;
    }

    setStaffDetailsLoading(true);
    setStaffDetailsError(null);
    try {
      const query = `
        query ($search: String) {
          Page(perPage: 1) {
            staff(search: $search) {
              id
            }
          }
        }
      `;
      const res = await fetchAniList(query, { search: cleanName });
      const staffList = res?.Page?.staff || [];
      if (staffList.length > 0) {
        setSelectedStaffId(staffList[0].id);
      } else {
        const parts = cleanName.split(/\s+/);
        if (parts.length > 1) {
          const res2 = await fetchAniList(query, { search: parts[parts.length - 1] });
          const staffList2 = res2?.Page?.staff || [];
          if (staffList2.length > 0) {
            setSelectedStaffId(staffList2[0].id);
            return;
          }
        }
        showToast(`Could not find "${name}" on AniList`);
      }
    } catch (e) {
      console.error("Staff resolution error:", e);
      showToast(`Could not resolve "${name}"`);
    } finally {
      setStaffDetailsLoading(false);
    }
  }, [fetchAniList, showToast, onPersonClick, onStudioClick]);

  const resolveMangaPill = useCallback(async (manga: MangaDexManga, provider = readingSource) => {
    if (useNativeGigaViewerRef.current) return;
    if (resolvedProvider === provider && mangapillChapters.length > 0) {
      setMangapillError(null);
      return; // Already resolved for this provider!
    }
    setMangapillLoading(true);
    setMangapillError(null);
    setMangapillMangaId(null);
    setMangapillChapters([]);
    try {
      const title = getMangaTitle(manga);
      const searchRes = await window.fetch(`/api/manga?action=search&provider=${provider}&query=${encodeURIComponent(title)}`);
      if (!searchRes.ok) throw new Error(`Search on ${provider} failed`);
      const searchList = await searchRes.json();

      if (!searchList || searchList.length === 0) {
        throw new Error(`No matching manga found on ${provider}`);
      }

      const bestMatch = searchList[0];
      setMangapillMangaId(bestMatch.id);

      const infoRes = await window.fetch(`/api/manga?action=info&provider=${provider}&id=${encodeURIComponent(bestMatch.id)}`);
      if (!infoRes.ok) throw new Error(`Failed to fetch chapters from ${provider}`);
      const infoData = await infoRes.json();

      const chList = infoData.chapters || [];
      setMangapillChapters(chList);
      setResolvedProvider(provider);

      if (chList.length > 0) {
        let minCh = Infinity;
        let maxCh = -Infinity;
        for (const ch of chList) {
          const num = parseChapterNumber(ch);
          if (!isNaN(num)) {
            if (num < minCh) minCh = num;
            if (num > maxCh) maxCh = num;
          }
        }
        if (minCh !== Infinity && maxCh !== -Infinity) {
          setProviderRanges(prev => ({ ...prev, [provider]: { min: minCh, max: maxCh } }));
        }
      }
    } catch (err: any) {
      console.error(`${provider} resolution error:`, err);
      setMangapillError(err.message || `Failed to resolve ${provider} source`);
    } finally {
      setMangapillLoading(false);
    }
  }, [getMangaTitle, readingSource, resolvedProvider, mangapillChapters.length]);

  const getContentRatingParams = useCallback(() => {
    let params = '&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica';
    if (includeNsfw) {
      params += '&contentRating[]=pornographic';
    }
    return params;
  }, [includeNsfw]);

  // Sync selectedManga details, statistics, and relations with selectedMangaId prop
  useEffect(() => {
    if (!selectedMangaId || selectedMangaId.startsWith('anilist-')) {
      setSelectedManga(null);
      setStatistics(null);
      setRelations([]);
      setChapterFilter('');
      setDetailsTab('chapters');
      setSelectedLanguage('en');
      setReadingSource('weebcentral');
      setMangapillMangaId(null);
      setMangapillChapters([]);
      setResolvedProvider(null);
      setMangapillError(null);
      setProviderRanges({});
      setUseNativeGigaViewer(false);
      setPastedGigaViewerUrl('');
      setResolvedGigaViewerUrl(null);
      setGigaViewerMappingError(null);
      return;
    }
    let isMounted = true;
    setUseNativeGigaViewer(false);
    setPastedGigaViewerUrl('');
    setResolvedGigaViewerUrl(null);
    setGigaViewerMappingError(null);

    const fetchSelectedMangaDetails = async () => {
      try {
        const data = await fetchMangaDex(`/manga/${selectedMangaId}?includes[]=cover_art&includes[]=author&includes[]=artist&includes[]=serialization`);
        if (isMounted && data.data) {
          setSelectedManga(data.data);
        }
      } catch (err) {
        console.error("Failed to load selected manga details:", err);
      }
    };

    const fetchMangaStats = async () => {
      try {
        const statsData = await fetchMangaDex(`/statistics/manga/${selectedMangaId}`);
        if (isMounted && statsData.statistics && statsData.statistics[selectedMangaId]) {
          setStatistics(statsData.statistics[selectedMangaId]);
        }
      } catch (e) {
        console.error("Failed to fetch manga statistics:", e);
      }
    };

    const fetchMangaRelations = async () => {
      setRelationsLoading(true);
      try {
        const relData = await fetchMangaDex(`/manga/${selectedMangaId}/relation`);
        const relationsList = relData.data || [];

        // Extract related manga IDs
        const relatedIds = relationsList
          .map((rel: any) => rel.relationships?.find((r: any) => r.type === 'manga')?.id)
          .filter(Boolean);

        if (relatedIds.length > 0) {
          // Fetch full manga details for related items in one batch!
          const batchRes = await fetchMangaDex(`/manga?limit=100&ids[]=${relatedIds.join('&ids[]=')}&includes[]=cover_art`);
          const batchMangas = batchRes.data || [];

          // Re-map the related manga relationships with the full objects containing cover arts!
          const mappedRelations = relationsList.map((rel: any) => {
            const relManga = rel.relationships?.find((r: any) => r.type === 'manga');
            if (relManga) {
              const fullManga = batchMangas.find((m: any) => m.id === relManga.id);
              if (fullManga) {
                // Replace or enrich relManga relationship with cover_art!
                return {
                  ...rel,
                  relationships: rel.relationships.map((r: any) => r.type === 'manga' ? fullManga : r)
                };
              }
            }
            return rel;
          });

          if (isMounted) {
            setRelations(mappedRelations);
          }
        } else {
          if (isMounted) {
            setRelations([]);
          }
        }
      } catch (e) {
        console.error("Failed to fetch manga relations:", e);
        if (isMounted) setRelations([]);
      } finally {
        if (isMounted) setRelationsLoading(false);
      }
    };

    fetchSelectedMangaDetails();
    fetchMangaStats();
    fetchMangaRelations();

    return () => { isMounted = false; };
  }, [selectedMangaId, fetchMangaDex]);

  const autoSelectBestProvider = useCallback(async (manga: MangaDexManga) => {
    setIsAutoResolving(true);
    try {
      const title = getMangaTitle(manga);
      console.log(`[Auto-Detector] Starting search for "${title}"...`);

      // Helper to fetch with timeout
      const fetchWithTimeout = async (url: string, ms = 6000) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), ms);
        try {
          const response = await window.fetch(url, { signal: controller.signal });
          clearTimeout(timeoutId);
          return response;
        } catch (err) {
          clearTimeout(timeoutId);
          throw err;
        }
      };

      const rangesMap: Record<string, { min: number; max: number }> = {};

      let maxDexChapter = 0;
      let minDexChapter = Infinity;
      try {
        const [descRes, ascRes] = await Promise.all([
          fetchMangaDex(`/manga/${manga.id}/feed?translatedLanguage[]=${selectedLanguage}&order[chapter]=desc&limit=1`),
          fetchMangaDex(`/manga/${manga.id}/feed?translatedLanguage[]=${selectedLanguage}&order[chapter]=asc&limit=1`)
        ]);
        if (descRes && descRes.data && descRes.data[0]) {
          const num = parseChapterNumber(descRes.data[0]);
          if (!isNaN(num)) maxDexChapter = num;
        }
        if (ascRes && ascRes.data && ascRes.data[0]) {
          const num = parseChapterNumber(ascRes.data[0]);
          if (!isNaN(num)) minDexChapter = num;
        }
        if (minDexChapter !== Infinity && maxDexChapter > 0) {
          rangesMap['mangadex'] = { min: minDexChapter, max: maxDexChapter };
        }
      } catch (e) {
        console.warn("[Auto-Detector] Failed to fetch max MangaDex chapter:", e);
      }

      console.log(`[Auto-Detector] MangaDex chapter range: [${minDexChapter}, ${maxDexChapter}]`);

      const providersToCheck = ['weebcentral', 'comick', 'mangapill', 'mangareader', 'mangakakalot', 'asurascans', 'mangahere'];
      let bestProvider = 'mangadex';
      let maxChapterNum = maxDexChapter;
      let resolvedChaptersMap: Record<string, any[]> = {};
      let resolvedMangaIdMap: Record<string, string> = {};

      const priority: Record<string, number> = {
        'weebcentral': 5,
        'comick': 4,
        'mangapill': 3,
        'mangareader': 2,
        'mangakakalot': 2,
        'asurascans': 2,
        'mangahere': 2,
        'mangadex': 1
      };

      const promises = providersToCheck.map(async (prov) => {
        try {
          console.log(`[Auto-Detector] Fetching search matches for ${prov}...`);
          const searchRes = await fetchWithTimeout(`/api/manga?action=search&provider=${prov}&query=${encodeURIComponent(title)}`, 6000);
          if (!searchRes.ok) {
            console.warn(`[Auto-Detector] Search request failed for ${prov}: ${searchRes.statusText}`);
            return;
          }
          const searchList = await searchRes.json();
          if (!searchList || searchList.length === 0) {
            console.log(`[Auto-Detector] No matches found for ${prov}`);
            return;
          }

          const bestMatch = searchList[0];
          console.log(`[Auto-Detector] Found match for ${prov}: ${bestMatch.title || bestMatch.id}`);

          const infoRes = await fetchWithTimeout(`/api/manga?action=info&provider=${prov}&id=${encodeURIComponent(bestMatch.id)}`, 6000);
          if (!infoRes.ok) {
            console.warn(`[Auto-Detector] Info request failed for ${prov}: ${infoRes.statusText}`);
            return;
          }
          const infoData = await infoRes.json();

          const chList = infoData.chapters || [];
          if (chList.length === 0) {
            console.log(`[Auto-Detector] Provider ${prov} returned 0 chapters`);
            return;
          }

          resolvedChaptersMap[prov] = chList;
          resolvedMangaIdMap[prov] = bestMatch.id;

          let minCh = Infinity;
          let maxCh = -Infinity;
          for (const ch of chList) {
            const num = parseChapterNumber(ch);
            if (!isNaN(num)) {
              if (num < minCh) minCh = num;
              if (num > maxCh) maxCh = num;
            }
          }

          if (minCh !== Infinity && maxCh !== -Infinity) {
            rangesMap[prov] = { min: minCh, max: maxCh };
          }

          const parsedMax = maxCh !== -Infinity ? maxCh : 0;
          console.log(`[Auto-Detector] Provider ${prov} has ${chList.length} chapters, range: [${minCh}, ${maxCh}]`);

          if (resolvedMangaIdMap[prov] && chList.length > 0) {
            if (parsedMax > maxChapterNum || (parsedMax === maxChapterNum && (priority[prov] || 0) > (priority[bestProvider] || 0))) {
              maxChapterNum = parsedMax;
              bestProvider = prov;
              console.log(`[Auto-Detector] New best provider candidate: ${bestProvider} with chapter: ${maxChapterNum}`);
            }
          }
        } catch (err) {
          console.warn(`[Auto-Detector] Failed to auto-resolve provider ${prov}:`, err);
        }
      });

      await Promise.all(promises);

      setProviderRanges(prev => ({ ...prev, ...rangesMap }));

      console.log(`[Auto-Detector] Final decision: ${bestProvider} with chapter ${maxChapterNum} (MangaDex had ${maxDexChapter})`);

      if (useNativeGigaViewerRef.current) {
        return;
      }

      if (bestProvider !== 'mangadex') {
        setResolvedProvider(bestProvider);
        setMangapillMangaId(resolvedMangaIdMap[bestProvider] || null);
        setMangapillChapters(resolvedChaptersMap[bestProvider] || []);
        setMangapillError(null);
        setReadingSource(bestProvider);
      } else {
        setReadingSource('mangadex');
        setResolvedProvider('mangadex');
        setMangapillError(null);
      }
    } catch (error) {
      console.error("[Auto-Detector] Critical error in autoSelectBestProvider:", error);
    } finally {
      setIsAutoResolving(false);
    }
  }, [getMangaTitle, fetchMangaDex, selectedLanguage]);

  // Automatically select the best source provider when a manga is selected
  useEffect(() => {
    if (!selectedManga || useNativeGigaViewer) {
      setResolvedProvider(null);
      return;
    }
    setResolvedProvider(null);
    autoSelectBestProvider(selectedManga);
  }, [selectedManga, autoSelectBestProvider, useNativeGigaViewer]);

  // Reset scroll position and reader top/bottom bars when details page or reader state changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setShowTopBar(true);
    setShowBottomBar(false);
    lastScrollTopRef.current = 0;
  }, [selectedMangaId, activeChapterId]);

  // Hide controls in fullscreen mode after 3 seconds of mouse inactivity
  useEffect(() => {
    if (!isFullscreen) {
      setIsMenuVisible(true);
      return;
    }

    let timer: NodeJS.Timeout;
    const handleMouseMove = () => {
      setIsMenuVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsMenuVisible(false);
      }, 3000);
    };

    window.addEventListener('mousemove', handleMouseMove);
    handleMouseMove();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      clearTimeout(timer);
    };
  }, [isFullscreen]);

  // Sync activeChapter with activeChapterId prop
  useEffect(() => {
    if (!activeChapterId) {
      setActiveChapter(null);
      return;
    }
    if (readingSource !== 'mangadex') {
      const ch = mangapillChapters.find(c => c.id === activeChapterId);
      if (ch) {
        setActiveChapter({
          id: ch.id,
          attributes: {
            title: ch.title || '',
            chapter: ch.chapterNumber?.toString() || ch.chapter || ch.title?.match(/Chapter\s+([\d.]+)/i)?.[1] || '',
            pages: 0,
            publishAt: ch.releaseDate || ch.released || ch.releasedDate || ch.date || ''
          }
        } as any);
      }
      return;
    }
    let isMounted = true;
    const fetchSelectedChapterDetails = async () => {
      try {
        const data = await fetchMangaDex(`/chapter/${activeChapterId}`);
        if (isMounted && data.data) {
          setActiveChapter(data.data);
        }
      } catch (err) {
        console.error("Failed to load active chapter details:", err);
      }
    };
    fetchSelectedChapterDetails();
    return () => { isMounted = false; };
  }, [activeChapterId, readingSource, mangapillChapters, fetchMangaDex]);

  // Update document title for Manga details & reader
  useEffect(() => {
    if (selectedManga) {
      const title = getMangaTitle(selectedManga);
      if (activeChapter) {
        document.title = `Chapter ${activeChapter.attributes.chapter || 'Oneshot'} - ${title} - MovieVerse AI`;
      } else {
        document.title = `${title} - MovieVerse AI`;
      }
    }
  }, [selectedManga, activeChapter, getMangaTitle]);

  // Load recommendations when selectedManga changes
  useEffect(() => {
    if (!selectedManga) {
      setRecommendations([]);
      return;
    }
    fetchMangaRecommendations(selectedManga);
  }, [selectedManga, fetchMangaRecommendations]);

  // Load characters when selectedManga changes
  useEffect(() => {
    if (!selectedManga) {
      setCharacters([]);
      return;
    }
    fetchMangaCharacters(selectedManga);
  }, [selectedManga, fetchMangaCharacters]);

  // Load AniList media details and reviews when selectedManga changes
  useEffect(() => {
    if (!selectedManga) {
      setAniListMangaData(null);
      setReviews([]);
      return;
    }
    fetchAniListMangaDetails(selectedManga);
    fetchMangaReviews(selectedManga);
  }, [selectedManga, fetchAniListMangaDetails, fetchMangaReviews]);

  // Load Staff details when selectedStaffId changes
  useEffect(() => {
    if (!selectedStaffId) {
      setStaffDetails(null);
      setStaffMedia([]);
      return;
    }
    fetchStaffDetails(selectedStaffId);
  }, [selectedStaffId, fetchStaffDetails]);

  // Load Studio details when selectedStudioId changes
  useEffect(() => {
    if (!selectedStudioId) {
      setStudioDetails(null);
      setStudioMedia([]);
      return;
    }
    fetchStudioDetails(selectedStudioId);
  }, [selectedStudioId, fetchStudioDetails]);

  // Load Character details when selectedCharacterId changes
  useEffect(() => {
    if (!selectedCharacterId) {
      setCharacterDetails(null);
      setCharacterModalMediaManga([]);
      return;
    }

    let isMounted = true;
    const fetchCharDetails = async () => {
      setCharacterDetailsLoading(true);
      setCharacterDetailsError(null);
      setCharacterModalMediaManga([]);
      setCharacterModalMediaLoading(true);

      const query = `
        query ($id: Int) {
          Character(id: $id) {
            id
            name {
              full
              native
              alternative
              alternativeSpoiler
            }
            image {
              large
            }
            description(asHtml: false)
            gender
            dateOfBirth {
              year
              month
              day
            }
            age
            bloodType
            media(type: MANGA, sort: POPULARITY_DESC, perPage: 12) {
              edges {
                node {
                  id
                  title {
                    romaji
                    english
                    native
                  }
                  coverImage {
                    large
                  }
                  description
                  startDate {
                    year
                  }
                  status
                  genres
                }
              }
            }
          }
        }
      `;

      try {
        const data = await fetchAniList(query, { id: selectedCharacterId });
        if (!isMounted) return;

        if (data && data.Character) {
          setCharacterDetails(data.Character);

          const mediaNodes = data.Character.media?.edges?.map((edge: any) => edge.node) || [];
          if (mediaNodes.length > 0 && isMounted) {
            const mappedMedia = mediaNodes.map(translateAniListToManga);
            setCharacterModalMediaManga(mappedMedia);
          }
        } else {
          throw new Error("Character not found");
        }
      } catch (err: any) {
        console.error("Failed to load character details:", err);
        if (isMounted) {
          setCharacterDetailsError(err.message || "Failed to load character details");
        }
      } finally {
        if (isMounted) {
          setCharacterDetailsLoading(false);
          setCharacterModalMediaLoading(false);
        }
      }
    };

    fetchCharDetails();
    return () => {
      isMounted = false;
    };
  }, [selectedCharacterId, fetchAniList]);

  // Load MangaPill data when readingSource is set to mangapill
  useEffect(() => {
    if (!selectedManga || isAutoResolving || !resolvedProvider) {
      return;
    }
    if (readingSource !== 'mangadex' && readingSource !== 'gigaviewer' && readingSource !== 'kadocomi' && readingSource !== 'weloma') {
      resolveMangaPill(selectedManga, readingSource);
    }
  }, [selectedManga, readingSource, resolveMangaPill, isAutoResolving, resolvedProvider]);

  // Load Initial Manga Lists
  const loadMangaCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ratings = getContentRatingParams();

      // 1. Recently Uploaded Chapters (keep on MangaDex)
      const latestPromise = fetchMangaDex(`/manga?limit=12&order[latestUploadedChapter]=desc&includes[]=cover_art&availableTranslatedLanguage[]=en${ratings}`)
        .then(data => data.data || [])
        .catch(err => {
          console.error("Failed to load latest updates from MangaDex:", err);
          return [];
        });

      // Fetch Trending, Popular, and Top Rated from AniList
      const aniListQuery = `
        query {
          trending: Page(page: 1, perPage: 25) {
            media(type: MANGA, status: RELEASING, sort: [TRENDING_DESC], format_in: [MANGA, ONE_SHOT]) {
              id
              title {
                romaji
                english
                native
              }
              coverImage {
                extraLarge
                large
              }
              bannerImage
              description
              startDate {
                year
              }
              status
              genres
            }
          }
          popular: Page(page: 1, perPage: 25) {
            media(type: MANGA, sort: [POPULARITY_DESC], format_in: [MANGA, ONE_SHOT]) {
              id
              title {
                romaji
                english
                native
              }
              coverImage {
                extraLarge
                large
              }
              bannerImage
              description
              startDate {
                year
              }
              status
              genres
            }
          }
          topRated: Page(page: 1, perPage: 25) {
            media(type: MANGA, sort: [SCORE_DESC], format_in: [MANGA, ONE_SHOT]) {
              id
              title {
                romaji
                english
                native
              }
              coverImage {
                extraLarge
                large
              }
              bannerImage
              description
              startDate {
                year
              }
              status
              genres
            }
          }
        }
      `;

      let trendingMapped: MangaDexManga[] = [];
      let popularMapped: MangaDexManga[] = [];
      let topRatedMapped: MangaDexManga[] = [];

      try {
        const aniListData = await fetchAniList(aniListQuery);

        trendingMapped = (aniListData.trending?.media || []).map(translateAniListToManga).slice(0, 12);
        const trendingIds = new Set(trendingMapped.map(m => String(m.id)));
        popularMapped = (aniListData.popular?.media || [])
          .map(translateAniListToManga)
          .filter(m => !trendingIds.has(String(m.id)))
          .slice(0, 12);
        topRatedMapped = (aniListData.topRated?.media || []).map(translateAniListToManga).slice(0, 12);
      } catch (aniListErr) {
        console.error("Failed to load or map categories from AniList, falling back to MangaDex:", aniListErr);
        // Fallback to MangaDex queries
        const [fallbackTrending, fallbackPopular, fallbackTopRated] = await Promise.all([
          fetchMangaDex(`/manga?limit=12&status[]=ongoing&order[latestUploadedChapter]=desc&includes[]=cover_art&availableTranslatedLanguage[]=en${ratings}`).then(d => d.data || []),
          fetchMangaDex(`/manga?limit=12&order[followedCount]=desc&includes[]=cover_art&availableTranslatedLanguage[]=en${ratings}`).then(d => d.data || []),
          fetchMangaDex(`/manga?limit=12&order[rating]=desc&includes[]=cover_art&availableTranslatedLanguage[]=en${ratings}`).then(d => d.data || [])
        ]);
        trendingMapped = fallbackTrending;
        const fallbackTrendingIds = new Set(fallbackTrending.map((m: any) => String(m.id)));
        popularMapped = fallbackPopular.filter((m: any) => !fallbackTrendingIds.has(String(m.id)));
        topRatedMapped = fallbackTopRated;
      }

      const latestMapped = await latestPromise;

      setTrending(trendingMapped);
      setLatest(latestMapped);
      setPopular(popularMapped);
      setTopRated(topRatedMapped);

      // Track all seen manga IDs and titles across initial categories to ensure diverse, non-duplicate genre rows
      const seen = new Set<string>();
      [...trendingMapped, ...latestMapped, ...popularMapped, ...topRatedMapped].forEach(m => {
        if (m.id) seen.add(String(m.id));
        const enTitle = (m.attributes?.title?.en || '').toLowerCase().trim();
        const jaRoTitle = (m.attributes?.title?.['ja-ro'] || '').toLowerCase().trim();
        if (enTitle) seen.add(enTitle);
        if (jaRoTitle) seen.add(jaRoTitle);
      });
      seenMangaIdsRef.current = seen;

      // Reset endless categories
      setGenreRows([]);
      currentGenreIndexRef.current = 0;
      isFetchingGenreRef.current = false;
    } catch (err: any) {
      console.error("Manga catalog load error:", err);
      setError(err?.message || "Failed to retrieve Manga catalog");
    } finally {
      setLoading(false);
    }
  }, [fetchMangaDex, fetchAniList, getContentRatingParams]);

  // Load next genre row with diverse items, deduplication, and AniList + MangaDex fallback
  const loadNextGenreRow = useCallback(async () => {
    if (isFetchingGenreRef.current || currentGenreIndexRef.current >= MANGA_GENRES.length) return;
    isFetchingGenreRef.current = true;
    setLoadingGenreRows(true);

    const genre = MANGA_GENRES[currentGenreIndexRef.current];
    currentGenreIndexRef.current += 1; // Increment immediately to prevent duplicate rows

    try {
      let items: MangaDexManga[] = [];

      // 1. Try fetching high-quality, genre-specific items from AniList
      try {
        const genreQuery = `
          query ($genre: String) {
            Page(page: 1, perPage: 25) {
              media(type: MANGA, genre: $genre, sort: [TRENDING_DESC, POPULARITY_DESC], format_in: [MANGA, ONE_SHOT]) {
                id
                title {
                  romaji
                  english
                  native
                }
                coverImage {
                  extraLarge
                  large
                }
                bannerImage
                description
                startDate {
                  year
                }
                status
                genres
              }
            }
          }
        `;
        const aniRes = await fetchAniList(genreQuery, { genre: genre.name });
        const mediaList = aniRes?.Page?.media || [];
        if (mediaList.length > 0) {
          items = mediaList.map(translateAniListToManga);
        }
      } catch (aniErr) {
        console.warn(`AniList fetch failed for genre ${genre.name}, falling back to MangaDex:`, aniErr);
      }

      // 2. Fallback to MangaDex if AniList was empty
      if (items.length === 0) {
        const ratings = getContentRatingParams();
        const data = await fetchMangaDex(`/manga?limit=25&includedTags[]=${genre.id}&includes[]=cover_art&order[followedCount]=desc&availableTranslatedLanguage[]=en${ratings}`);
        items = data.data || [];
      }

      if (items.length > 0) {
        // Filter out items already shown in other rows/sections to guarantee distinct rows
        const unseen: MangaDexManga[] = [];
        const seen: MangaDexManga[] = [];

        items.forEach(m => {
          const id = String(m.id || '');
          const enTitle = (m.attributes?.title?.en || '').toLowerCase().trim();
          const jaRoTitle = (m.attributes?.title?.['ja-ro'] || '').toLowerCase().trim();

          const alreadySeen = (id && seenMangaIdsRef.current.has(id)) ||
            (enTitle && seenMangaIdsRef.current.has(enTitle)) ||
            (jaRoTitle && seenMangaIdsRef.current.has(jaRoTitle));

          if (!alreadySeen) {
            unseen.push(m);
            if (id) seenMangaIdsRef.current.add(id);
            if (enTitle) seenMangaIdsRef.current.add(enTitle);
            if (jaRoTitle) seenMangaIdsRef.current.add(jaRoTitle);
          } else {
            seen.push(m);
          }
        });

        // Prefer unique, unseen manga; fallback to seen only if row has too few items
        const finalList = unseen.length >= 8 ? unseen.slice(0, 16) : [...unseen, ...seen].slice(0, 16);

        if (finalList.length > 0) {
          setGenreRows(prev => {
            if (prev.some(r => r.genre.toLowerCase() === genre.name.toLowerCase())) {
              return prev;
            }
            return [...prev, { genre: genre.name, media: finalList }];
          });
        }
      }
    } catch (e) {
      console.error("Failed to load manga genre:", genre.name, e);
    } finally {
      isFetchingGenreRef.current = false;
      setLoadingGenreRows(false);
    }
  }, [fetchAniList, fetchMangaDex, getContentRatingParams]);

  // Load first catalogs
  useEffect(() => {
    loadMangaCatalog();
  }, [loadMangaCatalog]);

  // Lazy load pre-load first row
  useEffect(() => {
    if (!loading && trending.length > 0 && genreRows.length === 0) {
      loadNextGenreRow();
    }
  }, [loading, trending, genreRows, loadNextGenreRow]);

  // Infinite Scroll Listener
  useEffect(() => {
    if (searchQuery || loading || selectedMangaId) return;
    const handleScroll = () => {
      const threshold = 1200;
      const isNearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - threshold;
      if (isNearBottom && !loadingGenreRows && !isFetchingGenreRef.current && currentGenreIndexRef.current < MANGA_GENRES.length) {
        loadNextGenreRow();
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [searchQuery, loading, loadingGenreRows, loadNextGenreRow, selectedMangaId]);

  // Banner rotation
  useEffect(() => {
    if (trending.length === 0 || searchQuery || selectedMangaId) return;
    const interval = setInterval(() => {
      setHeroIndex(prev => (prev + 1) % Math.min(trending.length, 5));
    }, 9000);
    return () => clearInterval(interval);
  }, [trending, searchQuery, selectedMangaId]);

  // Debounce search
  useEffect(() => {
    const delay = setTimeout(() => setSearchQuery(searchInput), 500);
    return () => clearTimeout(delay);
  }, [searchInput]);

  // Debounce parent search query updates
  useEffect(() => {
    if (parentSearchQuery !== undefined) {
      setSearchInput(parentSearchQuery);
      const delay = setTimeout(() => {
        setSearchQuery(parentSearchQuery);
      }, 400);
      return () => clearTimeout(delay);
    }
  }, [parentSearchQuery]);

  // Search runner
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let isMounted = true;
    const runSearch = async () => {
      setSearchLoading(true);
      const ratings = getContentRatingParams();
      try {
        if (isAiSearchActive) {
          const aiRes = await fetch(`/api/ai-search?query=${encodeURIComponent(searchQuery)}&category=manga`);
          if (!aiRes.ok) throw new Error("AI search failed");
          const aiData = await aiRes.json();
          const titles = aiData.results || [];

          const promises = titles.map(async (t: string) => {
            try {
              const data = await fetchMangaDex(`/manga?limit=1&title=${encodeURIComponent(t)}&includes[]=cover_art${ratings}`);
              return data.data?.[0];
            } catch {
              return null;
            }
          });
          const results = await Promise.all(promises);
          const validResults = results.filter(m => m !== null && m !== undefined);
          if (isMounted) setSearchResults(validResults);
        } else {
          const data = await fetchMangaDex(`/manga?limit=24&title=${encodeURIComponent(searchQuery)}&includes[]=cover_art${ratings}`);
          if (isMounted) setSearchResults(data.data || []);
        }
      } catch (err) {
        console.error("Manga search failed:", err);
      } finally {
        if (isMounted) setSearchLoading(false);
      }
    };
    runSearch();
    return () => { isMounted = false; };
  }, [searchQuery, isAiSearchActive, fetchMangaDex, getContentRatingParams]);

  // GigaViewer Mapping Effect
  useEffect(() => {
    if (!selectedManga || !useNativeGigaViewer) {
      setResolvedGigaViewerUrl(null);
      setGigaViewerMappingError(null);
      return;
    }

    let isMounted = true;
    const resolveMapping = async () => {
      setIsResolvingGigaViewer(true);
      setGigaViewerMappingError(null);
      
      try {
        let queryTitle = '';
        if (selectedManga.attributes.altTitles) {
          const jaTitleObj = selectedManga.attributes.altTitles.find(t => t.ja || t['ja-ro']);
          if (jaTitleObj) {
            queryTitle = jaTitleObj.ja || jaTitleObj['ja-ro'] || '';
          }
        }
        if (!queryTitle) {
          queryTitle = selectedManga.attributes.title.en || selectedManga.attributes.title.ja || Object.values(selectedManga.attributes.title)[0] || '';
        }

        if (!queryTitle) {
          throw new Error("No search query found for GigaViewer search");
        }

        // Check if we already resolved a URL, and if the user changed the host manually
        let currentUrlHost = '';
        if (resolvedGigaViewerUrl) {
          try {
            currentUrlHost = new URL(resolvedGigaViewerUrl).hostname.replace('www.', '');
          } catch (e) {}
        }

        if (resolvedGigaViewerUrl && currentUrlHost === gigaViewerHost) {
          // Already resolved and matches the selected host, nothing to do!
          return;
        }

        if (gigaViewerHost === 'comic-walker.com') {
          // KadoComi manually selected
          const searchRes = await window.fetch(`/api/manga?action=search&provider=kadocomi&query=${encodeURIComponent(queryTitle)}`);
          if (!searchRes.ok) throw new Error("KadoComi search mapping failed");
          const results = await searchRes.json();
          if (results && results.length > 0) {
            if (isMounted) {
              setResolvedGigaViewerUrl(results[0].id);
            }
            return;
          } else {
            throw new Error("No matching manga found on KadoComi (ComicWalker)");
          }
        }

        if (gigaViewerHost === 'weloma.art') {
          // WeLoMa manually selected
          const searchRes = await window.fetch(`/api/manga?action=search&provider=weloma&query=${encodeURIComponent(queryTitle)}`);
          if (!searchRes.ok) throw new Error("WeLoMa search mapping failed");
          const results = await searchRes.json();
          if (results && results.length > 0) {
            if (isMounted) {
              setResolvedGigaViewerUrl(`https://weloma.art/${results[0].id}/`);
            }
            return;
          } else {
            throw new Error("No matching manga found on WeLoMa (weloma.art)");
          }
        }

        if (resolvedGigaViewerUrl && currentUrlHost !== gigaViewerHost) {
          // User manually changed the host in the dropdown! Search specifically on this host.
          if (gigaViewerHost === 'weloma.art') {
            const searchRes = await window.fetch(`/api/manga?action=search&provider=weloma&query=${encodeURIComponent(queryTitle)}`);
            if (!searchRes.ok) throw new Error("Search mapping request failed");
            const results = await searchRes.json();
            if (results && results.length > 0) {
              if (isMounted) {
                setResolvedGigaViewerUrl(`https://weloma.art/${results[0].id}/`);
              }
              return;
            } else {
              throw new Error(`No matching manga found on ${gigaViewerHost}`);
            }
          } else {
            const searchRes = await window.fetch(`/api/manga?action=search&provider=gigaviewer&query=${encodeURIComponent(queryTitle)}&host=${gigaViewerHost}`);
            if (!searchRes.ok) throw new Error("Search mapping request failed");
            const results = await searchRes.json();
            
            if (results && results.length > 0) {
              if (isMounted) {
                setResolvedGigaViewerUrl(results[0].id);
              }
              return;
            } else {
              throw new Error(`No matching manga found on ${gigaViewerHost}`);
            }
          }
        }

        // Tier 1: Check MangaDex raw link
        const rawLink = selectedManga.attributes.links?.raw;
        if (rawLink) {
          try {
            const parsed = new URL(rawLink);
            const host = parsed.hostname.replace('www.', '');
            const GIGAVIEWER_VALID_HOSTS = [
              "shonenjumpplus.com", "comic-days.com", "kuragebunch.com", 
              "tonarinoyj.jp", "www.sunday-webry.com", "feelweb.jp", 
              "magcomi.com", "comic-action.com", "comic-earthstar.com", 
              "comic-gardo.com", "comic-zenon.com", "viewer.heros-web.com",
              "comicborder.com", "feelweb.jp", "ichicomi.com", "ourfeel.jp"
            ];
            if (GIGAVIEWER_VALID_HOSTS.some(h => host === h || host.endsWith('.' + h))) {
              if (isMounted) {
                setResolvedGigaViewerUrl(rawLink);
                setGigaViewerHost(host);
                setIsResolvingGigaViewer(false);
                return;
              }
            }
            if (host === 'comic-walker.com' || host === 'kadocomi.jp' || host.endsWith('.comic-walker.com') || host.endsWith('.kadocomi.jp')) {
              if (isMounted) {
                setResolvedGigaViewerUrl(rawLink);
                setGigaViewerHost('comic-walker.com');
                setIsResolvingGigaViewer(false);
                return;
              }
            }
            if (host === 'weloma.art' || host.endsWith('.weloma.art')) {
              if (isMounted) {
                setResolvedGigaViewerUrl(rawLink);
                setGigaViewerHost('weloma.art');
                setIsResolvingGigaViewer(false);
                return;
              }
            }
          } catch (e) {
            console.error("Failed to parse rawLink URL:", e);
          }
        }

        // Tier 2: Auto-detect best host by chapter count comparing GigaViewer and WeLoMa
        let bestGigaUrl = '';
        let bestGigaHost = '';
        let gigaChaptersCount = 0;
        
        let bestWelomaId = '';
        let welomaChaptersCount = 0;

        await Promise.all([
          // GigaViewer Resolver
          (async () => {
            try {
              const resolverRes = await window.fetch(`/api/manga?action=resolve-best-gigaviewer&provider=gigaviewer&query=${encodeURIComponent(queryTitle)}`);
              if (resolverRes.ok) {
                const bestSource = await resolverRes.json();
                if (bestSource && bestSource.url) {
                  bestGigaUrl = bestSource.url;
                  bestGigaHost = bestSource.host;
                  
                  const infoRes = await window.fetch(`/api/manga?action=info&provider=gigaviewer&id=${encodeURIComponent(bestGigaUrl)}`);
                  if (infoRes.ok) {
                    const infoData = await infoRes.json();
                    gigaChaptersCount = infoData?.chapters?.length || 0;
                  }
                }
              }
            } catch (e) {
              console.warn("GigaViewer resolve failed during parallel search:", e);
            }
          })(),
          // WeLoMa Resolver
          (async () => {
            try {
              const welomaRes = await window.fetch(`/api/manga?action=search&provider=weloma&query=${encodeURIComponent(queryTitle)}`);
              if (welomaRes.ok) {
                const results = await welomaRes.json();
                if (results && results.length > 0) {
                  bestWelomaId = results[0].id;
                  
                  const infoRes = await window.fetch(`/api/manga?action=info&provider=weloma&id=${encodeURIComponent(bestWelomaId)}`);
                  if (infoRes.ok) {
                    const infoData = await infoRes.json();
                    welomaChaptersCount = infoData?.chapters?.length || 0;
                  }
                }
              }
            } catch (e) {
              console.warn("WeLoMa resolve failed during parallel search:", e);
            }
          })()
        ]);

        let bestResolvedUrl = '';
        let bestResolvedHost = '';

        if (bestGigaUrl && bestWelomaId) {
          if (gigaChaptersCount >= welomaChaptersCount) {
            bestResolvedUrl = bestGigaUrl;
            bestResolvedHost = bestGigaHost;
          } else {
            bestResolvedUrl = `https://weloma.art/${bestWelomaId}/`;
            bestResolvedHost = 'weloma.art';
          }
        } else if (bestGigaUrl) {
          bestResolvedUrl = bestGigaUrl;
          bestResolvedHost = bestGigaHost;
        } else if (bestWelomaId) {
          bestResolvedUrl = `https://weloma.art/${bestWelomaId}/`;
          bestResolvedHost = 'weloma.art';
        }

        // Tier 3: Fall back to auto-detecting KadoComi if both failed
        if (!bestResolvedUrl) {
          try {
            const kadoRes = await window.fetch(`/api/manga?action=search&provider=kadocomi&query=${encodeURIComponent(queryTitle)}`);
            if (kadoRes.ok) {
              const results = await kadoRes.json();
              if (results && results.length > 0) {
                bestResolvedUrl = results[0].id;
                bestResolvedHost = 'comic-walker.com';
              }
            }
          } catch (kadoErr) {
            console.warn("Auto-detect KadoComi failed:", kadoErr);
          }
        }

        if (bestResolvedUrl && bestResolvedHost) {
          if (isMounted) {
            setResolvedGigaViewerUrl(bestResolvedUrl);
            setGigaViewerHost(bestResolvedHost);
            return;
          }
        }

        throw new Error("No GigaViewer or KadoComi mapping found automatically.");
      } catch (err: any) {
        console.error("Mapping error:", err);
        if (isMounted) {
          setGigaViewerMappingError(err.message || "Failed to find native chapters automatically.");
        }
      } finally {
        if (isMounted) {
          setIsResolvingGigaViewer(false);
        }
      }
    };

    resolveMapping();
    return () => { isMounted = false; };
  }, [selectedManga, useNativeGigaViewer, gigaViewerHost, resolvedGigaViewerUrl]);

  // Sync useNativeGigaViewer toggled off back to standard source
  useEffect(() => {
    if (!useNativeGigaViewer && selectedManga) {
      setReadingSource('weebcentral');
      setChapters([]);
    }
  }, [useNativeGigaViewer, selectedManga]);

  // Load GigaViewer Chapters
  useEffect(() => {
    if (!selectedManga || !useNativeGigaViewer) return;
    
    const targetUrl = pastedGigaViewerUrl.trim() || resolvedGigaViewerUrl;
    if (!targetUrl) {
      setChapters([]);
      return;
    }

    let isMounted = true;
    const fetchGigaChapters = async () => {
      setChaptersLoading(true);
      try {
        const isKado = gigaViewerHost === 'comic-walker.com' || targetUrl.includes('comic-walker.com') || targetUrl.includes('kadocomi');
        const isWeloma = gigaViewerHost === 'weloma.art' || targetUrl.includes('weloma.art') || targetUrl.includes('weloma');
        const providerName = isWeloma ? 'weloma' : (isKado ? 'kadocomi' : 'gigaviewer');
        
        let finalId = targetUrl;
        if (isWeloma) {
          try {
            const parsed = new URL(targetUrl);
            finalId = parsed.pathname.replace(/\//g, '').trim();
          } catch (e) {
            finalId = targetUrl.replace('https://weloma.art', '').replace(/\//g, '').trim();
          }
        }
        
        const res = await window.fetch(`/api/manga?action=info&provider=${providerName}&id=${encodeURIComponent(finalId)}`);
        if (!res.ok) throw new Error(`Failed to load ${isWeloma ? 'WeLoMa' : (isKado ? 'KadoComi' : 'GigaViewer')} chapters`);
        const data = await res.json();
        
        if (isMounted) {
          const mappedChapters = (data.chapters || []).map((ch: any) => ({
            id: ch.id,
            attributes: {
              title: ch.title,
              chapter: ch.chapter,
              publishAt: ch.releaseDate,
              pages: 0
            }
          }));
          setChapters(mappedChapters);
          setMangapillChapters(data.chapters || []);
          setReadingSource(providerName);
        }
      } catch (err) {
        console.error("GigaViewer chapters load error:", err);
        showToast("Error loading raw chapters");
      } finally {
        if (isMounted) setChaptersLoading(false);
      }
    };

    fetchGigaChapters();
    return () => { isMounted = false; };
  }, [selectedManga, useNativeGigaViewer, resolvedGigaViewerUrl, pastedGigaViewerUrl]);

  // Load Chapter list on Details open
  useEffect(() => {
    if (!selectedManga || useNativeGigaViewer) {
      if (!selectedManga) setChapters([]);
      return;
    }
    let isMounted = true;
    const fetchChapters = async () => {
      setChaptersLoading(true);
      try {
        const data = await fetchMangaDex(`/manga/${selectedManga.id}/feed?translatedLanguage[]=${selectedLanguage}&order[chapter]=asc&limit=100`);
        const list: MangaDexChapter[] = data.data || [];

        // Filter unique chapters to prevent duplicate group uploads
        const unique: MangaDexChapter[] = [];
        const seen = new Set<string>();
        for (const ch of list) {
          const chNum = ch.attributes?.chapter || '';
          if (chNum && !seen.has(chNum)) {
            seen.add(chNum);
            unique.push(ch);
          }
        }

        if (isMounted) {
          setChapters(unique);
          if (unique.length > 0) {
            let minCh = Infinity;
            let maxCh = -Infinity;
            for (const ch of unique) {
              const num = parseChapterNumber(ch.attributes);
              if (!isNaN(num)) {
                if (num < minCh) minCh = num;
                if (num > maxCh) maxCh = num;
              }
            }
            if (minCh !== Infinity && maxCh !== -Infinity) {
              setProviderRanges(prev => ({ ...prev, mangadex: { min: minCh, max: maxCh } }));
            }
          }
        }
      } catch (e) {
        console.error("Failed to load chapters:", e);
      } finally {
        if (isMounted) setChaptersLoading(false);
      }
    };
    fetchChapters();
    return () => { isMounted = false; };
  }, [selectedManga, selectedLanguage, fetchMangaDex]);

  // Load Chapter Pages on Reader active
  useEffect(() => {
    if (!activeChapter) {
      setPages([]);
      setChapterServerData(null);
      return;
    }
    let isMounted = true;
    const fetchPages = async () => {
      setPagesLoading(true);
      setActivePageIdx(0);
      try {
        if (readingSource === 'weloma') {
          const res = await window.fetch(`/api/manga?action=pages&provider=weloma&id=${encodeURIComponent(activeChapter.id)}`);
          if (!res.ok) throw new Error(`Failed to load pages from WeLoMa`);
          const pageData = await res.json();
          if (!isMounted) return;

          const urls = pageData.map((p: any) => p.src);
          setPages(urls);
          setChapterServerData({ provider: 'weloma' });
          return;
        }

        if (readingSource === 'kadocomi') {
          const res = await window.fetch(`/api/manga?action=pages&provider=kadocomi&id=${encodeURIComponent(activeChapter.id)}`);
          if (!res.ok) throw new Error(`Failed to load pages from KadoComi`);
          const pageData = await res.json();
          if (!isMounted) return;

          const urls = pageData.map((p: any) => p.src);
          setPages(urls);
          setChapterServerData({ provider: 'kadocomi' });
          return;
        }

        if (readingSource === 'gigaviewer') {
          const res = await window.fetch(`/api/manga?action=pages&provider=gigaviewer&id=${encodeURIComponent(activeChapter.id)}`);
          if (!res.ok) throw new Error(`Failed to load pages from GigaViewer`);
          const pageData = await res.json();
          if (!isMounted) return;

          setPages(pageData);
          setChapterServerData({ provider: 'gigaviewer' });
          return;
        }

        if (readingSource !== 'mangadex') {
          const res = await window.fetch(`/api/manga?action=pages&provider=${readingSource}&id=${encodeURIComponent(activeChapter.id)}`);
          if (!res.ok) throw new Error(`Failed to load pages from ${readingSource}`);
          const pageData = await res.json();
          if (!isMounted) return;

          const workerUrl = (import.meta as any).env?.VITE_MANGA_WORKER_URL || (typeof process !== 'undefined' ? process.env?.VITE_MANGA_WORKER_URL : '') || '';
          const urls = pageData.map((p: any) => {
            const rawUrl = typeof p === 'string' ? p : (p.img || p.image || p.url);
            if (workerUrl && (readingSource === 'comick' || readingSource === 'mangapill')) {
              return `${workerUrl.replace(/\/$/, '')}?provider=${readingSource}&url=${encodeURIComponent(rawUrl)}`;
            }
            return `/api/manga?action=proxy-image&provider=${readingSource}&url=${encodeURIComponent(rawUrl)}`;
          });
          setPages(urls);
          setChapterServerData({ provider: readingSource });
          return;
        }

        const data = await fetchMangaDex(`/at-home/server/${activeChapter.id}`);
        if (!isMounted) return;

        setChapterServerData(data);
        const baseUrl = data.baseUrl;
        const hash = data.chapter.hash;
        const fileNames = isDataSaver ? data.chapter.dataSaver : data.chapter.data;
        const folder = isDataSaver ? 'data-saver' : 'data';

        const urls = fileNames.map((f: string) => `${baseUrl}/${folder}/${hash}/${f}`);
        setPages(urls);
      } catch (e) {
        console.error("Failed to resolve chapter pages:", e);
        showToast("Error loading pages");
      } finally {
        if (isMounted) setPagesLoading(false);
    setLoadedStripPages({});
      }
    };
    fetchPages();
    return () => { isMounted = false; };
  }, [activeChapter, isDataSaver, readingSource, fetchMangaDex, showToast]);

  // Reset reader scroll position to top when chapter or pages change
  useEffect(() => {
    if (readerScrollContainerRef.current) {
      readerScrollContainerRef.current.scrollTop = 0;
    }
  }, [activeChapter?.id, pages.length]);

  // Sync pages when DataSaver is toggled
  useEffect(() => {
    if (!chapterServerData || readingSource !== 'mangadex') return;
    const baseUrl = chapterServerData.baseUrl;
    const hash = chapterServerData.chapter.hash;
    const fileNames = isDataSaver ? chapterServerData.chapter.dataSaver : chapterServerData.chapter.data;
    const folder = isDataSaver ? 'data-saver' : 'data';
    const urls = fileNames.map((f: string) => `${baseUrl}/${folder}/${hash}/${f}`);
    setPages(urls);
  }, [isDataSaver, chapterServerData, readingSource]);

  // Prefetch all chapter pages in the background for instant loading
  useEffect(() => {
    if (pages.length === 0) return;
    pages.forEach((page) => {
      const url = typeof page === 'string' ? page : `/api/manga?action=proxy-gigaviewer-image&url=${encodeURIComponent(page.src)}`;
      const img = new Image();
      img.src = url;
    });
  }, [pages]);

  const handleNextPage = useCallback(() => {
    if (readerMode === 'double') {
      if (activePageIdx >= pages.length - 1) return;
      setFlipDirection('next');
      setIsFlipping(true);
      setActivePageIdx(p => {
        if (p === 0) return 1;
        return Math.min(pages.length - 1, p + 2);
      });
      setTimeout(() => setIsFlipping(false), 600);
    } else {
      setActivePageIdx(p => Math.min(pages.length - 1, p + 1));
    }
  }, [readerMode, activePageIdx, pages.length]);

  const handlePrevPage = useCallback(() => {
    if (readerMode === 'double') {
      if (activePageIdx === 0) return;
      setFlipDirection('prev');
      setIsFlipping(true);
      setActivePageIdx(p => {
        if (p === 1) return 0;
        return Math.max(0, p - 2);
      });
      setTimeout(() => setIsFlipping(false), 600);
    } else {
      setActivePageIdx(p => Math.max(0, p - 1));
    }
  }, [readerMode, activePageIdx]);

  // Keyboard navigation & scrolling
  useEffect(() => {
    if (!activeChapter) return;
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (readerMode === 'strip' && readerScrollContainerRef.current) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          readerScrollContainerRef.current.scrollBy({ top: window.innerHeight * 0.4, behavior: 'smooth' });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          readerScrollContainerRef.current.scrollBy({ top: -window.innerHeight * 0.4, behavior: 'smooth' });
        }
      } else if (readerMode === 'single' || readerMode === 'double') {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleNextPage();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          handlePrevPage();
        }
      }

      if ((e.key === 'a' || e.key === 'A') && readerMode === 'strip') {
        e.preventDefault();
        setAutoScrollSpeed(s => (s + 1) % 4);
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseReader();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeChapter, readerMode, pages.length, handleNextPage, handlePrevPage]);

  // Track scroll position in strip mode
  useEffect(() => {
    const container = readerScrollContainerRef.current;
    if (!activeChapter || readerMode !== 'strip' || !container) {
      setScrollPercent(0);
      return;
    }
    const handleScroll = () => {
      const scrollHeight = container.scrollHeight - container.clientHeight;
      if (scrollHeight <= 0) {
        setScrollPercent(100);
        return;
      }
      const pct = Math.min(100, Math.max(0, Math.round((container.scrollTop / scrollHeight) * 100)));
      setScrollPercent(pct);
    };
    container.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => container.removeEventListener('scroll', handleScroll);
  }, [activeChapter, readerMode]);

  // Autoscroll animation loop in strip mode
  useEffect(() => {
    const container = readerScrollContainerRef.current;
    if (readerMode !== 'strip' || autoScrollSpeed === 0 || !container) return;

    let lastTime = performance.now();
    let frameId: number;

    const step = (time: number) => {
      if (!container) return;
      const elapsed = time - lastTime;
      let speedFactor = 0.02; // Slow
      if (autoScrollSpeed === 2) speedFactor = 0.06; // Med
      if (autoScrollSpeed === 3) speedFactor = 0.15; // Fast

      container.scrollTop += elapsed * speedFactor;
      lastTime = time;
      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [autoScrollSpeed, readerMode]);

  // Resolve cover image helper
  const getMangaCover = (manga: MangaDexManga) => {
    const coverRel = manga.relationships?.find(r => r.type === 'cover_art');
    if (coverRel?.attributes?.fileName) {
      const fileName = coverRel.attributes.fileName;
      if (fileName.startsWith('http')) {
        if (fileName.includes('uploads.mangadex.org')) {
          return `/api/manga-novels?action=proxy-image&url=${encodeURIComponent(fileName)}`;
        }
        return fileName;
      }
      const rawUrl = `https://uploads.mangadex.org/covers/${manga.id}/${fileName}.512.jpg`;
      return `/api/manga-novels?action=proxy-image&url=${encodeURIComponent(rawUrl)}`;
    }
    return 'https://placehold.co/400x600/111/444?text=No+Cover';
  };

  const cleanDescription = (descStr: string | null) => {
    if (!descStr) return 'No description available.';
    return descStr.replace(/\[\/?spoiler\]/gi, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
  };

  // Curate metadata fields
  const authors = useMemo(() => {
    if (!selectedManga) return 'Unknown';
    return selectedManga.relationships
      ?.filter(r => r.type === 'author')
      ?.map(r => r.attributes?.name)
      ?.filter(Boolean)
      ?.join(', ') || 'Unknown';
  }, [selectedManga]);

  const artists = useMemo(() => {
    if (!selectedManga) return 'Unknown';
    return selectedManga.relationships
      ?.filter(r => r.type === 'artist')
      ?.map(r => r.attributes?.name)
      ?.filter(Boolean)
      ?.join(', ') || 'Unknown';
  }, [selectedManga]);

  const magazine = useMemo(() => {
    if (!selectedManga) return 'Unknown';
    return selectedManga.relationships
      ?.find(r => r.type === 'serialization')
      ?.attributes?.name || 'Unknown';
  }, [selectedManga]);

  // Format pseudo or real ratings & followers
  const ratingScore = useMemo(() => {
    if (statistics?.rating?.average) {
      return statistics.rating.average.toFixed(2);
    }
    if (!selectedManga) return '7.50';
    let hashVal = 0;
    const idStr = selectedManga.id;
    for (let i = 0; i < idStr.length; i++) {
      hashVal = idStr.charCodeAt(i) + ((hashVal << 5) - hashVal);
    }
    const score = 7.1 + Math.abs(hashVal % 23) / 10;
    return score.toFixed(2);
  }, [selectedManga, statistics]);

  const reviewScore = useMemo(() => {
    if (statistics?.rating?.bayesian) {
      return statistics.rating.bayesian.toFixed(2);
    }
    if (!selectedManga) return '8.50';
    let hashVal = 0;
    const idStr = selectedManga.id;
    for (let i = 0; i < idStr.length; i++) {
      hashVal = idStr.charCodeAt(i) + ((hashVal << 5) - hashVal);
    }
    const score = 7.5 + Math.abs(hashVal % 21) / 10;
    return score.toFixed(2);
  }, [selectedManga, statistics]);

  const reviewCount = useMemo(() => {
    if (statistics?.follows) {
      return Math.max(15, Math.round(statistics.follows * 0.05));
    }
    if (!selectedManga) return 100;
    let hashVal = 0;
    const idStr = selectedManga.id;
    for (let i = 0; i < idStr.length; i++) {
      hashVal = idStr.charCodeAt(i) + ((hashVal << 5) - hashVal);
    }
    return 45 + Math.abs(hashVal % 450);
  }, [selectedManga, statistics]);

  const formatFollowers = (val: number) => {
    if (statistics?.follows) {
      val = statistics.follows;
    }
    if (!selectedManga) return '0';
    if (!val) {
      let hashVal = 0;
      const idStr = selectedManga.id;
      for (let i = 0; i < idStr.length; i++) {
        hashVal = idStr.charCodeAt(i) + ((hashVal << 5) - hashVal);
      }
      val = 12000 + Math.abs(hashVal % 158000);
    }
    if (val >= 1000) {
      return `${(val / 1000).toFixed(1)}K`;
    }
    return val.toString();
  };

  const externalLinks = useMemo(() => {
    if (!selectedManga) return [];
    const links = selectedManga.attributes.links;
    if (!links) return [];
    const result = [];
    if (links.mal) result.push({ name: 'MyAnimeList', url: `https://myanimelist.net/manga/${links.mal}` });
    if (links.al) result.push({ name: 'AniList', url: `https://anilist.co/manga/${links.al}` });
    if (links.mu) result.push({ name: 'MangaUpdates', url: `https://www.mangaupdates.com/series.html?id=${links.mu}` });
    if (links.ap) result.push({ name: 'Anime-Planet', url: `https://www.anime-planet.com/manga/${links.ap}` });
    if (links.raw) result.push({ name: 'Official Raw', url: links.raw });
    if (links.eng) result.push({ name: 'Official English', url: links.eng });
    return result;
  }, [selectedManga]);

  const mangaStudios = useMemo(() => {
    if (!aniListMangaData?.relations?.edges) return [];
    const studiosMap = new Map<number, { id: number; name: string }>();
    aniListMangaData.relations.edges.forEach((edge: any) => {
      if (edge.node?.type === 'ANIME' && edge.node?.studios?.edges) {
        edge.node.studios.edges.forEach((stEdge: any) => {
          if (stEdge.node) {
            studiosMap.set(stEdge.node.id, stEdge.node);
          }
        });
      }
    });
    return Array.from(studiosMap.values());
  }, [aniListMangaData]);

  const nextAiringEpisodeData = useMemo(() => {
    if (aniListMangaData?.nextAiringEpisode) {
      return aniListMangaData.nextAiringEpisode;
    }
    if (aniListMangaData?.relations?.edges) {
      const animeRelation = aniListMangaData.relations.edges.find((edge: any) => edge.node?.type === 'ANIME' && edge.node?.nextAiringEpisode);
      if (animeRelation) {
        return animeRelation.node.nextAiringEpisode;
      }
    }
  }, [aniListMangaData]);

  const mangaStaffList = useMemo(() => {
    if (!aniListMangaData?.staff?.edges) return [];
    return aniListMangaData.staff.edges.filter((edge: any) => edge.node);
  }, [aniListMangaData]);

  // Mapped chapters from MangaPill
  const mappedMangapillChapters = useMemo(() => {
    if (readingSource === 'mangadex') return [];
    return mangapillChapters.map((ch: any) => {
      return {
        id: ch.id,
        attributes: {
          chapter: ch.chapterNumber?.toString() || ch.chapter || ch.title?.match(/Chapter\s+([\d.]+)/i)?.[1] || '',
          title: ch.title || '',
          pages: 0,
          publishAt: ch.releaseDate || ch.released || ch.releasedDate || ch.date || ''
        }
      };
    });
  }, [mangapillChapters, readingSource]);

  // Chapter filter/sort memo
  const filteredAndSortedChapters = useMemo(() => {
    let result = readingSource !== 'mangadex' ? [...mappedMangapillChapters] : [...chapters];
    if (chapterFilter.trim()) {
      const q = chapterFilter.toLowerCase();
      result = result.filter(ch =>
        (ch.attributes.chapter && ch.attributes.chapter.toLowerCase().includes(q)) ||
        (ch.attributes.title && ch.attributes.title.toLowerCase().includes(q))
      );
    }
    result.sort((a, b) => {
      const numA = parseFloat(a.attributes.chapter || '0');
      const numB = parseFloat(b.attributes.chapter || '0');
      if (isNaN(numA) || isNaN(numB)) {
        return chapterSort === 'asc'
          ? (a.attributes.chapter || '').localeCompare(b.attributes.chapter || '')
          : (b.attributes.chapter || '').localeCompare(a.attributes.chapter || '');
      }
      return chapterSort === 'asc' ? numA - numB : numB - numA;
    });
    return result;
  }, [chapters, mappedMangapillChapters, readingSource, chapterFilter, chapterSort]);

  const formatChapterDate = (dateStr: string) => {
    if (!dateStr) return 'Recent';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return 'Recent';
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 60) {
        return diffMins <= 1 ? '1 minute ago' : `${diffMins} minutes ago`;
      }
      if (diffHours < 24) {
        return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
      }
      if (diffDays < 30) {
        return diffDays === 1 ? 'yesterday' : `${diffDays} days ago`;
      }
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Recent';
    }
  };

  const activeReaderChapters = useMemo(() => {
    let result = readingSource !== 'mangadex' ? [...mappedMangapillChapters] : [...chapters];
    result.sort((a, b) => {
      const numA = parseFloat(a.attributes.chapter || '0');
      const numB = parseFloat(b.attributes.chapter || '0');
      if (isNaN(numA) || isNaN(numB)) {
        return (b.attributes.chapter || '').localeCompare(a.attributes.chapter || '');
      }
      return numB - numA;
    });
    return result;
  }, [chapters, mappedMangapillChapters, readingSource]);

  const sidebarChapterOptions = useMemo(() => {
    return activeReaderChapters.map((ch) => {
      const num = ch?.attributes?.chapter || 'Oneshot';
      const title = ch?.attributes?.title;
      return {
        value: ch.id,
        label: `Ch ${num}${title ? ` - ${title}` : ''}`,
        triggerLabel: `Ch ${num}${title ? `: ${title.substring(0, 16)}${title.length > 16 ? '...' : ''}` : ''}`
      };
    });
  }, [activeReaderChapters]);

  const menuChapterOptions = useMemo(() => {
    return activeReaderChapters.map((ch) => {
      const num = ch?.attributes?.chapter || 'Oneshot';
      const title = ch?.attributes?.title;
      return {
        value: ch.id,
        label: `Ch ${num}${title ? ` - ${title}` : ''}`,
        triggerLabel: `Ch ${num}`
      };
    });
  }, [activeReaderChapters]);

  const downloadBatchOptions = useMemo(() => {
    return activeReaderChapters.slice().reverse().map((ch) => {
      const num = ch?.attributes?.chapter || 'Oneshot';
      const title = ch?.attributes?.title;
      return {
        value: ch.id,
        label: `Ch ${num}${title ? ` - ${title}` : ''}`,
        triggerLabel: `Ch ${num}`
      };
    });
  }, [activeReaderChapters]);

  useEffect(() => {
    if (activeReaderChapters && activeReaderChapters.length > 0) {
      setDownloadBatchStart(activeReaderChapters[activeReaderChapters.length - 1]?.id || '');
      setDownloadBatchEnd(activeReaderChapters[0]?.id || '');
    }
  }, [activeReaderChapters]);

  const fetchChapterPagesList = async (chapterId: string): Promise<any[]> => {
    if (readingSource === 'weloma') {
      const res = await window.fetch(`/api/manga?action=pages&provider=weloma&id=${encodeURIComponent(chapterId)}`);
      if (!res.ok) throw new Error("Failed to load WeLoMa page list");
      return await res.json();
    }
    if (readingSource === 'kadocomi') {
      const res = await window.fetch(`/api/manga?action=pages&provider=kadocomi&id=${encodeURIComponent(chapterId)}`);
      if (!res.ok) throw new Error("Failed to load KadoComi page list");
      return await res.json();
    }
    if (readingSource === 'gigaviewer') {
      const res = await window.fetch(`/api/manga?action=pages&provider=gigaviewer&id=${encodeURIComponent(chapterId)}`);
      if (!res.ok) throw new Error("Failed to load GigaViewer page list");
      return await res.json();
    }
    if (readingSource !== 'mangadex') {
      const res = await window.fetch(`/api/manga?action=pages&provider=${readingSource}&id=${encodeURIComponent(chapterId)}`);
      if (!res.ok) throw new Error(`Failed to load ${readingSource} page list`);
      const pageData = await res.json();
      const workerUrl = (import.meta as any).env?.VITE_MANGA_WORKER_URL || (typeof process !== 'undefined' ? process.env?.VITE_MANGA_WORKER_URL : '') || '';
      return pageData.map((p: any) => {
        const rawUrl = typeof p === 'string' ? p : (p.img || p.image || p.url);
        if (workerUrl && (readingSource === 'comick' || readingSource === 'mangapill')) {
          return { src: `${workerUrl.replace(/\/$/, '')}?provider=${readingSource}&url=${encodeURIComponent(rawUrl)}` };
        }
        return { src: `/api/manga?action=proxy-image&provider=${readingSource}&download=true&url=${encodeURIComponent(rawUrl)}` };
      });
    }
    const data = await fetchMangaDex(`/at-home/server/${chapterId}`);
    const base = data.baseUrl;
    const hash = data.chapter.hash;
    const pagesArr = isDataSaver ? data.chapter.dataSaver : data.chapter.data;
    return pagesArr.map((filename: string) => {
      const originalUrl = `${base}/${isDataSaver ? 'data-saver' : 'data'}/${hash}/${filename}`;
      return { src: `/api/manga?action=proxy-image&provider=mangadex&download=true&url=${encodeURIComponent(originalUrl)}` };
    });
  };

  const handleDownloadChapter = async (chapterId: string, chapterTitle: string) => {
    setIsDownloadModalOpen(true);
    setDownloadStatus('fetching');
    setDownloadProgress(0);
    setDownloadProgressText('Initializing...');
    downloadCancelRef.cancel = false;
    
    try {
      setDownloadProgressText('Fetching page list...');
      const pagesList = await fetchChapterPagesList(chapterId);
      if (downloadCancelRef.cancel) return;
      
      if (!pagesList || pagesList.length === 0) {
        throw new Error("No pages found for this chapter.");
      }

      setDownloadStatus('downloading');
      setDownloadProgressText(`Downloading page 0/${pagesList.length}...`);
      
      const zip = new JSZip();
      
      for (let i = 0; i < pagesList.length; i++) {
        if (downloadCancelRef.cancel) return;
        
        const page = pagesList[i];
        const url = typeof page === 'string' ? page : page.src;
        
        let blob: Blob;
        if (readingSource === 'gigaviewer') {
          blob = await descrambleGigaViewerPageToBlob(page);
        } else {
          const imgRes = await window.fetch(url);
          if (!imgRes.ok) throw new Error(`Failed to fetch page ${i + 1}`);
          blob = await imgRes.blob();
        }
        
        const ext = url.split('?')[0].split('.').pop() || 'jpg';
        const cleanExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext.toLowerCase()) ? ext : 'jpg';
        const filename = `page_${String(i + 1).padStart(3, '0')}.${cleanExt}`;
        
        zip.file(filename, blob);
        
        const progressVal = Math.floor(((i + 1) / pagesList.length) * 90);
        setDownloadProgress(progressVal);
        setDownloadProgressText(`Downloading page ${i + 1}/${pagesList.length}...`);
      }
      
      if (downloadCancelRef.cancel) return;
      
      setDownloadStatus('zipping');
      setDownloadProgressText('Compressing zip file...');
      setDownloadProgress(95);
      
      const content = await zip.generateAsync({ type: 'blob' });
      
      if (downloadCancelRef.cancel) return;
      
      setDownloadProgress(100);
      setDownloadStatus('done');
      setDownloadProgressText('Zip generation complete!');
      
      const a = document.createElement('a');
      a.href = URL.createObjectURL(content);
      const name = `${selectedManga ? getMangaTitle(selectedManga) : 'Manga'} - ${chapterTitle}.zip`.replace(/[\\/:*?"<>|]/g, '_');
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (err: any) {
      console.error("Single download error:", err);
      setDownloadStatus('error');
      setDownloadProgressText(err.message || 'Download failed');
    }
  };

  const handleDownloadBatch = async (startChId: string, endChId: string) => {
    setIsDownloadModalOpen(true);
    setDownloadStatus('fetching');
    setDownloadProgress(0);
    setDownloadProgressText('Initializing batch download...');
    downloadCancelRef.cancel = false;

    try {
      const startIdx = activeReaderChapters.findIndex(c => c.id === startChId);
      const endIdx = activeReaderChapters.findIndex(c => c.id === endChId);
      
      if (startIdx === -1 || endIdx === -1) {
        throw new Error("Invalid chapter range selection");
      }

      const minIdx = Math.min(startIdx, endIdx);
      const maxIdx = Math.max(startIdx, endIdx);
      const targetChapters = activeReaderChapters.slice(minIdx, maxIdx + 1);

      if (targetChapters.length === 0) {
        throw new Error("No chapters found in selected range");
      }

      setDownloadStatus('downloading');
      
      const zip = new JSZip();
      
      for (let c = 0; c < targetChapters.length; c++) {
        if (downloadCancelRef.cancel) return;
        
        const ch = targetChapters[c];
        const chNum = ch.attributes.chapter || 'Oneshot';
        const chTitle = ch.attributes.title || '';
        const folderName = `Chapter ${chNum}${chTitle ? ` - ${chTitle}` : ''}`.replace(/[\\/:*?"<>|]/g, '_');
        const folder = zip.folder(folderName);
        
        setDownloadProgressText(`Fetching page list for Chapter ${chNum} (${c + 1}/${targetChapters.length})...`);
        const pagesList = await fetchChapterPagesList(ch.id);
        
        if (downloadCancelRef.cancel) return;
        
        for (let p = 0; p < pagesList.length; p++) {
          if (downloadCancelRef.cancel) return;
          
          const page = pagesList[p];
          const url = typeof page === 'string' ? page : page.src;
          
          let blob: Blob;
          if (readingSource === 'gigaviewer') {
            blob = await descrambleGigaViewerPageToBlob(page);
          } else {
            const imgRes = await window.fetch(url);
            if (!imgRes.ok) throw new Error(`Failed to fetch page ${p + 1} of Chapter ${chNum}`);
            blob = await imgRes.blob();
          }
          
          const ext = url.split('?')[0].split('.').pop() || 'jpg';
          const cleanExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext.toLowerCase()) ? ext : 'jpg';
          const filename = `page_${String(p + 1).padStart(3, '0')}.${cleanExt}`;
          
          if (folder) {
            folder.file(filename, blob);
          }
          
          const overallProgress = Math.floor(
            ((c / targetChapters.length) + (p / (pagesList.length * targetChapters.length))) * 90
          );
          setDownloadProgress(overallProgress);
          setDownloadProgressText(`Downloading Chapter ${chNum} (${c + 1}/${targetChapters.length}) - Page ${p + 1}/${pagesList.length}...`);
        }
      }
      
      if (downloadCancelRef.cancel) return;
      
      setDownloadStatus('zipping');
      setDownloadProgressText('Packaging batch zip file (this may take a few seconds)...');
      setDownloadProgress(95);
      
      const content = await zip.generateAsync({ type: 'blob' });
      
      if (downloadCancelRef.cancel) return;
      
      setDownloadProgress(100);
      setDownloadStatus('done');
      setDownloadProgressText('Batch download complete!');
      
      const a = document.createElement('a');
      a.href = URL.createObjectURL(content);
      const startNum = targetChapters[targetChapters.length - 1].attributes.chapter || 'Start';
      const endNum = targetChapters[0].attributes.chapter || 'End';
      const name = `${selectedManga ? getMangaTitle(selectedManga) : 'Manga'} - Chapters ${startNum} to ${endNum}.zip`.replace(/[\\/:*?"<>|]/g, '_');
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (err: any) {
      console.error("Batch download error:", err);
      setDownloadStatus('error');
      setDownloadProgressText(err.message || 'Batch download failed');
    }
  };

  // Reader overlay active checks
  if (activeChapter) {
    const currentChapterIdx = activeReaderChapters.findIndex(ch => ch.id === activeChapter.id);
    const hasPrevChapter = currentChapterIdx < activeReaderChapters.length - 1; // older chapter (at higher index)
    const hasNextChapter = currentChapterIdx > 0; // newer chapter (at lower index)

    const goToPrevChapter = () => {
      if (hasPrevChapter) {
        if (readerScrollContainerRef.current) {
          readerScrollContainerRef.current.scrollTop = 0;
        }
        onChapterSelect(activeReaderChapters[currentChapterIdx + 1].id);
      }
    };

    const goToNextChapter = () => {
      if (hasNextChapter) {
        if (readerScrollContainerRef.current) {
          readerScrollContainerRef.current.scrollTop = 0;
        }
        onChapterSelect(activeReaderChapters[currentChapterIdx - 1].id);
      }
    };

    const getBgClass = () => {
      if (readerBg === 'gray') return 'bg-zinc-900 text-zinc-100';
      if (readerBg === 'darker') return 'bg-[#030303] text-zinc-100';
      if (readerBg === 'white') return 'bg-[#fafafa] text-zinc-900';
      if (readerBg === 'sepia') return 'bg-[#f4efe6] text-zinc-900';
      return 'bg-black text-zinc-100';
    };

    const getPageWidthClass = () => {
      if (pageSize === 'wide') return 'max-w-4xl';
      if (pageSize === 'full') return 'max-w-full px-4';
      return 'max-w-2xl';
    };

    const handleChapterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      onChapterSelect(e.target.value);
    };





    const handleReaderScroll = (e: React.UIEvent<HTMLDivElement>) => {
      const container = e.currentTarget;
      if (!container) return;

      const { scrollTop } = container;
      const currentScrollTop = scrollTop;
      const isAtTop = currentScrollTop < 20;
      const isScrollingUp = currentScrollTop < lastScrollTopRef.current;

      if (isAtTop || isScrollingUp) {
        setShowTopBar(true);
      } else {
        setShowTopBar(false);
      }

      lastScrollTopRef.current = currentScrollTop;
    };

    const SidebarContent = () => (
      <div className="w-full flex flex-col text-left p-5 space-y-4 select-none text-zinc-300">

        {/* You are reading summary */}
        <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 space-y-1">
          <span className="text-[10px] font-medium text-zinc-400 tracking-wide">You are reading</span>
          <h3 className="text-sm font-bold text-white line-clamp-2 flex items-center gap-1.5">
            {selectedManga ? getMangaTitle(selectedManga) : 'Loading...'}
            <Info
              size={14}
              className="text-zinc-500 hover:text-white cursor-pointer shrink-0"
              onClick={handleCloseReader}
              title="View Manga details"
            />
          </h3>
          <p className="text-[11px] text-zinc-400 font-normal flex items-center gap-1.5 pt-0.5">
            <Globe size={11} className="text-zinc-500" />
            <span>Language: {LANGUAGE_NAMES[selectedLanguage] || selectedLanguage}</span>
          </p>
        </div>

        {/* Theme & Canvas Appearance - PROMINENT AT TOP */}
        <div className="bg-white/5 border border-white/5 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">Reader Theme</span>
            <span className="text-[10px] text-zinc-400 font-medium capitalize">
              {readerBg === 'darker' ? 'OLED Black' : readerBg === 'sepia' ? 'Warm Paper' : readerBg === 'white' ? 'Clean White' : readerBg}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {([
              { id: 'white', label: 'White', bg: 'bg-[#fafafa]', border: 'border-zinc-300', text: 'text-zinc-900' },
              { id: 'sepia', label: 'Paper', bg: 'bg-[#f4efe6]', border: 'border-[#d6c7b2]', text: 'text-amber-950' },
              { id: 'gray', label: 'Gray', bg: 'bg-zinc-800', border: 'border-zinc-700', text: 'text-zinc-200' },
              { id: 'black', label: 'Dark', bg: 'bg-zinc-950', border: 'border-zinc-800', text: 'text-zinc-300' },
              { id: 'darker', label: 'OLED', bg: 'bg-black', border: 'border-zinc-900', text: 'text-white' },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={() => handleSetReaderBg(t.id)}
                className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95 border ${t.bg} ${t.text} ${readerBg === t.id ? 'ring-2 ring-white/80 shadow-md' : 'opacity-70 hover:opacity-100 border-white/10'}`}
              >
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Layout & Reading Mode */}
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3.5 space-y-3.5">
          <div className="flex items-center border-b border-white/[0.06] pb-2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Layout Settings</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-normal text-zinc-400">View Mode</span>
              <div className="flex items-center rounded-lg bg-white/5 p-0.5">
                <button
                  onClick={() => setReaderMode('strip')}
                  className={`px-2.5 py-1 rounded-md text-[10px] transition-all ${readerMode === 'strip' ? 'bg-white text-black font-semibold' : 'text-zinc-400 hover:text-white'}`}
                >
                  Strip
                </button>
                <button
                  onClick={() => setReaderMode('single')}
                  className={`px-2.5 py-1 rounded-md text-[10px] transition-all ${readerMode === 'single' ? 'bg-white text-black font-semibold' : 'text-zinc-400 hover:text-white'}`}
                >
                  Single
                </button>
                <button
                  onClick={() => {
                    setReaderMode('double');
                    if (activePageIdx > 0 && activePageIdx % 2 === 0) {
                      setActivePageIdx(activePageIdx - 1);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md text-[10px] transition-all ${readerMode === 'double' ? 'bg-white text-black font-semibold' : 'text-zinc-400 hover:text-white'}`}
                >
                  Book
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-normal text-zinc-400">Page Width</span>
              <div className="flex items-center rounded-lg bg-white/5 p-0.5">
                {(['normal', 'wide', 'full'] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setPageSize(sz)}
                    className={`px-2 py-1 rounded-md text-[9px] capitalize transition-all ${pageSize === sz ? 'bg-white text-black font-semibold' : 'text-zinc-400 hover:text-white'}`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-normal text-zinc-400 font-sans">Data Saver</span>
              <button
                onClick={() => setIsDataSaver(!isDataSaver)}
                className={`px-2.5 py-1 rounded-md text-[10px] transition-all ${isDataSaver ? 'bg-white text-black font-semibold' : 'bg-white/5 text-zinc-400 hover:text-white'}`}
              >
                {isDataSaver ? 'On' : 'Off'}
              </button>
            </div>

            {readerMode === 'strip' && (
              <div className="flex items-center justify-between">
                <span className="font-normal text-zinc-400">Autoscroll</span>
                <div className="flex items-center rounded-lg bg-white/5 p-0.5">
                  {([0, 1, 2, 3] as const).map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setAutoScrollSpeed(spd)}
                      className={`px-2 py-1 rounded-md text-[9px] transition-all ${autoScrollSpeed === spd ? 'bg-white text-black font-semibold' : 'text-zinc-400 hover:text-white'}`}
                    >
                      {spd === 0 ? 'Off' : spd === 1 ? 'Slow' : spd === 2 ? 'Med' : 'Fast'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation panel */}
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3.5 space-y-3">
          <div className="flex items-center border-b border-white/[0.06] pb-2">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Navigation</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-zinc-400 tracking-wide">Select Chapter</span>
              <span className="text-[10px] font-medium text-zinc-400">
                {currentChapterIdx !== -1 ? `${activeReaderChapters.length - currentChapterIdx} / ${activeReaderChapters.length}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={goToPrevChapter}
                disabled={!hasPrevChapter}
                className="p-2 rounded-lg bg-white/5 hover:bg-zinc-800 disabled:opacity-20 text-white transition-all active:scale-95 shrink-0"
                title="Older Chapter"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex-1 relative">
                <CustomSelect
                  value={activeChapter.id}
                  onChange={onChapterSelect}
                  options={sidebarChapterOptions}
                  className="px-2.5 py-2 hover:bg-zinc-900 font-medium text-xs border-white/5 rounded-lg border"
                  dropdownClassName="w-64 max-h-60"
                  menuAlign="left"
                />
              </div>

              <button
                onClick={goToNextChapter}
                disabled={!hasNextChapter}
                className="p-2 rounded-lg bg-white/5 hover:bg-zinc-800 disabled:opacity-20 text-white transition-all active:scale-95 shrink-0"
                title="Newer Chapter"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {(readerMode === 'single' || readerMode === 'double') && pages.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-medium text-zinc-400 tracking-wide">Select Page</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevPage}
                  disabled={activePageIdx === 0}
                  className="p-2 rounded-lg bg-white/5 hover:bg-zinc-800 disabled:opacity-20 text-white transition-all active:scale-95 shrink-0"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="flex-1 relative">
                  <CustomSelect
                    value={String(activePageIdx)}
                    onChange={(val) => setActivePageIdx(parseInt(val, 10))}
                    options={pageOptions}
                    className="px-2.5 py-2 hover:bg-zinc-900 font-normal text-xs border-white/5 rounded-lg border"
                    dropdownClassName="w-full max-h-60"
                    menuAlign="left"
                  />
                </div>

                <button
                  onClick={handleNextPage}
                  disabled={
                    readerMode === 'double'
                      ? activePageIdx >= pages.length - 1
                      : activePageIdx === pages.length - 1
                  }
                  className="p-2 rounded-lg bg-white/5 hover:bg-zinc-800 disabled:opacity-20 text-white transition-all active:scale-95 shrink-0"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Shortcuts */}
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 space-y-2">
          <div className="flex items-center border-b border-white/[0.06] pb-1.5">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Shortcuts</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[8px] font-mono text-zinc-300">↑/↓</span>
              <span>Scroll</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[8px] font-mono text-zinc-300">←/→</span>
              <span>Pages</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[8px] font-mono text-zinc-300">Esc</span>
              <span>Exit</span>
            </div>
            {readerMode === 'strip' && (
              <div className="flex items-center gap-1.5">
                <span className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[8px] font-mono text-zinc-300">A</span>
                <span>Autoscroll</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center pt-2 text-[9px] font-normal text-zinc-500 tracking-wider">
          MovieVerse Reader v2.0
        </div>
      </div>
    );

    const formatInfo = selectedManga ? getMangaFormat(selectedManga) : null;
    const isStitchedFormat = formatInfo?.label === 'Manhwa' || formatInfo?.label === 'Manhua';

    const HorizontalMenuBar = ({ isBottom = false }: { isBottom?: boolean }) => {
      const barClass = isBottom
        ? `fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-[150] transition-all duration-300 ${(showBottomBar && readerMode !== 'double') ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'
        } w-[calc(100vw-1rem)] sm:w-[92vw] max-w-5xl`
        : `fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-[150] transition-all duration-300 ${showTopBar && isMenuVisible ? 'translate-y-0 opacity-100' : '-translate-y-20 opacity-0 pointer-events-none'
        } w-[calc(100vw-1rem)] sm:w-[92vw] max-w-5xl`;

      return (
        <div
          className={`${barClass} bg-[#101013]/85 border border-white/[0.07] rounded-full px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-4 font-sans text-xs text-zinc-300 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-all select-none`}
        >
          {/* Left section: Manga Title & Back button */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-initial">
            {!isBottom && (
              <button
                onClick={handleCloseReader}
                className="p-1.5 text-zinc-400 hover:text-white rounded-full hover:bg-white/[0.08] transition-colors shrink-0"
                title="Back to Manga Details"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <span className="font-semibold text-white min-w-0 max-w-[130px] sm:max-w-[240px] truncate text-xs sm:text-sm tracking-tight">
              {selectedManga ? getMangaTitle(selectedManga) : 'Loading...'}
            </span>
          </div>

          {/* Center section: Chapter Selector */}
          <CustomSelect
            value={activeChapter.id}
            onChange={onChapterSelect}
            options={menuChapterOptions}
            className="px-3 py-1 sm:py-1.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.06] rounded-full font-medium text-[11px] sm:text-xs text-zinc-100 transition-colors"
            containerClassName="w-[92px] sm:w-52 shrink-0"
            dropdownClassName="w-48 sm:w-56 max-h-60"
            menuAlign="center"
          />

          {/* Right section: Navigation & Settings */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {/* PREV button */}
            <button
              onClick={goToPrevChapter}
              disabled={!hasPrevChapter}
              className="p-1.5 sm:p-2 text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 rounded-full transition-all active:scale-95 shrink-0"
              title="Previous Chapter"
            >
              <ChevronLeft size={15} />
            </button>

            {/* NEXT button */}
            <button
              onClick={goToNextChapter}
              disabled={!hasNextChapter}
              className="p-1.5 sm:p-2 text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 rounded-full transition-all active:scale-95 shrink-0"
              title="Next Chapter"
            >
              <ChevronRight size={15} />
            </button>

            {/* Download button */}
            <button
              onClick={() => setIsDownloadModalOpen(true)}
              className="p-1.5 sm:p-2 text-zinc-300 hover:text-white hover:bg-white/[0.08] rounded-full transition-all active:scale-95 shrink-0 flex items-center justify-center"
              title="Download Chapters"
            >
              <Download size={14} />
            </button>

            {/* Fullscreen button (Desktop) */}
            <button
              onClick={toggleFullscreen}
              className="hidden sm:flex p-2 text-zinc-300 hover:text-white hover:bg-white/[0.08] rounded-full transition-all active:scale-95 shrink-0"
              title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            >
              {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            </button>

            {/* Settings toggler (only at top) */}
            {!isBottom && (
              <button
                onClick={() => setIsReaderSettingsOpen(prev => !prev)}
                className={`p-1.5 sm:p-2 rounded-full transition-all active:scale-95 shrink-0 hover:bg-white/[0.08] ${isReaderSettingsOpen ? 'text-white bg-white/[0.12]' : 'text-zinc-300 hover:text-white'}`}
                title="Settings & Info"
              >
                <Settings size={14} />
              </button>
            )}
          </div>
        </div>
      );
    };

    return createPortal(
      <div className={`fixed inset-0 h-[100dvh] z-[120] ${getBgClass()} flex flex-col font-sans select-none overflow-x-hidden ${isReaderExiting ? 'ios-sheet-exit' : 'ios-sheet-enter'}`}>

        {/* Top Horizontal Floating Menu Bar */}
        <HorizontalMenuBar />

        {/* Main Reader Content Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">

          {/* Reader Body container */}
          <div
            ref={readerScrollContainerRef}
            onScroll={handleReaderScroll}
            className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pt-16 sm:pt-20 pb-4 px-2 sm:px-4 relative flex flex-col items-center justify-start"
          >
            {pagesLoading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-red-600" size={36} />
                <span className="text-xs text-zinc-400 font-medium tracking-wider">Streaming pages...</span>
              </div>
            ) : pages.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <AlertCircle size={40} className="text-red-500 animate-pulse" />
                <span className="text-xs text-zinc-400">Failed to stream pages for this chapter. Please retry.</span>
              </div>
            ) : readerMode === 'strip' ? (
              /* Long Strip Mode (Stacked scroll) */
              <div className={`${getPageWidthClass()} w-full flex flex-col ${isStitchedFormat ? 'gap-0 py-0' : 'gap-1 py-0'}`}>
                {pages.map((page, i) => {
                  const isGiga = readingSource === 'gigaviewer';
                  const url = typeof page === 'string' ? page : page.src;
                  const isPageLoaded = isGiga || !!loadedStripPages[i];
                  return (
                    <div key={i} className={`w-full relative overflow-hidden ${isPageLoaded ? 'min-h-0' : 'min-h-[55vh] flex items-center justify-center bg-zinc-950/40'} ${isStitchedFormat ? 'bg-transparent rounded-none' : 'bg-transparent rounded-none sm:rounded-md'}`}>
                      {!isPageLoaded && (
                        <Loader2 className="animate-spin text-zinc-600 absolute" size={24} />
                      )}
                      {isGiga ? (
                        <GigaViewerPage page={page} pageNum={i + 1} />
                      ) : (
                        <img
                          src={url}
                          alt={`Page ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className={`w-full h-auto block pointer-events-none transition-opacity duration-200 ${isPageLoaded ? 'opacity-100' : 'opacity-0'}`}
                          loading={i < 4 ? "eager" : "lazy"}
                          onLoad={() => setLoadedStripPages(prev => prev[i] ? prev : { ...prev, [i]: true })}
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (readingSource === 'mangadex') {
                              if (!target.src.includes('uploads.mangadex.org')) {
                                try {
                                  const parsedUrl = new URL(target.src);
                                  target.src = `https://uploads.mangadex.org${parsedUrl.pathname}`;
                                  return;
                                } catch (err) {
                                  console.error('Failed to resolve fallback URL:', err);
                                }
                              }
                            } else if (readingSource === 'mangapill' || readingSource === 'comick') {
                              const rawUrl = typeof page === 'string' ? page : (page.img || page.image || page.url || page.src);
                              if (rawUrl && target.src !== rawUrl) {
                                target.src = rawUrl;
                                return;
                              }
                            }
                            setLoadedStripPages(prev => prev[i] ? prev : { ...prev, [i]: true });
                          }}
                        />
                    )}
                    {!isStitchedFormat && (
                      <div className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md px-2.5 py-0.5 rounded text-[10px] text-zinc-300 select-none font-medium shadow-md">
                        {i + 1} / {pages.length}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* End of Chapter Navigation Card (only shown once pages have started loading into view) */}
              {(readingSource === 'gigaviewer' || loadedStripPages[0]) && (
              <div className="w-full mt-4 mb-4 p-6 sm:p-8 rounded-2xl bg-zinc-900/95 text-white border border-white/10 shadow-2xl backdrop-blur-md flex flex-col items-center text-center gap-4 select-none">
                <div className="flex items-center gap-2 text-zinc-400 text-xs font-semibold uppercase tracking-wider">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                  <span>End of Chapter {(activeChapter as any).attributes?.chapter || (activeChapter as any).chapter || ''}</span>
                </div>
                <h4 className="text-white font-bold text-base max-w-md">
                  {(activeChapter as any).attributes?.title || (activeChapter as any).title ? ((activeChapter as any).attributes?.title || (activeChapter as any).title) : `You've completed Chapter ${(activeChapter as any).attributes?.chapter || (activeChapter as any).chapter || ''}`}
                </h4>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                  {hasPrevChapter && (
                    <button
                      onClick={goToPrevChapter}
                      className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white text-xs font-medium border border-white/10 transition-all flex items-center gap-2 active:scale-95"
                    >
                      <ChevronLeft size={14} /> Previous Chapter
                    </button>
                  )}
                  {hasNextChapter ? (
                    <button
                      onClick={goToNextChapter}
                      className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-600/30 transition-all active:scale-95 flex items-center gap-2"
                    >
                      Next Chapter <ChevronRight size={14} />
                    </button>
                  ) : (
                    <div className="px-4 py-2.5 rounded-xl bg-white/5 text-zinc-400 text-xs font-medium border border-white/5">
                      You're on the latest chapter
                    </div>
                  )}
                  <button
                    onClick={handleCloseReader}
                    className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-all active:scale-95"
                  >
                    Back to Details
                  </button>
                </div>
              </div>
              )}
              </div>
            ) : readerMode === 'single' ? (
              /* Single Page Mode (Full-screen swipe on mobile, arrows on desktop) */
              <div
                className="flex-1 w-full flex flex-col justify-center items-center py-0 sm:py-2 h-full touch-pan-y"
                onTouchStart={(e) => {
                  touchStartXRef.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  if (touchStartXRef.current === null) return;
                  const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
                  touchStartXRef.current = null;
                  if (diffX < -40) {
                    handleNextPage();
                  } else if (diffX > 40) {
                    handlePrevPage();
                  }
                }}
              >
                <div className={`w-full ${getPageWidthClass()} flex items-center justify-center sm:justify-between gap-0 sm:gap-6 h-full`}>

                  <button
                    onClick={handlePrevPage}
                    disabled={activePageIdx === 0}
                    className="hidden sm:flex p-3 rounded-full bg-zinc-900/80 hover:bg-zinc-800 text-white disabled:opacity-10 disabled:pointer-events-none transition-all active:scale-90 shadow-lg border border-white/5 shrink-0"
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <div className="flex-1 w-full h-[calc(100dvh-5.25rem)] sm:h-auto sm:aspect-[3/4] sm:max-h-[86vh] md:max-h-[92vh] bg-transparent sm:bg-zinc-950/20 border-0 sm:border sm:border-white/5 rounded-none sm:rounded-2xl overflow-hidden flex items-center justify-center relative sm:shadow-2xl">
                    {readingSource === 'gigaviewer' ? (
                      <GigaViewerPage key={activePageIdx} page={pages[activePageIdx]} pageNum={activePageIdx + 1} className="max-h-full max-w-full object-contain pointer-events-none animate-fade-in duration-300" />
                    ) : (
                      <img
                        key={activePageIdx}
                        src={typeof pages[activePageIdx] === 'string' ? pages[activePageIdx] : pages[activePageIdx]?.src}
                        alt={`Page ${activePageIdx + 1}`}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full w-full h-full object-contain pointer-events-none animate-fade-in duration-300"
                        onError={(e) => {
                          if (readingSource !== 'mangadex') return;
                          const target = e.currentTarget;
                          if (!target.src.includes('uploads.mangadex.org')) {
                            try {
                              const parsedUrl = new URL(target.src);
                              target.src = `https://uploads.mangadex.org${parsedUrl.pathname}`;
                            } catch (err) {
                              console.error('Failed to resolve fallback URL:', err);
                            }
                          }
                        }}
                      />
                    )}

                    <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-md px-3.5 py-1 rounded-full text-xs text-white select-none font-medium shadow-xl">
                      {activePageIdx + 1} / {pages.length}
                    </div>
                  </div>

                  <button
                    onClick={handleNextPage}
                    disabled={activePageIdx === pages.length - 1}
                    className="hidden sm:flex p-3 rounded-full bg-zinc-900/80 hover:bg-zinc-800 text-white disabled:opacity-10 disabled:pointer-events-none transition-all active:scale-90 shadow-lg border border-white/5 shrink-0"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            ) : (
              /* Double Page Mode (Book style) */
              <div className="flex-1 w-full flex flex-col justify-center items-center py-4 h-full relative" style={{ perspective: '1500px' }}>
                <style dangerouslySetInnerHTML={{
                  __html: `
                  .manga-book-container {
                    display: flex;
                    position: relative;
                    width: 100%;
                    max-width: 1000px;
                    aspect-ratio: 4 / 3;
                    max-h: 68vh;
                    margin-top: 24px;
                    box-shadow: 0 30px 70px rgba(0, 0, 0, 0.85);
                    border-radius: 12px;
                    background: #111;
                    padding: 8px;
                    border: 4px solid #27272a;
                  }
                  .manga-book-page {
                    flex: 1;
                    height: 100%;
                    background: #09090b;
                    position: relative;
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.95);
                    transition: transform 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.5s ease;
                  }
                  .manga-book-page-left {
                    border-top-left-radius: 6px;
                    border-bottom-left-radius: 6px;
                    border-right: 1px solid rgba(255, 255, 255, 0.05);
                    transform-origin: right center;
                  }
                  .manga-book-page-right {
                    border-top-right-radius: 6px;
                    border-bottom-right-radius: 6px;
                    border-left: 1px solid rgba(255, 255, 255, 0.05);
                    transform-origin: left center;
                  }
                  .manga-book-spine {
                    position: absolute;
                    left: 50%;
                    top: 8px;
                    bottom: 8px;
                    width: 16px;
                    transform: translateX(-50%);
                    z-index: 40;
                    background: linear-gradient(90deg, 
                      rgba(0,0,0,0.5) 0%, 
                      rgba(0,0,0,0.85) 45%, 
                      rgba(0,0,0,0.95) 50%, 
                      rgba(0,0,0,0.85) 55%, 
                      rgba(0,0,0,0.5) 100%
                    );
                    box-shadow: 0 0 10px rgba(0,0,0,0.5);
                    pointer-events: none;
                  }
                  .manga-page-img {
                    max-width: 100%;
                    max-height: 100%;
                    object-fit: contain;
                    pointer-events: none;
                  }
                  /* 3D Paper fold transitions */
                  .flip-next-right {
                    transform: rotateY(-15deg) translateX(-10px) scale(0.98);
                    opacity: 0.85;
                  }
                  .flip-next-left {
                    transform: rotateY(15deg) translateX(10px) scale(0.98);
                    opacity: 0.85;
                  }
                  .flip-prev-right {
                    transform: rotateY(-15deg) translateX(-10px) scale(0.98);
                    opacity: 0.85;
                  }
                  .flip-prev-left {
                    transform: rotateY(15deg) translateX(10px) scale(0.98);
                    opacity: 0.85;
                  }
                  /* Crease shadow effect overlay */
                  .manga-page-gradient-left {
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(90deg, rgba(0,0,0,0) 80%, rgba(0,0,0,0.3) 100%);
                    pointer-events: none;
                    z-index: 10;
                  }
                  .manga-page-gradient-right {
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(-90deg, rgba(0,0,0,0) 80%, rgba(0,0,0,0.3) 100%);
                    pointer-events: none;
                    z-index: 10;
                  }
                  /* Swipe lighting flare simulating page movement */
                  .sweep-shadow {
                    position: absolute;
                    top: 0;
                    bottom: 0;
                    width: 50%;
                    z-index: 50;
                    background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.03) 40%, rgba(0,0,0,0.4) 50%, rgba(0,0,0,0.65) 60%, rgba(0,0,0,0) 100%);
                    pointer-events: none;
                    transform: translateX(100%);
                  }
                  .sweep-shadow-active-next {
                    animation: sweepAnimationNext 0.6s ease-in-out forwards;
                  }
                  .sweep-shadow-active-prev {
                    animation: sweepAnimationPrev 0.6s ease-in-out forwards;
                  }
                  @keyframes sweepAnimationNext {
                    0% { transform: translateX(100%); }
                    100% { transform: translateX(-100%); }
                  }
                  @keyframes sweepAnimationPrev {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(100%); }
                  }
                ` }} />

                <div className="w-full max-w-5xl flex items-center justify-between gap-4 h-full">
                  {/* Left Nav Button */}
                  <button
                    onClick={handlePrevPage}
                    disabled={activePageIdx === 0}
                    className="p-3.5 rounded-full bg-zinc-900/95 hover:bg-zinc-800 text-white disabled:opacity-5 disabled:pointer-events-none transition-all active:scale-90 shadow-2xl border border-white/10 shrink-0 z-50 hover:scale-105"
                  >
                    <ChevronLeft size={22} />
                  </button>

                  {/* 3D Book Frame */}
                  <div className="flex-1 flex justify-center items-center relative py-2">
                    <div className="manga-book-container">
                      {/* Sweep Shadow Effect */}
                      {isFlipping && (
                        <div
                          className={`sweep-shadow ${flipDirection === 'next'
                              ? 'sweep-shadow-active-next'
                              : 'sweep-shadow-active-prev'
                            }`}
                        />
                      )}

                      {/* Middle Spine crease */}
                      <div className="manga-book-spine" />

                      {/* Left Page (higher index, i.e., activePageIdx + 1 for manga RTL) */}
                      {activePageIdx === 0 ? (
                        /* Leather inside cover for page 0 spread */
                        <div className="manga-book-page manga-book-page-left bg-zinc-950/95 shadow-inner">
                          <div className="flex flex-col items-center gap-3 select-none opacity-40">
                            <BookOpen size={48} className="text-zinc-600" />
                            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">MovieVerse Book Mode</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`manga-book-page manga-book-page-left ${isFlipping && flipDirection === 'next' ? 'flip-next-left' : isFlipping && flipDirection === 'prev' ? 'flip-prev-left' : ''
                            }`}
                        >
                          <div className="manga-page-gradient-left" />
                          {activePageIdx + 1 < pages.length ? (
                            readingSource === 'gigaviewer' ? (
                              <GigaViewerPage page={pages[activePageIdx + 1]} pageNum={activePageIdx + 2} className="manga-page-img" />
                            ) : (
                              <img
                                src={pages[activePageIdx + 1]}
                                alt={`Page ${activePageIdx + 2}`}
                                referrerPolicy="no-referrer"
                                className="manga-page-img"
                                onError={(e) => {
                                  if (readingSource !== 'mangadex') return;
                                  const target = e.currentTarget;
                                  if (!target.src.includes('uploads.mangadex.org')) {
                                    try {
                                      const parsedUrl = new URL(target.src);
                                      target.src = `https://uploads.mangadex.org${parsedUrl.pathname}`;
                                    } catch (err) {
                                      console.error('Failed to resolve fallback URL:', err);
                                    }
                                  }
                                }}
                              />
                            )
                          ) : (
                            <div className="flex flex-col items-center gap-2 select-none opacity-20">
                              <BookOpen size={36} className="text-zinc-700" />
                              <span className="text-[10px] font-semibold text-zinc-600 tracking-wider">End of Chapter</span>
                            </div>
                          )}
                          <div className="absolute bottom-4 left-4 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] text-zinc-400 font-semibold border border-white/5 shadow-md">
                            {activePageIdx + 2} / {pages.length}
                          </div>
                        </div>
                      )}

                      {/* Right Page (lower index, activePageIdx) */}
                      <div
                        className={`manga-book-page manga-book-page-right ${isFlipping && flipDirection === 'next' ? 'flip-next-right' : isFlipping && flipDirection === 'prev' ? 'flip-prev-right' : ''
                          }`}
                      >
                        <div className="manga-page-gradient-right" />
                        {readingSource === 'gigaviewer' ? (
                          <GigaViewerPage page={pages[activePageIdx]} pageNum={activePageIdx + 1} className="manga-page-img" />
                        ) : (
                          <img
                            src={pages[activePageIdx]}
                            alt={`Page ${activePageIdx + 1}`}
                            referrerPolicy="no-referrer"
                            className="manga-page-img"
                            onError={(e) => {
                              if (readingSource !== 'mangadex') return;
                              const target = e.currentTarget;
                              if (!target.src.includes('uploads.mangadex.org')) {
                                try {
                                  const parsedUrl = new URL(target.src);
                                  target.src = `https://uploads.mangadex.org${parsedUrl.pathname}`;
                                } catch (err) {
                                  console.error('Failed to resolve fallback URL:', err);
                                }
                              }
                            }}
                          />
                        )}
                        <div className="absolute bottom-4 right-4 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] text-zinc-400 font-semibold border border-white/5 shadow-md">
                          {activePageIdx + 1} / {pages.length}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Nav Button */}
                  <button
                    onClick={handleNextPage}
                    disabled={activePageIdx >= pages.length - 1}
                    className="p-3.5 rounded-full bg-zinc-900/95 hover:bg-zinc-800 text-white disabled:opacity-5 disabled:pointer-events-none transition-all active:scale-90 shadow-2xl border border-white/10 shrink-0 z-50 hover:scale-105"
                  >
                    <ChevronRight size={22} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Slide-out Settings Drawer (Desktop + Mobile Overlay) */}
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-all duration-300 ease-in-out z-[250]"
          style={{
            opacity: isReaderSettingsOpen ? 1 : 0,
            visibility: isReaderSettingsOpen ? 'visible' : 'hidden',
            pointerEvents: isReaderSettingsOpen ? 'auto' : 'none'
          }}
        >
          {/* Click outside to close */}
          <div className="absolute inset-0" onClick={() => setIsReaderSettingsOpen(false)} />
          <div
            className="absolute right-0 top-0 bottom-0 w-88 sm:w-96 max-w-[90vw] border-l border-white/10 flex flex-col shadow-2xl transition-transform duration-300 ease-out z-[260]"
            style={{
              backgroundColor: '#0c0c0e',
              transform: isReaderSettingsOpen ? 'translateX(0)' : 'translateX(100%)'
            }}
          >
            <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between bg-zinc-950/90 backdrop-blur-md shrink-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-white">Reader Settings</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                  title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                >
                  {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                </button>
                <button
                  onClick={() => setIsReaderSettingsOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                  title="Close Settings"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {SidebarContent()}
            </div>
          </div>
        </div>

        {/* Download Modal Overlay — Full or Shrunk */}
        {isDownloadModalOpen && !isDownloadShrunk && (
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-md animate-fade-in"
            onClick={() => {
              if (downloadStatus === 'idle' || downloadStatus === 'done' || downloadStatus === 'error') {
                setIsDownloadModalOpen(false);
                setDownloadStatus('idle');
                setDownloadProgress(0);
                setDownloadProgressText('');
              }
            }}
          >
            <div
              className="bg-[#0e0e10] border border-white/10 rounded-2xl w-[420px] max-w-[92vw] shadow-2xl overflow-hidden font-sans animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-red-600/15 flex items-center justify-center">
                    <Download size={16} className="text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Download Manga</h3>
                    <p className="text-[10px] text-zinc-500 font-medium">Save chapters as ZIP files</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {/* Shrink button — only visible during active download */}
                  {downloadStatus !== 'idle' && downloadStatus !== 'done' && downloadStatus !== 'error' && (
                    <button
                      onClick={() => setIsDownloadShrunk(true)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                      title="Minimize to corner"
                    >
                      <Minimize size={14} />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (downloadStatus === 'fetching' || downloadStatus === 'downloading' || downloadStatus === 'zipping') {
                        downloadCancelRef.cancel = true;
                      }
                      setIsDownloadModalOpen(false);
                      setIsDownloadShrunk(false);
                      setDownloadStatus('idle');
                      setDownloadProgress(0);
                      setDownloadProgressText('');
                    }}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              {downloadStatus === 'idle' ? (
                <div className="p-5 space-y-4">
                  {/* Download Current Chapter */}
                  <button
                    onClick={() => {
                      const chNum = activeChapter?.attributes?.chapter || 'Oneshot';
                      const chTitle = activeChapter?.attributes?.title;
                      const label = `Chapter ${chNum}${chTitle ? ` - ${chTitle}` : ''}`;
                      handleDownloadChapter(activeChapter!.id, label);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 hover:border-white/10 rounded-xl transition-all group active:scale-[0.98]"
                  >
                    <div className="w-9 h-9 rounded-lg bg-red-600/10 group-hover:bg-red-600/20 flex items-center justify-center transition-colors shrink-0">
                      <FileText size={16} className="text-red-500" />
                    </div>
                    <div className="text-left flex-1 min-w-0">
                      <span className="text-xs font-semibold text-white block">Download Current Chapter</span>
                      <span className="text-[10px] text-zinc-500 block truncate">
                        Chapter {activeChapter?.attributes?.chapter || 'Oneshot'}
                        {activeChapter?.attributes?.title ? ` — ${activeChapter.attributes.title}` : ''}
                      </span>
                    </div>
                    <Download size={14} className="text-zinc-500 group-hover:text-red-500 transition-colors shrink-0" />
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-white/5" />
                    <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-widest">or</span>
                    <div className="flex-1 h-px bg-white/5" />
                  </div>

                  {/* Batch Download */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="w-1 h-3 bg-red-600 rounded-full" />
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Batch Download</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[10px] text-zinc-500 font-medium">From Chapter</span>
                        <CustomSelect
                          value={downloadBatchStart}
                          onChange={(val) => setDownloadBatchStart(val)}
                          options={downloadBatchOptions}
                          className="px-2.5 py-2 hover:bg-zinc-900 font-medium text-xs border-white/5 rounded-lg border"
                          dropdownClassName="w-56 max-h-52"
                          menuAlign="left"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-[10px] text-zinc-500 font-medium">To Chapter</span>
                        <CustomSelect
                          value={downloadBatchEnd}
                          onChange={(val) => setDownloadBatchEnd(val)}
                          options={downloadBatchOptions}
                          className="px-2.5 py-2 hover:bg-zinc-900 font-medium text-xs border-white/5 rounded-lg border"
                          dropdownClassName="w-56 max-h-52"
                          menuAlign="right"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => handleDownloadBatch(downloadBatchStart, downloadBatchEnd)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-xs tracking-wide transition-all active:scale-[0.98] shadow-lg shadow-red-600/20"
                    >
                      <Download size={14} />
                      Download Batch
                    </button>
                  </div>
                </div>
              ) : (
                /* Progress View */
                <div className="p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    {downloadStatus === 'done' ? (
                      <div className="w-10 h-10 rounded-xl bg-green-600/15 flex items-center justify-center shrink-0">
                        <Check size={20} className="text-green-500" />
                      </div>
                    ) : downloadStatus === 'error' ? (
                      <div className="w-10 h-10 rounded-xl bg-red-600/15 flex items-center justify-center shrink-0">
                        <AlertCircle size={20} className="text-red-500" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-blue-600/15 flex items-center justify-center shrink-0">
                        <Loader2 size={20} className="text-blue-400 animate-spin" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white">
                        {downloadStatus === 'fetching' ? 'Preparing...' :
                         downloadStatus === 'downloading' ? 'Downloading...' :
                         downloadStatus === 'zipping' ? 'Compressing...' :
                         downloadStatus === 'done' ? 'Complete!' :
                         'Error'}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate">{downloadProgressText}</p>
                    </div>
                    <span className="text-sm font-bold text-white tabular-nums shrink-0">{downloadProgress}%</span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ease-out ${
                        downloadStatus === 'done' ? 'bg-green-500' :
                        downloadStatus === 'error' ? 'bg-red-500' :
                        'bg-gradient-to-r from-blue-500 to-red-500'
                      }`}
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2">
                    {(downloadStatus === 'done' || downloadStatus === 'error') ? (
                      <button
                        onClick={() => {
                          setDownloadStatus('idle');
                          setDownloadProgress(0);
                          setDownloadProgressText('');
                        }}
                        className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/5 text-white rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                      >
                        {downloadStatus === 'error' ? 'Try Again' : 'Download More'}
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => setIsDownloadShrunk(true)}
                          className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/5 text-white rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                        >
                          Continue Reading
                        </button>
                        <button
                          onClick={() => {
                            downloadCancelRef.cancel = true;
                            setDownloadStatus('idle');
                            setDownloadProgress(0);
                            setDownloadProgressText('');
                          }}
                          className="px-4 py-2 bg-red-600/10 hover:bg-red-600/20 border border-red-500/20 text-red-400 rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {downloadStatus === 'done' && (
                      <button
                        onClick={() => {
                          setIsDownloadModalOpen(false);
                          setIsDownloadShrunk(false);
                          setDownloadStatus('idle');
                          setDownloadProgress(0);
                          setDownloadProgressText('');
                        }}
                        className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-xl text-xs font-bold transition-all active:scale-[0.98]"
                      >
                        Done
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shrunk Download Pill — floating in bottom-left corner */}
        {isDownloadModalOpen && isDownloadShrunk && (
          <div
            className="fixed bottom-6 left-6 z-[200] animate-fade-in"
            onClick={() => setIsDownloadShrunk(false)}
          >
            <div className="bg-[#0e0e10]/95 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-3 flex items-center gap-3 cursor-pointer hover:border-white/20 transition-all shadow-2xl shadow-black/50 group select-none min-w-[220px]">
              {/* Status icon */}
              {downloadStatus === 'done' ? (
                <div className="w-8 h-8 rounded-lg bg-green-600/15 flex items-center justify-center shrink-0">
                  <Check size={16} className="text-green-500" />
                </div>
              ) : downloadStatus === 'error' ? (
                <div className="w-8 h-8 rounded-lg bg-red-600/15 flex items-center justify-center shrink-0">
                  <AlertCircle size={16} className="text-red-500" />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-blue-600/15 flex items-center justify-center shrink-0 relative">
                  <Loader2 size={16} className="text-blue-400 animate-spin" />
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-white truncate">
                  {downloadStatus === 'done' ? 'Download Complete' :
                   downloadStatus === 'error' ? 'Download Failed' :
                   'Downloading...'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  {/* Mini progress bar */}
                  <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        downloadStatus === 'done' ? 'bg-green-500' :
                        downloadStatus === 'error' ? 'bg-red-500' :
                        'bg-gradient-to-r from-blue-500 to-red-500'
                      }`}
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-zinc-400 tabular-nums shrink-0">{downloadProgress}%</span>
                </div>
              </div>

              {/* Expand hint */}
              <Maximize size={12} className="text-zinc-600 group-hover:text-zinc-400 transition-colors shrink-0" />
            </div>
          </div>
        )}
      </div>,
      document.body
    );
  }

  // Manga Details Skeleton (matches new single-part hero + full-width tabs layout)
  if (selectedMangaId && !selectedManga) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white pb-20 animate-pulse font-sans">
        {/* Hero Banner Skeleton */}
        <div className="relative w-full min-h-[460px] sm:min-h-[500px] md:h-[70vh] shrink-0 bg-white/[0.03] overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent" />
          <div className="absolute bottom-0 left-0 w-full max-w-7xl inset-x-0 mx-auto px-4 sm:px-8 md:px-10 pb-5 sm:pb-10 pt-12 flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-8">
            {/* Poster Skeleton */}
            <div className="w-28 sm:w-44 md:w-52 lg:w-56 shrink-0 aspect-[2/3] rounded-2xl bg-white/[0.08] border border-white/10" />

            {/* Right Info Stack Skeleton */}
            <div className="flex-1 flex flex-col items-center sm:items-start justify-end gap-2.5 sm:gap-3.5 w-full">
              <div className="h-3.5 w-36 bg-white/10 rounded-full" />
              <div className="h-8 sm:h-12 w-56 sm:w-80 bg-white/10 rounded-xl" />
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-6 sm:gap-x-8 gap-y-2 py-1">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex flex-col items-center sm:items-start gap-1.5">
                    <div className="h-2.5 w-12 bg-white/10 rounded" />
                    <div className="h-3.5 w-20 bg-white/10 rounded" />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <div className="h-7 w-14 bg-white/10 rounded-lg" />
                <div className="h-7 w-14 bg-white/10 rounded-lg" />
                <div className="h-7 w-16 bg-white/10 rounded-lg" />
              </div>
              <div className="pt-1">
                <div className="h-10 w-36 bg-white/15 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Tabs & Chapters Skeleton */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 md:px-10 pt-4 space-y-6">
          <div className="flex items-center gap-6 border-b border-white/[0.08] pb-3 overflow-hidden">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-4 w-16 sm:w-20 bg-white/10 rounded shrink-0" />
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 flex-1 sm:w-64 bg-white/[0.06] rounded-lg" />
              <div className="h-9 w-24 bg-white/[0.06] rounded-lg shrink-0" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-6 w-24 bg-white/[0.05] rounded-full" />
              <div className="h-9 w-40 bg-white/[0.06] rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-white/[0.04] border border-white/[0.06]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <MangaPageSkeleton />;
  }

  // Single-Part Clean Hero + Full-Width Tabs Details Screen
  if (selectedManga) {
    const authors = selectedManga.relationships?.filter(r => r.type === 'author') || [];
    const artists = selectedManga.relationships?.filter(r => r.type === 'artist') || [];

    return (
      <div className={`min-h-screen bg-[#0a0a0a] text-white pb-20 relative select-none font-sans ${isDetailsExiting ? 'animate-fade-out' : 'animate-fade-in'}`}>

        {/* Compact Hero Media Banner */}
        <div className="relative w-full min-h-[340px] sm:min-h-[380px] md:min-h-[400px] flex flex-col justify-end shrink-0 bg-[#030303] overflow-hidden">
          <div className="absolute inset-0 w-full h-full overflow-hidden">
            <img
              src={(selectedManga as any)?.bannerImage || getMangaCover(selectedManga)}
              alt={getMangaTitle(selectedManga)}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-35 blur-[2px] scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/75 to-black/35" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a]/90 via-[#0a0a0a]/45 to-transparent" />
          </div>

          <button
            onClick={handleCloseDetails}
            className="absolute top-5 sm:top-6 left-4 sm:left-6 md:left-8 z-30 w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-xl flex items-center justify-center text-white/85 hover:text-white transition-all duration-200 active:scale-90 shadow-lg cursor-pointer group"
            title="Back to Manga"
          >
            <ArrowLeft size={18} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
          </button>

          {/* Hero Content: Poster on Left, Details on Right */}
          <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-8 md:px-10 pt-16 sm:pt-20 md:pt-24 pb-6 sm:pb-8 flex flex-col sm:flex-row items-center sm:items-end gap-4 sm:gap-7 z-20">
            {/* Poster Image Card */}
            <div className="w-28 sm:w-36 md:w-40 lg:w-44 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl bg-white/[0.05]">
              <img
                src={getMangaCover(selectedManga)}
                alt={getMangaTitle(selectedManga)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Right Info Stack */}
            <div className="flex-1 flex flex-col items-center sm:items-start justify-end gap-2 sm:gap-2.5 min-w-0 text-center sm:text-left">
              {/* 1. Subtitle metadata line */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm text-white/55 font-medium">
                <span>{getMangaFormat(selectedManga).label}</span>
                {selectedManga.attributes.year && (
                  <>
                    <span className="text-white/25">•</span>
                    <span>{selectedManga.attributes.year}</span>
                  </>
                )}
                {selectedManga.attributes.status && (
                  <>
                    <span className="text-white/25">•</span>
                    <span className="capitalize">{selectedManga.attributes.status}</span>
                  </>
                )}
              </div>

              {/* 2. Bold Clean Title */}
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight">
                {getMangaTitle(selectedManga)}
              </h1>

              {/* 3. Spec Grid: Author | Artist | Demographic | Serialization */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-6 sm:gap-x-8 gap-y-2 py-1 text-left">
                {authors.length > 0 && (
                  <div className="flex flex-col items-center sm:items-start">
                    <span className="text-[11px] text-zinc-400 font-normal">Author</span>
                    <div className="flex flex-wrap gap-1.5">
                      {authors.slice(0, 2).map((r, i) => {
                        const authorName = r.attributes?.name;
                        if (!authorName) return null;
                        return (
                          <button
                            key={r.id}
                            onClick={() => handleStaffSearchAndSelect(authorName)}
                            className="text-xs sm:text-sm font-semibold text-white hover:text-zinc-300 transition-colors tracking-tight"
                          >
                            {authorName}{i < Math.min(authors.length, 2) - 1 ? ',' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {artists.length > 0 && (
                  <div className="flex flex-col items-center sm:items-start">
                    <span className="text-[11px] text-zinc-400 font-normal">Artist</span>
                    <div className="flex flex-wrap gap-1.5">
                      {artists.slice(0, 2).map((r, i) => {
                        const artistName = r.attributes?.name;
                        if (!artistName) return null;
                        return (
                          <button
                            key={r.id}
                            onClick={() => handleStaffSearchAndSelect(artistName)}
                            className="text-xs sm:text-sm font-semibold text-white hover:text-zinc-300 transition-colors tracking-tight"
                          >
                            {artistName}{i < Math.min(artists.length, 2) - 1 ? ',' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="flex flex-col items-center sm:items-start">
                  <span className="text-[11px] text-zinc-400 font-normal">Demographic</span>
                  <span className="text-xs sm:text-sm font-semibold text-white tracking-tight capitalize">
                    {selectedManga.attributes.publicationDemographic || 'General'}
                  </span>
                </div>
                {magazine && magazine !== 'Unknown' && (
                  <div className="hidden sm:flex flex-col items-start">
                    <span className="text-[11px] text-zinc-400 font-normal">Serialization</span>
                    <span className="text-xs sm:text-sm font-semibold text-white tracking-tight">{magazine}</span>
                  </div>
                )}
              </div>

              {/* 4. Sleek Badges Row */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-2.5 pt-0.5">
                {ratingScore && (
                  <div className="h-7 inline-flex items-center gap-1.5 px-3 rounded-full bg-white/[0.08] text-xs font-semibold text-white leading-none backdrop-blur-md">
                    <span className="text-yellow-400">★</span>
                    <span>{ratingScore}</span>
                  </div>
                )}
                {selectedManga.attributes.contentRating && (
                  <span className="h-7 inline-flex items-center px-3 rounded-full bg-white/[0.08] text-xs font-semibold text-white/85 capitalize leading-none backdrop-blur-md">
                    {selectedManga.attributes.contentRating}
                  </span>
                )}
                <span className="h-7 inline-flex items-center gap-1.5 px-3 rounded-full bg-white/[0.08] text-xs font-medium text-white/80 leading-none backdrop-blur-md">
                  <Users size={12} className="text-white/55" />
                  <span>{formatFollowers(selectedManga.attributes.relevance || 0)}</span>
                </span>
              </div>

              {/* 5. Primary Action Buttons */}
              {chapters.length > 0 && (
                <div className="flex items-center justify-center sm:justify-start gap-3 pt-1">
                  <button
                    onClick={() => onChapterSelect(chapters[0].id)}
                    className="px-6 py-2.5 bg-white hover:bg-white/90 text-black font-bold rounded-full flex items-center justify-center gap-2 transition-all shadow-md hover:scale-[1.02] active:scale-95 text-xs sm:text-sm cursor-pointer"
                  >
                    <BookOpen size={16} /> First Chapter
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Single Clean Full-Width Body */}
        <div className="max-w-7xl mx-auto px-4 sm:px-8 md:px-10 pt-4 text-left">
          {/* Liquid-Glass Sliding Pill Tabs */}
          <div className="mb-6 overflow-x-auto hide-scrollbar select-none">
            <div
              ref={mangaDetailsTabPill.containerRef}
              className="relative inline-flex items-center gap-1 p-1 rounded-full liquid-glass-pill"
            >
              <div
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-0 rounded-full liquid-glass-active pointer-events-none ${mangaDetailsTabPill.indicatorClass}`}
                style={mangaDetailsTabPill.indicatorStyle}
              />
              {[
                { id: 'chapters' as const, label: 'Chapters' },
                { id: 'overview' as const, label: 'Overview' },
                { id: 'relations' as const, label: 'Related Works' },
                { id: 'recommendations' as const, label: 'More Like This' },
                { id: 'characters' as const, label: 'Characters' },
                { id: 'staff' as const, label: 'Staff' },
                { id: 'reviews' as const, label: 'Reviews' },
                { id: 'social' as const, label: 'Social' },
              ].map((tab) => {
                const active = detailsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    ref={mangaDetailsTabPill.registerItem(tab.id)}
                    onClick={() => setDetailsTab(tab.id)}
                    className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                      active ? 'text-white' : 'text-white/55 hover:text-white/85'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overview Tab (Synopsis, Airing Countdown, Genres & Themes, Studios, External Links) */}
          {detailsTab === 'overview' && (
            <div className="space-y-8 animate-in fade-in duration-300">
              {nextAiringEpisodeData && (
                <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-left">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-red-400 font-medium text-xs tracking-wider uppercase">
                      <Calendar size={14} className="animate-pulse" />
                      <span>Anime Adaptation Airing</span>
                    </div>
                    <h4 className="text-base font-semibold text-white leading-tight">
                      Episode {nextAiringEpisodeData.episode} Countdown
                    </h4>
                    <p className="text-xs text-zinc-400">
                      Airs on {new Date(nextAiringEpisodeData.airingAt * 1000).toLocaleString(undefined, { weekday: 'long', hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                  <div className="bg-white/[0.04] border border-white/[0.08] px-5 py-3 rounded-xl text-left sm:text-right font-sans shrink-0 w-full sm:w-auto">
                    <span className="text-[10px] font-medium text-zinc-400 uppercase block tracking-wider mb-0.5">Airing In</span>
                    <span className="text-base font-bold text-white font-mono">
                      {Math.floor(nextAiringEpisodeData.timeUntilAiring / 86400)}d {Math.floor((nextAiringEpisodeData.timeUntilAiring % 86400) / 3600)}h {Math.floor((nextAiringEpisodeData.timeUntilAiring % 3600) / 60)}m
                    </span>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-lg font-bold text-white mb-3">Synopsis</h3>
                <p className="text-zinc-300 leading-relaxed text-sm sm:text-base font-normal max-w-4xl">
                  {cleanDescription(selectedManga.attributes.description?.en || null)}
                </p>
              </div>

              {selectedManga.attributes.tags && selectedManga.attributes.tags.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-white mb-3">Genres & Themes</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedManga.attributes.tags.map((t: any) => (
                      <span
                        key={t.id}
                        className="px-3 py-1 rounded-lg text-xs font-normal bg-white/[0.03] border border-white/[0.06] text-zinc-300"
                      >
                        {t.attributes.name.en}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {mangaStudios.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-white mb-3">Animation Studio</h3>
                  <div className="flex flex-wrap gap-2">
                    {mangaStudios.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => onStudioClick ? onStudioClick(st.id, st.name, true) : setSelectedStudioId(st.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.1] text-white transition-all"
                      >
                        {st.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {externalLinks.length > 0 && (
                <div>
                  <h3 className="text-lg font-bold text-white mb-3">Official & Database Links</h3>
                  <div className="flex flex-wrap gap-2">
                    {externalLinks.map((link) => (
                      <a
                        key={link.name}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-1.5 rounded-full text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white transition-all flex items-center gap-2 active:scale-95"
                      >
                        <Globe size={13} className="text-white/55" /> {link.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab Contents */}
            {detailsTab === 'chapters' && (
              <div className="space-y-4">
                {/* Search & Sort Panel */}
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-transparent border-none p-0">
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative flex-1 min-w-0 sm:w-64 sm:flex-none">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={14} />
                      <input
                        type="text"
                        placeholder="Search chapter..."
                        value={chapterFilter}
                        onChange={(e) => setChapterFilter(e.target.value)}
                        className="w-full bg-white/[0.06] hover:bg-white/[0.08] focus:bg-white/[0.1] text-xs text-white rounded-full pl-9 pr-4 py-2 focus:outline-none transition-all placeholder-white/40 font-medium"
                      />
                    </div>

                    <button
                      onClick={() => setChapterSort(prev => prev === 'asc' ? 'desc' : 'asc')}
                      className="shrink-0 px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-xs font-semibold text-white/85 hover:text-white transition-all active:scale-95 whitespace-nowrap cursor-pointer"
                    >
                      {chapterSort === 'asc' ? 'Oldest First' : 'Newest First'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    {/* Native (Japanese) GigaViewer Switch Toggle */}
                    <div className="flex items-center gap-2 bg-transparent border-none px-0 py-1.5 shrink-0">
                      <span className="text-[10px] font-medium text-white/55">Raw (日本語)</span>
                      <button
                        onClick={() => setUseNativeGigaViewer(prev => !prev)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${useNativeGigaViewer ? 'bg-white/40' : 'bg-white/[0.12]'}`}
                      >
                        <span
                           className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${useNativeGigaViewer ? 'translate-x-4' : 'translate-x-0'}`}
                        />
                      </button>
                    </div>

                    {/* Source / Host Selector */}
                    {useNativeGigaViewer ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-medium text-white/45">Host</span>
                        <CustomSelect
                          value={gigaViewerHost}
                          onChange={setGigaViewerHost}
                          options={[
                            { value: 'shonenjumpplus.com', label: 'Shonen Jump+' },
                            { value: 'comic-days.com', label: 'Comic Days' },
                            { value: 'kuragebunch.com', label: 'Kurage Bunch' },
                            { value: 'tonarinoyj.jp', label: 'となりのヤングジャンプ' },
                            { value: 'www.sunday-webry.com', label: 'Sunday Webry' },
                            { value: 'comic-walker.com', label: 'KadoComi (ComicWalker)' },
                            { value: 'weloma.art', label: 'WeLoMa (weloma.art)' }
                          ]}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-full shrink-0 w-full"
                          containerClassName="w-44"
                          dropdownClassName="w-44 max-h-60"
                          menuAlign="right"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-medium text-white/45">Source</span>
                        <CustomSelect
                          value={readingSource}
                          onChange={setReadingSource}
                          options={sourceOptions}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-full shrink-0 w-full"
                          containerClassName="w-44"
                          dropdownClassName="w-44 max-h-60"
                          menuAlign="right"
                        />
                      </div>
                    )}

                    {/* Language Picker */}
                    {!useNativeGigaViewer && readingSource === 'mangadex' && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-medium text-white/45">Language</span>
                        <CustomSelect
                          value={selectedLanguage}
                          onChange={setSelectedLanguage}
                          options={languageOptions}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-full shrink-0 w-full"
                          containerClassName="w-36"
                          dropdownClassName="w-36 max-h-60"
                          menuAlign="right"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* GigaViewer Mapping Fallback UI */}
                {useNativeGigaViewer && isResolvingGigaViewer && (
                  <div className="flex flex-col items-center justify-center py-8 gap-2 bg-[#0c0c0e]/50 border border-white/5 rounded-xl">
                    <Loader2 className="animate-spin text-red-500" size={20} />
                    <span className="text-[10px] text-zinc-500 font-medium">Resolving GigaViewer mapping...</span>
                  </div>
                )}

                {useNativeGigaViewer && !isResolvingGigaViewer && !resolvedGigaViewerUrl && !pastedGigaViewerUrl && (
                  <div className="bg-[#0c0c0e]/50 border border-white/5 rounded-xl p-5 text-center space-y-3">
                    <AlertCircle className="text-zinc-500 mx-auto" size={24} />
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-white">Could not find official Japanese source automatically</h4>
                      <p className="text-[10px] text-zinc-500">Please paste a GigaViewer chapter/episode URL directly below to read.</p>
                    </div>
                    <div className="flex gap-2 max-w-md mx-auto">
                      <input
                        type="text"
                        placeholder="e.g., https://shonenjumpplus.com/episode/..."
                        value={pastedGigaViewerUrl}
                        onChange={(e) => setPastedGigaViewerUrl(e.target.value)}
                        className="flex-1 bg-black text-xs text-white border border-white/5 hover:border-white/10 focus:border-red-600 rounded-lg px-3 py-1.5 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Chapters List */}
                {readingSource !== 'mangadex' && mangapillError && !isAutoResolving ? (
                  <div className="flex flex-col items-center justify-center py-16 text-zinc-500 gap-2">
                    <AlertCircle size={28} className="text-red-500/80 mb-1" />
                    <span className="text-xs font-medium">{mangapillError}</span>
                    <button
                      onClick={() => selectedManga && resolveMangaPill(selectedManga, readingSource)}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-white/20 text-[10px] font-bold text-white transition-all flex items-center gap-2"
                    >
                      <RefreshCcw size={11} /> Retry
                    </button>
                  </div>
                ) : (chaptersLoading || (readingSource !== 'mangadex' && mangapillLoading) || isAutoResolving) ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-2">
                    <Loader2 className="animate-spin text-red-500" size={24} />
                    <span className="text-[10px] text-zinc-500 font-medium tracking-wide">
                      {isAutoResolving
                        ? 'Auto-detecting best source for latest chapters...'
                        : (readingSource !== 'mangadex' ? `Resolving ${readingSource} source...` : 'Loading chapters...')}
                    </span>
                  </div>
                ) : filteredAndSortedChapters.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 opacity-50 text-center">
                    <AlertCircle size={28} className="text-zinc-600 mb-2" />
                    <span className="text-xs text-zinc-500">
                      {readingSource !== 'mangadex'
                        ? `No chapters found on ${readingSource}.`
                        : `No chapters found matching filter in ${LANGUAGE_NAMES[selectedLanguage] || selectedLanguage}.`}
                    </span>
                    {readingSource === 'mangadex' && (
                      <span className="text-[10px] text-zinc-600 font-medium mt-1 block">
                        Try selecting another language from the dropdown.
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredAndSortedChapters.map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => onChapterSelect(ch.id)}
                        className="p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] text-left text-xs transition-all flex items-center justify-between group active:scale-[0.99] cursor-pointer"
                      >
                        <div className="space-y-1 min-w-0 pr-3">
                          <span className="text-white font-semibold text-sm block transition-colors">
                            Chapter {ch.attributes.chapter || 'Oneshot'}
                          </span>
                          {ch.attributes.title && (
                            <span className="text-white/50 font-normal block truncate max-w-[200px] sm:max-w-[260px]">
                              {ch.attributes.title}
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] text-white/40 font-normal block mb-1.5">
                            {formatChapterDate(ch.attributes.publishAt)}
                          </span>
                          <span className="inline-block px-3 py-1 rounded-full bg-white/[0.07] group-hover:bg-white group-hover:text-black text-[10px] font-semibold text-white/75 transition-all">
                            Read
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Relations Tab */}
            {detailsTab === 'relations' && (
              relationsLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <Loader2 className="animate-spin text-red-500" size={24} />
                  <span className="text-[10px] text-zinc-500 font-medium tracking-wide">Finding related works...</span>
                </div>
              ) : relations.filter(r => r.relationships?.some((x: any) => x.type === 'manga')).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 opacity-50">
                  <LayoutList size={28} className="text-zinc-600 mb-2" />
                  <span className="text-xs text-zinc-500">No related works available for this manga.</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
                  {relations.map((rel) => {
                    const relatedManga = rel.relationships?.find((r: any) => r.type === 'manga');
                    if (!relatedManga) return null;
                    const relationType = RELATION_NAMES[rel.attributes?.relation] || rel.attributes?.relation || 'Related';
                    return (
                      <div
                        key={rel.id}
                        onClick={() => handleMangaSelect(relatedManga.id)}
                        className="group relative shrink-0 aspect-[2/3] rounded-xl overflow-hidden cursor-pointer bg-white/[0.04] hover:scale-[1.03] transition-all duration-300 animate-in fade-in zoom-in-95"
                      >
                        <img
                          src={getMangaCover(relatedManga)}
                          alt={getMangaTitle(relatedManga)}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                        {/* Relation Type Badge */}
                        <div className="absolute top-2 left-2 z-10">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-black/65 text-white/90 backdrop-blur-md">
                            {relationType}
                          </span>
                        </div>

                        <div className="absolute inset-0 p-2.5 flex flex-col justify-end text-left select-none pointer-events-none">
                          <h4 className="text-[11px] font-semibold text-white line-clamp-2 drop-shadow-md leading-tight">
                            {getMangaTitle(relatedManga)}
                          </h4>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* Recommendations Tab */}
            {detailsTab === 'recommendations' && (
              recLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <Loader2 className="animate-spin text-red-500" size={24} />
                  <span className="text-[10px] text-zinc-500 font-medium tracking-wide">Finding recommendations...</span>
                </div>
              ) : recommendations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 opacity-50">
                  <Sparkles size={28} className="text-zinc-600 mb-2" />
                  <span className="text-xs text-zinc-500">No similar manga recommendations available.</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
                  {recommendations.map((recManga) => (
                    <div
                      key={recManga.id}
                      onClick={() => handleMangaSelect(recManga.id)}
                      className="group relative shrink-0 aspect-[2/3] rounded-xl overflow-hidden cursor-pointer bg-white/[0.04] hover:scale-[1.03] transition-all duration-300"
                    >
                      <img
                        src={getMangaCover(recManga)}
                        alt={getMangaTitle(recManga)}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                      <div className="absolute inset-0 p-2.5 flex flex-col justify-end text-left select-none pointer-events-none">
                        <h4 className="text-[11px] font-semibold text-white line-clamp-2 drop-shadow-md leading-tight">
                          {getMangaTitle(recManga)}
                        </h4>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Characters Tab */}
            {detailsTab === 'characters' && (
              charactersLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <Loader2 className="animate-spin text-red-500" size={24} />
                  <span className="text-[10px] text-zinc-500 font-medium tracking-wide">Summoning characters...</span>
                </div>
              ) : charactersError && characters.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-zinc-500 gap-2">
                  <AlertCircle size={28} className="text-red-500/80 mb-1" />
                  <span className="text-xs font-medium">Failed to retrieve characters.</span>
                  <button
                    onClick={() => selectedManga && fetchMangaCharacters(selectedManga)}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-white/20 text-[10px] font-bold text-white transition-all flex items-center gap-2"
                  >
                    <RefreshCcw size={11} /> Retry
                  </button>
                </div>
              ) : characters.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 opacity-50">
                  <Users size={28} className="text-zinc-600 mb-2" />
                  <span className="text-xs text-zinc-500">No characters data found for this manga.</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
                  {characters.map((edge: any) => {
                    const charNode = edge.node;
                    const charName = charNode.name.userPreferred || charNode.name.full;
                    const charImage = charNode.image.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(charName)}&background=333&color=fff`;
                    const charRole = edge.role === 'MAIN' ? 'Main' : 'Supporting';

                    return (
                      <div
                        key={charNode.id}
                        onClick={() => onCharacterClick ? onCharacterClick(charNode.id) : setSelectedCharacterId(charNode.id)}
                        className="group relative shrink-0 aspect-[2/3] rounded-xl overflow-hidden cursor-pointer bg-white/[0.04] hover:scale-[1.03] transition-all duration-300 animate-in fade-in zoom-in-95"
                      >
                        <img
                          src={charImage}
                          alt={charName}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                        {/* Role Badge */}
                        <div className="absolute top-2 left-2 z-10">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${edge.role === 'MAIN' ? 'bg-white/20 text-white' : 'bg-black/60 text-white/75'} backdrop-blur-md`}>
                            {charRole}
                          </span>
                        </div>

                        <div className="absolute inset-0 p-2.5 flex flex-col justify-end text-left select-none pointer-events-none">
                          <h4 className="text-[11px] font-semibold text-white line-clamp-2 drop-shadow-md leading-tight">
                            {charName}
                          </h4>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* Staff Tab */}
            {detailsTab === 'staff' && (
              aniListMangaLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <Loader2 className="animate-spin text-red-500" size={24} />
                  <span className="text-[10px] text-zinc-500 font-medium tracking-wide">Retrieving staff members...</span>
                </div>
              ) : mangaStaffList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 opacity-50">
                  <Users size={28} className="text-zinc-600 mb-2" />
                  <span className="text-xs text-zinc-500">No staff details available for this manga.</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
                  {mangaStaffList.map((edge: any) => {
                    const staffNode = edge.node;
                    const staffName = staffNode.name.full;
                    const staffImage = staffNode.image.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(staffName)}&background=333&color=fff`;
                    const staffRole = edge.role || 'Staff';

                    return (
                      <div
                        key={staffNode.id}
                        onClick={() => onPersonClick ? onPersonClick(staffNode.id, staffNode.name?.full, true) : setSelectedStaffId(staffNode.id)}
                        className="group relative shrink-0 aspect-[2/3] rounded-xl overflow-hidden cursor-pointer bg-white/[0.04] hover:scale-[1.03] transition-all duration-300 animate-in fade-in zoom-in-95"
                      >
                        <img
                          src={staffImage}
                          alt={staffName}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-85 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                        {/* Role Badge */}
                        <div className="absolute top-2 left-2 z-10">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-black/60 text-white/85 backdrop-blur-md">
                            {staffRole}
                          </span>
                        </div>

                        <div className="absolute inset-0 p-2.5 flex flex-col justify-end text-left select-none pointer-events-none">
                          <h4 className="text-[11px] font-semibold text-white line-clamp-2 drop-shadow-md leading-tight">
                            {staffName}
                          </h4>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* Reviews Tab */}
            {detailsTab === 'reviews' && (
              reviewsLoading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2">
                  <Loader2 className="animate-spin text-red-500" size={24} />
                  <span className="text-[10px] text-zinc-500 font-medium tracking-wide">Retrieving community reviews...</span>
                </div>
              ) : reviews.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 opacity-50">
                  <FileText size={28} className="text-zinc-600 mb-2" />
                  <span className="text-xs text-zinc-500">No community reviews available for this manga.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-left">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white/[0.03] hover:bg-white/[0.05] rounded-2xl p-5 space-y-3 transition-colors flex flex-col justify-between"
                    >
                      {/* Review Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={rev.user?.avatar?.medium || 'https://ui-avatars.com/api/?name=User&background=333&color=fff'}
                            alt={rev.user?.name}
                            className="w-9 h-9 rounded-full bg-white/[0.06] shrink-0"
                          />
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-white truncate">{rev.user?.name}</h4>
                            <p className="text-[10px] text-white/45 font-medium mt-0.5">Community Member</p>
                          </div>
                        </div>

                        {/* Scores */}
                        <div className="flex items-center gap-2 text-xs bg-white/[0.06] px-3 py-1 rounded-full shrink-0">
                          <div className="flex items-center gap-1">
                            <Star size={12} className="text-yellow-400 fill-yellow-400" />
                            <span className="font-semibold text-white">{rev.score}%</span>
                          </div>
                          <span className="text-white/25">•</span>
                          <span className="text-white/70 font-medium">{rev.rating} {rev.rating === 1 ? 'Like' : 'Likes'}</span>
                        </div>
                      </div>

                      {/* Review Content */}
                      <div className="space-y-2 flex-1">
                        <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                          {rev.summary}
                        </h3>
                        <div className="text-white/70 text-xs font-normal leading-relaxed max-h-[140px] overflow-y-auto pr-2 custom-scrollbar whitespace-pre-line bg-white/[0.025] p-3.5 rounded-xl">
                          {rev.body.replace(/<br>/gi, '\n')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Social Tab */}
            {detailsTab === 'social' && (
              <div className="space-y-6 text-left animate-in fade-in">
                {/* Compact Minimal Post Composer */}
                <div className="w-full max-w-2xl liquid-glass-panel rounded-full px-3.5 py-2 flex items-center gap-2.5">
                  <input
                    type="text"
                    value={socialPostText}
                    onChange={(e) => setSocialPostText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && socialPostText.trim()) {
                        handleSocialPostSubmit();
                      }
                    }}
                    placeholder="Discuss this manga..."
                    className="flex-1 bg-transparent py-1 px-1.5 text-xs sm:text-sm text-white placeholder-white/40 focus:outline-none font-normal min-w-0"
                  />
                  <button
                    onClick={handleSocialPostSubmit}
                    disabled={!socialPostText.trim()}
                    className="shrink-0 px-3.5 py-1.5 rounded-full bg-white hover:bg-white/90 disabled:opacity-35 text-black font-semibold text-xs active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={11} />
                    <span>Post</span>
                  </button>
                </div>

                {/* Activities list */}
                <div className="space-y-4">
                  <h4 className="font-semibold text-xs sm:text-sm text-white/75 uppercase tracking-wider">Community Feed</h4>
                  {socialActivitiesLoading ? (
                    <div className="flex items-center justify-center py-10 gap-2">
                      <Loader2 className="animate-spin text-white/60" size={18} />
                      <span className="text-xs text-white/45 font-medium">Loading discussion feed...</span>
                    </div>
                  ) : combinedSocialActivities.length === 0 ? (
                    <p className="text-white/45 text-xs italic py-6">No discussions about this manga yet. Be the first to share your thoughts!</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {combinedSocialActivities.map((act) => {
                        const isText = act.type === 'TEXT';
                        const mangaTitle = getMangaTitle(selectedManga);
                        const statusText = (act.status || '').toLowerCase().replace(/_/g, ' ');
                        const progressText = act.progress ? ` ${act.progress}` : '';
                        const actionText = isText
                          ? act.text
                          : `${statusText.charAt(0).toUpperCase() + statusText.slice(1)}${progressText ? ` ${act.progress} of` : ''} ${mangaTitle}`;
                        const isLiked = likedSocialIds.includes(act.id);
                        const displayLikes = (act.likeCount || 0) + (isLiked ? 1 : 0);

                        return (
                          <div key={act.id} className="bg-white/[0.03] hover:bg-white/[0.06] p-4 rounded-2xl text-left flex flex-col justify-between h-full transition-colors">
                            <div>
                              <div className="flex items-center gap-2.5 mb-3">
                                <img
                                  src={act.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(act.user?.name || 'User')}&background=333&color=fff`}
                                  className="w-8 h-8 rounded-full object-cover bg-white/[0.06] shrink-0"
                                  alt=""
                                />
                                <div className="min-w-0 flex-1">
                                  <h5 className="font-semibold text-xs text-white leading-tight truncate">{act.user?.name}</h5>
                                  <p className="text-[10px] text-white/40 mt-0.5">{new Date(act.createdAt * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}</p>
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
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-3 sm:gap-4">
                      {socialRecommendations.map((node) => (
                        <div
                          key={node.id}
                          onClick={() => {
                            if (node.mediaRecommendation?.id) {
                              const recTitle = node.mediaRecommendation.title?.english || node.mediaRecommendation.title?.userPreferred || "";
                              handleMangaSelect(`anilist-${node.mediaRecommendation.id}`, recTitle);
                            }
                          }}
                          className="cursor-pointer group/rec"
                        >
                          <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-white/[0.04] transition-transform duration-200 group-hover/rec:scale-[1.03] mb-1.5 shadow">
                            <img src={node.mediaRecommendation?.coverImage?.large} className="w-full h-full object-cover" alt="" />
                          </div>
                          <h5 className="font-medium text-[11px] text-white/75 group-hover/rec:text-white transition-colors line-clamp-2 leading-tight">
                            {node.mediaRecommendation?.title?.english || node.mediaRecommendation?.title?.userPreferred}
                          </h5>
                          <span className="text-[10px] text-white/45 font-medium">★ {node.rating}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030303] text-white pb-16 relative">

      {/* 1. Spotlight Hero Banner */}
      {!searchQuery && trending[heroIndex] && (() => {
        const heroManga = trending[heroIndex];
        const hasBanner = Boolean((heroManga as any)?.bannerImage);
        const coverUrl = getMangaCover(heroManga);
        const heroBgSrc = (heroManga as any)?.bannerImage || coverUrl;

        return (
        <div className="relative w-full h-[64vh] min-h-[490px] max-h-[580px] md:h-[84vh] md:min-h-[580px] md:max-h-[820px] overflow-hidden group mb-4 md:mb-10 select-none bg-[#030303]">
          <div className="absolute inset-0">
            <img
              src={heroBgSrc}
              alt={getMangaTitle(heroManga)}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-center transition-transform duration-1000 ${
                hasBanner
                  ? 'opacity-75 group-hover:scale-[1.03]'
                  : 'blur-[2px] opacity-65 brightness-95 group-hover:scale-[1.02]'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#030303] via-[#030303]/45 to-transparent" />
            <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#030303]/92 via-[#030303]/55 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
          </div>

          {/* Crisp Framed Portrait Cover on Right (Desktop) */}
          <div className="hidden md:flex items-center justify-center absolute right-14 lg:right-24 top-1/2 -translate-y-[54%] z-20 pointer-events-none">
            <div className="w-[220px] lg:w-[260px] aspect-[2/3] rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)] ring-1 ring-white/10 transition-transform duration-700 group-hover:scale-[1.02]">
              <img
                src={coverUrl}
                alt={getMangaTitle(heroManga)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="absolute bottom-8 md:bottom-16 left-0 w-full px-5 sm:px-8 md:px-14 lg:px-16 z-20 flex flex-col items-center text-center md:items-start md:text-left gap-2.5 md:gap-3.5 md:max-w-2xl animate-in slide-in-from-bottom-8 duration-700 font-sans">
            {/* Crisp Framed Portrait Cover (Mobile) */}
            <div className="flex md:hidden items-center justify-center mb-1">
              <div className="w-[130px] sm:w-[150px] aspect-[2/3] rounded-2xl overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.9)] ring-1 ring-white/15">
                <img
                  src={coverUrl}
                  alt={getMangaTitle(heroManga)}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-[2.75rem] font-extrabold text-white leading-[1.12] tracking-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] text-center md:text-left">
              {getMangaTitle(heroManga)}
            </h1>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs sm:text-sm font-medium text-white/90 drop-shadow-sm">
              {trending[heroIndex].attributes.year && (
                <>
                  <span>{trending[heroIndex].attributes.year}</span>
                  <span className="text-white/40">·</span>
                </>
              )}
              <span>Manga</span>
              {trending[heroIndex].attributes.status && (
                <>
                  <span className="text-white/40">·</span>
                  <span className="capitalize">{trending[heroIndex].attributes.status}</span>
                </>
              )}
              {trending[heroIndex].attributes.contentRating && (
                <>
                  <span className="text-white/40">·</span>
                  <span className="capitalize text-white/85">{trending[heroIndex].attributes.contentRating}</span>
                </>
              )}
            </div>

            <p className="text-white/80 text-xs sm:text-sm md:text-[15px] line-clamp-2 md:line-clamp-3 max-w-xl leading-relaxed text-center md:text-left drop-shadow-sm">
              {cleanDescription(trending[heroIndex].attributes.description?.en || null)}
            </p>

            <div className="flex flex-row items-center justify-center md:justify-start gap-3 w-full md:w-auto mt-1">
              <TvFocusButton
                onClick={() => handleMangaSelect(trending[heroIndex].id)}
                className="px-5 sm:px-6 py-2.5 text-xs sm:text-sm rounded-full font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-all hover:scale-[1.02] active:scale-95 shadow-lg bg-white text-black hover:bg-white/90"
              >
                <BookOpen size={15} />
                <span>Read Now</span>
              </TvFocusButton>
              <TvFocusButton
                onClick={() => handleMangaSelect(trending[heroIndex].id)}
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
              <span className="text-xs font-medium text-white/90">#{heroIndex + 1} in Manga</span>
            </div>
            <div className="flex flex-row items-center gap-1.5 pr-1">
              {[...Array(Math.min(trending.length, 5))].map((_, i) => (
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
            {[...Array(Math.min(trending.length, 5))].map((_, i) => (
              <button
                key={i}
                aria-label={`Slide ${i + 1}`}
                onClick={() => setHeroIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${heroIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/55'}`}
              />
            ))}
          </div>
        </div>
        );
      })()}

      {/* 2. Manga List Categories or Search Results */}
      {searchQuery ? (
        <div className="px-4 md:px-12 max-w-7xl mx-auto text-left pt-20 animate-in fade-in duration-500">
          <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Search size={18} className="text-red-500" />
              <span>Search Results for "{searchQuery}"</span>
            </h2>
            <button
              onClick={() => { setSearchInput(''); setSearchQuery(''); if (onSearchClear) onSearchClear(); }}
              className="text-xs font-bold text-red-500 hover:text-red-400 bg-red-600/10 px-3 py-1.5 rounded-full flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <ChevronLeft size={13} /> Back to Catalog
            </button>
          </div>

          {searchLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="animate-spin text-red-500" size={32} />
              <p className="text-xs text-zinc-500 font-bold tracking-widest uppercase">Searching database...</p>
            </div>
          ) : searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center opacity-60">
              <BookOpen size={48} className="text-white/20 mb-4" />
              <h3 className="text-lg font-bold text-white mb-1">No Manga Found</h3>
              <p className="text-zinc-500 text-xs md:text-sm max-w-sm">No titles matched your query. Please check for spelling mistakes.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
              {searchResults.map((manga) => (
                <MangaCard key={manga.id} manga={manga} onMangaClick={onMangaSelect} titleLanguage={titleLanguage} />
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        // Loading skeletons
        <div className="space-y-12 py-10 px-4 md:px-12 select-none">
          {[...Array(3)].map((_, rIdx) => (
            <div key={rIdx} className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-5 bg-zinc-800 rounded-full animate-pulse"></div>
                <div className="h-5 w-48 bg-zinc-800 rounded-full animate-pulse"></div>
              </div>
              <div className="flex gap-5 overflow-hidden">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="w-[140px] sm:w-[170px] shrink-0 aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl animate-pulse"></div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="px-4 py-20 flex items-center justify-center">
          <div className="liquid-glass-panel rounded-3xl p-7 max-w-sm w-full flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-300">
            <div className="w-12 h-12 rounded-full bg-red-500/15 text-red-400 flex items-center justify-center mb-4">
              <AlertCircle size={22} />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight mb-1.5">Failed to load Manga catalog</h3>
            <p className="text-xs text-white/55 leading-relaxed mb-5">{error}</p>
            <button
              onClick={loadMangaCatalog}
              className="flex items-center gap-2 px-5 py-2.5 liquid-glass-active hover:bg-white/[0.16] text-xs font-semibold rounded-full transition-all active:scale-95 cursor-pointer"
            >
              <RefreshCcw size={14} />
              <span>Retry Loading</span>
            </button>
          </div>
        </div>
      ) : (
        // Category rows
        <div className="space-y-4">

          {/* Section Header with Language Selector Dropdown */}
          <div className="flex items-center justify-between gap-3 px-4 md:px-12 pt-1 pb-3 select-none">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-lg md:text-2xl font-bold text-white/95 tracking-tight text-left whitespace-nowrap truncate">
                Manga Catalog
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* NSFW Content Toggle Button */}
              <button
                onClick={() => setIncludeNsfw(prev => !prev)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${includeNsfw
                    ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                    : 'bg-white/[0.06] text-white/70 hover:text-white hover:bg-white/[0.12]'
                  }`}
                title="Toggle Explicit/NSFW content"
              >
                <AlertTriangle size={13} className={includeNsfw ? 'text-amber-400' : 'text-white/55'} />
                <span>NSFW<span className="hidden sm:inline"> Content</span></span>
              </button>

              <div className="relative group shrink-0">
                <button
                  onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                  className="flex items-center gap-2 px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.12] rounded-full text-xs font-semibold text-white/90 hover:text-white transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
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
                    <div className="absolute right-0 mt-2 w-40 liquid-glass-panel rounded-2xl overflow-hidden transition-all origin-top-right z-50 p-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                      {[
                        { value: 'english', label: 'English' },
                        { value: 'romaji', label: 'Romaji' },
                        { value: 'native', label: 'Native' }
                      ].map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => {
                            setTitleLanguage(opt.value as any);
                            setIsLangDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center justify-between cursor-pointer ${titleLanguage === opt.value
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

          {anilistPlanning.length > 0 && (
            <MangaRow title="Your AniList Manga Watchlist" items={anilistPlanning} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Your AniList Manga Watchlist", items: anilistPlanning })} />
          )}

          {malPlanning.length > 0 && (
            <MangaRow title="Your MyAnimeList Manga Watchlist" items={malPlanning} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Your MyAnimeList Manga Watchlist", items: malPlanning })} />
          )}

          {missedMangaSequels.length > 0 && (
            <MangaRow title="Missed Sequels & Next Seasons" items={missedMangaSequels} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Missed Sequels & Next Seasons", items: missedMangaSequels })} />
          )}

          <MangaRow title="Trending Manga Releases" items={trending} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Trending Manga Releases", items: trending })} />
          <MangaRow title="Recently Uploaded Chapters" items={latest} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Recently Uploaded Chapters", items: latest })} />
          <MangaRow title="Most Popular Favorites" items={popular} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Most Popular Favorites", items: popular })} />
          <MangaRow title="Top Rated of All Time" items={topRated} onMangaClick={handleMangaSelect} titleLanguage={titleLanguage} onExpand={() => setExpandedCategory({ title: "Top Rated of All Time", items: topRated })} />

          {/* Endless Scroll Genre Rows */}
          {genreRows.map((row) => (
            <MangaRow
              key={row.genre}
              title={`${row.genre} Manga`}
              items={row.media}
              onMangaClick={handleMangaSelect}
              titleLanguage={titleLanguage}
              onExpand={() => setExpandedCategory({ title: `${row.genre} Manga`, items: row.media })}
            />
          ))}

          {/* Lazy Load Spinner */}
          {loadingGenreRows && (
            <div className="flex items-center justify-center py-8 gap-2">
              <Loader2 className="animate-spin text-red-600" size={20} />
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Loading more genres...</span>
            </div>
          )}
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] bg-red-600 border border-red-500 text-white font-bold text-xs uppercase tracking-wider px-6 py-3.5 rounded-full shadow-2xl animate-in slide-in-from-bottom-5 font-sans animate-fade-in">
          {toastMessage}
        </div>
      )}
      <ExpandedCategoryModal
        isOpen={expandedCategory !== null}
        onClose={() => setExpandedCategory(null)}
        title={expandedCategory?.title || ""}
        mode="manga"
        initialItems={expandedCategory?.items || []}
        onItemClick={handleMangaSelect}
        titleLanguage={titleLanguage}
        renderItem={(item) => (
          <MangaCard
            manga={item}
            onMangaClick={handleMangaSelect}
            titleLanguage={titleLanguage}
          />
        )}
      />
    </div>
  );
};

// --- SUB COMPONENTS ---

export const getMangaFormat = (manga: MangaDexManga) => {
  const lang = manga?.attributes?.originalLanguage;
  if (lang === 'ja') {
    return {
      label: 'Manga',
      cardClass: 'bg-red-600/90 text-white border-red-500/30',
      badgeClass: 'bg-red-500/10 text-red-400 border-red-500/20'
    };
  }
  if (lang === 'ko') {
    return {
      label: 'Manhwa',
      cardClass: 'bg-blue-600/90 text-white border-blue-500/30',
      badgeClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
    };
  }
  if (lang === 'zh' || lang === 'zh-hk') {
    return {
      label: 'Manhua',
      cardClass: 'bg-emerald-600/90 text-white border-emerald-500/30',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    };
  }
  return {
    label: 'Comic',
    cardClass: 'bg-zinc-600/90 text-white border-zinc-500/30',
    badgeClass: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
  };
};

export interface MangaCardProps {
  manga: MangaDexManga;
  onMangaClick: (id: string) => void;
  titleLanguage: 'english' | 'romaji' | 'native';
}

export const MangaCard: React.FC<MangaCardProps> = ({ manga, onMangaClick, titleLanguage }) => {
  const { ref } = useTvFocus({
    onEnterPress: () => onMangaClick(manga.id)
  });

  const title = getMangaTitleHelper(manga, titleLanguage);
  const coverFileName = manga.relationships?.find(r => r.type === 'cover_art')?.attributes?.fileName;
  let coverUrl = 'https://placehold.co/400x600/111/444?text=No+Cover';
  if (coverFileName) {
    if (coverFileName.startsWith('http')) {
      if (coverFileName.includes('uploads.mangadex.org')) {
        coverUrl = `/api/manga-novels?action=proxy-image&url=${encodeURIComponent(coverFileName)}`;
      } else {
        coverUrl = coverFileName;
      }
    } else {
      const rawCover = `https://uploads.mangadex.org/covers/${manga.id}/${coverFileName}.256.jpg`;
      coverUrl = `/api/manga-novels?action=proxy-image&url=${encodeURIComponent(rawCover)}`;
    }
  }
  const formatInfo = getMangaFormat(manga);

  return (
    <div
      ref={ref}
      onClick={() => onMangaClick(manga.id)}
      className="group flex flex-col gap-2 shrink-0 w-[125px] sm:w-[145px] md:w-[150px] cursor-pointer select-none text-left"
    >
      {/* Vertical Poster Container */}
      <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 group-hover:border-white/20 group-hover:shadow-[0_8px_20px_rgba(0,0,0,0.8)] group-hover:scale-[1.03] transition-all duration-500">
        <img
          src={coverUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget;
            if (!target.src.includes('placehold.co')) {
              target.src = 'https://placehold.co/400x600/111/444?text=No+Cover';
            }
          }}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>

      {/* Details below poster in clean text */}
      <div className="flex flex-col px-1">
        <h4 className="text-xs md:text-sm font-medium text-zinc-200 line-clamp-2 group-hover:text-white transition-colors duration-300 leading-snug min-h-[32px] md:min-h-[40px]">
          {title}
        </h4>
        <div className="flex items-center gap-1.5 mt-1 text-[10px] text-zinc-400 font-medium font-sans truncate">
          <span>{manga.attributes.year || 'TBA'}</span>
          {formatInfo.label && (
            <>
              <span className="text-zinc-600">•</span>
              <span className="capitalize">{formatInfo.label.toLowerCase()}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export interface MangaRowProps {
  title: string;
  items: MangaDexManga[];
  onMangaClick: (id: string) => void;
  titleLanguage: 'english' | 'romaji' | 'native';
  onExpand?: () => void;
}

export const MangaRow: React.FC<MangaRowProps> = ({ title, items, onMangaClick, titleLanguage, onExpand }) => {
  if (items.length === 0) return null;

  return (
    <div className="mb-10 animate-in fade-in duration-500 text-left font-sans">
      <div className="flex items-center justify-between px-4 md:px-12 mb-4">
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
      <div className="flex gap-5 overflow-x-auto px-4 md:px-12 pb-4 hide-scrollbar scroll-smooth">
        {items.map((manga) => (
          <MangaCard key={manga.id} manga={manga} onMangaClick={onMangaClick} titleLanguage={titleLanguage} />
        ))}
      </div>
    </div>
  );
};

export const MangaPageSkeleton: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#030303] pb-24 text-white font-sans text-left overflow-hidden animate-pulse">
      {/* Hero Banner Skeleton */}
      <div className="relative w-full h-[54vh] min-h-[400px] max-h-[500px] md:h-[84vh] md:min-h-[580px] md:max-h-[820px] bg-zinc-900/40 overflow-hidden">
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
        {/* Horizontal dot indicators placeholder */}
        <div className="hidden md:flex items-center gap-1.5 absolute right-14 bottom-12">
          <div className="h-1.5 w-5 bg-white/25 rounded-full" />
          <div className="h-1.5 w-1.5 bg-white/10 rounded-full" />
          <div className="h-1.5 w-1.5 bg-white/10 rounded-full" />
        </div>
      </div>

      {/* Rows Skeletons */}
      <div className="px-4 md:px-12 mt-6 md:mt-10 space-y-10">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-4 text-left">
            <div className="h-5 w-44 bg-white/10 rounded-md" />
            <div className="flex gap-4 overflow-x-hidden pb-2">
              {[1, 2, 3, 4, 5, 6, 7].map((j) => (
                <div key={j} className="flex flex-col gap-2 shrink-0 w-[125px] sm:w-[145px] md:w-[150px]">
                  <div className="w-full aspect-[2/3] bg-zinc-900 border border-white/5 rounded-xl" />
                  <div className="h-3.5 bg-white/10 rounded w-3/4" />
                  <div className="h-2.5 bg-white/5 rounded w-1/2" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
