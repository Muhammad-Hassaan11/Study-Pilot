// Dates and times are chosen from dropdowns, never typed (owner rule 2026-12-12, spec mobile/031 rule 11).
// A field opens a small dialog with three dropdowns; nothing changes until Done.
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Modal } from '@/components/modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { localParts } from '@/features/planner/time';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { MONTHS, dateSentence, dateTimeSentence, formatDate, formatTime, lastDay, lastMonth, limitDate, minuteOptions, pad, parseDate, parseTime, timeSentence, yearOptions, type DateParts, type Period, type TimeParts, type YearRange } from './date-time';
import { Icon } from './icon';
import { StripBar } from './offline-strip';
import { Button, Dialog, Screen, Touch, Txt } from './ui';

type FieldProps = { label: string; value: string; onChange: (value: string) => void; error?: string; disabled?: boolean; optional?: boolean };
type PickerProps = { title: string; value: string; onChange: (value: string) => void; onClose: () => void; optional?: boolean };
type Option<T> = { value: T; label: string };
const numbers = (from: number, to: number): Option<number>[] => Array.from({ length: to - from + 1 }, (_, i) => ({ value: from + i, label: String(from + i) }));
const HOURS = [12, ...Array.from({ length: 11 }, (_, i) => i + 1)].map(value => ({ value, label: String(value) }));
const PERIODS: Option<Period>[] = [{ value: 'AM', label: 'AM' }, { value: 'PM', label: 'PM' }];

/** `years` widens the year list (default: last year to five years ahead). `max` (YYYY-MM-DD) is the latest day offered. */
type DateLimits = { years?: YearRange; max?: string };
export function DatePickerField({ years, max, ...field }: FieldProps & DateLimits) {
  const [open, setOpen] = useState(false);
  const chosen = parseDate(field.value);
  const text = chosen ? shortDate(chosen) : '';
  return <>
    <FieldBox {...field} icon="calendar" text={text} empty="Choose date" onPress={() => setOpen(true)} />
    {open && <DatePickerDialog title={field.label} value={field.value} onChange={field.onChange} onClose={() => setOpen(false)} optional={field.optional} years={years} max={max} />}
  </>;
}
export function TimePickerField(field: FieldProps) {
  const [open, setOpen] = useState(false);
  const chosen = parseTime(field.value);
  return <>
    <FieldBox {...field} icon="clock" text={chosen ? clock(chosen) : ''} empty="Choose time" onPress={() => setOpen(true)} />
    {open && <TimePickerDialog title={field.label} value={field.value} onChange={field.onChange} onClose={() => setOpen(false)} optional={field.optional} />}
  </>;
}

/** The date dialog on its own, for a screen with its own button. Mount it only while it is open. */
export function DatePickerDialog({ years, max, ...picker }: PickerProps & DateLimits) {
  const today = useToday(usePlannerClock());
  const [date, setDate] = useState<DateParts>(() => limitDate(parseDate(picker.value) ?? today, parseDate(max ?? '')));
  return <PickerDialog {...picker} clear="Clear date" help="Choose the day, month and year." sentence={dateSentence(date, today)} result={formatDate(date)}>
    <DateDropdowns date={date} thisYear={today.year} years={years} max={max} onChange={setDate} />
  </PickerDialog>;
}
function TimePickerDialog(picker: PickerProps) {
  const [time, setTime] = useState<TimeParts>(() => parseTime(picker.value) ?? { hour: 9, minute: 0, period: 'AM' });
  return <PickerDialog {...picker} clear="Clear time" help="Choose the hour, minute and AM or PM." sentence={timeSentence(time)} result={formatTime(time)}>
    <TimeDropdowns time={time} onChange={setTime} />
  </PickerDialog>;
}

export type DateTimeValue = { date: string; time: string };
/**
 * A date and time together: one row in the form that opens a full page with both sets of dropdowns and one sentence.
 * `now` is the current time in ms (for example from usePlannerClock). `banner` is shown at the top of the page.
 * With no value the page starts at 11:59 PM today.
 */
