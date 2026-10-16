import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { Button, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';

export function AIUnavailable({ offline, busy, retry, timetable }: { offline: boolean; busy: boolean; retry: () => void; timetable: () => void }) {
  const { colors } = useStudyTheme();
  return <View style={{ paddingVertical: 14, gap: 12, alignItems: 'stretch' }}>
    <View accessible={false} style={{ alignItems: 'center' }}><Svg width="100%" height={150} viewBox="0 0 320 200">
      <Circle cx="155" cy="90" r="80" fill="#FFC35C" opacity={0.08}/><Ellipse cx="78" cy="113" rx="50" ry="30" fill={colors.mint} opacity={0.5}/><Ellipse cx="255" cy="105" rx="40" ry="33" fill={colors.mint} opacity={0.7}/>
      <Path d="M95 157C48 164 58 118 94 117C93 93 112 78 132 83C146 35 203 54 207 88C251 82 265 146 224 153C183 163 140 159 95 157Z" fill={colors.mint}/>
      <Path d="M135 113q6 10 12 0M178 110q6 10 12 0M156 124q6 8 12 0" fill="none" stroke={colors.success} strokeWidth="3" strokeLinecap="round"/>
      <Path d="M245 26l7 25 23 7-23 8-7 25-8-25-23-8 23-7zM68 58l4 13 12 4-12 4-4 14-4-14-12-4 12-4zM253 144l4 12 12 4-12 4-4 13-4-13-12-4 12-4z" fill="#F5BB4E"/><Circle cx="276" cy="24" r="4" fill="#F5BB4E"/>
    </Svg></View>
    <Txt variant="title" accessibilityRole="header" style={{ fontSize: 30, textAlign: 'center' }}>AI is taking a short break</Txt>
    <Txt variant="muted" style={{ textAlign: 'center', fontSize: 17 }}>Your plans are safe. {offline ? 'Reconnect to use AI, or keep using your timetable and projects.' : 'Try again in a moment, or keep using your timetable and projects.'}</Txt>
    <Button title="Try again" busy={busy} onPress={retry} icon={<Icon name="refresh" color={colors.onAccent}/>}/>
    <Button title="Open timetable" secondary onPress={timetable} icon={<Icon name="calendar"/>}/>
    <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 14, gap: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}><Txt accessibilityLiveRegion="polite" style={{ fontSize: 13 }}>{offline ? "You're offline" : 'Temporarily unavailable'}</Txt><Button title="Check again" secondary busy={busy} onPress={retry}/></View>
  </View>;
}
