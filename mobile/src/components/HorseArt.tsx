import { useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colours } from '../theme';
import type { Rug } from '../rug';

/** The drawing from index.html. The ground runs past the viewBox so it fills wide screens. */
export function HorseArt({ rug }: { rug?: Rug }) {
  const { width, height } = useWindowDimensions();
  return (
    <Svg
      width="100%" height={Math.min(width * (250 / 390), height * 0.44)} viewBox="20 20 390 250"
      accessible accessibilityRole="image" accessibilityLabel={rug?.colour ? `A horse wearing a ${rug.name.toLowerCase()} rug` : 'A horse without a rug'}
    >
      <Circle cx="86" cy="58" r="17" fill={colours.ink} />
      <Path d="M-600 236Q0 216 215 232T1000 226V400H-600Z" fill={colours.field} />
      <Path fill="#5b3524" d="M242 176L240 214 236 254 252 254 254 216 264 178ZM150 172L152 212 150 254 166 254 168 212 178 178Z" />
      <Path fill="#2c1a14" d="M94 128C70 136 68 172 74 214 88 204 92 178 100 150Z" />
      <Path fill="#8a5236" d="M92 132C100 112 130 108 160 114 195 120 220 118 240 106 262 92 282 66 302 52L306 36 315 50C326 56 334 68 342 82L358 104C362 112 356 120 346 119 336 118 328 108 318 102 308 104 302 112 298 126 294 146 288 164 276 176L274 214 276 250 280 260 262 260 262 216 254 182C220 192 180 192 146 182 140 196 132 204 130 214L132 250 136 260 118 260 114 214C112 200 104 186 98 172 90 160 88 146 92 132Z" />
      <Path fill="#2c1a14" d="M306 44C284 54 262 78 246 104 264 100 286 80 300 60L316 62Z" />
      <Circle cx="323" cy="72" r="3" fill="#1b0f0b" />
      {rug?.colour && (
        <G>
          <Path fill={rug.colour} d="M262 88C246 104 222 116 196 115 165 111 118 101 90 124 84 145 85 170 91 190 150 201 220 201 274 190 286 170 294 150 298 126 284 118 272 104 262 88Z" />
          <Path fill="none" stroke="#000" strokeOpacity={0.4} strokeWidth="3" d="M91 187C150 198 220 198 275 187M262 91C272 106 284 120 297 129" />
          <Path fill="none" stroke="#000" strokeOpacity={0.2 * rug.quilt} strokeWidth="2" d="M118 113V192M148 110V195M178 113V197M208 114V197M238 106V195M88 150C150 160 230 160 290 150" />
        </G>
      )}
    </Svg>
  );
}
