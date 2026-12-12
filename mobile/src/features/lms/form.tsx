// Shared pieces of the teacher's forms: loading, saving the draft by itself, publishing, and the fields (spec 031, Tasks 6 and 7).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, AppState, Platform, Switch, TextInput, View, type ScrollView } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { randomUUID } from 'expo-crypto';
import { DateTimePickerField } from '@/components/date-time-picker';
import { Icon } from '@/components/icon';
import { Button, Dialog, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { discard } from './files-device';
import { useLms } from './provider';
import { createSaver, type SaveState } from './quiz';
import { classDetail, finalDraft, fromFields, newDraft, toFields, wholeNumber } from './teach';
import type { LmsCourse, LmsDraft, LmsSource } from './types';
import { CardList, LmsRow } from './ui';
import { useSteadyRead } from './use-read';
import { validateDraft, type DraftErrors, type DraftField } from './validate';
import { courseTitle } from './view';

/** The classes, their groups, and the saved draft when the page was opened with one. */
export function useDraftPage() {
  const { draft: id } = useLocalSearchParams<{ draft?: string }>();
  return useSteadyRead(`draft-${id ?? ''}`, async (from) => {
    const courses = from.can.create ? await from.courses('teach') : [];
    const draft = id ? (await from.drafts()).find((d) => d.id === id) : null;
    if (draft === undefined || !courses.length) throw new Error('Not available');
    const groups = Object.fromEntries(await Promise.all(courses.map(async (c) => [c.id, await from.groups(c.id)] as const)));
    return { courses, groups, draft };
  });
}
export type FormProps = { draft: LmsDraft | null; type: LmsDraft['type']; courses: LmsCourse[]; groups: Record<string, string[]>; source: LmsSource; now: number };

/** The draft on screen. Every change is saved by itself after a short rest. A form that was not changed saves nothing. */
export function useDraft({ draft: saved, type, courses, source, now }: FormProps) {
  const { zone } = useLms();
  const [draft, setDraft] = useState(() => saved ?? newDraft({ id: randomUUID(), type, week: courses[0].week, now, zone }));
  const [saving, setSaving] = useState<SaveState>(saved ? 'saved' : 'idle');
  const [errors, setErrors] = useState<DraftErrors>({}), [failed, setFailed] = useState(''), [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<{ draft: LmsDraft; at: number } | null>(null);
  // One operation for the whole form: trying again can never publish twice.
  const [operation] = useState(() => randomUUID());
  // The saver of the quiz, with the whole draft as its one value and no end time.
  const [saver] = useState(() => createSaver({
    save: ({ draft: text }) => source.saveDraft(JSON.parse(text) as LmsDraft), endsAt: Infinity, now: () => Date.now(), onState: setSaving,
    after: (ms, run) => { const timer = setTimeout(run, ms); return () => clearTimeout(timer); },
  }));
  const { moving, tap } = useDoubleTap();
  const latest = useRef(draft), lock = useRef(false);
  // Files from the picker. The draft keeps its own copy, so these go when the form closes. A browser has only the picked file.
  const picked = useRef<string[]>([]);

  useEffect(() => {
    const uris = picked.current, away = AppState.addEventListener('change', (state) => { if (state !== 'active') void saver.flush(); });
    return () => {
      away.remove();
      saver.close();
      if (Platform.OS !== 'web') void saver.flush().then(() => uris.forEach(discard));
    };
  }, [saver]);

  function change(part: Partial<LmsDraft>) {
    if (lock.current) return; // it is being published as it is
    if (part.attachment) picked.current.push(part.attachment.uri);
    latest.current = { ...latest.current, ...part };
    setDraft(latest.current);
    setFailed('');
    const fixed = [...Object.keys(part), ...('opens' in part ? ['due'] : [])];
    setErrors((before) => Object.fromEntries(Object.entries(before).filter(([field]) => !fixed.includes(field))));
    saver.set('draft', JSON.stringify(latest.current), true);
  }
  /** The problems right now, also shown next to their fields. */
  function check(): DraftErrors {
    const at = Date.now(), found = validateDraft(finalDraft(latest.current, at), at);
    setErrors(found);
    return found;
  }
  async function publish() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setFailed('');
    try {
      const at = Date.now(), final = finalDraft(latest.current, at);
      await source.publish(final, operation);
      setPublished({ draft: final, at });
      moving();
    } catch (e) { setFailed(e instanceof Error ? e.message : 'This could not be published. Try again.'); } finally { lock.current = false; setBusy(false); }
  }
  return { draft, change, check, errors, saving, publish, busy, failed, published, flush: saver.flush, moving, tap };
}
/** The main button of the next page is where the last one was. This ignores the second half of a double tap. */
export function useDoubleTap() {
  const moved = useRef(0);
  return { moving: () => { moved.current = Date.now(); }, tap: (run: () => void) => { if (Date.now() - moved.current > 600) run(); } };
}
export const closeForm = () => { if (router.canGoBack()) router.back(); else router.replace('/lms/teach' as never); };

/** Leaving waits for the last save, and asks when it fails. `inner` is the phone's back inside the form, such as closing the preview. */
export function LeaveGuard({ form, inner }: { form: Pick<ReturnType<typeof useDraft>, 'busy' | 'saving' | 'published' | 'flush'>; inner: (() => void) | null }) {
  const navigation = useNavigation(), [leave, setLeave] = useState<{ go: () => void } | null>(null);
  const unsaved = form.saving === 'waiting' || form.saving === 'failed';
  usePreventRemove(inner !== null || (!form.published && (form.busy || unsaved)), ({ data }) => {
    const go = () => navigation.dispatch(data.action);
    if (inner) inner();
    else if (!form.busy) void form.flush().then((saved) => (saved ? go() : setLeave({ go })));
  });
  return <Dialog visible={!!leave} title="Leave without saving?" onClose={() => setLeave(null)} actions={<View style={{ gap: 10 }}>
    <Button title="Stay here" onPress={() => setLeave(null)} />
    <Button title="Leave" secondary onPress={() => leave?.go()} />
  </View>}>Your last changes could not be saved. Free some space on your phone. If you stay here, saving is tried again.</Dialog>;
}

/** The top line of a form: whether the draft is saved, and Preview. It stands beside the close or back button. */
export function FormTop({ saving, onPreview }: { saving: SaveState; onPreview: () => void }) {
  const { colors } = useStudyTheme();
  return <>
    <Txt variant="muted" aria-live="polite" style={{ flex: 1, fontSize: 13.5, textAlign: 'center' }}>
      {saving === 'saved' ? 'Draft saved' : saving === 'failed' ? 'Not saved yet. Trying again.' : ' '}</Txt>
    <Touch label="Preview" onPress={onPreview}><Txt style={{ fontSize: 15, fontFamily: fonts.bold, color: colors.focus }}>Preview</Txt></Touch>
  </>;
}

/** Scrolls to a field and moves the focus there. Each `Spot` must be a direct child of one view. */
export function useSpots() {
  const scroller = useRef<ScrollView>(null), places = useRef(new Map<DraftField, { view: View | null; top: number }>());
  const mark = (field: DraftField, part: Partial<{ view: View | null; top: number }>) => {
    places.current.set(field, { view: null, top: 0, ...places.current.get(field), ...part });
  };
  // After the next layout, because the field may have just been unfolded.
  const show = (field: DraftField) => setTimeout(() => {
    const place = places.current.get(field);
    if (!place?.view) return;
    scroller.current?.scrollTo({ y: Math.max(0, place.top - 8), animated: false });
    if (Platform.OS === 'web') (place.view as unknown as HTMLElement).querySelector<HTMLElement>('input,textarea,button,[role="button"]')?.focus();
    else AccessibilityInfo.sendAccessibilityEvent(place.view, 'focus');
  }, 120);
  return { scroller, mark, show };
}
export function Spot({ field, mark, children }: { field: DraftField; mark: ReturnType<typeof useSpots>['mark']; children: ReactNode }) {
  return <View ref={(view) => mark(field, { view })} onLayout={(e) => mark(field, { top: e.nativeEvent.layout.y })}>{children}</View>;
}

export function FieldError({ children }: { children?: string }) {
  const { colors } = useStudyTheme();
  return children ? <Txt accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>{children}</Txt> : null;
}

type Option<T> = { value: T; label: string; detail?: string };
/** One value from a short list, in a dialog. */
export function SelectField<T extends string | number | null>({ label, value, options, onChange, error, empty = 'Choose' }: {
  label: string; value: T; options: Option<T>[]; onChange: (value: T) => void; error?: string; empty?: string;
}) {
  const { colors } = useStudyTheme(), [open, setOpen] = useState(false);
  const text = options.find((o) => o.value === value)?.label ?? '';
  return <View style={{ gap: 7 }}>
    <Txt variant="label">{label}</Txt>
    <Touch label={`${label}, ${text || 'not set'}`} hint="Opens a list" onPress={() => setOpen(true)}
      style={{ minHeight: 52, borderRadius: 11, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, borderColor: error ? colors.danger : colors.border, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt style={{ flex: 1, color: text ? colors.ink : colors.secondary }}>{text || empty}</Txt><Icon name="chevron" size={18} color={colors.secondary} />
      </View>
    </Touch>
    <FieldError>{error}</FieldError>
    {open && <Dialog visible title={label} onClose={() => setOpen(false)} actions={<View style={{ gap: 14 }}>
      <CardList>{options.map((o) => <LmsRow key={String(o.value)} title={o.label} detail={o.detail} selected={o.value === value}
        label={[o.label, o.detail].filter(Boolean).join(', ').replaceAll(' · ', ', ')} onPress={() => { setOpen(false); onChange(o.value); }} />)}</CardList>
      <Button title="Cancel" secondary onPress={() => setOpen(false)} />
    </View>}>Choose one.</Dialog>}
  </View>;
}

/** A whole number in a small box at the right of its name. */
export function NumberRow({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string }) {
  const { colors, textScale } = useStudyTheme(), [focus, setFocus] = useState(false);
  return <View style={{ gap: 7 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Txt variant="label" style={{ flex: 1 }}>{label}</Txt>
      <TextInput accessibilityLabel={label} value={value} onChangeText={(text) => onChange(String(wholeNumber(text) ?? ''))} keyboardType="number-pad"
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} selectionColor={colors.mintStrong}
        style={{ width: 88, minHeight: 52, borderRadius: 11, borderWidth: 1, borderColor: error ? colors.danger : focus ? colors.focus : colors.border, backgroundColor: colors.surface,
          textAlign: 'center', fontSize: 17 * textScale, fontFamily: fonts.regular, color: colors.ink }} />
    </View>
    <FieldError>{error}</FieldError>
  </View>;
}

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useStudyTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
    <Txt variant="label" style={{ flex: 1 }}>{label}</Txt>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.focus, false: colors.border }} thumbColor={colors.surface} />
  </View>;
}

/** A secondary action inside a form. `dashed` is for adding something. */
export function FormButton({ title, onPress, disabled = false, dashed = false }: { title: string; onPress: () => void; disabled?: boolean; dashed?: boolean }) {
  const { colors } = useStudyTheme();
  return <Touch label={title} onPress={onPress} disabled={disabled} style={{ minHeight: 54, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 10,
    borderColor: dashed ? colors.secondary : colors.border, borderStyle: dashed ? 'dashed' : 'solid', backgroundColor: dashed ? 'transparent' : colors.surface, opacity: disabled ? 0.55 : 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {dashed && <Icon name="plus" size={18} />}
      <Txt style={{ fontSize: 15, fontFamily: fonts.semibold, textAlign: 'center' }}>{title}</Txt>
    </View>
  </Touch>;
}

/** Keeps the less used fields out of the way. */
export function MoreRow({ open, onPress }: { open: boolean; onPress: () => void }) {
  const { colors } = useStudyTheme();
  return <Touch label="More options" expanded={open} onPress={onPress}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Txt variant="label" style={{ flex: 1 }}>More options</Txt><Icon name={open ? 'down' : 'chevron'} size={18} color={colors.secondary} />
    </View>
  </Touch>;
}

// ---- fields that assignments, projects and quizzes share ----

type DraftProps = { draft: LmsDraft; change: (part: Partial<LmsDraft>) => void; error?: string };
/** Another class has its own groups, so a chosen group is cleared. */
export const ClassField = ({ draft, change, error, courses }: DraftProps & { courses: LmsCourse[] }) =>
  <SelectField label="Class" value={draft.courseId} error={error} empty="Choose a class" options={courses.map((c) => ({ value: c.id, label: courseTitle(c), detail: classDetail(c) }))}
    onChange={(courseId) => { if (courseId !== draft.courseId) change({ courseId, group: null }); }} />;
export const WeekField = ({ draft, change, course }: DraftProps & { course: LmsCourse }) =>
  <SelectField label="Week" value={draft.week} onChange={(week) => change({ week })}
    options={Array.from({ length: course.weeks }, (_, i) => ({ value: i + 1, label: `Week ${i + 1}`, detail: i + 1 === course.week ? 'This week' : undefined }))} />;

type DateProps = DraftProps & { now: number; zone: string };
export const DueField = ({ draft, change, error, now, zone }: DateProps) =>
  <DateTimePickerField label="Due" title="When is it due?" value={toFields(draft.due, zone)} now={now} error={error} onChange={(value) => change({ due: fromFields(value, zone) })} />;
export const OpensField = ({ draft, change, error, now, zone }: DateProps) =>
  <DateTimePickerField label="Opens" title="When does it open?" value={toFields(draft.opens, zone)} now={now} error={error} onChange={(value) => change({ opens: fromFields(value, zone) })} />;
