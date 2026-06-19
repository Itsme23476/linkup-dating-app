import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Discover: undefined;
  Matches: undefined;
  Profile: undefined;
};

type ChatParams = { matchId: string; name: string; photo?: string; onboarding?: boolean };

export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
  Tutorial: undefined;
  // Onboarding's chat uses a distinct name so it isn't carried over when the
  // gate swaps to the main stack (which would otherwise strand the user on Chat).
  OnboardingChat: ChatParams;
  Tabs: NavigatorScreenParams<TabParamList>;
  Chat: ChatParams;
};
