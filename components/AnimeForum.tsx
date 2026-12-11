import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  MessageSquare, RefreshCcw, Clock, Star, ThumbsUp, Loader2, Heart, 
  MessageCircle, ChevronDown, ChevronRight, X, AlertCircle, Film,
  Users, Send, PlusCircle, Search
} from 'lucide-react';
import { TMDB_BASE_URL, tvFetch, useSlidingPill } from './Shared';
import { useTvFocus, TvFocusButton } from '../tvNavigation';
import { AniListMedia } from './AnimePage';

const fetch = tvFetch;

interface AnimeForumProps {
  apiKey: string;
  onAnimeClick: (anime: AniListMedia) => void;
  fetchAniList: (query: string, variables?: any) => Promise<any>;
  titleLanguage: 'english' | 'romaji' | 'native';
  searchQuery?: string;
  onSearchClear?: () => void;
}

export const AnimeForum: React.FC<AnimeForumProps> = ({ 
  apiKey, onAnimeClick, fetchAniList, titleLanguage, searchQuery = '', onSearchClear 
}) => {
  const [expandedReviews, setExpandedReviews] = useState<Record<number, boolean>>({});
  const toggleReviewExpand = (reviewId: number) => {
    setExpandedReviews(prev => ({
      ...prev,
      [reviewId]: !prev[reviewId]
    }));
  };

  // Community discussion board state variables
  const [forumSection, setForumSection] = useState<'feed' | 'reviews' | 'recommendations' | 'users'>('feed');
  const forumTabPill = useSlidingPill(forumSection, []);
  const [activities, setActivities] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);

  // Pagination for community boards
  const [feedPage, setFeedPage] = useState(1);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [recommendationsPage, setRecommendationsPage] = useState(1);

  // Filter & Sort Controls
  const [forumFilterQuery, setForumFilterQuery] = useState('');
  const [feedTypeFilter, setFeedTypeFilter] = useState<'all' | 'text' | 'updates'>('all');
  const [reviewsSort, setReviewsSort] = useState<'ID_DESC' | 'RATING_DESC' | 'SCORE_DESC'>('ID_DESC');
  const [pairingsSort, setPairingsSort] = useState<'RATING_DESC' | 'ID_DESC'>('RATING_DESC');

  // Comment Thread Modal details
  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);
  const [activityReplies, setActivityReplies] = useState<any[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);

  // User Profile Modal details
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [userProfileData, setUserProfileData] = useState<any | null>(null);
  const [userLists, setUserLists] = useState<any[]>([]);
  const [userProfileLoading, setUserProfileLoading] = useState(false);
  const [activeUserListTab, setActiveUserListTab] = useState<string>('');

  // New Interactive states
  const [usersSearchQuery, setUsersSearchQuery] = useState('');
  const [searchedUsers, setSearchedUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const [localPosts, setLocalPosts] = useState<any[]>([]);
  const [localReplies, setLocalReplies] = useState<Record<number, any[]>>({});
  const [likedActivityIds, setLikedActivityIds] = useState<number[]>([]);

  // Create post states
  const [postText, setPostText] = useState('');
  const [postAnimeSearch, setPostAnimeSearch] = useState('');
  const [postAnimeResults, setPostAnimeResults] = useState<any[]>([]);
  const [postAnimeLoading, setPostAnimeLoading] = useState(false);
  const [selectedLinkAnime, setSelectedLinkAnime] = useState<any | null>(null);

  // Comment reply state
  const [newReplyText, setNewReplyText] = useState('');

  // Logged-in user profile
  const [currentUser, setCurrentUser] = useState<{ name: string; avatar?: string }>({ name: 'Guest User' });

  // Init local database
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem('movieverse_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        if (parsed && parsed.name) {
          setCurrentUser({ name: parsed.name, avatar: parsed.avatar });
        }
      }
    } catch (e) {
      console.error("Failed to load movieverse profile:", e);
    }

    try {
      const savedLikes = localStorage.getItem('movieverse_local_likes');
      if (savedLikes) {
        setLikedActivityIds(JSON.parse(savedLikes));
      }
    } catch (e) {}

    try {
      const savedReplies = localStorage.getItem('movieverse_local_replies');
      if (savedReplies) {
        setLocalReplies(JSON.parse(savedReplies));
      }
    } catch (e) {}

    try {
      const savedPosts = localStorage.getItem('movieverse_local_posts');
      if (savedPosts) {
        setLocalPosts(JSON.parse(savedPosts));
      } else {
        const initialMockPosts = [
          {
            id: 1000001,
            userId: 999901,
            type: 'TEXT',
            text: "Just finished watching Cyberpunk: Edgerunners. The ending had me in tears... What did you guys think of David's journey?",
            replyCount: 2,
            likeCount: 24,
            createdAt: Math.floor(Date.now() / 1000 - 86400),
            user: {
              id: 999901,
              name: "AnimeFan99",
              avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=AnimeFan99" }
            },
            media: {
              id: 138474,
              title: { userPreferred: "Cyberpunk: Edgerunners", english: "Cyberpunk: Edgerunners" },
              coverImage: { large: "https://image.tmdb.org/t/p/w300/7jswAAVj73nO0tbSj8Ykdf7H5b2.jpg" }
            }
          },
          {
            id: 1000002,
            userId: 999902,
            type: 'TEXT',
            text: "Is anyone else following Oshi no Ko Season 2? The theater arc is being animated so beautifully, the production quality is unmatched. B小町 is back!",
            replyCount: 1,
            likeCount: 42,
            createdAt: Math.floor(Date.now() / 1000 - 43200),
            user: {
              id: 999902,
              name: "GokuSuper",
              avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=GokuSuper" }
            },
            media: {
              id: 163132,
              title: { userPreferred: "Oshi no Ko Season 2", english: "Oshi no Ko Season 2" },
              coverImage: { large: "https://image.tmdb.org/t/p/w300/4n7S9wXfXWJpZ7e4kHjG4w6v5vL.jpg" }
            }
          },
          {
            id: 1000003,
            userId: 999903,
            type: 'TEXT',
            text: "Looking for some good psychological thriller anime recommendations. Something like Monster or Death Note. Let me know your favorites!",
            replyCount: 2,
            likeCount: 15,
            createdAt: Math.floor(Date.now() / 1000 - 7200),
            user: {
              id: 999903,
              name: "LuffyKing",
              avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=LuffyKing" }
            },
            media: null
          }
        ];
        
        const initialMockReplies: Record<number, any[]> = {
          1000001: [
            {
              id: 2000001,
              text: "It was a masterpiece. Honestly didn't expect to cry so much. The soundtrack (I Really Want to Stay at Your House) makes me emotional every time it plays.",
              likeCount: 5,
              createdAt: Math.floor(Date.now() / 1000 - 80000),
              user: { name: "LucyMoon", avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=LucyMoon" } }
            },
            {
              id: 2000002,
              text: "David went too fast... But he achieved Gloria's and Lucy's dreams. Truly a legendary anime.",
              likeCount: 2,
              createdAt: Math.floor(Date.now() / 1000 - 75000),
              user: { name: "RebeccaGun", avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=RebeccaGun" } }
            }
          ],
          1000002: [
            {
              id: 2000003,
              text: "Agreed! The opening song is also an absolute banger. Doga Kobo is flexing their animation skills this season.",
              likeCount: 8,
              createdAt: Math.floor(Date.now() / 1000 - 40000),
              user: { name: "KanaArima", avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=KanaArima" } }
            }
          ],
          1000003: [
            {
              id: 2000004,
              text: "You should definitely watch 'Pluto' on Netflix. It's by Naoki Urasawa (same creator as Monster). Incredible thriller!",
              likeCount: 6,
              createdAt: Math.floor(Date.now() / 1000 - 6000),
              user: { name: "JohanLiebert", avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=JohanLiebert" } }
            },
            {
              id: 2000005,
              text: "Also check out 'Steins;Gate' if you haven't. Starts a bit slow but the psychological drama in the second half is top-tier.",
              likeCount: 3,
              createdAt: Math.floor(Date.now() / 1000 - 5000),
              user: { name: "OkabeRintarou", avatar: { large: "https://api.dicebear.com/7.x/adventurer/svg?seed=OkabeRintarou" } }
            }
          ]
        };

        setLocalPosts(initialMockPosts);
        localStorage.setItem('movieverse_local_posts', JSON.stringify(initialMockPosts));
        setLocalReplies(initialMockReplies);
        localStorage.setItem('movieverse_local_replies', JSON.stringify(initialMockReplies));
      }
    } catch (e) {
      console.error("Failed to load local posts:", e);
    }
  }, []);

  // TMDB Matching Sync Overlay
  const [matchingStatus, setMatchingStatus] = useState<{
    isActive: boolean;
    title: string;
    error: string | null;
  }>({ isActive: false, title: '', error: null });

  const fetchCommunityData = useCallback(async () => {
    setCommunityLoading(true);
    try {
      if (forumSection === 'feed') {
        const typeIn =
          feedTypeFilter === 'text'
            ? ['TEXT']
            : feedTypeFilter === 'updates'
              ? ['ANIME_LIST', 'MANGA_LIST']
              : ['ANIME_LIST', 'MANGA_LIST', 'TEXT'];
        const query = `
          query ($page: Int, $typeIn: [ActivityType]) {
            Page(page: $page, perPage: 20) {
              activities(type_in: $typeIn, sort: ID_DESC) {
                ... on ListActivity {
                  id
                  userId
                  type
                  status
                  progress
                  replyCount
                  likeCount
                  createdAt
                  media {
                    id
                    title {
                      userPreferred
                      english
                    }
                    coverImage {
                      large
                    }
                  }
                  user {
                    id
                    name
                    avatar {
                      large
                    }
                    bannerImage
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
                    id
                    name
                    avatar {
                      large
                    }
                    bannerImage
                  }
                }
              }
            }
          }
        `;
        const data = await fetchAniList(query, { page: feedPage, typeIn });
        const list = data.Page?.activities || [];
        setActivities(prev => feedPage === 1 ? list : [...prev, ...list]);
      } else if (forumSection === 'reviews') {
        const query = `
          query ($page: Int, $sort: [ReviewSort]) {
            Page(page: $page, perPage: 15) {
              reviews(sort: $sort) {
                id
                summary
                body(asHtml: false)
                rating
                ratingAmount
                score
                createdAt
                media {
                  id
                  title {
                    userPreferred
                    english
                  }
                  coverImage {
                    large
                  }
                }
                user {
                  id
                  name
                  avatar {
                    large
                  }
                }
              }
            }
          }
        `;
        const data = await fetchAniList(query, { page: reviewsPage, sort: [reviewsSort] });
        const list = data.Page?.reviews || [];
        setReviews(prev => reviewsPage === 1 ? list : [...prev, ...list]);
      } else if (forumSection === 'recommendations') {
        const query = `
          query ($page: Int, $sort: [RecommendationSort]) {
            Page(page: $page, perPage: 15) {
              recommendations(sort: $sort) {
                id
                rating
                userRating
                media {
                  id
                  format
                  seasonYear
                  averageScore
                  title {
                    userPreferred
                    english
                  }
                  coverImage {
                    large
                  }
                }
                mediaRecommendation {
                  id
                  format
                  seasonYear
                  averageScore
                  title {
                    userPreferred
                    english
                  }
                  coverImage {
                    large
                  }
                }
                user {
                  id
                  name
                  avatar {
                    large
                  }
                }
              }
            }
          }
        `;
        const data = await fetchAniList(query, { page: recommendationsPage, sort: [pairingsSort] });
        const list = data.Page?.recommendations || [];
        setRecommendations(prev => recommendationsPage === 1 ? list : [...prev, ...list]);
      }
    } catch (err) {
      console.error("Failed to fetch community data:", err);
    } finally {
      setCommunityLoading(false);
    }
  }, [forumSection, feedPage, reviewsPage, recommendationsPage, feedTypeFilter, reviewsSort, pairingsSort, fetchAniList]);

  useEffect(() => {
    fetchCommunityData();
  }, [fetchCommunityData]);

  // Combine local posts and AniList activities
  const combinedActivities = React.useMemo(() => {
    const all = [...localPosts, ...activities];
    // Remove duplicates based on ID
    const unique = all.filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
    return unique.sort((a, b) => b.createdAt - a.createdAt);
  }, [localPosts, activities]);

  // Search AniList users
  const handleUserSearch = (val: string) => {
    setUsersSearchQuery(val);
  };

  // Debounced search for users directory lookup
  useEffect(() => {
    if (!usersSearchQuery.trim()) {
      setSearchedUsers([]);
      setUsersLoading(false);
      return;
    }

    setUsersLoading(true);
    const delayDebounce = setTimeout(async () => {
      try {
        const q = `
          query ($search: String) {
            Page(page: 1, perPage: 24) {
              users(search: $search) {
                id
                name
                about
                avatar {
                  large
                }
                bannerImage
              }
            }
          }
        `;
        const data = await fetchAniList(q, { search: usersSearchQuery });
        setSearchedUsers(data.Page?.users || []);
      } catch (e) {
        console.error("Failed to search users:", e);
      } finally {
        setUsersLoading(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounce);
  }, [usersSearchQuery, fetchAniList]);

  // Automatically search users if global searchQuery is provided
  useEffect(() => {
    if (searchQuery) {
      setUsersSearchQuery(searchQuery);
    }
  }, [searchQuery]);

  // Search anime to link to post
  const handleLinkAnimeSearch = (val: string) => {
    setPostAnimeSearch(val);
  };

  // Debounced search for anime linking
  useEffect(() => {
    if (!postAnimeSearch.trim()) {
      setPostAnimeResults([]);
      setPostAnimeLoading(false);
      return;
    }

    setPostAnimeLoading(true);
    const delayDebounce = setTimeout(async () => {
      try {
        const q = `
          query ($search: String) {
            Page(page: 1, perPage: 5) {
              media(search: $search, type: ANIME) {
                id
                title {
                  userPreferred
                  english
                }
                coverImage {
                  large
                }
              }
            }
          }
        `;
        const data = await fetchAniList(q, { search: postAnimeSearch });
        setPostAnimeResults(data.Page?.media || []);
      } catch (e) {
        console.error("Failed to search anime for link:", e);
      } finally {
        setPostAnimeLoading(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounce);
  }, [postAnimeSearch, fetchAniList]);

  // Infinite Scroll Listener to automatically load next page
  useEffect(() => {
    const handleScroll = () => {
      const scrolledToBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 350;
      if (scrolledToBottom && !communityLoading) {
        if (forumSection === 'feed') {
          setFeedPage(prev => prev + 1);
        } else if (forumSection === 'reviews') {
          setReviewsPage(prev => prev + 1);
        } else if (forumSection === 'recommendations') {
          setRecommendationsPage(prev => prev + 1);
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [communityLoading, forumSection]);

  // Create post
  const handleCreatePost = () => {
    if (!postText.trim()) return;

    const newPost = {
      id: Date.now(),
      userId: 999999,
      type: 'TEXT',
      text: postText,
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
      media: selectedLinkAnime ? {
        id: selectedLinkAnime.id,
        title: {
          userPreferred: selectedLinkAnime.title.userPreferred,
          english: selectedLinkAnime.title.english || selectedLinkAnime.title.userPreferred
        },
        coverImage: {
          large: selectedLinkAnime.coverImage.large
        }
      } : null,
      isLocal: true
    };

    const updated = [newPost, ...localPosts];
    setLocalPosts(updated);
    localStorage.setItem('movieverse_local_posts', JSON.stringify(updated));

    setPostText('');
    setPostAnimeSearch('');
    setPostAnimeResults([]);
    setSelectedLinkAnime(null);
  };

  // Toggle post like
  const handleLikeToggle = (activityId: number) => {
    let newLikes = [...likedActivityIds];
    const isLiked = newLikes.includes(activityId);

    if (isLiked) {
      newLikes = newLikes.filter(id => id !== activityId);
    } else {
      newLikes.push(activityId);
    }
    setLikedActivityIds(newLikes);
    localStorage.setItem('movieverse_local_likes', JSON.stringify(newLikes));

    // Update state to render immediately
    if (localPosts.some(p => p.id === activityId)) {
      setLocalPosts(prev => prev.map(p => {
        if (p.id === activityId) {
          return {
            ...p,
            likeCount: isLiked ? Math.max(0, p.likeCount - 1) : p.likeCount + 1
          };
        }
        return p;
      }));
    } else {
      setActivities(prev => prev.map(act => {
        if (act.id === activityId) {
          return {
            ...act,
            likeCount: isLiked ? Math.max(0, act.likeCount - 1) : act.likeCount + 1
          };
        }
        return act;
      }));
    }
  };

  // Fetch replies (merging live and local replies)
  const fetchReplies = async (activityId: number) => {
    setRepliesLoading(true);
    try {
      let repliesFromAniList: any[] = [];
      if (activityId < 1000000) {
        const query = `
          query ($activityId: Int) {
            Page(page: 1, perPage: 25) {
              activityReplies(activityId: $activityId) {
                id
                text
                likeCount
                createdAt
                user {
                  id
                  name
                  avatar {
                    large
                  }
                }
              }
            }
          }
        `;
        const data = await fetchAniList(query, { activityId });
        repliesFromAniList = data.Page?.activityReplies || [];
      }
      
      const repliesFromLocal = localReplies[activityId] || [];
      setActivityReplies([...repliesFromAniList, ...repliesFromLocal]);
    } catch (e) {
      console.error("Failed to fetch activity replies:", e);
      setActivityReplies(localReplies[activityId] || []);
    } finally {
      setRepliesLoading(false);
    }
  };

  // Add Comment/Reply to activity/post
  const handleAddComment = () => {
    if (!newReplyText.trim() || !selectedActivity) return;

    const newReply = {
      id: Date.now(),
      text: newReplyText,
      likeCount: 0,
      createdAt: Math.floor(Date.now() / 1000),
      user: {
        id: 999999,
        name: currentUser.name,
        avatar: {
          large: currentUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name)}&background=ef4444&color=fff`
        }
      },
      isLocal: true
    };

    const activityId = selectedActivity.id;
    const updatedLocalReplies = {
      ...localReplies,
      [activityId]: [...(localReplies[activityId] || []), newReply]
    };

    setLocalReplies(updatedLocalReplies);
    localStorage.setItem('movieverse_local_replies', JSON.stringify(updatedLocalReplies));

    setActivityReplies(prev => [...prev, newReply]);

    const updateReplyCount = (p: any) => {
      if (p.id === activityId) {
        return {
          ...p,
          replyCount: (p.replyCount || 0) + 1
        };
      }
      return p;
    };

    setLocalPosts(prev => prev.map(updateReplyCount));
    setActivities(prev => prev.map(updateReplyCount));
    setSelectedActivity(prev => prev ? { ...prev, replyCount: (prev.replyCount || 0) + 1 } : null);
    setNewReplyText('');
  };


  const fetchUserProfile = async (username: string) => {
    setUserProfileLoading(true);
    try {
      const query = `
        query ($name: String) {
          User(name: $name) {
            id
            name
            about
            avatar {
              large
            }
            bannerImage
            statistics {
              anime {
                count
                minutesWatched
                episodesWatched
              }
              manga {
                count
                chaptersRead
              }
            }
            favourites {
              anime {
                nodes {
                  id
                  title {
                    userPreferred
                    english
                  }
                  coverImage {
                    large
                  }
                }
              }
              manga {
                nodes {
                  id
                  title {
                    userPreferred
                    english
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
      const userData = await fetchAniList(query, { name: username });
      setUserProfileData(userData.User);

      if (userData.User?.id) {
        const listQuery = `
          query ($userId: Int) {
            MediaListCollection(userId: $userId, type: ANIME) {
              lists {
                name
                status
                entries {
                  id
                  status
                  media {
                    id
                    title {
                      userPreferred
                      english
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
        const listData = await fetchAniList(listQuery, { userId: userData.User.id });
        const listCol = listData.MediaListCollection?.lists || [];
        setUserLists(listCol);
        if (listCol.length > 0) {
          setActiveUserListTab(listCol[0].name);
        } else {
          setActiveUserListTab('');
        }
      }
    } catch (e) {
      console.error("Failed to load user profile:", e);
    } finally {
      setUserProfileLoading(false);
    }
  };

  const handleMediaClick = async (mediaId: number, titleInput: any) => {
    const titleObj = typeof titleInput === 'string' 
      ? { romaji: titleInput, english: titleInput, native: titleInput, userPreferred: titleInput }
      : titleInput;

    const mockMedia: AniListMedia = {
      id: mediaId,
      title: {
        romaji: titleObj?.romaji || titleObj?.userPreferred || '',
        english: titleObj?.english || titleObj?.userPreferred || '',
        native: titleObj?.native || '',
        userPreferred: titleObj?.userPreferred || ''
      },
      coverImage: {
        extraLarge: '',
        large: '',
        medium: '',
        color: ''
      },
      bannerImage: null,
      description: null,
      season: null,
      seasonYear: null,
      status: 'FINISHED',
      episodes: null,
      duration: null,
      averageScore: null,
      popularity: 0,
      genres: ['Action']
    };
    
    // Perform TMDB Matching
    const displayName = mockMedia.title.english || mockMedia.title.userPreferred;
    setMatchingStatus({ isActive: true, title: displayName, error: null });
    
    const matchCacheKey = `movieverse_anilist_tmdb_match_${mockMedia.id}`;
    const cachedMatch = localStorage.getItem(matchCacheKey);
    
    if (cachedMatch) {
      try {
        const parsed = JSON.parse(cachedMatch);
        if (parsed && parsed.id && parsed.mediaType) {
          setMatchingStatus({ isActive: false, title: '', error: null });
          onAnimeClick({
            ...mockMedia,
            id: parsed.id,
            status: parsed.mediaType === 'tv' ? 'RELEASING' : 'FINISHED',
            seasonYear: parsed.initial_season || 1
          });
          return;
        }
      } catch (_) {}
    }

    const titlesToTry: string[] = [];
    const addTitle = (t: string) => {
      if (t && typeof t === 'string' && t.trim() && !titlesToTry.includes(t)) {
        titlesToTry.push(t.trim());
      }
    };

    addTitle(mockMedia.title.english);
    addTitle(mockMedia.title.romaji);
    addTitle(mockMedia.title.userPreferred);
    addTitle(mockMedia.title.native);

    // Split by colon or dash
    const splitTitles: string[] = [];
    for (const title of [...titlesToTry]) {
      if (title.includes(':')) {
        const firstPart = title.split(':')[0].trim();
        if (firstPart.length > 2) splitTitles.push(firstPart);
      }
      if (title.includes(' - ')) {
        const firstPart = title.split(' - ')[0].trim();
        if (firstPart.length > 2) splitTitles.push(firstPart);
      }
    }
    splitTitles.forEach(addTitle);

    // Fallback: first 2 words or first word (only if long enough to prevent false positives)
    for (const title of [...titlesToTry]) {
      const words = title.split(/\s+/).filter(w => w.length > 0);
      if (words.length > 1) {
        const firstTwo = words.slice(0, 2).join(' ');
        if (firstTwo.length > 4) addTitle(firstTwo);
        
        const firstWord = words[0].replace(/[^a-zA-Z0-9가-힣ぁ-んァ-ヶ一-龥]/g, '');
        if (firstWord.length > 3) addTitle(firstWord);
      }
    }

    let matchedItem: any = null;
    let resolvedSeason = 1;

    for (const searchTitle of titlesToTry) {
      const cleanTitle = searchTitle.replace(/\s*\(?(Dub|Sub|TV|Movie|uncensored|censored|season\s*\d+|part\s*\d+|2nd season|3rd season|4th season|final season|the final season|final chapter|\d+(?:st|nd|rd|th)\s*(?:season|part))\)?\s*$/i, '').trim();
      const seasonMatch = searchTitle.match(/(?:season|part)\s*(\d+)/i) || searchTitle.match(/(\d+)(?:st|nd|rd|th)\s*(?:season|part)/i);
      if (seasonMatch && seasonMatch[1]) {
        resolvedSeason = parseInt(seasonMatch[1], 10);
      }

      try {
        const res = await fetch(`${TMDB_BASE_URL}/search/tv?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
        const data = await res.json();
        if (data && data.results && data.results.length > 0) {
          matchedItem = data.results.find((m: any) => 
            m.genre_ids?.includes(16) && m.original_language === 'ja'
          ) || data.results.find((m: any) => 
            m.genre_ids?.includes(16)
          ) || data.results[0];
          if (matchedItem) {
            matchedItem.media_type = 'tv';
            break;
          }
        }
      } catch (_) {}

      try {
        const res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(cleanTitle)}`);
        const data = await res.json();
        if (data && data.results && data.results.length > 0) {
          matchedItem = data.results.find((m: any) => 
            m.genre_ids?.includes(16) && m.original_language === 'ja'
          ) || data.results.find((m: any) => 
            m.genre_ids?.includes(16)
          ) || data.results[0];
          if (matchedItem) {
            matchedItem.media_type = 'movie';
            break;
          }
        }
      } catch (_) {}
    }

    if (matchedItem) {
      setMatchingStatus({ isActive: false, title: '', error: null });
      const finalBackdrop = mockMedia.bannerImage || matchedItem.backdrop_path || mockMedia.coverImage?.large;
      localStorage.setItem(matchCacheKey, JSON.stringify({
        id: matchedItem.id,
        mediaType: matchedItem.media_type,
        backdropPath: finalBackdrop,
        initial_season: resolvedSeason
      }));

      onAnimeClick({
        ...mockMedia,
        id: matchedItem.id,
        status: matchedItem.media_type === 'tv' ? 'RELEASING' : 'FINISHED',
        seasonYear: resolvedSeason
      });
    } else {
      setMatchingStatus(prev => ({
        ...prev,
        error: `Could not link "${displayName}" to a streaming source on MovieVerse.`
      }));
    }
  };

  const formatTimeAgo = (createdAtTimestamp: number) => {
    const secs = Math.floor(Date.now() / 1000 - createdAtTimestamp);
    if (secs < 60) return 'just now';
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(createdAtTimestamp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderModals = () => {
    return (
      <>
        {/* TMDB Syncing Modal Overlay */}
        {matchingStatus.isActive && (
          <div className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300 select-none">
            <div className="bg-[#0c0c0e] border border-white/10 max-w-md w-full rounded-2xl shadow-2xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <div className="absolute w-24 h-24 rounded-full bg-red-600/10 blur-2xl top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
              <button
                onClick={() => setMatchingStatus({ isActive: false, title: '', error: null })}
                className="absolute top-3.5 right-3.5 text-zinc-500 hover:text-white p-1 rounded-lg transition-colors z-20 hover:bg-white/5 active:scale-95"
                title="Close Sync Overlay"
              >
                <X size={15} />
              </button>

              {matchingStatus.error ? (
                <>
                  <AlertCircle size={40} className="text-red-500 mb-4 animate-bounce" />
                  <h3 className="text-lg font-medium text-white mb-2">Syncing Failed</h3>
                  <p className="text-zinc-400 text-xs leading-relaxed mb-6 px-4">{matchingStatus.error}</p>
                  <button
                    onClick={() => setMatchingStatus({ isActive: false, title: '', error: null })}
                    className="px-6 py-2.5 bg-white text-black hover:bg-zinc-200 text-xs font-bold rounded-lg shadow-md transition-all active:scale-95"
                  >
                    Dismiss
                  </button>
                </>
              ) : (
                <>
                  <div className="relative mb-6">
                    <div className="w-16 h-16 border-2 border-red-500/20 border-t-red-600 rounded-full animate-spin flex items-center justify-center" />
                    <Film size={20} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-red-500 animate-pulse" />
                  </div>
                  <h3 className="text-base font-semibold text-white mb-1.5">Syncing with Player</h3>
                  <p className="text-zinc-400 text-[11px] mb-4 tracking-tight px-4 leading-normal">
                    Matching <strong className="text-red-500 font-medium">"{matchingStatus.title}"</strong> with MovieVerse streaming servers.
                  </p>
                  <div className="text-[10px] text-zinc-500 font-medium uppercase tracking-[0.2em] animate-pulse">
                    Searching media databases...
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* User Profile / Favorites / Anime lists modal */}
        {selectedUser && createPortal(
          <div
            onClick={() => { setSelectedUser(null); setUserProfileData(null); setUserLists([]); }}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 backdrop-blur-md select-none p-4 animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl liquid-glass-panel rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[88vh]"
            >
              
              {/* Header Banner */}
              <div className="relative h-28 md:h-40 bg-white/[0.03] shrink-0">
                {userProfileData?.bannerImage && (
                  <img src={userProfileData.bannerImage} className="w-full h-full object-cover opacity-50" alt="" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0f14] via-[#0d0f14]/40 to-transparent" />
                <button 
                  onClick={() => { setSelectedUser(null); setUserProfileData(null); setUserLists([]); }} 
                  className="absolute top-4 right-4 z-10 w-9 h-9 bg-black/50 hover:bg-white/15 backdrop-blur-md rounded-full text-white/80 hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Profile Info Row */}
              <div className="px-6 md:px-8 pb-4 relative z-10 -mt-10 md:-mt-14 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-end shrink-0">
                <img 
                  src={userProfileData?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUser)}&background=333&color=fff`} 
                  className="w-20 h-20 md:w-24 md:h-24 rounded-2xl object-cover bg-white/[0.08] shadow-xl shrink-0" 
                  alt="" 
                />
                <div className="text-left pb-1">
                  <h3 className="text-xl md:text-2xl font-bold text-white leading-tight">{selectedUser}</h3>
                  <p className="text-[11px] text-white/45 font-medium mt-0.5">Community Member</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 md:px-8 pb-8 space-y-6 custom-scrollbar">
                {userProfileLoading ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-3">
                    <Loader2 className="animate-spin text-white/60" size={28} />
                    <span className="text-xs text-white/45 font-medium">Loading profile...</span>
                  </div>
                ) : (
                  <>
                    {/* Bio & Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                      
                      {/* Bio */}
                      <div className="md:col-span-2 text-left bg-white/[0.04] rounded-2xl p-5">
                        <h4 className="font-semibold text-sm text-white mb-2">Bio / About</h4>
                        {userProfileData?.about ? (
                          <p className="text-white/65 text-xs leading-relaxed whitespace-pre-line font-normal break-words">
                            {userProfileData.about.replace(/<\/?[^>]+(>|$)/g, "")}
                          </p>
                        ) : (
                          <p className="text-white/40 text-xs italic">No profile bio shared.</p>
                        )}
                      </div>

                      {/* Stats */}
                      <div className="text-left bg-white/[0.04] rounded-2xl p-5 space-y-4">
                        <h4 className="font-semibold text-sm text-white mb-2">Statistics</h4>
                        <div>
                          <p className="text-[10px] text-white/45 font-medium uppercase tracking-wider">Anime Watched</p>
                          <p className="text-lg font-bold text-white mt-0.5">{userProfileData?.statistics?.anime?.count || 0} Shows</p>
                          <p className="text-[11px] text-white/45 mt-0.5 font-normal">{((userProfileData?.statistics?.anime?.episodesWatched || 0)).toLocaleString()} episodes</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-white/45 font-medium uppercase tracking-wider">Manga Chapters Read</p>
                          <p className="text-lg font-bold text-white mt-0.5">{userProfileData?.statistics?.manga?.chaptersRead || 0} Chapters</p>
                        </div>
                      </div>

                    </div>

                    {/* Favorites (Anime / Manga) */}
                    {((userProfileData?.favourites?.anime?.nodes && userProfileData.favourites.anime.nodes.length > 0) || 
                      (userProfileData?.favourites?.manga?.nodes && userProfileData.favourites.manga.nodes.length > 0)) && (
                      <div className="text-left space-y-3">
                        <h4 className="font-semibold text-sm text-white">Favorites</h4>
                        <div className="flex overflow-x-auto gap-3.5 pb-2 hide-scrollbar">
                          {userProfileData?.favourites?.anime?.nodes?.map((fav: any) => (
                            <div 
                              key={fav.id} 
                              onClick={() => { setSelectedUser(null); handleMediaClick(fav.id, fav.title); }}
                              className="shrink-0 w-24 cursor-pointer group/fav"
                            >
                              <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-white/[0.05] transition-transform duration-200 group-hover/fav:scale-[1.03] mb-1.5">
                                <img src={fav.coverImage?.large} className="w-full h-full object-cover" alt="" />
                              </div>
                              <h5 className="font-medium text-[11px] text-white/65 group-hover/fav:text-white transition-colors line-clamp-2 leading-tight">
                                {fav.title.english || fav.title.userPreferred}
                              </h5>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* List Collections */}
                    {userLists.length > 0 && (
                      <div className="text-left space-y-4">
                        <h4 className="font-semibold text-sm text-white">Media Lists</h4>
                        
                        {/* List Tab Switcher */}
                        <div className="flex flex-wrap gap-1.5 pb-1">
                          {userLists.map((listCol: any) => (
                            <button
                              key={listCol.name}
                              onClick={() => setActiveUserListTab(listCol.name)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${activeUserListTab === listCol.name ? 'bg-white/[0.14] text-white' : 'text-white/50 hover:text-white/85 bg-white/[0.04]'}`}
                            >
                              {listCol.name} ({listCol.entries?.length || 0})
                            </button>
                          ))}
                        </div>

                        {/* List Cards Scrollable grid */}
                        {userLists.map((listCol: any) => {
                          if (listCol.name !== activeUserListTab) return null;
                          const entries = listCol.entries || [];
                          if (entries.length === 0) return <p key={listCol.name} className="text-white/45 text-xs italic">No entries in this list.</p>;

                          return (
                            <div key={listCol.name} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3.5 pt-1 animate-in fade-in duration-300">
                              {entries.map((entry: any) => {
                                const med = entry.media;
                                if (!med) return null;
                                return (
                                  <div 
                                    key={entry.id} 
                                    onClick={() => { setSelectedUser(null); handleMediaClick(med.id, med.title); }}
                                    className="cursor-pointer group/entry text-left"
                                  >
                                    <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-white/[0.05] group-hover/entry:scale-[1.03] transition-transform duration-200 mb-1.5 shadow-sm">
                                      <img src={med.coverImage?.large} className="w-full h-full object-cover" alt="" />
                                    </div>
                                    <h5 className="font-medium text-[10.5px] text-white/65 group-hover/entry:text-white transition-colors line-clamp-2 leading-tight">
                                      {med.title.english || med.title.userPreferred}
                                    </h5>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    )}

                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Activity replies / Comments modal drawer */}
        {selectedActivity && createPortal(
          <div
            onClick={() => setSelectedActivity(null)}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 backdrop-blur-md select-none p-4 animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl liquid-glass-panel rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="p-5 flex items-center justify-between">
                <div className="text-left">
                  <h3 className="font-semibold text-white text-base">Comments</h3>
                  <p className="text-[11px] text-white/45 font-normal mt-0.5">Replies thread</p>
                </div>
                <button 
                  onClick={() => setSelectedActivity(null)} 
                  className="w-8 h-8 bg-white/[0.07] hover:bg-white/[0.15] rounded-full text-white/75 hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-3 custom-scrollbar">
                {repliesLoading ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-3">
                    <Loader2 className="animate-spin text-white/60" size={24} />
                    <span className="text-xs text-white/45 font-normal">Loading replies...</span>
                  </div>
                ) : activityReplies.length === 0 ? (
                  <div className="text-white/45 text-xs py-10 text-center">No replies on this post yet.</div>
                ) : (
                  <div className="space-y-3">
                    {activityReplies.map((reply) => (
                      <div key={reply.id} className="bg-white/[0.04] p-4 rounded-2xl flex gap-3 text-left">
                        <img 
                          src={reply.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(reply.user?.name || 'User')}&background=333&color=fff`} 
                          className="w-8 h-8 rounded-full object-cover bg-white/[0.06] shrink-0" 
                          alt="" 
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-xs text-white">{reply.user?.name}</h4>
                            <span className="w-0.5 h-0.5 rounded-full bg-white/25" />
                            <p className="text-[10px] text-white/40 font-normal">{formatTimeAgo(reply.createdAt)}</p>
                          </div>
                          <p className="text-white/75 text-xs leading-relaxed break-words font-normal whitespace-pre-line">
                            {reply.text}
                          </p>
                          <div className="mt-2.5 flex items-center gap-1.5 text-white/45">
                            <Heart size={10} className="fill-none" />
                            <span className="text-[10px] font-normal">{reply.likeCount || 0}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Comment Reply Input */}
              <div className="p-4 bg-white/[0.03]">
                <div className="flex gap-2.5">
                  <input 
                    type="text" 
                    value={newReplyText} 
                    onChange={(e) => setNewReplyText(e.target.value)} 
                    placeholder="Write a comment..." 
                    className="flex-1 bg-white/[0.06] focus:bg-white/[0.09] rounded-full px-4 py-2 text-xs text-white placeholder-white/40 focus:outline-none transition-colors" 
                  />
                  <button 
                    onClick={handleAddComment} 
                    disabled={!newReplyText.trim()}
                    className="px-4 py-2 rounded-full bg-white hover:bg-white/90 disabled:opacity-35 text-black font-semibold text-xs transition-all cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>

            </div>
          </div>,
          document.body
        )}
      </>
    );
  };

  // Reusable cards rendering helpers (Compact, Minimal, Clean)
  const renderActivityCard = (act: any) => {
    const isText = act.type === 'TEXT';
    const hasMedia = act.media;
    const actionText = isText ? act.text : `${act.status.toLowerCase().replace('_', ' ')} ${act.progress ? `${act.progress} of` : ''}`;
    const isLiked = likedActivityIds.includes(act.id);
    
    return (
      <div 
        key={act.id} 
        className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] p-4 transition-all duration-200 flex flex-col justify-between text-left"
      >
        <div>
          {/* Header */}
          <div className="flex items-center gap-2.5 mb-2.5">
            <img 
              src={act.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(act.user?.name || 'User')}&background=333&color=fff`} 
              alt={act.user?.name}
              onClick={(e) => { e.stopPropagation(); setSelectedUser(act.user?.name); fetchUserProfile(act.user?.name); }}
              className="w-7 h-7 rounded-full object-cover bg-white/[0.06] hover:opacity-85 cursor-pointer transition-opacity shrink-0" 
            />
            <div className="text-left min-w-0 flex-1 flex items-baseline gap-2">
              <h4 
                onClick={(e) => { e.stopPropagation(); setSelectedUser(act.user?.name); fetchUserProfile(act.user?.name); }}
                className="font-medium text-xs text-white/85 hover:text-white transition-colors cursor-pointer truncate"
              >
                {act.user?.name}
              </h4>
              <span className="text-[10px] text-white/40 font-normal shrink-0">{formatTimeAgo(act.createdAt)}</span>
            </div>
            {act.isLocal && (
              <span className="px-2 py-0.5 rounded-full text-[9px] bg-white/[0.08] text-white/75 font-medium">
                You
              </span>
            )}
          </div>

          {/* Body */}
          <div className="flex gap-3 items-start mb-3">
            <div className="flex-1 min-w-0">
              {!isText ? (
                <p className="text-white/70 text-xs leading-relaxed">
                  <span className="text-white/50 capitalize">{actionText}</span>{' '}
                  {hasMedia && (
                    <span 
                      onClick={(e) => { e.stopPropagation(); handleMediaClick(act.media.id, act.media.title); }}
                      className="text-white/95 hover:text-white transition-colors cursor-pointer font-medium"
                    >
                      {act.media.title.english || act.media.title.userPreferred}
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-white/80 text-xs leading-relaxed whitespace-pre-line break-words line-clamp-4 font-normal">
                  {act.text}
                </p>
              )}
            </div>

            {hasMedia && (
              <div 
                onClick={(e) => { e.stopPropagation(); handleMediaClick(act.media.id, act.media.title); }}
                className="shrink-0 w-11 h-16 rounded-xl overflow-hidden cursor-pointer hover:scale-[1.03] transition-transform bg-white/[0.05]"
              >
                <img 
                  src={act.media.coverImage?.large} 
                  alt={act.media.title?.userPreferred || ''} 
                  className="w-full h-full object-cover" 
                  onError={(e) => { (e.currentTarget.parentElement as HTMLElement)?.style.setProperty('display', 'none'); }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 pt-2.5">
          <button 
            onClick={(e) => { e.stopPropagation(); handleLikeToggle(act.id); }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] transition-colors text-[11px] cursor-pointer ${isLiked ? 'text-rose-400' : 'text-white/55 hover:text-white/85'}`}
          >
            <Heart size={11} className={isLiked ? 'fill-current' : 'fill-none'} />
            <span>{act.likeCount || 0}</span>
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); setSelectedActivity(act); fetchReplies(act.id); }} 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] text-[11px] text-white/55 hover:text-white/85 transition-colors ml-auto cursor-pointer"
          >
            <MessageCircle size={11} className="fill-none" />
            <span>{act.replyCount || 0}</span>
          </button>
        </div>
      </div>
    );
  };

  const renderReviewCard = (rev: any) => {
    const reviewScore = rev.score;
    const formattedScore = `${reviewScore}%`;
    const isExpanded = expandedReviews[rev.id] || false;
    
    return (
      <div 
        key={rev.id} 
        onClick={() => toggleReviewExpand(rev.id)} 
        className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] p-4 transition-all duration-200 flex flex-col sm:flex-row gap-4 items-start cursor-pointer select-none text-left"
      >
        {/* Poster */}
        <div 
          onClick={(e) => { e.stopPropagation(); handleMediaClick(rev.media.id, rev.media.title); }}
          className="shrink-0 w-16 sm:w-20 aspect-[2/3] rounded-xl overflow-hidden bg-white/[0.05] shadow-md hover:scale-[1.03] transition-transform mx-auto sm:mx-0"
        >
          <img 
            src={rev.media.coverImage?.large} 
            alt={rev.media.title.userPreferred} 
            className="w-full h-full object-cover" 
          />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col w-full">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <img 
                src={rev.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(rev.user?.name || 'User')}&background=333&color=fff`} 
                alt={rev.user?.name}
                onClick={(e) => { e.stopPropagation(); setSelectedUser(rev.user?.name); fetchUserProfile(rev.user?.name); }}
                className="w-5 h-5 rounded-full object-cover bg-white/[0.06] shrink-0" 
              />
              <span 
                onClick={(e) => { e.stopPropagation(); setSelectedUser(rev.user?.name); fetchUserProfile(rev.user?.name); }}
                className="text-xs font-medium text-white/80 hover:text-white transition-colors truncate"
              >
                {rev.user?.name}
              </span>
              <span className="text-[10px] text-white/40 font-normal shrink-0">
                {new Date(rev.createdAt * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
              </span>
            </div>

            <span className="px-2.5 py-0.5 bg-amber-400/15 text-amber-300 rounded-full text-[10px] font-semibold shrink-0">
              ★ {formattedScore}
            </span>
          </div>

          <div
            onClick={(e) => { e.stopPropagation(); handleMediaClick(rev.media.id, rev.media.title); }}
            className="text-[11px] text-white/55 hover:text-white font-medium mb-1 truncate transition-colors w-fit"
          >
            {rev.media.title.english || rev.media.title.userPreferred}
          </div>

          <h3 className="text-xs sm:text-sm font-semibold text-white mb-1.5 line-clamp-1">
            {rev.summary}
          </h3>

          <p className={`text-white/65 text-xs leading-relaxed font-normal mb-2.5 ${isExpanded ? 'whitespace-pre-line' : 'line-clamp-2'}`}>
            {rev.body}
          </p>

          <div className="mt-auto pt-1 flex items-center justify-between text-[10px] text-white/45">
            <span>
              {rev.ratingAmount > 0
                ? `${rev.rating}/${rev.ratingAmount} helpful (${Math.round((rev.rating / rev.ratingAmount) * 100)}%)`
                : 'Community Review'}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-white/75 font-medium">{isExpanded ? 'Less' : 'Read more'}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderRecommendationCard = (rec: any) => {
    const ratingScore = typeof rec.rating === 'number' ? rec.rating : 0;
    const authorName = rec.user?.name && rec.user.name !== 'Removed' ? rec.user.name : null;

    return (
      <div 
        key={rec.id} 
        className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] p-4 transition-all duration-200 flex flex-col justify-between text-left"
      >
        {/* User info & Community Votes */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          {authorName ? (
            <div 
              onClick={(e) => { e.stopPropagation(); setSelectedUser(authorName); fetchUserProfile(authorName); }}
              className="flex items-center gap-2 cursor-pointer min-w-0 group/user"
            >
              <img 
                src={rec.user?.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=333&color=fff`} 
                alt={authorName}
                className="w-6 h-6 rounded-full object-cover shrink-0 bg-white/[0.06]" 
              />
              <span className="text-xs font-medium text-white/75 group-hover/user:text-white transition-colors truncate">
                {authorName}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-white/[0.08] flex items-center justify-center text-[10px] font-bold text-white/60 shrink-0">
                ★
              </div>
              <span className="text-xs font-medium text-white/55 truncate">Community Pick</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/75 shrink-0">
            <Heart size={11} className="text-rose-400 fill-current" />
            <span>{ratingScore.toLocaleString()}</span>
          </div>
        </div>

        {/* Horizontal Pairing Row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-1">
          {/* Left */}
          <div 
            onClick={(e) => { e.stopPropagation(); handleMediaClick(rec.media.id, rec.media.title); }}
            className="cursor-pointer group/left flex flex-col items-center text-center min-w-0"
          >
            <div className="relative w-16 sm:w-20 aspect-[2/3] rounded-xl overflow-hidden bg-white/[0.05] shadow-md group-hover/left:scale-[1.03] transition-transform duration-200">
              <img 
                src={rec.media.coverImage?.large} 
                className="w-full h-full object-cover" 
                alt="" 
                loading="lazy"
              />
            </div>
            <span className="mt-2 text-[9px] uppercase tracking-wider text-white/40 font-semibold">If you liked</span>
            <h5 className="text-[11px] font-medium text-white/85 group-hover/left:text-white line-clamp-1 leading-snug w-full mt-0.5 transition-colors">
              {rec.media.title.english || rec.media.title.userPreferred}
            </h5>
            {(rec.media.seasonYear || rec.media.averageScore) && (
              <span className="text-[10px] text-white/40 mt-0.5">
                {[rec.media.seasonYear, rec.media.averageScore ? `${rec.media.averageScore}%` : null].filter(Boolean).join(' • ')}
              </span>
            )}
          </div>

          {/* Connector */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-7 h-7 rounded-full bg-white/[0.07] text-white/75 flex items-center justify-center shrink-0">
              <ChevronRight size={14} />
            </div>
          </div>

          {/* Right */}
          <div 
            onClick={(e) => { e.stopPropagation(); handleMediaClick(rec.mediaRecommendation.id, rec.mediaRecommendation.title); }}
            className="cursor-pointer group/right flex flex-col items-center text-center min-w-0"
          >
            <div className="relative w-16 sm:w-20 aspect-[2/3] rounded-xl overflow-hidden bg-white/[0.05] shadow-md group-hover/right:scale-[1.03] transition-transform duration-200">
              <img 
                src={rec.mediaRecommendation.coverImage?.large} 
                className="w-full h-full object-cover" 
                alt="" 
                loading="lazy"
              />
            </div>
            <span className="mt-2 text-[9px] uppercase tracking-wider text-white/60 font-semibold">Try next</span>
            <h5 className="text-[11px] font-medium text-white/85 group-hover/right:text-white line-clamp-1 leading-snug w-full mt-0.5 transition-colors">
              {rec.mediaRecommendation.title.english || rec.mediaRecommendation.title.userPreferred}
            </h5>
            {(rec.mediaRecommendation.seasonYear || rec.mediaRecommendation.averageScore) && (
              <span className="text-[10px] text-white/40 mt-0.5">
                {[rec.mediaRecommendation.seasonYear, rec.mediaRecommendation.averageScore ? `${rec.mediaRecommendation.averageScore}%` : null].filter(Boolean).join(' • ')}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // --- RENDER FORUM SEARCH RESULTS OVERLAY SCREEN ---
  if (searchQuery.trim()) {
    const filteredPosts = combinedActivities.filter(act => 
      act.text?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      act.user?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.media?.title?.userPreferred?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      act.media?.title?.english?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredReviews = reviews.filter(rev => 
      rev.summary?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rev.body?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rev.media?.title?.userPreferred?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rev.media?.title?.english?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredRecs = recommendations.filter(rec => 
      rec.media?.title?.userPreferred?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rec.media?.title?.english?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rec.mediaRecommendation?.title?.userPreferred?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rec.mediaRecommendation?.title?.english?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-24 pb-12 animate-in fade-in duration-500 text-left">
        <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Search size={18} className="text-red-500" />
              <span>Search Results in Anime Forum for "{searchQuery}"</span>
            </h2>
            <p className="text-zinc-500 text-xs mt-1">Discussions, reviews, recommendations, and users matching your search.</p>
          </div>
          {onSearchClear && (
            <button
              onClick={onSearchClear}
              className="text-xs font-bold text-red-500 hover:text-red-400 bg-red-600/10 px-3.5 py-1.5 rounded-full transition-all active:scale-95 flex items-center gap-1.5"
            >
              Back to Forum
            </button>
          )}
        </div>

        <div className="space-y-12">
          {/* 1. Matching Users */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase tracking-wider">
              <Users size={15} className="text-red-500" />
              <span>Matching Users</span>
            </h3>
            {usersLoading ? (
              <div className="flex items-center gap-2 py-4">
                <Loader2 className="animate-spin text-red-500" size={16} />
                <span className="text-xs text-zinc-500 uppercase tracking-wider font-medium">Searching directory...</span>
              </div>
            ) : searchedUsers.length === 0 ? (
              <p className="text-zinc-500 text-xs italic">No users found matching "{searchQuery}".</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {searchedUsers.map(user => (
                  <div 
                    key={user.id} 
                    onClick={() => { setSelectedUser(user.name); fetchUserProfile(user.name); }}
                    className="bg-[#0d0d0f]/40 border border-white/5 hover:border-white/10 p-4 rounded-2xl flex flex-col items-center text-center cursor-pointer transition-all hover:scale-[1.02]"
                  >
                    <img 
                      src={user.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=333&color=fff`} 
                      className="w-12 h-12 rounded-full object-cover border border-white/10 mb-2" 
                      alt="" 
                    />
                    <h4 className="font-semibold text-xs text-zinc-200 truncate w-full">{user.name}</h4>
                    <p className="text-[9px] text-zinc-500 truncate w-full mt-0.5">Member</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Matching Discussions */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase tracking-wider">
              <MessageSquare size={15} className="text-red-500" />
              <span>Matching Discussions</span>
            </h3>
            {filteredPosts.length === 0 ? (
              <p className="text-zinc-500 text-xs italic">No discussion posts found matching "{searchQuery}".</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPosts.map(act => renderActivityCard(act))}
              </div>
            )}
          </div>

          {/* 3. Matching Reviews */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase tracking-wider">
              <Star size={15} className="text-red-500" />
              <span>Matching Reviews</span>
            </h3>
            {filteredReviews.length === 0 ? (
              <p className="text-zinc-500 text-xs italic">No reviews found matching "{searchQuery}".</p>
            ) : (
              <div className="space-y-4">
                {filteredReviews.map(rev => renderReviewCard(rev))}
              </div>
            )}
          </div>

          {/* 4. Matching Recommendations */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 border-b border-white/5 pb-2 uppercase tracking-wider">
              <ThumbsUp size={15} className="text-red-500" />
              <span>Matching Recommendations</span>
            </h3>
            {filteredRecs.length === 0 ? (
              <p className="text-zinc-500 text-xs italic">No recommendations found matching "{searchQuery}".</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredRecs.map(rec => renderRecommendationCard(rec))}
              </div>
            )}
          </div>
        </div>

        {renderModals()}
      </div>
    );
  }

  // --- DEFAULT FORUM RENDER VIEW ---
  return (
    <div className="w-full min-h-screen bg-[#030303] text-white relative overflow-x-clip">
      {/* Top Ambient Lighting emanating outward from Navbar */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-[380px] md:h-[440px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 250px at 50% 0%, rgba(244, 63, 94, 0.17) 0%, rgba(139, 92, 246, 0.14) 36%, rgba(99, 102, 241, 0.08) 65%, transparent 100%)',
        }}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 md:pt-28 pb-16 relative z-10 animate-in fade-in duration-300 text-left">
      
        {/* Clean Liquid-Glass Header & Segmented Pill Nav */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Forum</h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.07] text-white/75 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                Community
              </span>
              <button
                type="button"
                onClick={() => fetchCommunityData()}
                title="Refresh"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                <RefreshCcw size={12} className={communityLoading ? 'animate-spin' : ''} />
              </button>
            </div>
            <p className="text-xs text-white/45 mt-1">
              Discussions, community reviews, curated pairings & member profiles
            </p>
          </div>

          {/* Liquid-Glass Segmented Control */}
          <div ref={forumTabPill.containerRef} className="relative inline-flex items-center p-1 rounded-full liquid-glass-pill overflow-x-auto hide-scrollbar self-start sm:self-auto">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-0 rounded-full liquid-glass-active pointer-events-none ${forumTabPill.indicatorClass}`}
            style={forumTabPill.indicatorStyle}
          />
          {[
            { id: 'feed' as const, label: 'Feed' },
            { id: 'reviews' as const, label: 'Reviews' },
            { id: 'recommendations' as const, label: 'Pairings' },
            { id: 'users' as const, label: 'Members' },
          ].map((tab) => (
            <button
              key={tab.id}
              ref={forumTabPill.registerItem(tab.id)}
              onClick={() => setForumSection(tab.id)}
              className={`relative z-10 shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                forumSection === tab.id ? 'text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Search & Sort/Filter Toolbar for Feed, Reviews, Pairings */}
      {forumSection !== 'users' && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
          <div className="relative flex-1 max-w-md text-left">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" size={14} />
            <input
              type="text"
              value={forumFilterQuery}
              onChange={(e) => setForumFilterQuery(e.target.value)}
              placeholder={
                forumSection === 'feed'
                  ? 'Filter posts, anime, or users...'
                  : forumSection === 'reviews'
                    ? 'Filter reviews, titles, or reviewers...'
                    : 'Filter pairings or anime titles...'
              }
              className="w-full bg-white/[0.05] hover:bg-white/[0.07] focus:bg-white/[0.09] rounded-full py-2 pl-9 pr-8 text-xs text-white placeholder-white/40 focus:outline-none transition-colors"
            />
            {forumFilterQuery && (
              <button
                type="button"
                onClick={() => setForumFilterQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white p-0.5 cursor-pointer"
                aria-label="Clear filter"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {forumSection === 'feed' && (
            <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.04] self-start sm:self-auto">
              {([
                { id: 'all', label: 'All' },
                { id: 'text', label: 'Discussions' },
                { id: 'updates', label: 'Updates' }
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    if (feedTypeFilter !== f.id) {
                      setFeedTypeFilter(f.id);
                      setFeedPage(1);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    feedTypeFilter === f.id ? 'bg-white/[0.12] text-white' : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {forumSection === 'reviews' && (
            <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.04] self-start sm:self-auto">
              {([
                { id: 'ID_DESC', label: 'Latest' },
                { id: 'RATING_DESC', label: 'Most Helpful' },
                { id: 'SCORE_DESC', label: 'Top Scored' }
              ] as const).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (reviewsSort !== s.id) {
                      setReviewsSort(s.id);
                      setReviewsPage(1);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    reviewsSort === s.id ? 'bg-white/[0.12] text-white' : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {forumSection === 'recommendations' && (
            <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.04] self-start sm:self-auto">
              {([
                { id: 'RATING_DESC', label: 'Top Rated' },
                { id: 'ID_DESC', label: 'Latest' }
              ] as const).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (pairingsSort !== s.id) {
                      setPairingsSort(s.id);
                      setRecommendationsPage(1);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    pairingsSort === s.id ? 'bg-white/[0.12] text-white' : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Forum Panels */}
      <div className="w-full">
        
        {/* Activity Feed Section */}
        {forumSection === 'feed' && (
          <div className="space-y-4">
            
            {/* Compact Liquid-Glass Post Composer */}
            <div className="rounded-3xl liquid-glass-panel p-4 transition-all">
              <div className="flex gap-2.5 items-start">
                <img 
                  src={currentUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name)}&background=ef4444&color=fff`} 
                  className="w-7 h-7 rounded-full object-cover bg-white/[0.08] shrink-0 mt-0.5" 
                  alt="" 
                />
                <div className="flex-1 space-y-2">
                  <textarea
                    rows={2}
                    value={postText}
                    onChange={(e) => setPostText(e.target.value)}
                    placeholder="Share your thoughts or ask a question..."
                    className="w-full bg-transparent text-xs text-white placeholder-white/40 focus:outline-none resize-none font-normal"
                  />
                  
                  {/* Linked anime chip if selected */}
                  {selectedLinkAnime && (
                    <div className="inline-flex items-center gap-2 bg-white/[0.06] px-2.5 py-1 rounded-full">
                      <img src={selectedLinkAnime.coverImage?.large} className="w-4 h-5 rounded object-cover" alt="" />
                      <span className="text-[11px] text-white/85 truncate max-w-[180px]">{selectedLinkAnime.title.english || selectedLinkAnime.title.userPreferred}</span>
                      <button 
                        onClick={() => setSelectedLinkAnime(null)}
                        className="text-white/50 hover:text-white cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1.5">
                    {!selectedLinkAnime && (
                      <div className="relative text-left">
                        <PlusCircle size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/45" />
                        <input
                          type="text"
                          value={postAnimeSearch}
                          onChange={(e) => handleLinkAnimeSearch(e.target.value)}
                          placeholder="Link anime..."
                          className="bg-white/[0.05] rounded-full py-1 pl-7 pr-3 text-[11px] text-white placeholder-white/40 focus:outline-none w-32 focus:w-44 transition-all"
                        />
                        {postAnimeResults.length > 0 && (
                          <div className="absolute left-0 mt-1.5 liquid-glass-panel rounded-2xl overflow-hidden z-50 p-1.5 w-56 space-y-0.5">
                            {postAnimeResults.map(media => (
                              <button
                                key={media.id}
                                onClick={() => {
                                  setSelectedLinkAnime(media);
                                  setPostAnimeSearch('');
                                  setPostAnimeResults([]);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-xl text-xs hover:bg-white/[0.08] text-white/75 hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                              >
                                <img src={media.coverImage?.large} className="w-5 h-7 rounded object-cover shrink-0" alt="" />
                                <span className="truncate">{media.title.english || media.title.userPreferred}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      onClick={handleCreatePost}
                      disabled={!postText.trim()}
                      className="ml-auto px-4 py-1.5 rounded-full bg-white hover:bg-white/90 disabled:opacity-30 text-black font-semibold text-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send size={11} />
                      <span>Post</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {(() => {
              const q = forumFilterQuery.trim().toLowerCase();
              const visibleActivities = combinedActivities.filter((act) => {
                if (feedTypeFilter === 'text' && act.type !== 'TEXT') return false;
                if (feedTypeFilter === 'updates' && act.type === 'TEXT') return false;
                if (!q) return true;
                return (
                  act.text?.toLowerCase().includes(q) ||
                  act.user?.name?.toLowerCase().includes(q) ||
                  act.media?.title?.userPreferred?.toLowerCase().includes(q) ||
                  act.media?.title?.english?.toLowerCase().includes(q)
                );
              });

              if (combinedActivities.length === 0 && communityLoading) {
                return (
                  <div className="flex flex-col items-center justify-center py-16 gap-2">
                    <Loader2 className="animate-spin text-white/60" size={24} />
                    <p className="text-[11px] text-white/45 font-normal">Loading updates...</p>
                  </div>
                );
              }
              if (visibleActivities.length === 0) {
                return <div className="text-white/45 text-xs py-10 text-center">No matching activity found.</div>;
              }
              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {visibleActivities.map((act) => renderActivityCard(act))}
                  </div>
                  <div className="flex justify-center pt-4">
                    {communityLoading ? (
                      <Loader2 className="animate-spin text-white/60" size={18} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFeedPage(prev => prev + 1)}
                        className="px-5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
                      >
                        Load more updates
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Reviews Board Section */}
        {forumSection === 'reviews' && (
          <div className="space-y-3">
            {(() => {
              const q = forumFilterQuery.trim().toLowerCase();
              const visibleReviews = !q ? reviews : reviews.filter((rev) =>
                rev.summary?.toLowerCase().includes(q) ||
                rev.body?.toLowerCase().includes(q) ||
                rev.user?.name?.toLowerCase().includes(q) ||
                rev.media?.title?.userPreferred?.toLowerCase().includes(q) ||
                rev.media?.title?.english?.toLowerCase().includes(q)
              );

              if (reviews.length === 0 && communityLoading) {
                return (
                  <div className="flex flex-col items-center justify-center py-16 gap-2">
                    <Loader2 className="animate-spin text-white/60" size={24} />
                    <p className="text-[11px] text-white/45 font-normal">Loading reviews...</p>
                  </div>
                );
              }
              if (visibleReviews.length === 0) {
                return <div className="text-white/45 text-xs py-10 text-center">No matching reviews found.</div>;
              }
              return (
                <>
                  <div className="space-y-3">
                    {visibleReviews.map((rev) => renderReviewCard(rev))}
                  </div>
                  <div className="flex justify-center pt-4">
                    {communityLoading ? (
                      <Loader2 className="animate-spin text-white/60" size={18} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewsPage(prev => prev + 1)}
                        className="px-5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
                      >
                        Load more reviews
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Recommendations / Pairings Section */}
        {forumSection === 'recommendations' && (
          <div className="space-y-3">
            {(() => {
              const q = forumFilterQuery.trim().toLowerCase();
              const visibleRecs = !q ? recommendations : recommendations.filter((rec) =>
                rec.user?.name?.toLowerCase().includes(q) ||
                rec.media?.title?.userPreferred?.toLowerCase().includes(q) ||
                rec.media?.title?.english?.toLowerCase().includes(q) ||
                rec.mediaRecommendation?.title?.userPreferred?.toLowerCase().includes(q) ||
                rec.mediaRecommendation?.title?.english?.toLowerCase().includes(q)
              );

              if (recommendations.length === 0 && communityLoading) {
                return (
                  <div className="flex flex-col items-center justify-center py-16 gap-2">
                    <Loader2 className="animate-spin text-white/60" size={24} />
                    <p className="text-[11px] text-white/45 font-normal">Loading pairings...</p>
                  </div>
                );
              }
              if (visibleRecs.length === 0) {
                return <div className="text-white/45 text-xs py-10 text-center">No matching pairings found.</div>;
              }
              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {visibleRecs.map((rec) => renderRecommendationCard(rec))}
                  </div>
                  <div className="flex justify-center pt-4">
                    {communityLoading ? (
                      <Loader2 className="animate-spin text-white/60" size={18} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRecommendationsPage(prev => prev + 1)}
                        className="px-5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
                      >
                        Load more pairings
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Users Directory Tab Section */}
        {forumSection === 'users' && (
          <div className="space-y-4">
            <div className="relative max-w-xs text-left">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={14} />
              <input
                type="text"
                value={usersSearchQuery}
                onChange={(e) => handleUserSearch(e.target.value)}
                placeholder="Search member..."
                className="w-full bg-white/[0.05] hover:bg-white/[0.07] focus:bg-white/[0.09] rounded-full py-2 pl-9 pr-8 text-xs text-white placeholder-white/40 focus:outline-none transition-colors"
              />
              {usersSearchQuery && (
                <button
                  type="button"
                  onClick={() => handleUserSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white p-0.5 cursor-pointer"
                  aria-label="Clear member search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {(() => {
              const activeMemberMap = new Map<string, any>();
              [...activities, ...reviews, ...recommendations].forEach((item) => {
                const name = item?.user?.name;
                if (name && name !== 'Removed' && !activeMemberMap.has(name)) {
                  activeMemberMap.set(name, item.user);
                }
              });
              const displayUsers = usersSearchQuery.trim()
                ? searchedUsers
                : Array.from(activeMemberMap.values()).slice(0, 16);

              return (
                <div className="relative min-h-[180px]">
                  {usersLoading && (
                    <div className="flex justify-center py-10">
                      <Loader2 className="animate-spin text-white/60" size={20} />
                    </div>
                  )}

                  {displayUsers.length === 0 && !usersLoading ? (
                    <div className="text-center py-12 text-white/45 text-xs">
                      {usersSearchQuery.trim() ? `No members found matching "${usersSearchQuery}".` : 'Type a username above to search for members.'}
                    </div>
                  ) : (
                    <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 transition-opacity ${usersLoading ? 'opacity-40' : ''}`}>
                      {displayUsers.map((user) => (
                        <div 
                          key={user.id || user.name} 
                          onClick={() => { setSelectedUser(user.name); fetchUserProfile(user.name); }}
                          className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] p-3 flex items-center gap-2.5 cursor-pointer transition-all text-left"
                        >
                          <img 
                            src={user.avatar?.large || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=333&color=fff`} 
                            className="w-8 h-8 rounded-full object-cover bg-white/[0.06] shrink-0" 
                            alt="" 
                          />
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-medium text-white/90 truncate">{user.name}</h4>
                            <p className="text-[10px] text-white/45 truncate">Member</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

      </div>

      {renderModals()}

      </div>
    </div>
  );
};
