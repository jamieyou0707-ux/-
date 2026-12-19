import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button, colors } from '../../components/ui';
import { authErrorMessage, useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

export default function HomeScreen() {
  const { session } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) Alert.alert('로그아웃하지 못했어요', authErrorMessage(error));
    // 성공하면 로그인 화면으로 자동으로 돌아갑니다.
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>오답노트</Text>
      <Text style={styles.subtitle}>틀린 문제를 찍고, 풀이를 쓰고, 과목별로 모아 두세요.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>로그인한 계정</Text>
        <Text style={styles.email}>{session?.user.email ?? '알 수 없음'}</Text>
        <Text style={styles.note}>과목 관리와 오답 작성은 다음 단계에서 이 화면에 들어와요.</Text>
        <Button title="로그아웃" variant="outline" onPress={signOut} loading={signingOut} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: colors.bg,
  },
  title: { fontSize: 40, fontWeight: '800', color: colors.text },
  subtitle: { marginTop: 8, fontSize: 18, color: colors.sub, textAlign: 'center' },
  card: {
    marginTop: 40,
    width: '100%',
    maxWidth: 440,
    padding: 24,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  email: { fontSize: 20, fontWeight: '600', color: colors.text },
  note: { fontSize: 14, color: colors.sub, lineHeight: 20 },
});
