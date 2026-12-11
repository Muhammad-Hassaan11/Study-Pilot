// "Keep an eye on" bento (spec 028 REQ-OV-040..042). Tiles with no data are hidden; the rest take the width.
import { View } from 'react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { SectionHead } from '@/features/study/overview';
import { clock12 } from '@/features/planner/clash';
import { localParts } from '@/features/planner/time';
import type { ClubEvent } from '@/features/clubs/model';
import { openClub } from '@/features/clubs/components';
import { dueLabel, type KeepAnEye as Data } from './select';

const kicker = { fontSize: 10.5, letterSpacing: 1.2, fontFamily: fonts.bold } as const;

function Tile({ label, onPress, bg, line, children, tall }: { label: string; onPress: () => void; bg: string; line: string; children: ReactNode; tall?: boolean }) {
  return <Touch label={label} onPress={onPress} style={{ flex: 1, borderRadius: 18 }}>
    <View style={{ flex: 1, minHeight: tall ? 246 : 118, borderRadius: 18, padding: 14, backgroundColor: bg, borderWidth: 1, borderColor: line }}>{children}</View>
  </Touch>;
}

export function KeepAnEye({ data, now, zone, courseName, clubName }: { data: Data; now: number; zone: string; courseName: (id: string) => string; clubName: (e: ClubEvent) => string }) {
  const { colors } = useStudyTheme();
  const { exam, dueTonight, club } = data;
  if (!exam && !dueTonight && !club) return null;
  const at = (ms: number) => clock12(localParts(ms, zone).time);

  const tonight = dueTonight && <Tile key="due" label={`Due tonight: ${dueTonight.title}, ${dueLabel(dueTonight, zone, now)}`} bg={colors.surface} line={colors.border}
    onPress={() => router.push({ pathname: '/deadline-editor', params: { id: dueTonight.id } })}>
    <Txt style={{ ...kicker, color: colors.danger }}>DUE TONIGHT</Txt>
    <View style={{ marginTop: 'auto', paddingTop: 10 }}>
      <Txt numberOfLines={2} style={{ fontSize: 14, fontFamily: fonts.semibold }}>{dueTonight.title}</Txt>
      <Txt variant="small" numberOfLines={1}>{dueLabel(dueTonight, zone, now).split(' · ').slice(1).join(' · ')}</Txt>
    </View>
  </Tile>;

  const clubTile = club && <Tile key="club" label={`Club: ${club.title}, ${clubName(club)}, ${at(club.startsAt)}`} bg={colors.mint} line={colors.mintStrong}
    onPress={() => openClub(club.club)}>
    <Txt style={{ ...kicker, color: colors.secondary }}>CLUB</Txt>
    <View style={{ marginTop: 'auto', paddingTop: 10 }}>
      <Txt numberOfLines={2} style={{ fontSize: 14, fontFamily: fonts.semibold }}>{club.title}</Txt>
      <Txt variant="small" numberOfLines={2}>{[clubName(club), club.startsAt <= now ? 'Now' : at(club.startsAt)].filter(Boolean).join(' · ')}</Txt>
    </View>
  </Tile>;

  let examTile: ReactNode = null;
  if (exam) {
    const d = exam.deadline, course = courseName(d.courseId), kind = d.subtype?.trim() || d.type;
    const when = dueLabel(d, zone, now), venue = d.location?.trim();
    const daysText = exam.daysLeft === 0 ? 'today' : `${exam.daysLeft} ${exam.daysLeft === 1 ? 'day' : 'days'}`;
    examTile = <Tile key="exam" tall={!!(tonight || clubTile)} label={`Next exam ${d.title}, ${daysText}, ${when}${venue ? ', ' + venue : ''}`} bg={colors.goldSoft} line={colors.goldLine}
      onPress={() => router.push({ pathname: '/deadline-editor', params: { id: d.id } })}>
      <Txt style={{ ...kicker, color: colors.secondary }}>NEXT EXAM</Txt>
      <Txt style={{ fontFamily: fonts.display, fontSize: 34, marginTop: 10 }}>{exam.daysLeft === 0 ? 'Today' : exam.daysLeft}{exam.daysLeft > 0 && <Txt style={{ fontFamily: fonts.bold, fontSize: 14 }}> {exam.daysLeft === 1 ? 'day' : 'days'}</Txt>}</Txt>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 14 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: exam.bars }, (_, i) => <View key={i} style={{ flex: 1, height: 26, borderRadius: 6, backgroundColor: i < exam.filled ? colors.gold : colors.goldLine }} />)}
      </View>
      <View style={{ marginTop: 'auto', paddingTop: 12, gap: 2 }}>
        <Txt numberOfLines={2} style={{ fontSize: 14, fontFamily: fonts.semibold }}>{[course || d.title, kind].filter(Boolean).join(' · ')}</Txt>
        <Txt variant="small" numberOfLines={2}>{[when, venue].filter(Boolean).join(' · ')}</Txt>
        <Touch label={`Revise ${d.title} with Kaivo AI`} onPress={() => router.push({ pathname: '/ai-planner', params: { exam: d.id } })} style={{ alignSelf: 'flex-start', marginTop: 6, borderRadius: 999 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt style={{ fontSize: 11.5, fontFamily: fonts.semibold }}>Revise with AI ✦</Txt></View>
        </Touch>
      </View>
    </Tile>;
  }

  const right = [tonight, clubTile].filter(Boolean);
  return <View style={{ gap: 10 }}>
    <SectionHead title="Keep an eye on" action="Classroom" onPress={() => router.push('/classroom' as never)} />
    {examTile && right.length
      ? <View style={{ flexDirection: 'row', gap: 10 }}>{examTile}<View style={{ flex: 1, gap: 10 }}>{right}</View></View>
      : <View style={{ gap: 10 }}>{examTile}{right}</View>}
  </View>;
}
