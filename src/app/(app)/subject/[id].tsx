import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '../../../components/Chip';
import { Button, colors, Message } from '../../../components/ui';
import { dbErrorMessage, getSubject, listNotes, listUnits, type NoteFilter } from '../../../lib/db';
import { signedUrls } from '../../../lib/images';
import { useFocusData } from '../../../lib/useAsync';

const TABS: { key: NoteFilter; label: string }[] = [
  { key: 'todo', label: '복습할 문제' },
  { key: 'done', label: '완료' },
  { key: 'all', label: '전체' },
];

export default function SubjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<NoteFilter>('todo');
  const [unitId, setUnitId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [subject, units, notes] = await Promise.all([getSubject(id), listUnits(id), listNotes(id, filter, unitId)]);
    const firstImages = notes.flatMap((n) => n.note_images.filter((i) => i.kind === 'problem').slice(0, 1));
    const urls = await signedUrls(firstImages.map((i) => i.storage_path));
    return { subject, units, notes, urls };
  }, [id, filter, unitId]);
  const { data, error, loading, reload } = useFocusData(load);

  // 탭이나 단원을 바꾸면 다시 불러오기 (처음 한 번은 화면 진입 때 이미 불러옴)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    reload();
  }, [filter, unitId, reload]);

  if (!data) {
    return loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : <Message text={error ? dbErrorMessage(error) : null} />;
  }
  const { subject, units, notes, urls } = data;
  const unitName = (uid: string | null) => units.find((u) => u.id === uid)?.name;

  return (
    <>
      <Stack.Screen
        options={{
          title: subject.name,
          headerRight: () => (
            <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/units/[subjectId]', params: { subjectId: subject.id } })}>
              <Text style={styles.headerLink}>단원 편집</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <Button
          title="+ 오답 추가"
          onPress={() => router.push({ pathname: '/note/new', params: { subjectId: subject.id } })}
          style={{ backgroundColor: subject.color }}
        />

        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.key} onPress={() => setFilter(t.key)} style={[styles.tab, filter === t.key && styles.tabOn]}>
              <Text style={[styles.tabText, filter === t.key && styles.tabTextOn]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        {units.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="모든 단원" selected={unitId === null} onPress={() => setUnitId(null)} color={subject.color} />
            {units.map((u) => (
              <Chip key={u.id} label={u.name} selected={unitId === u.id} onPress={() => setUnitId(u.id)} color={subject.color} />
            ))}
          </ScrollView>
        ) : null}

        {loading ? <ActivityIndicator /> : null}
        <Message text={error ? dbErrorMessage(error) : null} />
        {!loading && notes.length === 0 ? (
          <Text style={styles.empty}>
            {filter === 'done' ? '완료한 오답이 아직 없어요.' : '여기에 오답이 없어요. 위의 "+ 오답 추가"로 시작해 보세요.'}
          </Text>
        ) : null}

        {notes.map((n) => {
          const first = n.note_images.find((i) => i.kind === 'problem');
          const uri = first ? urls[first.storage_path] : undefined;
          return (
            <Pressable
              key={n.id}
              onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })}
              style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
            >
              {uri ? <Image source={{ uri }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, styles.noThumb]}><Text style={styles.noThumbText}>사진 없음</Text></View>}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {n.title || n.source || '제목 없음'}
                </Text>
                {n.title && n.source ? <Text style={styles.itemSub} numberOfLines={1}>{n.source}</Text> : null}
                <Text style={styles.itemSub} numberOfLines={1}>
                  {[unitName(n.unit_id), n.reasons.join(' · ')].filter(Boolean).join('  |  ') || ' '}
                </Text>
                <Text style={styles.itemDate}>
                  {new Date(n.created_at).toLocaleDateString('ko-KR')}
                  {n.mastered ? '  ✓ 완료' : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 14, maxWidth: 900, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  headerLink: { color: colors.primary, fontSize: 17, fontWeight: '600', paddingHorizontal: 8 },
  tabs: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: '#fff' },
  tabText: { fontSize: 15, color: colors.sub, fontWeight: '600' },
  tabTextOn: { color: colors.text },
  empty: { color: colors.sub, fontSize: 15, textAlign: 'center', marginTop: 24 },
  item: {
    flexDirection: 'row',
    gap: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  thumb: { width: 96, height: 96, borderRadius: 10, backgroundColor: '#e2e8f0' },
  noThumb: { alignItems: 'center', justifyContent: 'center' },
  noThumbText: { color: '#94a3b8', fontSize: 13 },
  itemTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 14, color: colors.sub },
  itemDate: { fontSize: 13, color: '#94a3b8' },
});
