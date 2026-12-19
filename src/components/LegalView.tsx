import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { LegalDoc } from '../content/legal';
import { colors } from './ui';

export function LegalView({ doc }: { doc: LegalDoc }) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{doc.title}</Text>
      {doc.sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text style={styles.heading}>{s.heading}</Text>
          <Text style={styles.body}>{s.body}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 18, maxWidth: 760, width: '100%', alignSelf: 'center', paddingBottom: 60 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  section: { gap: 6 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: '#334155' },
});
