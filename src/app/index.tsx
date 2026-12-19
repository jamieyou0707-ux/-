import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { checkSupabaseConnection, type ConnectionStatus } from '../lib/supabase';

export default function HomeScreen() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);

  const runCheck = useCallback(async () => {
    setStatus(null);
    setStatus(await checkSupabaseConnection());
  }, []);

  useEffect(() => {
    runCheck();
  }, [runCheck]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>오답노트</Text>
      <Text style={styles.subtitle}>틀린 문제를 찍고, 풀이를 쓰고, 과목별로 모아 두세요.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>서버 연결 상태</Text>
        {status === null ? (
          <ActivityIndicator />
        ) : (
          <Text style={[styles.status, statusColor(status)]}>{statusText(status)}</Text>
        )}
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          onPress={runCheck}
          disabled={status === null}
        >
          <Text style={styles.buttonText}>다시 확인</Text>
        </Pressable>
      </View>
    </View>
  );
}

function statusText(status: ConnectionStatus): string {
  switch (status.state) {
    case 'ok':
      return '✅ Supabase에 연결됐어요';
    case 'not-configured':
      return '⚠️ 아직 Supabase 키를 넣지 않았어요 (README 참고)';
    case 'error':
      return `❌ ${status.message}`;
  }
}

function statusColor(status: ConnectionStatus) {
  return {
    color: status.state === 'ok' ? '#15803d' : status.state === 'error' ? '#b91c1c' : '#a16207',
  };
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#f8fafc',
  },
  title: { fontSize: 40, fontWeight: '800', color: '#0f172a' },
  subtitle: { marginTop: 8, fontSize: 18, color: '#475569', textAlign: 'center' },
  card: {
    marginTop: 40,
    width: '100%',
    maxWidth: 480,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 16,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#334155' },
  status: { fontSize: 17, textAlign: 'center' },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#2563eb',
  },
  buttonPressed: { opacity: 0.7 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
