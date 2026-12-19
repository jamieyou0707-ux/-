import { Stack } from 'expo-router';

import { AccountGate } from '../../components/AccountGate';

export default function AppLayout() {
  return (
    <AccountGate>
    <Stack screenOptions={{ headerTitleStyle: { fontWeight: '700' }, headerBackTitle: '뒤로' }}>
      <Stack.Screen name="index" options={{ title: '오답노트' }} />
      <Stack.Screen name="subjects" options={{ title: '과목 편집' }} />
      <Stack.Screen name="subject/[id]" options={{ title: '' }} />
      <Stack.Screen name="units/[subjectId]" options={{ title: '단원 편집' }} />
      <Stack.Screen name="note/new" options={{ title: '오답 추가' }} />
      <Stack.Screen name="note/[id]" options={{ title: '' }} />
      <Stack.Screen name="note/edit/[id]" options={{ title: '오답 수정' }} />
      <Stack.Screen name="settings" options={{ title: '설정' }} />
    </Stack>
    </AccountGate>
  );
}
