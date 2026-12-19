import { Stack } from 'expo-router';

import { solidHeader } from '../../components/header';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ ...solidHeader, headerTitle: '', headerBackTitle: '뒤로' }}>
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
