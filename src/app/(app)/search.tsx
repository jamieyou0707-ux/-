import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '../../components/Chip';
import { NoteListItem } from '../../components/NoteListItem';
import { colors, Message } from '../../components/ui';
import {
  dbErrorMessage,
  listSubjects,
  listUnits,
  REASONS,
  SEARCH_LIMIT,
  searchNotes,
  type DueNote,
  type NoteFilter,
  type SearchPeriod,
  type SearchQuery,
  type Subject,
  type Unit,
} from '../../lib/db';
import { signedUrls } from '../../lib/images';

const STATUS: { key: NoteFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'todo', label: '복습할 문제' },
  { key: 'done', label: '완료' },
];
const PERIODS: { key: SearchPeriod; label: string }[] = [
  { key: 'all', label: '전체 기간' },
  { key: 'week', label: '최근 1주' },
  { key: 'month', label: '최근 1달' },
  { key: 'quarter', label: '최근 3달' },
];

/** 오답 찾기: 글자와 과목·단원·틀린 이유·기간·상태로 걸러 봅니다. */
export default function SearchScreen() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [period, setPeriod] = useState<SearchPeriod>('all');
  const [status, setStatus] = useState<NoteFilter>('all');
  const [results, setResults] = useState<DueNote[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unitNames, setUnitNames] = useState<Record<string, string>>({});

  useEffect(() => {
    listSubjects().then(setSubjects).catch((e) => setError(dbErrorMessage(e)));
  }, []);

  // 과목을 고르면 그 과목의 단원 칩을 보여 줌
  useEffect(() => {
    setUnitId(null);
    setUnits([]);
    if (subjectId) listUnits(subjectId).then(setUnits).catch(() => {});
  }, [subjectId]);

  // 글자는 입력이 멈추고 0.3초 뒤에 찾기
  useEffect(() => {
    const t = setTimeout(() => setDebounced(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const query: SearchQuery = useMemo(
    () => ({ text: debounced, subjectId, unitId, reasons, period, status }),
    [debounced, subjectId, unitId, reasons, period, status],
  );

  const latest = useRef(0);
  useEffect(() => {
    const run = ++latest.current;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const notes = await searchNotes(query);
        // 결과에 나온 단원 이름 (과목마다 한 번씩)
        const subjectIds = [...new Set(notes.filter((n) => n.unit_id).map((n) => n.subject_id))];
        const [unitLists, thumbs] = await Promise.all([
          Promise.all(subjectIds.map((id) => listUnits(id))),
          signedUrls(notes.flatMap((n) => n.note_images.filter((i) => i.kind === 'problem').slice(0, 1).map((i) => i.storage_path))),
        ]);
        if (run !== latest.current) return; // 더 새로운 검색이 있으면 버림
        setUnitNames(Object.fromEntries(unitLists.flat().map((u) => [u.id, u.name])));
        setUrls(thumbs);
        setResults(notes);
      } catch (e) {
        if (run === latest.current) setError(dbErrorMessage(e));
      } finally {
        if (run === latest.current) setLoading(false);
      }
    })();
  }, [query]);

  const toggleReason = (r: string) => setReasons((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]));
  const filtered = text.trim() || subjectId || reasons.length > 0 || period !== 'all' || status !== 'all';
  const clear = () => {
    setText('');
    setSubjectId(null);
    setReasons([]);
    setPeriod('all');
    setStatus('all');
  };
  const subjectOf = (id: string) => subjects.find((s) => s.id === id);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <TextInput
        style={styles.search}
        value={text}
        onChangeText={setText}
        placeholder="🔍 제목, 출처, 풀이, 답으로 찾기"
        placeholderTextColor="#94a3b8"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />

      <View style={styles.tabs}>
        {STATUS.map((t) => (
          <Pressable key={t.key} onPress={() => setStatus(t.key)} style={[styles.tab, status === t.key && styles.tabOn]}>
            <Text style={[styles.tabText, status === t.key && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <FilterRow label="과목">
        <Chip label="모든 과목" selected={subjectId === null} onPress={() => setSubjectId(null)} />
        {subjects.map((s) => (
          <Chip key={s.id} label={s.name} color={s.color} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
        ))}
      </FilterRow>

      {subjectId && units.length > 0 ? (
        <FilterRow label="단원">
          <Chip label="모든 단원" selected={unitId === null} onPress={() => setUnitId(null)} color={subjectOf(subjectId)?.color} />
          {units.map((u) => (
            <Chip key={u.id} label={u.name} selected={unitId === u.id} onPress={() => setUnitId(u.id)} color={subjectOf(subjectId)?.color} />
          ))}
        </FilterRow>
      ) : null}

      <FilterRow label="틀린 이유">
        {REASONS.map((r) => (
          <Chip key={r} label={r} selected={reasons.includes(r)} onPress={() => toggleReason(r)} />
        ))}
      </FilterRow>

      <FilterRow label="기간">
        {PERIODS.map((p) => (
          <Chip key={p.key} label={p.label} selected={period === p.key} onPress={() => setPeriod(p.key)} />
        ))}
      </FilterRow>

      <View style={styles.resultHead}>
        <Text style={styles.resultCount}>
          {results === null ? '찾는 중…' : `${results.length >= SEARCH_LIMIT ? `${SEARCH_LIMIT}개 이상` : `${results.length}개`} 찾았어요`}
        </Text>
        {loading ? <ActivityIndicator /> : null}
        <View style={{ flex: 1 }} />
        {filtered ? (
          <Pressable onPress={clear} hitSlop={8}>
            <Text style={styles.clear}>조건 지우기</Text>
          </Pressable>
        ) : null}
      </View>

      <Message text={error} />
      {results && results.length === 0 && !loading ? (
        <Text style={styles.empty}>조건에 맞는 오답이 없어요. 조건을 바꿔 보세요.</Text>
      ) : null}

      {results?.map((n) => {
        const first = n.note_images.find((i) => i.kind === 'problem');
        return (
          <NoteListItem
            key={n.id}
            note={n}
            subject={n.subjects}
            thumbUrl={first ? urls[first.storage_path] : undefined}
            unitName={n.unit_id ? unitNames[n.unit_id] : undefined}
          />
        );
      })}
    </ScrollView>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.filterRow}>
      <Text style={styles.filterLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 14, maxWidth: 900, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  search: {
    fontSize: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
  },
  tabs: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: '#fff' },
  tabText: { fontSize: 15, color: colors.sub, fontWeight: '600' },
  tabTextOn: { color: colors.text },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  filterLabel: { width: 64, fontSize: 14, fontWeight: '700', color: colors.sub },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  resultCount: { fontSize: 16, fontWeight: '700', color: colors.text },
  clear: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  empty: { color: colors.sub, fontSize: 15, textAlign: 'center', marginTop: 16 },
});
