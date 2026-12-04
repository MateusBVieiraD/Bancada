import { Ionicons } from '@expo/vector-icons';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { labels, type Status } from './data';

export const purple = '#653bd2';
export const purpleStrong = '#542ab7';
export const purpleSoft = '#eee8ff';
export const wash = '#f0f4fe';
export const ink = '#211832';
export const slate = '#514961';
export const line = '#e2e8f0';
export const border = '#cfc1f4';
export const bodyFont = 'Plex';
export const strongFont = 'PlexSemibold';
export const titleFont = 'PlexCondensed';
const headerHeight = 64;
const mark = require('../../assets/brand/mark.png');

export function useReducedMotion() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(query.matches);
      update();
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduced(value);
    }).catch(() => {
      if (mounted) setReduced(false);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return reduced;
}

export function BrandHeader({ company, showMark }: { company?: string; showMark: boolean }) {
  const { top } = useSafeAreaInsets();
  return <View style={[v.header, { paddingTop: top }]}>
    <View style={v.headerInner}>
      <Text style={v.brand} numberOfLines={1}>Bancada</Text>
      <Text style={v.company} numberOfLines={1}>{company}</Text>
    </View>
    <View pointerEvents="none" style={[v.dockCenter, {top}]}>
      <View style={v.dock}>{showMark && <Image source={mark} style={v.dockedMark} resizeMode="contain"/>}</View>
    </View>
  </View>;
}

export function LaunchAnimation({ ready, reduced, onFinish }: {
  ready: boolean; reduced: boolean | null; onFinish: () => void;
}) {
  const { top } = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!ready || height <= 0 || reduced === null) return;
    if (Platform.OS !== 'web') SplashScreen.hide();
    if (reduced) {
      const frame = requestAnimationFrame(onFinish);
      return () => cancelAnimationFrame(frame);
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 1180,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished) onFinish(); });
    return () => animation.stop();
  }, [ready, height, reduced, progress, onFinish]);

  const rest = top + headerHeight / 2;
  return <View style={v.launch} onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Animated.View style={[
      StyleSheet.absoluteFill,
      {
        backgroundColor: progress.interpolate({
          inputRange: [0, .18, .53, .78, 1],
          outputRange: [purple, purple, '#ab92fa', '#ebe3ff', wash],
        }),
        opacity: progress.interpolate({ inputRange: [0, .46, .86, 1], outputRange: [1, 1, 0, 0] }),
      },
    ]}/>
    <View pointerEvents="none" style={v.flightAxis}>
      <Animated.View style={[v.flyingMark, {
        transform: [
          { translateY: progress.interpolate({
            inputRange: [0, .17, .61, .75, .87, 1],
            outputRange: [height * .5, height * .5, rest - 11, rest + 6, rest - 2, rest],
          }) },
          { scaleX: progress.interpolate({inputRange:[0,.18,.53,.70,.79,1],outputRange:[1,1,.53,.32,.44,.375]}) },
          { scaleY: progress.interpolate({inputRange:[0,.18,.53,.70,.79,1],outputRange:[1,1,.67,.50,.32,.375]}) },
        ],
      }]}>
        <Image source={mark} style={v.markImage} resizeMode="contain"/>
      </Animated.View>
    </View>
  </View>;
}

