import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { Notice, Screen, Txt } from '@/components/ui';
import { cleanCode, CODE_LENGTH, codeReady } from '@/features/lms/class-code';
import { useLms } from '@/features/lms/provider';
import { CloseButton, MainButton, PageTitle } from '@/features/lms/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

/** The 6 digits that the teacher's phone shows. */
export default function JoinClass() {
  const { source } = useLms(), navigation = useNavigation(), here = useRef(false);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), lock = useRef(false);
  const leave = () => { if (router.canGoBack()) router.back(); else router.replace('/lms/courses' as never); };
  async function join() {
    if (!codeReady(code) || !source || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      await source.classroom.join(code);
      // Closed while it was joining: the class is joined, and this page has already gone back.
      if (here.current && navigation.isFocused()) leave();
    } catch (e) { setError(e instanceof Error ? e.message : 'The class could not be joined. Try again.'); } finally { lock.current = false; setBusy(false); }
  }
  return <Screen decorated={false} footer={<MainButton title="Join" disabled={!codeReady(code)} busy={busy} onPress={() => void join()} />}>
    <CloseButton onPress={leave} />
    <PageTitle title="Enter the class code" detail="Your teacher can see it on their phone." />
    <View style={{ gap: 16, marginTop: 20 }}>
      <CodeField code={code} disabled={busy} onChange={(next) => { setCode(next); setError(''); }} onDone={() => void join()} />
      {!!error && <Notice error>{error}</Notice>}
    </View>
  </Screen>;
}

/** Six boxes that are only a picture; the darker empty one stands for the cursor. One real field lies over them, so typing, deleting, pasting "482 913" and a screen
 *  reader all work as in any other field. */
function CodeField({ code, disabled, onChange, onDone }: { code: string; disabled: boolean; onChange: (code: string) => void; onDone: () => void }) {
  const { colors } = useStudyTheme(), [focus, setFocus] = useState(false);
  return <View>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 8 }}>
      {Array.from({ length: CODE_LENGTH }, (_, i) => <View key={i} style={{ flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 12,
        borderWidth: 1.5, borderColor: code[i] ? colors.focus : focus && i === code.length ? colors.secondary : colors.border, backgroundColor: colors.surface }}>
        <Txt maxFontSizeMultiplier={1.4} style={{ fontSize: 22, fontFamily: fonts.bold }}>{code[i] ?? ''}</Txt>
      </View>)}
    </View>
    {/* No maxLength: it would cut a pasted "482 913" before the space is taken out. */}
    <TextInput accessibilityLabel="Class code, 6 digits" value={code} onChangeText={(text) => onChange(cleanCode(text))} onSubmitEditing={onDone} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      editable={!disabled} autoFocus keyboardType="number-pad" autoComplete="off" autoCorrect={false} caretHidden selectionColor="transparent" underlineColorAndroid="transparent"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, padding: 0, borderWidth: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 2 }} />
  </View>;
}
