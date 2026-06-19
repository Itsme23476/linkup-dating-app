import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Profile, SwipeDirection } from '../types';
import { colors, radius, spacing } from '../theme';

const { width: SCREEN_W } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_W * 0.28;

const absoluteFill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

interface Props {
  profile: Profile;
  isTop: boolean;
  onSwipe: (id: string, direction: SwipeDirection) => void;
}

export interface SwipeCardHandle {
  triggerSwipe: (direction: SwipeDirection) => void;
}

const SwipeCard = forwardRef<SwipeCardHandle, Props>(function SwipeCard(
  { profile, isTop, onSwipe },
  ref
) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  useImperativeHandle(ref, () => ({
    triggerSwipe: (direction: SwipeDirection) => {
      const toX = direction === 'pass' ? -SCREEN_W * 1.5 : SCREEN_W * 1.5;
      const toY = direction === 'superlike' ? -SCREEN_W * 0.6 : 0;
      translateY.value = withTiming(toY, { duration: 260 });
      translateX.value = withTiming(toX, { duration: 260 }, () => {
        runOnJS(onSwipe)(profile.id, direction);
      });
    },
  }));

  const pan = Gesture.Pan()
    .enabled(isTop)
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      if (e.translationX > SWIPE_THRESHOLD) {
        translateX.value = withTiming(SCREEN_W * 1.5, { duration: 220 }, () => {
          runOnJS(onSwipe)(profile.id, 'like');
        });
      } else if (e.translationX < -SWIPE_THRESHOLD) {
        translateX.value = withTiming(-SCREEN_W * 1.5, { duration: 220 }, () => {
          runOnJS(onSwipe)(profile.id, 'pass');
        });
      } else {
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_W / 2, 0, SCREEN_W / 2],
      [-10, 0, 10],
      Extrapolation.CLAMP
    );
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));
  const nopeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, 0], [1, 0], Extrapolation.CLAMP),
  }));

  const nextPhoto = () => setPhotoIndex((i) => Math.min(i + 1, profile.photos.length - 1));
  const prevPhoto = () => setPhotoIndex((i) => Math.max(i - 1, 0));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle]}>
        <Image
          source={profile.photos[photoIndex]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />

        {/* Photo progress bars */}
        {profile.photos.length > 1 && (
          <View style={styles.photoBars}>
            {profile.photos.map((_, i) => (
              <View
                key={i}
                style={[styles.photoBar, i === photoIndex && styles.photoBarActive]}
              />
            ))}
          </View>
        )}

        {/* Tap zones to change photos */}
        <View style={styles.tapZones} pointerEvents="box-none">
          <Pressable style={styles.tapZone} onPress={prevPhoto} />
          <Pressable style={styles.tapZone} onPress={nextPhoto} />
        </View>

        {/* LIKE / NOPE stamps */}
        <Animated.View style={[styles.stamp, styles.likeStamp, likeStyle]}>
          <Text style={[styles.stampText, { color: colors.like }]}>LIKE</Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.nopeStamp, nopeStyle]}>
          <Text style={[styles.stampText, { color: colors.nope }]}>NOPE</Text>
        </Animated.View>

        {/* Gradient-ish info panel */}
        <View style={styles.info}>
          <View style={styles.scrim} />
          <View style={styles.infoContent}>
            <Text style={styles.name}>
              {profile.name}{' '}
              <Text style={styles.age}>{profile.age}</Text>
            </Text>
            {!!profile.job && <Text style={styles.job}>{profile.job}</Text>}
            <Text style={styles.bio} numberOfLines={2}>
              {profile.bio}
            </Text>
            <Text style={styles.distance}>{profile.distanceKm} km away</Text>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
});

export default SwipeCard;

const styles = StyleSheet.create({
  card: {
    ...absoluteFill,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: colors.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  photoBars: {
    position: 'absolute',
    top: spacing(1),
    left: spacing(1),
    right: spacing(1),
    flexDirection: 'row',
    gap: 4,
    zIndex: 5,
  },
  photoBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  photoBarActive: { backgroundColor: colors.white },
  tapZones: { ...absoluteFill, flexDirection: 'row' },
  tapZone: { flex: 1 },
  stamp: {
    position: 'absolute',
    top: spacing(5),
    paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(0.5),
    borderWidth: 4,
    borderRadius: radius.sm,
    transform: [{ rotate: '-18deg' }],
    zIndex: 6,
  },
  likeStamp: { left: spacing(3), borderColor: colors.like, transform: [{ rotate: '-18deg' }] },
  nopeStamp: { right: spacing(3), borderColor: colors.nope, transform: [{ rotate: '18deg' }] },
  stampText: { fontSize: 36, fontWeight: '900', letterSpacing: 2 },
  info: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  scrim: {
    ...absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  infoContent: { padding: spacing(2.5) },
  name: { color: colors.white, fontSize: 28, fontWeight: '700' },
  age: { color: colors.white, fontSize: 26, fontWeight: '300' },
  job: { color: colors.white, fontSize: 15, marginTop: 2, opacity: 0.95 },
  bio: { color: colors.white, fontSize: 14, marginTop: 6, opacity: 0.9 },
  distance: { color: colors.white, fontSize: 13, marginTop: 8, opacity: 0.8 },
});
