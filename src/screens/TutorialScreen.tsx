import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import SwipeCard from '../components/SwipeCard';
import MatchModal from '../components/MatchModal';
import { useAppStore } from '../store/useAppStore';
import * as api from '../lib/api';
import { Profile, SwipeDirection } from '../types';
import { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// A clearly-fake "practice" card (lego avatar) so it reads as a tutorial, not a real person.
const PRACTICE: Profile = {
  id: 'practice',
  name: 'Practice',
  age: 99,
  bio: 'This is a practice card. Swipe me LEFT to pass — no hard feelings!',
  job: 'Tutorial',
  photos: ['https://randomuser.me/api/portraits/lego/5.jpg'],
};

type Phase = 'intro' | 'practice' | 'bot';

export default function TutorialScreen() {
  const navigation = useNavigation<Nav>();
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const myPhoto = useAppStore((s) => s.myProfile?.photos[0] ?? '');

  const [phase, setPhase] = useState<Phase>('intro');
  const [bot, setBot] = useState<Profile | null>(null);
  const [cardKey, setCardKey] = useState(0); // bump to remount (bounce-back) the bot card
  const [hint, setHint] = useState<string | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const matchingRef = useRef(false);

  useEffect(() => {
    api.fetchBot().then(setBot);
  }, []);

  const onPracticeSwipe = () => setPhase('bot');

  const onBotSwipe = async (_id: string, direction: SwipeDirection) => {
    if (direction === 'pass') {
      // guarantee the match: bounce the card back and nudge them to swipe right
      setHint('Swipe right 👉 to match with me!');
      setCardKey((k) => k + 1);
      return;
    }
    if (matchingRef.current || !bot) return;
    matchingRef.current = true;
    setBusy(true);
    try {
      const { matchId: id } = await api.recordSwipe(bot.id, 'like');
      setMatchId(id);
    } finally {
      setBusy(false);
    }
  };

  const goToChat = () => {
    const id = matchId;
    if (!bot || !id) return;
    setMatchId(null); // dismiss the "It's a Match!" modal so it doesn't cover the chat
    navigation.navigate('OnboardingChat', {
      matchId: id,
      name: bot.name,
      photo: bot.photos[0],
      onboarding: true,
    });
  };

  const card = phase === 'practice' ? PRACTICE : bot;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.logo}>Linkup</Text>
        <Pressable onPress={() => completeOnboarding()} hitSlop={8}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      {phase === 'intro' ? (
        <View style={styles.intro}>
          <Text style={styles.introEmoji}>🔥</Text>
          <Text style={styles.introTitle}>Here’s how Linkup works</Text>
          <Text style={styles.introText}>
            Swipe <Text style={styles.bold}>right</Text> on people you like and{' '}
            <Text style={styles.bold}>left</Text> to pass. When two people swipe right on each
            other, it’s a match — and you can start chatting.
          </Text>
          <Text style={styles.introText}>Let’s try it. First, a quick practice swipe.</Text>
          <Pressable style={styles.cta} onPress={() => setPhase('practice')}>
            <Text style={styles.ctaText}>Got it</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.coach}>
            <Text style={styles.coachText}>
              {phase === 'practice'
                ? '👈 Swipe this practice card LEFT to pass'
                : hint ?? '👉 Swipe RIGHT on the Linkup Guide to match'}
            </Text>
          </View>

          <View style={styles.deck}>
            {card ? (
              <SwipeCard
                key={`${phase}-${cardKey}`}
                profile={card}
                isTop
                onSwipe={phase === 'practice' ? onPracticeSwipe : onBotSwipe}
              />
            ) : (
              <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
              </View>
            )}
          </View>

          {busy && (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
        </>
      )}

      <MatchModal
        match={matchId ? bot : null}
        myPhoto={myPhoto}
        onClose={goToChat}
        onSendMessage={goToChat}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing(1),
  },
  logo: { fontSize: 26, fontWeight: '800', color: colors.primary, fontStyle: 'italic' },
  skip: { position: 'absolute', right: spacing(2), top: 2, color: colors.textMuted, fontSize: 15 },
  intro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing(4) },
  introEmoji: { fontSize: 64, marginBottom: spacing(2) },
  introTitle: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: spacing(2) },
  introText: {
    fontSize: 16,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: spacing(2),
  },
  bold: { fontWeight: '800', color: colors.text },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing(1.75),
    paddingHorizontal: spacing(6),
    marginTop: spacing(2),
  },
  ctaText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  coach: {
    marginHorizontal: spacing(2),
    marginTop: spacing(1),
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: spacing(1.25),
    alignItems: 'center',
  },
  coachText: { fontSize: 15, fontWeight: '600', color: colors.text },
  deck: { flex: 1, margin: spacing(2) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  busy: { position: 'absolute', bottom: spacing(4), alignSelf: 'center' },
});
