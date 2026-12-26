import type { CurrencyCode, DailyRhythm, RhythmDay } from '@tempo/financial-engine';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { money } from '../../lib/amount';
import { formatDayMonth, formatShortDate } from '../../lib/dates';
import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { useScrub } from './useScrub';

/** En büyük gün, plan basamağının bu kadar katından uzunsa çubuğu kesilir. */
const CAP = 3.2;
/** Harcamasız günün tabandaki izi (pt). */
const TICK = 2;

/** Günün çubuk boyu: değerlendirilen + tempo dışı harcama; net iade sıfır sayılır. */
const spentOf = (d: RhythmDay) => Math.max(0, d.judged ?? 0) + Math.max(0, d.exempt ?? 0);

/** Çubuk ölçeği: tek bir büyük gün ötekileri görünmez yapmasın diye üst sınırı vardır. */
export function stripScale(rhythm: DailyRhythm): number {
  const step = Math.max(rhythm.todayLimit, rhythm.fromTomorrow, ...rhythm.days.map((d) => d.plan));
  const cap = step > 0 ? step * CAP : rhythm.max;
  return Math.max(1, Math.min(rhythm.max, cap));
}

/** Seçilen günün tek cümlelik okunuşu; ekranda ve ekran okuyucuda aynı metin. */
export function dayReadout(d: RhythmDay, rhythm: DailyRhythm, currency: CurrencyCode, showLimit: boolean): string {
  const date = formatDayMonth(d.date);
  if (d.phase === 'future') return t('beat.future', { date, x: money(rhythm.fromTomorrow, currency) });
  const net = (d.judged ?? 0) + (d.exempt ?? 0);
  const spent = money(Math.max(0, net), currency);
  const exempt = d.exempt ? ` ${t('beat.exempt', { x: money(d.exempt, currency) })}` : '';
  if (net < 0) return t('beat.refund', { date, x: money(-net, currency) });
  if (d.phase === 'today' && showLimit) return t('beat.today', { x: spent, limit: money(rhythm.todayLimit, currency) }) + exempt;
  return t('beat.past', { date, x: spent, plan: money(d.plan, currency) }) + exempt;
}

/**
 * Günlük vuruş şeridi: dönemin her günü bir çubuk. Geçen günlerde harcama, planı
 * aşan kısım kesik çizgiyle ayrılır; bugünün çerçevesi günlük sınırı, dolgusu
 * harcananı gösterir; kalan günler yarından itibaren düşen günlük tutardır.
 * Rakamların tamamı motorun `dailyRhythm` çıktısıdır.
 *
 * `surface`: `field` tempo alanı üstünde (mürekkep), `card` yüzey üstünde.
 */
