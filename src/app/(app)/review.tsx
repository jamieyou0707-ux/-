import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '../../components/Chip';
import { Button, colors, Message } from '../../components/ui';
import { formatDay } from '../../lib/dates';
import { dbErrorMessage, listDueNotes, OTHER_REASON, recordReview, type DueNote, type ReviewResult } from '../../lib/db';
import { signedUrls } from '../../lib/images';
import { refreshReminders } from '../../lib/reminders';

type Done = { note: DueNote; result: ReviewResult; next: string | null; mastered: boolean };

/** 오늘의 복습: 복습할 오답을 하나씩 보여 주고 "맞았어요 / 또 틀렸어요"를 기록합니다. */
export default function ReviewScreen() {
  const [queue, setQueue] = useState<DueNote[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 시작할 때 한 번만 불러와 순서를 고정 (중간에 목록이 바뀌지 않게)
  useEffect(() => {
    (async () => {
      try {
        const notes = await listDueNotes();
        setQueue(notes);
        setUrls(await signedUrls(notes.flatMap((n) => n.note_images.map((i) => i.storage_path))));
      } catch (e) {
        setError(dbErrorMessage(e));
      }
    })();
  }, []);

  const finished = queue !== null && index >= queue.length;
  useEffect(() => {
    if (finished) refreshReminders().catch(() => {});
  }, [finished]);

  if (!queue) {
    return error ? (
      <View style={styles.container}>
        <Message text={error} />
      </View>
    ) : (
      <ActivityIndicator style={{ marginTop: 40 }} />
    );
  }

  if (finished) {
    const right = done.filter((d) => d.result === 'correct').length;
    const wrong = done.length - right;
    const mastered = done.filter((d) => d.mastered).length;
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Stack.Screen options={{ title: '복습 끝' }} />
        <Text style={styles.bigTitle}>{done.length > 0 ? '오늘 복습을 마쳤어요 👏' : '오늘 복습할 오답이 없어요'}</Text>
        {done.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.summary}>맞았어요 {right}개 · 또 틀렸어요 {wrong}개</Text>
            {mastered > 0 ? <Text style={styles.sub}>30일 복습까지 맞혀서 완료된 오답 {mastered}개</Text> : null}
            {wrong > 0 ? <Text style={styles.sub}>또 틀린 오답은 내일 다시 보여 드려요.</Text> : null}
          </View>
        ) : null}
        <View style={{ gap: 8 }}>
          {done.map((d) => (
            <Pressable
              key={d.note.id}
              onPress={() => router.push({ pathname: '/note/[id]', params: { id: d.note.id } })}
              style={styles.doneRow}
            >
              <Text style={{ fontSize: 18 }}>{d.result === 'correct' ? '⭕' : '❌'}</Text>
              <Text style={styles.doneTitle} numberOfLines={1}>
                {d.note.title || d.note.source || d.note.subjects?.name || '오답'}
              </Text>
              <Text style={styles.sub}>{d.mastered ? '완료' : d.next ? `다음 ${formatDay(d.next)}` : ''}</Text>
            </Pressable>
          ))}
        </View>
        <Button title="홈으로" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const note = queue[index];
  const problemImages = note.note_images.filter((i) => i.kind === 'problem');
  const solutionImages = [
    ...note.note_images.filter((i) => i.kind === 'handwriting'),
    ...note.note_images.filter((i) => i.kind === 'solution'),
  ];
  const reasonLabels = note.reasons.map((r) => (r === OTHER_REASON && note.reason_other ? `기타: ${note.reason_other}` : r));

  async function answer(result: ReviewResult) {
    setBusy(true);
    setError(null);
    try {
      const r = await recordReview(note.id, result);
      setDone((prev) => [...prev, { note, result, next: r?.next_review_at ?? null, mastered: !!r?.mastered }]);
      setIndex((i) => i + 1);
      setShowAnswer(false);
      setShowSolution(false);
    } catch (e) {
      setError(dbErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: `복습 ${index + 1} / ${queue.length}` }} />
      <ScrollView key={note.id} contentContainerStyle={styles.container}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${(index / queue.length) * 100}%` }]} />
        </View>
        <View style={styles.metaRow}>
          {note.subjects ? <Chip label={note.subjects.name} selected color={note.subjects.color} /> : null}
          {note.title ? <Text style={styles.noteTitle}>{note.title}</Text> : null}
        </View>
        {note.source ? <Text style={styles.sub}>{note.source}</Text> : null}

        {problemImages.length === 0 ? <Text style={styles.sub}>문제 사진이 없어요.</Text> : null}
        {problemImages.map((img) => (
          <Pressable key={img.id} onPress={() => setZoom(urls[img.storage_path] ?? null)}>
            <Image source={{ uri: urls[img.storage_path] }} style={styles.image} contentFit="contain" transition={150} />
          </Pressable>
        ))}

        <Text style={styles.sub}>다시 풀어 본 다음 정답을 확인하세요.</Text>

        <View style={styles.card}>
          <View style={styles.rowLine}>
            <Text style={styles.rowLabel}>정답</Text>
            {showAnswer ? (
              <Text style={styles.rowValue}>{note.correct_answer || '—'}</Text>
            ) : (
              <Pressable onPress={() => setShowAnswer(true)} style={styles.reveal}>
                <Text style={styles.revealText}>눌러서 정답 보기</Text>
              </Pressable>
            )}
          </View>
          {showAnswer ? (
            <View style={styles.rowLine}>
              <Text style={styles.rowLabel}>전에 쓴 답</Text>
              <Text style={styles.rowValue}>{note.my_answer || '—'}</Text>
            </View>
          ) : null}
        </View>

        {showSolution ? (
          <View style={{ gap: 8 }}>
            {reasonLabels.length > 0 ? (
              <View style={styles.metaRow}>
                <Text style={styles.heading}>전에 틀린 이유</Text>
                {reasonLabels.map((r) => (
                  <Chip key={r} label={r} />
                ))}
              </View>
            ) : null}
            <Text style={styles.heading}>풀이과정</Text>
            {note.solution_text ? <Text style={styles.solution}>{note.solution_text}</Text> : null}
            {solutionImages.map((img) => (
              <Pressable key={img.id} onPress={() => setZoom(urls[img.storage_path] ?? null)}>
                <Image source={{ uri: urls[img.storage_path] }} style={styles.image} contentFit="contain" transition={150} />
              </Pressable>
            ))}
            {!note.solution_text && solutionImages.length === 0 ? <Text style={styles.sub}>저장한 풀이가 없어요.</Text> : null}
          </View>
        ) : (
          <Button title="내 풀이과정 보기" variant="outline" onPress={() => setShowSolution(true)} />
        )}

        <Message text={error} />
        <View style={styles.answerRow}>
          <Button title="❌ 또 틀렸어요" variant="outline" onPress={() => answer('wrong')} loading={busy} style={styles.answerBtn} />
          <Button title="⭕ 맞았어요" onPress={() => answer('correct')} loading={busy} style={styles.answerBtn} />
        </View>
        <Text style={[styles.sub, { textAlign: 'center' }]}>
          맞으면 다음 간격(1·3·7·14·30일)으로, 또 틀리면 내일 다시 보여 드려요.
        </Text>
      </ScrollView>

      <Modal visible={zoom !== null} animationType="fade" onRequestClose={() => setZoom(null)} supportedOrientations={['portrait', 'landscape']}>
        <Pressable style={styles.zoomBg} onPress={() => setZoom(null)}>
          {zoom ? <Image source={{ uri: zoom }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
          <Text style={styles.zoomClose}>닫기 ✕</Text>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  progressBar: { height: 6, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: colors.primary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  noteTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  bigTitle: { fontSize: 26, fontWeight: '800', color: colors.text, marginTop: 12 },
  summary: { fontSize: 20, fontWeight: '700', color: colors.text },
  sub: { fontSize: 15, color: colors.sub },
  image: { width: '100%', height: 420, borderRadius: 12, backgroundColor: '#e2e8f0' },
  card: { padding: 18, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 12 },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowLabel: { width: 90, fontSize: 15, color: colors.sub, fontWeight: '600' },
  rowValue: { flex: 1, fontSize: 18, color: colors.text, fontWeight: '600' },
  reveal: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e2e8f0' },
  revealText: { color: '#334155', fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 18, fontWeight: '800', color: colors.text },
  solution: { fontSize: 17, lineHeight: 26, color: colors.text },
  answerRow: { flexDirection: 'row', gap: 12 },
  answerBtn: { flex: 1 },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  zoomBg: { flex: 1, backgroundColor: '#000' },
  zoomClose: { position: 'absolute', top: 50, right: 24, color: '#fff', fontSize: 18, fontWeight: '700' },
});
