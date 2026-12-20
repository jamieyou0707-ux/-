import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Chip } from '../../../components/Chip';
import { Button, colors, Message } from '../../../components/ui';
import { ZoomableView } from '../../../components/Zoom';
import { confirmAsync } from '../../../lib/confirm';
import { formatDay, relativeDay } from '../../../lib/dates';
import { dbErrorMessage, getNote, getSubject, listUnits, OTHER_REASON, setMastered } from '../../../lib/db';
import { signedUrls } from '../../../lib/images';
import { deleteNote } from '../../../lib/notes';
import { useFocusData } from '../../../lib/useAsync';

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(async () => {
    const note = await getNote(id);
    const [subject, units, urls] = await Promise.all([
      getSubject(note.subject_id),
      listUnits(note.subject_id),
      signedUrls(note.note_images.map((i) => i.storage_path)),
    ]);
    return { note, subject, unit: units.find((u) => u.id === note.unit_id) ?? null, urls };
  }, [id]);
  const { data, setData, error: loadError, loading } = useFocusData(load);
  const [showAnswer, setShowAnswer] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const windowSize = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : <Message text={loadError ? dbErrorMessage(loadError) : null} />;
  }
  const { note, subject, unit, urls } = data;
  const problemImages = note.note_images.filter((i) => i.kind === 'problem');
  const handwritingImages = note.note_images.filter((i) => i.kind === 'handwriting');
  const solutionImages = note.note_images.filter((i) => i.kind === 'solution');

  async function toggleMastered() {
    setBusy(true);
    setError(null);
    try {
      const patch = await setMastered(note.id, !note.mastered);
      setData({ ...data!, note: { ...note, ...patch } });
    } catch (e) {
      setError(dbErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await confirmAsync('이 오답을 삭제할까요?', '사진과 풀이가 모두 지워지고 되돌릴 수 없어요.'))) return;
    setBusy(true);
    try {
      await deleteNote(note);
      router.back();
    } catch (e) {
      setError(dbErrorMessage(e));
      setBusy(false);
    }
  }

  const reasonLabels = note.reasons.map((r) => (r === OTHER_REASON && note.reason_other ? `기타: ${note.reason_other}` : r));

  return (
    <>
      <Stack.Screen
        options={{
          title: note.title || subject.name,
          headerRight: () => (
            <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/note/edit/[id]', params: { id: note.id } })}>
              <Text style={styles.headerLink}>수정</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.metaRow}>
          <Chip label={subject.name} selected color={subject.color} />
          {unit ? <Chip label={unit.name} /> : null}
          {note.mastered ? <Chip label="✓ 완료" selected color={colors.success} /> : null}
        </View>
        {note.source ? <Text style={styles.source}>{note.source}</Text> : null}
        {!note.mastered && note.next_review_at ? (
          <Text style={styles.source}>
            다음 복습: {formatDay(note.next_review_at)} · {relativeDay(note.next_review_at)} ({note.review_stage + 1}/5단계)
          </Text>
        ) : null}

        {problemImages.map((img) => (
          <Pressable key={img.id} onPress={() => setZoom(urls[img.storage_path] ?? null)}>
            <Image source={{ uri: urls[img.storage_path] }} style={styles.image} contentFit="contain" transition={150} />
          </Pressable>
        ))}

        <View style={styles.card}>
          <Row label="내가 쓴 답" value={note.my_answer || '—'} />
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
        </View>

        {reasonLabels.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.heading}>틀린 이유</Text>
            <View style={styles.metaRow}>
              {reasonLabels.map((r) => (
                <Chip key={r} label={r} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={styles.heading}>풀이과정</Text>
          {handwritingImages.map((img) => (
            <Pressable key={img.id} onPress={() => setZoom(urls[img.storage_path] ?? null)}>
              <Image source={{ uri: urls[img.storage_path] }} style={styles.image} contentFit="contain" transition={150} />
            </Pressable>
          ))}
          {note.solution_text ? <Text style={styles.solution}>{note.solution_text}</Text> : null}
          {!note.solution_text && handwritingImages.length === 0 && solutionImages.length === 0 ? (
            <Text style={styles.empty}>아직 풀이를 쓰지 않았어요.</Text>
          ) : null}
          {solutionImages.map((img) => (
            <Pressable key={img.id} onPress={() => setZoom(urls[img.storage_path] ?? null)}>
              <Image source={{ uri: urls[img.storage_path] }} style={styles.image} contentFit="contain" transition={150} />
            </Pressable>
          ))}
        </View>

        <Message text={error} />
        <Button
          title={note.mastered ? '다시 복습할래요' : '완벽히 알아요 ✓'}
          variant={note.mastered ? 'outline' : 'primary'}
          onPress={toggleMastered}
          loading={busy}
        />
        <Pressable onPress={remove} disabled={busy} style={{ alignSelf: 'center', padding: 12 }}>
          <Text style={{ color: colors.danger, fontSize: 16, fontWeight: '600' }}>오답 삭제</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={zoom !== null} animationType="fade" onRequestClose={() => setZoom(null)} supportedOrientations={['portrait', 'landscape']}>
        <GestureHandlerRootView style={styles.zoomBg}>
          {zoom ? (
            <ZoomableView style={StyleSheet.absoluteFill} controlsStyle={{ bottom: 32, right: 24 }}>
              <View style={{ height: windowSize.height }}>
                <Image source={{ uri: zoom }} style={StyleSheet.absoluteFill} contentFit="contain" />
              </View>
            </ZoomableView>
          ) : null}
          <Pressable onPress={() => setZoom(null)} style={styles.zoomCloseBtn} hitSlop={8}>
            <Text style={styles.zoomClose}>닫기 ✕</Text>
          </Pressable>
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.rowLine}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 18, maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  headerLink: { color: colors.primary, fontSize: 17, fontWeight: '600', paddingHorizontal: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  source: { fontSize: 15, color: colors.sub },
  image: { width: '100%', height: 420, borderRadius: 12, backgroundColor: '#e2e8f0' },
  card: { padding: 18, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 12 },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowLabel: { width: 90, fontSize: 15, color: colors.sub, fontWeight: '600' },
  rowValue: { flex: 1, fontSize: 18, color: colors.text, fontWeight: '600' },
  reveal: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e2e8f0' },
  revealText: { color: '#334155', fontSize: 15, fontWeight: '600' },
  heading: { fontSize: 18, fontWeight: '800', color: colors.text },
  solution: { fontSize: 17, lineHeight: 26, color: colors.text },
  empty: { fontSize: 15, color: colors.sub },
  zoomBg: { flex: 1, backgroundColor: '#000' },
  zoomCloseBtn: { position: 'absolute', top: 44, right: 16, padding: 8, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' },
  zoomClose: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
