import { StyleSheet, View } from 'react-native';
import { deg } from '../rug';
import type { Hour } from '../rug';
import { colours } from '../theme';
import { Txt } from './Txt';

export function HourBars({ list }: { list: Hour[] }) {
  const temps = list.map(h => h.temp);
  const low = Math.min(...temps), high = Math.max(...temps);
  return (
    <View style={styles.list}>
      {list.map(h => (
        <View key={h.time} style={styles.row} accessible accessibilityLabel={`${h.time.slice(11)}, ${deg(h.temp)} degrees`}>
          <Txt style={styles.time} maxFontSizeMultiplier={1.8}>{h.time.slice(11)}</Txt>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${8 + (92 * (h.temp - low)) / (high - low || 1)}%` }]} />
          </View>
          <Txt style={styles.temp} maxFontSizeMultiplier={1.8}>{deg(h.temp)}°</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 3, marginBottom: 30 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  time: { minWidth: 48, fontSize: 15, lineHeight: 22, fontVariant: ['tabular-nums'] },
  temp: { minWidth: 52, fontSize: 15, lineHeight: 22, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
  track: { flex: 1 },
  bar: { height: 12, borderRadius: 6, backgroundColor: colours.straw },
});
