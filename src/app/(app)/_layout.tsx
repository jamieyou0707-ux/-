import { Stack } from 'expo-router';

import { AccountGate } from '../../components/AccountGate';
import { solidHeader } from '../../components/header';

export default function AppLayout() {
  return (
    <AccountGate>
    <Stack screenOptions={{ ...solidHeader, headerTitleStyle: { fontWeight: '700' }, headerBackTitle: '뒤로' }}>
      <Stack.Screen name="index" options={{ title: '오답노트' }} />
      <Stack.Screen name="subjects" options={{ title: '과목 편집' }} />
      <Stack.Screen name="subject/[id]" options={{ title: '' }} />
      <Stack.Screen name="units/[subjectId]" options={{ title: '단원 편집' }} />
      <Stack.Screen name="note/new" options={{ title: '오답 추가' }} />
      <Stack.Screen name="note/[id]" options={{ title: '' }} />
      <Stack.Screen name="note/edit/[id]" options={{ title: '오답 수정' }} />
      <Stack.Screen name="settings" options={{ title: '설정' }} />
      <Stack.Screen name="review" options={{ title: '오늘의 복습' }} />
      <Stack.Screen name="search" options={{ title: '오답 찾기' }} />
      <Stack.Screen name="stats" options={{ title: '통계' }} />
    </Stack>
    </AccountGate>
  );
}
