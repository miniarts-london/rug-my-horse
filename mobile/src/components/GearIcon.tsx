import Svg, { Path } from 'react-native-svg';
import { colours } from '../theme';

export const GearIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Path fill={colours.ink} fillRule="evenodd" stroke={colours.ink} strokeWidth={1} strokeLinejoin="round" d="M10.2 4.8L10.4 1.7L13.6 1.7L13.8 4.8L15.8 5.7L18.1 3.6L20.4 5.9L18.3 8.2L19.2 10.2L22.3 10.4L22.3 13.6L19.2 13.8L18.3 15.8L20.4 18.1L18.1 20.4L15.8 18.3L13.8 19.2L13.6 22.3L10.4 22.3L10.2 19.2L8.2 18.3L5.9 20.4L3.6 18.1L5.7 15.8L4.8 13.8L1.7 13.6L1.7 10.4L4.8 10.2L5.7 8.2L3.6 5.9L5.9 3.6L8.2 5.7ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z" />
  </Svg>
);
