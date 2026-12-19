import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerTitleStyle: { fontWeight: '700' }, headerBackTitle: '뒤로' }}>
      <Stack.Screen name="index" options={{ title: '오답노트' }} />
      <Stack.Screen name="subjects" options={{ title: '과목 편집' }} />
      <Stack.Screen name="subject/[id]" options={{ title: '' }} />
    </Stack>
  );
}
