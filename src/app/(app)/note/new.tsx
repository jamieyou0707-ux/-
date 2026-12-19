import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { NoteForm, type NoteFormValue } from '../../../components/NoteForm';
import { Message } from '../../../components/ui';
import { useAuth } from '../../../lib/auth';
import { dbErrorMessage, getSubject, listUnits } from '../../../lib/db';
import { saveNote } from '../../../lib/notes';
import { useFocusData } from '../../../lib/useAsync';

export default function NewNoteScreen() {
  const { subjectId } = useLocalSearchParams<{ subjectId: string }>();
  const { session } = useAuth();
  const load = useCallback(async () => {
    const [subject, units] = await Promise.all([getSubject(subjectId), listUnits(subjectId)]);
    return { subject, units };
  }, [subjectId]);
  // 작성 중에 다시 불러오면 입력이 지워지므로 처음 한 번만 씁니다.
  const { data, error: loadError, loading } = useFocusData(load);
  const [initial] = useState<NoteFormValue>(() => ({
    fields: {
      subject_id: subjectId,
      unit_id: null,
      title: '',
      source: '',
      solution_text: '',
      my_answer: '',
      correct_answer: '',
      reasons: [],
      reason_other: '',
    },
    images: { problem: [], solution: [], handwriting: [] },
    removed: [],
  }));
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(value: NoteFormValue) {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const id = await saveNote({ userId: session.user.id, ...value, onProgress: setProgress });
      router.replace({ pathname: '/note/[id]', params: { id } });
    } catch (e) {
      setError(dbErrorMessage(e));
    } finally {
      setSaving(false);
      setProgress(null);
    }
  }

  if (!data) {
    return loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : <Message text={loadError ? dbErrorMessage(loadError) : null} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: `${data.subject.name} 오답 추가` }} />
      <NoteForm
        initial={initial}
        units={data.units}
        subjectColor={data.subject.color}
        saving={saving}
        progress={progress}
        error={error}
        onSubmit={submit}
      />
    </>
  );
}
