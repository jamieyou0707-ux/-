import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SUBJECT_COLORS } from '../lib/db';
import { colors } from './ui';

export type EditableItem = { id: string; name: string; color?: string };

type Props = {
  items: EditableItem[];
  addPlaceholder: string;
  emptyText: string;
  busy?: boolean;
  onAdd: (name: string) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (item: EditableItem) => Promise<void>;
  onMove: (index: number, delta: -1 | 1) => Promise<void>;
  onColor?: (id: string, color: string) => Promise<void>;
};

/** 이름 바꾸기·순서 바꾸기·삭제·추가가 되는 목록 (과목, 단원 공용) */
export function ListEditor({ items, addPlaceholder, emptyText, busy, onAdd, onRename, onDelete, onMove, onColor }: Props) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [paletteId, setPaletteId] = useState<string | null>(null);

  async function submitAdd() {
    const name = newName.trim();
    if (!name) return;
    await onAdd(name);
    setNewName('');
  }

  async function submitRename(id: string) {
    const name = editName.trim();
    setEditingId(null);
    const original = items.find((i) => i.id === id)?.name;
    if (name && name !== original) await onRename(id, name);
  }

  return (
    <View style={styles.wrap}>
      {items.length === 0 ? <Text style={styles.empty}>{emptyText}</Text> : null}
      {items.map((item, index) => (
        <View key={item.id}>
          <View style={styles.row}>
            {onColor ? (
              <Pressable
                accessibilityLabel="색 바꾸기"
                hitSlop={8}
                onPress={() => setPaletteId(paletteId === item.id ? null : item.id)}
                style={[styles.dot, { backgroundColor: item.color }]}
              />
            ) : null}
            {editingId === item.id ? (
              <TextInput
                style={[styles.name, styles.nameInput]}
                value={editName}
                onChangeText={setEditName}
                autoFocus
                maxLength={50}
                returnKeyType="done"
                onSubmitEditing={() => submitRename(item.id)}
                onBlur={() => submitRename(item.id)}
              />
            ) : (
              <Pressable
                style={styles.namePress}
                onPress={() => {
                  setEditingId(item.id);
                  setEditName(item.name);
                }}
                accessibilityHint="눌러서 이름 바꾸기"
              >
                <Text style={styles.name}>{item.name}</Text>
              </Pressable>
            )}
            <IconButton label="▲" a11y="위로" disabled={busy || index === 0} onPress={() => onMove(index, -1)} />
            <IconButton
              label="▼"
              a11y="아래로"
              disabled={busy || index === items.length - 1}
              onPress={() => onMove(index, 1)}
            />
            <IconButton label="삭제" a11y="삭제" danger disabled={busy} onPress={() => onDelete(item)} />
          </View>
          {onColor && paletteId === item.id ? (
            <View style={styles.palette}>
              {SUBJECT_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityLabel={`색 ${c}`}
                  onPress={async () => {
                    setPaletteId(null);
                    if (c !== item.color) await onColor(item.id, c);
                  }}
                  style={[styles.swatch, { backgroundColor: c }, c === item.color && styles.swatchOn]}
                />
              ))}
            </View>
          ) : null}
        </View>
      ))}
      <View style={styles.addRow}>
        <TextInput
          style={styles.addInput}
          value={newName}
          onChangeText={setNewName}
          placeholder={addPlaceholder}
          placeholderTextColor="#94a3b8"
          maxLength={50}
          returnKeyType="done"
          onSubmitEditing={submitAdd}
        />
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.addButton, (pressed || !newName.trim() || busy) && { opacity: 0.5 }]}
          disabled={!newName.trim() || busy}
          onPress={submitAdd}
        >
          <Text style={styles.addButtonText}>추가</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>이름을 누르면 바꿀 수 있어요.</Text>
    </View>
  );
}

function IconButton({
  label,
  a11y,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [styles.icon, (pressed || disabled) && { opacity: 0.35 }]}
    >
      <Text style={[styles.iconText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  empty: { color: colors.sub, fontSize: 15, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dot: { width: 22, height: 22, borderRadius: 11, marginRight: 4 },
  namePress: { flex: 1, paddingVertical: 6 },
  name: { fontSize: 17, color: colors.text },
  nameInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  icon: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  iconText: { fontSize: 15, fontWeight: '600', color: '#334155' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 12 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  swatchOn: { borderWidth: 3, borderColor: colors.text },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 17,
    color: colors.text,
    backgroundColor: '#fff',
  },
  addButton: { paddingHorizontal: 20, justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primary },
  addButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  hint: { color: '#94a3b8', fontSize: 13 },
});
