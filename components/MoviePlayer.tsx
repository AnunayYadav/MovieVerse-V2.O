import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { X, Tv, ChevronLeft, ChevronRight, Check, ListVideo, Sliders, ChevronDown, Info, RefreshCw, Palette, Copy, Play, Pause, Volume2, VolumeX, Maximize, Minimize, Loader2, AlertTriangle, Settings, Subtitles, ArrowLeft, RotateCcw, RotateCw, SkipForward, MessageSquare, Search, Languages, Zap, Sun, FlipHorizontal, Cast, Radio, Download, Users, ArrowLeftRight } from 'lucide-react';
import Hls from 'hls.js';
import { TvFocusButton } from '../tvNavigation';
import { TMDB_BASE_URL, TMDB_IMAGE_BASE } from './Shared';
import { Provider, PROVIDERS, getSubtitleCode, getAudioCode, getFilteredProviders } from './Providers';
import { useScreenWakeLock } from '../utils/screenWakeLock';




interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

function parseSubtitles(text: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const cleanText = text.replace(/^WEBVTT[^\n]*\r?\n/, '');
  const blocks = cleanText.split(/\r?\n\r?\n/);

  const timeRegex = /(\d{1,2}):(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[.,](\d{3})/;
  const timeRegexShort = /(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d{2}):(\d{2})[.,](\d{3})/;

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    let timeLineIdx = -1;
    let match = null;
    let isShort = false;

    for (let i = 0; i < Math.min(3, lines.length); i++) {
      if (lines[i].includes('-->')) {
        timeLineIdx = i;
        match = lines[i].match(timeRegex);
        if (!match) {
          match = lines[i].match(timeRegexShort);
          if (match) isShort = true;
        }
        break;
      }
    }

    if (timeLineIdx === -1 || !match) continue;

    let start = 0;
    let end = 0;

    if (isShort) {
      const startMin = parseInt(match[1], 10);
      const startSec = parseInt(match[2], 10);
      const startMs = parseInt(match[3], 10);

      const endMin = parseInt(match[4], 10);
      const endSec = parseInt(match[5], 10);
      const endMs = parseInt(match[6], 10);

      start = startMin * 60 + startSec + startMs / 1000;
      end = endMin * 60 + endSec + endMs / 1000;
    } else {
      const startHr = parseInt(match[1], 10);
      const startMin = parseInt(match[2], 10);
      const startSec = parseInt(match[3], 10);
      const startMs = parseInt(match[4], 10);

      const endHr = parseInt(match[5], 10);
      const endMin = parseInt(match[6], 10);
      const endSec = parseInt(match[7], 10);
      const endMs = parseInt(match[8], 10);

      start = startHr * 3600 + startMin * 60 + startSec + startMs / 1000;
      end = endHr * 3600 + endMin * 60 + endSec + endMs / 1000;
    }

    const cueLines = lines.slice(timeLineIdx + 1);
    const cueText = cueLines.join('\n').replace(/<[^>]*>/g, '');

    cues.push({ start, end, text: cueText });
  }

  return cues;
}

