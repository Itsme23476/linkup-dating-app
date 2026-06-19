import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import SwipeCard, { SwipeCardHandle } from './SwipeCard';
import { Profile, SwipeDirection } from '../types';
import { colors, radius, spacing } from '../theme';

interface Props {
  deck: Profile[];
  onSwipe: (id: string, direction: SwipeDirection) => void;
}

// How many cards to render at once (rest stay off-screen for perf).
const VISIBLE = 3;

export default function SwipeDeck({ deck, onSwipe }: Props) {
  const topRef = useRef<SwipeCardHandle>(null);

  // Render the first VISIBLE profiles; index 0 is the interactive top card.
  const visible = deck.slice(0, VISIBLE);

  const handleButton = (direction: SwipeDirection) => {
    if (!visible.length) return;
    topRef.current?.triggerSwipe(direction);
  };

  return (
    <View style={styles.container}>
      <View style={styles.deck}>
        {visible.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🎉</Text>
            <Text style={styles.emptyTitle}>You’re all caught up</Text>
            <Text style={styles.emptyText}>
              No more people nearby right now. Check back later!
            </Text>
          </View>
        ) : (
          // Render bottom-to-top so the first item sits on top of the stack.
          visible
            .map((profile, i) => {
              const isTop = i === 0;
              const scale = 1 - i * 0.04;
              const translateY = i * 10;
              return (
                <View
                  key={profile.id}
                  style={[
                    StyleSheet.absoluteFill,
                    { transform: [{ scale }, { translateY }], zIndex: VISIBLE - i },
                  ]}
                  pointerEvents={isTop ? 'auto' : 'none'}
                >
                  <SwipeCard
                    ref={isTop ? topRef : undefined}
                    profile={profile}
                    isTop={isTop}
                    onSwipe={onSwipe}
                  />
                </View>
              );
            })
            .reverse()
        )}
      </View>

      {visible.length > 0 && (
        <View style={styles.actions}>
          <ActionButton color={colors.nope} label="✕" big={false} onPress={() => handleButton('pass')} />
          <ActionButton
            color={colors.superlike}
            label="★"
            big={false}
            onPress={() => handleButton('superlike')}
          />
          <ActionButton color={colors.like} label="♥" big={false} onPress={() => handleButton('like')} />
        </View>
      )}
    </View>
  );
}

function ActionButton({
  color,
  label,
  onPress,
}: {
  color: string;
  label: string;
  big: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.actionBtn, { borderColor: color }, pressed && { opacity: 0.6 }]}
    >
      <Text style={[styles.actionLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  deck: { flex: 1, margin: spacing(2) },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing(4) },
  emptyEmoji: { fontSize: 56, marginBottom: spacing(2) },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 15, color: colors.textMuted, textAlign: 'center', marginTop: spacing(1) },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing(3),
    paddingVertical: spacing(2),
  },
  actionBtn: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  actionLabel: { fontSize: 26, fontWeight: '700' },
});
