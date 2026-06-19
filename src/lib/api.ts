import { supabase } from './supabase';
import type { Database } from './database.types';
import { Gender, Message, Profile, SwipeDirection } from '../types';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

// ---------- helpers ----------
function ageFromBirthdate(birthdate: string | null): number | undefined {
  if (!birthdate) return undefined;
  const b = new Date(birthdate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age >= 0 && age < 130 ? age : undefined;
}

export interface MyProfile {
  id: string;
  name: string;
  birthdate: string | null;
  gender: Gender | null;
  interestedIn: Gender[];
  bio: string;
  job: string | null;
  photos: string[];
  onboardingCompleted: boolean;
}

export interface MatchView {
  matchId: string;
  profile: Profile;
  lastMessage: string | null;
  lastFromMe: boolean | null;
}

// ---------- discovery ----------
export async function fetchDeck(max = 20): Promise<Profile[]> {
  const { data, error } = await supabase.rpc('get_deck', { max_results: max });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    age: ageFromBirthdate(r.birthdate),
    gender: (r.gender as Gender) ?? undefined,
    bio: r.bio ?? '',
    job: r.job ?? undefined,
    photos: r.photos ?? [],
  }));
}

/**
 * Record a swipe. The DB trigger creates a match if it's mutual; we then check
 * whether a match row now exists for this pair and report it back to the UI.
 */
export async function recordSwipe(
  swipeeId: string,
  direction: SwipeDirection
): Promise<{ matched: boolean; matchId: string | null }> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Not signed in');

  const { error } = await supabase
    .from('swipes')
    .insert({ swiper_id: uid, swipee_id: swipeeId, direction });
  if (error) throw error;

  if (direction === 'pass') return { matched: false, matchId: null };

  const [a, b] = uid < swipeeId ? [uid, swipeeId] : [swipeeId, uid];
  const { data: match } = await supabase
    .from('matches')
    .select('id')
    .eq('user_a', a)
    .eq('user_b', b)
    .maybeSingle();
  return { matched: !!match, matchId: match?.id ?? null };
}

// ---------- matches ----------
export async function fetchMatches(): Promise<MatchView[]> {
  const { data, error } = await supabase.rpc('get_matches');
  if (error) throw error;
  return (data ?? []).map((r) => ({
    matchId: r.match_id,
    lastMessage: r.last_message,
    lastFromMe: r.last_message_from_me,
    profile: {
      id: r.profile_id,
      name: r.name,
      age: ageFromBirthdate(r.birthdate),
      bio: r.bio ?? '',
      job: r.job ?? undefined,
      photos: r.photos ?? [],
    },
  }));
}

// ---------- messages ----------
export async function fetchMessages(matchId: string): Promise<Message[]> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  const { data, error } = await supabase
    .from('messages')
    .select('id, match_id, sender_id, content, created_at')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((m) => ({
    id: m.id,
    matchId: m.match_id,
    fromMe: m.sender_id === uid,
    text: m.content,
    at: new Date(m.created_at).getTime(),
  }));
}

export async function sendMessage(matchId: string, text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Not signed in');
  const { error } = await supabase
    .from('messages')
    .insert({ match_id: matchId, sender_id: uid, content: trimmed });
  if (error) throw error;
}

// ---------- my profile ----------
export async function fetchMyProfile(): Promise<MyProfile | null> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return null;

  const { data: p, error } = await supabase
    .from('profiles')
    .select('id, name, birthdate, gender, interested_in, bio, job, onboarding_completed')
    .eq('id', uid)
    .single();
  if (error) throw error;

  const { data: photos } = await supabase
    .from('photos')
    .select('url')
    .eq('profile_id', uid)
    .order('position', { ascending: true });

  return {
    id: p.id,
    name: p.name,
    birthdate: p.birthdate,
    gender: (p.gender as Gender) ?? null,
    interestedIn: (p.interested_in as Gender[]) ?? [],
    bio: p.bio ?? '',
    job: p.job,
    photos: (photos ?? []).map((x) => x.url),
    onboardingCompleted: p.onboarding_completed,
  };
}

// The demo "Linkup Guide" bot used in onboarding.
export async function fetchBot(): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, bio, job, birthdate')
    .eq('is_bot', true)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const { data: photos } = await supabase
    .from('photos')
    .select('url')
    .eq('profile_id', data.id)
    .order('position', { ascending: true });
  return {
    id: data.id,
    name: data.name,
    age: ageFromBirthdate(data.birthdate),
    bio: data.bio ?? '',
    job: data.job ?? undefined,
    photos: (photos ?? []).map((x) => x.url),
  };
}

export async function completeOnboarding(): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return;
  await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', uid);
}

export async function updateMyProfile(patch: {
  name?: string;
  bio?: string;
  job?: string | null;
  birthdate?: string | null;
  gender?: Gender;
  interestedIn?: Gender[];
}): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Not signed in');
  const row: ProfileUpdate = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.bio !== undefined) row.bio = patch.bio;
  if (patch.job !== undefined) row.job = patch.job;
  if (patch.birthdate !== undefined) row.birthdate = patch.birthdate;
  if (patch.gender !== undefined) row.gender = patch.gender;
  if (patch.interestedIn !== undefined) row.interested_in = patch.interestedIn;
  const { error } = await supabase.from('profiles').update(row).eq('id', uid);
  if (error) throw error;
}

// ---------- photos ----------
export async function uploadPhoto(localUri: string): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Not signed in');

  const ext = (localUri.split('.').pop() || 'jpg').split('?')[0].toLowerCase();
  const path = `${uid}/${Date.now()}.${ext}`;
  const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

  const arraybuffer = await fetch(localUri).then((res) => res.arrayBuffer());
  const { error: upErr } = await supabase.storage
    .from('profile-photos')
    .upload(path, arraybuffer, { contentType, upsert: false });
  if (upErr) throw upErr;

  const { data: pub } = supabase.storage.from('profile-photos').getPublicUrl(path);
  const url = pub.publicUrl;

  // next position = current count
  const { count } = await supabase
    .from('photos')
    .select('*', { count: 'exact', head: true })
    .eq('profile_id', uid);
  const { error: insErr } = await supabase
    .from('photos')
    .insert({ profile_id: uid, url, position: count ?? 0 });
  if (insErr) throw insErr;
  return url;
}

export async function deletePhotoByUrl(url: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error('Not signed in');

  // storage path is everything after ".../profile-photos/"
  const marker = '/profile-photos/';
  const idx = url.indexOf(marker);
  if (idx >= 0) {
    const path = url.slice(idx + marker.length);
    await supabase.storage.from('profile-photos').remove([path]);
  }
  const { error } = await supabase
    .from('photos')
    .delete()
    .eq('profile_id', uid)
    .eq('url', url);
  if (error) throw error;
}
