// The staircase picture, the pot chart and the share picture.
import { forwardRef, type ComponentRef } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Polyline, Rect, Text as ST } from 'react-native-svg';
import { gbp, profit, STEPS, type Sold } from '../lib/engine';
import { BIG, BOLD, DEEP, PINK, RED, REG } from './kit';

const W = 390 / 8, short = (x: number) => (x === 1000 ? '£1k' : '£' + x);
function Steps({ step }: { step: number }) {
  return <>{STEPS.map((x, i) => { const h = 22 + i * 26, y = 282 - h, on = i <= step; return <G key={x}><Rect x={i * W} y={y} width={W + 0.6} height={h} fill={on ? RED : '#ff8bb2'} /><Rect x={i * W} y={y} width={W + 0.6} height={5} fill={on ? '#ff5a5f' : '#ffd0e1'} /><ST x={(i + 0.5) * W} y={y + 18} textAnchor="middle" fontSize={13.5} fontFamily={BOLD} fill={on ? '#fff' : DEEP}>{short(x)}</ST></G>; })}</>;
}
const TAG = 'M46 22L62 8H206Q214 8 214 16V100Q214 108 206 108H62L46 94Q40 90 40 84V32Q40 26 46 22Z';
export function Stairs({ pot, step }: { pot: number; step: number }) {
  const bx = step * W + 5, by = 282 - (22 + step * 26) - 31, t = gbp(pot);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Your pot is ${t}. Step ${step + 1} of 8.`}>
      <Svg width="100%" style={{ aspectRatio: 390 / 282 }} viewBox="0 0 390 282">
        <G transform="rotate(-3 110 60)">
          <Path d={TAG} fill="#e88bab" transform="translate(5 6)" /><Path d={TAG} fill="#fff" /><Circle cx={57} cy={58} r={7} fill={PINK} /><Path d="M57 58Q24 66 -14 34" fill="none" stroke={DEEP} strokeWidth={2.5} />
          <ST x={138} y={33} textAnchor="middle" fontSize={14} fontFamily={BOLD} fill={DEEP}>Your pot</ST><ST x={138} y={84} textAnchor="middle" fontSize={t.length > 7 ? 35 : t.length > 5 ? 42 : 52} fontFamily={BIG} fill={RED}>{t}</ST>
        </G>
        <Steps step={step} />
        <G transform={`translate(${bx} ${by})`}><Path d="M7 3l7-15 11 4 6 11Z" fill="#fff" /><Path d="M17 4l4-12 9 3 3 9Z" fill="#7fc4e8" /><Path d="M0 0h39v31H0Z" fill="#c98a4b" /><Path d="M27 0h12v31H27Z" fill="#a96d34" /><Path d="M-4 0l5-7h10l-4 7ZM43 0l-5-7h-9l3 7Z" fill="#dda468" /><Path d="M15 0h7v12h-7Z" fill="#f0d3a5" /></G>
        {step < 7 ? <G><Path d="M366 78V30" stroke={DEEP} strokeWidth={4} /><Path d="M366 30l-34 11 34 12Z" fill="#fff" /></G> : null}
      </Svg>
    </View>
  );
}
export function PotChart({ points, ink, line }: { points: number[]; ink: string; line: string }) {
  const lo = Math.min(...points, 0), hi = Math.max(...points), x = (i: number) => 8 + (i / Math.max(1, points.length - 1)) * 324, y = (v: number) => 128 - ((v - lo) / Math.max(1, hi - lo)) * 104, last = points[points.length - 1];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Your pot went from ${gbp(points[0])} to ${gbp(last)}.`}>
      <Svg width="100%" style={{ aspectRatio: 340 / 150 }} viewBox="0 0 340 150"><Path d="M8 128H332" stroke={ink} strokeOpacity={0.3} /><Polyline points={points.map((p, i) => `${x(i)},${y(p)}`).join(' ')} fill="none" stroke={line} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" /><Circle cx={x(points.length - 1)} cy={y(last)} r={6} fill={line} /><ST x={8} y={146} fontSize={13} fontFamily={REG} fill={ink}>First flip</ST><ST x={332} y={146} fontSize={13} fontFamily={REG} fill={ink} textAnchor="end">Now</ST></Svg>
    </View>
  );
}
/** Always 360 x 450, saved at 1080 x 1350, which fills an Instagram post and fits TikTok. */
export const ShareCard = forwardRef<ComponentRef<typeof View>, { item: Sold; pot: number; step: number; day: number; photo?: string }>(function ShareCard({ item, pot, step, day, photo }, ref) {
  const p = profit(item), one = { numberOfLines: 1, adjustsFontSizeToFit: true, allowFontScaling: false } as const, big = { fontFamily: BIG, color: DEEP };
  return (
    <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={`${item.name}, bought for ${gbp(item.cost)}, sold for ${gbp(item.sold.price)}`} style={{ width: 360, height: 450, backgroundColor: PINK, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 125 }}><Svg width={360} height={125} viewBox="0 157 390 125" preserveAspectRatio="none"><G transform="translate(0 141) scale(1 .5)">{STEPS.map((x, i) => <Rect key={x} x={i * W} y={282 - (60 + i * 26)} width={W + 0.6} height={60 + i * 26} fill={i <= step ? RED : '#ff8bb2'} />)}</G></Svg></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 20, paddingBottom: 10 }}><Text allowFontScaling={false} style={[big, { fontSize: 21 }]}>Day {day}, step {step + 1} of 8</Text><Text allowFontScaling={false} style={[big, { fontSize: 21 }]}>£10 to £1k</Text></View>
      <View style={{ marginHorizontal: 20, height: 205, backgroundColor: '#fff', borderRadius: 14, flexDirection: 'row', overflow: 'hidden', transform: [{ rotate: '-1.5deg' }] }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: 130, height: 205 }} resizeMode="cover" /> : null}
        <View style={{ flex: 1, padding: 14, justifyContent: 'center' }}>
          <Text {...one} style={{ fontFamily: BOLD, fontSize: 18, color: DEEP, textAlign: 'center', marginBottom: 12 }}>{item.name}</Text>
          <View style={{ flexDirection: photo ? 'column' : 'row', gap: photo ? 8 : 12 }}>{([['Bought', item.cost, DEEP], ['Sold', item.sold.price, RED]] as const).map(([l, v, c]) => <View key={l} style={{ flex: photo ? undefined : 1 }}><Text allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 14, color: '#7a4d57', textAlign: 'center' }}>{l}</Text><Text {...one} style={{ fontFamily: BIG, fontSize: photo ? 36 : 46, color: c, textAlign: 'center' }}>{gbp(v)}</Text></View>)}</View>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}><Text {...one} style={[big, { fontSize: 34 }]}>{p >= 0 ? `${gbp(p)} profit` : `${gbp(-p)} loss`}</Text><Text {...one} style={{ fontFamily: BOLD, fontSize: 17, color: DEEP, marginTop: 2 }}>Pot {gbp(pot)}</Text></View>
      <Text allowFontScaling={false} style={{ position: 'absolute', right: 16, bottom: 10, fontFamily: BIG, fontSize: 17, color: step >= 7 ? '#fff' : DEEP }}>Tenner</Text>
    </View>
  );
});
