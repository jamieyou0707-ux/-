import { Stack, useLocalSearchParams } from 'expo-router';

import { LegalView } from '../../components/LegalView';
import { PRIVACY, TERMS } from '../../content/legal';

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const content = doc === 'privacy' ? PRIVACY : TERMS;
  return (
    <>
      <Stack.Screen options={{ title: doc === 'privacy' ? '개인정보 처리방침' : '이용약관' }} />
      <LegalView doc={content} />
    </>
  );
}
