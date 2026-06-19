# Linkup 💞

A full-stack dating app (a Tinder-style clone) built with **React Native (Expo)** and **Supabase**.
Create a profile with photos, swipe on people, match, and chat in real time — backed by a
6-stage recommendation/ranking engine and a guided onboarding flow.

## Features

- 🔐 **Auth** — email/password sign-up & login (Supabase Auth), with a persistent session.
- 🧑‍🎤 **Profiles** — name, age, bio, job, gender & preferences, and up to 6 photos uploaded to storage.
- 🔥 **Swipe deck** — draggable cards with spring physics, LIKE/NOPE stamps, and a photo carousel.
- 💞 **Matching** — a match is created (server-side, atomically) only when two people both swipe right.
- 💬 **Realtime chat** — message your matches; new messages arrive instantly over websockets.
- 🤖 **Guided onboarding** — a tutorial that teaches swiping and guarantees a first match with a
  self-identifying demo bot, finishing once you send your first message.
- 🧠 **Ranking engine** — the deck is intelligently ordered (not random). See
  [ADVANCED-FEATURES.md](ADVANCED-FEATURES.md) for the full 6-stage design:
  hard filters → proximity/activity → reciprocity → ELO desirability → collaborative filtering → a
  learned logistic-regression model trained on swipe history.

## Tech stack

| Layer | Choice |
|-------|--------|
| Mobile | React Native + Expo (SDK 56), TypeScript |
| Navigation | React Navigation (bottom tabs + native stack) |
| Gestures / animation | react-native-gesture-handler + Reanimated |
| State | Zustand |
| Backend | Supabase — Postgres, Auth, Storage, Realtime, pg_cron |
| Images | expo-image, expo-image-picker |

## Project structure

```
App.tsx                      # auth/onboarding/main gate + navigation
src/
  lib/
    supabase.ts              # Supabase client (AsyncStorage session persistence)
    api.ts                   # data-access layer (deck, swipes, matches, messages, photos)
    auth.ts                  # sign up / in / out
    database.types.ts        # generated DB types
  store/useAppStore.ts       # Zustand store
  components/                # SwipeCard, SwipeDeck, MatchModal
  screens/                   # Auth, Onboarding, Tutorial, Discover, Matches, Chat, Profile
supabase/migrations/         # full SQL schema, ranking engine, onboarding/bot
```

## Getting started

### Prerequisites
- Node.js 18+
- Xcode (iOS) and/or Android Studio
- A [Supabase](https://supabase.com) project

### 1. Install
```bash
npm install
```

### 2. Configure environment
Copy the example and fill in your Supabase project URL + publishable (anon) key:
```bash
cp .env.example .env
```
```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxx
```
> The publishable/anon key is safe to ship in a client — access is enforced by Row-Level
> Security. **Never** put the `service_role` key in the app.

### 3. Set up the database
Apply the SQL in [`supabase/migrations/`](supabase/migrations/) to your project (via the
Supabase SQL editor or the Supabase CLI). This creates the tables, RLS policies, match logic,
storage bucket, ranking engine, and onboarding bot.

### 4. Run
```bash
npx expo run:ios       # build & run on the iOS simulator
# or
npx expo run:android
```

## How the core logic works

- **Discovery** — `get_deck()` returns candidates filtered by mutual gender preference, age range,
  distance, and excludes already-swiped/blocked users, then ranks them.
- **Matching** — every swipe is logged; a Postgres trigger creates a `match` the moment a
  reciprocal like exists. Messages can only exist inside a match.
- **Security** — Row-Level Security on every table: you can only edit your own profile, see your
  own swipes, and read/send messages within your own matches.

## License

MIT
