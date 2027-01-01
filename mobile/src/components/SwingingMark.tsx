import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

/** 1 ölçekte ölçüler (pt); oranlar `TempoMark` ile aynıdır, kol daha uzundur. */
const BASE = { bar: 46, barWidth: 236, arm: 232, coin: 46, gap: 16, beat: 11, beatMin: 12, beatMax: 56 };
const BASE_HEIGHT = BASE.bar / 2 + BASE.arm + BASE.coin + BASE.gap + BASE.beatMax;
/** İki gün çubuğu arasındaki açı ve paranın yanındaki çubukları uzatma genişliği (derece). */
const STEP = 4.6;
const REACH = 16;
const MAX_ANGLE = 40;

/** Sarkaç: yaklaşık 1,7 sn'de bir gidip gelir, birkaç salınımda durur. */
const SWING = { stiffness: 13.7, damping: 0.85, mass: 1, restDisplacementThreshold: 0.05, restSpeedThreshold: 0.05 };
/** Salınım sönerken rengin sakinleşme süresi (ms). */
const CALM_DOWN = 4200;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Verilen alana sığan ölçek ve paranın ekrandan taşmadan gidebileceği en büyük açı. */
export function swingGeometry(width: number, height: number) {
  const u = Math.min(1.25, height / BASE_HEIGHT);
  const reach = (width / 2 - BASE.coin * u - 8) / (BASE.arm * u);
  const maxAngle = reach >= Math.sin(rad(MAX_ANGLE)) ? MAX_ANGLE : (Math.asin(Math.max(0, reach)) * 180) / Math.PI;
  const inner = (BASE.arm + BASE.coin + BASE.gap) * u;
  const edge = Math.min(MAX_ANGLE + STEP, (Math.asin(Math.min(1, (width / 2 + BASE.beat) / inner)) * 180) / Math.PI);
  const side = Math.floor(edge / STEP);
  return { u, maxAngle, inner, beats: Array.from({ length: side * 2 + 1 }, (_, i) => (i - side) * STEP) };
}

/**
 * Logonun sallanan hâli. Para geçtikçe altındaki gün çubukları uzar. Parmak
 * sarkacı tutar ve çeker; bırakınca salınır, söner. `energy` 0 (sakin) ile 1
 * (en geniş) arasındadır ve zemin rengini verir. Süstür: ekran okuyucudan
 * gizlidir, hareket azaltma açıksa kendiliğinden sallanmaz.
 */
