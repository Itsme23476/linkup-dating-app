import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAppStore } from '../store/useAppStore';
import { signOut } from '../lib/auth';
import { colors, radius, spacing } from '../theme';

const MAX_PHOTOS = 6;

function ageFrom(birthdate: string | null): number | null {
  if (!birthdate) return null;
  const b = new Date(birthdate);
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a;
}

export default function ProfileScreen() {
  const user = useAppStore((s) => s.myProfile);
  const loadMyProfile = useAppStore((s) => s.loadMyProfile);
  const saveMyProfile = useAppStore((s) => s.saveMyProfile);
  const addPhoto = useAppStore((s) => s.addPhoto);
  const removePhoto = useAppStore((s) => s.removePhoto);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [job, setJob] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadMyProfile();
  }, [loadMyProfile]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio);
      setJob(user.job ?? '');
    }
  }, [user]);

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const photos = user.photos;
  const age = ageFrom(user.birthdate);

  const save = async () => {
    setBusy(true);
    try {
      await saveMyProfile({ name, bio, job: job || null });
      setEditing(false);
    } catch (e: any) {
      Alert.alert('Could not save', e?.message ?? 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const pickPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert('Photo limit', `You can have up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add pictures.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      setUploading(true);
      try {
        await addPhoto(result.assets[0].uri);
      } catch (e: any) {
        Alert.alert('Upload failed', e?.message ?? 'Try again.');
      } finally {
        setUploading(false);
      }
    }
  };

  const confirmRemove = (url: string) => {
    if (photos.length <= 1) {
      Alert.alert('Keep at least one', 'You need at least one profile photo.');
      return;
    }
    Alert.alert('Remove photo', 'Remove this photo from your profile?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removePhoto(url).catch(() => {}) },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing(2) }}>
        <Text style={styles.sectionLabel}>
          Photos <Text style={styles.sectionCount}>{photos.length}/{MAX_PHOTOS}</Text>
        </Text>
        <View style={styles.grid}>
          {photos.map((p) => (
            <View key={p} style={styles.cell}>
              <Image source={p} style={styles.cellImg} contentFit="cover" />
              <Pressable style={styles.removeBtn} onPress={() => confirmRemove(p)} hitSlop={8}>
                <Text style={styles.removeIcon}>✕</Text>
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS && (
            <Pressable style={[styles.cell, styles.addCell]} onPress={pickPhoto} disabled={uploading}>
              {uploading ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <>
                  <Text style={styles.addPlus}>＋</Text>
                  <Text style={styles.addText}>Add</Text>
                </>
              )}
            </Pressable>
          )}
        </View>

        {editing ? (
          <View style={styles.form}>
            <Text style={styles.label}>Name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />
            <Text style={styles.label}>Job</Text>
            <TextInput style={styles.input} value={job} onChangeText={setJob} />
            <Text style={styles.label}>Bio</Text>
            <TextInput style={[styles.input, styles.multiline]} value={bio} onChangeText={setBio} multiline />
            <Pressable style={[styles.btn, styles.btnPrimary]} onPress={save} disabled={busy}>
              {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>Save</Text>}
            </Pressable>
          </View>
        ) : (
          <View style={styles.info}>
            <Text style={styles.name}>
              {user.name}
              {age ? `, ${age}` : ''}
            </Text>
            {!!user.job && <Text style={styles.job}>{user.job}</Text>}
            {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}
            <Pressable style={[styles.btn, styles.btnOutline]} onPress={() => setEditing(true)}>
              <Text style={styles.btnOutlineText}>Edit profile</Text>
            </Pressable>
          </View>
        )}

        <Pressable style={styles.signout} onPress={() => signOut()}>
          <Text style={styles.signoutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.textMuted, marginBottom: spacing(1) },
  sectionCount: { fontWeight: '400', color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(1) },
  cell: {
    width: '31.5%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cellImg: { width: '100%', height: '100%' },
  removeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIcon: { color: colors.white, fontSize: 13, fontWeight: '700' },
  addCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    backgroundColor: colors.bg,
  },
  addPlus: { fontSize: 28, color: colors.primary, lineHeight: 30 },
  addText: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  info: { marginTop: spacing(2) },
  name: { fontSize: 26, fontWeight: '800', color: colors.text },
  job: { fontSize: 16, color: colors.textMuted, marginTop: 2 },
  bio: { fontSize: 15, color: colors.text, marginTop: spacing(1.5), lineHeight: 21 },
  form: { marginTop: spacing(2) },
  label: { fontSize: 13, color: colors.textMuted, marginTop: spacing(1.5), marginBottom: 4 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing(1.5),
    paddingVertical: spacing(1.25),
    fontSize: 15,
    color: colors.text,
  },
  multiline: { height: 96, textAlignVertical: 'top' },
  btn: { paddingVertical: spacing(1.5), borderRadius: radius.pill, alignItems: 'center', marginTop: spacing(2) },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  btnOutline: { borderWidth: 1.5, borderColor: colors.primary },
  btnOutlineText: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  signout: { alignItems: 'center', marginTop: spacing(4) },
  signoutText: { color: colors.nope, fontSize: 15, fontWeight: '600' },
});
