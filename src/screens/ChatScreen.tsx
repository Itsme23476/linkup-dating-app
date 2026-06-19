import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabase';
import { RootStackParamList } from '../navigation/types';
import { Message } from '../types';
import { colors, radius, spacing } from '../theme';

type ChatRoute = RouteProp<RootStackParamList, 'Chat'>;

// Stable empty reference: returning a fresh `[]` from the selector each render
// makes Zustand think state changed every time -> infinite re-render loop.
const NO_MESSAGES: Message[] = [];

export default function ChatScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<ChatRoute>();
  const { matchId, name, photo, onboarding } = params;

  const messages = useAppStore((s) => s.messagesByMatch[matchId] ?? NO_MESSAGES);
  const loadMessages = useAppStore((s) => s.loadMessages);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const receiveMessage = useAppStore((s) => s.receiveMessage);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);

  const [text, setText] = useState('');
  const uidRef = useRef<string | null>(null);
  const onboardingDoneRef = useRef(false);

  useEffect(() => {
    loadMessages(matchId);
    supabase.auth.getUser().then(({ data }) => (uidRef.current = data.user?.id ?? null));

    // live updates: new messages in this match push instantly
    const channel = supabase
      .channel(`messages:${matchId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
        (payload) => {
          const m = payload.new as {
            id: string;
            match_id: string;
            sender_id: string;
            content: string;
            created_at: string;
          };
          receiveMessage(matchId, {
            id: m.id,
            matchId: m.match_id,
            fromMe: m.sender_id === uidRef.current,
            text: m.content,
            at: new Date(m.created_at).getTime(),
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [matchId, loadMessages, receiveMessage]);

  const onSend = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    sendMessage(matchId, t).catch(() => setText(t));
    // Onboarding finishes after the first message — give the bot a beat to reply,
    // then flip the gate to the main app.
    if (onboarding && !onboardingDoneRef.current) {
      onboardingDoneRef.current = true;
      setTimeout(() => completeOnboarding(), 1800);
    }
  };

  const data = [...messages].reverse();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Image source={photo} style={styles.avatar} contentFit="cover" />
        <Text style={styles.name}>{name}</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          data={data}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: spacing(2) }}
          ListEmptyComponent={
            <Text style={styles.empty}>You matched with {name}! Say hi 👋</Text>
          }
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.fromMe ? styles.bubbleMe : styles.bubbleThem]}>
              <Text style={item.fromMe ? styles.textMe : styles.textThem}>{item.text}</Text>
            </View>
          )}
        />

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder={`Message ${name}`}
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={onSend}
            returnKeyType="send"
          />
          <Pressable style={styles.sendBtn} onPress={onSend}>
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing(2),
    paddingBottom: spacing(1),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: { fontSize: 40, color: colors.primary, marginRight: spacing(1), lineHeight: 40 },
  avatar: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface },
  name: { fontSize: 18, fontWeight: '700', color: colors.text, marginLeft: spacing(1) },
  empty: { textAlign: 'center', color: colors.textMuted, transform: [{ scaleY: -1 }], marginTop: spacing(4) },
  bubble: {
    maxWidth: '78%',
    paddingVertical: spacing(1),
    paddingHorizontal: spacing(1.5),
    borderRadius: radius.md,
    marginVertical: 3,
  },
  bubbleMe: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleThem: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  textMe: { color: colors.white, fontSize: 15 },
  textThem: { color: colors.text, fontSize: 15 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing(1),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1.25),
    fontSize: 15,
    color: colors.text,
  },
  sendBtn: { paddingHorizontal: spacing(2), paddingVertical: spacing(1) },
  sendText: { color: colors.primary, fontWeight: '700', fontSize: 16 },
});