export function SwingingMark({ width, height, energy, testID = 'swinging-mark' }: { width: number; height: number; energy: Animated.Value; testID?: string }) {
  const { color } = useTheme();
  const { u, maxAngle, inner, beats } = swingGeometry(width, height);
  const [angle] = useState(() => new Animated.Value(0));
  const [grip] = useState(() => new Animated.Value(1));
  const reduced = useRef(false);
  const grab = useRef({ active: false, from: null as number | null, finger: 0, angle: 0, speed: 0, at: 0 });

  const release = (velocity: number) => {
    Animated.spring(grip, { toValue: 1, useNativeDriver: true, isInteraction: false }).start();
    if (reduced.current) {
      angle.setValue(0);
      energy.setValue(0);
      return;
    }
    Animated.spring(angle, { toValue: 0, velocity, ...SWING, useNativeDriver: true, isInteraction: false }).start();
    Animated.timing(energy, { toValue: 0, duration: CALM_DOWN, easing: Easing.out(Easing.quad), useNativeDriver: false, isInteraction: false }).start();
  };

  useEffect(() => {
    let live = true;
    const first = maxAngle * 0.8;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => true)
      .then((off) => {
        reduced.current = off;
        if (!live || off || grab.current.active) return;
        angle.setValue(-first);
        energy.setValue(0.8);
        Animated.spring(angle, { toValue: 0, ...SWING, useNativeDriver: true, isInteraction: false }).start();
        Animated.timing(energy, { toValue: 0, duration: CALM_DOWN, easing: Easing.out(Easing.quad), useNativeDriver: false, isInteraction: false }).start();
      });
    return () => {
      live = false;
      angle.stopAnimation();
      energy.stopAnimation();
    };
    // Açılış salınımı bir kez olur; ölçü değişince yinelenmez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Parmağın askı noktasına göre açısı; sağ artıdır. */
  const fingerAngle = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    return (Math.atan2(locationX - width / 2, Math.max(1, locationY - (BASE.bar * u) / 2)) * 180) / Math.PI;
  };
  const hold = (next: number) => {
    angle.setValue(next);
    energy.setValue(maxAngle > 0 ? Math.min(1, Math.abs(next) / maxAngle) : 0);
  };

  const onGrant = (e: GestureResponderEvent) => {
    grab.current = { active: true, from: null, finger: fingerAngle(e), angle: 0, speed: 0, at: e.nativeEvent.timestamp };
    energy.stopAnimation();
    angle.stopAnimation((now) => {
      grab.current.from = now;
      grab.current.angle = now;
      if (grab.current.active) hold(now);
    });
    Animated.spring(grip, { toValue: 1.1, useNativeDriver: true, isInteraction: false }).start();
  };
  const onMove = (e: GestureResponderEvent) => {
    const g = grab.current;
    if (g.from === null) return;
    const next = Math.min(maxAngle, Math.max(-maxAngle, g.from + fingerAngle(e) - g.finger));
    const seconds = Math.max(0.008, (e.nativeEvent.timestamp - g.at) / 1000);
    g.speed = (next - g.angle) / seconds;
    g.angle = next;
    g.at = e.nativeEvent.timestamp;
    hold(next);
  };
  const onEnd = (e: GestureResponderEvent) => {
    const g = grab.current;
    g.active = false;
    // Parmak durup bekledikten sonra bırakıldıysa fırlatma hızı yoktur.
    release(e.nativeEvent.timestamp - g.at > 80 ? 0 : Math.max(-160, Math.min(160, g.speed)));
  };

  const cx = width / 2;
  const pivot = (BASE.bar * u) / 2;
  const coin = BASE.coin * u;
  const beatWidth = BASE.beat * u;
  const beatMin = BASE.beatMin * u;
  const grow = (BASE.beatMax - BASE.beatMin) * u;
  const ink = color.pace.ink;

  return (
    <View
      testID={testID}
      style={{ width, height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {beats.map((at) => {
          const near = (from: number, to: number) =>
            angle.interpolate({ inputRange: [at - REACH, at - REACH / 2, at, at + REACH / 2, at + REACH], outputRange: [from, from + (to - from) * 0.38, to, from + (to - from) * 0.38, from], extrapolate: 'clamp' });
          return (
            <View key={at} style={[styles.spoke, { start: cx - beatWidth / 2, top: pivot, width: beatWidth, height: inner + BASE.beatMax * u, transform: [{ rotate: `${-at}deg` }] }]}>
              <Animated.View needsOffscreenAlphaCompositing style={{ marginTop: inner, opacity: near(0.2, 1) }}>
                {/* Uç yuvarlak kalsın diye çubuk esnetilmez: gövde uzar, alt uç kayar. */}
                <Animated.View style={[styles.stretch, { top: beatMin / 2, height: grow, backgroundColor: ink, transform: [{ scaleY: near(0.001, 1) }] }]} />
                <View style={{ height: beatMin, borderRadius: beatWidth / 2, backgroundColor: ink }} />
                <Animated.View style={[styles.stretch, { top: 0, height: beatMin, borderRadius: beatWidth / 2, backgroundColor: ink, transform: [{ translateY: near(0, grow) }] }]} />
              </Animated.View>
            </View>
          );
        })}
        <Animated.View
          style={[
            styles.spoke,
            styles.arm,
            { start: cx - coin, top: pivot, width: coin * 2, height: BASE.arm * u + coin, transform: [{ rotate: angle.interpolate({ inputRange: [-90, 90], outputRange: ['90deg', '-90deg'] }) }] },
          ]}
        >
          <View style={{ width: BASE.bar * u, height: BASE.arm * u, backgroundColor: ink }} />
          <Animated.View style={[styles.coin, { width: coin * 2, height: coin * 2, transform: [{ scale: grip }] }]}>
            <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: coin, backgroundColor: energy.interpolate({ inputRange: [0, 0.26, 0.3, 1], outputRange: [color.pace.fast, color.pace.fast, color.pace.fill, color.pace.fill], extrapolate: 'clamp' }) }]} />
          </Animated.View>
        </Animated.View>
        <View style={{ alignSelf: 'center', width: BASE.barWidth * u, height: BASE.bar * u, borderRadius: (BASE.bar * u) / 2, backgroundColor: ink }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  spoke: { position: 'absolute', transformOrigin: 'top' },
  arm: { alignItems: 'center' },
  stretch: { position: 'absolute', start: 0, end: 0, transformOrigin: 'top' },
  coin: { position: 'absolute', bottom: 0 },
});
