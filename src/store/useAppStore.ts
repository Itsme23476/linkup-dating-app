import { create } from 'zustand';
import { Message, Profile, SwipeDirection } from '../types';
import * as api from '../lib/api';
import { MatchView, MyProfile } from '../lib/api';

interface AppState {
  // discovery
  deck: Profile[];
  deckLoading: boolean;
  loadDeck: () => Promise<void>;
  swipe: (profileId: string, direction: SwipeDirection) => Promise<void>;

  // matches
  matches: MatchView[];
  matchesLoading: boolean;
  loadMatches: () => Promise<void>;

  // messages
  messagesByMatch: Record<string, Message[]>;
  loadMessages: (matchId: string) => Promise<void>;
  sendMessage: (matchId: string, text: string) => Promise<void>;
  receiveMessage: (matchId: string, msg: Message) => void;

  // match celebration
  lastMatch: Profile | null;
  lastMatchId: string | null;
  clearLastMatch: () => void;

  // my profile
  myProfile: MyProfile | null;
  loadMyProfile: () => Promise<void>;
  saveMyProfile: (patch: Parameters<typeof api.updateMyProfile>[0]) => Promise<void>;
  addPhoto: (localUri: string) => Promise<void>;
  removePhoto: (url: string) => Promise<void>;
  completeOnboarding: () => Promise<void>;

  reset: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  deck: [],
  deckLoading: false,
  loadDeck: async () => {
    set({ deckLoading: true });
    try {
      const deck = await api.fetchDeck(20);
      set({ deck });
    } finally {
      set({ deckLoading: false });
    }
  },

  swipe: async (profileId, direction) => {
    const profile = get().deck.find((p) => p.id === profileId);
    // optimistic: remove from deck immediately
    set((s) => ({ deck: s.deck.filter((p) => p.id !== profileId) }));
    try {
      const { matched, matchId } = await api.recordSwipe(profileId, direction);
      if (matched && profile) {
        set({ lastMatch: profile, lastMatchId: matchId });
        get().loadMatches();
      }
    } catch (e) {
      // on failure, put the card back so the swipe isn't silently lost
      if (profile) set((s) => ({ deck: [profile, ...s.deck] }));
      throw e;
    }
  },

  matches: [],
  matchesLoading: false,
  loadMatches: async () => {
    set({ matchesLoading: true });
    try {
      const matches = await api.fetchMatches();
      set({ matches });
    } finally {
      set({ matchesLoading: false });
    }
  },

  messagesByMatch: {},
  loadMessages: async (matchId) => {
    const msgs = await api.fetchMessages(matchId);
    set((s) => ({ messagesByMatch: { ...s.messagesByMatch, [matchId]: msgs } }));
  },
  sendMessage: async (matchId, text) => {
    await api.sendMessage(matchId, text);
    // realtime will deliver our own row back; refresh the matches preview
    get().loadMatches();
  },
  receiveMessage: (matchId, msg) =>
    set((s) => {
      const existing = s.messagesByMatch[matchId] ?? [];
      if (existing.some((m) => m.id === msg.id)) return s; // dedupe
      return { messagesByMatch: { ...s.messagesByMatch, [matchId]: [...existing, msg] } };
    }),

  lastMatch: null,
  lastMatchId: null,
  clearLastMatch: () => set({ lastMatch: null, lastMatchId: null }),

  myProfile: null,
  loadMyProfile: async () => {
    const myProfile = await api.fetchMyProfile();
    set({ myProfile });
  },
  saveMyProfile: async (patch) => {
    await api.updateMyProfile(patch);
    await get().loadMyProfile();
  },
  addPhoto: async (localUri) => {
    await api.uploadPhoto(localUri);
    await get().loadMyProfile();
  },
  removePhoto: async (url) => {
    await api.deletePhotoByUrl(url);
    await get().loadMyProfile();
  },
  completeOnboarding: async () => {
    await api.completeOnboarding();
    await get().loadMyProfile(); // flips the gate to the main app
  },

  reset: () =>
    set({
      deck: [],
      matches: [],
      messagesByMatch: {},
      lastMatch: null,
      lastMatchId: null,
      myProfile: null,
    }),
}));
