import { useCallback } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Button, colors, Message } from '../../components/ui';
import { dbErrorMessage, listSubjects, loadStatsData } from '../../lib/db';
import { computeStats, rateText, type Rate } from '../../lib/stats';
import { useFocusData } from '../../lib/useAsync';

/** 통계: 과목·단원·틀린 이유별 오답 수와 복습 성공률 */
export default function StatsScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const load = useCallback(async () => {
    const [subjects, data] = await Promise.all([listSubjects(), loadStatsData()]);
    return computeStats(subjects, data.units, data.notes, data.reviews);
  }, []);
  const { data: s, error, loading, reload } = useFocusData(load);

  if (!s) {
    return loading ? (
      <ActivityIndicator style={{ marginTop: 40 }} />
    ) : (
      <View style={styles.container}>
        <Message text={error ? dbErrorMessage(error) : null} />
        <Button title="다시 시도" variant="outline" onPress={reload} />
      </View>
    );
  }

  if (s.total === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>아직 오답이 없어요. 오답을 쓰고 복습하면 여기에 통계가 보여요.</Text>
      </View>
    );
  }

  const maxSubject = Math.max(1, ...s.bySubject.map((x) => x.total));
  const maxReason = Math.max(1, ...s.byReason.map((x) => x.count));
  const maxWeek = Math.max(1, ...s.weeks.map((w) => w.added));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.tiles}>
        <Tile label="전체 오답" value={`${s.total}개`} />
        <Tile label="완료" value={`${s.mastered}개`} sub={`${Math.round((s.mastered / s.total) * 100)}%`} />
        <Tile label="오늘 복습할 것" value={`${s.dueToday}개`} />
        <Tile label="최근 30일 복습 성공률" value={rateText(s.rate30)} sub={rateSub(s.rate30)} />
      </View>

      <View style={[styles.columns, wide && { flexDirection: 'row' }]}>
        <Card title="과목별 오답" note="진한 부분이 완료한 오답이에요.">
          {s.bySubject.map((x) => (
            <View key={x.subject.id} style={styles.row}>
              <Text style={styles.rowLabel} numberOfLines={1}>
                {x.subject.name}
              </Text>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${(x.total / maxSubject) * 100}%`, backgroundColor: x.subject.color, opacity: 0.35 }]} />
                <View style={[styles.bar, styles.barOver, { width: `${(x.mastered / maxSubject) * 100}%`, backgroundColor: x.subject.color }]} />
              </View>
              <Text style={styles.rowValue}>{x.total}개</Text>
              <Text style={styles.rowRate}>{rateText(x.rate)}</Text>
            </View>
          ))}
          <Text style={styles.note}>오른쪽 %는 최근 90일 복습 성공률이에요.</Text>
        </Card>

        <Card title="틀린 이유" note="한 오답에 이유를 여러 개 고르면 각각 셉니다.">
          {s.byReason.map((x) => (
            <View key={x.reason} style={styles.row}>
              <Text style={styles.rowLabel} numberOfLines={1}>
                {x.reason}
              </Text>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${(x.count / maxReason) * 100}%`, backgroundColor: colors.primary }]} />
              </View>
              <Text style={styles.rowValue}>{x.count}개</Text>
            </View>
          ))}
        </Card>
      </View>

      <View style={[styles.columns, wide && { flexDirection: 'row' }]}>
        <Card title="약한 단원" note="복습 중인 오답이 많고, 복습에서 또 틀린 단원부터 보여 줘요.">
          {s.weakUnits.length === 0 ? <Text style={styles.note}>단원을 지정한 오답이 아직 없어요.</Text> : null}
          {s.weakUnits.map((u, i) => (
            <View key={u.unit.id} style={styles.weakRow}>
              <Text style={styles.rank}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.weakName} numberOfLines={1}>
                  {u.unit.name}
                  <Text style={styles.note}>  {u.subject?.name ?? ''}</Text>
                </Text>
                <Text style={styles.note}>
                  복습 중 {u.open}개 · 또 틀림 {u.wrong}번 · 성공률 {rateText(u.rate)}
                </Text>
              </View>
            </View>
          ))}
        </Card>

        <Card title="최근 4주" note="막대는 새로 쓴 오답 수, 아래 %는 그 주의 복습 성공률이에요.">
          <View style={styles.weeks}>
            {s.weeks.map((w) => (
              <View key={w.label} style={styles.week}>
                <Text style={styles.weekValue}>{w.added}</Text>
                <View style={styles.weekTrack}>
                  <View style={[styles.weekBar, { height: `${(w.added / maxWeek) * 100}%` }]} />
                </View>
                <Text style={styles.weekLabel}>{w.label}</Text>
                <Text style={styles.weekRate}>{rateText(w.rate)}</Text>
              </View>
            ))}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

const rateSub = (r: Rate) => (r.total === 0 ? '아직 복습 기록 없음' : `${r.total}번 중 ${r.correct}번 맞음`);

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
      {sub ? <Text style={styles.note}>{sub}</Text> : null}
    </View>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <View style={{ gap: 10, marginTop: 6 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 1200, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  empty: { color: colors.sub, fontSize: 16, textAlign: 'center', marginTop: 40 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: 200,
    padding: 16,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  tileLabel: { fontSize: 14, color: colors.sub, fontWeight: '600' },
  tileValue: { fontSize: 28, fontWeight: '800', color: colors.text },
  columns: { gap: 16 },
  card: { flex: 1, padding: 18, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 4 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  note: { fontSize: 13, color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLabel: { width: 112, fontSize: 15, color: colors.text, fontWeight: '600' },
  track: { flex: 1, height: 16, borderRadius: 8, backgroundColor: '#f1f5f9', overflow: 'hidden' },
  bar: { height: 16, borderRadius: 8 },
  barOver: { position: 'absolute', left: 0, top: 0 },
  rowValue: { width: 44, textAlign: 'right', fontSize: 14, color: colors.text, fontWeight: '600' },
  rowRate: { width: 44, textAlign: 'right', fontSize: 13, color: colors.sub },
  weakRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#fee2e2', color: colors.danger, textAlign: 'center', lineHeight: 26, fontWeight: '800', overflow: 'hidden' },
  weakName: { fontSize: 16, fontWeight: '700', color: colors.text },
  weeks: { flexDirection: 'row', gap: 12, height: 190, alignItems: 'flex-end' },
  week: { flex: 1, alignItems: 'center', gap: 4, height: '100%' },
  weekValue: { fontSize: 14, fontWeight: '700', color: colors.text },
  weekTrack: { flex: 1, width: 36, justifyContent: 'flex-end' },
  weekBar: { width: 36, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: colors.primary, minHeight: 2 },
  weekLabel: { fontSize: 13, color: colors.sub },
  weekRate: { fontSize: 12, color: colors.sub },
});
