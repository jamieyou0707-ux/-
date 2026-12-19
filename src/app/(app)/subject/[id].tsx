import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ListEditor } from '../../../components/ListEditor';
import { colors, Message } from '../../../components/ui';
import { confirmAsync } from '../../../lib/confirm';
import {
  addUnit,
  dbErrorMessage,
  deleteUnit,
  getSubject,
  listUnits,
  moveItem,
  renameUnit,
  saveOrder,
} from '../../../lib/db';
import { useFocusData } from '../../../lib/useAsync';

export default function SubjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(async () => {
    const [subject, units] = await Promise.all([getSubject(id), listUnits(id)]);
    return { subject, units };
  }, [id]);
  const { data, setData, error: loadError, loading, reload } = useFocusData(load);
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

  if (!data) {
    return loading ? (
      <ActivityIndicator style={{ marginTop: 40 }} />
    ) : (
      <Message text={loadError ? dbErrorMessage(loadError) : null} />
    );
  }

  const { subject, units } = data;

  return (
    <>
      <Stack.Screen options={{ title: subject.name }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={[styles.banner, { backgroundColor: subject.color }]} />
        <Text style={styles.heading}>단원</Text>
        <Message text={error} />
        <ListEditor
          items={units}
          busy={busy}
          addPlaceholder="새 단원 이름 (예: 수열)"
          emptyText="아직 단원이 없어요. 교과서 목차대로 단원을 추가해 보세요."
          onAdd={(name) => run(() => addUnit(subject.id, name, units.length))}
          onRename={(unitId, name) => run(() => renameUnit(unitId, name))}
          onMove={(index, delta) => {
            const next = moveItem(units, index, delta);
            setData({ subject, units: next });
            return run(() => saveOrder('units', next.map((u) => u.id)));
          }}
          onDelete={async (item) => {
            if (await confirmAsync(`'${item.name}' 단원을 삭제할까요?`, '이 단원의 오답은 지워지지 않고 "단원 없음"으로 남아요.')) {
              await run(() => deleteUnit(item.id));
            }
          }}
        />

        <Text style={[styles.heading, { marginTop: 24 }]}>오답</Text>
        <Text style={styles.placeholder}>오답 작성과 목록은 다음 단계에서 여기에 들어와요.</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  banner: { height: 6, borderRadius: 3 },
  heading: { fontSize: 22, fontWeight: '800', color: colors.text },
  placeholder: { color: colors.sub, fontSize: 15 },
});
