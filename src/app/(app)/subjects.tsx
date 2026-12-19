import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';

import { ListEditor } from '../../components/ListEditor';
import { colors, Message } from '../../components/ui';
import { confirmAsync } from '../../lib/confirm';
import {
  addSubject,
  countNotes,
  dbErrorMessage,

  listSubjects,
  moveItem,
  saveOrder,
  SUBJECT_COLORS,
  updateSubject,
} from '../../lib/db';
import { deleteSubjectWithFiles } from '../../lib/notes';
import { useFocusData } from '../../lib/useAsync';

export default function SubjectsScreen() {
  const { data: subjects, setData, error: loadError, loading, reload } = useFocusData(listSubjects);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(dbErrorMessage(e));
    } finally {
      setBusy(false);
      reload();
    }
  }

  if (!subjects) {
    return loading ? (
      <ActivityIndicator style={{ marginTop: 40 }} />
    ) : (
      <Message text={loadError ? dbErrorMessage(loadError) : null} />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.help}>색 동그라미를 누르면 카드 색을 바꿀 수 있어요.</Text>
      <Message text={error} />
      <ListEditor
        items={subjects}
        busy={busy}
        addPlaceholder="새 과목 이름 (예: 한국사)"
        emptyText="과목이 없어요. 아래에서 추가해 주세요."
        onAdd={(name) =>
          run(() => addSubject(name, SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length], subjects.length))
        }
        onRename={(id, name) => run(() => updateSubject(id, { name }))}
        onColor={(id, color) => run(() => updateSubject(id, { color }))}
        onMove={(index, delta) => {
          const next = moveItem(subjects, index, delta);
          setData(next); // 화면은 바로 바꾸고 서버에 저장
          return run(() => saveOrder('subjects', next.map((s) => s.id)));
        }}
        onDelete={async (item) => {
          let count = 0;
          try {
            count = await countNotes(item.id);
          } catch {
            /* 개수를 못 세도 삭제 확인은 진행 */
          }
          const warn =
            count > 0
              ? `이 과목의 오답 ${count}개와 단원이 모두 함께 지워져요. 되돌릴 수 없어요.`
              : '이 과목의 단원도 함께 지워져요.';
          if (await confirmAsync(`'${item.name}' 과목을 삭제할까요?`, warn)) {
            await run(() => deleteSubjectWithFiles(item.id));
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  help: { color: colors.sub, fontSize: 15 },
});
