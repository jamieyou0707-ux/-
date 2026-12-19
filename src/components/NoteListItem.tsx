import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Note } from '../lib/db';
import { colors } from './ui';

/** 오답 목록 한 줄 (썸네일, 제목, 출처, 단원·틀린 이유, 날짜) */
export function NoteListItem({
  note: n,
  thumbUrl,
  unitName,
  subject,
}: {
  note: Note;
  thumbUrl?: string;
  unitName?: string;
  subject?: { name: string; color: string } | null;
}) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })}
      style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
    >
      {thumbUrl ? (
        <Image source={{ uri: thumbUrl }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, styles.noThumb]}>
          <Text style={styles.noThumbText}>사진 없음</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {subject ? (
            <Text style={[styles.subject, { backgroundColor: subject.color }]} numberOfLines={1}>
              {subject.name}
            </Text>
          ) : null}
          <Text style={[styles.itemTitle, { flex: 1 }]} numberOfLines={1}>
            {n.title || n.source || '제목 없음'}
          </Text>
        </View>
        {n.title && n.source ? (
          <Text style={styles.itemSub} numberOfLines={1}>
            {n.source}
          </Text>
        ) : null}
        <Text style={styles.itemSub} numberOfLines={1}>
          {[unitName, n.reasons.join(' · ')].filter(Boolean).join('  |  ') || ' '}
        </Text>
        <Text style={styles.itemDate}>
          {new Date(n.created_at).toLocaleDateString('ko-KR')}
          {n.mastered ? '  ✓ 완료' : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    gap: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  thumb: { width: 96, height: 96, borderRadius: 10, backgroundColor: '#e2e8f0' },
  noThumb: { alignItems: 'center', justifyContent: 'center' },
  noThumbText: { color: '#94a3b8', fontSize: 13 },
  subject: { color: '#fff', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  itemTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 14, color: colors.sub },
  itemDate: { fontSize: 13, color: '#94a3b8' },
});
