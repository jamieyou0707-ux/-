import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button, colors, Message } from '../../components/ui';
import { CONTACT_EMAIL } from '../../content/legal';
import { authErrorMessage, useAuth } from '../../lib/auth';
import { dbErrorMessage, deleteMyAccountRow } from '../../lib/db';
import { removeAllMyFiles } from '../../lib/images';
import { disableReminders, enableReminders, remindersEnabled, remindersSupported } from '../../lib/reminders';
import { supabase } from '../../lib/supabase';

const CONFIRM_WORD = '탈퇴';

export default function SettingsScreen() {
  const { session } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reminder, setReminder] = useState(false);
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);

  useEffect(() => {
    remindersEnabled().then(setReminder);
  }, []);

  async function toggleReminder(on: boolean) {
    setReminderMsg(null);
    if (!on) {
      setReminder(false);
      await disableReminders();
      return;
    }
    const ok = await enableReminders();
    setReminder(ok);
    if (!ok) setReminderMsg('알림 권한이 꺼져 있어요. 아이패드 설정 → 알림에서 Expo Go(오답노트) 알림을 켜 주세요.');
  }

  async function signOut() {
    setSigningOut(true);
    await disableReminders().catch(() => {}); // 다른 사람이 로그인할 수 있으니 알림 정리
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) setError(authErrorMessage(error));
  }

  async function deleteAccount() {
    if (!session || confirmText.trim() !== CONFIRM_WORD) return;
    setDeleting(true);
    setError(null);
    try {
      await removeAllMyFiles(session.user.id); // 사진 파일 먼저
      await deleteMyAccountRow(); // 계정과 모든 기록
      await disableReminders().catch(() => {});
      await supabase.auth.signOut({ scope: 'local' });
    } catch (e) {
      setError(dbErrorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Section title="계정">
        <Text style={styles.value}>{session?.user.email}</Text>
        <Button title="로그아웃" variant="outline" onPress={signOut} loading={signingOut} />
      </Section>

      {remindersSupported ? (
        <Section title="복습 알림">
          <View style={styles.switchRow}>
            <Text style={[styles.value, { flex: 1 }]}>복습할 날 아침 8시에 알려 주기</Text>
            <Switch value={reminder} onValueChange={toggleReminder} />
          </View>
          <Message text={reminderMsg} />
        </Section>
      ) : null}

      <Section title="안내">
        <LinkRow label="이용약관" onPress={() => router.push('/legal/terms')} />
        <LinkRow label="개인정보 처리방침" onPress={() => router.push('/legal/privacy')} />
        <LinkRow label={`문의하기 (${CONTACT_EMAIL})`} onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)} />
      </Section>

      <Section title="회원 탈퇴">
        {!showDelete ? (
          <Pressable onPress={() => setShowDelete(true)} hitSlop={6}>
            <Text style={styles.danger}>회원 탈퇴하기</Text>
          </Pressable>
        ) : (
          <View style={styles.deleteBox}>
            <Text style={styles.deleteText}>
              탈퇴하면 계정과 모든 오답, 사진, 손글씨, 과목·단원이 바로 지워지고 되돌릴 수 없어요. 계속하려면 아래 칸에
              &quot;{CONFIRM_WORD}&quot;라고 써 주세요.
            </Text>
            <TextInput
              style={styles.input}
              value={confirmText}
              onChangeText={setConfirmText}
              placeholder={CONFIRM_WORD}
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
            />
            <Button
              title="모든 정보 지우고 탈퇴"
              onPress={deleteAccount}
              loading={deleting}
              disabled={confirmText.trim() !== CONFIRM_WORD}
              style={{ backgroundColor: colors.danger }}
            />
            <Button title="취소" variant="outline" onPress={() => setShowDelete(false)} disabled={deleting} />
          </View>
        )}
      </Section>

      <Message text={error} />
    </ScrollView>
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

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.6 }]}>
      <Text style={styles.linkText}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  container: { padding: 24, gap: 28, maxWidth: 640, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.sub },
  value: { fontSize: 18, color: colors.text, fontWeight: '600' },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkText: { fontSize: 16, color: colors.text },
  chevron: { fontSize: 20, color: '#94a3b8' },
  danger: { color: colors.danger, fontSize: 16, fontWeight: '600' },
  deleteBox: { gap: 12, padding: 16, borderRadius: 12, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
  deleteText: { fontSize: 15, lineHeight: 22, color: '#7f1d1d' },
  input: {
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    backgroundColor: '#fff',
  },
});
