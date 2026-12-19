import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isValidEmail } from '../lib/auth';
import type { AgeGroup, Consent } from '../lib/profile';
import { Button, Field, Message, colors } from './ui';

/** 약관 동의 + 나이 확인 (+ 14세 미만이면 보호자 정보) */
export function ConsentForm({
  submitTitle,
  loading,
  error,
  onSubmit,
}: {
  submitTitle: string;
  loading?: boolean;
  error?: string | null;
  onSubmit: (c: Consent) => void;
}) {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState<AgeGroup | null>(null);
  const [guardianName, setGuardianName] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const all = terms && privacy;

  function submit() {
    setLocalError(null);
    if (!terms || !privacy) return setLocalError('필수 약관에 모두 동의해 주세요.');
    if (!age) return setLocalError('나이를 선택해 주세요.');
    if (age === 'under14') {
      if (!guardianName.trim()) return setLocalError('보호자 이름을 적어 주세요.');
      if (!isValidEmail(guardianEmail)) return setLocalError('보호자 이메일 주소를 확인해 주세요.');
    }
    onSubmit({ ageGroup: age, guardianName, guardianEmail });
  }

  return (
    <View style={{ gap: 14 }}>
      <Check
        label="전체 동의"
        bold
        checked={all}
        onPress={() => {
          setTerms(!all);
          setPrivacy(!all);
        }}
      />
      <View style={styles.line} />
      <Check label="[필수] 이용약관 동의" checked={terms} onPress={() => setTerms(!terms)} onView={() => router.push('/legal/terms')} />
      <Check
        label="[필수] 개인정보 수집·이용 동의"
        checked={privacy}
        onPress={() => setPrivacy(!privacy)}
        onView={() => router.push('/legal/privacy')}
      />

      <Text style={styles.label}>나이</Text>
      <View style={styles.row}>
        <Radio label="만 14세 이상" selected={age === '14plus'} onPress={() => setAge('14plus')} />
        <Radio label="만 14세 미만" selected={age === 'under14'} onPress={() => setAge('under14')} />
      </View>

      {age === 'under14' ? (
        <View style={styles.guardian}>
          <Text style={styles.guardianText}>
            만 14세 미만은 법에 따라 보호자(부모님 등)의 동의가 필요해요. 보호자 이메일로 동의 요청을 보내고, 보호자가
            동의하면 바로 쓸 수 있어요.
          </Text>
          <Field label="보호자 이름" value={guardianName} onChangeText={setGuardianName} autoCapitalize="words" />
          <Field
            label="보호자 이메일"
            value={guardianEmail}
            onChangeText={setGuardianEmail}
            keyboardType="email-address"
            placeholder="parent@example.com"
          />
        </View>
      ) : null}

      <Message text={localError ?? error ?? null} />
      <Button title={submitTitle} onPress={submit} loading={loading} />
    </View>
  );
}

function Check({
  label,
  checked,
  onPress,
  onView,
  bold,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  onView?: () => void;
  bold?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={onPress}
        style={styles.checkPress}
        hitSlop={6}
      >
        <View style={[styles.box, checked && styles.boxOn]}>{checked ? <Text style={styles.tick}>✓</Text> : null}</View>
        <Text style={[styles.checkLabel, bold && { fontWeight: '800' }]}>{label}</Text>
      </Pressable>
      {onView ? (
        <Pressable onPress={onView} hitSlop={8}>
          <Text style={styles.view}>보기</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Radio({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.radio, selected && styles.radioOn]}
    >
      <Text style={[styles.radioText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { height: 1, backgroundColor: colors.border },
  checkPress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#94a3b8', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tick: { color: '#fff', fontWeight: '800', fontSize: 15 },
  checkLabel: { fontSize: 16, color: colors.text },
  view: { color: colors.sub, fontSize: 14, textDecorationLine: 'underline' },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginTop: 4 },
  radio: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center' },
  radioOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  radioText: { fontSize: 16, fontWeight: '600', color: '#334155' },
  guardian: { gap: 12, padding: 14, borderRadius: 12, backgroundColor: '#fefce8', borderWidth: 1, borderColor: '#fde68a' },
  guardianText: { fontSize: 14, lineHeight: 20, color: '#713f12' },
});
