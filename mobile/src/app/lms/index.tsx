import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { demoViewFor, homeFor } from '@/features/lms/access';
import { useLms } from '@/features/lms/provider';
import type { LmsView } from '@/features/lms/types';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const choices: { view: LmsView; icon: IconName; title: string; detail: string }[] = [
  { view: 'learn', icon: 'document', title: 'Student demo', detail: 'Courses, slides, submit, quizzes' },
  { view: 'teach', icon: 'people', title: 'Teacher demo', detail: 'Create assignments, projects, quizzes' },
];

export default function ConnectLms() {
  const { source, view, startDemo } = useLms();
  const { colors } = useStudyTheme();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (source && view) return <Redirect href={homeFor(view) as never} />;

  // Spec 032 passes the profile's role here. Without a role the account chooses once.
  const decided = demoViewFor(null);
  const shown = choices.filter((c) => decided === null || c.view === decided);
  async function start(next: LmsView) {
    if (busy) return;
    setBusy(true); setError('');
    try { await startDemo(next); } catch { setError('The demo could not be started. Try again.'); } finally { setBusy(false); }
  }

  return <Screen decorated={false}>
    <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/classroom' as never))} style={{ alignSelf: 'flex-start', marginLeft: -10, alignItems: 'center' }}><Icon name="back" size={22} /></Touch>
    <View style={{ gap: 8, marginTop: 8, marginBottom: 28 }}>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 26 }}>University LMS</Txt>
      <Txt variant="muted">{"Connecting to your university's LMS is not available yet. You can try a demo."}</Txt>
    </View>
    <View style={{ gap: 12 }}>
      <Txt variant="section" accessibilityRole="header" style={{ fontSize: 17 }}>Choose your demo</Txt>
      <Card style={{ borderRadius: 18 }}>
        {shown.map((c, i) => <View key={c.view} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
          <Touch label={`${c.title}. ${c.detail}`} disabled={busy} onPress={() => void start(c.view)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 }}>
              <Icon name={c.icon} size={22} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ fontSize: 15.5, fontFamily: fonts.semibold }}>{c.title}</Txt>
                <Txt variant="muted" style={{ fontSize: 13 }}>{c.detail}</Txt>
              </View>
              <Icon name="chevron" size={18} color={colors.secondary} />
            </View>
          </Touch>
        </View>)}
      </Card>
      <Txt variant="muted" style={{ fontSize: 13 }}>This account keeps the demo you choose.</Txt>
      {!!error && <Notice error>{error}</Notice>}
    </View>
    <View style={{ flex: 1, minHeight: 28 }} />
    <Txt variant="muted" style={{ fontSize: 13, textAlign: 'center' }}>{"Uses made-up courses. Nothing is sent to any university.\nWhat a teacher publishes goes to Kaivo's server, so students with the class code can see it. Attached files and student work stay on the phone."}</Txt>
  </Screen>;
}
