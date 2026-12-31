// Colours, type and the small pieces every screen is made from.
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fromKey, nice, toKey, today } from '../lib/engine';

export const PINK = '#ffb3cf', RED = '#d3202a', DEEP = '#3a0d16';
export const BIG = 'LilitaOne_400Regular', REG = 'Rubik_400Regular', MED = 'Rubik_500Medium', BOLD = 'Rubik_700Bold';
export function useColours() {
  return useColorScheme() === 'dark'
    ? { bg: '#23090f', ink: '#ffe9ef', dim: '#d3a5b0', rule: '#55262f', soft: '#37131b', accent: '#ff8f95' }
    : { bg: '#ffffff', ink: DEEP, dim: '#7a4d57', rule: '#efd6dd', soft: '#fff0f4', accent: RED };
}
export const buzz = (good = true) => { if (Platform.OS !== 'web') Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {}); };

type TP = { children: ReactNode; style?: StyleProp<TextStyle>; dim?: boolean; bold?: boolean };
export function T({ children, style, dim, bold }: TP) { const c = useColours(); return <Text style={[{ fontFamily: bold ? BOLD : REG, fontSize: 16, lineHeight: 23, color: dim ? c.dim : c.ink }, style]}>{children}</Text>; }
export function H({ children, style }: TP) { const c = useColours(); return <Text accessibilityRole="header" style={[{ fontFamily: BIG, fontSize: 25, lineHeight: 30, color: c.ink }, style]}>{children}</Text>; }

