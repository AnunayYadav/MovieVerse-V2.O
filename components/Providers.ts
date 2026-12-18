  export interface Provider {
  id: string;
  name: string;
  getMovieUrl: (tmdbId: number, color: string, progress?: number, isAnime?: boolean, anilistId?: number | null, animeLanguage?: string, language?: string, subtitle?: string, title?: string) => string;
  getTvUrl: (tmdbId: number, season: number, episode: number, color: string, progress?: number, isAnime?: boolean, anilistId?: number | null, animeLanguage?: string, language?: string, subtitle?: string, title?: string) => string;
  supportsPostMessage: boolean;
  supportsLanguage?: boolean;
}

export const getAudioCode = (lang: string, format: 'name' | 'iso') => {
  const map: Record<string, string> = {
    'English': 'en',
    'Hindi': 'hi',
    'Spanish': 'es',
    'Japanese': 'ja',
    'French': 'fr',
    'German': 'de',
    'Portuguese': 'pt',
    'Russian': 'ru'
  };
  return format === 'iso' ? (map[lang] || 'en') : lang;
};

export const getSubtitleCode = (sub: string, format: 'name' | 'iso') => {
  if (sub === 'None') return '';
  const map: Record<string, string> = {
    'English': 'en',
    'Hindi': 'hi',
    'Spanish': 'es',
    'French': 'fr',
    'German': 'de',
    'Portuguese': 'pt',
    'Russian': 'ru'
  };
  return format === 'iso' ? (map[sub] || 'en') : sub;
};

