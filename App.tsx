import 'react-native-gesture-handler';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import DiscoverScreen from './src/screens/DiscoverScreen';
import MatchesScreen from './src/screens/MatchesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import ChatScreen from './src/screens/ChatScreen';
import AuthScreen from './src/screens/AuthScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import TutorialScreen from './src/screens/TutorialScreen';
import { RootStackParamList, TabParamList } from './src/navigation/types';
import { useAuth } from './src/hooks/useAuth';
import { useAppStore } from './src/store/useAppStore';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function tabIcon(emoji: string) {
  return ({ color }: { color: string }) => <Text style={{ fontSize: 22, color }}>{emoji}</Text>;
}

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tab.Screen name="Discover" component={DiscoverScreen} options={{ tabBarIcon: tabIcon('🔥') }} />
      <Tab.Screen name="Matches" component={MatchesScreen} options={{ tabBarIcon: tabIcon('💬') }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarIcon: tabIcon('👤') }} />
    </Tab.Navigator>
  );
}

function Splash() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <Text style={{ fontSize: 40, fontWeight: '800', fontStyle: 'italic', color: colors.primary }}>
        Linkup
      </Text>
      <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
    </View>
  );
}

function Root() {
  const { session, loading } = useAuth();
  const myProfile = useAppStore((s) => s.myProfile);
  const loadMyProfile = useAppStore((s) => s.loadMyProfile);
  const reset = useAppStore((s) => s.reset);
  const [profileChecked, setProfileChecked] = useState(false);

  const userId = session?.user?.id;
  useEffect(() => {
    if (userId) {
      setProfileChecked(false);
      loadMyProfile().finally(() => setProfileChecked(true));
    } else {
      reset();
      setProfileChecked(false);
    }
  }, [userId, loadMyProfile, reset]);

  if (loading) return <Splash />;

  if (!session) {
    return (
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Auth" component={AuthScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  if (!profileChecked) return <Splash />;

  const profileComplete = !!(
    myProfile &&
    myProfile.gender &&
    myProfile.birthdate &&
    (myProfile.photos?.length ?? 0) >= 1
  );
  const onboarded = !!myProfile?.onboardingCompleted;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!profileComplete ? (
          // Step 1: set up the profile
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : !onboarded ? (
          // Step 2: guided tutorial (swipe -> match the bot -> message)
          <>
            <Stack.Screen name="Tutorial" component={TutorialScreen} />
            <Stack.Screen
              name="OnboardingChat"
              component={ChatScreen}
              options={{ animation: 'slide_from_right' }}
            />
          </>
        ) : (
          // The real app
          <>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Chat" component={ChatScreen} options={{ animation: 'slide_from_right' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Root />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
