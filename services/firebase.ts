import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  User,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  addDoc,
  query,
  orderBy,
  limit,
  where,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';

const env = ((import.meta as any).env || {}) as Record<string, string | undefined>;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyA23kuMY1hSEWVQs8Nz2wIEfgl5-1I4BWg',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'movieverse-flutter-app.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'movieverse-flutter-app',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'movieverse-flutter-app.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '662832786266',
  appId: env.VITE_FIREBASE_APP_ID || '1:662832786266:web:605275850af7a539e82163',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebase() {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  if (!dbInstance) {
    dbInstance = getFirestore(appInstance);
  }
  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export function getFirebaseAuth(): Auth {
  return ensureFirebase().auth;
}

export function getFirebaseDb(): Firestore {
  return ensureFirebase().db;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getCurrentUser(): User | null {
  return getFirebaseAuth().currentUser;
}

export function getCurrentUserId(): string | null {
  return getFirebaseAuth().currentUser?.uid || null;
}

export function onFirebaseAuthStateChanged(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(getFirebaseAuth(), callback);
}

export interface UserData {
  watchlist?: any[];
  favorites?: any[];
  watched?: any[];
  customLists?: any;
  profile?: any;
  settings?: any;
  searchHistory?: string[];
}

export interface AppNotification {
  id: string;
  user_id: string | null;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
}

// --- AUTHENTICATION ---

export async function signInWithGoogle() {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred;
}

export async function signInWithEmail(email: string, password: string) {
  const auth = getFirebaseAuth();
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUpWithEmail(email: string, password: string, metaData: any = {}) {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const cred = await createUserWithEmailAndPassword(auth, email, password);

  const displayName = metaData?.profile?.name || email.split('@')[0];
  try {
    await updateProfile(cred.user, { displayName });
  } catch (e) {
    console.warn('Could not update displayName:', e);
  }

  if (metaData?.profile) {
    await setDoc(
      doc(db, 'users', cred.user.uid),
      {
        profile: metaData.profile,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }

  return cred;
}

export async function signOut() {
  const auth = getFirebaseAuth();
  await fbSignOut(auth);
}

export async function resetPassword(email: string) {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email);
}

// --- DATABASE SYNC (USER DATA) ---

export async function syncUserData(userData: UserData) {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return;

  const payload: Record<string, any> = {
    updatedAt: new Date().toISOString(),
  };

  if (userData.watchlist !== undefined) payload.watchlist = userData.watchlist;
  if (userData.favorites !== undefined) payload.favorites = userData.favorites;
  if (userData.watched !== undefined) payload.watched = userData.watched;
  if (userData.customLists !== undefined) payload.customLists = userData.customLists;
  if (userData.profile !== undefined) payload.profile = userData.profile;
  if (userData.settings !== undefined) payload.settings = userData.settings;
  if (userData.searchHistory !== undefined) payload.searchHistory = userData.searchHistory;

  await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
}

export async function fetchUserData(): Promise<UserData | null> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return null;

  const snap = await getDoc(doc(db, 'users', user.uid));
  if (!snap.exists()) return null;

  const data = snap.data();
  return {
    watchlist: data.watchlist || [],
    favorites: data.favorites || [],
    watched: data.watched || [],
    customLists: data.customLists || [],
    profile: data.profile || null,
    settings: data.settings || null,
    searchHistory: data.searchHistory || [],
  };
}

// --- NOTIFICATIONS ---

export async function getNotifications(): Promise<AppNotification[]> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return [];

  try {
    const userNotifsSnap = await getDocs(
      query(
        collection(db, 'users', user.uid, 'notifications'),
        orderBy('created_at', 'desc'),
        limit(50)
      )
    );
    const items: AppNotification[] = userNotifsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: data.user_id ?? user.uid,
        title: data.title || '',
        message: data.message || '',
        read: Boolean(data.read),
        created_at: data.created_at || new Date().toISOString(),
      };
    });
    return items;
  } catch (e) {
    console.warn('getNotifications error:', e);
    return [];
  }
}

export async function markNotificationsRead() {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return;

  try {
    const q = query(
      collection(db, 'users', user.uid, 'notifications'),
      where('read', '==', false)
    );
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => updateDoc(d.ref, { read: true })));
  } catch (e) {
    console.warn('markNotificationsRead error:', e);
  }
}

export async function sendNotification(title: string, message: string) {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return;

  await addDoc(collection(db, 'users', user.uid, 'notifications'), {
    user_id: user.uid,
    title,
    message,
    read: false,
    created_at: new Date().toISOString(),
  });
}

export function triggerSystemNotification(title: string, body: string) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: '/logo.png',
    });
  }
}

// --- SUPPORT TICKETS ---

export async function submitSupportTicket(
  subject: string,
  message: string,
  contactEmail?: string
): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;

  try {
    await addDoc(collection(db, 'support_tickets'), {
      user_id: user?.uid || null,
      email: contactEmail || user?.email || 'anonymous',
      subject,
      message,
      status: 'open',
      created_at: new Date().toISOString(),
    });
    return true;
  } catch (error) {
    console.error('Support ticket error:', error);
    return false;
  }
}