export function DateTimePickerField({ label, title, value, onChange, now, years, banner, error, disabled, optional }: {
  label: string; title: string; value: DateTimeValue | null; onChange: (value: DateTimeValue | null) => void; now: number;
  years?: YearRange; banner?: ReactNode; error?: string; disabled?: boolean; optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const date = parseDate(value?.date ?? ''), time = parseTime(value?.time ?? '');
  const close = () => setOpen(false);
  return <>
    <FieldBox label={label} error={error} disabled={disabled} icon="calendar" text={date && time ? `${shortDate(date)}, ${clock(time)}` : ''} empty="Choose date and time" onPress={() => setOpen(true)} />
    {open && <Modal visible animationType="none" onRequestClose={close}>
      <DateTimePage label={label} title={title} date={date} time={time} now={now} years={years} banner={banner} onClose={close}
        onDone={next => { onChange(next); close(); }} onClear={optional && value ? () => { onChange(null); close(); } : undefined} />
      <StripBar />
    </Modal>}
  </>;
}
function DateTimePage({ label, title, now, years, banner, onClose, onDone, onClear, ...initial }: {
  label: string; title: string; date: DateParts | null; time: TimeParts | null; now: number; years?: YearRange; banner?: ReactNode;
  onClose: () => void; onDone: (value: DateTimeValue) => void; onClear?: () => void;
}) {
  const today = useToday(now);
  const [date, setDate] = useState<DateParts>(initial.date ?? today);
  const [time, setTime] = useState<TimeParts>(initial.time ?? { hour: 11, minute: 59, period: 'PM' });
  return <Screen decorated={false} footer={<Button title="Done" onPress={() => onDone({ date: formatDate(date), time: formatTime(time) })} />}>
    {banner}
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Touch label="Close" onPress={onClose} style={{ marginLeft: -12, alignItems: 'center' }}><Icon name="close" size={20} /></Touch>
      <Txt variant="small" style={{ flex: 1, textAlign: 'center', marginRight: 32 }}>{label}</Txt>
    </View>
    <View style={{ gap: 20, paddingTop: 8 }}>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 26 }}>{title}</Txt>
      <View style={{ gap: 8 }}>
        <Txt style={{ fontSize: 15, fontFamily: fonts.semibold }}>Date</Txt>
        <View style={rowStyle}><DateDropdowns date={date} thisYear={today.year} years={years} onChange={setDate} /></View>
      </View>
      <View style={{ gap: 8 }}>
        <Txt style={{ fontSize: 15, fontFamily: fonts.semibold }}>Time</Txt>
        <View style={rowStyle}><TimeDropdowns time={time} onChange={setTime} /></View>
      </View>
      <Txt variant="muted" accessibilityLiveRegion="polite">{dateTimeSentence(date, time, today)}</Txt>
      {onClear && <Button title="Clear date and time" secondary onPress={onClear} />}
    </View>
  </Screen>;
}

const rowStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
const shortDate = (d: DateParts) => new Date(d.year, d.month - 1, d.day, 12).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const clock = (t: TimeParts) => `${t.hour}:${pad(t.minute)} ${t.period}`;
/** The day it is in the student's study timezone. */
function useToday(now: number) {
  const { profile } = useFoundation();
  return parseDate(localParts(now, profile?.timezone || 'UTC').date)!;
}
function DateDropdowns({ date, thisYear, years, max, onChange }: { date: DateParts; thisYear: number; onChange: (date: DateParts) => void } & DateLimits) {
  const latest = parseDate(max ?? '');
  const change = (part: Partial<DateParts>) => onChange(limitDate({ ...date, ...part }, latest));
  const yearList = yearOptions(thisYear, date.year, years).filter(y => !latest || y <= latest.year);
  return <>
    <Dropdown label="Day" width={56} value={date.day} options={numbers(1, lastDay(date.year, date.month, latest))} onChange={day => change({ day })} />
    <Dropdown label="Month" width={112} value={date.month} options={MONTHS.slice(0, lastMonth(date.year, latest)).map((label, i) => ({ value: i + 1, label }))} onChange={month => change({ month })} />
    <Dropdown label="Year" width={76} value={date.year} options={yearList.map(value => ({ value, label: String(value) }))} onChange={year => change({ year })} />
  </>;
}
function TimeDropdowns({ time, onChange }: { time: TimeParts; onChange: (time: TimeParts) => void }) {
  const change = (part: Partial<TimeParts>) => onChange({ ...time, ...part });
  // The stored minute stays in the list while the picker is open, so it can be chosen again.
  const [minutes] = useState(() => minuteOptions(time.minute).map(value => ({ value, label: pad(value) })));
  return <>
    <Dropdown label="Hour" width={64} value={time.hour} options={HOURS} onChange={hour => change({ hour })} />
    <Dropdown label="Minute" width={64} value={time.minute} options={minutes} onChange={minute => change({ minute })} />
    <Dropdown label="AM or PM" width={70} value={time.period} options={PERIODS} onChange={period => change({ period })} />
  </>;
}

