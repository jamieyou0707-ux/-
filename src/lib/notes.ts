import {
  addNoteImages,
  createNote,
  deleteNoteImages,
  deleteNoteRow,
  deleteSubject,
  type ImageKind,
  type Note,
  type NoteFields,
  type NoteImage,
  updateImageOrder,
  updateNote,
} from './db';
import { removeFiles, uploadImage, type PickedImage } from './images';
import { supabase } from './supabase';

/** 작성 화면에서 다루는 사진: 이미 저장된 것 또는 새로 고른 것 */
export type DraftImage =
  | { type: 'existing'; key: string; image: NoteImage; url?: string }
  | { type: 'new'; key: string; picked: PickedImage };

export async function saveNote(opts: {
  userId: string;
  noteId?: string;
  fields: NoteFields;
  images: Record<Exclude<ImageKind, 'handwriting'>, DraftImage[]>;
  removed: NoteImage[];
  onProgress?: (text: string) => void;
}): Promise<string> {
  const { userId, fields, images, removed, onProgress } = opts;
  onProgress?.('저장하는 중…');
  let noteId = opts.noteId;
  if (noteId) await updateNote(noteId, fields);
  else noteId = await createNote(fields);

  const total = images.problem.filter((i) => i.type === 'new').length + images.solution.filter((i) => i.type === 'new').length;
  let done = 0;
  const newRows: { kind: ImageKind; storage_path: string; sort_order: number }[] = [];
  const orderRows: { id: string; sort_order: number }[] = [];

  for (const kind of ['problem', 'solution'] as const) {
    for (const [index, item] of images[kind].entries()) {
      if (item.type === 'new') {
        onProgress?.(`사진 올리는 중… (${done + 1}/${total})`);
        const path = await uploadImage(userId, noteId, item.picked);
        newRows.push({ kind, storage_path: path, sort_order: index });
        done += 1;
      } else if (item.image.sort_order !== index) {
        orderRows.push({ id: item.image.id, sort_order: index });
      }
    }
  }
  await addNoteImages(noteId, newRows);
  await updateImageOrder(orderRows);

  if (removed.length > 0) {
    await deleteNoteImages(removed.map((r) => r.id));
    await removeFiles(removed.map((r) => r.storage_path)).catch(() => {
      /* 파일 정리는 실패해도 오답 저장은 끝난 것으로 봅니다 */
    });
  }
  return noteId;
}

export async function deleteNote(note: Note) {
  await deleteNoteRow(note.id);
  await removeFiles(note.note_images.map((i) => i.storage_path)).catch(() => {});
}

/** 과목을 지울 때 그 과목 오답들의 사진 파일도 함께 지웁니다. */
export async function deleteSubjectWithFiles(subjectId: string) {
  const { data } = await supabase
    .from('note_images')
    .select('storage_path, notes!inner(subject_id)')
    .eq('notes.subject_id', subjectId);
  await deleteSubject(subjectId);
  const paths = (data ?? []).map((r: { storage_path: string }) => r.storage_path);
  await removeFiles(paths).catch(() => {});
}
