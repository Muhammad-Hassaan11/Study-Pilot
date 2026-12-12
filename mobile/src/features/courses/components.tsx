import { type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Modal } from '@/components/modal';
import { router, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Button, Card, Dialog, LoadError, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { StripBar } from '@/components/offline-strip';
import { NOT_LOADED } from '@/lib/network-error';
import { useStudyTheme } from '@/theme/provider';
import { useCourses } from './provider';
import { type Period } from './model';

export function CoursesGate({ children }: { children: ReactNode }) {
  const { loading, error, refresh, ready } = useCourses();
  if (!ready) return <Screen><PageHeader title="My courses" back={() => router.replace('/workspace')}/><View style={{ gap: 18 }}>{loading ? <><ActivityIndicator/><Txt>Opening your courses…</Txt></> : <><LoadError error={error} loaded={false}/><Button title="Try again" onPress={() => void refresh()}/></>}</View></Screen>;
  return children;
}
export function PeriodPicker({ periods, value, onChange, disabled = false }: { periods: Period[]; value: string; onChange: (id: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const { colors } = useStudyTheme();
  const period = periods.find(p => p.id === value);
  return <><Card><Touch label="Choose academic period" disabled={disabled} onPress={() => setOpen(true)}><View style={{ padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }}><Txt variant="label" style={{ flex: 1 }}>{period?.name ?? 'Choose a period'}</Txt><Icon name="chevron" size={19}/></View></Touch></Card>
    <Modal visible={open} animationType="none" onRequestClose={() => setOpen(false)}><Screen><PageHeader title="Academic period" back={() => setOpen(false)}/><View style={{ gap: 12 }}>{periods.map(p => <Card key={p.id}><Touch label={p.name} selected={p.id === value} onPress={() => { onChange(p.id); setOpen(false); }} style={{ padding: 16, backgroundColor: p.id === value ? colors.mint : colors.surface }}><Txt variant="label">{p.name}</Txt><Txt variant="small">{p.start || 'Start not set'} · {p.end || 'End not set'}</Txt></Touch></Card>)}</View></Screen><StripBar/></Modal>
  </>;
}
export function MissingCourse() {
  return <Screen><PageHeader title="Course unavailable" back={() => router.replace('/courses')}/><Notice>This course is unavailable in your current workspace.</Notice><Button title="My courses" onPress={() => router.replace('/courses')}/></Screen>;
}
export function useDraftGuard(dirty: boolean, saving: boolean) {
  const navigation = useNavigation();
  const [leave, setLeave] = useState<(() => void) | null>(null);
  usePreventRemove(dirty || saving, ({ data }) => { if (!saving) setLeave(() => () => navigation.dispatch(data.action)); });
  useEffect(() => {
    if (Platform.OS !== 'web' || (!dirty && !saving)) return;
    const handler = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, saving]);
  return <Dialog visible={!!leave} title="Discard unsaved changes?" onClose={() => setLeave(null)} actions={<><Button title="Keep editing" onPress={() => setLeave(null)}/><Button title="Discard changes" secondary onPress={() => { const go = leave; setLeave(null); go?.(); }}/></>}>Your changes have not been saved.</Dialog>;
}
export function SavedConflict({ expected, onReview }: { expected: number; onReview: () => void }) {
  const { data } = useCourses();
  if (expected === data.revision) return null;
  return <View style={{ gap: 10 }}><Notice>Saved data changed while you were editing. Your draft is still here. Review the current saved values below before applying your changes.</Notice><Button title="Use my draft with latest saved data" secondary onPress={onReview}/></View>;
}
export function LoadNotice() {
  const { error, refresh, ready } = useCourses();
  if (error === NOT_LOADED) return <LoadError error={error} loaded={ready}/>;
  return error ? <View style={{ gap: 10 }}><Notice error>{error} Showing the last loaded data.</Notice><Button title="Reload saved data" secondary onPress={() => void refresh()}/></View> : null;
}