function FieldBox({ label, error, disabled, icon, text, empty, onPress }: Pick<FieldProps, 'label' | 'error' | 'disabled'> & { icon: 'calendar' | 'clock'; text: string; empty: string; onPress: () => void }) {
  const { colors } = useStudyTheme();
  return <View style={{ gap: 6 }}>
    <Txt style={{ fontFamily: fonts.semibold }}>{label}</Txt>
    <Touch label={`Choose ${label}, ${text || 'not set'}`} disabled={disabled} onPress={onPress} style={{ padding: 12, borderWidth: 1, borderColor: error ? colors.danger : colors.border, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={icon} /><Txt style={{ flex: 1 }}>{text || empty}</Txt><Icon name="down" size={16} /></View>
    </Touch>
    {!!error && <Txt accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>{error}</Txt>}
  </View>;
}
function PickerDialog({ title, value, onChange, onClose, optional, clear, help, sentence, result, children }: PickerProps & { clear: string; help: string; sentence: string; result: string; children: ReactNode }) {
  const finish = (next: string) => { onChange(next); onClose(); };
  return <Dialog visible title={title} onClose={onClose} actions={<View style={{ gap: 12 }}>
    <View style={rowStyle}>{children}</View>
    <Txt variant="muted" accessibilityLiveRegion="polite">{sentence}</Txt>
    <Button title="Done" onPress={() => finish(result)} />
    {optional && !!value && <Button title={clear} secondary onPress={() => finish('')} />}
    <Button title="Cancel" secondary onPress={onClose} />
  </View>}>{help}</Dialog>;
}

/** One dropdown: a button with the current value, and a short list at the bottom of the screen. */
function Dropdown<T extends string | number>({ label, width, value, options, onChange }: { label: string; width: number; value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  const { colors, textScale } = useStudyTheme(), { fontScale } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const text = options.find(o => o.value === value)?.label ?? String(value);
  // The smallest width grows with the text size, so large text moves to a new row and is never cut.
  return <>
    <Touch label={`${label}: ${text}`} hint="Opens a list" onPress={() => setOpen(true)} style={{ flexGrow: 1, flexBasis: width * Math.max(1, textScale * fontScale), maxWidth: '100%', minHeight: 48, paddingHorizontal: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><Txt style={{ fontSize: 15, fontFamily: fonts.medium }}>{text}</Txt><Icon name="down" size={14} color={colors.secondary} /></View>
    </Touch>
    {open && <OptionList label={label} value={value} options={options} onClose={() => setOpen(false)} onChange={next => { setOpen(false); onChange(next); }} />}
  </>;
}
function OptionList<T extends string | number>({ label, value, options, onChange, onClose }: { label: string; value: T; options: Option<T>[]; onChange: (value: T) => void; onClose: () => void }) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const list = useRef<ScrollView>(null), top = useRef(0);
  // Opens with the current value in view and the two before it. The order of the two layout events differs by platform.
  const reveal = () => list.current?.scrollTo({ y: top.current, animated: false });
  // Its own Modal, opened from inside the dialog's Modal, so it sits above any screen, sheet or scroll view.
  return <Modal visible transparent animationType="none" onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close list" onPress={onClose} style={{ flex: 1 }} />
      <View accessibilityViewIsModal style={{ width: '100%', maxWidth: layout.maxWidth, maxHeight: height * 0.5, alignSelf: 'center', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.surface, paddingTop: 16 }}>
        <Txt variant="label" accessibilityRole="header" style={{ paddingHorizontal: layout.inset, paddingBottom: 8 }}>{label}</Txt>
        <ScrollView ref={list} onContentSizeChange={reveal} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 12) }}>
          {options.map(option => {
            const selected = option.value === value;
            return <View key={option.value} onLayout={selected ? e => { top.current = Math.max(0, e.nativeEvent.layout.y - e.nativeEvent.layout.height * 2); reveal(); } : undefined}>
              <Touch label={option.label} selected={selected} onPress={() => onChange(option.value)} style={{ minHeight: 48, paddingHorizontal: 12, backgroundColor: selected ? colors.mint : 'transparent' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Txt style={{ flex: 1, fontFamily: selected ? fonts.semibold : fonts.regular }}>{option.label}</Txt>{selected && <Icon name="check" size={18} color={colors.success} />}</View>
              </Touch>
            </View>;
          })}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
