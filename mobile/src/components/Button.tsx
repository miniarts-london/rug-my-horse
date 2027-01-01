import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { colours } from '../theme';
import { Txt } from './Txt';

type Props = { title: string; onPress: () => void; label?: string; quiet?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
  /** An icon to show instead of the title. The title is still read out by screen readers. */
  icon?: ReactNode };

export function Button({ title, onPress, label, quiet, disabled, style, icon }: Props) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, quiet && styles.quiet, style, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      {icon ?? <Txt style={quiet ? styles.quietText : styles.text}>{title}</Txt>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, minWidth: 48, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: colours.straw },
  quiet: { backgroundColor: colours.panel },
  text: { color: colours.onStraw, fontWeight: '700' },
  quietText: { fontWeight: '500' },
});
