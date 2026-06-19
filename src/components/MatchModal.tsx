import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Profile } from '../types';
import { colors, radius, spacing } from '../theme';

interface Props {
  match: Profile | null;
  myPhoto: string;
  onClose: () => void;
  onSendMessage: () => void;
}

export default function MatchModal({ match, myPhoto, onClose, onSendMessage }: Props) {
  return (
    <Modal visible={!!match} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Text style={styles.title}>It’s a Match!</Text>
        <Text style={styles.subtitle}>
          You and {match?.name} have liked each other.
        </Text>

        <View style={styles.photos}>
          <Image source={myPhoto} style={styles.photo} contentFit="cover" />
          <Image source={match?.photos[0]} style={[styles.photo, styles.photoOverlap]} contentFit="cover" />
        </View>

        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={onSendMessage}>
          <Text style={styles.btnPrimaryText}>Send a message</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={onClose}>
          <Text style={styles.btnText}>Keep swiping</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(253,41,123,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing(4),
  },
  title: { fontSize: 44, fontWeight: '800', color: colors.white, fontStyle: 'italic' },
  subtitle: { fontSize: 16, color: colors.white, marginTop: spacing(1), textAlign: 'center', opacity: 0.95 },
  photos: { flexDirection: 'row', marginVertical: spacing(5) },
  photo: {
    width: 120,
    height: 120,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: colors.white,
  },
  photoOverlap: { marginLeft: -spacing(3) },
  btn: {
    width: '100%',
    paddingVertical: spacing(2),
    borderRadius: radius.pill,
    alignItems: 'center',
    marginTop: spacing(1.5),
  },
  btnPrimary: { backgroundColor: colors.white },
  btnPrimaryText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  btnText: { color: colors.white, fontSize: 16, fontWeight: '600' },
});
