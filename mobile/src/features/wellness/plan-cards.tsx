// Workout reminder and daily calorie cards (spec mobile/024, FR-R1, FR-W1/W2/W5). Both work offline.
import { useEffect, useState } from 'react';
import { Switch, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button, Card, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { readPrivate, writePrivate } from '@/features/writing/private-storage';
import { parseWorkoutReminder, workoutReminderChanged, workoutReminderKey, type WorkoutReminder } from './reminders';
import { checkProfile, dailyTarget, MIN_AGE, type Activity, type CalorieProfile, type Goal, type Sex } from './calories';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const TIMES = ['06:00', '07:00', '17:00', '18:00', '19:00', '20:00'];

function Chip({ on, label, children, onPress }: { on: boolean; label: string; children: string; onPress: () => void }) {
  const { colors } = useStudyTheme();
  return <Touch label={label} selected={on} onPress={onPress} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.mint : 'transparent' }}><Txt variant="small">{children}</Txt></Touch>;
}

export function WorkoutReminderCard({ owner }: { owner: string }) {
  const { colors } = useStudyTheme();
  const [s, setS] = useState<WorkoutReminder | null>(null), [custom, setCustom] = useState('');
  useEffect(() => { if (owner) void AsyncStorage.getItem(workoutReminderKey(owner)).then(raw => setS(parseWorkoutReminder(raw ? JSON.parse(raw) : null))).catch(() => setS(parseWorkoutReminder(null))); }, [owner]);
  if (!s) return null;
  function save(patch: Partial<WorkoutReminder>) {
    const next = parseWorkoutReminder({ ...s, ...patch }); setS(next);
    void AsyncStorage.setItem(workoutReminderKey(owner), JSON.stringify(next)).then(workoutReminderChanged).catch(() => {});
  }
  return <Card style={{ padding: 14, gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="bell" size={20} />
      <View style={{ flex: 1 }}><Txt variant="label">Workout reminder</Txt><Txt variant="small">{s.on ? `${s.days.map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')} at ${s.time}` : 'Off · works offline'}</Txt></View>
      <Switch accessibilityLabel="Workout reminder" value={s.on} onValueChange={on => save({ on })} trackColor={{ true: colors.accent }} />
    </View>
    {s.on ? <>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {DAYS.map((d, i) => <Chip key={i} on={s.days.includes(i)} label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]} onPress={() => { const days = s.days.includes(i) ? s.days.filter(x => x !== i) : [...s.days, i]; if (days.length) save({ days }); }}>{d}</Chip>)}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {TIMES.map(t => <Chip key={t} on={s.time === t} label={`Remind at ${t}`} onPress={() => save({ time: t })}>{t}</Chip>)}
        <TextInput value={custom} onChangeText={setCustom} placeholder="HH:MM" maxLength={5} accessibilityLabel="Custom time" placeholderTextColor={colors.muted}
          onEndEditing={() => { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(custom)) { save({ time: custom }); setCustom(''); } }}
          style={{ width: 70, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, color: colors.ink }} />
      </View>
    </> : null}
  </Card>;
}

const ACTIVITY: [Activity, string][] = [['low', 'Little'], ['light', 'Light'], ['moderate', 'Moderate'], ['high', 'Active'], ['very-high', 'Very active']];
const calKey = (owner: string) => 'studypilot.wellness.calories.v1.' + owner;

export function CalorieCard({ owner }: { owner: string }) {
  const { colors } = useStudyTheme();
  const [p, setP] = useState<CalorieProfile | null>(null), [editing, setEditing] = useState(false), [error, setError] = useState('');
  const [form, setForm] = useState({ age: '', sex: 'male' as Sex, height: '', weight: '', activity: 'moderate' as Activity, goal: 'keep' as Goal });
  useEffect(() => { if (owner) void readPrivate(owner, calKey(owner)).then(raw => { if (raw) setP(JSON.parse(raw)); }).catch(() => {}); }, [owner]);
  const target = p ? dailyTarget(p) : null;
  function save() {
    const next: CalorieProfile = { age: Number(form.age), sex: form.sex, heightCm: Number(form.height), weightKg: Number(form.weight), activity: form.activity, goal: form.goal };
    const problem = checkProfile(next); if (problem) return setError(problem);
    setError(''); setP(next); setEditing(false);
    void writePrivate(owner, calKey(owner), JSON.stringify(next)).catch(() => setError('Could not save on this phone.'));
  }
  function edit() { if (p) setForm({ age: String(p.age), sex: p.sex, height: String(p.heightCm), weight: String(p.weightKg), activity: p.activity, goal: p.goal }); setEditing(true); }
  const input = (key: 'age' | 'height' | 'weight', label: string) => <View style={{ flex: 1, gap: 4 }}><Txt variant="small">{label}</Txt><TextInput value={form[key]} onChangeText={v => setForm({ ...form, [key]: v.replace(/[^\d.]/g, '') })} keyboardType="numeric" maxLength={5} accessibilityLabel={label} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 8, color: colors.ink }} /></View>;
  return <Card style={{ padding: 14, gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="target" size={20} />
      <View style={{ flex: 1 }}><Txt variant="label">Daily calories</Txt>
        <Txt variant="small">{!p ? 'Add your details to get a daily target' : target ? `Target ${target.target.toLocaleString('en-US')} kcal · keep weight at ${target.maintain.toLocaleString('en-US')}` : `Targets are for ages ${MIN_AGE}+. Eat balanced meals and ask a doctor for advice.`}</Txt></View>
      {!editing ? <Touch label={p ? 'Edit calorie details' : 'Add calorie details'} onPress={edit}><Txt variant="small" style={{ color: colors.success }}>{p ? 'Edit' : 'Add'}</Txt></Touch> : null}
    </View>
    {editing ? <>
      <View style={{ flexDirection: 'row', gap: 8 }}>{input('age', 'Age')}{input('height', 'Height (cm)')}{input('weight', 'Weight (kg)')}</View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{(['male', 'female'] as Sex[]).map(x => <Chip key={x} on={form.sex === x} label={x} onPress={() => setForm({ ...form, sex: x })}>{x === 'male' ? 'Male' : 'Female'}</Chip>)}</View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{ACTIVITY.map(([a, l]) => <Chip key={a} on={form.activity === a} label={`Activity ${l}`} onPress={() => setForm({ ...form, activity: a })}>{l}</Chip>)}</View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{(['lose', 'keep', 'gain'] as Goal[]).map(g => <Chip key={g} on={form.goal === g} label={`Goal ${g} weight`} onPress={() => setForm({ ...form, goal: g })}>{g === 'lose' ? 'Lose weight' : g === 'keep' ? 'Keep weight' : 'Gain weight'}</Chip>)}</View>
      {error ? <Txt variant="small" style={{ color: colors.danger }}>{error}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Button title="Save" onPress={save} /></View><View style={{ flex: 1 }}><Button title="Cancel" secondary onPress={() => { setEditing(false); setError(''); }} /></View></View>
    </> : null}
    <Txt variant="small">Estimates only — not medical advice. Saved only on this phone.</Txt>
  </Card>;
}
