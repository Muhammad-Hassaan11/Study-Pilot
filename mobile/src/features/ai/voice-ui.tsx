// Pieces of the Kaivo AI screen (design "Voice first" with the small typing sheet, owner 2026-12-12).
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Modal } from '@/components/modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';

export function MicButton({ size, disabled, onPress }: { size: number; disabled: boolean; onPress: () => void }) {
  const { colors } = useStudyTheme(), ring = Math.round(size * 0.25);
  return <Touch label="Record instruction" disabled={disabled} onPress={onPress} style={{ width: size + ring * 2, height: size + ring * 2, borderRadius: size, backgroundColor: colors.mint, alignItems: 'center', opacity: disabled ? 0.45 : 1 }}>
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="mic" size={Math.round(size * 0.38)} color={colors.onAccent} /></View>
  </Touch>;
}

const BARS = 18;
/** Moves with the real loudness of the voice. level gives decibels, or undefined when the device does not measure them. */
export function Waves({ level }: { level: () => number | undefined }) {
  const { colors } = useStudyTheme(), [bars, setBars] = useState<number[]>(() => Array(BARS).fill(0));
  useEffect(() => {
    const timer = setInterval(() => { const db = level(); setBars(old => [...old.slice(1), db === undefined ? 0 : Math.min(1, Math.max(0, (db + 50) / 50))]); }, 120);
    return () => clearInterval(timer);
  }, [level]);
  return <View accessible={false} style={{ height: 90, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
    {bars.map((v, i) => <View key={i} style={{ width: 5, height: 8 + v * 78, borderRadius: 3, backgroundColor: colors.success }} />)}
  </View>;
}

const starts: { name: string; icon: IconName; prompt: string }[] = [
  { name: 'Class', icon: 'calendar', prompt: 'Add Physics every Monday from 10 to 11 AM in room 204, starting next week.' },
  { name: 'Task', icon: 'document', prompt: 'Add a task to revise chapter 3 tomorrow.' },
  { name: 'Exam', icon: 'book', prompt: 'Add an exam for ' },
  { name: 'Reminder', icon: 'bell', prompt: 'Remind me tomorrow at 7 PM to revise chapter 3.' },
];

export function TypeSheet({ visible, draft, onDraft, onClose, onSave, onMic, canSave, canMic, line }: {
  visible: boolean; draft: string; onDraft: (text: string) => void; onClose: () => void; onSave: () => void; onMic: () => void; canSave: boolean; canMic: boolean; line: ReactNode;
}) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets(), [picked, setPicked] = useState('');
  // An example is only a start: it never replaces words the student wrote.
  const example = starts.some(s => s.prompt === draft);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
      <View accessibilityViewIsModal style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background, paddingTop: 10, paddingBottom: Math.max(16, insets.bottom), gap: 14 }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center' }} />
        <TextInput autoFocus multiline maxLength={4000} accessibilityLabel="Your instruction" placeholder="What do you want to add?" placeholderTextColor={colors.secondary} value={draft} onChangeText={onDraft}
          style={{ minHeight: 92, maxHeight: 190, paddingHorizontal: 20, fontSize: 20, lineHeight: 29, color: colors.ink, fontFamily: fonts.regular, textAlignVertical: 'top' }} />
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {starts.map(s => { const on = example && picked === s.name; return <Touch key={s.name} label={`${s.name} example`} selected={on} disabled={!!draft.trim() && !example} onPress={() => { setPicked(s.name); onDraft(s.prompt); }}
            style={{ borderRadius: 22, borderWidth: 1, borderColor: on ? colors.focus : colors.border, backgroundColor: on ? colors.mint : colors.surface, paddingHorizontal: 13, opacity: draft.trim() && !example ? 0.5 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={s.icon} size={17} /><Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold }}>{s.name}</Txt></View>
          </Touch>; })}
        </ScrollView>
        {line ? <View style={{ paddingHorizontal: 20 }}>{line}</View> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
          <Touch label="Speak instead" disabled={!canMic} onPress={onMic} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.mint, alignItems: 'center', opacity: canMic ? 1 : 0.45 }}><Icon name="mic" /></Touch>
          <View style={{ flex: 1 }}><Button title="Save" disabled={!canSave} onPress={onSave} /></View>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