export const PROVIDERS: Provider[] = [
  {
    id: 'auto',
    name: 'Auto (Fastest Server)',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub') => {
      if (isAnime) {
        return `https://vidnest.fun/animepahe/${anilistId || tmdbId}/1/${animeLanguage}`;
      }
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      const progressParam = progress && progress > 0 ? `&progress=${Math.floor(progress)}` : '';
      return `https://vidstuck.cc/embed/movie/${tmdbId}?color=${colorParam}&branding=MovieVerse${progressParam}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub') => {
      if (isAnime) {
        return `https://vidnest.fun/animepahe/${anilistId || tmdbId}/${episode}/${animeLanguage}`;
      }
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      const progressParam = progress && progress > 0 ? `&progress=${Math.floor(progress)}` : '';
      return `https://vidstuck.cc/embed/tv/${tmdbId}/${season}/${episode}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&color=${colorParam}&branding=MovieVerse${progressParam}`;
    },
    supportsPostMessage: true,
    supportsLanguage: true
  },
  {
    id: 'vidstuck',
    name: 'VidStuck',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      const progressParam = progress && progress > 0 ? `&progress=${Math.floor(progress)}` : '';
      const subParam = subtitle && subtitle !== 'None' ? `&subtitle=${encodeURIComponent(subtitle.toLowerCase())}` : '';
      return `https://vidstuck.cc/embed/movie/${tmdbId}?color=${colorParam}&branding=MovieVerse${subParam}${progressParam}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      const progressParam = progress && progress > 0 ? `&progress=${Math.floor(progress)}` : '';
      const subParam = subtitle && subtitle !== 'None' ? `&subtitle=${encodeURIComponent(subtitle.toLowerCase())}` : '';
      return `https://vidstuck.cc/embed/tv/${tmdbId}/${season}/${episode}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&color=${colorParam}&branding=MovieVerse${subParam}${progressParam}`;
    },
    supportsPostMessage: true,
    supportsLanguage: true
  },
  {
    id: 'vidmeth',
    name: 'VidMeth',
    getMovieUrl: (tmdbId, color) => {
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      return `https://vidmeth.pro/embed/movie/${tmdbId}?back=0&color=${colorParam}`;
    },
    getTvUrl: (tmdbId, season, episode, color) => {
      const colorParam = color ? color.replace('#', '') : 'EF4444';
      return `https://vidmeth.pro/embed/tv/${tmdbId}/${season}/${episode}?back=0&color=${colorParam}`;
    },
    supportsPostMessage: false
  },
  {
    id: 'megaplay_hd',
    name: 'MegaPlay HD',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=hd-1&episode=1&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=hd-1&episode=${episode}&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    supportsPostMessage: true
  },
  {
    id: 'megaplay_rapid',
    name: 'MegaPlay Rapid',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=rapid&episode=1&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=rapid&episode=${episode}&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    supportsPostMessage: true
  },
  {
    id: 'megaplay_mirror',
    name: 'MegaPlay Mirror',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=mirror&episode=1&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=mirror&episode=${episode}&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    supportsPostMessage: true
  },
  {
    id: 'megaplay',
    name: 'MegaPlay',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=hd-1&episode=1&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub', language, subtitle, title) => {
      const lang = animeLanguage === 'dub' ? 'dub' : 'sub';
      return `/api/anime?action=megaplay-embed&server=hd-1&episode=${episode}&lang=${lang}&anilistId=${anilistId || ''}&tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title || '')}`;
    },
    supportsPostMessage: true
  },

  {
    id: 'cinesrc',
    name: 'CineSrc',
    getMovieUrl: (tmdbId, color, progress) => {
      const hexColor = color ? `%23${color.replace('#', '')}` : '%23EF4444';
      const startAt = progress && progress > 0 ? `&t=${Math.floor(progress)}&continueprompt=false` : '';
      return `https://cinesrc.st/embed/movie/${tmdbId}?autoplay=true&controls=true&color=${hexColor}&back=close${startAt}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress) => {
      const hexColor = color ? `%23${color.replace('#', '')}` : '%23EF4444';
      const startAt = progress && progress > 0 ? `&t=${Math.floor(progress)}&continueprompt=false` : '';
      return `https://cinesrc.st/embed/tv/${tmdbId}?s=${season}&e=${episode}&autoplay=true&controls=true&color=${hexColor}&back=close${startAt}`;
    },
    supportsPostMessage: true
  },
  {
    id: 'vidfast',
    name: 'VidFast',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => 
      `https://vidfast.vc/movie/${tmdbId}?autoPlay=true&controls=true&theme=${color.replace('#', '')}${language ? `&lang=${getAudioCode(language, 'iso')}` : ''}${subtitle && subtitle !== 'None' ? `&sub=${getSubtitleCode(subtitle, 'iso')}` : ''}${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`,
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => 
      `https://vidfast.vc/tv/${tmdbId}/${season}/${episode}?autoPlay=true&controls=true&theme=${color.replace('#', '')}&nextButton=true&autoNext=true${language ? `&lang=${getAudioCode(language, 'iso')}` : ''}${subtitle && subtitle !== 'None' ? `&sub=${getSubtitleCode(subtitle, 'iso')}` : ''}${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`,
    supportsPostMessage: true,
    supportsLanguage: true
  },
  {
    id: 'vidnest',
    name: 'VidNest',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub') => 
      isAnime && anilistId
        ? `https://vidnest.fun/anime/${anilistId}/1/${animeLanguage}`
        : `https://vidnest.fun/movie/${tmdbId}${progress && progress > 0 ? `?startAt=${Math.floor(progress)}` : ''}`,
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub') => 
      isAnime && anilistId
        ? `https://vidnest.fun/anime/${anilistId}/${episode}/${animeLanguage}`
        : `https://vidnest.fun/tv/${tmdbId}/${season}/${episode}${progress && progress > 0 ? `?progress=${Math.floor(progress)}` : ''}`,
    supportsPostMessage: false
  },
  {
    id: 'vidnest_animepahe',
    name: 'AnimePahe',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage = 'sub') => 
      isAnime && anilistId
        ? `https://vidnest.fun/animepahe/${anilistId}/1/${animeLanguage}`
        : `https://vidnest.fun/movie/${tmdbId}${progress && progress > 0 ? `?startAt=${Math.floor(progress)}` : ''}`,
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage = 'sub') => 
      isAnime && anilistId
        ? `https://vidnest.fun/animepahe/${anilistId}/${episode}/${animeLanguage}`
        : `https://vidnest.fun/tv/${tmdbId}/${season}/${episode}${progress && progress > 0 ? `?progress=${Math.floor(progress)}` : ''}`,
    supportsPostMessage: false
  },
  {
    id: 'peachify',
    name: 'Peachify',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const dubVal = language || 'Hindi';
      const subVal = subtitle === 'None' ? '' : (subtitle || 'English');
      return `https://peachify.pro/embed/movie/${tmdbId}?accent=${color.replace('#', '')}&dub=${dubVal}&sub=${subVal}&quality=1080&showNextBtn=true&autoPlay=true${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const dubVal = language || 'Hindi';
      const subVal = subtitle === 'None' ? '' : (subtitle || 'English');
      return `https://peachify.pro/embed/tv/${tmdbId}/${season}/${episode}?accent=${color.replace('#', '')}&dub=${dubVal}&sub=${subVal}&quality=1080&autoNext=30&showNextBtn=true&autoPlay=true${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`;
    },
    supportsPostMessage: false,
    supportsLanguage: true
  },
  {
    id: 'peachify_net',
    name: 'Peachify Backup',
    getMovieUrl: (tmdbId) => `https://peachify.net/embed/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode) => `https://peachify.net/embed/tv/${tmdbId}/${season}/${episode}`,
    supportsPostMessage: false
  },
  {
    id: 'vaplayer',
    name: 'VaPlayer',
    getMovieUrl: (tmdbId) => `https://vaplayer.ru/embed/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode) => `https://vaplayer.ru/embed/tv/${tmdbId}/${season}/${episode}`,
    supportsPostMessage: false
  },
  {
    id: 'zxcstream',
    name: 'ZXCStream',
    getMovieUrl: (tmdbId, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const dub = language ? getAudioCode(language, 'iso') : 'hi';
      const subVal = subtitle && subtitle !== 'None' ? `&sub=${getSubtitleCode(subtitle, 'iso')}` : '';
      return `https://zxcstream.cc/player/movie/${tmdbId}?dubLang=${dub}&color=${color.replace('#', '')}&autoplay=true${subVal}${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`;
    },
    getTvUrl: (tmdbId, season, episode, color, progress, isAnime, anilistId, animeLanguage, language, subtitle) => {
      const dub = language ? getAudioCode(language, 'iso') : 'hi';
      const subVal = subtitle && subtitle !== 'None' ? `&sub=${getSubtitleCode(subtitle, 'iso')}` : '';
      return `https://zxcstream.cc/player/tv/${tmdbId}/${season}/${episode}?dubLang=${dub}&color=${color.replace('#', '')}&autoplay=true${subVal}${progress && progress > 0 ? `&startAt=${Math.floor(progress)}` : ''}`;
    },
    supportsPostMessage: true,
    supportsLanguage: true
  },

  {
    id: 'vidbolt',
    name: 'VidBolt',
    getMovieUrl: (tmdbId, _color, _progress, isAnime, anilistId) =>
      isAnime && anilistId
        ? `https://vidbolt.st/anime/${anilistId}/1`
        : `https://vidbolt.st/movie/${tmdbId}`,
    getTvUrl: (tmdbId, season, episode, _color, _progress, isAnime, anilistId) =>
      isAnime && anilistId
        ? `https://vidbolt.st/anime/${anilistId}/${episode}`
        : `https://vidbolt.st/tv/${tmdbId}/${season}/${episode}`,
    supportsPostMessage: true,
    supportsLanguage: true
  },
  {
    id: 'cinezo',
    name: 'Cinezo',
    getMovieUrl: (tmdbId, color = 'EF4444', _progress, isAnime, anilistId, animeLanguage = 'sub', language) => {
      const primary = (color || 'EF4444').replace('#', '');
      const baseParams = `primarycolor=${primary}&secondarycolor=09090b&iconcolor=ffffff&autoplay=true&poster=true&chromecast=true&servericon=true&setting=true&pip=true&download=true${language ? `&server=${encodeURIComponent(language.toLowerCase())}` : ''}`;
      if (isAnime && anilistId) {
        return `https://player.cinezo.live/embed/anime/${anilistId}/1?dub=${animeLanguage === 'dub' ? 'true' : 'false'}&${baseParams}`;
      }
      return `https://player.cinezo.live/embed/movie/${tmdbId}?${baseParams}`;
    },
    getTvUrl: (tmdbId, season, episode, color = 'EF4444', _progress, isAnime, anilistId, animeLanguage = 'sub', language) => {
      const primary = (color || 'EF4444').replace('#', '');
      const baseParams = `primarycolor=${primary}&secondarycolor=09090b&iconcolor=ffffff&autoplay=true&poster=true&chromecast=true&servericon=true&setting=true&pip=true&download=true${language ? `&server=${encodeURIComponent(language.toLowerCase())}` : ''}`;
      if (isAnime && anilistId) {
        return `https://player.cinezo.live/embed/anime/${anilistId}/${episode}?dub=${animeLanguage === 'dub' ? 'true' : 'false'}&${baseParams}`;
      }
      return `https://player.cinezo.live/embed/tv/${tmdbId}/${season}/${episode}?${baseParams}`;
    },
    supportsPostMessage: true,
    supportsLanguage: true
  },
];

