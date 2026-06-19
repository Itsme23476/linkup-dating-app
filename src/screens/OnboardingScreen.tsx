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
import { Gender } from '../types';
import { colors, radius, spacing } from '../theme';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Woman' },
  { value: 'male', label: 'Man' },
  { value: 'nonbinary', label: 'Nonbinary' },
];

export default function OnboardingScreen() {
  const myProfile = useAppStore((s) => s.myProfile);
  const loadMyProfile = useAppStore((s) => s.loadMyProfile);
  const saveMyProfile = useAppStore((s) => s.saveMyProfile);
  const addPhoto = useAppStore((s) => s.addPhoto);

  const [gender, setGender] = useState<Gender | null>(null);
  const [interestedIn, setInterestedIn] = useState<Gender[]>(['male', 'female', 'nonbinary']);
  const [age, setAge] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadMyProfile();
  }, [loadMyProfile]);

  const photos = myProfile?.photos ?? [];

  const toggleInterest = (g: Gender) =>
    setInterestedIn((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to add a picture.');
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

  const finish = async () => {
    if (!gender) return Alert.alert('One more thing', 'Select your gender.');
    if (!interestedIn.length) return Alert.alert('One more thing', 'Pick who you want to see.');
    const ageNum = parseInt(age, 10);
    if (!ageNum || ageNum < 18 || ageNum > 120)
      return Alert.alert('Check your age', 'Enter a valid age (18+).');
    if (photos.length < 1) return Alert.alert('Add a photo', 'Add at least one profile photo.');

    setBusy(true);
    try {
      const birthYear = new Date().getFullYear() - ageNum;
      await saveMyProfile({
        gender,
        interestedIn,
        bio,
        birthdate: `${birthYear}-06-15`,
      });
      // Gate re-evaluates completeness and moves to the main app.
    } catch (e: any) {
      Alert.alert('Could not save', e?.message ?? 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: spacing(2.5) }}>
        <Text style={styles.title}>Welcome{myProfile ? `, ${myProfile.name}` : ''} 👋</Text>
        <Text style={styles.subtitle}>Let’s set up your profile.</Text>

        <Text style={styles.label}>Your photos</Text>
        <View style={styles.grid}>
          {photos.map((p) => (
            <Image key={p} source={p} style={styles.cell} contentFit="cover" />
          ))}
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
        </View>

        <Text style={styles.label}>I am a</Text>
        <View style={styles.row}>
          {GENDERS.map((g) => (
            <Chip key={g.value} label={g.label} active={gender === g.value} onPress={() => setGender(g.value)} />
          ))}
        </View>

        <Text style={styles.label}>Show me</Text>
        <View style={styles.row}>
          {GENDERS.map((g) => (
            <Chip
              key={g.value}
              label={g.label}
              active={interestedIn.includes(g.value)}
              onPress={() => toggleInterest(g.value)}
            />
          ))}
        </View>

        <Text style={styles.label}>Age</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 26"
          placeholderTextColor={colors.textMuted}
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
          maxLength={3}
        />

        <Text style={styles.label}>Bio</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Say something about yourself…"
          placeholderTextColor={colors.textMuted}
          value={bio}
          onChangeText={setBio}
          multiline
        />

        <Pressable style={[styles.btn, busy && { opacity: 0.6 }]} onPress={finish} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnText}>Start swiping</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 26, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted, marginTop: 4 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: spacing(3), marginBottom: spacing(1) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(1) },
  cell: { width: '31.5%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surface },
  addCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  addPlus: { fontSize: 28, color: colors.primary, lineHeight: 30 },
  addText: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  row: { flexDirection: 'row', gap: spacing(1), flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1),
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, color: colors.text, fontWeight: '600' },
  chipTextActive: { color: colors.white },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1.5),
    fontSize: 16,
    color: colors.text,
  },
  multiline: { height: 90, textAlignVertical: 'top' },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing(2),
    alignItems: 'center',
    marginTop: spacing(4),
  },
  btnText: { color: colors.white, fontSize: 17, fontWeight: '700' },
});
