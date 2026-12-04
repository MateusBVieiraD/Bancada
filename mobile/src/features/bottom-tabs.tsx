import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { purple, purpleStrong, purpleSoft, bodyFont, border, line, slate, strongFont } from './visual';

const tabs = [
  ['Início', 'home-outline', 'home'],
  ['Ordens', 'clipboard-outline', 'clipboard'],
  ['Clientes', 'people-outline', 'people'],
  ['Estoque', 'cube-outline', 'cube'],
  ['Perfil', 'person-circle-outline', 'person-circle'],
] as const;
export type Tab = typeof tabs[number][0];

export function BottomTabs({ tab, onSelect, reduced }: {
  tab: Tab;
  onSelect: (tab: Tab) => void;
  reduced: boolean | null;
}) {
  const active = tabs.findIndex(([name]) => name === tab);
  const [width, setWidth] = useState(0);
  const [position] = useState(() => new Animated.Value(active));
  const slot = width / tabs.length;
  const lastDragTarget = useRef(active);
  const suppressPressUntil = useRef(0);

  function targetAt(x: number) {
    return Math.max(0, Math.min(tabs.length - 1, x / slot - .5));
  }

  const settle = useCallback((target: number) => {
    if (reduced !== false) {
      position.setValue(target);
      return;
    }
    Animated.spring(position, {
      toValue: target, damping: 23, stiffness: 290, mass: .75, overshootClamping: true,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }).start();
  }, [position, reduced]);

  useEffect(() => {
    settle(active);
    return () => position.stopAnimation();
  }, [active, position, settle]);

  // Gesture Handler defers these callbacks until touch input, after render.
  /* eslint-disable react-hooks/refs, react-hooks/purity */
  const pan = Gesture.Pan()
    .enabled(slot > 0)
    .runOnJS(true)
    .activeOffsetX([-7, 7])
    .failOffsetY([-14, 14])
    .maxPointers(1)
    .onBegin(() => { suppressPressUntil.current = 0; })
    .onStart(() => { lastDragTarget.current = active; })
    .onUpdate(({x}) => {
      const target = targetAt(x);
      lastDragTarget.current = target;
      position.setValue(target);
    })
    .onEnd((_event, success) => {
      suppressPressUntil.current = Date.now() + 200;
      const next = success ? Math.round(lastDragTarget.current) : active;
      if (next === active) settle(active);
      else onSelect(tabs[next][0]);
    });
  /* eslint-enable react-hooks/refs, react-hooks/purity */

  return <GestureDetector gesture={pan} touchAction="none">
    <View collapsable={false} style={styles.bar} accessibilityRole="tablist"
      onLayout={({nativeEvent}) => setWidth(nativeEvent.layout.width)}>
      {slot > 0 && <Animated.View pointerEvents="none" style={[styles.indicatorSlot, {
        width: slot, transform: [{translateX:Animated.multiply(position, slot)}],
      }]}><View style={styles.indicator}/></Animated.View>}
      {tabs.map(([name, icon, activeIcon], index) => {
        const selected = index === active;
        return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={name} aria-selected={selected}
          onPress={() => {
            if (Date.now() >= suppressPressUntil.current) onSelect(name);
          }} style={({pressed}) => [styles.tab, pressed && styles.pressed]}>
          <Ionicons name={selected ? activeIcon : icon} size={23} color={selected ? purple : slate}/>
          <Text style={[styles.label, selected && styles.selected]}>{name}</Text>
        </Pressable>;
      })}
    </View>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  bar:{flexDirection:'row',width:'100%',maxWidth:760,alignSelf:'center',borderTopWidth:1,borderTopColor:line,
    paddingVertical:4,position:'relative'},
  tab:{flex:1,minHeight:55,alignItems:'center',justifyContent:'center',gap:3},
  pressed:{opacity:.72},
  label:{color:slate,fontSize:12,fontFamily:bodyFont},
  selected:{color:purpleStrong,fontFamily:strongFont},
  indicatorSlot:{position:'absolute',top:4,bottom:4,left:0,paddingHorizontal:4},
  indicator:{flex:1,borderWidth:1,borderColor:border,borderRadius:999,backgroundColor:purpleSoft},
});