export const getFilteredProviders = (isAnime: boolean, isWatchParty: boolean = false, isAnimeDirect: boolean = false) => {
  let list = PROVIDERS.filter(p => {
    if (isWatchParty && !p.supportsPostMessage) return false;
    if (!isAnime && !isAnimeDirect) {
      return p.id !== 'vidnest_animepahe' && !p.id.startsWith('megaplay');
    }
    return true;
  });

  if (isAnime || isAnimeDirect) {
    list = [...list].sort((a, b) => {
      const getPriority = (id: string) => {
        if (id === 'vidnest_animepahe') return 1000;
        if (id === 'megaplay_hd') return 950;
        if (id === 'megaplay_rapid') return 940;
        if (id === 'megaplay_mirror') return 930;
        if (id === 'auto') return 920;
        if (id === 'megaplay') return 910;
        if (id === 'vidnest') return 800;
        return 0;
      };
      return getPriority(b.id) - getPriority(a.id);
    });
  } else {
    list = [...list].sort((a, b) => {
      const getPriority = (id: string) => {
        if (id === 'vidstuck') return 1000;
        if (id === 'auto') return 950;
        if (id === 'vidmeth') return 900;
        return 0;
      };
      return getPriority(b.id) - getPriority(a.id);
    });
  }

  return list;
};