// --- WATCH PROGRESS ---

export async function upsertWatchProgress(
  mediaId: number,
  mediaType: 'movie' | 'tv',
  progress: number,
  currentTime: number,
  duration: number,
  season?: number,
  episode?: number
) {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return;

  const docId = `${mediaType}_${mediaId}`;
  await setDoc(
    doc(db, 'users', user.uid, 'watch_progress', docId),
    {
      userId: user.uid,
      mediaId,
      mediaType,
      progress,
      currentTime,
      duration,
      season: season ?? null,
      episode: episode ?? null,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function fetchWatchProgress(mediaId: number, mediaType: 'movie' | 'tv') {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return null;

  const docId = `${mediaType}_${mediaId}`;
  const snap = await getDoc(doc(db, 'users', user.uid, 'watch_progress', docId));
  return snap.exists() ? snap.data() : null;
}

// --- WATCH PARTY ---

export async function createWatchPartyRoom(
  mediaId: number,
  mediaType: 'movie' | 'tv',
  season?: number,
  episode?: number
): Promise<string | null> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return null;

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let roomCode = '';
  for (let i = 0; i < 6; i++) {
    roomCode += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  try {
    const now = new Date().toISOString();
    await setDoc(doc(db, 'watch_parties', roomCode), {
      id: roomCode,
      room_code: roomCode,
      host_id: user.uid,
      media_id: mediaId,
      media_type: mediaType,
      season: season ?? null,
      episode: episode ?? null,
      current_time: 0,
      is_playing: false,
      created_at: now,
      updated_at: now,
    });
    return roomCode;
  } catch (e) {
    console.error('Create Watch Party error:', e);
    return null;
  }
}

export async function getWatchPartyRoom(roomCode: string): Promise<any | null> {
  const db = getFirebaseDb();
  try {
    const snap = await getDoc(doc(db, 'watch_parties', roomCode.toUpperCase()));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (e) {
    console.warn('getWatchPartyRoom error:', e);
    return null;
  }
}

export async function updateWatchPartyRoom(roomCode: string, updates: any) {
  const db = getFirebaseDb();
  try {
    await updateDoc(doc(db, 'watch_parties', roomCode.toUpperCase()), {
      ...updates,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.warn('updateWatchPartyRoom error:', e);
  }
}

export async function deleteWatchPartyRoom(roomCode: string) {
  const db = getFirebaseDb();
  try {
    await deleteDoc(doc(db, 'watch_parties', roomCode.toUpperCase()));
  } catch (e) {
    console.warn('deleteWatchPartyRoom error:', e);
  }
}

export async function listWatchPartyRooms(maxRooms = 20) {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(collection(db, 'watch_parties'), orderBy('created_at', 'desc'), limit(maxRooms))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeWatchPartyRoom(
  roomCode: string,
  onUpdate: (room: any | null) => void
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(doc(db, 'watch_parties', roomCode.toUpperCase()), (snap) => {
    onUpdate(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  });
}

export async function sendWatchPartyMessage(
  roomCode: string,
  message: { senderId: string; senderName: string; text: string; timestamp: number }
) {
  const db = getFirebaseDb();
  await addDoc(collection(db, 'watch_parties', roomCode.toUpperCase(), 'messages'), message);
}

export function subscribeWatchPartyMessages(
  roomCode: string,
  onMessages: (messages: any[]) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'watch_parties', roomCode.toUpperCase(), 'messages'),
    orderBy('timestamp', 'asc'),
    limit(100)
  );
  return onSnapshot(q, (snap) => {
    onMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function setWatchPartyPresence(
  roomCode: string,
  participant: { userId: string; name: string; isHost: boolean; joinedAt: number }
) {
  const db = getFirebaseDb();
  await setDoc(
    doc(db, 'watch_parties', roomCode.toUpperCase(), 'participants', participant.userId),
    { ...participant, lastSeen: Date.now() },
    { merge: true }
  );
}

export async function removeWatchPartyPresence(roomCode: string, userId: string) {
  const db = getFirebaseDb();
  try {
    await deleteDoc(doc(db, 'watch_parties', roomCode.toUpperCase(), 'participants', userId));
  } catch {
    // ignore cleanup error
  }
}

export function subscribeWatchPartyPresence(
  roomCode: string,
  onParticipants: (participants: any[]) => void
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    collection(db, 'watch_parties', roomCode.toUpperCase(), 'participants'),
    (snap) => {
      const list = snap.docs.map((d) => d.data());
      onParticipants(list);
    }
  );
}

// --- MUSIC DATA SYNC ---

export async function syncMusicData(musicData: any) {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return;

  await setDoc(
    doc(db, 'users', user.uid),
    {
      musicData,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function fetchMusicData() {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const user = auth.currentUser;
  if (!user) return null;

  const snap = await getDoc(doc(db, 'users', user.uid));
  return snap.exists() ? snap.data()?.musicData ?? null : null;
}
