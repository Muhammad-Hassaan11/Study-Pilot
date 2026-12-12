import { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, Linking, Platform, AppState } from 'react-native';
import { Modal } from '@/components/modal';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';

import { useActivities } from './context';
import {
  session,
  types,
  reliable,
  append,
  km,
  clock,
  type Fix,
  type Kind,
} from './model';
import {
  watchFix,
  track,
  stopTracking,
  trackingMessage,
  foregroundSession,
} from './tracker';
import {
  Page,
  Label,
  Action,
  IconBtn,
  back,
  go,
  styles,
  green,
  Metrics,
  sage,
} from './ui';
import { RouteMap } from './map';
function useKind() {
  const { kind } = useLocalSearchParams<{ kind?: Kind }>();
  return kind && types.includes(kind) ? kind : 'Run';
}
const icons = ['run', 'walk', 'bike', 'hiking'] as const;
export function Choose() {
  const initial = useKind(),
    [kind, set] = useState<Kind>(initial),
    { book, run } = useActivities();
  return (
    <Page
      bar=""
      footer={
        <Action
          title="Continue"
          onPress={() =>
            void run(async () =>
              go(
                book.enabled &&
                  (await Location.getForegroundPermissionsAsync()).granted
                  ? 'ready'
                  : 'permission',
                { kind },
                true,
              ),
            )
          }
        />
      }
    >
      <Label big>Start activity</Label>
      <Label>Choose the type of activity you want to do.</Label>
      {types.map((k, i) => (
        <Pressable
          key={k}
          accessibilityRole="radio"
          accessibilityState={{ checked: k === kind }}
          onPress={() => set(k)}
          style={[
            styles.box,
            styles.row,
            {
              backgroundColor: k === kind ? sage : 'transparent',
              minHeight: 76,
            },
          ]}
        >
          <Icon name={icons[i]} size={30} color={green} />
          <View style={{ flex: 1 }}>
            <Label>{k}</Label>
            <Text>Track with GPS</Text>
          </View>
          <Icon
            name={k === kind ? 'radiobox-marked' : 'radiobox-blank'}
            size={24}
            color={green}
          />
        </Pressable>
      ))}
    </Page>
  );
}
export function Permission() {
  const kind = useKind(),
    { from } = useLocalSearchParams<{ from?: string }>(),
    { run, change } = useActivities(),
    [permission, setPermission] = useState<Location.LocationPermissionResponse | null>(null),
    [servicesOn, setServicesOn] = useState(true),
    [attempted, setAttempted] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = async () => {
        const [p, services] = await Promise.all([
          Location.getForegroundPermissionsAsync(),
          Location.hasServicesEnabledAsync(),
        ]);
        if (active) {
          setPermission(p);
          setServicesOn(services);
        }
      };
      void refresh().catch(() => {});
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh().catch(() => {});
      });
      return () => {
        active = false;
        sub.remove();
      };
    }, []),
  );
  const blocked = permission?.granted === false && !permission.canAskAgain;
  const actionTitle = blocked
    ? 'Open app settings'
    : permission?.granted
      ? servicesOn
        ? 'Continue'
        : 'Check location'
      : 'Allow location';
  return (
    <Page
      footer={
        <>
          <Action
            title={actionTitle}
            onPress={() =>
              void run(async () => {
                if (blocked && Platform.OS !== 'web') {
                  await Linking.openSettings();
                  return;
                }
                const p = permission?.granted
                  ? permission
                  : await Location.requestForegroundPermissionsAsync();
                setAttempted(true);
                setPermission(p);
                if (!p.granted) {
                  return;
                }
                const services = await Location.hasServicesEnabledAsync();
                setServicesOn(services);
                if (!services) return;
                await change((b) => ({ ...b, enabled: true }));
                if (from === 'home') back();
                else go('ready', { kind }, true);
              })
            }
          />
          <Action
            outline
            title="Log manually"
            onPress={() => go('manual', { kind })}
          />
        </>
      }
    >
      <View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
          gap: 16,
        }}
      >
        <Icon name="map-marker-radius-outline" color={green} size={100} />
        <Label big>{blocked ? 'Location access denied' : 'Allow location'}</Label>
        <Label>Use your location to record this {kind.toLowerCase()}.</Label>
        {blocked ? (
          <Label>
            In phone settings, open Kaivo permissions and allow Location
            while using the app. Then return here and tap Continue.
          </Label>
        ) : permission?.granted && !servicesOn ? (
          <Label>Turn on Location on your phone, then tap Check location.</Label>
        ) : attempted && permission && !permission.granted ? (
          <Label>Location was denied. Allow it to record a route, or log manually.</Label>
        ) : null}
      </View>
    </Page>
  );
}
export function Ready() {
  const kind = useKind(),
    { run, change, owner, book, pending } = useActivities(),
    [point, set] = useState<Fix | null>(null),
    [issue, setIssue] = useState(''),
    [now, tick] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      let sub: Location.LocationSubscription | undefined;
      void watchFix(
        (p) => {
          if (alive) {
            set(p);
            setIssue('');
          }
        },
        () => {
          if (alive) setIssue('GPS unavailable');
        },
      )
        .then((s) => {
          if (alive) sub = s;
          else s.remove();
        })
        .catch(() => {
          if (alive) setIssue('Location unavailable');
        });
      const timer = setInterval(() => tick(Date.now()), 1000);
      return () => {
        alive = false;
        sub?.remove();
        clearInterval(timer);
      };
    }, []),
  );
  const good = point && reliable(point) && now - point.time < 20000 && !issue;
  const start = () =>
    run(async () => {
      if (book.draft) {
        go('recovery', {}, true);
        return;
      }
      if (!point || !good) throw Error('Waiting for a reliable GPS position.');
      const d = session(randomUUID(), kind, point.time);
      await change((b) => {
        if (b.draft) throw Error('A draft already exists.');
        return { ...b, draft: append(d, point) };
      });
      try {
        await track(owner, d.id);
        go('live', {}, true);
      } catch (e) {
        go('recovery', {}, true);
        throw e;
      }
    });
  return (
    <Page
      bar={null}
      scroll={false}
      footer={
        <>
          <Action
            disabled={!good || pending}
            title={'Start ' + kind.toLowerCase()}
            onPress={() => void start()}
          />
          {!good && (
            <Action
              outline
              title="Log manually"
              onPress={() => go('manual', { kind })}
            />
          )}
        </>
      }
    >
      <View style={styles.bar}>
        <IconBtn name="arrow-left" label="Back" onPress={back} />
        <Pressable onPress={() => go('type', { kind }, true)}>
          <Label>Type　{kind} ﹀</Label>
        </Pressable>
        <View style={{ width: 44 }} />
      </View>
      <View style={{ flex: 1 }}>
        <RouteMap points={point && reliable(point) ? [point] : []} />
        <View
          style={{
            alignSelf: 'flex-start',
            margin: 12,
            backgroundColor: 'white',
            padding: 9,
            borderRadius: 12,
          }}
          accessible
          accessibilityLabel={good ? 'GPS connected' : 'Seeking GPS'}
        >
          <Icon
            name={good ? 'signal-cellular-3' : 'signal-cellular-outline'}
            size={24}
            color={good ? green : '#ac731a'}
          />
          {!good && <Text>{issue || 'Finding your location…'}</Text>}
        </View>
      </View>
    </Page>
  );
}
function useFinalize() {
  const { change, run, book } = useActivities();
  return () =>
    run(async () => {
      const id = book.draft?.id;
      if (!id) return;
      await change((b) => {
        if (b.draft?.id !== id) return b;
        const saved = { ...b.draft, state: 'saved' as const };
        return {
          ...b,
          draft: null,
          saved: [saved, ...b.saved.filter((a) => a.id !== id)].sort(
            (a, c) => c.start - a.start,
          ),
        };
      });
      await stopTracking();
      go('result', { id }, true);
    });
}
export function Live() {
  const { book, owner, run, change } = useActivities(),
    d = book.draft,
    finish = useFinalize();
  const id = d?.id;
  useEffect(() => {
    if (id && foregroundSession !== id) go('recovery', {}, true);
  }, [id]);
  const [sheet, setSheet] = useState(false),
    [showSignal, setSignal] = useState(false),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!d)
    return (
      <Page>
        <Action title="Activities" onPress={() => go('home', {}, true)} />
      </Page>
    );
  const paused = d.state === 'paused',
    good = now - d.checkpoint < 30000 && d.points.at(-1)?.segment === d.segment;
  const toggle = () =>
    run(async () => {
      const state = paused ? 'recording' : 'paused';
      await change((b) =>
        b.draft?.id === d.id
          ? {
              ...b,
              draft: {
                ...b.draft,
                state,
                checkpoint: Date.now(),
                segment: b.draft.segment + 1,
              },
            }
          : b,
      );
      if (paused) {
        await track(owner, d.id);
      } else {
        await stopTracking(d.id);
      }
    });
  return (
    <Page
      bar={null}
      scroll={false}
      footer={
        <Action outline title="⚑  Finish" onPress={() => setSheet(true)} />
      }
    >
      <Metrics live s={d} elapsed={(Math.max(now, d.start) - d.start) / 1000} />
      <View style={{ flex: 1 }}>
        <RouteMap points={d.points} muted={paused} />
        <View style={[styles.bar, { alignItems: 'flex-start' }]}>
          <IconBtn
            name={good ? 'signal-cellular-3' : 'signal-cellular-outline'}
            label={good ? 'GPS connected' : 'Weak GPS'}
            onPress={() => setSignal(!showSignal)}
          />
          <IconBtn
            name={paused ? 'play' : 'pause'}
            label={paused ? 'Resume' : 'Pause'}
            onPress={() => void toggle()}
          />
        </View>
        {(showSignal || (!good && !paused) || !!trackingMessage) && (
          <Text
            style={{
              alignSelf: 'flex-start',
              margin: 8,
              backgroundColor: sage,
              padding: 6,
            }}
          >
            {[
              good ? 'GPS connected' : 'Waiting for a reliable position',
              trackingMessage,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        )}
      </View>
      <Modal visible={sheet} transparent onRequestClose={() => setSheet(false)}>
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: '#0007',
          }}
        >
          <View
            style={{
              padding: 24,
              gap: 12,
              backgroundColor: '#faf7ef',
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
            }}
          >
            <Label big>Finish this {d.kind.toLowerCase()}?</Label>
            <Action
              title="Finish and save"
              onPress={() => {
                setSheet(false);
                void finish();
              }}
            />
            <Action
              outline
              title="Keep recording"
              onPress={() => {
                setSheet(false);
                if (paused) void toggle();
              }}
            />
          </View>
        </View>
      </Modal>
    </Page>
  );
}
export function Recovery() {
  const { book, change, run } = useActivities(),
    d = book.draft,
    finish = useFinalize(),
    [confirm, setConfirm] = useState(false);
  const id = d?.id;
  useEffect(() => {
    if (id && foregroundSession !== id) void stopTracking().catch(() => {});
  }, [id]);
  if (!d)
    return (
      <Page>
        <Action title="Activities" onPress={() => go('home', {}, true)} />
      </Page>
    );
  return (
    <Page
      bar="Activities"
      footer={
        <>
          <Action title="Save draft" onPress={() => void finish()} />
          <Action
            outline
            title={confirm ? 'Confirm discard' : 'Discard draft'}
            onPress={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              void run(async () => {
                await change((b) =>
                  b.draft?.id === d.id ? { ...b, draft: null } : b,
                );
                await stopTracking();
                go('home', {}, true);
              });
            }}
          />
          {confirm && (
            <Action
              outline
              title="Keep draft"
              onPress={() => setConfirm(false)}
            />
          )}
        </>
      }
    >
      <View style={styles.metrics}>
        <Label>
          {km(d.meters)} km　 │　 {clock(d.seconds)} Moving time
        </Label>
      </View>
      <View style={[styles.box, { backgroundColor: sage }]}>
        <Label>Saved on this device</Label>
      </View>
      <View style={styles.map}>
        <RouteMap points={d.points} />
      </View>
      <Label big>Recover your {d.kind.toLowerCase()}</Label>
      <Label>Your {d.kind.toLowerCase()} is ready to continue or save.</Label>
    </Page>
  );
}
