import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { DraftImage } from '../lib/notes';
import { colors } from './ui';

/** 작성 화면의 사진 줄: 미리보기, 순서 바꾸기(←→), 빼기(✕), 추가 버튼 */
export function ImageDraftList({
  items,
  onChange,
  onAdd,
  busy,
  addLabels,
  big,
}: {
  /** 추가 버튼을 크게 (손글씨 풀이처럼 주로 쓰는 칸) */
  big?: boolean;
  /** 추가 버튼 글자. 하나만 주면 그 버튼 하나만 보입니다. */
  addLabels?: string[];
  items: DraftImage[];
  onChange: (next: DraftImage[]) => void;
  onAdd: (source: 'camera' | 'library') => void;
  busy?: boolean;
}) {
  function move(index: number, delta: -1 | 1) {
    const to = index + delta;
    if (to < 0 || to >= items.length) return;
    const next = items.slice();
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
  }

  return (
    <View style={{ gap: 10 }}>
      {items.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator={false}>
          {items.map((item, index) => {
            const uri = item.type === 'new' ? item.picked.uri : item.url;
            return (
              <View key={item.key} style={styles.thumbWrap}>
                {uri ? <Image source={{ uri }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
                <View style={styles.tools}>
                  <SmallButton label="←" a11y="앞으로" onPress={() => move(index, -1)} disabled={index === 0} />
                  <SmallButton label="✕" a11y="사진 빼기" onPress={() => onChange(items.filter((_, i) => i !== index))} />
                  <SmallButton
                    label="→"
                    a11y="뒤로"
                    onPress={() => move(index, 1)}
                    disabled={index === items.length - 1}
                  />
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
      <View style={styles.addRow}>
        {addLabels ? (
          <AddButton label={addLabels[0]} onPress={() => onAdd('camera')} disabled={busy} big={big} />
        ) : (
          <>
            <AddButton label="📷 카메라로 찍기" onPress={() => onAdd('camera')} disabled={busy} />
            <AddButton label="🖼️ 앨범에서 고르기" onPress={() => onAdd('library')} disabled={busy} />
          </>
        )}
      </View>
    </View>
  );
}

function SmallButton({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [styles.small, (pressed || disabled) && { opacity: 0.35 }]}
    >
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

function AddButton({ label, onPress, disabled, big }: { label: string; onPress: () => void; disabled?: boolean; big?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.add, big && styles.addBig, (pressed || disabled) && { opacity: 0.6 }]}
    >
      <Text style={[styles.addText, big && styles.addBigText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { gap: 12 },
  thumbWrap: { width: 150, gap: 6 },
  thumb: { width: 150, height: 150, borderRadius: 12, backgroundColor: '#e2e8f0' },
  tools: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#e2e8f0' },
  smallText: { fontSize: 15, fontWeight: '700', color: '#334155' },
  addRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  add: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: '#eff6ff',
  },
  addBig: { flexGrow: 1, minHeight: 140, alignItems: 'center', justifyContent: 'center' },
  addBigText: { fontSize: 19, fontWeight: '700' },
  addText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
});
