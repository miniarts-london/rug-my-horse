import { StyleSheet, View } from 'react-native';
import type { Rug } from '../rug';
import { colours } from '../theme';
import { Txt } from './Txt';

export function RugBands({ rugs, picked }: { rugs: Rug[]; picked?: Rug }) {
  return (
    <View style={styles.list}>
      {rugs.map(r => {
        const on = r.name === picked?.name;
        return (
          <View key={r.name} style={[styles.row, on && styles.on]} accessible accessibilityState={{ selected: on }}
            accessibilityLabel={`${r.name}, ${r.range}`}>
            <Txt style={on && styles.onText}>{r.name}</Txt>
            <Txt style={on && styles.onText}>{r.range}</Txt>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginBottom: 26 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10 },
  on: { backgroundColor: colours.ink },
  onText: { color: colours.night, fontWeight: '700' },
});
