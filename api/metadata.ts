import type { VercelRequest, VercelResponse } from '@vercel/node';

// In-memory cache & in-flight deduplication for AniList (essential for localhost where CDN s-maxage doesn't apply)
const anilistCache = new Map<string, { data: any; expiresAt: number }>();
const anilistInflight = new Map<string, Promise<{ status: number; data: any }>>();
const ANILIST_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function queryAniListWithCache(query: string, variables: any): Promise<{ status: number; data: any }> {
  const key = JSON.stringify({ query, variables: variables || {} });
  const now = Date.now();
  const cached = anilistCache.get(key);
  if (cached && cached.expiresAt > now) {
    return { status: 200, data: cached.data };
  }

  const existing = anilistInflight.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const response = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'MovieVerse/2.0'
        },
        body: JSON.stringify({ query, variables })
      });

      const data = await response.json();
      if (response.ok && !data.errors) {
        anilistCache.set(key, { data, expiresAt: Date.now() + ANILIST_CACHE_TTL_MS });
        if (anilistCache.size > 300) {
          const oldestKey = anilistCache.keys().next().value;
          if (oldestKey) anilistCache.delete(oldestKey);
        }
        return { status: 200, data };
      }

      // If rate-limited (429) and we have stale cached data, return stale data instead of failing
      if (response.status === 429 && cached) {
        return { status: 200, data: cached.data };
      }

      return { status: response.status || 400, data };
    } finally {
      anilistInflight.delete(key);
    }
  })();

  anilistInflight.set(key, promise);
  return promise;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS configuration
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { action, path } = req.query;

  // --- ANILIST METADATA ACTION ---
  if (action === 'anilist' || req.body?.query) {
    const { query, variables } = req.body || {};
    if (!query) {
      // In case query is passed via GET or query params
      const getQuery = req.query.query;
      const getVars = req.query.variables;
      if (!getQuery) {
        return res.status(400).json({ error: 'GraphQL query is required in body or query parameters.' });
      }
      try {
        const parsedVars = getVars ? JSON.parse(String(getVars)) : undefined;
        const result = await queryAniListWithCache(String(getQuery), parsedVars);
        res.setHeader('Cache-Control', 's-maxage=1200, stale-while-revalidate=600');
        return res.status(result.status).json(result.data);
      } catch (err: any) {
        return res.status(500).json({ error: err.message || 'Internal Server Error' });
      }
    }

    try {
      const result = await queryAniListWithCache(query, variables);
      if (result.status === 200) {
        res.setHeader('Cache-Control', 's-maxage=1200, stale-while-revalidate=600');
      }
      return res.status(result.status).json(result.data);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
  }

  // --- TMDB METADATA ACTION ---
  if (!path || typeof path !== 'string') {
    return res.status(400).json({ error: 'Path parameter is required for TMDB or action=anilist for AniList' });
  }

  const fallbackKey = process.env.VITE_TMDB_API_KEY || 'fe42b660a036f4d6a2bfeb4d0f523ce9';
  const userApiKey = req.query.api_key;
  const effectiveApiKey = (userApiKey && typeof userApiKey === 'string' && userApiKey.trim()) ? userApiKey.trim() : fallbackKey;

  const searchParams = new URLSearchParams();
  searchParams.append('api_key', effectiveApiKey);

  for (const [key, value] of Object.entries(req.query)) {
    if (key === 'path' || key === 'action' || key === 'api_key') continue;
    if (Array.isArray(value)) {
      value.forEach(v => searchParams.append(key, v));
    } else if (value) {
      searchParams.append(key, value);
    }
  }

  const hosts = ['https://api.tmdb.org/3', 'https://api.themoviedb.org/3'];

  try {
    let response: any = null;
    let lastError: any = null;

    for (const host of hosts) {
      const tmdbUrl = `${host}${path}?${searchParams.toString()}`;
      try {
        response = await fetch(tmdbUrl, {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'MovieVerse/2.0'
          }
        });
        if (response && (response.ok || (response.status !== 500 && response.status !== 502 && response.status !== 503))) {
          break;
        }
      } catch (err: any) {
        lastError = err;
      }
    }

    if (!response) {
      throw lastError || new Error('TMDB connection failed');
    }

    if (!response.ok) {
      if (response.status === 404 && path.includes('/recommendations')) {
        return res.status(200).json({ page: 1, results: [], total_pages: 0, total_results: 0 });
      }
      const errorText = await response.text();
      return res.status(response.status).json({ error: `TMDB error: ${errorText}` });
    }
    
    const data = await response.json();
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=600');
    return res.status(200).json(data);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