/** Pink heading with everything else underneath. `modal` adds a Close button instead of leaving room for tabs. */
export function Screen({ title, sub, hero, modal, children }: { title: string; sub?: string; hero?: ReactNode; modal?: boolean; children?: ReactNode }) {
  const c = useColours(), pad = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: modal ? pad.bottom + 32 : 32 }} style={{ backgroundColor: c.bg }}>
        <View style={{ backgroundColor: PINK, paddingTop: modal && Platform.OS === 'ios' ? 12 : pad.top + 8 }}>
          {/* Keeps the pink going when someone pulls the page down. */}
          <View style={{ position: 'absolute', top: -800, left: 0, right: 0, height: 800, backgroundColor: PINK }} />
          <View style={{ paddingHorizontal: 20, paddingBottom: 18 }}>
            <View style={s.bar}>
              <Text style={{ fontFamily: BIG, fontSize: 22, color: DEEP }}>Tenner</Text>
              {modal ? <Link2 onPink label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : <Link2 onPink label="Settings" onPress={() => router.push('/settings')} />}
            </View>
            <Text accessibilityRole="header" style={{ fontFamily: BIG, fontSize: 35, lineHeight: 39, color: DEEP }}>{title}</Text>
            {sub ? <Text style={{ fontFamily: REG, fontSize: 17, lineHeight: 24, color: DEEP, marginTop: 6 }}>{sub}</Text> : null}
          </View>
          {hero}
        </View>
        <View style={{ padding: 20, gap: 22 }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Btn({ label, sub, onPress, quiet, disabled }: { label: string; sub?: string; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const c = useColours(), ink = quiet ? c.ink : '#fff';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, quiet ? { borderWidth: 2, borderColor: c.rule } : { backgroundColor: RED }, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}>
      <Text style={{ fontFamily: BOLD, fontSize: 17, color: ink, textAlign: 'center' }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: REG, fontSize: 15, lineHeight: 20, color: ink, textAlign: 'center', marginTop: 3 }}>{sub}</Text> : null}
    </Pressable>
  );
}
export function Link2({ label, onPress, onPink }: { label: string; onPress: () => void; onPink?: boolean }) {
  const c = useColours();
  return <Pressable accessibilityRole="button" hitSlop={6} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: MED, fontSize: 16, textDecorationLine: 'underline', color: onPink ? DEEP : c.ink }}>{label}</Text></Pressable>;
}
export function Note({ children }: { children: ReactNode }) { const c = useColours(); return <View style={{ backgroundColor: c.soft, borderRadius: 12, padding: 16, gap: 10 }}>{children}</View>; }
export function Err({ children }: { children?: string | null }) { const c = useColours(); return children ? <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ fontFamily: BOLD, fontSize: 16, lineHeight: 22, color: c.accent }}>{children}</Text> : null; }
export function Bullets({ list }: { list: string[] }) { return <View style={{ gap: 10 }}>{list.map((x) => <View key={x} style={{ flexDirection: 'row', gap: 10 }}><T>•</T><T style={{ flex: 1 }}>{x}</T></View>)}</View>; }
export function Facts({ list }: { list: [string, string][] }) {
  return <View style={{ flexDirection: 'row', gap: 10 }}>{list.map(([n, l]) => <View key={l} style={{ flex: 1 }}><H style={{ fontSize: 26 }}>{n}</H><T style={{ fontSize: 15 }}>{l}</T></View>)}</View>;
}
export function Field({ label, hint, half, ...p }: TextInputProps & { label: string; hint?: string; half?: boolean }) {
  const c = useColours();
  return (
    <View style={{ flex: half ? 1 : undefined, gap: 6 }}>
      <T bold>{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.dim} {...p} style={[s.input, { borderColor: c.rule, color: c.ink, backgroundColor: c.bg }, p.multiline && { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }]} />
      {hint ? <T dim style={{ fontSize: 14, lineHeight: 19 }}>{hint}</T> : null}
    </View>
  );
}
export function Chips({ label, list, value, onChange }: { label: string; list: string[]; value: string; onChange: (v: string) => void }) {
  const c = useColours();
  return (
    <View style={{ gap: 8 }}>
      <T bold>{label}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((x) => { const on = x === value; return <Pressable key={x} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(x)} style={[s.chip, { borderColor: on ? PINK : c.rule, backgroundColor: on ? PINK : c.bg }]}><Text style={{ fontFamily: on ? BOLD : MED, fontSize: 16, color: on ? DEEP : c.ink }}>{x}</Text></Pressable>; })}
      </View>
    </View>
  );
}
export function DateField({ label, value, onChange, min }: { label: string; value: string; onChange: (v: string) => void; min?: string }) {
  const [open, setOpen] = useState(false), c = useColours();
  if (Platform.OS === 'web') return <Field label={label} value={value} onChangeText={onChange} />;
  return (
    <View style={{ gap: 6 }}>
      <T bold>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${nice(value)}`} onPress={() => setOpen(!open)} style={[s.input, { borderColor: c.rule, justifyContent: 'center' }]}><T>{value === today() ? 'Today' : nice(value)}</T></Pressable>
      {open ? <DateTimePicker mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} accentColor={RED} value={fromKey(value)} minimumDate={min ? fromKey(min) : undefined} maximumDate={new Date()} onChange={(e, d) => { if (Platform.OS !== 'ios') setOpen(false); if (d && e.type !== 'dismissed') { onChange(toKey(d)); setOpen(false); } }} /> : null}
    </View>
  );
}
export function Row({ title, sub, right, onPress, left }: { title: string; sub?: string; right?: ReactNode; left?: ReactNode; onPress?: () => void }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: c.rule, paddingVertical: 10 }}>
      <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {left}
        <View style={{ flex: 1 }}><T bold>{title}</T>{sub ? <T dim style={{ fontSize: 14, lineHeight: 19 }}>{sub}</T> : null}</View>
      </Pressable>
      {right}
    </View>
  );
}
export function Small({ label, onPress, hint }: { label: string; onPress: () => void; hint?: string }) { return <Pressable accessibilityRole="button" accessibilityLabel={hint} onPress={onPress} style={({ pressed }) => ({ backgroundColor: RED, borderRadius: 10, minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}><Text style={{ fontFamily: BOLD, fontSize: 16, color: '#fff' }}>{label}</Text></Pressable>; }
const s = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, marginBottom: 4 },
  btn: { minHeight: 52, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, justifyContent: 'center' },
  input: { minHeight: 50, borderWidth: 2, borderRadius: 12, paddingHorizontal: 14, fontSize: 17, fontFamily: REG },
  chip: { minHeight: 44, justifyContent: 'center', borderWidth: 2, borderRadius: 10, paddingHorizontal: 13 },
});
