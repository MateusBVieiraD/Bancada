import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { border, ink, purple, purpleSoft, purpleStrong, strongFont } from './visual';

const actions = [
  { id: 'order', label: 'Criar OS', icon: 'clipboard-outline' },
  { id: 'customer', label: 'Adicionar cliente', icon: 'person-add-outline' },
  { id: 'stock', label: 'Adicionar item ao estoque', icon: 'cube-outline' },
] as const;

export type QuickAction = typeof actions[number]['id'];
const nativeDriver = Platform.OS !== 'web';

export function QuickActions({ open, setOpen, onSelect, barHeight, reduced }: {
  open: boolean;
  setOpen: (value: boolean) => void;
  onSelect: (action: QuickAction) => void;
  barHeight: number;
  reduced: boolean | null;
}) {
  const insets = useSafeAreaInsets();
  const [entry] = useState(() => new Animated.Value(reduced === false ? 0 : 1));
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced !== false) { entry.setValue(1); return; }
    const animation = Animated.spring(entry, {
      toValue: 1, stiffness: 210, damping: 18, mass: .8, useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [entry, reduced]);

  useEffect(() => {
    const target = open ? 1 : 0;
    if (reduced !== false) { progress.setValue(target); return; }
    const animation = Animated.timing(progress, {
      toValue: target, duration: open ? 340 : 220,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [open, progress, reduced]);

  useEffect(() => {
    if (!open) return;
    const dismiss = () => { setOpen(false); return true; };
    if (Platform.OS === 'web') {
      const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', dismiss);
    return () => subscription.remove();
  }, [open, setOpen]);

  return <View pointerEvents="box-none" style={StyleSheet.absoluteFill} accessibilityViewIsModal={open}
    onAccessibilityEscape={() => setOpen(false)}>
    {open && <StatusBar style="dark"/>}
    <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, {
      backgroundColor: 'white', opacity: Animated.multiply(progress, .8),
    }]}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)}/>
    </Animated.View>
    <View pointerEvents="box-none" style={[styles.anchor, {bottom: barHeight + 16, right: insets.right + 20}]}>
      <View pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} style={styles.actions}>
        {actions.map(({id, label, icon}, index) => {
          const start = (actions.length - 1 - index) * .13;
          const reveal = progress.interpolate({inputRange: [start, start + .74], outputRange: [0, 1], extrapolate: 'clamp'});
          return <Animated.View key={id} style={{opacity: reveal, transform: [
            {translateY: reveal.interpolate({inputRange: [0, 1], outputRange: [22, 0]})},
            {scale: reveal.interpolate({inputRange: [0, 1], outputRange: [.94, 1]})},
          ]}}>
            <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!open} onPress={() => onSelect(id)}
              style={({pressed}) => [styles.choice, pressed && styles.pressed]}>
              <Text style={styles.label}>{label}</Text>
              <View style={styles.choiceIcon}><Ionicons name={icon} size={21} color={purpleStrong}/></View>
            </Pressable>
          </Animated.View>;
        })}
      </View>
      <Animated.View style={[styles.fab, {opacity: entry, transform: [
        {translateY: entry.interpolate({inputRange: [0, 1], outputRange: [24, 0]})},
        {scale: entry.interpolate({inputRange: [0, 1], outputRange: [.72, 1]})},
      ]}]}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded: open}}
          accessibilityLabel={open ? 'Fechar ações rápidas' : 'Abrir ações rápidas'}
          onPress={() => setOpen(!open)} style={({pressed}) => [styles.trigger, pressed && styles.pressed]}>
          <Animated.View style={{transform: [
            {translateY: progress.interpolate({inputRange: [0, .4, .76, 1], outputRange: [0, -3, 1, 0]})},
            {rotate: progress.interpolate({inputRange: [0, .78, 1], outputRange: ['0deg', '143deg', '135deg']})},
          ]}}><Ionicons name="add" size={34} color="white"/></Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  anchor: {position: 'absolute', alignItems: 'flex-end', maxWidth: '90%'},
  actions: {alignItems: 'flex-end', gap: 9, marginBottom: 14},
  choice: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 17, paddingRight: 7,
    minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: border, backgroundColor: 'white'},
  label: {fontFamily: strongFont, fontSize: 15, color: ink, flexShrink: 1},
  choiceIcon: {width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: purpleSoft},
  fab: {borderRadius: 30, backgroundColor: purple, boxShadow: '0px 5px 12px rgba(72, 36, 147, 0.28)'},
  trigger: {width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: .76},
});
