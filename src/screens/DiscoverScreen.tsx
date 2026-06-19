import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import SwipeDeck from '../components/SwipeDeck';
import MatchModal from '../components/MatchModal';
import { useAppStore } from '../store/useAppStore';
import { RootStackParamList } from '../navigation/types';
import { SwipeDirection } from '../types';
import { colors, spacing } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function DiscoverScreen() {
  const navigation = useNavigation<Nav>();
  const deck = useAppStore((s) => s.deck);
  const deckLoading = useAppStore((s) => s.deckLoading);
  const loadDeck = useAppStore((s) => s.loadDeck);
  const swipe = useAppStore((s) => s.swipe);
  const lastMatch = useAppStore((s) => s.lastMatch);
  const lastMatchId = useAppStore((s) => s.lastMatchId);
  const clearLastMatch = useAppStore((s) => s.clearLastMatch);
  const myPhoto = useAppStore((s) => s.myProfile?.photos[0] ?? '');

  useEffect(() => {
    loadDeck();
  }, [loadDeck]);

  const onSwipe = (id: string, direction: SwipeDirection) => {
    swipe(id, direction).catch(() => {});
    // refill when running low
    if (deck.length <= 3) loadDeck();
  };

  const goToChat = () => {
    const match = lastMatch;
    const id = lastMatchId;
    clearLastMatch();
    if (match && id) {
      navigation.navigate('Chat', { matchId: id, name: match.name, photo: match.photos[0] });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.logo}>Linkup</Text>
      </View>

      {deckLoading && deck.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <SwipeDeck deck={deck} onSwipe={onSwipe} />
      )}

      <MatchModal
        match={lastMatch}
        myPhoto={myPhoto}
        onClose={clearLastMatch}
        onSendMessage={goToChat}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { alignItems: 'center', paddingVertical: spacing(1) },
  logo: { fontSize: 26, fontWeight: '800', color: colors.primary, fontStyle: 'italic' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
