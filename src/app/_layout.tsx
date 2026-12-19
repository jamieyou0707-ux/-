import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { solidHeader } from '../components/header';
import { colors } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <RootNavigator />
        <StatusBar style="dark" />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // 로그인하면 (app) 화면들, 로그아웃 상태면 (auth) 화면들만 열립니다.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* 약관은 로그인 전후 모두 볼 수 있어요 */}
      <Stack.Screen
        name="legal/[doc]"
        options={{ ...solidHeader, headerShown: true, headerBackTitle: '뒤로', headerTitleStyle: { fontWeight: '700' } }}
      />
    </Stack>
  );
}