function formatSubtitleCaps(text: string): string {
  const hasLetters = /[a-zA-Z]/.test(text);
  if (hasLetters && text === text.toUpperCase()) {
    return text
      .toLowerCase()
      .replace(/(^\s*|[\(\[\{\-.!?]\s*)([a-z])/g, (match, p1, p2) => p1 + p2.toUpperCase());
  }
  return text;
}
function formatCueTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  const timeStr = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms}`;
  return h > 0 ? `${h}:${timeStr}` : timeStr;
}

function parseTimeString(str: string): number | null {
  const clean = str.trim();
  if (!clean) return null;
  if (/^\d+(\.\d+)?$/.test(clean)) {
    return parseFloat(clean);
  }
  const parts = clean.split(':');
  if (parts.length === 2) {
    const min = parseFloat(parts[0]);
    const sec = parseFloat(parts[1]);
    if (!isNaN(min) && !isNaN(sec)) {
      return min * 60 + sec;
    }
  }
  if (parts.length === 3) {
    const hr = parseFloat(parts[0]);
    const min = parseFloat(parts[1]);
    const sec = parseFloat(parts[2]);
    if (!isNaN(hr) && !isNaN(min) && !isNaN(sec)) {
      return hr * 3600 + min * 60 + sec;
    }
  }
  return null;
}

interface MoviePlayerProps {
  tmdbId: number;
  imdbId?: string;
  onClose: () => void;
  mediaType: string;
  isAnime: boolean;
  isAnimeDirect?: boolean;
  initialSeason?: number;
  initialEpisode?: number;
  apiKey: string;
  onProgress?: (data: any) => void;
  color?: string;
  forceProgress?: number;
  title?: string;
  providerId?: string;
  isWatchParty?: boolean;
  playState?: 'play' | 'pause';
  onProviderChange?: (id: string) => void;
  onEpisodeChange?: (season: number, episode: number) => void;
  episodes?: any[];
  details?: any;
  onToggleWatchlist?: () => void;
  isWatchlisted?: boolean;
  isTmdbSource?: boolean;
}

const getBrowserLanguage = (): string => {
  if (typeof navigator === 'undefined') return 'English';
  const code = navigator.language.split('-')[0].toLowerCase();
  const langMap: Record<string, string> = {
    en: 'English',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    it: 'Italian',
    pt: 'Portuguese',
    ru: 'Russian',
    zh: 'Chinese',
    ja: 'Japanese',
    ko: 'Korean',
    hi: 'Hindi',
    ar: 'Arabic',
    tr: 'Turkish',
    vi: 'Vietnamese',
    th: 'Thai',
    id: 'Indonesian',
    pl: 'Polish',
    nl: 'Dutch'
  };
  return langMap[code] || 'English';
};

const AUDIO_LANGUAGE_MAP: Record<string, string[]> = {
  english: ['en', 'eng', 'english'],
  hindi: ['hi', 'hin', 'hindi'],
  spanish: ['es', 'spa', 'esp', 'spanish', 'castilian'],
  japanese: ['ja', 'jpn', 'japanese'],
  french: ['fr', 'fra', 'fre', 'french'],
  german: ['de', 'deu', 'ger', 'german'],
  portuguese: ['pt', 'por', 'portuguese'],
  russian: ['ru', 'rus', 'russian']
};

const getAudioTrackIndexForLanguage = (tracks: any[], lang: string): number => {
  const normLang = lang.toLowerCase();
  const matchCodes = AUDIO_LANGUAGE_MAP[normLang] || [normLang];

  // First pass: exact match on lang code or name
  let index = tracks.findIndex(t => {
    const trackLang = (t.lang || '').toLowerCase();
    const trackName = (t.name || '').toLowerCase();
    return matchCodes.includes(trackLang) || matchCodes.includes(trackName);
  });

  // Second pass: partial match on name
  if (index === -1) {
    index = tracks.findIndex(t => {
      const trackName = (t.name || '').toLowerCase();
      return matchCodes.some(code => trackName.includes(code));
    });
  }

  return index;
};

const switchNativeAudioTrack = (video: HTMLVideoElement, lang: string) => {
  const nativeTracks = (video as any).audioTracks;
  if (!nativeTracks) return;

  const normLang = lang.toLowerCase();
  const matchCodes = AUDIO_LANGUAGE_MAP[normLang] || [normLang];

  let foundIdx = -1;
  for (let i = 0; i < nativeTracks.length; i++) {
    const track = nativeTracks[i];
    const trackLang = (track.language || '').toLowerCase();
    const trackLabel = (track.label || '').toLowerCase();
    if (matchCodes.includes(trackLang) || matchCodes.includes(trackLabel)) {
      foundIdx = i;
      break;
    }
  }

  if (foundIdx === -1) {
    for (let i = 0; i < nativeTracks.length; i++) {
      const track = nativeTracks[i];
      const trackLabel = (track.label || '').toLowerCase();
      if (matchCodes.some(code => trackLabel.includes(code))) {
        foundIdx = i;
        break;
      }
    }
  }

  if (foundIdx !== -1) {
    for (let i = 0; i < nativeTracks.length; i++) {
      nativeTracks[i].enabled = (i === foundIdx);
    }
  }
};

export const MoviePlayer: React.FC<MoviePlayerProps> = ({
  tmdbId, onClose, mediaType, isAnime, isAnimeDirect, initialSeason = 1, initialEpisode = 1, onProgress, color = 'EF4444', forceProgress, title, providerId, isWatchParty = false, playState = 'play', onProviderChange, onEpisodeChange, apiKey, episodes: initialEpisodes, details, onToggleWatchlist, isWatchlisted, isTmdbSource = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerVideoFrameRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastFetchedAnimeRef = useRef<string | null>(null);

  // Anivexa & Native Stream states
  const [anivexaEpisodes, setAnivexaEpisodes] = useState<any[] | null>(null);
  const [anivexaStreamUrl, setAnivexaStreamUrl] = useState<string>('');
  const [anivexaSubtitles, setAnivexaSubtitles] = useState<any[]>([]);
  const [anivexaLoading, setAnivexaLoading] = useState(false);
  const [anivexaError, setAnivexaError] = useState<string | null>(null);

  const [embedUrl, setEmbedUrl] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'sources' | 'episodes' | 'settings' | 'subtitles'>('sources');

  const [useTmdbMode, setUseTmdbMode] = useState<boolean>(!isAnime ? true : !!isTmdbSource);

  useEffect(() => {
    if (!isAnime) {
      setUseTmdbMode(true);
    } else {
      setUseTmdbMode(!!isTmdbSource);
    }
  }, [isAnime, isTmdbSource]);

  const [currentSeason, setCurrentSeason] = useState(initialSeason);
  const [currentEpisode, setCurrentEpisode] = useState(initialEpisode);
  const [activeColor, setActiveColor] = useState(color);

  const [seasons, setSeasons] = useState<any[]>([]);
  const [episodes, setEpisodes] = useState<any[]>(initialEpisodes || []);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [isSeasonDropdownOpen, setIsSeasonDropdownOpen] = useState(false);
  const [isSidebarSeasonOpen, setIsSidebarSeasonOpen] = useState(false);

  // Watch View Toggles & Functions
  const [autoPlayState, setAutoPlayState] = useState(true);
  const [autoNextState, setAutoNextState] = useState(true);
  const [autoSkipState, setAutoSkipState] = useState(false);
  const [isSubOthersOpen, setIsSubOthersOpen] = useState(false);
  const [isDubOthersOpen, setIsDubOthersOpen] = useState(false);

  const handlePrevEpisode = () => {
    if (currentEpisode > 1) {
      const nextEp = currentEpisode - 1;
      setCurrentEpisode(nextEp);
      onEpisodeChange?.(currentSeason, nextEp);
    }
  };

  const handleNextEpisode = () => {
    const nextEp = currentEpisode + 1;
    setCurrentEpisode(nextEp);
    onEpisodeChange?.(currentSeason, nextEp);
  };

  const handleEpisodeClick = (epNum: number) => {
    setCurrentEpisode(epNum);
    onEpisodeChange?.(currentSeason, epNum);
  };

  // Custom player controls state (PostMessage providers)
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerCurrentTime, setPlayerCurrentTime] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [playerVolume, setPlayerVolume] = useState(1);
  const [playerMuted, setPlayerMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isSeeking, setIsSeeking] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const [playerContainerHeight, setPlayerContainerHeight] = useState<number>(450);

  useEffect(() => {
    const updateHeight = () => {
      if (playerContainerRef.current) {
        setPlayerContainerHeight(playerContainerRef.current.clientHeight);
      }
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const [selectedProviderId, setSelectedProviderId] = useState(() => {
    const defaultProvider = isAnime ? 'vidnest_animepahe' : 'vidstuck';
    let chosen = providerId;
    if (!isAnime && (chosen === 'vidnest_animepahe' || chosen?.startsWith('megaplay') || chosen === 'encdec_animekai')) {
      chosen = undefined;
    }
    if (typeof window !== 'undefined') {
      const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
      let preferred = chosen || localStorage.getItem(key);
      if (!preferred || preferred === 'auto_select' || preferred === 'auto') {
        preferred = defaultProvider;
      }
      if (!isAnime && (preferred === 'vidnest_animepahe' || preferred?.startsWith('megaplay') || preferred === 'encdec_animekai')) {
        preferred = 'vidstuck';
      }
      if (isAnime && (preferred === 'vidstuck')) {
        preferred = 'vidnest_animepahe';
      }
      if (isWatchParty) {
        const prov = PROVIDERS.find(p => p.id === preferred);
        if (!prov || !prov.supportsPostMessage) {
          return 'vidstuck'; // Fallback default for Watch Party
        }
      }
      if (!PROVIDERS.some(p => p.id === preferred)) {
        return defaultProvider;
      }
      if (isAnime && !getFilteredProviders(true, isWatchParty, isAnimeDirect).some(p => p.id === preferred)) {
        return defaultProvider;
      }
      return preferred;
    }
    return chosen || defaultProvider;
  });

  const [resolvedTmdbId, setResolvedTmdbId] = useState<number | null>(() => {
    if (!isAnime && !isAnimeDirect) return tmdbId;
    const cached = localStorage.getItem(`movieverse_anilist_tmdb_match_${tmdbId}`);
    return cached ? parseInt(cached, 10) : null;
  });

  useEffect(() => {
    if ((isAnime || isAnimeDirect) && !resolvedTmdbId && title) {
      const cleanTitle = title.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();
      if (!cleanTitle) return;
      const type = (mediaType === 'movie' || mediaType === 'tv') ? mediaType : 'tv';
      const apiKeyVal = apiKey || '8410c59800e478546b1420ed6731e07a';

      fetch(`https://api.themoviedb.org/3/search/${type}?api_key=${apiKeyVal}&query=${encodeURIComponent(cleanTitle)}`)
        .then(res => res.json())
        .then(data => {
          const match = data?.results?.[0];
          if (match?.id) {
            setResolvedTmdbId(match.id);
            localStorage.setItem(`movieverse_anilist_tmdb_match_${tmdbId}`, String(match.id));
          }
        })
        .catch(() => { });
    }
  }, [isAnime, isAnimeDirect, resolvedTmdbId, title, tmdbId, mediaType, apiKey]);

  const [anilistId, setAnilistId] = useState<number | null>(null);
  const [anilistLoading, setAnilistLoading] = useState(false);

  const getEffectiveTmdbId = useCallback((provId: string) => {
    const isNativeAnime = provId.startsWith('megaplay') || provId === 'vidnest_animepahe' || provId === 'vidnest';
    if (isNativeAnime) {
      return anilistId || tmdbId;
    }
    return resolvedTmdbId || tmdbId;
  }, [anilistId, tmdbId, resolvedTmdbId]);

  // Anime season map: AniList entries representing each season
  interface AnimeSeasonEntry {
    anilistId: number;
    malId: number | null;
    episodes: number;
    title: string;
    format: string;
  }
  const [animeSeasonMap, setAnimeSeasonMap] = useState<AnimeSeasonEntry[]>([]);
  const [animeEpisodesLoading, setAnimeEpisodesLoading] = useState(false);
  const [animeLanguage, setAnimeLanguage] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('movieverse_anime_language') || 'sub';
    }
    return 'sub';
  });
  const [audioLanguage, setAudioLanguage] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('movieverse_preferred_audio_language') || 'English';
    }
    return 'English';
  });
  // User's default preferred subtitle language ('English', 'Spanish', etc., or 'None')
  const [preferredSubtitleLanguage, setPreferredSubtitleLanguage] = useState(() => {
    if (typeof window !== 'undefined') {
      // Purge any stale global subtitle delay from previous sessions
      try { localStorage.removeItem("movieverse_subtitle_delay"); } catch (e) { }
      return localStorage.getItem('movieverse_preferred_subtitle_language') || 'English';
    }
    return 'English';
  });

  // Active subtitle track for the CURRENT video title/episode ('None' if not active or not available)
  const [subtitleLanguage, setSubtitleLanguage] = useState<string>('None');

  // EncDec server states
  const [encDecServers, setEncDecServers] = useState<string[]>([]);
  const [selectedEncDecServer, setSelectedEncDecServer] = useState<string>('');
  const [selectedVideasyServer, setSelectedVideasyServer] = useState('Hydrogen');
  const [useMegaplayBackup, setUseMegaplayBackup] = useState(false);

  // Server Selector Modal & Verified Playback states
  const [verifiedPlaybackServers, setVerifiedPlaybackServers] = useState<Record<string, boolean>>({});
  const [isServerModalOpen, setIsServerModalOpen] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);

  // Automatically mark provider as watchprogress-verified when playback/progress starts
  useEffect(() => {
    if ((playerCurrentTime > 0 || isPlaying) && selectedProviderId) {
      setVerifiedPlaybackServers(prev => {
        if (prev[selectedProviderId]) return prev;
        return { ...prev, [selectedProviderId]: true };
      });
    }
  }, [playerCurrentTime, isPlaying, selectedProviderId]);

  const ServerIcon = ({ size = 16 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-white">
      <rect x="2" y="3" width="20" height="8" rx="2" ry="2" />
      <rect x="2" y="13" width="20" height="8" rx="2" ry="2" />
      <line x1="6" y1="7" x2="6.01" y2="7" />
      <line x1="6" y1="17" x2="6.01" y2="17" />
      <line x1="10" y1="7" x2="10.01" y2="7" />
      <line x1="10" y1="17" x2="10.01" y2="17" />
    </svg>
  );

  const getServerDetails = (serverName: string) => {
    const nameLower = serverName.toLowerCase();
    let countryCode = 'us';
    let langLabel = 'US';

    if (
      nameLower.includes('hindi') ||
      nameLower.includes('tamil') ||
      nameLower.includes('telugu') ||
      nameLower.includes('bolly') ||
      nameLower.includes('hdhub') ||
      nameLower.includes('moviesmod') ||
      nameLower.includes('moviesdrive') ||
      nameLower.includes('4khdhub') ||
      nameLower.includes('filmy') ||
      nameLower.includes('hind') ||
      nameLower.includes('asia')
    ) {
      countryCode = 'in';
      langLabel = 'IN';
    } else if (nameLower.includes('french') || nameLower.includes('fr')) {
      countryCode = 'fr';
      langLabel = 'FR';
    } else if (nameLower.includes('spanish') || nameLower.includes('es')) {
      countryCode = 'es';
      langLabel = 'ES';
    } else if (nameLower.includes('brazil') || nameLower.includes('portuguese') || nameLower.includes('br') || nameLower.includes('pt') || nameLower.includes('raze')) {
      countryCode = 'br';
      langLabel = 'BR';
    } else if (nameLower.includes('arab') || nameLower.includes('sa')) {
      countryCode = 'sa';
      langLabel = 'AR';
    } else if (
      nameLower.includes('ae') ||
      nameLower.includes('vidfast') ||
      nameLower.includes('vidpro') ||
      nameLower.includes('vidnest') ||
      nameLower.includes('drive') ||
      nameLower.includes('bravo') ||
      nameLower.includes('vidking') ||
      nameLower.includes('rip') ||
      nameLower.includes('111') ||
      nameLower.includes('4k') ||
      nameLower.includes('anime')
    ) {
      countryCode = 'gb';
      langLabel = 'GB';
    }

    return { countryCode, langLabel, flagUrl: `https://flagcdn.com/w40/${countryCode}.png` };
  };

  const [serverStatuses, setServerStatuses] = useState<Record<string, 'online' | 'offline' | 'checking'>>({});

  const probeServerStatus = useCallback(async (prov: Provider) => {
    if (verifiedPlaybackServers[prov.id] || (prov.id === selectedProviderId && (isPlaying || playerCurrentTime > 0))) {
      setServerStatuses(prev => ({ ...prev, [prov.id]: 'online' }));
      setAutoProbeBadges(prev => ({ ...prev, [prov.id]: { status: 'playing', label: prov.name } }));
      return;
    }
    setServerStatuses(prev => ({ ...prev, [prov.id]: 'checking' }));
    try {
      const isTvShow = mediaType === 'tv' || (isAnime && mediaType !== 'movie');
      const targetId = getEffectiveTmdbId(prov.id);
      const url = isTvShow
        ? prov.getTvUrl(targetId, currentSeason, currentEpisode, activeColor, 0, isAnime, anilistId, animeLanguage, audioLanguage, subtitleLanguage)
        : prov.getMovieUrl(targetId, activeColor, 0, isAnime, anilistId, animeLanguage, audioLanguage, subtitleLanguage);

      if (!url || !url.startsWith('http')) {
        setServerStatuses(prev => ({ ...prev, [prov.id]: 'offline' }));
        return;
      }

      const startTime = performance.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      await fetch(url, { method: 'HEAD', mode: 'no-cors', signal: controller.signal });
      clearTimeout(timeoutId);
      const latency = Math.round(performance.now() - startTime);

      setServerStatuses(prev => ({ ...prev, [prov.id]: 'online' }));
      setAutoProbeBadges(prev => ({ ...prev, [prov.id]: { status: 'playing', latency, label: prov.name } }));
    } catch (e) {
      setServerStatuses(prev => ({ ...prev, [prov.id]: 'offline' }));
      setAutoProbeBadges(prev => ({ ...prev, [prov.id]: { status: 'failed', label: prov.name } }));
    }
  }, [tmdbId, mediaType, currentSeason, currentEpisode, activeColor, isAnime, anilistId, animeLanguage, audioLanguage, subtitleLanguage, selectedProviderId, isPlaying, playerCurrentTime, verifiedPlaybackServers]);

  useEffect(() => {
    if (!isServerModalOpen) return;
    const filtered = getFilteredProviders(isAnime, isWatchParty, isAnimeDirect);
    filtered.forEach((prov) => {
      if (serverStatuses[prov.id] && serverStatuses[prov.id] !== 'checking') return;
      probeServerStatus(prov);
    });
  }, [isServerModalOpen, isAnime, isWatchParty, isAnimeDirect, probeServerStatus, serverStatuses]);

  useEffect(() => {
    if (providerId) {
      if (!isAnime && (providerId === 'vidnest_animepahe' || providerId?.startsWith('megaplay') || providerId === 'encdec_animekai')) {
        return;
      }
      const prov = PROVIDERS.find(p => p.id === providerId);
      if (!prov) {
        return;
      }
      if (isAnime && !getFilteredProviders(true, isWatchParty, isAnimeDirect).some(p => p.id === providerId)) {
        return;
      }
      if (isWatchParty && !prov.supportsPostMessage) {
        return;
      }
      setSelectedProviderId(providerId);
    }
  }, [providerId, isWatchParty, isAnime, isAnimeDirect]);

  // Ensure non-anime never stays on anime-only providers
  useEffect(() => {
    if (!isAnime && (selectedProviderId === 'vidnest_animepahe' || selectedProviderId?.startsWith('megaplay') || selectedProviderId === 'encdec_animekai')) {
      setSelectedProviderId('vidstuck');
    }
  }, [isAnime, selectedProviderId]);

  // ── AUTO SERVER PROBE & PLAY PROGRESS SELECTION STATES ──────────
  const [isAutoProbing, setIsAutoProbing] = useState<boolean>(false);
  const [autoProbeStatus, setAutoProbeStatus] = useState<string>('Benchmarking streaming servers in parallel...');
  const [autoProbeBadges, setAutoProbeBadges] = useState<Record<string, { status: 'testing' | 'playing' | 'failed', latency?: number, label: string }>>({});
  const [autoPlayingServerId, setAutoPlayingServerId] = useState<string>(() => {
    if (isAnime || isAnimeDirect) return 'vidnest_animepahe';
    return 'vidstuck';
  });

  const animeProvidersList = useMemo(() => {
    return getFilteredProviders(true, isWatchParty, true).filter(p => p.id !== 'auto');
  }, [isWatchParty]);

  const movieProvidersList = useMemo(() => {
    return getFilteredProviders(false, isWatchParty, false);
  }, [isWatchParty]);

  const displayProviders = isAnime ? animeProvidersList : movieProvidersList;

  const activeEffectiveServerId = useMemo(() => {
    if (selectedProviderId && selectedProviderId !== 'auto' && displayProviders.some(p => p.id === selectedProviderId)) {
      return selectedProviderId;
    }
    if (autoPlayingServerId && displayProviders.some(p => p.id === autoPlayingServerId)) {
      return autoPlayingServerId;
    }
    const defaultId = (isAnime || isAnimeDirect) ? 'vidnest_animepahe' : 'vidstuck';
    if (displayProviders.some(p => p.id === defaultId)) {
      return defaultId;
    }
    return displayProviders[0]?.id || defaultId;
  }, [selectedProviderId, autoPlayingServerId, displayProviders, isAnime, isAnimeDirect]);

  // Automatically heal and synchronize selectedProviderId if legacy or invalid
  useEffect(() => {
    if (!selectedProviderId || (!displayProviders.some(p => p.id === selectedProviderId) && selectedProviderId !== 'auto')) {
      setSelectedProviderId(activeEffectiveServerId);
      if (typeof window !== 'undefined') {
        const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
        localStorage.setItem(key, activeEffectiveServerId);
      }
    }
  }, [selectedProviderId, displayProviders, activeEffectiveServerId, isAnime]);


  // Native video source loader for MP4/MKV/HLS streams (including Torrent Swarm Stream)
  useEffect(() => {
    if (!anivexaStreamUrl || !videoRef.current) return;
    const video = videoRef.current;
    video.autoplay = true;

    const startPlayback = () => {
      video.play().then(() => {
        setIsPlaying(true);
      }).catch(e => {
        console.warn('Native video play fallback notice:', e);
        // Fallback: try muted autoplay if unmuted was blocked by browser
        video.muted = true;
        video.play().then(() => setIsPlaying(true)).catch(() => { });
      });
    };

    if (anivexaStreamUrl.includes('.m3u8')) {
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true });
        hls.loadSource(anivexaStreamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          startPlayback();
        });
        return () => { hls.destroy(); };
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = anivexaStreamUrl;
        startPlayback();
      }
    } else {
      video.src = anivexaStreamUrl;
      startPlayback();
    }
  }, [anivexaStreamUrl]);

  const runAutoServerProbe = useCallback(async () => {
    setIsAutoProbing(true);
    setAutoProbeStatus('Benchmarking playback routes across servers...');

    const candidateIds = getFilteredProviders(isAnime, isWatchParty, isAnimeDirect)
      .filter(p => p.id !== 'auto')
      .map(p => p.id);

    const initialBadges: Record<string, { status: 'testing' | 'playing' | 'failed', latency?: number, label: string }> = {};
    candidateIds.forEach(id => {
      const prov = PROVIDERS.find(p => p.id === id);
      initialBadges[id] = { status: 'testing', label: prov?.name || id };
    });
    setAutoProbeBadges(initialBadges);

    // 1. Probe Native Direct HLS Scraper (Highest Priority)
    const probeDirectHLS = async (): Promise<string | null> => {
      try {
        const targetId = resolvedTmdbId || tmdbId;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1800);
        const res = await fetch(`/api/stream?tmdbId=${targetId}&mediaType=${mediaType || 'movie'}&season=${currentSeason || 1}&episode=${currentEpisode || 1}`, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (res.ok) {
          const json = await res.json();
          if (json.streamUrl || json.url) {
            return json.provider || 'cinesrc';
          }
        }
      } catch (e) {
        // failover to embed latency probes
      }
      return null;
    };

    // 2. Parallel Ping Probe across Embed Providers
    const probeEmbedLatency = async (id: string, urlGetter: () => string): Promise<{ id: string; latency: number; ok: boolean }> => {
      const startTime = performance.now();
      try {
        const url = urlGetter();
        if (!url) return { id, latency: 9999, ok: false };
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        await fetch(url, { method: 'HEAD', mode: 'no-cors', signal: controller.signal });
        clearTimeout(timeoutId);
        const latency = Math.round(performance.now() - startTime);
        return { id, latency, ok: true };
      } catch (e) {
        return { id, latency: Math.round(performance.now() - startTime), ok: false };
      }
    };

    try {
      // 1. Priority 1: Direct HLS Stream
      const hlsWinner = await probeDirectHLS();
      if (hlsWinner && candidateIds.includes(hlsWinner)) {
        setAutoProbeBadges(prev => ({
          ...prev,
          [hlsWinner]: { status: 'playing', latency: 85, label: PROVIDERS.find(p => p.id === hlsWinner)?.name || 'Direct Stream' }
        }));
        setAutoProbeStatus(`Selected fastest verified server: ${PROVIDERS.find(p => p.id === hlsWinner)?.name || 'Direct Stream'}`);
        setAutoPlayingServerId(hlsWinner);
        setTimeout(() => setIsAutoProbing(false), 900);
        return;
      }

      // 2. Priority 2: Previously Verified WatchProgress Server
      const verifiedWinner = candidateIds.find(id => verifiedPlaybackServers[id]);
      if (verifiedWinner) {
        setAutoProbeBadges(prev => ({
          ...prev,
          [verifiedWinner]: { status: 'playing', latency: 90, label: PROVIDERS.find(p => p.id === verifiedWinner)?.name || verifiedWinner }
        }));
        setAutoProbeStatus(`Selected verified server: ${PROVIDERS.find(p => p.id === verifiedWinner)?.name || verifiedWinner}`);
        setAutoPlayingServerId(verifiedWinner);
        setTimeout(() => setIsAutoProbing(false), 900);
        return;
      }

      // 3. Priority 3: Embed Server Latency & Probe Response
      const probePromises = candidateIds.map(id => {
        const prov = PROVIDERS.find(p => p.id === id);
        if (!prov) return Promise.resolve({ id, latency: 9999, ok: false });
        const targetId = getEffectiveTmdbId(id);
        const getUrl = () => mediaType === 'tv'
          ? prov.getTvUrl(targetId, currentSeason || 1, currentEpisode || 1, activeColor || 'EF4444')
          : prov.getMovieUrl(targetId, activeColor || 'EF4444');
        return probeEmbedLatency(id, getUrl);
      });

      const results = await Promise.all(probePromises);
      const workingResults = results.filter(r => r.ok).sort((a, b) => a.latency - b.latency);

      if (workingResults.length > 0) {
        const winner = workingResults[0];

        setAutoProbeBadges(prev => {
          const updated = { ...prev };
          workingResults.forEach(r => {
            updated[r.id] = {
              status: r.id === winner.id ? 'playing' : 'testing',
              latency: r.latency,
              label: PROVIDERS.find(p => p.id === r.id)?.name || r.id
            };
          });
          return updated;
        });

        setAutoProbeStatus(`Selected fastest server: ${PROVIDERS.find(p => p.id === winner.id)?.name} (${winner.latency}ms)`);
        setAutoPlayingServerId(winner.id);
        setTimeout(() => setIsAutoProbing(false), 1000);
        return;
      }
    } catch (e) {
      console.warn("Auto probe exception:", e);
    }

    const fallbackId = (isAnime || isAnimeDirect) ? 'vidnest_animepahe' : 'vidstuck';
    setAutoPlayingServerId(fallbackId);
    setAutoProbeStatus(`Routing to primary server: ${PROVIDERS.find(p => p.id === fallbackId)?.name || 'VidStuck'}`);
    setTimeout(() => setIsAutoProbing(false), 1000);
  }, [tmdbId, mediaType, currentSeason, currentEpisode, activeColor, isAnime, isWatchParty, isAnimeDirect, verifiedPlaybackServers]);

  // Trigger auto server probe whenever selectedProviderId === 'auto'
  useEffect(() => {
    if (selectedProviderId === 'auto') {
      runAutoServerProbe();
    }
  }, [selectedProviderId, runAutoServerProbe]);



  // --- Custom Controls PostMessage Helpers ---
  const sendPlayerCommand = useCallback((command: string, params?: Record<string, any>) => {
    if (!iframeRef.current?.contentWindow) return;
    try {
      const win = iframeRef.current.contentWindow;
      const data = { command, ...params };

      // Standard objects and stringified commands
      win.postMessage(data, '*');
      win.postMessage(JSON.stringify(data), '*');

      // Alternative formats using 'type'
      const typeData = { type: command, ...params };
      win.postMessage(typeData, '*');
      win.postMessage(JSON.stringify(typeData), '*');

      // ZXC-specific control command events
      if (command === 'play') {
        win.postMessage({ type: 'VIDEO_PLAY' }, '*');
        win.postMessage(JSON.stringify({ type: 'VIDEO_PLAY' }), '*');
      } else if (command === 'pause') {
        win.postMessage({ type: 'VIDEO_PAUSE' }, '*');
        win.postMessage(JSON.stringify({ type: 'VIDEO_PAUSE' }), '*');
      }
    } catch (e) {
      console.warn("Failed to send postMessage command to player iframe", e);
    }
  }, []);

  const sendCineSrcCommand = useCallback((command: string, args: any[] = []) => {
    if (!iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage({
      type: 'cinesrc:command',
      command,
      args
    }, 'https://cinesrc.st');
  }, []);



  const isTV = false;

  // Custom controls derived values & refs
  const currentProvider = PROVIDERS.find(p => p.id === activeEffectiveServerId);
  const [fallbackToNativeVideasy, setFallbackToNativeVideasy] = useState(false);
  const [fallbackToIframe, setFallbackToIframe] = useState(false);
  const isCineSrc = selectedProviderId === 'cinesrc' || activeEffectiveServerId === 'cinesrc';
  const isCineSrcCustom = false;
  const isVidFastCustom = false;

  const isIframeCustomControls = isCineSrcCustom;
  const isNativeStreamUrl = !!anivexaStreamUrl;
  const useCustomControls = (selectedProviderId.startsWith('encdec') || isIframeCustomControls || isNativeStreamUrl) && !fallbackToIframe;
  const isPlayingRef = useRef(false);
  const isSeekingRef = useRef(false);
  const playerDurationRef = useRef(0);
  const lastFetchedKeyRef = useRef('');
  const lastFallbackToNativeVideasyRef = useRef(false);
  const lastTapRef = useRef<{ time: number; x: number } | null>(null);


  // Custom player improved options states
  const [customQualities, setCustomQualities] = useState<any[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<string>('1080p');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [overlayFeedback, setOverlayFeedback] = useState<{ text: string; icon: string; visible: boolean }>({ text: '', icon: '', visible: false });
  const [showNextCountdown, setShowNextCountdown] = useState(false);
  const [nextCountdownTime, setNextCountdownTime] = useState(15);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsView, setSettingsView] = useState<'main' | 'subtitles' | 'language' | 'speed' | 'providers' | 'servers' | 'quality' | 'aspectRatio' | 'brightness' | 'mirror' | 'subtitle-styling' | 'subtitle-timeline' | 'download'>('main');
  const [activeSubtitleCues, setActiveSubtitleCues] = useState<any[]>([]);
  const [currentSubtitleText, setCurrentSubtitleText] = useState<string>('');
  const [aspectRatio, setAspectRatio] = useState<'contain' | 'cover' | 'fill'>('contain');
  const [brightness, setBrightness] = useState<number>(100);
  const [isMirrored, setIsMirrored] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isEpisodesOverlayOpen, setIsEpisodesOverlayOpen] = useState(false);
  const [episodeSearchQuery, setEpisodeSearchQuery] = useState('');
  const [isAutoplayEnabled, setIsAutoplayEnabled] = useState(true);
  const [detectedAudioLanguages, setDetectedAudioLanguages] = useState<string[]>([]);
  const [hlsManifestLoaded, setHlsManifestLoaded] = useState(false);

  // Screen Wake Lock & Active State:
  // Keeps display awake, inhibits screen timeout, and prevents sleep/dimming while movie is playing
  const isPlaybackActive = useCustomControls
    ? (isPlaying || isBuffering)
    : (isPlaying || (!iframeLoading && !!embedUrl));

  useScreenWakeLock({
    isActive: isPlaybackActive,
    title: title || details?.title || details?.name,
    season: mediaType === 'tv' ? currentSeason : undefined,
    episode: mediaType === 'tv' ? currentEpisode : undefined,
    artworkUrl: details?.poster_path
      ? (details.poster_path.startsWith('http') ? details.poster_path : `${TMDB_IMAGE_BASE}${details.poster_path}`)
      : undefined
  });

  // Subtitle Customization states
  const [subSize, setSubSize] = useState<'small' | 'medium' | 'large' | 'xlarge'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_subtitle_size') as any) || 'medium';
    }
    return 'medium';
  });
  const [subColor, setSubColor] = useState<'white' | 'yellow' | 'cyan' | 'green'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_subtitle_color') as any) || 'white';
    }
    return 'white';
  });
  const [subBg, setSubBg] = useState<'none' | 'translucent' | 'solid'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_subtitle_background') as any) || 'none';
    }
    return 'none';
  });
  const [subShadow, setSubShadow] = useState<'drop-shadow' | 'outline' | 'none'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_subtitle_shadow') as any) || 'drop-shadow';
    }
    return 'drop-shadow';
  });
  const [subCasing, setSubCasing] = useState<'smart' | 'as-is'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_subtitle_casing') as any) || 'smart';
    }
    return 'smart';
  });
  // Subtitle delay is strictly per-movie/stream session and starts at 0
  const [subDelay, setSubDelay] = useState<number>(0);

  // Timeline editor states
  const [selectedTimelineCueIndex, setSelectedTimelineCueIndex] = useState<number | null>(null);
  const [timelineSearchQuery, setTimelineSearchQuery] = useState<string>('');
  const [timelineInputVal, setTimelineInputVal] = useState<string>('');
  const [showRemainingTime, setShowRemainingTime] = useState(false);

  // Helper to match user's preferred subtitle language against available tracks
  const findMatchingSubTrack = useCallback((subs: any[], prefLang: string): any | null => {
    if (!prefLang || prefLang === 'None' || !subs || subs.length === 0) return null;
    const target = prefLang.toLowerCase().trim();

    // 1. Direct label match
    const exact = subs.find(s => {
      const lbl = (s.label || s.language || s.lang || '').toLowerCase().trim();
      return lbl === target;
    });
    if (exact) return exact;

    // 2. Comprehensive language code and alias mapping
    const langMap: Record<string, string[]> = {
      english: ['en', 'eng', 'english'],
      spanish: ['es', 'spa', 'esp', 'spanish', 'castilian', 'español'],
      french: ['fr', 'fra', 'fre', 'french', 'français'],
      german: ['de', 'deu', 'ger', 'german', 'deutsch'],
      italian: ['it', 'ita', 'italian', 'italiano'],
      portuguese: ['pt', 'por', 'portuguese', 'português'],
      russian: ['ru', 'rus', 'russian'],
      hindi: ['hi', 'hin', 'hindi'],
      japanese: ['ja', 'jpn', 'japanese'],
      chinese: ['zh', 'chi', 'zho', 'chinese'],
      arabic: ['ar', 'ara', 'arabic'],
      korean: ['ko', 'kor', 'korean']
    };

    let targetCodes: string[] = [target];
    for (const [key, aliases] of Object.entries(langMap)) {
      if (key === target || aliases.some(a => target.includes(a))) {
        targetCodes = aliases;
        break;
      }
    }

    return subs.find(s => {
      const sLang = (s.lang || '').toLowerCase().trim();
      const sLanguage = (s.language || '').toLowerCase().trim();
      const sLabel = (s.label || '').toLowerCase().trim();
      return targetCodes.some(code =>
        sLang === code ||
        sLanguage.startsWith(code) ||
        sLabel.includes(code)
      );
    }) || null;
  }, []);

  // Reset per-movie playback states, subtitle timing & delay when title or episode changes
  useEffect(() => {
    setSubDelay(0);
    try { localStorage.removeItem("movieverse_subtitle_delay"); } catch (e) { }
    setSelectedTimelineCueIndex(null);
    setTimelineSearchQuery('');
    setTimelineInputVal('');
    setBrightness(100);
    setIsMirrored(false);
    setPlaybackSpeed(1.0);
    setAspectRatio('contain');
    setActiveSubtitleCues([]);
    setCurrentSubtitleText('');
    setSubtitleLanguage('None');
  }, [tmdbId, mediaType, currentSeason, currentEpisode]);

  // Synchronize available subtitles with preferred language
  useEffect(() => {
    if (preferredSubtitleLanguage === 'None') {
      setSubtitleLanguage('None');
      return;
    }

    if (!anivexaSubtitles || anivexaSubtitles.length === 0) {
      setSubtitleLanguage('None');
      return;
    }

    // If current subtitle is already valid in anivexaSubtitles, keep it
    const currentStillValid = anivexaSubtitles.some(
      s => (s.label || s.language || s.lang || '').toLowerCase() === subtitleLanguage.toLowerCase()
    );
    if (subtitleLanguage !== 'None' && currentStillValid) {
      return;
    }

    // Try finding matching subtitle in available tracks
    const matched = findMatchingSubTrack(anivexaSubtitles, preferredSubtitleLanguage);
    if (matched) {
      const activeLabel = matched.label || matched.language || matched.lang || 'English';
      setSubtitleLanguage(activeLabel);
    } else {
      // Preferred subtitle is not available in this title!
      setSubtitleLanguage('None');
    }
  }, [anivexaSubtitles, preferredSubtitleLanguage, findMatchingSubTrack, subtitleLanguage]);

  // Chromecast states
  const [isCasting, setIsCasting] = useState(false);
  const [castDeviceName, setCastDeviceName] = useState('');
  const [isCastApiAvailable, setIsCastApiAvailable] = useState(false);

  // Initialize Chromecast SDK in MoviePlayer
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
                // Pause local playback
                const video = videoRef.current;
                if (video && !video.paused) {
                  video.pause();
                }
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
        console.warn("Failed to initialize Chromecast SDK in MoviePlayer:", err);
      }
    };

    if ((window as any).chrome?.cast && (window as any).cast?.framework) {
      initializeCast();
    } else {
      const existingCallback = (window as any).__onGCastApiAvailable;
      (window as any).__onGCastApiAvailable = (isAvailable: boolean) => {
        if (existingCallback) existingCallback(isAvailable);
        if (isAvailable) {
          initializeCast();
        }
      };
    }
  }, []);

  const handleStartCast = async () => {
    try {
      const castContext = (window as any).cast?.framework?.CastContext.getInstance();
      if (!castContext) {
        showToast("Cast API not available.");
        return;
      }

      let session = castContext.getCurrentSession();
      if (!session) {
        await castContext.requestSession();
        session = castContext.getCurrentSession();
      }

      if (session) {
        showToast("Connected to TV!");
      }
    } catch (err) {
      console.error("Failed to request Cast session:", err);
      showToast("Connection failed.");
    }
  };

  const handleStopCast = () => {
    try {
      const castContext = (window as any).cast?.framework?.CastContext.getInstance();
      if (castContext) {
        castContext.endCurrentSession(true);
        setIsCasting(false);
        setCastDeviceName("");
        showToast("Casting stopped");
      }
    } catch (e) {
      console.warn("Failed to stop cast session:", e);
    }
  };

  const handleCastPlayPause = () => {
    try {
      const session = (window as any).cast?.framework?.CastContext.getInstance()?.getCurrentSession();
      const mediaSession = session?.getSessionObj()?.media?.[0];
      if (mediaSession) {
        if (isPlaying) {
          mediaSession.pause(null, () => setIsPlaying(false), (err: any) => console.error(err));
        } else {
          mediaSession.play(null, () => setIsPlaying(true), (err: any) => console.error(err));
        }
      }
    } catch (e) {
      console.warn("Error toggling cast playback:", e);
    }
  };

  // Automatically cast stream when casting is active and stream URL resolves
  useEffect(() => {
    if (isCasting && anivexaStreamUrl) {
      const castContext = (window as any).cast?.framework?.CastContext.getInstance();
      const session = castContext?.getCurrentSession();
      if (session) {
        let contentType = 'video/mp4';
        if (anivexaStreamUrl.includes('.m3u8')) {
          contentType = 'application/x-mpegURL';
        }

        const mediaInfo = new (window as any).chrome.cast.media.MediaInfo(
          anivexaStreamUrl,
          contentType
        );

        const metadata = new (window as any).chrome.cast.media.GenericMediaMetadata();
        metadata.title = title || "MovieVerse Video";
        metadata.subtitle = `Streaming via MovieVerse`;
        metadata.images = [{ url: "https://placehold.co/1080x1920" }];
        mediaInfo.metadata = metadata;

        const request = new (window as any).chrome.cast.media.LoadRequest(mediaInfo);
        const video = videoRef.current;
        const currentTime = video ? video.currentTime : playerCurrentTime;
        if (currentTime > 0) {
          request.currentTime = currentTime;
        }

        session.loadMedia(request).then(
          () => {
            console.log('Media loaded successfully on Chromecast from Player');
            showToast(`Casting to ${castDeviceName || 'TV'}`);
            setIsPlaying(true);
            if (video) {
              video.pause();
            }
          },
          (e: any) => {
            console.warn('Failed to load Cast media from Player:', e);
            showToast("Failed to cast stream to TV.");
          }
        );
      }
    }
  }, [anivexaStreamUrl, isCasting, castDeviceName, title]);

  // Synchronize VidEasy server based on selected audio language
  useEffect(() => {
    if (selectedProviderId === 'videasy_adfree') {
      const langLower = audioLanguage.toLowerCase();
      if (langLower === 'hindi') {
        setSelectedVideasyServer('Fade (Hindi)');
      } else if (langLower === 'spanish') {
        setSelectedVideasyServer('Omen (Spanish)');
      } else if (langLower === 'portuguese') {
        setSelectedVideasyServer('Raze (Portuguese)');
      } else if (langLower === 'german') {
        setSelectedVideasyServer('Killjoy (German)');
      } else if (langLower === 'english') {
        const foreignDubs = ['Fade (Hindi)', 'Omen (Spanish)', 'Raze (Portuguese)', 'Killjoy (German)'];
        if (foreignDubs.includes(selectedVideasyServer)) {
          setSelectedVideasyServer('Hydrogen');
        }
      }
    }
  }, [audioLanguage, selectedProviderId]);

  // OpenSubtitles settings states removed (using environment variables directly)

  // Fetch OpenSubtitles subtitles directly using server-side env keys
  useEffect(() => {
    if (!tmdbId || !useCustomControls) return;

    let isMounted = true;
    const fetchOpenSubtitles = async () => {
      try {
        const params = new URLSearchParams({
          action: 'search',
          tmdbId: String(tmdbId),
          mediaType: mediaType,
          languages: 'en,es,hi,fr,pt,ru'
        });
        if (mediaType === 'tv') {
          params.append('seasonId', String(currentSeason));
          params.append('episodeId', String(currentEpisode));
        }

        const res = await window.fetch(`/api/opensubtitles?${params.toString()}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          console.warn("OpenSubtitles Search Error:", errData.error || "Failed to fetch");
          return;
        }

        const payload = await res.json();
        if (!isMounted) return;

        if (payload.data && payload.data.length > 0) {
          const osSubs = payload.data.map((item: any) => {
            const file = item.attributes.files?.[0];
            if (!file) return null;

            const release = item.attributes.release || '';
            const cleanRelease = release ? ` - ${release.split(/[.\s_-]/).slice(0, 3).join('.')}` : '';
            const langName = item.attributes.language || 'unknown';

            return {
              url: `/api/opensubtitles?action=download&fileId=${file.file_id}`,
              language: `${langName.toUpperCase()}${cleanRelease}`,
              lang: langName,
              isOS: true
            };
          }).filter(Boolean);

          setAnivexaSubtitles(prev => {
            const filteredPrev = prev.filter(s => !s.isOS);
            const combined = [...filteredPrev, ...osSubs];
            return combined.filter((sub: any, idx: number, self: any[]) => {
              const label = sub.label || sub.language || sub.lang || '';
              return self.findIndex(s => (s.label || s.language || s.lang || '') === label) === idx;
            });
          });
        }
      } catch (err) {
        console.warn("OpenSubtitles Fetch Error:", err);
      }
    };

    fetchOpenSubtitles();
    return () => { isMounted = false; };
  }, [tmdbId, mediaType, currentSeason, currentEpisode, useCustomControls]);

  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextCountdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Removed old anivexa local meta fetching hooks. We now use AnimeKai from EncDec via api/encdec.ts.

  // Bind video element events to state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !useCustomControls) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onTimeUpdate = () => {
      if (!isSeeking) {
        setPlayerCurrentTime(video.currentTime);
        currentProgressRef.current = video.currentTime;
      }
    };
    const onDurationChange = () => setPlayerDuration(video.duration);
    const onVolumeChange = () => {
      setPlayerVolume(video.volume);
      setPlayerMuted(video.muted);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlayingEvent = () => setIsBuffering(false);
    const onSeeked = () => setIsBuffering(false);
    const onSeeking = () => setIsBuffering(true);

    // Keep reference on global window to prevent tab discarding by browser memory savers
    if (typeof window !== 'undefined') {
      (window as any)._movieverseActiveVideo = video;
    }

    const updateNativeAudioTracks = () => {
      const nativeTracks = (video as any).audioTracks;
      if (nativeTracks && nativeTracks.length > 0) {
        const tracksList = [];
        for (let i = 0; i < nativeTracks.length; i++) {
          tracksList.push({
            id: i,
            name: nativeTracks[i].label || '',
            lang: nativeTracks[i].language || ''
          });
        }
        const available = ['English', 'Hindi', 'Spanish', 'Japanese', 'French', 'German', 'Portuguese', 'Russian'].filter(lang => {
          return getAudioTrackIndexForLanguage(tracksList, lang) !== -1;
        });
        setDetectedAudioLanguages(available);
        setHlsManifestLoaded(true);

        const preferredLang = localStorage.getItem('movieverse_preferred_audio_language') || audioLanguage;
        switchNativeAudioTrack(video, preferredLang);
      }
    };

    const onLoadedMetadata = () => {
      setPlayerDuration(video.duration);
      updateNativeAudioTracks();
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlayingEvent);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('seeking', onSeeking);

    const nativeTracks = (video as any).audioTracks;
    if (nativeTracks) {
      nativeTracks.addEventListener('addtrack', updateNativeAudioTracks);
      nativeTracks.addEventListener('removetrack', updateNativeAudioTracks);
    }

    return () => {
      if (typeof window !== 'undefined' && (window as any)._movieverseActiveVideo === video) {
        (window as any)._movieverseActiveVideo = null;
      }
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlayingEvent);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('seeking', onSeeking);

      if (nativeTracks) {
        nativeTracks.removeEventListener('addtrack', updateNativeAudioTracks);
        nativeTracks.removeEventListener('removetrack', updateNativeAudioTracks);
      }
    };
  }, [selectedProviderId, isSeeking, anivexaStreamUrl, useCustomControls, audioLanguage]);

  // Hls.js player initialization and lifecycle management
  useEffect(() => {
    if (!useCustomControls || !anivexaStreamUrl) return;

    const video = videoRef.current;
    if (!video) return;

    setPlayerCurrentTime(0);
    setPlayerDuration(0);

    if (Hls.isSupported()) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
      const hls = new Hls({
        maxMaxBufferLength: 30,
        enableWorker: true
      });
      hls.loadSource(anivexaStreamUrl);
      hls.attachMedia(video);
      hlsRef.current = hls;

      const updateAvailableAudioTracks = (hlsInstance: Hls) => {
        const tracks = hlsInstance.audioTracks || [];
        if (tracks.length > 0) {
          const available = ['English', 'Hindi', 'Spanish', 'Japanese', 'French', 'German', 'Portuguese', 'Russian'].filter(lang => {
            return getAudioTrackIndexForLanguage(tracks, lang) !== -1;
          });
          setDetectedAudioLanguages(available);
          setHlsManifestLoaded(true);

          // Auto-select preferred language on manifest loaded
          const preferredLang = localStorage.getItem('movieverse_preferred_audio_language') || audioLanguage;
          const trackIndex = getAudioTrackIndexForLanguage(tracks, preferredLang);
          if (trackIndex !== -1 && hlsInstance.audioTrack !== trackIndex) {
            hlsInstance.audioTrack = trackIndex;
          }
        } else {
          setDetectedAudioLanguages([]);
          setHlsManifestLoaded(true);
        }
      };

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        updateAvailableAudioTracks(hls);
        if (currentProgressRef.current > 0) {
          video.currentTime = currentProgressRef.current;
        }
        if (playState === 'play') {
          video.play().catch(() => { });
        }
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
        updateAvailableAudioTracks(hls);
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setAnivexaError("Fatal HLS playback error. Try another server.");
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = anivexaStreamUrl;
      video.addEventListener('loadedmetadata', () => {
        if (currentProgressRef.current > 0) {
          video.currentTime = currentProgressRef.current;
        }
        if (playState === 'play') {
          video.play().catch(() => { });
        }
      });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      setHlsManifestLoaded(false);
      setDetectedAudioLanguages([]);
    };
  }, [selectedProviderId, anivexaStreamUrl, playState]);

  // --- Custom Player Advanced Functions & Effects ---

  const showOverlayFeedback = (text: string, icon: string = '') => {
    // Disabled visual overlay feedback per user request
    return;
  };

  const changePlaybackSpeed = (speed: number) => {
    if (isCineSrcCustom) {
      sendCineSrcCommand('setPlaybackRate', [speed]);
    } else if (isVidFastCustom) {
      sendPlayerCommand('speed', { speed });
    } else {
      const video = videoRef.current;
      if (video) {
        video.playbackRate = speed;
      }
    }
    setPlaybackSpeed(speed);
    showOverlayFeedback(`${speed}x Speed`);
  };

  const handleQualityChange = (qualityName: string) => {
    const matched = customQualities.find(s => s.quality === qualityName);
    const getProxiedUrl = (url: string) => {
      if (selectedProviderId.startsWith('encdec') && url && url.startsWith('http')) {
        return `/api/m3u8-proxy?url=${encodeURIComponent(url)}`;
      }
      return url;
    };
    if (matched) {
      const proxiedUrl = getProxiedUrl(matched.url);
      if (proxiedUrl !== anivexaStreamUrl) {
        const video = videoRef.current;
        if (video) {
          currentProgressRef.current = video.currentTime;
        }
        setSelectedQuality(qualityName);
        setAnivexaStreamUrl(proxiedUrl);
        localStorage.setItem('movieverse_preferred_quality', qualityName);
        showOverlayFeedback(qualityName);
      }
    }
  };

  // Sync playback speed whenever stream URL resolves or speed state updates
  useEffect(() => {
    if (isCineSrcCustom) {
      sendCineSrcCommand('setPlaybackRate', [playbackSpeed]);
    } else if (isVidFastCustom) {
      sendPlayerCommand('speed', { speed: playbackSpeed });
    } else {
      const video = videoRef.current;
      if (video) {
        video.playbackRate = playbackSpeed;
      }
    }
  }, [anivexaStreamUrl, playbackSpeed, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom, sendPlayerCommand]);

  // Sync subtitle tracks mode with global subtitleLanguage preference
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncTracks = () => {
      const textTracks = video.textTracks;
      for (let i = 0; i < textTracks.length; i++) {
        const track = textTracks[i];
        const isMatch = subtitleLanguage !== 'None' && (
          track.label.toLowerCase() === subtitleLanguage.toLowerCase() ||
          track.language.toLowerCase() === getSubtitleCode(subtitleLanguage, 'iso').toLowerCase()
        );
        track.mode = isMatch ? (useCustomControls ? 'hidden' : 'showing') : 'disabled';
      }
    };

    // Run immediately and bind to addtrack event in case tracks load late
    syncTracks();
    video.textTracks.addEventListener('addtrack', syncTracks);
    return () => {
      video.textTracks.removeEventListener('addtrack', syncTracks);
    };
  }, [subtitleLanguage, anivexaSubtitles, anivexaStreamUrl, useCustomControls]);

  // Load & Parse WebVTT subtitle cues when a subtitle language is selected
  useEffect(() => {
    if (!useCustomControls || subtitleLanguage === 'None') {
      setActiveSubtitleCues([]);
      setCurrentSubtitleText('');
      return;
    }

    const matchedSub = anivexaSubtitles.find(
      (s) => (s.label || s.language || s.lang || '').toLowerCase() === subtitleLanguage.toLowerCase()
    );

    if (!matchedSub || !matchedSub.url) {
      setActiveSubtitleCues([]);
      setCurrentSubtitleText('');
      return;
    }

    let isMounted = true;
    const loadAndParse = async () => {
      try {
        const fetchUrl = matchedSub.url.startsWith('http')
          ? `/api/subtitles?url=${encodeURIComponent(matchedSub.url)}`
          : matchedSub.url;

        const res = await fetch(fetchUrl);
        if (!res.ok) throw new Error('Failed to load subtitle file');
        const text = await res.text();
        if (isMounted) {
          const cues = parseSubtitles(text);
          setActiveSubtitleCues(cues);
        }
      } catch (err) {
        console.warn('Error loading or parsing subtitles:', err);
        if (isMounted) {
          setActiveSubtitleCues([]);
          setCurrentSubtitleText('');
        }
      }
    };

    loadAndParse();
    return () => {
      isMounted = false;
    };
  }, [subtitleLanguage, anivexaSubtitles, useCustomControls]);

  // Synchronize subtitle text overlay with current playback time
  useEffect(() => {
    if (!useCustomControls || activeSubtitleCues.length === 0) {
      setCurrentSubtitleText('');
      return;
    }

    const time = playerCurrentTime - subDelay;
    const activeCue = activeSubtitleCues.find(cue => time >= cue.start && time <= cue.end);

    if (activeCue) {
      const text = subCasing === 'smart' ? formatSubtitleCaps(activeCue.text) : activeCue.text;
      setCurrentSubtitleText(text);
    } else {
      setCurrentSubtitleText('');
    }
  }, [playerCurrentTime, activeSubtitleCues, useCustomControls, subDelay, subCasing]);

  // Reset EncDec server states when provider or movie/episode changes
  // Reset EncDec server states when provider or movie/episode changes
  useEffect(() => {
    setSelectedEncDecServer('');
    setEncDecServers([]);
    lastFetchedKeyRef.current = '';
    setFallbackToNativeVideasy(false);
    setFallbackToIframe(false);
  }, [selectedProviderId, tmdbId, currentSeason, currentEpisode]);

  // Fetch streaming sources for videasy_adfree and encdec
  useEffect(() => {
    if (!selectedProviderId.startsWith('encdec')) return;

    let isMounted = true;
    const fetchDecryptedStream = async () => {
      const fetchKey = `${selectedProviderId}-${tmdbId}-${mediaType}-${currentSeason}-${currentEpisode}-${selectedEncDecServer}-${selectedVideasyServer}-${animeLanguage}`;
      if (lastFetchedKeyRef.current === fetchKey) return;
      lastFetchedKeyRef.current = fetchKey;

      setAnivexaLoading(true);
      setAnivexaStreamUrl('');
      setAnivexaSubtitles([]);
      setCustomQualities([]);
      setAnivexaError(null);
      setHlsManifestLoaded(false);
      setDetectedAudioLanguages([]);

      try {
        const cleanTitle = title || '';
        const params = new URLSearchParams({
          tmdbId: String(tmdbId),
          mediaType: mediaType,
          seasonId: String(currentSeason),
          episodeId: String(currentEpisode),
          title: cleanTitle
        });

        if (anilistId) {
          params.append('anilistId', String(anilistId));
        }

        if (selectedProviderId.startsWith('encdec') && selectedEncDecServer) {
          params.append('server', selectedEncDecServer);
        }

        if (selectedProviderId === 'videasy_adfree') {
          params.append('server', selectedVideasyServer);
        }

        let endpoint = '/api/videasy';
        if (selectedProviderId.startsWith('encdec')) {
          endpoint = '/api/encdec';
          const providerType = selectedProviderId.replace('encdec_', '');
          params.append('provider', providerType);
        }

        const res = await window.fetch(`${endpoint}?${params.toString()}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to resolve stream sources from provider.");
        }

        const payload = await res.json();

        if (!isMounted) return;

        if (payload.success && payload.data) {
          if (payload.data.iframeUrl) {
            setFallbackToIframe(true);
            setEmbedUrl(payload.data.iframeUrl);
            setAnivexaLoading(false);
            return;
          }
          let sources = payload.data.sources || [];
          const subs = payload.data.subtitles || [];

          if (sources.length === 0) {
            throw new Error("No video streaming sources returned from provider.");
          }

          if (selectedProviderId.startsWith('encdec')) {
            if (payload.availableServers) {
              setEncDecServers(payload.availableServers);
            }
            if (payload.provider) {
              const nextFetchKey = `${selectedProviderId}-${tmdbId}-${mediaType}-${currentSeason}-${currentEpisode}-${payload.provider}-${animeLanguage}`;
              lastFetchedKeyRef.current = nextFetchKey;
              setSelectedEncDecServer(payload.provider);
            }
          }

          setCustomQualities(sources);
          const uniqueSubs = subs.filter((sub: any, idx: number, self: any[]) => {
            const label = sub.label || sub.language || sub.lang || '';
            return self.findIndex(s => (s.label || s.language || s.lang || '') === label) === idx;
          });
          setAnivexaSubtitles(uniqueSubs);

          // Select preferred quality or fallback to first
          const preferredQuality = localStorage.getItem('movieverse_preferred_quality') || '1080p';
          let matchedSource = sources.find((s: any) => s.quality && s.quality.toLowerCase() === preferredQuality.toLowerCase())
            || sources.find((s: any) => (s.quality || s.label || '').toLowerCase().includes('1080'))
            || sources[0];

          setSelectedQuality(matchedSource.quality || matchedSource.label || 'Default');
          const getProxiedUrl = (url: string) => {
            if (selectedProviderId.startsWith('encdec') && url && url.startsWith('http')) {
              return `/api/m3u8-proxy?url=${encodeURIComponent(url)}`;
            }
            return url;
          };
          setAnivexaStreamUrl(getProxiedUrl(matchedSource.url || matchedSource.file));
        } else {
          throw new Error(payload.error || "Failed to resolve stream sources.");
        }
      } catch (err: any) {
        console.error("Decryptor Error:", err);
        if (isMounted) {
          setAnivexaError(err.message || "Failed to resolve decrypted HLS stream.");
        }
      } finally {
        if (isMounted) {
          setAnivexaLoading(false);
        }
      }
    };

    fetchDecryptedStream();
    return () => {
      isMounted = false;
    };
  }, [selectedProviderId, tmdbId, mediaType, currentSeason, currentEpisode, title, selectedEncDecServer, selectedVideasyServer, animeLanguage]);

  // Check next episode countdown logic
  const hasNextEpisode = mediaType === 'tv' && episodes.some(ep => ep.episode_number === currentEpisode + 1);

  const playNextEpisode = useCallback(() => {
    const nextEp = currentEpisode + 1;
    setCurrentEpisode(nextEp);
    if (onEpisodeChange) {
      onEpisodeChange(currentSeason, nextEp);
    }
    setShowNextCountdown(false);
    showOverlayFeedback(`S${currentSeason} E${nextEp}`, 'forward');
  }, [currentSeason, currentEpisode, onEpisodeChange]);

  useEffect(() => {
    if (!isAutoplayEnabled || !hasNextEpisode || (!selectedProviderId.startsWith('encdec') && selectedProviderId !== 'cinepro_core')) return;

    if (playerDuration > 0 && playerCurrentTime >= playerDuration - 20 && !showNextCountdown) {
      setShowNextCountdown(true);
      setNextCountdownTime(15);
    }
    if (playerDuration > 0 && playerCurrentTime < playerDuration - 20 && showNextCountdown) {
      setShowNextCountdown(false);
      if (nextCountdownTimerRef.current) {
        clearInterval(nextCountdownTimerRef.current);
        nextCountdownTimerRef.current = null;
      }
    }
  }, [playerCurrentTime, playerDuration, hasNextEpisode, showNextCountdown, selectedProviderId, isAutoplayEnabled]);

  useEffect(() => {
    if (showNextCountdown) {
      if (nextCountdownTimerRef.current) clearInterval(nextCountdownTimerRef.current);
      nextCountdownTimerRef.current = setInterval(() => {
        setNextCountdownTime(prev => {
          if (prev <= 1) {
            clearInterval(nextCountdownTimerRef.current!);
            nextCountdownTimerRef.current = null;
            setShowNextCountdown(false);
            playNextEpisode();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (nextCountdownTimerRef.current) {
        clearInterval(nextCountdownTimerRef.current);
        nextCountdownTimerRef.current = null;
      }
    }
    return () => {
      if (nextCountdownTimerRef.current) clearInterval(nextCountdownTimerRef.current);
    };
  }, [showNextCountdown, playNextEpisode]);

  // ── AniList: Build full anime season map (sequel chain) ──────────────────
  useEffect(() => {
    if (!isAnime || !title) {
      setAnilistId(null);
      setAnimeSeasonMap([]);
      return;
    }

    let active = true;
    const targetAnilistId = (details as any)?.anilistId || (details as any)?.id || (isAnimeDirect || !isTmdbSource ? tmdbId : null);
    const cacheKey = `movieverse_anilist_seasonmap_${targetAnilistId || tmdbId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed: AnimeSeasonEntry[] = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAnimeSeasonMap(parsed);

          let idx = Math.min(currentSeason - 1, parsed.length - 1);
          if (targetAnilistId) {
            const foundIdx = parsed.findIndex(e => e.anilistId === targetAnilistId);
            if (foundIdx !== -1) {
              idx = foundIdx;
              const targetSeason = foundIdx + 1;
              if (currentSeason !== targetSeason) {
                setCurrentSeason(targetSeason);
                if (onEpisodeChange) {
                  onEpisodeChange(targetSeason, currentEpisode);
                }
              }
            }
          }
          setAnilistId(parsed[idx].anilistId);
          return;
        }
      } catch { }
    }

    const fetchMediaFull = (id: number | null, search: string | null): Promise<any | null> => {
      const variables: any = { type: 'ANIME' };
      let queryStr = '';
      if (id) {
        variables.id = id;
        queryStr = `
          query ($id: Int) {
            Media(id: $id, type: ANIME) {
              id
              idMal
              episodes
              format
              title { romaji english }
              relations {
                edges {
                  relationType
                  node {
                    id
                    idMal
                    episodes
                    format
                    type
                    title { romaji english }
                    relations {
                      edges {
                        relationType
                        node { id idMal episodes format type title { romaji english } }
                      }
                    }
                  }
                }
              }
            }
          }
        `;
      } else {
        variables.search = search;
        queryStr = `
          query ($search: String) {
            Media(search: $search, type: ANIME) {
              id
              idMal
              episodes
              format
              title { romaji english }
              relations {
                edges {
                  relationType
                  node {
                    id
                    idMal
                    episodes
                    format
                    type
                    title { romaji english }
                    relations {
                      edges {
                        relationType
                        node { id idMal episodes format type title { romaji english } }
                      }
                    }
                  }
                }
              }
            }
          }
        `;
      }
      return fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: queryStr, variables })
      })
        .then(res => {
          if (!res.ok) throw new Error('AniList API failed');
          return res.json();
        })
        .then(json => json?.data?.Media || null)
        .catch(() => null);
    };

    setAnilistLoading(true);
    const cleanTitle = title.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+)\)?\s*$/i, '').trim();
    let rootMedia: any = null;

    const buildSeasonMap = async (): Promise<AnimeSeasonEntry[]> => {
      // Direct AniList ID lookup FIRST if targetAnilistId is available
      let root: any = null;
      if (targetAnilistId) {
        root = await fetchMediaFull(targetAnilistId, null);
      }
      if (!root && cleanTitle) {
        root = await fetchMediaFull(null, cleanTitle);
      }
      if (!root) return [];
      rootMedia = root;

      // Walk the full PREQUEL chain to find the very first entry
      let firstEntry = root;
      const visited = new Set<number>([root.id]);
      let current = root;
      while (true) {
        const edges = current.relations?.edges || [];
        const prequelEdge = edges.find((e: any) => e.relationType === 'PREQUEL' && e.node?.type === 'ANIME');
        if (prequelEdge?.node?.id && !visited.has(prequelEdge.node.id)) {
          visited.add(prequelEdge.node.id);
          const prev = await fetchMediaFull(prequelEdge.node.id, null);
          if (prev) {
            firstEntry = prev;
            current = prev;
          } else break;
        } else break;
      }

      // Now walk SEQUEL chain from the first entry, collecting TV/TV_SHORT/MOVIE/OVA/ONA entries
      const seasonEntries: AnimeSeasonEntry[] = [];
      const isAnimFormat = (f: string) => f === 'TV' || f === 'TV_SHORT' || f === 'MOVIE' || f === 'OVA' || f === 'ONA';

      const addEntry = (media: any) => {
        if (media && isAnimFormat(media.format)) {
          seasonEntries.push({
            anilistId: media.id,
            malId: media.idMal || null,
            episodes: media.episodes || 0,
            title: media.title?.english || media.title?.romaji || `Season ${seasonEntries.length + 1}`,
            format: media.format,
          });
        }
      };

      addEntry(firstEntry);
      visited.clear();
      visited.add(firstEntry.id);
      current = firstEntry;

      // Walk forward through sequels
      for (let i = 0; i < 30; i++) { // Safety limit
        const edges = current.relations?.edges || [];
        const sequelEdge = edges.find((e: any) => e.relationType === 'SEQUEL' && e.node?.type === 'ANIME');
        if (!sequelEdge?.node?.id || visited.has(sequelEdge.node.id)) break;

        visited.add(sequelEdge.node.id);
        const next = await fetchMediaFull(sequelEdge.node.id, null);
        if (!next) break;
        addEntry(next);
        current = next;
      }

      // Ensure rootMedia is included in seasonEntries if for some reason it wasn't caught in prequel/sequel chain
      if (rootMedia && !seasonEntries.some(e => e.anilistId === rootMedia.id)) {
        seasonEntries.unshift({
          anilistId: rootMedia.id,
          malId: rootMedia.idMal || null,
          episodes: rootMedia.episodes || 0,
          title: rootMedia.title?.english || rootMedia.title?.romaji || title || 'Anime',
          format: rootMedia.format || 'TV',
        });
      }

      return seasonEntries;
    };

    buildSeasonMap().then(entries => {
      if (!active) return;
      if (entries.length > 0) {
        setAnimeSeasonMap(entries);
        localStorage.setItem(cacheKey, JSON.stringify(entries));

        let idx = 0;
        const matchId = targetAnilistId || tmdbId;
        const foundIdx = entries.findIndex(e => e.anilistId === matchId);
        if (foundIdx !== -1) {
          idx = foundIdx;
          const targetSeason = foundIdx + 1;
          if (currentSeason !== targetSeason) {
            setCurrentSeason(targetSeason);
            if (onEpisodeChange) {
              onEpisodeChange(targetSeason, currentEpisode);
            }
          }
        } else {
          idx = Math.min(currentSeason - 1, entries.length - 1);
        }
        setAnilistId(entries[idx].anilistId);
      } else {
        // Fallback: single entry directly from targetAnilistId or rootMedia
        if (rootMedia || targetAnilistId) {
          const idToUse = targetAnilistId || (rootMedia ? rootMedia.id : tmdbId);
          const singleEntry = [{
            anilistId: idToUse,
            malId: rootMedia?.idMal || null,
            episodes: rootMedia?.episodes || 0,
            title: title || 'Anime',
            format: rootMedia?.format || 'TV',
          }];
          setAnimeSeasonMap(singleEntry);
          setAnilistId(idToUse);
        }
      }
      setAnilistLoading(false);
    });

    return () => { active = false; };
  }, [tmdbId, isAnime, title, (details as any)?.id, (details as any)?.anilistId, isAnimeDirect, isTmdbSource]);

  useEffect(() => {
    setCurrentSeason(initialSeason);
  }, [initialSeason]);

  useEffect(() => {
    setCurrentEpisode(initialEpisode);
  }, [initialEpisode]);

  useEffect(() => {
    setActiveColor(color);
  }, [color]);

  // ── Update anilistId when currentSeason changes and animeSeasonMap is available ──
  useEffect(() => {
    if (isAnime && animeSeasonMap.length > 0) {
      const idx = Math.min(currentSeason - 1, animeSeasonMap.length - 1);
      setAnilistId(animeSeasonMap[idx].anilistId);
    }
  }, [currentSeason, animeSeasonMap, isAnime]);

  // ── Fetch seasons: Use anime season map for anime (unless in TMDB mode), TMDB for non-anime ──
  useEffect(() => {
    if (mediaType === 'tv' && tmdbId) {
      if (isAnime && animeSeasonMap.length > 0 && !useTmdbMode) {
        // Use AniList entries as seasons
        const animeSeasons = animeSeasonMap.map((entry, idx) => ({
          id: entry.anilistId,
          season_number: idx + 1,
          name: entry.title,
          episode_count: entry.episodes,
          _malId: entry.malId,
          _anilistId: entry.anilistId,
        }));
        setSeasons(animeSeasons);
      } else {
        // TMDB seasons: Use details.seasons if passed, else fetch from TMDB
        if (details?.seasons && details.seasons.length > 0) {
          const validTMDBSeasons = details.seasons.filter((s: any) => s.season_number > 0);
          if (validTMDBSeasons.length > 0) {
            setSeasons(validTMDBSeasons);
            return;
          }
        }
        fetch(`${TMDB_BASE_URL}/tv/${tmdbId}?api_key=${apiKey}`)
          .then(res => res.json())
          .then(data => {
            if (data && data.seasons) {
              setSeasons(data.seasons.filter((s: any) => s.season_number > 0));
            }
          })
          .catch(err => console.error("Error fetching tv show details:", err));
      }
    }
  }, [tmdbId, mediaType, apiKey, isAnime, animeSeasonMap, useTmdbMode, details?.seasons]);

  // ── Fetch episodes: Use Consumet-first for AniList mode, TMDB for TMDB mode ──
  useEffect(() => {
    if (mediaType === 'tv' && tmdbId && currentSeason) {
      const currentKey = `${tmdbId}-${currentSeason}-${useTmdbMode ? 'tmdb' : 'anilist'}`;
      if (lastFetchedAnimeRef.current === currentKey) {
        return;
      }
      lastFetchedAnimeRef.current = currentKey;

      if (isAnime && animeSeasonMap.length > 0 && !useTmdbMode) {
        const idx = Math.min(currentSeason - 1, animeSeasonMap.length - 1);
        const entry = animeSeasonMap[idx];

        setEpisodesLoading(true);
        setAnimeEpisodesLoading(true);

        const fetchConsumetFallbackInPlayer = () => {
          fetch(`/api/anime?action=episodes&anilistId=${entry.anilistId}`)
            .then(res => res.json())
            .then(data => {
              if (data?.episodes && data.episodes.length > 0) {
                const mapped = data.episodes.map((ep: any) => ({
                  episode_number: ep.number,
                  name: ep.title || `Episode ${ep.number}`,
                  overview: ep.description || '',
                  still_path: ep.image || null,
                  air_date: ep.airdate || '',
                  id: ep.id
                }));
                setEpisodes(mapped);
                setEpisodesLoading(false);
                setAnimeEpisodesLoading(false);
              } else {
                // Fallback to TMDB
                fetch(`${TMDB_BASE_URL}/tv/${tmdbId}/season/${currentSeason}?api_key=${apiKey}`)
                  .then(res => res.json())
                  .then(data => {
                    if (data?.episodes) setEpisodes(data.episodes);
                    setEpisodesLoading(false);
                    setAnimeEpisodesLoading(false);
                  })
                  .catch(() => {
                    setEpisodesLoading(false);
                    setAnimeEpisodesLoading(false);
                  });
              }
            })
            .catch(err => {
              console.error("Error fetching Consumet episodes in player:", err);
              // Fallback to TMDB
              fetch(`${TMDB_BASE_URL}/tv/${tmdbId}/season/${currentSeason}?api_key=${apiKey}`)
                .then(res => res.json())
                .then(data => {
                  if (data?.episodes) setEpisodes(data.episodes);
                  setEpisodesLoading(false);
                  setAnimeEpisodesLoading(false);
                })
                .catch(() => {
                  setEpisodesLoading(false);
                  setAnimeEpisodesLoading(false);
                });
            });
        };

        if (entry.malId) {
          fetch(`/api/anime?action=mal-episodes&malId=${entry.malId}`)
            .then(res => res.json())
            .then(data => {
              if (data?.episodes && data.episodes.length > 0) {
                setEpisodes(data.episodes);
                setEpisodesLoading(false);
                setAnimeEpisodesLoading(false);
              } else {
                fetchConsumetFallbackInPlayer();
              }
            })
            .catch(err => {
              console.error('Error fetching anime episodes fallback:', err);
              fetchConsumetFallbackInPlayer();
            });
        } else {
          fetchConsumetFallbackInPlayer();
        }
      } else {
        // TMDB mode or Non-anime: use TMDB episodes
        setEpisodesLoading(true);
        setAnimeEpisodesLoading(false);
        fetch(`${TMDB_BASE_URL}/tv/${tmdbId}/season/${currentSeason}?api_key=${apiKey}`)
          .then(res => res.json())
          .then(data => {
            if (data?.episodes) setEpisodes(data.episodes);
            setEpisodesLoading(false);
          })
          .catch(err => {
            console.error('Error fetching TMDB episodes in player:', err);
            setEpisodesLoading(false);
          });
      }
    }
  }, [tmdbId, mediaType, currentSeason, apiKey, isAnime, animeSeasonMap, useTmdbMode]);



  const formatTime = (seconds: number): string => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const focusIframe = () => {
    if (isTV && iframeRef.current) {
      console.log("MovieVerse TV: Focusing iframe player content");
      try {
        iframeRef.current.focus();
        iframeRef.current.contentWindow?.focus();
      } catch (e) {
        console.warn("MovieVerse TV: Failed to focus player contentWindow", e);
      }
    }
  };

  const closeAllMenus = useCallback(() => {
    setIsEpisodesOverlayOpen(false);
    setIsSettingsOpen(false);
    setSettingsView('main');
  }, []);

  const togglePlayback = useCallback(() => {
    if (isCineSrcCustom) {
      if (isPlaying) {
        sendCineSrcCommand('pause');
      } else {
        sendCineSrcCommand('play');
      }
      return;
    }
    if (isVidFastCustom) {
      const next = !isPlaying;
      sendPlayerCommand(next ? 'play' : 'pause');
      setIsPlaying(next);
      return;
    }
    if (useCustomControls) {
      const video = videoRef.current;
      if (video) {
        if (video.paused) video.play().catch(() => { });
        else video.pause();
      }
      return;
    }
    const next = !isPlaying;
    sendPlayerCommand(next ? 'play' : 'pause');
    setIsPlaying(next);
  }, [isPlaying, sendPlayerCommand, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const seekTo = useCallback((time: number) => {
    if (isCineSrcCustom) {
      sendCineSrcCommand('seek', [time]);
      setPlayerCurrentTime(time);
      return;
    }
    if (isVidFastCustom) {
      sendPlayerCommand('seek', { time: Math.floor(time) });
      setPlayerCurrentTime(time);
      return;
    }
    if (useCustomControls) {
      const video = videoRef.current;
      if (video) video.currentTime = time;
      setPlayerCurrentTime(time);
      return;
    }
    sendPlayerCommand('seek', { time: Math.floor(time) });
    setPlayerCurrentTime(time);
  }, [sendPlayerCommand, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const changeVolume = useCallback((level: number) => {
    const clamped = Math.max(0, Math.min(1, level));
    if (isCineSrcCustom) {
      sendCineSrcCommand('setVolume', [clamped]);
      setPlayerVolume(clamped);
      if (clamped > 0 && playerMuted) {
        sendCineSrcCommand('setMuted', [false]);
        setPlayerMuted(false);
      }
      return;
    }
    if (isVidFastCustom) {
      sendPlayerCommand('volume', { level: clamped });
      setPlayerVolume(clamped);
      if (clamped > 0 && playerMuted) {
        sendPlayerCommand('mute', { muted: false });
        setPlayerMuted(false);
      }
      return;
    }
    if (useCustomControls) {
      const video = videoRef.current;
      if (video) {
        video.volume = clamped;
        video.muted = clamped === 0;
      }
      setPlayerVolume(clamped);
      if (clamped > 0 && playerMuted) {
        setPlayerMuted(false);
      }
      return;
    }
    sendPlayerCommand('volume', { level: clamped });
    setPlayerVolume(clamped);
    if (clamped > 0 && playerMuted) {
      sendPlayerCommand('mute', { muted: false });
      setPlayerMuted(false);
    }
  }, [sendPlayerCommand, playerMuted, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const toggleMuteState = useCallback(() => {
    if (isCineSrcCustom) {
      const nextMuted = !playerMuted;
      sendCineSrcCommand('setMuted', [nextMuted]);
      setPlayerMuted(nextMuted);
      return;
    }
    if (isVidFastCustom) {
      sendPlayerCommand('mute', { muted: !playerMuted });
      setPlayerMuted(!playerMuted);
      return;
    }
    if (useCustomControls) {
      const video = videoRef.current;
      if (video) {
        video.muted = !video.muted;
        setPlayerMuted(video.muted);
      }
      return;
    }
    sendPlayerCommand('mute', { muted: !playerMuted });
    setPlayerMuted(!playerMuted);
  }, [sendPlayerCommand, playerMuted, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const skipForward = useCallback(() => {
    const nextTime = playerDuration > 0 ? Math.min(playerDuration, playerCurrentTime + 10) : playerCurrentTime + 10;
    if (isCineSrcCustom) {
      sendCineSrcCommand('seek', [nextTime]);
    } else if (isVidFastCustom) {
      sendPlayerCommand('seek', { time: Math.floor(nextTime) });
    } else if (useCustomControls) {
      const video = videoRef.current;
      if (video) {
        video.currentTime = nextTime;
      }
    } else {
      sendPlayerCommand('seek', { time: Math.floor(nextTime) });
    }
    setPlayerCurrentTime(nextTime);
    showOverlayFeedback('10s >', 'forward');
  }, [playerDuration, playerCurrentTime, sendPlayerCommand, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const skipBackward = useCallback(() => {
    const nextTime = Math.max(0, playerCurrentTime - 10);
    if (isCineSrcCustom) {
      sendCineSrcCommand('seek', [nextTime]);
    } else if (isVidFastCustom) {
      sendPlayerCommand('seek', { time: Math.floor(nextTime) });
    } else if (useCustomControls) {
      const video = videoRef.current;
      if (video) {
        video.currentTime = nextTime;
      }
    } else {
      sendPlayerCommand('seek', { time: Math.floor(nextTime) });
    }
    setPlayerCurrentTime(nextTime);
    showOverlayFeedback('< 10s', 'rewind');
  }, [playerCurrentTime, sendPlayerCommand, useCustomControls, isCineSrcCustom, sendCineSrcCommand, isVidFastCustom]);

  const toggleFullscreen = useCallback(() => {
    const container = playerVideoFrameRef.current || containerRef.current;
    const video = videoRef.current;
    if (!container) return;

    const isDocFS = !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
    );
    const isVideoFS = !!(video && (video as any).webkitDisplayingFullscreen);

    // If currently in document fullscreen, iOS native video fullscreen, or pseudo-fullscreen
    if (isDocFS || isVideoFS || isFullscreen) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        try { (document as any).webkitExitFullscreen(); } catch {}
      } else if ((document as any).mozCancelFullScreen) {
        try { (document as any).mozCancelFullScreen(); } catch {}
      } else if ((document as any).msExitFullscreen) {
        try { (document as any).msExitFullscreen(); } catch {}
      }

      if (isVideoFS && video && typeof (video as any).webkitExitFullscreen === 'function') {
        try {
          (video as any).webkitExitFullscreen();
        } catch {}
      }

      setIsFullscreen(false);
      return;
    }

    // Attempting to enter fullscreen:
    // 1. Try native HTML5 element fullscreen on container (Desktop, Android, iPadOS)
    const requestElementFS =
      container.requestFullscreen ||
      (container as any).webkitRequestFullscreen ||
      (container as any).mozRequestFullScreen ||
      (container as any).msRequestFullscreen;

    const isElementFSSupported = typeof requestElementFS === 'function' &&
      (typeof document.fullscreenEnabled === 'undefined' || document.fullscreenEnabled || (document as any).webkitFullscreenEnabled);

    if (isElementFSSupported) {
      try {
        const promise = requestElementFS.call(container);
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            // If element request was rejected, try iOS video fullscreen or pseudo-fullscreen
            if (video && typeof (video as any).webkitEnterFullscreen === 'function') {
              try {
                (video as any).webkitEnterFullscreen();
              } catch {
                setIsFullscreen(true);
              }
            } else {
              setIsFullscreen(true);
            }
          });
        }
        return;
      } catch (err) {
        console.warn("Element fullscreen failed, falling back", err);
      }
    }

    // 2. Fallback for iOS Safari when a native <video> element is active
    if (video && typeof (video as any).webkitEnterFullscreen === 'function') {
      try {
        (video as any).webkitEnterFullscreen();
        return;
      } catch (err) {
        console.warn("webkitEnterFullscreen failed, using pseudo-fullscreen fallback", err);
      }
    }

    // 3. Fallback for iPhone Safari in iframe mode or unsupported devices: Pseudo-Fullscreen (fill viewport)
    setIsFullscreen(true);
  }, [isFullscreen]);

  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (isDrawerOpen || isEpisodesOverlayOpen || isSettingsOpen) return;
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlayingRef.current) setShowControls(false);
    }, 3000);
  }, [isDrawerOpen, isEpisodesOverlayOpen, isSettingsOpen]);

  // Keep controls open when overlay or drawer is active
  useEffect(() => {
    if (isDrawerOpen || isEpisodesOverlayOpen || isSettingsOpen) {
      setShowControls(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    }
  }, [isDrawerOpen, isEpisodesOverlayOpen, isSettingsOpen]);

  // Close settings menu on clicking outside
  useEffect(() => {
    if (!isSettingsOpen) return;
    const handleCloseSettings = () => {
      setIsSettingsOpen(false);
      setSettingsView('main');
    };
    window.addEventListener('click', handleCloseSettings);
    return () => window.removeEventListener('click', handleCloseSettings);
  }, [isSettingsOpen]);

  const handleProgressBarMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSeeking(true);
    isSeekingRef.current = true;

    const bar = progressBarRef.current;
    if (!bar) return;

    const updatePos = (clientX: number) => {
      const rect = bar.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      setPlayerCurrentTime(frac * playerDurationRef.current);
    };
    updatePos(e.clientX);

    const onMove = (ev: MouseEvent) => updatePos(ev.clientX);
    const onUp = (ev: MouseEvent) => {
      const rect = bar.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      seekTo(frac * playerDurationRef.current);
      setIsSeeking(false);
      isSeekingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [seekTo]);

  const handleOverlayClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-controls]')) return;

    e.preventDefault();
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const clickRatio = x / rect.width;

    const now = Date.now();
    const isDoubleTap = lastTapRef.current &&
      (now - lastTapRef.current.time < 300) &&
      (Math.abs(x - lastTapRef.current.x) < 40);

    if (isDoubleTap) {
      if (clickRatio < 0.35) {
        skipBackward();
      } else if (clickRatio > 0.65) {
        skipForward();
      }
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { time: now, x };
      setShowControls(prev => !prev);
    }
    resetControlsTimeout();
  }, [skipForward, skipBackward, resetControlsTimeout]);

  const sendPlayState = useCallback((state: 'play' | 'pause') => {
    if (!iframeRef.current || !iframeRef.current.contentWindow) return;

    const provider = PROVIDERS.find(p => p.id === selectedProviderId);
    if (!provider || !provider.supportsPostMessage) return;

    try {
      const win = iframeRef.current.contentWindow;
      const cmd = state === 'pause' ? 'pause' : 'play';

      if (selectedProviderId === 'cinesrc') {
        win.postMessage({
          type: 'cinesrc:command',
          command: cmd,
          args: []
        }, 'https://cinesrc.st');
        return;
      }

      // Send multiple formats of play/pause commands to ensure wide compatibility
      win.postMessage(JSON.stringify({ type: cmd }), '*');
      win.postMessage({ type: cmd }, '*');

      const ytFunc = cmd === 'play' ? 'playVideo' : 'pauseVideo';
      win.postMessage(JSON.stringify({ event: 'command', func: ytFunc, args: [] }), '*');

      win.postMessage(JSON.stringify({ event: cmd }), '*');
      win.postMessage({ event: cmd }, '*');

      win.postMessage(JSON.stringify({ command: cmd }), '*');
      win.postMessage({ command: cmd }, '*');
    } catch (e) {
      console.warn("Failed to post playState command to player iframe", e);
    }
  }, [selectedProviderId]);

  const handleIframeLoad = () => {
    setIframeLoading(false);
    focusIframe();
    sendPlayState(playState);
    setTimeout(() => sendPlayState(playState), 1000);
    setTimeout(() => sendPlayState(playState), 2000);
    setIsPlaying(true);
    if (useCustomControls) {
      setShowControls(true);
      if (selectedProviderId !== 'cinesrc') {
        setTimeout(() => sendPlayerCommand('getStatus'), 500);
        setTimeout(() => sendPlayerCommand('getStatus'), 1500);
      }
    }
  };

  useEffect(() => {
    if (embedUrl) {
      const timer = setTimeout(focusIframe, 1500);
      return () => clearTimeout(timer);
    }
  }, [embedUrl]);



  const currentProgressRef = useRef<number>(forceProgress || 0);
  const lastEpisodeKeyRef = useRef<string | null>(null);
  const lastProviderRef = useRef<string | null>(null);
  const lastAnimeLanguageRef = useRef<string>(animeLanguage);
  const lastAnilistIdRef = useRef<number | null>(anilistId);
  const lastAudioLanguageRef = useRef<string>(audioLanguage);
  const lastSubtitleLanguageRef = useRef<string>(subtitleLanguage);

  const getEmbedUrlForProvider = (providerId: string, progress: number = 0) => {
    const isTvShow = mediaType === 'tv' || (isAnime && mediaType !== 'movie');
    const provider = PROVIDERS.find(p => p.id === providerId) || PROVIDERS[0];
    const targetTmdbId = getEffectiveTmdbId(providerId);
    let url = isTvShow
      ? provider.getTvUrl(targetTmdbId, currentSeason, currentEpisode, activeColor, progress, isAnime, anilistId, animeLanguage, audioLanguage, subtitleLanguage, title)
      : provider.getMovieUrl(targetTmdbId, activeColor, progress, isAnime, anilistId, animeLanguage, audioLanguage, subtitleLanguage, title);

    return url;
  };

  useEffect(() => {
    const isTvShow = mediaType === 'tv' || (isAnime && mediaType !== 'movie');
    let provider = PROVIDERS.find(p => p.id === activeEffectiveServerId) || PROVIDERS[0];
    if (isWatchParty && !provider.supportsPostMessage) {
      provider = PROVIDERS.find(p => p.supportsPostMessage) || provider;
    }
    const episodeKey = `${tmdbId}-${mediaType}-${currentSeason}-${currentEpisode}`;

    let shouldUpdateUrl = false;

    const effectiveProvider = activeEffectiveServerId;

    if (lastEpisodeKeyRef.current !== episodeKey) {
      // Episode or movie changed -> reload and reset progress to forceProgress
      shouldUpdateUrl = true;
      lastEpisodeKeyRef.current = episodeKey;
      lastProviderRef.current = effectiveProvider;
      lastAnimeLanguageRef.current = animeLanguage;
      lastAnilistIdRef.current = anilistId;
      lastAudioLanguageRef.current = audioLanguage;
      lastSubtitleLanguageRef.current = subtitleLanguage;
      currentProgressRef.current = forceProgress || 0;
    } else if (lastProviderRef.current !== effectiveProvider) {
      // Only provider changed -> reload at the current playback position
      shouldUpdateUrl = true;
      lastProviderRef.current = effectiveProvider;
    } else if (lastAnimeLanguageRef.current !== animeLanguage) {
      shouldUpdateUrl = true;
      lastAnimeLanguageRef.current = animeLanguage;
    } else if (lastAnilistIdRef.current !== anilistId) {
      shouldUpdateUrl = true;
      lastAnilistIdRef.current = anilistId;
    } else if (lastAudioLanguageRef.current !== audioLanguage) {
      shouldUpdateUrl = true;
      lastAudioLanguageRef.current = audioLanguage;
    } else if (lastSubtitleLanguageRef.current !== subtitleLanguage) {
      if (!useCustomControls) {
        shouldUpdateUrl = true;
      }
      lastSubtitleLanguageRef.current = subtitleLanguage;
    } else if (forceProgress !== undefined) {
      // External seek/sync (like Watch Party seek)
      const diff = Math.abs(forceProgress - currentProgressRef.current);
      if (diff > 5) {
        if (iframeRef.current && iframeRef.current.contentWindow && provider.supportsPostMessage) {
          try {
            const win = iframeRef.current.contentWindow;
            const time = Math.floor(forceProgress);

            // Send standard seek commands
            win.postMessage(JSON.stringify({ type: 'seek', time }), '*');
            win.postMessage({ type: 'seek', time }, '*');
            win.postMessage(JSON.stringify({ event: 'seek', time }), '*');
            win.postMessage({ event: 'seek', time }, '*');

            // YT-like seekTo command
            win.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [time, true] }), '*');
            win.postMessage(JSON.stringify({ event: 'command', func: 'seek', args: [time] }), '*');

            // Alternate key-value format
            win.postMessage(JSON.stringify({ command: 'seek', value: time }), '*');
            win.postMessage({ command: 'seek', value: time }, '*');
            win.postMessage({ command: 'seek', time }, '*');
            win.postMessage(JSON.stringify({ command: 'seek', time }), '*');

            console.log(`Sent postMessage seek to ${time}s`);
            currentProgressRef.current = forceProgress;
          } catch (e) {
            console.warn("Failed to send seek postMessage, falling back to reload", e);
            shouldUpdateUrl = true;
            currentProgressRef.current = forceProgress;
          }
        }
      }
    }

    const lastFallbackToNativeVideasy = lastFallbackToNativeVideasyRef.current;
    if (lastFallbackToNativeVideasy !== fallbackToNativeVideasy) {
      shouldUpdateUrl = true;
      lastFallbackToNativeVideasyRef.current = fallbackToNativeVideasy;
    }

    if (shouldUpdateUrl) {
      const startProgress = currentProgressRef.current;
      let newUrl = '';
      const activeProviderId = activeEffectiveServerId;
      if (activeProviderId === 'videasy_adfree' && fallbackToNativeVideasy) {
        newUrl = isTvShow
          ? `https://player.videasy.net/tv/${tmdbId}/${currentSeason}/${currentEpisode}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&overlay=false&color=${activeColor.replace('#', '')}&autoplay=true${startProgress && startProgress > 0 ? `&progress=${Math.floor(startProgress)}` : ''}`
          : `https://player.videasy.net/movie/${tmdbId}?overlay=false&color=${activeColor.replace('#', '')}&autoplay=true${startProgress && startProgress > 0 ? `&progress=${Math.floor(startProgress)}` : ''}`;
      } else {
        newUrl = getEmbedUrlForProvider(activeProviderId, startProgress);
      }

      if (isIframeCustomControls) {
        setIsBuffering(true);
      }
      setIframeLoading(true);
      setEmbedUrl(newUrl);
    }
  }, [tmdbId, mediaType, isAnime, title, currentSeason, currentEpisode, activeColor, selectedProviderId, autoPlayingServerId, activeEffectiveServerId, forceProgress, isWatchParty, anilistId, animeLanguage, audioLanguage, subtitleLanguage, fallbackToNativeVideasy, useCustomControls, useMegaplayBackup]);

  const checkServerStatus = async (url: string): Promise<boolean> => {
    try {
      // First, try calling our backend check-source API integrated in /api/encdec
      const apiRes = await fetch(`/api/encdec?action=check-source&url=${encodeURIComponent(url)}`);
      if (apiRes.ok) {
        const data = await apiRes.json();
        return data.exists === true;
      }
    } catch (e) {
      console.warn("Backend server check failed, falling back to client-side check:", e);
    }

    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 3500);

      const domain = new URL(url).origin;
      await fetch(`${domain}/favicon.ico`, {
        mode: 'no-cors',
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache' }
      });
      clearTimeout(id);
      return true;
    } catch (e) {
      return false;
    }
  };



  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        let parsed: any = null;
        if (typeof event.data === 'string') {
          try {
            parsed = JSON.parse(event.data);
          } catch (_) {
            // ignore
          }
        } else if (event.data && typeof event.data === 'object') {
          parsed = event.data;
        }

        if (parsed) {
          // Handle CineSrc postMessage events
          if (event.origin === 'https://cinesrc.st') {
            const { type, ...data } = parsed;
            switch (type) {
              case 'cinesrc:ready':
                if (isCineSrcCustom) {
                  sendCineSrcCommand('setVolume', [playerVolume]);
                  sendCineSrcCommand('setMuted', [playerMuted]);
                  sendCineSrcCommand('setPlaybackRate', [playbackSpeed]);
                }
                setIsBuffering(false);
                break;
              case 'cinesrc:play':
                setIsPlaying(true);
                setIsBuffering(false);
                break;
              case 'cinesrc:pause':
                setIsPlaying(false);
                break;
              case 'cinesrc:timeupdate':
                if (!isSeekingRef.current) {
                  const time = Number(data.currentTime);
                  const dur = Number(data.duration);
                  if (!isNaN(time)) {
                    setPlayerCurrentTime(time);
                    currentProgressRef.current = time;
                  }
                  if (!isNaN(dur) && dur > 0) {
                    setPlayerDuration(dur);
                  }
                }
                if (onProgress && data.currentTime !== undefined) {
                  const timeNum = Number(data.currentTime);
                  const durationNum = data.duration !== undefined ? Number(data.duration) : 0;
                  onProgress({
                    currentTime: timeNum,
                    duration: durationNum,
                    event: 'time',
                    season: currentSeason,
                    episode: currentEpisode
                  });
                }
                break;
              case 'cinesrc:seeking':
                setIsBuffering(true);
                break;
              case 'cinesrc:seeked':
                setIsBuffering(false);
                break;
              case 'cinesrc:ended':
                setIsPlaying(false);
                if (onProgress) {
                  onProgress({
                    currentTime: playerDuration,
                    duration: playerDuration,
                    event: 'complete',
                    season: currentSeason,
                    episode: currentEpisode
                  });
                }
                if (isAutoplayEnabled && hasNextEpisode) {
                  playNextEpisode();
                }
                break;
              case 'cinesrc:volumechange':
                if (data.volume !== undefined) setPlayerVolume(Number(data.volume));
                if (data.muted !== undefined) setPlayerMuted(data.muted);
                break;
              case 'cinesrc:ratechange':
                if (data.playbackRate !== undefined) setPlaybackSpeed(Number(data.playbackRate));
                break;
              case 'cinesrc:loadedmetadata':
                if (data.duration !== undefined && Number(data.duration) > 0) {
                  setPlayerDuration(Number(data.duration));
                }
                break;
              case 'cinesrc:nextepisode':
                if (data.season && data.episode) {
                  setCurrentSeason(Number(data.season));
                  setCurrentEpisode(Number(data.episode));
                  if (onEpisodeChange) {
                    onEpisodeChange(Number(data.season), Number(data.episode));
                  }
                }
                break;
              case 'cinesrc:close':
                onClose();
                break;
            }
            return;
          }

          // Handle ZXCStream events
          if (event.origin === 'https://zxcstream.cc' || event.origin === 'https://zxcstream.xyz' || parsed.type?.startsWith('VIDEO_')) {
            const type = parsed.type;
            const payload = parsed.payload || {};
            switch (type) {
              case 'VIDEO_PLAY':
                setIsPlaying(true);
                setIsBuffering(false);
                break;
              case 'VIDEO_PAUSE':
                setIsPlaying(false);
                break;
              case 'VIDEO_PROGRESS':
              case 'VIDEO_NINETY_PERCENT':
                if (!isSeekingRef.current) {
                  const time = Number(payload.currentTime);
                  const dur = Number(payload.duration);
                  if (!isNaN(time)) {
                    setPlayerCurrentTime(time);
                    currentProgressRef.current = time;
                  }
                  if (!isNaN(dur) && dur > 0) {
                    setPlayerDuration(dur);
                  }
                }
                if (onProgress && payload.currentTime !== undefined) {
                  const timeNum = Number(payload.currentTime);
                  const durationNum = payload.duration !== undefined ? Number(payload.duration) : 0;
                  onProgress({
                    currentTime: timeNum,
                    duration: durationNum,
                    event: 'time',
                    season: currentSeason,
                    episode: currentEpisode
                  });
                }
                setIsBuffering(false);
                break;
              case 'VIDEO_ENDED':
                setIsPlaying(false);
                if (onProgress) {
                  onProgress({
                    currentTime: playerDuration,
                    duration: playerDuration,
                    event: 'complete',
                    season: currentSeason,
                    episode: currentEpisode
                  });
                }
                if (isAutoplayEnabled && hasNextEpisode) {
                  playNextEpisode();
                }
                break;
            }
            return;
          }

          // Handle Viduki all-servers-failed fallback (API 1 -> API 2 -> API 4)
          if (event.origin === 'https://www.viduki.net' && parsed?.type === 'viduki:all-servers-failed') {
            setEmbedUrl((prev) => {
              if (!prev || !prev.includes('viduki.net/')) return prev;
              if (prev.includes('viduki.net/1/')) return prev.replace('viduki.net/1/', 'viduki.net/2/');
              if (prev.includes('viduki.net/2/')) return prev.replace('viduki.net/2/', 'viduki.net/4/');
              return prev;
            });
            return;
          }

          // Handle Peachify, VidFast & Viduki PLAYER_EVENTs / MEDIA_DATAs
          if (event.origin === 'https://peachify.pro' || event.origin === 'https://peachify.net' || event.origin === 'https://vidfast.vc' || event.origin === 'https://www.viduki.net' || parsed.type === 'PLAYER_EVENT' || parsed.type === 'MEDIA_DATA') {
            const type = parsed.type;
            const rawData = parsed.data;
            if (type === 'MEDIA_DATA' && rawData) {
              if (event.origin === 'https://www.viduki.net') {
                localStorage.setItem('vidukinet-Progress', JSON.stringify(rawData));
                const entry = rawData[String(tmdbId)] || Object.values(rawData)[0] as any;
                const prog = entry?.type === 'tv'
                  ? entry?.show_progress?.[`s${currentSeason}e${currentEpisode}`]?.progress
                  : entry?.progress;
                if (prog && typeof prog.watched === 'number') {
                  currentProgressRef.current = prog.watched;
                  if (!isSeekingRef.current) setPlayerCurrentTime(prog.watched);
                  if (typeof prog.duration === 'number' && prog.duration > 0) setPlayerDuration(prog.duration);
                  if (onProgress) {
                    const isComplete = prog.duration > 0 && (prog.watched / prog.duration) >= 0.95;
                    onProgress({
                      currentTime: prog.watched,
                      duration: prog.duration || 0,
                      event: isComplete ? 'complete' : 'time',
                      season: currentSeason,
                      episode: currentEpisode
                    });
                  }
                }
                return;
              }
              localStorage.setItem('peachifyProgress', JSON.stringify(rawData));
              return;
            }

            // Fallback to top-level object if parsed.data is not defined
            const data = (rawData && typeof rawData === 'object') ? rawData : parsed;

            if ((type === 'PLAYER_EVENT' || parsed.event !== undefined) && data) {
              const playerEvent = data.event || data.eventType || type;
              const currentTime = data.currentTime ?? data.timestamp ?? data.current_time ?? data.time ?? data.progress;
              const duration = data.duration ?? data.totalTime ?? data.total_time;
              const playing = data.playing ?? data.isPlaying;
              const season = data.season;
              const episode = data.episode;

              // Sync custom controls state from player events
              if (playing !== undefined) {
                setIsPlaying(playing);
              } else if (playerEvent === 'play' || playerEvent === 'playing' || playerEvent === 'seeked') {
                setIsPlaying(true);
              } else if (playerEvent === 'pause' || playerEvent === 'ended' || playerEvent === 'complete') {
                setIsPlaying(false);
              }
              if (currentTime !== undefined && !isSeekingRef.current) setPlayerCurrentTime(Number(currentTime));
              if (duration !== undefined && Number(duration) > 0) setPlayerDuration(Number(duration));
              if (data.volume !== undefined) setPlayerVolume(Number(data.volume));
              if (data.muted !== undefined) setPlayerMuted(data.muted);
              setIsBuffering(false);

              if (currentTime !== undefined && currentTime !== null) {
                const timeNum = Number(currentTime);
                const durationNum = duration !== undefined && duration !== null ? Number(duration) : 0;
                if (!isNaN(timeNum)) {
                  currentProgressRef.current = timeNum;
                  if (onProgress) {
                    let mappedEvent = 'time';
                    if (playerEvent === 'ended' || playerEvent === 'complete') {
                      mappedEvent = 'complete';
                    } else if (playerEvent === 'pause' || (playerEvent === 'playerstatus' && playing === false)) {
                      mappedEvent = 'pause';
                    } else if (playerEvent === 'play' || playerEvent === 'seeked' || (playerEvent === 'playerstatus' && playing === true)) {
                      mappedEvent = 'play';
                    }
                    onProgress({
                      currentTime: timeNum,
                      duration: !isNaN(durationNum) ? durationNum : 0,
                      event: mappedEvent,
                      season: season || currentSeason,
                      episode: episode || currentEpisode
                    });
                  }
                }
              }
              return;
            }
          }

          // Handle Vidify events explicitly
          if (event.origin === 'https://player.vidify.top' || parsed.type === 'WATCH_PROGRESS') {
            const type = parsed.type;
            const data = parsed.data;
            if (type === 'WATCH_PROGRESS' && data) {
              const { mediaId, eventType, currentTime, duration, season, episode } = data;

              localStorage.setItem(`progress_${mediaId}`, JSON.stringify({
                currentTime,
                duration,
                lastWatched: Date.now(),
                eventType
              }));

              if (currentTime !== undefined && currentTime !== null) {
                const timeNum = Number(currentTime);
                const durationNum = duration !== undefined && duration !== null ? Number(duration) : 0;
                if (!isNaN(timeNum)) {
                  currentProgressRef.current = timeNum;
                  if (onProgress) {
                    onProgress({
                      currentTime: timeNum,
                      duration: !isNaN(durationNum) ? durationNum : 0,
                      event: eventType === 'ended' ? 'complete' : (eventType === 'pause' ? 'pause' : (eventType === 'play' ? 'play' : 'time')),
                      season: season || currentSeason,
                      episode: episode || currentEpisode
                    });
                  }
                }
              }
              return;
            }
          }

          // Handle VIDSTUCK events explicitly
          if (
            event.origin === 'https://vidstuck.cc' ||
            event.origin === 'https://vidstuck.xyz' ||
            (parsed && parsed.id && parsed.timestamp !== undefined && parsed.progress !== undefined && (parsed.type === 'movie' || parsed.type === 'tv' || parsed.type === 'anime'))
          ) {
            const timeNum = Number(parsed.timestamp);
            const durationNum = Number(parsed.duration);
            if (!isNaN(timeNum)) {
              currentProgressRef.current = timeNum;
              if (!isSeekingRef.current) {
                setPlayerCurrentTime(timeNum);
              }
              setIsBuffering(false);
              setIsPlaying(true);
              if (onProgress) {
                const isComplete = Number(parsed.progress) >= 95 || (durationNum > 0 && timeNum >= durationNum - 5);
                onProgress({
                  currentTime: timeNum,
                  duration: !isNaN(durationNum) ? durationNum : 0,
                  event: isComplete ? 'complete' : 'time',
                  season: parsed.season ? Number(parsed.season) : currentSeason,
                  episode: parsed.episode ? Number(parsed.episode) : currentEpisode
                });
              }
            }
            if (!isNaN(durationNum) && durationNum > 0) {
              setPlayerDuration(durationNum);
            }
            return;
          }

          // General fallback parsing for other providers
          let rawTime = parsed.timestamp ?? parsed.currentTime ?? parsed.current_time ?? parsed.time;
          let rawDuration = parsed.duration ?? parsed.totalTime ?? parsed.total_time;
          let rawEvent = parsed.event ?? parsed.eventType ?? parsed.event_type;

          if (rawTime === undefined && parsed.data && typeof parsed.data === 'object') {
            rawTime = parsed.data.timestamp ?? parsed.data.currentTime ?? parsed.data.current_time ?? parsed.data.time;
            rawDuration = rawDuration ?? parsed.data.duration ?? parsed.data.totalTime ?? parsed.data.total_time;
            rawEvent = rawEvent ?? parsed.data.event ?? parsed.data.eventType ?? parsed.data.event_type;
          }

          if (rawTime === undefined && parsed.payload && typeof parsed.payload === 'object') {
            rawTime = parsed.payload.timestamp ?? parsed.payload.currentTime ?? parsed.payload.current_time ?? parsed.time;
            rawDuration = rawDuration ?? parsed.payload.duration ?? parsed.payload.totalTime ?? parsed.payload.total_time;
            rawEvent = rawEvent ?? parsed.payload.event ?? parsed.payload.eventType ?? parsed.payload.event_type;
          }

          if (rawTime !== undefined && rawTime !== null) {
            const timeNum = Number(rawTime);
            const durationNum = rawDuration !== undefined && rawDuration !== null ? Number(rawDuration) : 0;

            let eventTypeString = 'time';
            if (rawEvent !== undefined && rawEvent !== null) {
              const eventStr = String(rawEvent).toLowerCase();
              if (eventStr === 'pause' || eventStr === 'paused') {
                eventTypeString = 'pause';
              } else if (eventStr === 'play' || eventStr === 'playing' || eventStr === 'started') {
                eventTypeString = 'play';
              } else if (eventStr === 'ended' || eventStr === 'complete' || eventStr === 'finished') {
                eventTypeString = 'complete';
              }
            }

            if (!isNaN(timeNum)) {
              currentProgressRef.current = timeNum;
              if (!isSeekingRef.current) {
                setPlayerCurrentTime(timeNum);
              }
              if (onProgress) {
                onProgress({
                  currentTime: timeNum,
                  duration: !isNaN(durationNum) ? durationNum : 0,
                  event: eventTypeString,
                  season: parsed.season || parsed.data?.season || currentSeason,
                  episode: parsed.episode || parsed.data?.episode || currentEpisode
                });
              }
            }
            if (!isNaN(durationNum) && durationNum > 0) {
              setPlayerDuration(durationNum);
            }
          }
        }
      } catch (e) {
        // Ignore parse errors or cross-origin access errors
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [onProgress, currentSeason, currentEpisode]);

  // Send play/pause commands to iframe player
  useEffect(() => {
    sendPlayState(playState);
  }, [playState, sendPlayState]);

  // Sync refs with state for use in closures/handlers
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { playerDurationRef.current = playerDuration; }, [playerDuration]);

  // Poll player status for custom controls
  useEffect(() => {
    if (useCustomControls) return;
    const interval = setInterval(() => {
      if (!isSeekingRef.current) sendPlayerCommand('getStatus');
    }, 1000);
    return () => clearInterval(interval);
  }, [useCustomControls, sendPlayerCommand]);

  // Universal keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (isFullscreen) {
          toggleFullscreen();
          return;
        }
        onClose();
        return;
      }

      // Custom controls shortcuts
      if (useCustomControls) {
        switch (e.key) {
          case ' ':
            e.preventDefault();
            togglePlayback();
            showOverlayFeedback(!isPlaying ? 'Play' : 'Pause', !isPlaying ? 'play' : 'pause');
            break;
          case 'ArrowLeft':
            e.preventDefault();
            seekTo(Math.max(0, playerCurrentTime - 10));
            showOverlayFeedback('-10s', 'rewind');
            break;
          case 'ArrowRight':
            e.preventDefault();
            seekTo(Math.min(playerDuration, playerCurrentTime + 10));
            showOverlayFeedback('+10s', 'forward');
            break;
          case 'ArrowUp':
            e.preventDefault();
            const newVolUp = Math.min(1, playerVolume + 0.1);
            changeVolume(newVolUp);
            showOverlayFeedback(`Volume ${Math.round(newVolUp * 100)}%`, 'volume-up');
            break;
          case 'ArrowDown':
            e.preventDefault();
            const newVolDown = Math.max(0, playerVolume - 0.1);
            changeVolume(newVolDown);
            showOverlayFeedback(`Volume ${Math.round(newVolDown * 100)}%`, 'volume-down');
            break;
          case 'm': case 'M':
            toggleMuteState();
            showOverlayFeedback(!playerMuted ? 'Muted' : 'Unmuted', !playerMuted ? 'volume-mute' : 'volume-up');
            break;
          case 'f': case 'F':
            toggleFullscreen();
            showOverlayFeedback(!isFullscreen ? 'Fullscreen' : 'Exit Fullscreen');
            break;
        }
        resetControlsTimeout();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [useCustomControls, isDrawerOpen, onClose, togglePlayback, seekTo, changeVolume, toggleMuteState, toggleFullscreen, resetControlsTimeout, playerCurrentTime, playerDuration, playerVolume, isPlaying, playerMuted, isFullscreen]);

  // Fullscreen change listener (handles standard Document Fullscreen API and iOS WebKit Video Fullscreen events)
  useEffect(() => {
    const onFsChange = () => {
      const isDocFS = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      if (!isDocFS && !videoRef.current?.webkitDisplayingFullscreen) {
        setIsFullscreen(false);
      } else if (isDocFS) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('mozfullscreenchange', onFsChange);
    document.addEventListener('MSFullscreenChange', onFsChange);

    const video = videoRef.current;
    const onVideoBeginFS = () => setIsFullscreen(true);
    const onVideoEndFS = () => setIsFullscreen(false);

    if (video) {
      video.addEventListener('webkitbeginfullscreen', onVideoBeginFS);
      video.addEventListener('webkitendfullscreen', onVideoEndFS);
    }

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      document.removeEventListener('mozfullscreenchange', onFsChange);
      document.removeEventListener('MSFullscreenChange', onFsChange);
      if (video) {
        video.removeEventListener('webkitbeginfullscreen', onVideoBeginFS);
        video.removeEventListener('webkitendfullscreen', onVideoEndFS);
      }
    };
  }, [anivexaStreamUrl]);

  // Cleanup controls timeout on unmount
  useEffect(() => {
    return () => { if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current); };
  }, []);

  const getActiveEpisodeTitle = () => {
    if (mediaType !== 'tv' && !isAnime) return '';
    if (isAnime && anivexaEpisodes) {
      const ep = anivexaEpisodes.find((e: any) => e.number === currentEpisode);
      return ep ? ep.title : '';
    }
    if (episodes) {
      const ep = episodes.find((e: any) => e.episode_number === currentEpisode);
      return ep ? ep.name : '';
    }
    return '';
  };

  const isTvShow = mediaType === 'tv' || (isAnime && mediaType !== 'movie');
  const displayTitle = details?.title || details?.name || title || 'Watching';
  const releaseYear = (details?.release_date || details?.first_air_date || '')?.split('-')[0] || '';
  const formattedRuntime = details?.runtime ? `${Math.floor(details.runtime / 60)}h ${details.runtime % 60}m` : null;
  const genreNames = details?.genres && details.genres.length > 0 ? details.genres.map((g: any) => g.name).slice(0, 3).join('  /  ') : '';
  const typeLabel = isTvShow ? 'TV Series' : (isAnime ? 'Anime' : 'Movie');
  const statusLabel = details?.status || (details?.release_date ? 'Released' : '');
  const rawEpisodesList = (initialEpisodes && initialEpisodes.length > 0) ? initialEpisodes : episodes;
  const episodeList = rawEpisodesList && rawEpisodesList.length > 0
    ? rawEpisodesList
    : (details?.number_of_episodes
      ? Array.from({ length: details.number_of_episodes }, (_, i) => ({ episode_number: i + 1, name: `Episode ${i + 1}` }))
      : Array.from({ length: 12 }, (_, i) => ({ episode_number: i + 1, name: `Episode ${i + 1}` })));

  const renderVideoPlayerCore = () => (
    <div
      ref={containerRef}
      onMouseMove={resetControlsTimeout}
      onTouchStart={resetControlsTimeout}
      className={`w-full h-full flex flex-col bg-black relative group/player select-none overflow-hidden ${showControls ? 'controls-visible' : ''
        }`}
    >
      <style>{`
        video::cue {
          background: ${subBg === 'none'
          ? 'transparent !important'
          : subBg === 'translucent'
            ? 'rgba(0,0,0,0.4) !important'
            : 'rgba(0,0,0,0.9) !important'
        };
          background-color: ${subBg === 'none'
          ? 'transparent !important'
          : subBg === 'translucent'
            ? 'rgba(0,0,0,0.4) !important'
            : 'rgba(0,0,0,0.9) !important'
        };
          color: ${subColor === 'white'
          ? '#ffffff !important'
          : subColor === 'yellow'
            ? '#facc15 !important'
            : subColor === 'cyan'
              ? '#22d3ee !important'
              : '#4ade80 !important'
        };
          text-shadow: ${subShadow === 'none'
          ? 'none !important'
          : subShadow === 'drop-shadow'
            ? '0px 2px 4px rgba(0, 0, 0, 0.8), 0px 0px 2px rgba(0, 0, 0, 0.8) !important'
            : '1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 2px 2px 0 #000, -2px -2px 0 #000 !important'
        };
          font-family: "Netflix Sans", "Helvetica Neue", Helvetica, Arial, sans-serif !important;
          font-weight: 500 !important;
          font-size: ${subSize === 'small'
          ? '0.9em !important'
          : subSize === 'medium'
            ? '1.18em !important'
            : subSize === 'large'
              ? '1.4em !important'
              : '1.7em !important'
        };
        }
        video::-webkit-media-text-track-container {
          transform: translateY(-40px) !important;
          transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        .controls-visible video::-webkit-media-text-track-container {
          transform: translateY(-100px) !important;
        }
      `}</style>
      <div
        ref={playerContainerRef}
        className="flex-1 relative w-full h-full z-0 overflow-hidden bg-black"
      >
        {/* Chromecast Casting Active Overlay */}
        {isCasting && (
          <div className="absolute inset-0 bg-black/90 backdrop-blur-xl z-30 flex flex-col items-center justify-center p-8 select-none">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-inner animate-[pulse_3s_infinite]">
              <Cast size={38} strokeWidth={1.5} className="text-zinc-300" />
            </div>

            <h3 className="text-lg sm:text-xl font-normal text-white mb-2 tracking-wide">Casting to TV</h3>
            <p className="text-zinc-400 text-xs text-center max-w-sm mb-8 leading-relaxed font-light">
              Playing on <span className="text-white font-medium">{castDeviceName || "Chromecast Device"}</span>. Use the controls below or disconnect to resume playback here.
            </p>

            <div className="flex items-center gap-5">
              <button
                onClick={handleCastPlayPause}
                className="w-12 h-12 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white active:scale-95 transition-all"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={18} fill="white" strokeWidth={1.5} /> : <Play size={18} className="ml-0.5" fill="white" strokeWidth={1.5} />}
              </button>

              <button
                onClick={handleStopCast}
                className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-300 hover:text-white text-xs font-normal transition-all active:scale-95 flex items-center gap-2"
              >
                <Cast size={12} strokeWidth={1.5} />
                <span>Disconnect</span>
              </button>
            </div>
          </div>
        )}

        {/* ── Auto-Probe Apple-Inspired HUD Overlay ── */}
        {isAutoProbing && (
          <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-6 select-none animate-in fade-in duration-300">
            {/* Ambient Background Radial Glow */}
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.06)_0%,rgba(0,0,0,0)_75%)]" />

            {/* Apple Vision / tvOS-style Frosted Glass Card */}
            <div className="relative w-full max-w-lg rounded-3xl bg-zinc-950/80 border border-white/[0.12] shadow-[0_30px_90px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-3xl p-7 sm:p-9 flex flex-col items-center text-center overflow-hidden animate-in zoom-in-95 duration-300">
              {/* Specular Top Border Highlight */}
              <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
              {/* Ambient Inner Lighting */}
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-36 bg-white/[0.04] rounded-full blur-3xl pointer-events-none" />

              {/* Apple-style Concentric Radar & Disc */}
              <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
                {/* Soft ambient breathing glow */}
                <div className="absolute inset-0 rounded-full bg-white/[0.08] blur-xl animate-pulse" />

                {/* Smooth Apple Spinner Track */}
                <svg className="w-20 h-20 animate-spin -rotate-90" viewBox="0 0 80 80" style={{ animationDuration: '2.5s' }}>
                  <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="2.5" className="text-white/[0.08]" fill="none" />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    stroke="url(#apple-hud-spinner-gradient)"
                    strokeWidth="2.5"
                    strokeDasharray="213"
                    strokeDashoffset="140"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <defs>
                    <linearGradient id="apple-hud-spinner-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Center Frosted Glass Disc */}
                <div className="absolute inset-2.5 rounded-full bg-gradient-to-b from-white/[0.16] to-white/[0.04] border border-white/20 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_8px_24px_rgba(0,0,0,0.6)] flex items-center justify-center">
                  <Zap size={20} className="text-white fill-white/80 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] animate-pulse" />
                </div>
              </div>

              {/* Typography Header */}
              <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight mb-2 font-sans">
                Auto-Selecting Fast Server
              </h3>

              {/* Dynamic Status Capsule (Apple Dynamic Island style) */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.08] backdrop-blur-md mb-6 max-w-full">
                {autoProbeStatus.toLowerCase().includes('select') || autoProbeStatus.toLowerCase().includes('connect') || autoProbeStatus.toLowerCase().includes('rout') || autoProbeStatus.toLowerCase().includes('fastest') || autoProbeStatus.toLowerCase().includes('verified') ? (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                  </span>
                ) : (
                  <Loader2 size={12} className="animate-spin text-zinc-400 shrink-0" strokeWidth={2} />
                )}
                <span className="text-xs font-normal text-zinc-300 truncate font-sans">
                  {autoProbeStatus}
                </span>
              </div>

              {/* Server Route Badges */}
              <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-md">
                {Object.entries(autoProbeBadges).map(([key, badge]: [string, any]) => {
                  const isPlaying = badge.status === 'playing';
                  const isTesting = badge.status === 'testing';

                  return (
                    <div
                      key={key}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all duration-300 flex items-center gap-2 select-none ${
                        isPlaying
                          ? 'bg-emerald-500/[0.12] border-emerald-500/35 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.18)] ring-1 ring-emerald-500/25'
                          : isTesting
                            ? 'bg-white/[0.04] border-white/[0.08] text-zinc-300 shadow-sm'
                            : 'bg-white/[0.01] border-white/[0.03] text-zinc-600 opacity-40'
                      }`}
                    >
                      {isPlaying ? (
                        <Check size={12} strokeWidth={2.5} className="text-emerald-400 shrink-0" />
                      ) : isTesting ? (
                        <Loader2 size={12} className="animate-spin text-zinc-400 shrink-0" strokeWidth={2} />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-700 shrink-0" />
                      )}

                      <span className={badge.status === 'failed' ? 'line-through decoration-zinc-700/60 font-normal' : 'font-normal'}>
                        {badge.label}
                      </span>

                      {badge.latency && isPlaying && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-semibold">
                          {badge.latency}ms
                        </span>
                      )}
                      {badge.latency && isTesting && (
                        <span className="text-[10px] opacity-60 font-mono">
                          {badge.latency}ms
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Subdued Footer Metadata */}
              <div className="mt-6 flex items-center gap-1.5 text-[11px] text-zinc-500 font-normal">
                <Radio size={12} className="text-zinc-500 animate-pulse" />
                <span>Benchmarking latency & stream reliability in real-time</span>
              </div>
            </div>
          </div>
        )}

                {/* Stream Media Layer: Brightness and Mirror effects strictly isolate to the video/stream without affecting controls */}
        <div
          className="w-full h-full absolute inset-0 z-0 overflow-hidden pointer-events-auto"
          style={{
            filter: `brightness(${brightness}%)`,
            transform: isMirrored ? 'scaleX(-1)' : 'none',
            transformOrigin: 'center center',
          }}
        >
          {(selectedProviderId === 'cinepro_core' || selectedProviderId.startsWith('encdec')) && !fallbackToIframe ? (
          <div className="w-full h-full absolute inset-0 bg-zinc-950 z-0 flex items-center justify-center">
            {anivexaLoading && !anivexaStreamUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black z-30 animate-in fade-in duration-250">
                <div className="w-12 h-12 border-[3px] border-[#E50914] border-t-transparent border-r-transparent rounded-full animate-spin [filter:drop-shadow(0_0_10px_#E50914)]" />
              </div>
            )}
            {anivexaError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-zinc-950/95 backdrop-blur-2xl z-30 p-8 text-center">
                <AlertTriangle className="text-red-500 animate-pulse" size={48} />
                <div className="space-y-1">
                  <h4 className="text-white font-extrabold text-sm tracking-wider uppercase">Playback Error</h4>
                  <p className="text-zinc-500 text-xs max-w-xs mx-auto leading-relaxed">{anivexaError}</p>
                </div>
                {selectedProviderId === 'videasy_adfree' ? (
                  <button
                    onClick={() => {
                      setFallbackToNativeVideasy(true);
                      setAnivexaError(null);
                    }}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all border border-red-500/20 backdrop-blur-md active:scale-95 shadow-xl"
                  >
                    Switch to Native Embed Player
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSelectedProviderId(isAnime ? 'vidnest_animepahe' : 'cinesrc');
                    }}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all border border-white/10 backdrop-blur-md active:scale-95 shadow-xl"
                  >
                    Switch to Embed Player
                  </button>
                )}
              </div>
            )}
            {anivexaStreamUrl && (
              <video
                ref={videoRef}
                src={anivexaStreamUrl}
                autoPlay
                controls={!useCustomControls}
                preload="auto"
                className="w-full h-full transition-all duration-300 pointer-events-auto"
                style={{
                  objectFit: aspectRatio
                }}
                playsInline
                crossOrigin="anonymous"
              >
                {anivexaSubtitles.map((sub, idx) => (
                  <track
                    key={idx}
                    kind="subtitles"
                    src={sub.url && sub.url.startsWith('http') ? `/api/subtitles?url=${encodeURIComponent(sub.url)}` : sub.url}
                    srcLang={sub.lang || sub.language}
                    label={sub.language || sub.lang}
                  />
                ))}
              </video>
            )}
          </div>
        ) : (
          embedUrl && (
            <div className="w-full h-full absolute inset-0 bg-black z-0 overflow-hidden">
              {iframeLoading && !isCineSrc && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black z-30 animate-in fade-in duration-200">
                  <div className="w-10 h-10 border-[3px] border-[#E50914] border-t-transparent border-r-transparent rounded-full animate-spin [filter:drop-shadow(0_0_10px_#E50914)]" />
                  <span className="text-zinc-500 text-[10px] mt-3 tracking-widest font-semibold uppercase animate-pulse select-none">Loading Server...</span>
                </div>
              )}
              <iframe
                ref={iframeRef}
                src={embedUrl}
                onLoad={handleIframeLoad}
                className="w-full h-full absolute inset-0 bg-black z-0 transition-all duration-300"
                style={{
                  objectFit: aspectRatio
                }}
                title="Media Player"
                frameBorder="0"
                allow="autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen; clipboard-write; screen-wake-lock; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen={true}
                webkitallowfullscreen="true"
                mozallowfullscreen="true"
              />
            </div>
          )
        )}

        </div>

        {/* Floating exit fullscreen button for pseudo-fullscreen iframe mode */}
        {isFullscreen && !useCustomControls && (
          <button
            onClick={toggleFullscreen}
            className="absolute top-4 right-4 z-50 px-3.5 py-1.5 rounded-full bg-black/80 hover:bg-black text-white border border-white/20 backdrop-blur-md shadow-2xl transition-all active:scale-95 flex items-center gap-1.5 text-xs pointer-events-auto"
            title="Exit Fullscreen"
          >
            <Minimize size={14} />
            <span className="text-[11px] font-medium">Exit Fullscreen</span>
          </button>
        )}

        {/* Custom subtitle overlay */}
        {useCustomControls && currentSubtitleText && (
          <div
            className={`absolute transition-all duration-300 pointer-events-none z-10 flex justify-center text-center px-4 w-full ${
              isSettingsOpen
                ? 'sm:max-w-[50%] sm:left-[35%] sm:-translate-x-1/2 left-1/2 -translate-x-1/2 opacity-0 sm:opacity-100 max-w-[85%]'
                : 'left-1/2 -translate-x-1/2 max-w-[85%] sm:max-w-[70%] md:max-w-[60%] opacity-100'
            } ${showControls ? 'bottom-36 sm:bottom-44' : 'bottom-8 sm:bottom-12'}`}
          >
            <span
              className={`${subBg === 'none'
                ? 'bg-transparent border-none'
                : subBg === 'translucent'
                  ? 'bg-black/40 px-4 py-2 rounded-xl border border-white/5 shadow-[0_4px_24px_rgba(0,0,0,0.4)]'
                  : 'bg-black/90 px-4 py-2 rounded-xl border border-white/5 shadow-[0_4px_24px_rgba(0,0,0,0.8)]'
                } ${subColor === 'white'
                  ? 'text-white'
                  : subColor === 'yellow'
                    ? 'text-yellow-400'
                    : subColor === 'cyan'
                      ? 'text-cyan-400'
                      : 'text-green-400'
                } ${subSize === 'small'
                  ? 'text-sm sm:text-base md:text-lg lg:text-xl font-medium'
                  : subSize === 'medium'
                    ? 'text-base sm:text-lg md:text-xl lg:text-2xl font-semibold'
                    : subSize === 'large'
                      ? 'text-lg sm:text-xl md:text-2xl lg:text-3xl font-semibold'
                      : 'text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold'
                } leading-relaxed tracking-wide select-none break-words whitespace-pre-wrap`}
              style={{
                fontFamily: '"Netflix Sans", "Inter", "Outfit", "Helvetica Neue", Helvetica, Arial, sans-serif',
                textShadow: subShadow === 'none'
                  ? 'none'
                  : subShadow === 'drop-shadow'
                    ? '0 2px 4px rgba(0,0,0,0.8), 0 0 2px rgba(0,0,0,0.8)'
                    : '1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 2px 2px 0 #000, -2px -2px 0 #000',
              }}
            >
              {currentSubtitleText}
            </span>
          </div>
        )}

        {/* Custom Controls Overlay for PostMessage providers */}
        {useCustomControls && (
          <div
            className={`absolute inset-0 flex flex-col justify-end select-none transition-all duration-300 ${isEpisodesOverlayOpen ? 'pointer-events-none' : ''
              }`}
            onMouseMove={resetControlsTimeout}
            onTouchStart={resetControlsTimeout}
            onMouseLeave={() => {
              if (isDrawerOpen || isEpisodesOverlayOpen || isSettingsOpen) return;
              if (isPlayingRef.current) setShowControls(false);
            }}
            onClick={handleOverlayClick}
            style={{
              cursor: showControls ? 'default' : 'none',
              zIndex: isEpisodesOverlayOpen ? 55 : (isSettingsOpen ? 50 : 30)
            }}
          >
            {/* Center play button when paused */}
            {!isPlaying && playerDuration > 0 && !isBuffering && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlayback();
                  }}
                  className="w-20 h-20 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-2xl animate-pulse active:scale-95 transition-all pointer-events-auto cursor-pointer"
                >
                  <Play size={36} className="text-white ml-1" fill="white" />
                </button>
              </div>
            )}

            {/* Buffering Indicator */}
            {isBuffering && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/10 z-30 pointer-events-none">
                <div className="w-12 h-12 border-[3px] border-[#E50914] border-t-transparent border-r-transparent rounded-full animate-spin [filter:drop-shadow(0_0_10px_#E50914)]" />
              </div>
            )}

            {/* Bottom gradient + controls */}
            <div
              data-controls
              className={`relative z-20 pointer-events-auto transition-all duration-300 ease-out ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
                }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-gradient-to-t from-black/95 via-black/60 to-transparent pt-8 sm:pt-14 pb-2 sm:pb-3 px-3 sm:px-6 md:px-8">
                {/* Above timeline: Metadata info block (Clean, Minimal, exactly like reference) */}
                <div className="flex flex-col gap-0.5 mb-1.5 sm:mb-2 select-none px-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-400 font-medium tracking-wide">
                    <span className="w-1 h-3 bg-red-600 rounded-full inline-block shrink-0" />
                    <span>You&apos;re Watching</span>
                  </div>

                  <h3 className="text-base sm:text-xl md:text-2xl font-bold text-white tracking-tight leading-tight truncate drop-shadow-md">
                    {displayTitle}{releaseYear ? ` (${releaseYear})` : ''}
                  </h3>

                  <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-zinc-400 font-normal truncate mt-0.5">
                    <span>{typeLabel}</span>
                    {isTvShow && (
                      <>
                        <span className="text-zinc-600 font-light">/</span>
                        <span className="text-zinc-300 truncate">
                          S{currentSeason}:E{currentEpisode}{getActiveEpisodeTitle() ? ` • ${getActiveEpisodeTitle()}` : ''}
                        </span>
                      </>
                    )}
                    {genreNames && (
                      <>
                        <span className="text-zinc-600 font-light">/</span>
                        <span className="truncate">{genreNames}</span>
                      </>
                    )}
                    {statusLabel && (
                      <>
                        <span className="text-zinc-600 font-light">/</span>
                        <span className="truncate">{statusLabel}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Timeline progress bar */}
                <div
                  className="w-full mb-1 sm:mb-1.5 group/progress py-1 cursor-pointer relative"
                  onMouseDown={handleProgressBarMouseDown}
                >
                  <div
                    ref={progressBarRef}
                    className="w-full h-1 bg-white/20 rounded-full relative hover:h-1.5 transition-all duration-150"
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-75 bg-[#E50914]"
                      style={{
                        width: playerDuration > 0 ? `${(playerCurrentTime / playerDuration) * 100}%` : '0%'
                      }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full shadow-lg transition-transform scale-0 group-hover/progress:scale-100 pointer-events-none bg-[#E50914]"
                      style={{
                        left: playerDuration > 0 ? `calc(${(playerCurrentTime / playerDuration) * 100}% - 7px)` : '-7px'
                      }}
                    />
                  </div>
                </div>

                {/* Controls row */}
                <div className="flex items-center justify-between w-full">
                  {/* Left Side: Playback, Volume & Time */}
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      onClick={togglePlayback}
                      className="p-1 sm:p-1.5 text-white/95 hover:text-white transition-transform active:scale-90"
                      title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                    >
                      {isPlaying ? (
                        <Pause size={22} className="sm:w-6 sm:h-6" fill="white" />
                      ) : (
                        <Play size={22} className="sm:w-6 sm:h-6 ml-0.5" fill="white" />
                      )}
                    </button>

                    <button
                      onClick={skipBackward}
                      className="hidden sm:inline-flex p-1 sm:p-1.5 text-white/80 hover:text-white transition-transform active:scale-90"
                      title="Back 10s (Left Arrow)"
                    >
                      <RotateCcw size={20} className="sm:w-5 sm:h-5" />
                    </button>

                    <button
                      onClick={skipForward}
                      className="hidden sm:inline-flex p-1 sm:p-1.5 text-white/80 hover:text-white transition-transform active:scale-90"
                      title="Forward 10s (Right Arrow)"
                    >
                      <RotateCw size={20} className="sm:w-5 sm:h-5" />
                    </button>

                    <div className="flex items-center gap-1 group/vol">
                      <button
                        onClick={toggleMuteState}
                        className="p-1 sm:p-1.5 text-white/95 hover:text-white transition-all active:scale-90"
                        title="Mute/Unmute (M)"
                      >
                        {playerMuted || playerVolume === 0 ? (
                          <VolumeX size={22} className="sm:w-6 sm:h-6" />
                        ) : (
                          <Volume2 size={22} className="sm:w-6 sm:h-6" />
                        )}
                      </button>
                      <div className="w-0 group-hover/vol:w-16 sm:group-hover/vol:w-20 overflow-hidden transition-all duration-200 flex items-center">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={playerMuted ? 0 : playerVolume}
                          onChange={(e) => changeVolume(parseFloat(e.target.value))}
                          className="w-16 sm:w-20 h-1 cursor-pointer appearance-none rounded-full outline-none"
                          style={{
                            accentColor: '#E50914',
                            background: `linear-gradient(to right, #E50914 ${(playerMuted ? 0 : playerVolume) * 100}%, rgba(255, 255, 255, 0.25) ${(playerMuted ? 0 : playerVolume) * 100}%)`
                          }}
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => setShowRemainingTime(!showRemainingTime)}
                      className="text-xs sm:text-sm text-zinc-300 hover:text-white font-mono tracking-tight ml-1 sm:ml-2 select-none whitespace-nowrap tabular-nums transition-colors"
                      title={showRemainingTime ? "Switch to current time" : "Switch to remaining time"}
                    >
                      {showRemainingTime
                        ? `-${formatTime(Math.max(0, playerDuration - playerCurrentTime))} / ${formatTime(playerDuration)}`
                        : `${formatTime(playerCurrentTime)} / ${formatTime(playerDuration)}`
                      }
                    </button>
                  </div>

                  {/* Right Side: Navigation & Screen options */}
                  <div className="flex items-center gap-1 sm:gap-2">
                    {hasNextEpisode && (
                      <button
                        onClick={playNextEpisode}
                        className="p-1.5 sm:p-2 text-white/95 hover:text-white transition-transform active:scale-90"
                        title="Next Episode"
                      >
                        <SkipForward size={20} className="sm:w-5 sm:h-5" />
                      </button>
                    )}

                    {(isTvShow || (episodes && episodes.length > 0)) && (
                      <div className="relative flex items-center justify-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = !isEpisodesOverlayOpen;
                            closeAllMenus();
                            setIsEpisodesOverlayOpen(next);
                          }}
                          className={`p-1.5 sm:p-2 transition-transform active:scale-90 ${isEpisodesOverlayOpen ? 'text-red-500 hover:text-red-600' : 'text-white/95 hover:text-white'}`}
                          title="Episodes List"
                        >
                          <ListVideo size={20} className="sm:w-5 sm:h-5" />
                        </button>

                        <div
                          data-controls
                          style={{
                            maxHeight: `${Math.max(200, Math.min(340, playerContainerHeight - 75))}px`
                          }}
                          className={`absolute bottom-12 sm:bottom-14 right-0 sm:right-2 bg-[#0e1015]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-3 sm:p-4 shadow-2xl z-[60] flex flex-col gap-2.5 w-80 sm:w-[380px] max-w-[calc(100vw-24px)] overflow-hidden transition-all duration-200 ease-out origin-bottom-right ${isEpisodesOverlayOpen
                            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                            : 'opacity-0 translate-y-4 scale-95 pointer-events-none'
                            } text-left`}
                          onClick={(e) => e.stopPropagation()}
                        >
                        {/* Header Bar */}
                        <div className="flex items-center justify-between w-full border-b border-white/10 pb-2.5 gap-2">
                          <div className="flex items-center gap-2">
          {/* Season Dropdown Selector */}
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setIsSeasonDropdownOpen(!isSeasonDropdownOpen);
                                }}
                                className="flex items-center gap-1 px-2 py-1 bg-zinc-900 border border-zinc-800 text-white rounded-lg text-[10px] font-semibold cursor-pointer hover:bg-zinc-800 transition-colors max-w-[140px]"
                              >
                                <span className="truncate">
                                  {seasons.find(s => s.season_number === currentSeason)?.name || `S${currentSeason}`}
                                </span>
                                <ChevronDown size={10} className="text-red-500 shrink-0" />
                              </button>

                              {isSeasonDropdownOpen && (
                                <div
                                  className={`absolute left-0 mt-1.5 bg-zinc-900 border border-zinc-800 rounded-lg shadow-2xl p-1 z-[70] max-h-36 overflow-y-auto custom-scrollbar animate-in fade-in duration-100 ${isAnime && animeSeasonMap.length > 0 ? 'w-52' : 'w-32'}`}
                                >
                                  {seasons.map((s) => {
                                    const isSel = s.season_number === currentSeason;
                                    return (
                                      <button
                                        key={s.id}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setCurrentSeason(s.season_number);
                                          setIsSeasonDropdownOpen(false);
                                        }}
                                        className={`w-full text-left px-2 py-1.5 text-[10px] font-medium rounded-md transition-colors flex items-center justify-between ${isSel ? 'bg-red-600 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                                          }`}
                                      >
                                        <span>{s.name}</span>
                                        <span className="text-[9px] opacity-60">{s.episode_count} Ep</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Search Bar */}
                            <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 gap-1.5 w-32 sm:w-44">
                              <Search size={12} className="text-zinc-500" />
                              <input
                                type="text"
                                value={episodeSearchQuery}
                                onChange={(e) => setEpisodeSearchQuery(e.target.value)}
                                placeholder="Search..."
                                className="bg-transparent text-[10px] text-white placeholder-zinc-500 focus:outline-none w-full font-light"
                              />
                              {episodeSearchQuery && (
                                <button onClick={() => setEpisodeSearchQuery('')} className="text-zinc-500 hover:text-white">
                                  <X size={10} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Autoplay toggle */}
                          <div className="flex items-center gap-1.5 text-[9px] text-zinc-400 font-light select-none shrink-0">
                            <span>Autoplay</span>
                            <button
                              onClick={() => setIsAutoplayEnabled(!isAutoplayEnabled)}
                              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors duration-200 cursor-pointer flex items-center ${isAutoplayEnabled ? 'bg-green-600' : 'bg-zinc-700'}`}
                            >
                              <div className={`w-3.5 h-3.5 rounded-full bg-white shadow-md transition-transform duration-200 ${isAutoplayEnabled ? 'translate-x-3.5' : 'translate-x-0'}`} />
                            </button>
                          </div>
                        </div>

                        {/* Episode List Scrollable Area */}
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2 custom-scrollbar max-h-[300px]">
                          {episodesLoading ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2">
                              <Loader2 className="animate-spin text-red-500" size={20} />
                              <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-light">Loading...</span>
                            </div>
                          ) : (
                            (() => {
                              const filtered = episodes.filter((ep: any) =>
                                ep.name?.toLowerCase().includes(episodeSearchQuery.toLowerCase()) ||
                                String(ep.episode_number).includes(episodeSearchQuery)
                              );

                              if (filtered.length === 0) {
                                return (
                                  <div className="text-center py-10 text-zinc-500 text-[11px] font-light italic">
                                    No episodes found.
                                  </div>
                                );
                              }

                              return filtered.map((ep: any) => {
                                const isCurrent = ep.episode_number === currentEpisode;
                                const epThumb = ep.still_path
                                  ? (ep.still_path.startsWith('http') ? ep.still_path : `${TMDB_IMAGE_BASE}${ep.still_path}`)
                                  : "https://placehold.co/320x180/111/333?text=" + ep.episode_number;
                                const isFiller = ep.filler === true;
                                const isRecap = ep.recap === true;

                                return (
                                  <div
                                    key={ep.episode_number}
                                    onClick={() => {
                                      setCurrentEpisode(ep.episode_number);
                                      if (onEpisodeChange) {
                                        onEpisodeChange(currentSeason, ep.episode_number);
                                      }
                                      closeAllMenus();
                                    }}
                                    className={`w-full text-left rounded-xl border flex gap-3 transition-all duration-200 cursor-pointer overflow-hidden p-2 group/card ${isFiller ? 'opacity-60 ' : ''}${isCurrent
                                      ? 'border-white bg-zinc-900/60 shadow-md scale-[1.01]'
                                      : 'border-white/5 bg-zinc-900/20 hover:border-white/20 hover:bg-zinc-900/40'
                                      }`}
                                  >
                                    {/* Left: Thumbnail */}
                                    <div className="w-24 aspect-video rounded-md overflow-hidden shrink-0 bg-black/40 relative shadow-inner">
                                      <img src={epThumb} className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300" alt="" />
                                      <div className={`absolute inset-0 bg-black/20 flex items-center justify-center transition-opacity duration-200 ${isCurrent ? 'opacity-100' : 'opacity-0 group-hover/card:opacity-100'
                                        }`}>
                                        <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-lg transform scale-90 group-hover/card:scale-100 transition-all duration-200">
                                          <Play size={10} fill="black" className="text-black ml-0.5" />
                                        </div>
                                      </div>
                                      {(isFiller || isRecap) && (
                                        <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[7px] font-bold uppercase tracking-wider bg-black/70 text-yellow-400">
                                          {isFiller ? 'Filler' : 'Recap'}
                                        </div>
                                      )}
                                    </div>

                                    {/* Right: details */}
                                    <div className="min-w-0 flex-1 flex flex-col justify-center select-text">
                                      <div className="flex items-baseline justify-between gap-2">
                                        <h4 className={`text-xs font-medium truncate ${isCurrent ? 'text-red-500' : 'text-white'}`}>
                                          {ep.episode_number}. {ep.name}
                                        </h4>
                                        {ep.runtime && (
                                          <span className="text-[9px] text-zinc-500 font-light shrink-0">
                                            {ep.runtime}m
                                          </span>
                                        )}
                                      </div>

                                      {isCurrent && ep.overview && (
                                        <p className="text-[10px] text-zinc-400 font-light mt-1 leading-normal line-clamp-2 select-text">
                                          {ep.overview}
                                        </p>
                                      )}

                                      {!isCurrent && ep.air_date && (
                                        <span className="text-[9px] text-zinc-500 font-light mt-0.5">
                                          {new Date(ep.air_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              });
                            })()
                          )}
                        </div>
                      </div>
                    </div>
                    )}

                      {/* Settings Menu Button & Popup */}
                    <div className="relative flex items-center justify-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = !isSettingsOpen;
                          closeAllMenus();
                          setIsSettingsOpen(next);
                          setSettingsView('main');
                        }}
                        className={`p-1.5 sm:p-2 transition-all duration-200 active:scale-90 hover:rotate-45 ${isSettingsOpen ? 'text-red-500 hover:text-red-600' : 'text-white/95 hover:text-white'}`}
                        title="Settings"
                      >
                        <Settings size={22} className="sm:w-6 sm:h-6" />
                      </button>

                      {/* Settings Panel Container */}
                      {isSettingsOpen && (
                        <div
                          data-controls
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            maxHeight: `${Math.max(200, Math.min(320, playerContainerHeight - 75))}px`
                          }}
                          className="absolute bottom-12 sm:bottom-14 right-0 sm:right-2 bg-[#0e1015]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl z-[60] flex flex-col w-[280px] sm:w-[310px] max-w-[calc(100vw-24px)] overflow-hidden transition-all duration-200 ease-out origin-bottom-right text-left select-none ring-1 ring-black/40"
                        >
                          {/* 1. Main Menu View */}
                          {settingsView === 'main' && (
                            <div className="flex flex-col h-full min-h-0">
                              {/* Fixed Header */}
                              <div className="shrink-0 px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between bg-[#0e1015]">
                                <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-widest">Settings</span>
                              </div>

                              {/* Scrollable Menu Items */}
                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 sm:p-2.5 flex flex-col">
                                {/* SOURCES SECTION */}
                                <div className="flex flex-col border-b border-white/[0.08] pb-1.5 mb-1.5">
                                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block px-3 pt-1 pb-1">
                                    Sources
                                  </span>

                                  {/* Quality Row */}
                                  <button
                                    onClick={() => setSettingsView('quality')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <span className="w-[18px] h-[13px] border-[1.2px] border-zinc-400 group-hover:border-zinc-200 rounded-[3px] flex items-center justify-center text-[7.5px] font-black tracking-tight text-zinc-300 group-hover:text-white leading-none transition-colors">
                                        HD
                                      </span>
                                      <span>Quality</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{selectedQuality || 'Auto'}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Source quality / Provider Row */}
                                  <button
                                    onClick={() => setSettingsView('providers')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Tv size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Source quality</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span className="truncate max-w-[100px]">{PROVIDERS.find(p => p.id === activeEffectiveServerId)?.name || 'Auto'}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Server Row (Conditional) */}
                                  {(((selectedProviderId.startsWith('encdec') || selectedProviderId === 'cinepro_core') && encDecServers.length > 0) || selectedProviderId.startsWith('megaplay') || selectedProviderId === 'videasy_adfree') && (
                                    <button
                                      onClick={() => setSettingsView('servers')}
                                      className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <Sliders size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                        <span>Server</span>
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                        <span className="truncate max-w-[100px]">
                                          {selectedProviderId.startsWith('megaplay')
                                            ? (selectedProviderId === 'megaplay_mirror' ? 'Mirror' : selectedProviderId === 'megaplay_rapid' ? 'Rapid' : 'HD')
                                            : selectedProviderId === 'videasy_adfree'
                                              ? selectedVideasyServer
                                              : (selectedEncDecServer || 'Auto')}
                                        </span>
                                        <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                      </div>
                                    </button>
                                  )}

                                  {/* Download Row */}
                                  <button
                                    onClick={() => setSettingsView('download')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Download size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Download</span>
                                    </div>
                                    <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                  </button>
                                </div>

                                {/* VIDEO & AUDIO SECTION */}
                                <div className="flex flex-col border-b border-white/[0.08] pb-1.5 mb-1.5">
                                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block px-3 pt-1 pb-1">
                                    Video & Audio
                                  </span>

                                  {/* Aspect Ratio Row */}
                                  <button
                                    onClick={() => setSettingsView('aspectRatio')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Maximize size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Aspect Ratio</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{aspectRatio === 'contain' ? 'Original' : aspectRatio === 'cover' ? '16:9' : 'Stretch'}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Brightness Row */}
                                  <button
                                    onClick={() => setSettingsView('brightness')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Sun size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Brightness</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{brightness}%</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Playback speed Row */}
                                  <button
                                    onClick={() => setSettingsView('speed')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Zap size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Playback speed</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{playbackSpeed === 1.0 ? '1x' : `${playbackSpeed}x`}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Mirror Row */}
                                  <button
                                    onClick={() => setSettingsView('mirror')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <FlipHorizontal size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Mirror</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{isMirrored ? 'On' : 'Off'}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Chromecast Row */}
                                  <button
                                    onClick={() => {
                                      if (isCasting) {
                                        handleStopCast();
                                      } else {
                                        handleStartCast();
                                      }
                                    }}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Cast size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Chromecast</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                      <span>{isCasting ? (castDeviceName || 'Connected') : 'Off'}</span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>
                                </div>

                                {/* SUBTITLES & AUDIO SECTION */}
                                <div className="flex flex-col">
                                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block px-3 pt-1 pb-1">
                                    Subtitles & Audio
                                  </span>

                                  {/* Subtitles Row */}
                                  <button
                                    onClick={() => setSettingsView('subtitles')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Subtitles size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Subtitles</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300 max-w-[120px] truncate">
                                      <span className="truncate">
                                        {subtitleLanguage === 'None' || !subtitleLanguage || !anivexaSubtitles || anivexaSubtitles.length === 0
                                          ? 'Off'
                                          : (subtitleLanguage.length > 14 ? subtitleLanguage.slice(0, 13) + '…' : subtitleLanguage)}
                                      </span>
                                      <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                    </div>
                                  </button>

                                  {/* Subtitle Styling Link */}
                                  <button
                                    onClick={() => setSettingsView('subtitle-styling')}
                                    className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <Sliders size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                      <span>Subtitle Settings</span>
                                    </div>
                                    <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                  </button>

                                  {/* Audio Dub Row */}
                                  {(!isIframeCustomControls || currentProvider?.supportsLanguage) && (
                                    <button
                                      onClick={() => setSettingsView('language')}
                                      className="w-full py-2 px-3 rounded-xl text-xs font-normal text-zinc-200 hover:text-white hover:bg-white/[0.08] active:bg-white/[0.12] flex items-center justify-between transition-colors group"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <Languages size={15} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                        <span>Audio Dub</span>
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                                        <span>{audioLanguage}</span>
                                        <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-400" />
                                      </div>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2a. Provider Selection Sub-view */}
                          {settingsView === 'providers' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Tv size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Source quality</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {getFilteredProviders(isAnime, isWatchParty, isAnimeDirect).map((prov) => {
                                  const isActive = selectedProviderId === prov.id || prov.id === activeEffectiveServerId;
                                  return (
                                    <button
                                      key={prov.id}
                                      onClick={() => {
                                        setSelectedProviderId(prov.id);
                                        if (onProviderChange) {
                                          onProviderChange(prov.id);
                                        }
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{prov.name}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2b. Server Selection Sub-view */}
                          {settingsView === 'servers' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Sliders size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Servers</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {selectedProviderId === 'videasy_adfree' && (
                                  ['Hydrogen', 'Neon', 'Lithium', 'Oxygen', 'Vyse (English)', 'Fade (Hindi)', 'Omen (Spanish)', 'Raze (Portuguese)', 'Killjoy (German)', 'Jett', 'Tejo', 'Sage', 'Breach'].map((srv) => {
                                    const isActive = selectedVideasyServer === srv;
                                    return (
                                      <button
                                        key={srv}
                                        onClick={() => {
                                          setSelectedVideasyServer(srv);
                                          if (srv === 'Fade (Hindi)') {
                                            setAudioLanguage('Hindi');
                                            localStorage.setItem('movieverse_preferred_audio_language', 'Hindi');
                                          } else if (srv === 'Omen (Spanish)') {
                                            setAudioLanguage('Spanish');
                                            localStorage.setItem('movieverse_preferred_audio_language', 'Spanish');
                                          } else if (srv === 'Raze (Portuguese)') {
                                            setAudioLanguage('Portuguese');
                                            localStorage.setItem('movieverse_preferred_audio_language', 'Portuguese');
                                          } else if (srv === 'Killjoy (German)') {
                                            setAudioLanguage('German');
                                            localStorage.setItem('movieverse_preferred_audio_language', 'German');
                                          } else {
                                            setAudioLanguage('English');
                                            localStorage.setItem('movieverse_preferred_audio_language', 'English');
                                          }
                                          setSettingsView('main');
                                        }}
                                        className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                          }`}
                                      >
                                        <span>{srv}</span>
                                        {isActive && <Check size={14} className="text-white" />}
                                      </button>
                                    );
                                  })
                                )}

                                {selectedProviderId.startsWith('megaplay') && (
                                  [
                                    { id: 'megaplay_hd', label: 'MegaPlay HD (Primary CDN)' },
                                    { id: 'megaplay_rapid', label: 'MegaPlay Rapid (Vidstream CDN)' },
                                    { id: 'megaplay_mirror', label: 'MegaPlay Mirror (Backup CDN)' }
                                  ].map((srv) => {
                                    const isActive = selectedProviderId === srv.id || (selectedProviderId === 'megaplay' && srv.id === 'megaplay_hd');
                                    return (
                                      <button
                                        key={srv.id}
                                        onClick={() => {
                                          setSelectedProviderId(srv.id);
                                          setSettingsView('main');
                                        }}
                                        className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'}`}
                                      >
                                        <span>{srv.label}</span>
                                        {isActive && <Check size={14} className="text-white" />}
                                      </button>
                                    );
                                  })
                                )}

                                {(selectedProviderId.startsWith('encdec') || selectedProviderId === 'cinepro_core') && encDecServers.length > 0 && (
                                  encDecServers.map((srv) => {
                                    const isActive = selectedEncDecServer === srv;
                                    return (
                                      <button
                                        key={srv}
                                        onClick={() => {
                                          setSelectedEncDecServer(srv);
                                          setSettingsView('main');
                                        }}
                                        className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                          }`}
                                      >
                                        <span>{srv}</span>
                                        {isActive && <Check size={14} className="text-white" />}
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          )}

                          {/* 2c. Quality Sub-view */}
                          {settingsView === 'quality' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <span className="w-[18px] h-[13px] border-[1.2px] border-zinc-400 rounded-[3px] flex items-center justify-center text-[7.5px] font-black tracking-tight text-zinc-300 leading-none">
                                    HD
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Quality</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {customQualities.map((q) => {
                                  const isActive = selectedQuality === q.quality;
                                  return (
                                    <button
                                      key={q.quality}
                                      onClick={() => {
                                        handleQualityChange(q.quality);
                                        if (q.index !== undefined && hlsRef.current) {
                                          hlsRef.current.currentLevel = q.index;
                                        }
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{q.quality}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2c-alt. Download Sub-view */}
                          {settingsView === 'download' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Download size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Download & Links</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-2">
                                {anivexaStreamUrl ? (
                                  <div className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-white">Direct Video Stream</span>
                                      <span className="text-[10px] text-emerald-400 font-medium">HLS / MP4</span>
                                    </div>
                                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                                      High-speed direct stream link. Open to download or paste into VLC / IDM.
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <a
                                        href={anivexaStreamUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        download
                                        className="flex-1 py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium text-center transition-colors active:scale-95"
                                      >
                                        Open Stream
                                      </a>
                                      <button
                                        onClick={() => {
                                          navigator.clipboard.writeText(anivexaStreamUrl);
                                          showToast("Stream link copied to clipboard!");
                                        }}
                                        className="py-1.5 px-3 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs font-medium transition-colors active:scale-95"
                                      >
                                        Copy Link
                                      </button>
                                    </div>
                                  </div>
                                ) : embedUrl ? (
                                  <div className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-semibold text-white">Source Web Embed</span>
                                      <span className="text-[10px] text-blue-400 font-medium">{PROVIDERS.find(p => p.id === selectedProviderId)?.name || 'Provider'}</span>
                                    </div>
                                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                                      Direct player embed page. You can open it in a separate tab or download through your browser extension.
                                    </p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <a
                                        href={embedUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium text-center transition-colors active:scale-95"
                                      >
                                        Open Embed
                                      </a>
                                      <button
                                        onClick={() => {
                                          navigator.clipboard.writeText(embedUrl);
                                          showToast("Embed link copied to clipboard!");
                                        }}
                                        className="py-1.5 px-3 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs font-medium transition-colors active:scale-95"
                                      >
                                        Copy Link
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-center py-6 text-zinc-500 text-xs italic">
                                    No download link available for this source.
                                  </div>
                                )}

                                {/* Subtitles download */}
                                {anivexaSubtitles && anivexaSubtitles.length > 0 && (
                                  <div className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                                    <span className="text-xs font-semibold text-white">Download Subtitles</span>
                                    <div className="flex flex-col gap-1 max-h-28 overflow-y-auto custom-scrollbar mt-0.5">
                                      {anivexaSubtitles.map((sub, idx) => {
                                        const label = sub.label || sub.language || sub.lang || `Track ${idx + 1}`;
                                        return (
                                          <div key={idx} className="flex items-center justify-between py-1 px-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] text-xs transition-colors">
                                            <span className="text-zinc-300 truncate max-w-[140px]">{label}</span>
                                            {sub.url ? (
                                              <a
                                                href={sub.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                download={`${displayTitle}_${label}.vtt`}
                                                className="text-[10px] text-red-400 hover:text-red-300 font-medium"
                                              >
                                                .VTT
                                              </a>
                                            ) : (
                                              <span className="text-[10px] text-zinc-500">Embedded</span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* 2d. Subtitles Sub-view */}
                          {settingsView === 'subtitles' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Subtitles size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Subtitles</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {/* Customize Subtitles Link */}
                                <button
                                  onClick={() => setSettingsView('subtitle-styling')}
                                  className="w-full py-2 px-3 rounded-xl text-xs text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-between transition-all border border-white/5 hover:border-white/10 mb-1"
                                >
                                  <div className="flex items-center gap-2.5">
                                    <Sliders size={14} className="text-zinc-400" />
                                    <span>Subtitle Settings</span>
                                  </div>
                                  <ChevronRight size={12} className="text-zinc-500" />
                                </button>

                                {/* None */}
                                <button
                                  onClick={() => {
                                    setSubtitleLanguage('None');
                                    setPreferredSubtitleLanguage('None');
                                    try { localStorage.setItem('movieverse_preferred_subtitle_language', 'None'); } catch (e) { }
                                    if (selectedProviderId === 'cinesrc') {
                                      sendCineSrcCommand('setSubtitle', ['None']);
                                    }
                                    if (videoRef.current) {
                                      const tracks = videoRef.current.textTracks;
                                      for (let i = 0; i < tracks.length; i++) {
                                        tracks[i].mode = 'disabled';
                                      }
                                    }
                                    setSettingsView('main');
                                  }}
                                  className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${subtitleLanguage === 'None' ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                    }`}
                                >
                                  <span>Off</span>
                                  {subtitleLanguage === 'None' && <Check size={14} className="text-white" />}
                                </button>

                                {(!anivexaSubtitles || anivexaSubtitles.length === 0) && (
                                  <div className="py-4 px-3 text-center text-xs text-zinc-500 italic">
                                    No subtitles available for this source
                                  </div>
                                )}

                                {/* Native subtitle tracks */}
                                {anivexaSubtitles && anivexaSubtitles.some(s => !s.isOS) && (
                                  anivexaSubtitles.map((sub, idx) => {
                                    if (sub.isOS) return null;
                                    const label = sub.label || sub.language || sub.lang || `Track ${idx + 1}`;
                                    const isActive = subtitleLanguage === label;
                                    return (
                                      <button
                                        key={`native-${idx}`}
                                        onClick={() => {
                                          setSubtitleLanguage(label);
                                          setPreferredSubtitleLanguage(label);
                                          try { localStorage.setItem('movieverse_preferred_subtitle_language', label); } catch (e) { }
                                          if (selectedProviderId === 'cinesrc') {
                                            sendCineSrcCommand('setSubtitle', [label]);
                                          }
                                          if (videoRef.current) {
                                            const tracks = videoRef.current.textTracks;
                                            for (let i = 0; i < tracks.length; i++) {
                                              tracks[i].mode = i === idx ? 'showing' : 'disabled';
                                            }
                                          }
                                          setSettingsView('main');
                                        }}
                                        className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                          }`}
                                      >
                                        <span>{label}</span>
                                        {isActive && <Check size={14} className="text-white" />}
                                      </button>
                                    );
                                  })
                                )}

                                {/* OpenSubtitles section */}
                                {anivexaSubtitles && anivexaSubtitles.some(s => s.isOS) && (
                                  <>
                                    <div className="text-[9px] font-semibold text-zinc-500 uppercase tracking-widest px-3 pt-2 pb-1 border-t border-white/5 mt-1 mb-1">
                                      OpenSubtitles
                                    </div>
                                    {anivexaSubtitles.map((sub, idx) => {
                                      if (!sub.isOS) return null;
                                      const label = sub.label || sub.language || sub.lang || `Track ${idx + 1}`;
                                      const isActive = subtitleLanguage === label;
                                      return (
                                        <button
                                          key={`os-${idx}`}
                                          onClick={() => {
                                            setSubtitleLanguage(label);
                                          setPreferredSubtitleLanguage(label);
                                          try { localStorage.setItem('movieverse_preferred_subtitle_language', label); } catch (e) { }
                                            if (selectedProviderId === 'cinesrc') {
                                              sendCineSrcCommand('setSubtitle', [label]);
                                            }
                                            if (videoRef.current) {
                                              const tracks = videoRef.current.textTracks;
                                              for (let i = 0; i < tracks.length; i++) {
                                                tracks[i].mode = 'disabled';
                                              }
                                            }
                                            setSettingsView('main');
                                          }}
                                          className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                            }`}
                                        >
                                          <span>{label}</span>
                                          {isActive && <Check size={14} className="text-white" />}
                                        </button>
                                      );
                                    })}
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {/* 2e. Subtitle Styling Sub-view */}
                          {settingsView === 'subtitle-styling' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('subtitles')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Sliders size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Subtitle Style</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-3">
                                {/* Size */}
                                <div className="flex justify-between items-center gap-2 px-2">
                                  <span className="text-xs text-zinc-300 font-normal">Text Size</span>
                                  <select
                                    value={subSize}
                                    onChange={(e) => {
                                      setSubSize(e.target.value as any);
                                      localStorage.setItem('movieverse_subtitle_size', e.target.value);
                                    }}
                                    className="bg-[#08080a] border border-white/10 text-white rounded-lg px-2 py-1 text-xs font-normal focus:outline-none cursor-pointer"
                                  >
                                    <option value="small">Small</option>
                                    <option value="medium">Normal</option>
                                    <option value="large">Large</option>
                                    <option value="xlarge">Extra Large</option>
                                  </select>
                                </div>

                                {/* Color */}
                                <div className="flex justify-between items-center gap-2 px-2">
                                  <span className="text-xs text-zinc-300 font-normal">Text Color</span>
                                  <select
                                    value={subColor}
                                    onChange={(e) => {
                                      setSubColor(e.target.value as any);
                                      localStorage.setItem('movieverse_subtitle_color', e.target.value);
                                    }}
                                    className="bg-[#08080a] border border-white/10 text-white rounded-lg px-2 py-1 text-xs font-normal focus:outline-none cursor-pointer"
                                  >
                                    <option value="white">White</option>
                                    <option value="yellow">Yellow</option>
                                    <option value="cyan">Cyan</option>
                                    <option value="green">Green</option>
                                  </select>
                                </div>

                                {/* Background */}
                                <div className="flex justify-between items-center gap-2 px-2">
                                  <span className="text-xs text-zinc-300 font-normal">Background</span>
                                  <select
                                    value={subBg}
                                    onChange={(e) => {
                                      setSubBg(e.target.value as any);
                                      localStorage.setItem('movieverse_subtitle_background', e.target.value);
                                    }}
                                    className="bg-[#08080a] border border-white/10 text-white rounded-lg px-2 py-1 text-xs font-normal focus:outline-none cursor-pointer"
                                  >
                                    <option value="none">None</option>
                                    <option value="translucent">Shadowed</option>
                                    <option value="solid">Solid</option>
                                  </select>
                                </div>

                                {/* Edge Style */}
                                <div className="flex justify-between items-center gap-2 px-2">
                                  <span className="text-xs text-zinc-300 font-normal">Edge Style</span>
                                  <select
                                    value={subShadow}
                                    onChange={(e) => {
                                      setSubShadow(e.target.value as any);
                                      localStorage.setItem('movieverse_subtitle_shadow', e.target.value);
                                    }}
                                    className="bg-[#08080a] border border-white/10 text-white rounded-lg px-2 py-1 text-xs font-normal focus:outline-none cursor-pointer"
                                  >
                                    <option value="drop-shadow">Shadow</option>
                                    <option value="outline">Outline</option>
                                    <option value="none">None</option>
                                  </select>
                                </div>

                                {/* Casing */}
                                <div className="flex justify-between items-center gap-2 px-2">
                                  <span className="text-xs text-zinc-300 font-normal">Casing</span>
                                  <select
                                    value={subCasing}
                                    onChange={(e) => {
                                      setSubCasing(e.target.value as any);
                                      localStorage.setItem('movieverse_subtitle_casing', e.target.value);
                                    }}
                                    className="bg-[#08080a] border border-white/10 text-white rounded-lg px-2 py-1 text-xs font-normal focus:outline-none cursor-pointer"
                                  >
                                    <option value="smart">Smart Casing</option>
                                    <option value="as-is">As In File</option>
                                  </select>
                                </div>

                                {/* Delay Control */}
                                <div className="flex flex-col gap-2 border-t border-white/10 pt-3 px-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Sync / Delay</span>
                                    <span className="text-xs font-mono text-zinc-300">
                                      {subDelay === 0 ? 'Synced' : subDelay > 0 ? `+${subDelay.toFixed(1)}s` : `${subDelay.toFixed(1)}s`}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <button
                                      onClick={() => {
                                        const next = parseFloat((subDelay - 0.5).toFixed(1));
                                        setSubDelay(next);
                                        // session-only delay
                                      }}
                                      className="flex-1 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-normal border border-white/5 text-center active:scale-95 transition-all"
                                    >
                                      -0.5s
                                    </button>
                                    <button
                                      onClick={() => {
                                        setSubDelay(0);
                                        // reset session delay
                                      }}
                                      className="px-4 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg text-xs font-normal border border-white/5 text-center active:scale-95 transition-all"
                                    >
                                      Reset
                                    </button>
                                    <button
                                      onClick={() => {
                                        const next = parseFloat((subDelay + 0.5).toFixed(1));
                                        setSubDelay(next);
                                        // session-only delay
                                      }}
                                      className="flex-1 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-lg text-xs font-normal border border-white/5 text-center active:scale-95 transition-all"
                                    >
                                      +0.5s
                                    </button>
                                  </div>

                                  <button
                                    onClick={() => {
                                      setSettingsView('subtitle-timeline');
                                      setSelectedTimelineCueIndex(null);
                                      setTimelineSearchQuery('');
                                      setTimelineInputVal('');
                                    }}
                                    className="w-full mt-1.5 py-1.5 px-2.5 rounded-lg border border-white/5 hover:border-white/10 bg-white/5 hover:bg-white/10 text-white text-[10px] font-normal flex items-center justify-between transition-all"
                                  >
                                    <span className="text-zinc-400">Timeline Editor (Align line-by-line)</span>
                                    <ChevronRight size={12} className="text-zinc-500" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2e-alt. Subtitle Timeline Editor Sub-view */}
                          {settingsView === 'subtitle-timeline' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('subtitle-styling')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Sliders size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Timeline Editor</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-2">
                                {activeSubtitleCues.length === 0 ? (
                                  <div className="text-[11px] text-zinc-500 text-center py-6 italic">
                                    No parsed subtitles available to edit. Ensure subtitles are enabled.
                                  </div>
                                ) : (
                                  <div className="flex flex-col gap-2">
                                    <p className="text-[10px] text-zinc-400 leading-normal font-light px-1">
                                      Click any line below when you hear it. Aligning one line syncs the entire file.
                                    </p>

                                    <div className="px-1">
                                      <input
                                        type="text"
                                        placeholder="Search subtitle text..."
                                        value={timelineSearchQuery}
                                        onChange={(e) => setTimelineSearchQuery(e.target.value)}
                                        className="w-full bg-[#08080a] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none"
                                      />
                                    </div>

                                    <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                                      {(() => {
                                        let filteredCues = activeSubtitleCues.map((cue, index) => ({ cue, index }));
                                        if (timelineSearchQuery.trim()) {
                                          const query = timelineSearchQuery.toLowerCase();
                                          filteredCues = filteredCues.filter(item => item.cue.text.toLowerCase().includes(query));
                                        } else {
                                          const currentPlayTime = playerCurrentTime - subDelay;
                                          let closestIdx = 0;
                                          let minDiff = Infinity;
                                          for (let i = 0; i < activeSubtitleCues.length; i++) {
                                            const diff = Math.abs(activeSubtitleCues[i].start - currentPlayTime);
                                            if (diff < minDiff) {
                                              minDiff = diff;
                                              closestIdx = i;
                                            }
                                          }
                                          const startIdx = Math.max(0, closestIdx - 15);
                                          const endIdx = Math.min(activeSubtitleCues.length, closestIdx + 15);
                                          filteredCues = filteredCues.slice(startIdx, endIdx);
                                        }

                                        if (filteredCues.length === 0) {
                                          return <div className="text-[10px] text-zinc-600 text-center py-4">No matching lines found.</div>;
                                        }

                                        return filteredCues.map(({ cue, index }) => {
                                          const isSelected = selectedTimelineCueIndex === index;
                                          const isActiveNow = playerCurrentTime - subDelay >= cue.start && playerCurrentTime - subDelay <= cue.end;
                                          return (
                                            <div key={index} className="flex flex-col gap-1">
                                              <button
                                                onClick={() => {
                                                  if (isSelected) {
                                                    setSelectedTimelineCueIndex(null);
                                                  } else {
                                                    setSelectedTimelineCueIndex(index);
                                                    setTimelineInputVal(formatCueTime(playerCurrentTime));
                                                  }
                                                }}
                                                className={`w-full text-left py-2 px-2.5 rounded-xl text-xs transition-all hover:bg-white/5 border ${isActiveNow
                                                  ? 'border-white/20 bg-white/5 text-white'
                                                  : isSelected
                                                    ? 'border-white/10 bg-white/5 text-white'
                                                    : 'border-transparent text-zinc-400'
                                                  }`}
                                              >
                                                <div className="flex justify-between items-center text-[10px] text-zinc-500 font-mono mb-0.5">
                                                  <span>{formatCueTime(cue.start)} &rarr; {formatCueTime(cue.end)}</span>
                                                  {isActiveNow && <span className="text-white text-[9px] uppercase tracking-wider font-sans">Active</span>}
                                                </div>
                                                <p className="line-clamp-2 leading-relaxed">{cue.text}</p>
                                              </button>

                                              {isSelected && (
                                                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 mx-1 my-1 flex flex-col gap-2.5 animate-in fade-in duration-200">
                                                  <div className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider">
                                                    Sync Timing for this dialogue:
                                                  </div>

                                                  <div className="flex items-center gap-2">
                                                    <input
                                                      type="text"
                                                      value={timelineInputVal}
                                                      onChange={(e) => setTimelineInputVal(e.target.value)}
                                                      placeholder="MM:SS.S (e.g. 01:25.5)"
                                                      className="flex-1 bg-[#08080a] border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono focus:outline-none"
                                                    />

                                                    <button
                                                      onClick={() => setTimelineInputVal(formatCueTime(playerCurrentTime))}
                                                      className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-white rounded-lg text-[10px] font-normal border border-white/5 transition-colors"
                                                    >
                                                      Use TV Time
                                                    </button>
                                                  </div>

                                                  <div className="flex items-center gap-2 mt-1">
                                                    <button
                                                      onClick={() => {
                                                        const newTime = parseTimeString(timelineInputVal);
                                                        if (newTime !== null) {
                                                          const diff = parseFloat((newTime - cue.start).toFixed(1));
                                                          setSubDelay(diff);
                                                          // session-only delay
                                                          showToast(`Synced! Global offset set to ${diff > 0 ? `+${diff}` : diff}s`);
                                                          setSelectedTimelineCueIndex(null);
                                                        } else {
                                                          showToast("Invalid format. Use MM:SS.S or seconds.");
                                                        }
                                                      }}
                                                      className="flex-1 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-[10px] font-normal border border-white/5 transition-all text-center active:scale-95"
                                                    >
                                                      Apply Global Sync
                                                    </button>

                                                    <button
                                                      onClick={() => setSelectedTimelineCueIndex(null)}
                                                      className="px-3 py-1.5 bg-black hover:bg-zinc-950 text-zinc-400 rounded-lg text-[10px] font-normal border border-white/5 transition-all text-center active:scale-95"
                                                    >
                                                      Cancel
                                                    </button>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        });
                                      })()}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* 2f. Audio Language Sub-view */}
                          {settingsView === 'language' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Languages size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Audio Dub</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {['English', 'Hindi', 'Spanish', 'Japanese', 'French', 'German', 'Portuguese', 'Russian'].map(lang => {
                                  const isActive = audioLanguage.toLowerCase() === lang.toLowerCase();
                                  const isEnabled = !useCustomControls || !hlsManifestLoaded || detectedAudioLanguages.includes(lang) || isActive;
                                  return (
                                    <button
                                      key={lang}
                                      disabled={!isEnabled}
                                      onClick={() => {
                                        if (!isEnabled) return;
                                        setAudioLanguage(lang);
                                        localStorage.setItem('movieverse_preferred_audio_language', lang);
                                        if (selectedProviderId === 'cinesrc') {
                                          sendCineSrcCommand('setLanguage', [lang]);
                                          sendCineSrcCommand('setAudio', [lang]);
                                        }

                                        if (hlsRef.current) {
                                          const tracks = hlsRef.current.audioTracks || [];
                                          const trackIndex = getAudioTrackIndexForLanguage(tracks, lang);
                                          if (trackIndex !== -1) {
                                            hlsRef.current.audioTrack = trackIndex;
                                          }
                                        } else if (videoRef.current) {
                                          switchNativeAudioTrack(videoRef.current, lang);
                                        }
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : !isEnabled ? 'opacity-30 cursor-not-allowed text-zinc-600' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{lang}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2g. Speed Sub-view */}
                          {settingsView === 'speed' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Zap size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Playback Speed</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {[0.5, 1.0, 1.25, 1.5, 2.0].map((speed) => {
                                  const isActive = playbackSpeed === speed;
                                  return (
                                    <button
                                      key={speed}
                                      onClick={() => {
                                        changePlaybackSpeed(speed);
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{speed === 1.0 ? '1x (Normal)' : `${speed}x`}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2h. Aspect Ratio Sub-view */}
                          {settingsView === 'aspectRatio' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Maximize size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Aspect Ratio</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {[
                                  { id: 'contain', label: 'Original' },
                                  { id: 'cover', label: '16:9' },
                                  { id: 'fill', label: 'Stretch' }
                                ].map((opt) => {
                                  const isActive = aspectRatio === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      onClick={() => {
                                        setAspectRatio(opt.id as any);
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{opt.label}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2i. Brightness Sub-view */}
                          {settingsView === 'brightness' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <Sun size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Brightness</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {[50, 75, 100, 125, 150].map((val) => {
                                  const isActive = brightness === val;
                                  return (
                                    <button
                                      key={val}
                                      onClick={() => {
                                        setBrightness(val);
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{val === 100 ? '100% (Normal)' : `${val}%`}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 2j. Mirror Sub-view */}
                          {settingsView === 'mirror' && (
                            <div className="flex flex-col h-full min-h-0">
                              <div className="shrink-0 px-3 py-2 border-b border-white/[0.08] bg-[#0e1015] flex items-center">
                                <button
                                  onClick={() => setSettingsView('main')}
                                  className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
                                >
                                  <ChevronLeft size={16} />
                                  <FlipHorizontal size={14} className="text-zinc-400" />
                                  <span className="text-[10px] font-bold uppercase tracking-wider">Mirror</span>
                                </button>
                              </div>

                              <div className="flex-1 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-0.5">
                                {[
                                  { value: false, label: 'Off' },
                                  { value: true, label: 'On' }
                                ].map((opt) => {
                                  const isActive = isMirrored === opt.value;
                                  return (
                                    <button
                                      key={opt.label}
                                      onClick={() => {
                                        setIsMirrored(opt.value);
                                        setSettingsView('main');
                                      }}
                                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition-all hover:bg-white/[0.08] ${isActive ? 'text-white bg-white/[0.08] font-medium' : 'text-zinc-400'
                                        }`}
                                    >
                                      <span>{opt.label}</span>
                                      {isActive && <Check size={14} className="text-white" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <button onClick={toggleFullscreen} className="p-2 text-white/95 hover:text-white transition-transform active:scale-90" title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
                      {isFullscreen ? <Minimize size={24} /> : <Maximize size={24} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* On-screen visual feedback for keyboard shortcuts */}
            {overlayFeedback.visible && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-in fade-in zoom-in-95 duration-200">
                <div className="p-5 rounded-full bg-black/70 backdrop-blur-md border border-white/10 flex items-center justify-center text-white shadow-2xl scale-100 transition-transform">
                  {overlayFeedback.icon === 'play' && <Play size={28} fill="white" className="ml-1" />}
                  {overlayFeedback.icon === 'pause' && <Pause size={28} fill="white" />}
                  {overlayFeedback.icon === 'forward' && <RotateCw size={28} />}
                  {overlayFeedback.icon === 'rewind' && <RotateCcw size={28} />}
                  {overlayFeedback.icon === 'volume-up' && <Volume2 size={28} />}
                  {overlayFeedback.icon === 'volume-down' && <Volume2 size={28} className="opacity-60" />}
                  {overlayFeedback.icon === 'volume-mute' && <VolumeX size={28} />}
                  {!['play', 'pause', 'forward', 'rewind'].includes(overlayFeedback.icon) && overlayFeedback.text && (
                    <span className="text-xs font-light tracking-widest ml-2.5 select-none">{overlayFeedback.text}</span>
                  )}
                </div>
              </div>
            )}

            {/* TV-friendly auto-next episode countdown card */}
            {showNextCountdown && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 animate-in fade-in zoom-in-95 duration-300">
                <div className="p-6 rounded-2xl bg-zinc-950/95 backdrop-blur-xl border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] text-center w-72 max-w-sm">
                  <div className="text-[10px] text-zinc-500 font-extrabold uppercase tracking-[0.2em] mb-2">Up Next</div>
                  <h4 className="text-white text-sm font-black tracking-wide truncate mb-1">
                    Episode {currentEpisode + 1}
                  </h4>
                  <p className="text-zinc-400 text-xs mb-5">
                    Starting in <span className="text-red-500 font-extrabold">{nextCountdownTime}</span> seconds...
                  </p>
                  <div className="flex gap-2.5 justify-center">
                    <button
                      onClick={playNextEpisode}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl transition-all shadow-lg active:scale-95 flex items-center gap-1.5"
                    >
                      <Play size={12} fill="white" /> Play Now
                    </button>
                    <button
                      onClick={() => setShowNextCountdown(false)}
                      className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white font-bold text-[10px] uppercase tracking-wider rounded-xl transition-all active:scale-95"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top Header Overlay (empty container) */}

        {/* Server Selector Modal for Application Providers */}
        {isServerModalOpen && (
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={() => setIsServerModalOpen(false)}
          >
            {/* Modal Container */}
            <div
              className="bg-[#0b0b0e]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 sm:p-5 w-full max-w-xl max-h-[80vh] flex flex-col shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header with embedded close button */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">Select Streaming Server</h3>
                    <p className="text-[11px] text-zinc-400">Live parallel server health & response speed</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsServerModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                  title="Close"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Scrollable Grid of Provider Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1 custom-scrollbar pb-1">
                {getFilteredProviders(isAnime, isWatchParty, isAnimeDirect).map((prov) => {
                  const isActive = selectedProviderId === prov.id || prov.id === activeEffectiveServerId;
                  const { flagUrl, langLabel } = getServerDetails(prov.name);
                  const probeBadge = autoProbeBadges[prov.id];
                  const rawStatus = serverStatuses[prov.id] || probeBadge?.status;
                  const isVerifiedOrPlaying = verifiedPlaybackServers[prov.id] || (isActive && (isPlaying || playerCurrentTime > 0));
                  const isWorking = isVerifiedOrPlaying || rawStatus === 'online' || rawStatus === 'playing';
                  const isFailed = rawStatus === 'offline' || rawStatus === 'failed';

                  let statusLabel = 'Testing';
                  let dotClass = 'bg-amber-400 animate-pulse';
                  let textClass = 'text-amber-300';
                  let borderClass = 'border-white/5';

                  if (isWorking) {
                    statusLabel = probeBadge?.latency ? `${probeBadge.latency}ms` : 'Online';
                    dotClass = 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]';
                    textClass = 'text-emerald-400 font-semibold';
                    borderClass = 'border-emerald-500/20';
                  } else if (isFailed) {
                    statusLabel = 'Offline';
                    dotClass = 'bg-rose-500';
                    textClass = 'text-rose-400';
                    borderClass = 'border-rose-500/20 opacity-60';
                  }

                  return (
                    <button
                      key={prov.id}
                      onClick={() => {
                        setSelectedProviderId(prov.id);
                        if (onProviderChange) {
                          onProviderChange(prov.id);
                        }
                        setIframeLoading(true);
                        setIsServerModalOpen(false);
                        const newUrl = getEmbedUrlForProvider(prov.id, currentProgressRef.current);
                        setEmbedUrl(newUrl);
                      }}
                      className={`group relative rounded-xl p-2.5 flex items-center justify-between gap-2 transition-all border active:scale-95 cursor-pointer min-h-[44px] ${isActive
                        ? 'bg-red-500/15 border-red-500 text-white shadow-[0_0_12px_rgba(239,68,68,0.2)] font-bold'
                        : `bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-200 ${borderClass} hover:border-white/20`
                        }`}
                    >
                      {/* Flag + Provider Name */}
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={flagUrl}
                          alt={langLabel}
                          className="w-4.5 h-3 rounded-xs object-cover border border-white/10 shadow-xs shrink-0 select-none pointer-events-none"
                        />
                        <span className="text-xs font-semibold tracking-wide truncate text-left">
                          {prov.name}
                        </span>
                      </div>

                      {/* Active Indicator + Status Badge */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive && (
                          <div className="w-3.5 h-3.5 rounded-full bg-red-600 text-white flex items-center justify-center border border-white/20 shadow-sm">
                            <Check size={8} strokeWidth={3.5} />
                          </div>
                        )}
                        <div className="flex items-center gap-1 bg-black/60 px-1.5 py-0.5 rounded-full border border-white/5">
                          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                          <span className={`text-[9px] font-mono ${textClass}`}>{statusLabel}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

      </div>

      {toastMessage && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/80 backdrop-blur-md border border-white/10 rounded-xl text-white font-bold text-xs tracking-wider uppercase z-50 flex items-center gap-2 shadow-2xl animate-in slide-in-from-top-4 duration-300">
          <Zap className="text-yellow-400 animate-pulse" size={14} />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );

  const [sidebarPosition, setSidebarPosition] = useState<'left' | 'right'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('movieverse_player_sidebar_pos_v2') as 'left' | 'right') || 'right';
    }
    return 'right';
  });

  const [activeSidebarTab, setActiveSidebarTab] = useState<'episodes' | 'servers'>(
    isTvShow ? 'episodes' : 'servers'
  );

  useEffect(() => {
    if (!isTvShow) {
      setActiveSidebarTab('servers');
    }
  }, [isTvShow]);


  const getServerBadge = (id: string, index: number) => {
    if (id === 'auto') return { label: 'Fast', isFast: true };
    if (id === 'cinesrc' || id === 'vidfast' || id === 'vidstuck') return { label: 'Fast', isFast: true };
    if (id === 'vidmeth' || id === 'vidsrc' || id === 'peachify' || id === 'cinezo') return { label: 'HD' };
    if (id === 'vidbolt' || id === 'viduki') return { label: 'Fast', isFast: true };
    if (id === 'megaplay_hd') return { label: 'HD', isFast: true };
    if (id === 'megaplay_rapid') return { label: 'Fast', isFast: true };
    if (id === 'megaplay_mirror') return { label: 'Backup' };
    if (id === 'vidnest_animepahe' || id.startsWith('megaplay')) return { label: 'Fast', isFast: true };
    return index % 2 === 0 ? { label: 'HD' } : { label: 'Fast', isFast: true };
  };

  const getEpisodeThumbnail = (ep: any) => {
    if (ep.still_path) {
      return ep.still_path.startsWith('http') ? ep.still_path : `${TMDB_IMAGE_BASE}${ep.still_path}`;
    }
    if (ep.image) {
      return ep.image;
    }
    if (details?.backdrop_path) {
      return details.backdrop_path.startsWith('http') ? details.backdrop_path : `${TMDB_IMAGE_BASE}${details.backdrop_path}`;
    }
    if (details?.poster_path) {
      return details.poster_path.startsWith('http') ? details.poster_path : `${TMDB_IMAGE_BASE}${details.poster_path}`;
    }
    return null;
  };

  const getEpisodeDuration = (ep: any) => {
    if (ep.runtime) return `${ep.runtime} min`;
    if (details?.episode_run_time && details.episode_run_time[0]) return `${details.episode_run_time[0]} min`;
    if (ep.air_date) return ep.air_date;
    return '';
  };

  return (
    <div 
      className="w-full h-full min-h-screen bg-[#07080b] text-zinc-100 select-none overflow-x-hidden overflow-y-auto custom-scrollbar relative"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Outfit", system-ui, sans-serif' }}
    >
      {/* Ambient background glow from backdrop */}
      {details?.backdrop_path && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          <div
            className="w-full h-full opacity-10 blur-3xl scale-105"
            style={{
              backgroundImage: `url(${details.backdrop_path.startsWith('http') ? details.backdrop_path : `${TMDB_IMAGE_BASE}${details.backdrop_path}`})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          />
        </div>
      )}

      {/* Top Navbar */}
      <div className={`w-full ${isWatchParty ? 'max-w-none px-4 sm:px-6' : 'max-w-[1700px] px-3 sm:px-6'} mx-auto pt-3 sm:pt-4 pb-2 flex items-center justify-between gap-3 overflow-hidden relative z-50 pointer-events-auto`}>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (document.fullscreenElement && document.exitFullscreen) {
              document.exitFullscreen().catch(() => {});
            }
            if (videoRef.current && (videoRef.current as any).webkitDisplayingFullscreen) {
              try { (videoRef.current as any).webkitExitFullscreen?.(); } catch {}
            }
            setIsFullscreen(false);
            onClose();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="group relative z-50 pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-normal text-zinc-300 hover:text-white transition-all active:scale-95 shadow-sm min-w-0 cursor-pointer border border-white/[0.06]"
          title="Go back"
        >
          <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-0.5 shrink-0" />
          <span className="font-medium text-zinc-200 group-hover:text-white">Back</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {isWatchParty && (
            <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300 text-xs font-normal flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Watch Party Active
            </span>
          )}
        </div>
      </div>

      {/* Main Split Layout: Player on Left + Sidebar (Episodes, Details, Servers) on Right */}
      <div className={`w-full ${isWatchParty ? 'max-w-none px-3 sm:px-6' : 'max-w-[1700px] px-3 py-2 sm:p-5'} mx-auto flex-1 flex flex-col ${!isWatchParty && (sidebarPosition === 'right' ? 'lg:flex-row' : 'lg:flex-row-reverse')} gap-4 lg:gap-5 items-start justify-center overflow-x-hidden`}>

        {/* LEFT PANEL: VIDEO STREAMING CONTENT & CONTROLS */}
        <div className="flex-1 min-w-0 flex flex-col w-full space-y-3.5 overflow-hidden">
          {/* Video Player Frame Container */}
          <div
            ref={playerVideoFrameRef}
            className={
              isFullscreen
                ? "fixed inset-0 z-[9999] w-screen h-screen bg-black flex items-center justify-center overflow-hidden"
                : "relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/[0.08] shrink-0"
            }
          >
            {renderVideoPlayerCore()}
          </div>

          {/* Under-Player Metadata & Quick Controls */}
          <div className="flex flex-col gap-1.5 px-1 pt-1">
            {/* Title */}
            <h2 className="text-base sm:text-lg font-normal text-white tracking-tight truncate">
              {displayTitle}
            </h2>

            {/* Metadata (Left) & Controls (Right) in ONE Clean Line */}
            <div className="flex items-center justify-between gap-2 w-full min-w-0 overflow-hidden">
              <div className="flex items-center gap-x-1.5 sm:gap-x-2 text-[11px] sm:text-xs text-zinc-400 font-normal min-w-0 truncate">
                {releaseYear && <span className="shrink-0">{releaseYear}</span>}
                {releaseYear && <span className="text-zinc-600 font-bold shrink-0">•</span>}
                <span className="shrink-0">{details?.adult ? '18+' : 'PG-13'}</span>
                <span className="text-zinc-600 font-bold shrink-0">•</span>
                <span className="truncate">{isTvShow ? `S${currentSeason} • E${currentEpisode}` : formattedRuntime || 'Movie'}</span>
              </div>

              {/* Right: Quick Action Buttons */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  onClick={() => setAutoPlayState(!autoPlayState)}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-normal transition-all active:scale-95 ${
                    autoPlayState
                      ? 'bg-white/[0.14] text-white font-medium'
                      : 'bg-white/[0.05] hover:bg-white/[0.09] text-zinc-300 hover:text-white'
                  }`}
                  title="Toggle Auto Play"
                >
                  <Zap size={11} className={autoPlayState ? "text-amber-400 fill-amber-400 shrink-0" : "text-zinc-400 shrink-0"} />
                  <span className="shrink-0">Auto Play</span>
                </button>

                {isTvShow && (
                  <>
                    <button
                      onClick={() => setAutoNextState(!autoNextState)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] sm:text-xs font-normal transition-all active:scale-95 ${
                        autoNextState
                          ? 'bg-white/[0.14] text-white font-medium'
                          : 'bg-white/[0.05] hover:bg-white/[0.09] text-zinc-300 hover:text-white'
                      }`}
                      title="Toggle Auto Next"
                    >
                      <SkipForward size={11} className="shrink-0" />
                      <span className="hidden sm:inline">Next</span>
                    </button>

                    <button
                      onClick={() => setAutoSkipState(!autoSkipState)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] sm:text-xs font-normal transition-all active:scale-95 ${
                        autoSkipState
                          ? 'bg-white/[0.14] text-white font-medium'
                          : 'bg-white/[0.05] hover:bg-white/[0.09] text-zinc-300 hover:text-white'
                      }`}
                      title="Toggle Auto Skip"
                    >
                      <RotateCcw size={11} className="shrink-0" />
                      <span className="hidden sm:inline">Skip</span>
                    </button>

                    <div className="flex items-center gap-0.5 pl-1 border-l border-white/10 shrink-0">
                      <button
                        disabled={currentEpisode <= 1}
                        onClick={handlePrevEpisode}
                        className="p-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] disabled:opacity-30 disabled:pointer-events-none text-zinc-300 hover:text-white text-xs font-normal transition-all active:scale-95"
                        title="Previous Episode"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        onClick={handleNextEpisode}
                        className="p-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-zinc-300 hover:text-white text-xs font-normal transition-all active:scale-95"
                        title="Next Episode"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </>
                )}

                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-zinc-300 hover:text-white transition-all active:scale-95 shrink-0"
                  title={isFullscreen ? "Exit Fullscreen" : "Expand / Fullscreen"}
                >
                  {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: SIDEBAR (Episodes, Server Selector) */}
        {!isWatchParty && (
        <div className="w-full lg:w-80 xl:w-96 shrink-0 bg-[#0e0f14]/90 border border-white/[0.08] rounded-2xl flex flex-col overflow-hidden backdrop-blur-xl shadow-2xl lg:sticky lg:top-4">
          {/* Top Tabs */}
          <div className="flex items-center justify-between px-4 pt-3.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-5">
              {isTvShow && (
                <button
                  onClick={() => setActiveSidebarTab('episodes')}
                  className={`text-xs pb-3 transition-all relative font-normal tracking-wide ${
                    activeSidebarTab === 'episodes'
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Episodes
                  {activeSidebarTab === 'episodes' && (
                    <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white rounded-full" />
                  )}
                </button>
              )}

              <button
                onClick={() => setActiveSidebarTab('servers')}
                className={`text-xs pb-3 transition-all relative font-normal tracking-wide ${
                  activeSidebarTab === 'servers'
                    ? 'text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Server
                {activeSidebarTab === 'servers' && (
                  <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white rounded-full" />
                )}
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-1.5 pb-2">
              <button
                onClick={() => {
                  const nextPos = sidebarPosition === 'right' ? 'left' : 'right';
                  setSidebarPosition(nextPos);
                  localStorage.setItem('movieverse_player_sidebar_pos_v2', nextPos);
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition-all text-xs flex items-center gap-1"
                title={`Move sidebar to ${sidebarPosition === 'right' ? 'left' : 'right'}`}
              >
                <ArrowLeftRight size={13} strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Tab 1: EPISODES CONTENT */}
          {activeSidebarTab === 'episodes' && isTvShow && (
            <div className="flex-1 flex flex-col p-3.5 space-y-3.5 overflow-hidden">
              {/* Season Dropdown */}
              {seasons.length > 0 && (
                <div className="relative">
                  <button
                    onClick={() => setIsSidebarSeasonOpen(!isSidebarSeasonOpen)}
                    className="w-full flex items-center justify-between px-3 py-2 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] rounded-xl text-xs font-normal text-zinc-200 transition-all shadow-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      {isAnime ? (
                        <span className="text-zinc-400 text-[10px] font-medium uppercase tracking-wider shrink-0">
                          {useTmdbMode ? 'TMDB' : 'AniList'}
                        </span>
                      ) : null}
                      <span className="truncate">
                        {seasons.find(s => s.season_number === currentSeason)?.name || `Season ${currentSeason}`}
                      </span>
                    </div>
                    <ChevronDown size={13} className={`text-zinc-400 shrink-0 transition-transform ${isSidebarSeasonOpen ? 'rotate-180 text-white' : ''}`} />
                  </button>

                  {isSidebarSeasonOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-[#14151b] border border-white/10 rounded-xl shadow-2xl p-1 z-50 max-h-56 overflow-y-auto custom-scrollbar animate-in fade-in duration-150">
                      {seasons.map((s) => {
                        const isSelected = s.season_number === currentSeason;
                        return (
                          <button
                            key={s.id || s.season_number}
                            onClick={() => {
                              setCurrentSeason(s.season_number);
                              onEpisodeChange?.(s.season_number, 1);
                              setCurrentEpisode(1);
                              setIsSidebarSeasonOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs font-normal rounded-lg transition-colors flex items-center justify-between ${
                              isSelected ? 'bg-white/10 text-white shadow-sm' : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <span className="truncate pr-2">{s.name}</span>
                            {s.episode_count !== undefined && s.episode_count !== null && (
                              <span className="text-[10px] text-zinc-500 font-light shrink-0">{s.episode_count} Ep</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Episodes List Container */}
              <div className="max-h-[300px] lg:max-h-[340px] overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                {episodeList.map((ep: any, idx: number) => {
                  const epNum = ep.episode_number || ep.number || (idx + 1);
                  const epTitle = ep.name || ep.title || `Episode ${epNum}`;
                  const isActive = epNum === currentEpisode;
                  const thumb = getEpisodeThumbnail(ep);
                  const duration = getEpisodeDuration(ep);

                  return (
                    <div
                      key={`ep-${epNum}-${idx}`}
                      onClick={() => handleEpisodeClick(epNum)}
                      className={`p-2 rounded-xl transition-all flex items-center gap-3 border cursor-pointer group ${
                        isActive
                          ? 'bg-white/10 border-white/20 text-white shadow-sm'
                          : 'bg-white/[0.02] border-white/[0.04] hover:bg-white/[0.05] hover:border-white/[0.08]'
                      }`}
                    >
                      <div className="w-18 h-11 rounded-lg bg-zinc-900 border border-white/5 overflow-hidden shrink-0 relative flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={epTitle}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="text-[9px] text-zinc-600 font-light">No Img</div>
                        )}
                        <div className={`absolute inset-0 flex items-center justify-center transition-opacity ${isActive ? 'bg-black/40 opacity-100' : 'bg-black/20 opacity-0 group-hover:opacity-100'}`}>
                          <Play size={11} fill="white" className="text-white" />
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 pr-1">
                        <p className={`text-xs font-normal truncate ${isActive ? 'text-white font-medium' : 'text-zinc-300 group-hover:text-white'}`}>
                          {epNum}. {epTitle}
                        </p>
                        {duration && (
                          <p className="text-[10px] font-light text-zinc-500 mt-0.5">
                            {duration}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 p-1 text-zinc-500 group-hover:text-zinc-300 transition-colors">
                        <Download size={13} strokeWidth={1.5} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* SERVERS SECTION (Below episodes) */}
              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-normal text-zinc-300 tracking-wide">Servers</span>
                  {selectedProviderId === 'auto' && (
                    <span className="text-[10px] font-normal text-zinc-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Auto-routed
                      </span>
                  )}
                </div>

                {isAnime && (
                  <div className="flex items-center gap-1.5 pb-1">
                    <button
                      onClick={() => setAnimeLanguage('sub')}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-normal transition-all ${
                        animeLanguage === 'sub' ? 'bg-white/10 text-white border border-white/20' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      SUB
                    </button>
                    <button
                      onClick={() => setAnimeLanguage('dub')}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-normal transition-all ${
                        animeLanguage === 'dub' ? 'bg-white/10 text-white border border-white/20' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      DUB
                    </button>
                  </div>
                )}

                <div className="space-y-1">
                  {displayProviders.map((prov, idx) => {
                    const isSelected = selectedProviderId === prov.id || prov.id === activeEffectiveServerId;
                    const isActuallyPlaying = prov.id === activeEffectiveServerId;
                    const badge = getServerBadge(prov.id, idx);
                    return (
                      <button
                        key={`side-server-${prov.id}-${idx}`}
                        onClick={() => {
                          setSelectedProviderId(prov.id);
                          if (typeof window !== 'undefined') {
                            const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
                            localStorage.setItem(key, prov.id);
                          }
                          onProviderChange?.(prov.id);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all text-left group ${
                          isSelected
                            ? 'bg-white/[0.12] text-white shadow-sm'
                            : 'bg-white/[0.035] hover:bg-white/[0.07] text-zinc-300 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all ${
                            isSelected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-zinc-600 group-hover:bg-zinc-400'
                          }`} />
                          <div className="flex flex-col min-w-0">
                            <span className="truncate font-normal flex items-center gap-1.5">
                              <span className={isSelected ? 'text-white font-medium' : 'text-zinc-300'}>
                                Server {idx + 1}
                              </span>
                              <span className="text-zinc-600 text-xs">•</span>
                              <span className="text-zinc-400 font-light text-[11px] truncate">{prov.name}</span>
                            </span>
                            {prov.id === 'auto' && isSelected && (
                              <span className="text-[10px] text-zinc-400 font-light flex items-center gap-1 mt-0.5">
                                Playing: {PROVIDERS.find(p => p.id === activeEffectiveServerId)?.name || 'AnimePahe'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          {isActuallyPlaying && (
                            <span className="text-[10px] text-emerald-400 font-medium">
                              Playing
                            </span>
                          )}
                          {badge.isFast ? (
                            <span className="text-zinc-400 group-hover:text-zinc-300 text-[11px] font-normal flex items-center gap-0.5">
                              <Zap size={11} className={isSelected ? "text-amber-400 fill-amber-400" : "text-zinc-500"} /> Fast
                            </span>
                          ) : (
                            <span className="text-zinc-500 text-[11px] font-normal">
                              {badge.label}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Audio Language row if supported */}
                {(currentProvider?.supportsLanguage || ['peachify', 'zxcstream', 'videasy_adfree', 'auto', 'vidfast', 'vidstuck'].includes(selectedProviderId)) && (
                  <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5 px-0.5">
                    <span className="text-[10px] font-medium text-zinc-500 uppercase tracking-wider">Audio Language <span className="text-[9px] font-normal normal-case text-zinc-500 tracking-normal">(Subject to availability)</span></span>
                    <div className="flex flex-wrap gap-1">
                      {['English', 'Hindi', 'Spanish', 'Japanese', 'French', 'German'].map((lang) => {
                        const isActive = audioLanguage.toLowerCase() === lang.toLowerCase();
                        return (
                          <button
                            key={`audio-lang-${lang}`}
                            onClick={() => {
                              setAudioLanguage(lang);
                              localStorage.setItem('movieverse_preferred_audio_language', lang);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-normal transition-all ${
                              isActive
                                ? 'bg-white/[0.14] text-white font-medium shadow-sm'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white'
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: SERVER CONTENT */}
          {activeSidebarTab === 'servers' && (
            <div className="p-3.5 space-y-3 lg:overflow-y-auto lg:custom-scrollbar lg:max-h-[calc(100vh-8rem)] animate-in fade-in duration-200">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Servers</span>
                {selectedProviderId === 'auto' && (
                  <span className="text-[11px] font-normal text-zinc-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Auto-routed
                  </span>
                )}
              </div>

              {isAnime && (
                <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/5">
                  <button
                    onClick={() => setAnimeLanguage('sub')}
                    className={`px-3 py-1 rounded-md text-xs font-normal transition-all ${
                      animeLanguage === 'sub' ? 'bg-white/10 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    SUB
                  </button>
                  <button
                    onClick={() => setAnimeLanguage('dub')}
                    className={`px-3 py-1 rounded-md text-xs font-normal transition-all ${
                      animeLanguage === 'dub' ? 'bg-white/10 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    DUB
                  </button>
                </div>
              )}

              <div className="space-y-1">
                {displayProviders.map((prov, idx) => {
                  const isSelected = selectedProviderId === prov.id || prov.id === activeEffectiveServerId;
                  const isActuallyPlaying = prov.id === activeEffectiveServerId;
                  const badge = getServerBadge(prov.id, idx);
                  return (
                    <button
                      key={`srv-main-${prov.id}-${idx}`}
                      onClick={() => {
                        setSelectedProviderId(prov.id);
                        if (typeof window !== 'undefined') {
                          const key = isAnime ? 'movieverse_preferred_provider_anime' : 'movieverse_preferred_provider';
                          localStorage.setItem(key, prov.id);
                        }
                        onProviderChange?.(prov.id);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all text-left group ${
                        isSelected
                          ? 'bg-white/[0.12] text-white shadow-sm'
                          : 'bg-white/[0.035] hover:bg-white/[0.07] text-zinc-300 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all ${
                          isSelected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-zinc-600 group-hover:bg-zinc-400'
                        }`} />
                        <div className="flex flex-col min-w-0">
                          <span className="truncate font-normal flex items-center gap-1.5">
                            <span className={isSelected ? 'text-white font-medium' : 'text-zinc-300'}>
                              Server {idx + 1}
                            </span>
                            <span className="text-zinc-600 text-xs">•</span>
                            <span className="text-zinc-400 font-light text-[11px] truncate">{prov.name}</span>
                          </span>
                          {prov.id === 'auto' && isSelected && (
                            <span className="text-[10px] text-zinc-400 font-light flex items-center gap-1 mt-0.5">
                              Playing: {PROVIDERS.find(p => p.id === activeEffectiveServerId)?.name || 'AnimePahe'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        {isActuallyPlaying && (
                          <span className="text-[10px] text-emerald-400 font-medium">
                            Playing
                          </span>
                        )}
                        {badge.isFast ? (
                          <span className="text-zinc-400 group-hover:text-zinc-300 text-[11px] font-normal flex items-center gap-0.5">
                            <Zap size={11} className={isSelected ? "text-amber-400 fill-amber-400" : "text-zinc-500"} /> Fast
                          </span>
                        ) : (
                          <span className="text-zinc-500 text-[11px] font-normal">
                            {badge.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Audio Language row if supported */}
              {(currentProvider?.supportsLanguage || ['peachify', 'zxcstream', 'videasy_adfree', 'auto', 'vidfast', 'vidstuck'].includes(selectedProviderId)) && (
                <div className="pt-2.5 border-t border-white/[0.06] space-y-1.5 px-0.5">
                  <span className="text-[10px] font-medium text-zinc-500 uppercase tracking-wider">Audio Language <span className="text-[9px] font-normal normal-case text-zinc-500 tracking-normal">(Subject to availability)</span></span>
                  <div className="flex flex-wrap gap-1">
                    {['English', 'Hindi', 'Spanish', 'Japanese', 'French', 'German'].map((lang) => {
                      const isActive = audioLanguage.toLowerCase() === lang.toLowerCase();
                      return (
                        <button
                          key={`audio-lang-srv-${lang}`}
                          onClick={() => {
                            setAudioLanguage(lang);
                            localStorage.setItem('movieverse_preferred_audio_language', lang);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-normal transition-all ${
                            isActive
                              ? 'bg-white/[0.14] text-white font-medium shadow-sm'
                              : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        )}

      </div>
    </div>
  );
};
