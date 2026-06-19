// Core domain types. These mirror the eventual database tables so that
// swapping the mock store for a real backend later is a drop-in change.

export type Gender = 'male' | 'female' | 'nonbinary';

export interface Profile {
  id: string;
  name: string;
  age?: number; // derived from birthdate; may be unknown
  gender?: Gender;
  bio: string;
  job?: string;
  distanceKm?: number; // only when both users have coordinates
  photos: string[]; // ordered, photos[0] is the primary
}

export type SwipeDirection = 'like' | 'pass' | 'superlike';

export interface Swipe {
  profileId: string;
  direction: SwipeDirection;
  at: number; // timestamp
}

export interface Match {
  id: string; // same as the matched profile's id for simplicity
  profileId: string;
  at: number;
}

export interface Message {
  id: string;
  matchId: string;
  fromMe: boolean;
  text: string;
  at: number;
}