export function BeatStrip({
  rhythm,
  currency,
  surface,
  background,
  height = 104,
  isCurrent = true,
  animate = false,
  testID = 'beat-strip',
}: {
  rhythm: DailyRhythm;
  currency: CurrencyCode;
  surface: 'field' | 'card';
  /** Şeridin durduğu zemin; kesik çizgi bu renktedir. */
  background: string;
  height?: number;
  /** Geçmiş dönemde "bugün" ve günlük sınır gösterilmez. */
  isCurrent?: boolean;
  animate?: boolean;
  testID?: string;
}) {
  const { color, space, radius } = useTheme();
  const stacked = useStackedLayout();
  const { days } = rhythm;
  const todayIndex = Math.max(0, days.findIndex((d) => d.phase === 'today'));
  const scrub = useScrub(days.length, todayIndex);
  const beat = useBeat(animate);

  const ink = surface === 'field' ? color.pace.ink : color.chart.barFill;
  const muted = surface === 'field' ? color.pace.inkMuted : color.text.secondary;
  const text = surface === 'field' ? color.pace.ink : color.text.primary;
  const scale = stripScale(rhythm);
  const px = (v: number) => Math.min(height, (Math.max(0, v) / scale) * height);
  const top = { borderTopStartRadius: radius.marker, borderTopEndRadius: radius.marker };

  const selected = scrub.index === null ? null : days[scrub.index]!;
  const selectedText = selected ? dayReadout(selected, rhythm, currency, isCurrent) : null;
  const spentDays = days.filter((d) => d.phase !== 'future');
  const over = spentDays.filter((d) => (d.judged ?? 0) > d.plan).length;
  const summary = t('beat.a11y', { days: spentDays.length, over });
  const position = (todayIndex + 0.5) / days.length;
  const edge = stacked ? 0.34 : 0.2;

  return (
    <View testID={testID} style={{ gap: space[3] }}>
      <View {...scrub.handlers} {...scrub.a11y} accessibilityLabel={summary} accessibilityValue={{ text: selectedText ?? dayReadout(days[todayIndex]!, rhythm, currency, isCurrent) }} testID={`${testID}-plot`}>
        <View style={[styles.row, { height }]} pointerEvents="none">
          {days.map((d, i) => {
            const isSelected = scrub.index === i;
            const dim = scrub.index !== null && !isSelected ? 0.45 : 1;
            const from = (i / days.length) * 0.55;
            const scaleY = beat.interpolate({ inputRange: [from, from + 0.45], outputRange: [0, 1], extrapolate: 'clamp' });
            return (
              <View key={d.date} style={styles.column}>
                <Animated.View style={[styles.bar, { opacity: dim, transform: [{ scaleY }] }]}>
                  {d.phase === 'future' ? (
                    <View style={[top, { height: Math.max(TICK, px(rhythm.fromTomorrow)), backgroundColor: ink, opacity: isSelected ? 0.4 : 0.18 }]} />
                  ) : d.phase === 'today' && isCurrent ? (
                    <TodayBar spent={px(spentOf(d))} limit={px(rhythm.todayLimit)} ink={ink} fill={surface === 'field' ? color.pace.fill : color.bg.surface} line={background} radius={radius.marker} />
                  ) : (
                    <PastBar judged={px(d.judged ?? 0)} exempt={px(d.exempt ?? 0)} plan={px(d.plan)} capped={spentOf(d) > scale} height={height} ink={ink} line={background} radius={radius.marker} />
                  )}
                </Animated.View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Seçim varken eksenin yerini günün okunuşu alır; yükseklik değişmez, sayfa zıplamaz. */}
      <View style={styles.axis} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID={`${testID}-axis`}>
        {selectedText ? (
          <ThemedText variant="caption" style={{ color: text }} testID={`${testID}-readout`}>
            {selectedText}
          </ThemedText>
        ) : (
          <>
            <View style={styles.ends}>
              <ThemedText variant="caption" style={{ color: muted, opacity: isCurrent && position < edge ? 0 : 1 }}>
                {formatShortDate(days[0]!.date)}
              </ThemedText>
              <ThemedText variant="caption" style={{ color: muted, opacity: isCurrent && position > 1 - edge ? 0 : 1 }}>
                {formatShortDate(days.at(-1)!.date)}
              </ThemedText>
            </View>
            {isCurrent ? (
              <View style={[styles.today, StyleSheet.absoluteFill]}>
                <View style={{ flex: position }} />
                <View style={stacked ? styles.todayWide : styles.todayLabel}>
                  <ThemedText variant="caption" numberOfLines={1} style={{ color: text }}>
                    {t('today.legend.today')}
                  </ThemedText>
                </View>
                <View style={{ flex: 1 - position }} />
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

function PastBar({ judged, exempt, plan, capped, height, ink, line, radius }: { judged: number; exempt: number; plan: number; capped: boolean; height: number; ink: string; line: string; radius: number }) {
  if (judged + exempt < TICK) return <View style={{ height: TICK, backgroundColor: ink }} />;
  const total = Math.min(height, judged + exempt);
  const lower = Math.min(judged, total);
  return (
    <View style={{ height: total }}>
      {exempt >= TICK && lower < total ? (
        <View style={{ flex: 1, backgroundColor: ink, opacity: 0.45, borderTopStartRadius: radius, borderTopEndRadius: radius, marginBottom: lower >= TICK ? 2 : 0 }} />
      ) : null}
      {lower >= TICK ? (
        <View style={{ height: exempt >= TICK && lower < total ? lower - 2 : lower, backgroundColor: ink, borderTopStartRadius: exempt >= TICK ? 0 : radius, borderTopEndRadius: exempt >= TICK ? 0 : radius }} />
      ) : null}
      {/* Planı aşan kısım plan hizasında ayrılır. */}
      {lower > plan + 4 && plan > 2 ? <View style={[styles.cut, { bottom: plan - 1, backgroundColor: line }]} /> : null}
      {/* Ölçeğe sığmayan gün: tepede eğik kesik. */}
      {capped ? <View style={[styles.cut, styles.break, { top: 9, backgroundColor: line }]} /> : null}
    </View>
  );
}

function TodayBar({ spent, limit, ink, fill, line, radius }: { spent: number; limit: number; ink: string; fill: string; line: string; radius: number }) {
  const total = Math.max(spent, limit, 8);
  const over = spent > limit;
  return (
    <View style={{ height: total, marginHorizontal: -1 }}>
      <View style={[styles.outline, { borderColor: ink, backgroundColor: fill, borderTopStartRadius: radius + 1, borderTopEndRadius: radius + 1 }]}>
        <View style={{ height: over ? '100%' : Math.max(0, spent - 2), backgroundColor: ink }} />
      </View>
      {over && limit > 3 && spent > limit + 4 ? <View style={[styles.cut, { bottom: limit - 1, backgroundColor: line }]} /> : null}
    </View>
  );
}

/** Açılışta çubuklar bir kez soldan sağa yükselir; hareket azaltma açıksa hemen yerindedir. */
function useBeat(animate: boolean): Animated.Value {
  const { duration } = useTheme();
  const [value] = useState(() => new Animated.Value(animate ? 0 : 1));
  useEffect(() => {
    if (!animate) return;
    let live = true;
    const settle = () => value.setValue(1);
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!live || reduced) return settle();
        Animated.timing(value, { toValue: 1, duration: duration.beat * 2, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false }).start();
      })
      .catch(settle);
    return () => {
      live = false;
      value.stopAnimation();
    };
  }, [animate, value, duration.beat]);
  return value;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1.5 },
  bar: { transformOrigin: 'bottom' },
  cut: { position: 'absolute', start: 0, end: 0, height: 2 },
  break: { height: 3, transform: [{ rotate: '-20deg' }, { scaleX: 1.4 }] },
  outline: { flex: 1, borderWidth: 2, borderBottomWidth: 0, justifyContent: 'flex-end', overflow: 'hidden' },
  axis: { minHeight: 18, justifyContent: 'center' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  today: { flexDirection: 'row', alignItems: 'center' },
  todayLabel: { width: 64, marginHorizontal: -32, alignItems: 'center' },
  todayWide: { width: 140, marginHorizontal: -70, alignItems: 'center' },
});
