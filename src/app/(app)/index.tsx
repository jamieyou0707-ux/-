import { Link, Stack, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Button, colors, Message } from '../../components/ui';
import { authErrorMessage, useAuth } from '../../lib/auth';
import { notify } from '../../lib/confirm';
import { dbErrorMessage, listSubjects } from '../../lib/db';
import { supabase } from '../../lib/supabase';
import { useFocusData } from '../../lib/useAsync';

export default function HomeScreen() {
  const { session } = useAuth();
  const { width } = useWindowDimensions();
  const { data: subjects, error, loading, reload } = useFocusData(listSubjects);
  const [signingOut, setSigningOut] = useState(false);

  // 아이패드 가로 4칸, 세로 3칸, 좁은 화면 2칸
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const GAP = 14;
  const cardWidth = Math.floor((Math.min(width, 1200) - 48 - GAP * (columns - 1)) / columns);

  async function signOut() {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) notify('로그아웃하지 못했어요', authErrorMessage(error));
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/subjects" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.headerLink}>과목 편집</Text>
              </Pressable>
            </Link>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.heading}>과목</Text>
        {loading && !subjects ? <ActivityIndicator style={{ marginTop: 24 }} /> : null}
        {error ? (
          <View style={{ gap: 12 }}>
            <Message text={dbErrorMessage(error)} />
            <Button title="다시 시도" variant="outline" onPress={reload} />
          </View>
        ) : null}
        <View style={styles.grid}>
          {subjects?.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } })}
              style={({ pressed }) => [
                styles.card,
                { width: cardWidth, borderTopColor: s.color },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={styles.cardTitle} numberOfLines={1}>
                {s.name}
              </Text>
              <Text style={styles.cardSub}>오답 보기 ›</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.account}>
          <Text style={styles.accountText}>{session?.user.email}</Text>
          <Button title="로그아웃" variant="outline" onPress={signOut} loading={signingOut} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, backgroundColor: colors.bg, flexGrow: 1, maxWidth: 1200, width: '100%', alignSelf: 'center' },
  headerLink: { color: colors.primary, fontSize: 17, fontWeight: '600', paddingHorizontal: 8 },
  heading: { fontSize: 26, fontWeight: '800', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  card: {
    minHeight: 110,
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 6,
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 22, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 14, color: colors.sub },
  account: { marginTop: 32, gap: 10, maxWidth: 360, alignSelf: 'center', width: '100%' },
  accountText: { textAlign: 'center', color: colors.sub, fontSize: 14 },
});
