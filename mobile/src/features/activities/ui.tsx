import { Text, Pressable, View, ScrollView, StyleSheet } from 'react-native';
import { StripSafeArea as SafeAreaView } from '@/components/offline-strip';
import { usePull } from '@/components/ui';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { type Session, km, clock, average, week } from './model';
export const green = '#063e2b',
  cream = '#faf7ef',
  sage = '#e7efe0';
export const go = (
  page: string,
  params: Record<string, string> = {},
  replace = false,
) => {
  const href = {
    pathname: page === 'home' ? '/activities' : '/activities/' + page,
    params,
  } as Href;
  if (replace) router.replace(href);
  else router.push(href);
};
export function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/workspace' as Href);
}
export function Label({
  children,
  big = false,
}: {
  children: ReactNode;
  big?: boolean;
}) {
  return (
    <Text
      style={{
        color: green,
        fontSize: big ? 32 : 16,
        fontFamily: big ? 'serif' : 'DMSans_500Medium',
        fontWeight: big ? 'bold' : undefined,
      }}
    >
      {children}
    </Text>
  );
}
export function Action({
  title,
  onPress,
  outline = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  outline?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: outline ? cream : green,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
    >
      <Text
        style={{
          color: outline ? green : 'white',
          fontSize: 17,
          fontWeight: '700',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function IconBtn({
  name,
  label,
  onPress,
}: {
  name: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.icon}
    >
      <Icon name={name} size={24} color={green} />
    </Pressable>
  );
}
export function Page({
  children,
  bar = 'Kaivo Activities',
  scroll = true,
  footer,
}: {
  children: ReactNode;
  bar?: string | null;
  scroll?: boolean;
  footer?: ReactNode;
}) {
  const pull = usePull();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cream }}>
      {bar !== null && (
        <View style={styles.bar}>
          <IconBtn name="arrow-left" label="Back" onPress={back} />
          <Label>{bar}</Label>
          <View style={{ width: 44 }} />
        </View>
      )}
      {scroll ? (
        <ScrollView
          refreshControl={pull}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 14, flexGrow: 1 }}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
      {footer && <View style={{ padding: 12, gap: 8 }}>{footer}</View>}
    </SafeAreaView>
  );
}
export function Metrics({
  s,
  live = false,
  elapsed,
}: {
  s: Session;
  live?: boolean;
  elapsed?: number;
}) {
  const items = [
    ['Distance', km(s.meters) + ' km'],
    [live ? 'Elapsed' : 'Moving time', clock(elapsed ?? s.seconds)],
    [s.kind === 'Cycle' ? 'Avg speed' : 'Avg pace', average(s)],
  ];
  return (
    <View style={styles.metrics}>
      {items.map(([l, v]) => (
        <View key={l} style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, color: green }}>{l}</Text>
          <Text style={{ fontWeight: '700', fontSize: 19, color: green }}>
            {v}
          </Text>
        </View>
      ))}
    </View>
  );
}
export function Chart({ data }: { data: ReturnType<typeof week> }) {
  return (
    <View
      style={{
        height: 116,
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingVertical: 6,
      }}
    >
      {/* Monday first; days is indexed by weekday, Sunday first. */}
      {[1, 2, 3, 4, 5, 6, 0].map((i) => [data.days[i], i] as const).map(([m, i]) => (
        <View
          key={i}
          accessible
          accessibilityLabel={
            [
              'Sunday',
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday',
            ][i] +
            ' ' +
            km(m) +
            ' km'
          }
          style={{ flex: 1, alignItems: 'center' }}
        >
          {data.count > 0 && (
            <Text style={{ fontSize: 12, color: green }}>
              {(m / 1000).toFixed(1)}
            </Text>
          )}
          <View
            style={{
              height: (m / Math.max(1, ...data.days)) * 66,
              width: '67%',
              backgroundColor: '#6fdc8c',
              borderTopLeftRadius: 5,
              borderTopRightRadius: 5,
            }}
          />
          <Text
            style={{
              textAlign: 'center',
              width: '100%',
              borderTopWidth: 1,
              borderColor: '#a7bcaa',
              fontSize: 11,
              paddingTop: 4,
              color: green,
            }}
          >
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][i]}
          </Text>
        </View>
      ))}
    </View>
  );
}
export const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
  },
  icon: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metrics: {
    flexDirection: 'row',
    padding: 12,
    gap: 7,
    backgroundColor: '#f3efe5',
    borderRadius: 12,
  },
  box: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd4c6',
    padding: 14,
    gap: 8,
  },
  input: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a7bcaa',
    color: green,
    minHeight: 46,
  },
  map: { height: 215, overflow: 'hidden', borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
