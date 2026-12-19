import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { draftFromExisting, NoteForm, type NoteFormValue } from '../../../../components/NoteForm';
import { Message } from '../../../../components/ui';
import { useAuth } from '../../../../lib/auth';
import { dbErrorMessage, getNote, getSubject, listUnits, type Subject, type Unit } from '../../../../lib/db';
import { signedUrls } from '../../../../lib/images';
import { saveNote } from '../../../../lib/notes';

export default function EditNoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [state, setState] = useState<{ initial: NoteFormValue; subject: Subject; units: Unit[] } | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const note = await getNote(id);
        const [subject, units, urls] = await Promise.all([
          getSubject(note.subject_id),
          listUnits(note.subject_id),
          signedUrls(note.note_images.map((i) => i.storage_path)),
        ]);
        const { id: _id, mastered: _m, created_at: _c, updated_at: _u, note_images, ...fields } = note;
        setState({
          subject,
          units,
          initial: {
            fields,
            images: {
              problem: draftFromExisting(note_images, urls, 'problem'),
              solution: draftFromExisting(note_images, urls, 'solution'),
              handwriting: draftFromExisting(note_images, urls, 'handwriting'),
            },
            removed: [],
          },
        });
      } catch (e) {
        setLoadError(e);
      }
    })();
  }, [id]);

  async function submit(value: NoteFormValue) {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      await saveNote({ userId: session.user.id, noteId: id, ...value, onProgress: setProgress });
      router.back();
    } catch (e) {
      setError(dbErrorMessage(e));
    } finally {
      setSaving(false);
      setProgress(null);
    }
  }

  if (!state) {
    return loadError ? <Message text={dbErrorMessage(loadError)} /> : <ActivityIndicator style={{ marginTop: 40 }} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: '오답 수정' }} />
      <NoteForm
        initial={state.initial}
        units={state.units}
        subjectColor={state.subject.color}
        saving={saving}
        progress={progress}
        error={error}
        onSubmit={submit}
      />
    </>
  );
}
