import { Link, Stack, router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useCallback, useEffect, useState } from 'react';

import { Button, colors, Message } from '../../components/ui';
import { formatDay, localDate } from '../../lib/dates';
import { dbErrorMessage, listSubjects, listUpcomingReviewDates } from '../../lib/db';
import { enableReminders, refreshReminders, remindersEnabled, remindersSupported } from '../../lib/reminders';
import { useFocusData } from '../../lib/useAsync';

async function loadHome() {
  const [subjects, reviewDates] = await Promise.all([listSubjects(), listUpcomingReviewDates()]);
  refreshReminders(reviewDates).catch(() => {}); // 알림 예약은 조용히
  return { subjects, reviewDates };
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useFocusData(loadHome);
  const subjects = data?.subjects;

  // 아이패드 가로 4칸, 세로 3칸, 좁은 화면 2칸
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const GAP = 14;
  const cardWidth = Math.floor((Math.min(width, 1200) - 48 - GAP * (columns - 1)) / columns);


  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Link href="/settings" asChild>
              <Pressable hitSlop={8}>
                <Text style={styles.headerLink}>설정</Text>
              </Pressable>
            </Link>
          ),
          headerRight: () => (
            <View style={{ flexDirection: 'row' }}>
              <Link href="/stats" asChild>
                <Pressable hitSlop={8} accessibilityLabel="통계">
                  <Text style={styles.headerLink}>📊 통계</Text>
                </Pressable>
              </Link>
              <Link href="/search" asChild>
                <Pressable hitSlop={8} accessibilityLabel="오답 찾기">
                  <Text style={styles.headerLink}>🔍 찾기</Text>
                </Pressable>
              </Link>
              <Link href="/subjects" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.headerLink}>과목 편집</Text>
                </Pressable>
              </Link>
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {data ? <TodayReview dates={data.reviewDates} /> : null}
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

      </ScrollView>
    </>
  );
}

/** 홈 맨 위: 오늘 복습할 오답 수와 복습 시작 버튼 */
function TodayReview({ dates }: { dates: string[] }) {
  const today = localDate();
  const due = dates.filter((d) => d <= today).length;
  const later = dates.filter((d) => d > today).sort();
  const nextDay = later[0];
  const nextCount = nextDay ? later.filter((d) => d === nextDay).length : 0;

  const [reminderOn, setReminderOn] = useState<boolean | null>(null);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);
  useEffect(() => {
    remindersEnabled().then(setReminderOn);
  }, []);
  const turnOn = useCallback(async () => {
    const ok = await enableReminders();
    setReminderOn(ok);
    setReminderMsg(ok ? '복습할 날 아침 8시에 알려 드릴게요.' : '알림 권한이 꺼져 있어요. 아이패드 설정 → 알림 → Expo Go(오답노트)에서 켜 주세요.');
  }, []);

  return (
    <View style={styles.review}>
      <View style={{ flex: 1, gap: 4, minWidth: 220 }}>
        <Text style={styles.reviewTitle}>오늘의 복습</Text>
        {due > 0 ? (
          <Text style={styles.reviewCount}>다시 풀어 볼 오답 {due}개</Text>
        ) : (
          <Text style={styles.reviewSub}>오늘 복습할 오답이 없어요.</Text>
        )}
        {nextDay ? (
          <Text style={styles.reviewSub}>
            다음 복습: {formatDay(nextDay)} {nextCount}개
          </Text>
        ) : dates.length === 0 ? (
          <Text style={styles.reviewSub}>오답을 추가하면 1·3·7·14·30일 뒤에 다시 보여 드려요.</Text>
        ) : null}
        {remindersSupported && reminderOn === false ? (
          <Pressable onPress={turnOn} hitSlop={6}>
            <Text style={styles.reviewLink}>🔔 복습 알림 켜기</Text>
          </Pressable>
        ) : null}
        {reminderMsg ? <Text style={styles.reviewSub}>{reminderMsg}</Text> : null}
      </View>
      {due > 0 ? <Button title="복습 시작" onPress={() => router.push('/review')} style={{ minWidth: 160 }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  review: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  reviewTitle: { fontSize: 15, fontWeight: '700', color: colors.primary },
  reviewCount: { fontSize: 24, fontWeight: '800', color: colors.text },
  reviewSub: { fontSize: 15, color: colors.sub },
  reviewLink: { fontSize: 15, color: colors.primary, fontWeight: '600', marginTop: 4 },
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
});
