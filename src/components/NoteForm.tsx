import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { addUnit, dbErrorMessage, listUnits, OTHER_REASON, REASONS, type NoteFields, type NoteImage, type Unit } from '../lib/db';
import { pickImages } from '../lib/images';
import type { DraftImage } from '../lib/notes';
import { Chip } from './Chip';
import { HandwritingSheet } from './HandwritingSheet';
import { ImageDraftList } from './ImageDraftList';
import { Button, colors, Message } from './ui';

export type NoteFormValue = {
  fields: NoteFields;
  images: { problem: DraftImage[]; solution: DraftImage[]; handwriting: DraftImage[] };
  removed: NoteImage[];
};

let keySeq = 0;
const newKey = () => `k${++keySeq}`;

export function NoteForm({
  initial,
  units: initialUnits,
  subjectColor,
  saving,
  progress,
  error,
  onSubmit,
}: {
  initial: NoteFormValue;
  units: Unit[];
  subjectColor: string;
  saving: boolean;
  progress: string | null;
  error: string | null;
  onSubmit: (value: NoteFormValue) => void;
}) {
  const [fields, setFields] = useState(initial.fields);
  const [images, setImages] = useState(initial.images);
  const [removed, setRemoved] = useState<NoteImage[]>(initial.removed);
  const [units, setUnits] = useState(initialUnits);
  const [newUnit, setNewUnit] = useState('');
  const [addingUnit, setAddingUnit] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  // 풀이는 손글씨가 기본. 글 풀이는 필요할 때 펼쳐요. (이미 쓴 글이 있으면 처음부터 보임)
  const [showText, setShowText] = useState(initial.fields.solution_text.trim().length > 0);

  const set = <K extends keyof NoteFields>(key: K, value: NoteFields[K]) => setFields((f) => ({ ...f, [key]: value }));

  function changeImages(kind: 'problem' | 'solution' | 'handwriting', next: DraftImage[]) {
    // 빠진 기존 사진은 저장할 때 지우도록 모아 둡니다.
    const gone = images[kind].filter((i) => i.type === 'existing' && !next.some((n) => n.key === i.key));
    setRemoved((r) => [...r, ...gone.flatMap((g) => (g.type === 'existing' ? [g.image] : []))]);
    setImages((all) => ({ ...all, [kind]: next }));
  }

  async function add(kind: 'problem' | 'solution', source: 'camera' | 'library') {
    setLocalError(null);
    try {
      const picked = await pickImages(source);
      if (picked.length === 0) return;
      setImages((all) => ({
        ...all,
        [kind]: [...all[kind], ...picked.map((p) => ({ type: 'new' as const, key: newKey(), picked: p }))],
      }));
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : String(e));
    }
  }

  function toggleReason(reason: string) {
    const has = fields.reasons.includes(reason);
    set('reasons', has ? fields.reasons.filter((r) => r !== reason) : [...fields.reasons, reason]);
  }

  async function createUnit() {
    const name = newUnit.trim();
    if (!name) return;
    setAddingUnit(true);
    setLocalError(null);
    try {
      await addUnit(fields.subject_id, name, units.length);
      const fresh = await listUnits(fields.subject_id);
      setUnits(fresh);
      const created = fresh.find((u) => u.name === name);
      if (created) set('unit_id', created.id);
      setNewUnit('');
    } catch (e) {
      setLocalError(dbErrorMessage(e));
    } finally {
      setAddingUnit(false);
    }
  }

  function submit() {
    setLocalError(null);
    if (images.problem.length === 0 && images.handwriting.length === 0 && !fields.title.trim() && !fields.solution_text.trim()) {
      setLocalError('문제 사진이나 제목, 풀이 중 하나는 넣어 주세요.');
      return;
    }
    const otherOn = fields.reasons.includes(OTHER_REASON);
    onSubmit({
      fields: { ...fields, reason_other: otherOn ? fields.reason_other.trim() : '' },
      images,
      removed,
    });
  }

  const otherOn = fields.reasons.includes(OTHER_REASON);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Section title="문제 사진">
          <ImageDraftList
            items={images.problem}
            onChange={(next) => changeImages('problem', next)}
            onAdd={(source) => add('problem', source)}
            busy={saving}
          />
        </Section>

        <Section title="단원">
          <View style={styles.chips}>
            <Chip label="단원 없음" selected={fields.unit_id === null} onPress={() => set('unit_id', null)} color={subjectColor} />
            {units.map((u) => (
              <Chip key={u.id} label={u.name} selected={fields.unit_id === u.id} onPress={() => set('unit_id', u.id)} color={subjectColor} />
            ))}
          </View>
          <View style={styles.inline}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={newUnit}
              onChangeText={setNewUnit}
              placeholder="새 단원 바로 추가"
              placeholderTextColor="#94a3b8"
              maxLength={50}
              onSubmitEditing={createUnit}
            />
            <Button title="추가" variant="outline" onPress={createUnit} loading={addingUnit} disabled={!newUnit.trim()} style={{ marginTop: 0, paddingHorizontal: 20 }} />
          </View>
        </Section>

        <Section title="제목과 출처">
          <TextInput
            style={styles.input}
            value={fields.title}
            onChangeText={(v) => set('title', v)}
            placeholder="제목 (예: 등비수열 합 응용)"
            placeholderTextColor="#94a3b8"
            maxLength={100}
          />
          <TextInput
            style={styles.input}
            value={fields.source}
            onChangeText={(v) => set('source', v)}
            placeholder="출처 (예: 2025 6월 모평 21번)"
            placeholderTextColor="#94a3b8"
            maxLength={100}
          />
        </Section>

        <Section title="답">
          <View style={styles.inline}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={fields.my_answer}
              onChangeText={(v) => set('my_answer', v)}
              placeholder="내가 쓴 답"
              placeholderTextColor="#94a3b8"
              maxLength={100}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={fields.correct_answer}
              onChangeText={(v) => set('correct_answer', v)}
              placeholder="정답"
              placeholderTextColor="#94a3b8"
              maxLength={100}
            />
          </View>
        </Section>

        <Section title="틀린 이유">
          <View style={styles.chips}>
            {REASONS.map((r) => (
              <Chip key={r} label={r} selected={fields.reasons.includes(r)} onPress={() => toggleReason(r)} />
            ))}
          </View>
          {otherOn ? (
            <TextInput
              style={styles.input}
              value={fields.reason_other}
              onChangeText={(v) => set('reason_other', v)}
              placeholder="틀린 이유를 직접 써 주세요"
              placeholderTextColor="#94a3b8"
              maxLength={200}
            />
          ) : null}
        </Section>

        <Section title="풀이과정">
          <ImageDraftList
            items={images.handwriting}
            onChange={(next) => changeImages('handwriting', next)}
            onAdd={() => setDrawing(true)}
            addLabels={[images.handwriting.length > 0 ? '✏️ 손글씨 한 장 더 쓰기' : '✏️ 애플펜슬로 풀이 쓰기']}
            busy={saving}
            big={images.handwriting.length === 0}
          />
          {showText ? (
            <>
              <Text style={styles.sub}>글로 쓴 풀이</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={fields.solution_text}
                onChangeText={(v) => set('solution_text', v)}
                placeholder="손글씨에 덧붙일 설명, 어디서 틀렸는지 등을 적어 보세요."
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                autoFocus={!fields.solution_text}
              />
            </>
          ) : (
            <Pressable onPress={() => setShowText(true)} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
              <Text style={styles.link}>＋ 텍스트 추가</Text>
            </Pressable>
          )}
          <Text style={styles.sub}>풀이·해설 사진</Text>
          <ImageDraftList
            items={images.solution}
            onChange={(next) => changeImages('solution', next)}
            onAdd={(source) => add('solution', source)}
            busy={saving}
          />
        </Section>

        <Message text={localError ?? error} />
        {progress ? <Message text={progress} tone="info" /> : null}
        <Button title="저장하기" onPress={submit} loading={saving} />
      </ScrollView>
      {drawing ? (
        <HandwritingSheet
          visible
          problems={images.problem.flatMap((d) =>
            d.type === 'new'
              ? [{ key: d.key, uri: d.picked.uri, width: d.picked.width, height: d.picked.height }]
              : d.url
                ? [{ key: d.key, uri: d.url }]
                : [],
          )}
          onCancel={() => setDrawing(false)}
          onDone={(result) => {
            setDrawing(false);
            setImages((all) => ({
              ...all,
              handwriting: [...all.handwriting, { type: 'new' as const, key: newKey(), picked: result }],
            }));
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function draftFromExisting(images: NoteImage[], urls: Record<string, string>, kind: 'problem' | 'solution' | 'handwriting'): DraftImage[] {
  return images
    .filter((i) => i.kind === kind)
    .map((image) => ({ type: 'existing' as const, key: image.id, image, url: urls[image.storage_path] }));
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 22, maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, fontWeight: '600', color: '#334155', marginTop: 4 },
  link: { fontSize: 16, fontWeight: '700', color: colors.primary, paddingVertical: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inline: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
    backgroundColor: '#fff',
  },
  multiline: { minHeight: 180 },
});