export function ScreenReveal({ reduced, children }: { reduced: boolean | null; children: ReactNode }) {
  const [progress] = useState(() => new Animated.Value(reduced === false ? 0 : 1));
  useEffect(() => {
    if (reduced !== false) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 210, easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);
  return <Animated.View style={{opacity:progress, transform:[{
    translateY:progress.interpolate({inputRange:[0,1],outputRange:[7,0]}),
  }]}}>{children}</Animated.View>;
}

const statusColors: Record<Status, [string,string, keyof typeof Ionicons.glyphMap]> = {
  OPEN: ['#514961','#eceff1','folder-open-outline'],
  DIAGNOSIS: ['#514961','#eceff1','search-outline'],
  AWAITING_APPROVAL: ['#9a4d00','#fbefe2','time-outline'],
  AWAITING_PARTS: ['#7142ad','#f0eaf7','cube-outline'],
  IN_PROGRESS: [purple,purpleSoft,'construct-outline'],
  READY: ['#1e7a3a','#e5f2e9','checkmark-outline'],
  AWAITING_PICKUP: ['#1e7a3a','#e5f2e9','checkmark-circle-outline'],
  DELIVERED: ['#514961','#eceff1','checkmark-done-outline'],
  CANCELLED: ['#b3342b','#f8e8e7','close-outline'],
};

export function statusColor(status: Status) { return statusColors[status][0]; }

export function StatusPill({ status }: { status: Status }) {
  const [color, backgroundColor, icon] = statusColors[status];
  return <View style={[v.status, { backgroundColor }]}>
    <Ionicons name={icon} size={12} color={color}/>
    <Text style={[v.statusText, { color }]}>{labels[status]}</Text>
  </View>;
}

export function Ticket({ number, title, subtitle, status, children }: {
  number: string; title?: string; subtitle?: string; status: Status; children?: ReactNode;
}) {
  return <View style={v.ticket}>
    <View style={v.ticketFold}/><View style={[v.ticketFold, v.ticketCut]}/>
    <View style={v.ticketNumberRow}><View style={v.ticketHole}/><Text style={v.ticketNumber}>{number}</Text></View>
    {title && <Text style={v.ticketTitle}>{title}</Text>}
    {subtitle && <Text style={v.ticketSubtitle}>{subtitle}</Text>}
    <StatusPill status={status}/>
    {children}
  </View>;
}

export function BackLink({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={v.back}>
    <Ionicons name="arrow-back" size={19} color={purple}/>
    <Text style={v.backText}>{title}</Text>
  </Pressable>;
}

const v = StyleSheet.create({
  header: { backgroundColor: purple, borderBottomWidth: 1, borderBottomColor: purpleStrong },
  headerInner: { height: headerHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20,
    width: '100%', maxWidth: 760, alignSelf: 'center' },
  brand: { color: 'white', fontFamily: titleFont, fontSize: 25, letterSpacing: -.7, maxWidth: '38%' },
  company: { color: '#f6f1ff', fontFamily: strongFont, fontSize: 12, maxWidth: '35%', textAlign: 'right' },
  dockCenter: { position:'absolute', left:0, right:0, height:headerHeight, alignItems:'center', justifyContent:'center' },
  dock: { width: 42, height: 42, borderRadius: 13,
    backgroundColor: '#ffffff20', borderWidth: 1, borderColor: '#ffffff32', alignItems: 'center', justifyContent: 'center' },
  dockedMark: { width: 36, height: 36 },
  launch: { ...StyleSheet.absoluteFill, zIndex: 20, elevation: 20 },
  flightAxis: { ...StyleSheet.absoluteFill, alignItems:'center' },
  flyingMark: { marginTop:-48, width:96, height:96 },
  markImage: { width: '100%', height: '100%' },
  status: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 4, maxWidth: '100%' },
  statusText: { fontFamily: strongFont, fontSize: 12, lineHeight: 15, flexShrink: 1 },
  ticket: { backgroundColor: 'white', borderWidth: 1, borderColor: border, padding: 16, borderRadius: 9,
    borderTopRightRadius: 1, gap: 8, overflow: 'hidden' },
  ticketFold: { position: 'absolute', right: -1, top: -1, width: 0, height: 0, borderTopWidth: 22, borderLeftWidth: 22,
    borderTopColor: border, borderLeftColor: 'transparent' },
  ticketCut: { borderTopWidth: 20, borderLeftWidth: 20, borderTopColor: wash },
  ticketNumberRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  ticketHole: { width: 14, height: 14, borderRadius: 7, backgroundColor: wash, borderWidth: 1, borderColor: border },
  ticketNumber: { fontFamily: titleFont, color: ink, fontSize: 43, lineHeight: 46, letterSpacing: -1.2 },
  ticketTitle: { fontFamily: strongFont, fontSize: 17, color: ink },
  ticketSubtitle: { fontFamily: bodyFont, fontSize: 14, color: slate, marginTop: -5 },
  back: { flexDirection: 'row', gap: 7, alignItems: 'center', alignSelf: 'flex-start', minHeight: 40 },
  backText: { fontFamily: strongFont, fontSize: 15, color: purple },
});
