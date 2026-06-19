import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppStore } from '../store/useAppStore';
import { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function MatchesScreen() {
  const navigation = useNavigation<Nav>();
  const matches = useAppStore((s) => s.matches);
  const matchesLoading = useAppStore((s) => s.matchesLoading);
  const loadMatches = useAppStore((s) => s.loadMatches);

  // refresh whenever the tab gains focus
  useFocusEffect(
    useCallback(() => {
      loadMatches();
    }, [loadMatches])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Matches</Text>
      {matches.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>💬</Text>
          <Text style={styles.emptyText}>
            No matches yet. Swipe right on people you like — when they like you back,
            they’ll show up here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(m) => m.matchId}
          contentContainerStyle={{ padding: spacing(2) }}
          refreshControl={
            <RefreshControl refreshing={matchesLoading} onRefresh={loadMatches} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() =>
                navigation.navigate('Chat', {
                  matchId: item.matchId,
                  name: item.profile.name,
                  photo: item.profile.photos[0],
                })
              }
            >
              <Image source={item.profile.photos[0]} style={styles.avatar} contentFit="cover" />
              <View style={styles.rowText}>
                <Text style={styles.name}>{item.profile.name}</Text>
                <Text style={styles.preview} numberOfLines={1}>
                  {item.lastMessage
                    ? (item.lastFromMe ? `You: ${item.lastMessage}` : item.lastMessage)
                    : 'Say hi 👋'}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    paddingHorizontal: spacing(2),
    paddingTop: spacing(1),
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing(4) },
  emptyEmoji: { fontSize: 48, marginBottom: spacing(2) },
  emptyText: { fontSize: 15, color: colors.textMuted, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(1.5),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  avatar: { width: 64, height: 64, borderRadius: radius.pill, backgroundColor: colors.surface },
  rowText: { marginLeft: spacing(2), flex: 1 },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  preview: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
});
