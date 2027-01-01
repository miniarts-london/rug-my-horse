import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { colours } from '../theme';
import { WARNINGS_PAGE, warningsFor } from '../warnings';
import type { Warnings as Result } from '../warnings';
import type { Place } from '../weather';
import { Txt } from './Txt';

const MINUTE = 60_000;
const LEVEL_COLOURS: Record<string, string> = { red: '#ff5a4f', amber: '#ff9d2e', yellow: '#ffe14d' };
const open = (url: string) => { Linking.openURL(url).catch(() => {}); };

/** Met Office warnings for the place's region. Checked again every 10 minutes, and whenever `updated` changes. */
export function Warnings({ place, updated }: { place: Place; updated?: number }) {
  const { lat, lon } = place;
  const key = `${lat},${lon}`;
  const [answer, setAnswer] = useState<{ key: string; result: Result | 'failed' } | null>(null);
  const checked = useRef({ key: '', at: 0, ok: false });
  const request = useRef(0); // ignores answers that arrive after a newer request

  const check = useRef((_age: number) => {});
  check.current = age => {
    const last = checked.current;
    if (last.key === key && Date.now() - last.at < (last.ok ? age : MINUTE / 2)) return;
    checked.current = { key, at: Date.now(), ok: true };
    const id = ++request.current;
    warningsFor(lat, lon).then(result => {
      if (id === request.current) setAnswer({ key, result });
    }, () => {
      if (id !== request.current) return;
      checked.current.ok = false;
      setAnswer({ key, result: 'failed' });
    });
  };
  useEffect(() => { check.current(MINUTE); }, [key, updated]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') check.current(MINUTE); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') check.current(10 * MINUTE); }, MINUTE);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);

  const result = answer?.key === key ? answer.result : null;
  if (!result) return <Txt style={styles.line}>Checking for weather warnings…</Txt>;
  if (result === 'failed') {
    return (
      <Txt style={[styles.line, styles.failed]} accessibilityLiveRegion="polite" accessibilityRole="link" onPress={() => open(WARNINGS_PAGE)}>
        Couldn’t check for weather warnings. <Txt style={[styles.line, styles.failed, styles.link]}>See the Met Office website</Txt>
      </Txt>
    );
  }
  if (!result.region) return <Txt style={styles.line}>Weather warnings are only available for the UK.</Txt>;
  if (!result.warnings.length) return <Txt style={styles.line}>No Met Office warnings for {result.region}.</Txt>;
  return (
    <View style={styles.list} accessibilityLiveRegion="polite">
      {result.warnings.map((w, i) => (
        <Pressable key={i} accessibilityRole="link" accessibilityHint="Opens the Met Office website" onPress={() => open(w.link)}
          style={({ pressed }) => [styles.card, { borderLeftColor: LEVEL_COLOURS[w.level] ?? colours.ink, opacity: pressed ? 0.7 : 1 }]}>
          <Txt style={styles.title}>{w.title}</Txt>
          <Txt style={styles.text}>{w.text}</Txt>
          <Txt style={[styles.text, styles.link]}>Met Office details</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: 15, lineHeight: 22, color: colours.soft, marginTop: 10 },
  failed: { color: colours.straw },
  link: { textDecorationLine: 'underline' },
  list: { gap: 8, marginTop: 12 },
  card: { backgroundColor: colours.field, borderRadius: 10, borderLeftWidth: 8, padding: 12, gap: 4 },
  title: { fontWeight: '700' },
  text: { fontSize: 15, lineHeight: 22, color: colours.soft },
});
