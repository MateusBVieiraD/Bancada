import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bodyFont, purple, strongFont, titleFont } from './visual';

export type BudgetResult = ({ sent: true } | { sent: false; detail: string }) & { retry: boolean };
const failureColor = '#af303b';
type Point = readonly [number, number];

// Anchor each stroke at its starting point so the two segments meet as they are drawn.
function Stroke({from, to, amount}: {from: Point; to: Point; amount: Animated.AnimatedInterpolation<number>}) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  return <View style={{
    position: 'absolute', width: length, height: 6,
    left: (from[0] + to[0] - length) / 2, top: (from[1] + to[1] - 6) / 2,
    transform: [{rotate: Math.atan2(dy, dx) + 'rad'}],
  }}>
    <Animated.View style={[styles.stroke, {transformOrigin: 'left center', transform: [{scaleX: amount}]}]}/>
  </View>;
}

export function BudgetFeedback({result, reduced, busy, onContinue, onRevise}: {
  result: BudgetResult;
  reduced: boolean | null;
  busy: boolean;
  onContinue: () => void;
  onRevise: () => void;
}) {
  const [progress] = useState(() => new Animated.Value(reduced === false ? 0 : 1));
  const [drawnResult, setDrawnResult] = useState<BudgetResult | null>(null);
  useEffect(() => {
    if (reduced !== false) { progress.setValue(1); return; }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 820, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({finished}) => { if (finished) setDrawnResult(result); });
    return () => animation.stop();
  }, [progress, reduced, result]);

  const phase = (start: number, end: number) => progress.interpolate({
    inputRange: [start, end], outputRange: [0, 1], extrapolate: 'clamp',
  });
  const reveal = phase(.52, .9);
  const sent = result.sent;
  const color = sent ? purple : failureColor;
  const disabled = busy || (reduced === false && drawnResult !== result);
  return <View style={[StyleSheet.absoluteFill, result.retry && {backgroundColor: failureColor}]} accessibilityViewIsModal>
    <Animated.View style={[StyleSheet.absoluteFill, {opacity: phase(0, .24), backgroundColor: color}]}/>
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Animated.View aria-hidden style={[styles.seal, {
          opacity: phase(.08, .29),
          transform: [{scale: progress.interpolate({inputRange: [0, .12, .32, .45, 1], outputRange: [.74, .74, 1.04, 1, 1]})}],
        }]}>
          <View style={styles.glyph}>
            <Stroke from={sent ? [8, 33] : [13, 13]} to={sent ? [24, 49] : [51, 51]} amount={phase(.24, .45)}/>
            <Stroke from={sent ? [24, 49] : [51, 13]} to={sent ? [56, 16] : [13, 51]} amount={phase(.45, .72)}/>
          </View>
        </Animated.View>
        <Animated.View style={[styles.copy, {opacity: reveal, transform: [
          {translateY: reveal.interpolate({inputRange: [0, 1], outputRange: [10, 0]})},
        ]}]}>
          <Text accessibilityRole="alert" style={styles.title}>
            {sent ? 'Orçamento enviado com sucesso!' : 'Falha ao enviar o orçamento!'}
          </Text>
          {!result.sent && <Text style={styles.detail}>{result.detail}</Text>}
        </Animated.View>
      </View>
      <Animated.View style={[styles.actions, {opacity: phase(.66, 1)}]}>
        <Pressable accessibilityRole="button" disabled={disabled} onPress={onContinue}
          style={({pressed}) => [styles.primary, (busy || pressed) && styles.dimmed]}>
          <Text style={[styles.actionLabel, {color}]}>{sent ? 'Voltar à OS' : busy ? 'Enviando…' : 'Tentar novamente'}</Text>
        </Pressable>
        {!sent && <Pressable accessibilityRole="button" disabled={disabled} onPress={onRevise} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Revisar orçamento</Text>
        </Pressable>}
      </Animated.View>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  screen: {flex: 1, alignItems: 'center', paddingHorizontal: 22},
  center: {flex: 1, width: '100%', maxWidth: 440, alignItems: 'center', justifyContent: 'center', gap: 24},
  seal: {width: 108, height: 108, alignItems: 'center', justifyContent: 'center'},
  glyph: {width: 64, height: 64},
  stroke: {height: 6, borderRadius: 3, backgroundColor: 'white'},
  copy: {alignItems: 'center', gap: 10},
  title: {fontFamily: titleFont, fontSize: 32, lineHeight: 38, color: 'white', textAlign: 'center'},
  detail: {fontFamily: bodyFont, fontSize: 16, lineHeight: 23, color: 'white', textAlign: 'center'},
  actions: {width: '100%', maxWidth: 400, paddingBottom: 18, gap: 4},
  primary: {backgroundColor: 'white', borderRadius: 26, minHeight: 50, alignItems: 'center', justifyContent: 'center'},
  actionLabel: {fontFamily: strongFont, fontSize: 16},
  secondary: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  secondaryLabel: {fontFamily: strongFont, fontSize: 15, color: 'white'},
  dimmed: {opacity: .75},
});
