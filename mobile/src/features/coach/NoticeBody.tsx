import { StyleSheet, Text, View } from "react-native";
import type { NoticeText } from "@/domain/coachNotice";
import { fonts, useTheme } from "@/theme";

/** One change of a plan in words: the trainee's dialog and the coach's summary before sending show the same (PWA NoticeBody). */
export function NoticeBody({ text: { title, days, notes } }: { text: NoticeText }) {
  const c = useTheme().theme.colors;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
        {title}
      </Text>
      {days.map((d, i) => (
        <View key={i}>
          {d.name ? <Text style={[styles.day, { color: c.textSub }]}>{d.name}</Text> : null}
          {d.lines.map((line) => (
            <Text key={line} style={[styles.line, { color: c.textSub }]}>
              {line}
            </Text>
          ))}
        </View>
      ))}
      {notes.map((note) => (
        <Text key={note} style={[styles.line, { color: c.textSub }]}>
          {note}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5 },
  day: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
});
