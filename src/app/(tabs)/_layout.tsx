import { Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { online } from '../../lib/online';
import { MED, useColours } from '../../ui/kit';
const ICON = { index: 'M3 21v-5h5v-5h5V6h5V2', flips: 'M4 8h13l-4-4M20 16H7l4 4', board: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4c0 3 1 5 4 5M17 6h3c0 3-1 5-4 5', tips: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z', sales: 'M4 4h8l9 9-8 8-9-9ZM8 8h.01' };
export default function Layout() {
  const c = useColours(), pad = useSafeAreaInsets();
  const tab = (name: keyof typeof ICON, title: string, show = true) => <Tabs.Screen name={name} options={{ title, href: show ? undefined : null, tabBarIcon: ({ color }) => <Svg width={23} height={23} viewBox="0 0 24 24"><Path d={ICON[name]} stroke={String(color)} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> }} />;
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.dim, tabBarStyle: { height: 58 + pad.bottom, paddingBottom: pad.bottom + 4, backgroundColor: c.bg, borderTopColor: c.rule }, tabBarLabelStyle: { fontFamily: MED, fontSize: 12, lineHeight: 15 } }}>{tab('index', 'Challenge')}{tab('flips', 'Flips')}{tab('board', 'Friends', online)}{tab('tips', 'Tips')}{tab('sales', 'Sales')}</Tabs>;
}
