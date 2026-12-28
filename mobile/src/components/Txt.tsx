import { Platform, Text } from 'react-native';
import type { TextProps } from 'react-native';
import { colours } from '../theme';

const fontFamily = Platform.select({ ios: 'ui-rounded', default: undefined });

export function Txt({ style, ...props }: TextProps) {
  return <Text {...props} style={[{ color: colours.ink, fontSize: 17, fontFamily }, style]} />;
}
