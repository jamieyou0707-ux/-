import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerTitleStyle: { fontWeight: '700' } }}>
        <Stack.Screen name="index" options={{ title: '오답노트' }} />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
