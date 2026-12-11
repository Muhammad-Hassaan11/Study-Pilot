// Achievements on the Overview (spec 028 REQ-OV-060..063): latest win + next badge progress, and a shelf of 6.
import { View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { SectionHead } from '@/features/study/overview';
import { useAchievements } from '@/features/achievements/provider';
import { badges, type BadgeDef } from '@/features/achievements/model';

// Distance badges store metres; show km.
const amount = (b: BadgeDef, n: number) => (b.unit === 'm' ? `${Math.floor(n / 100) / 10}` : String(n));
const unit = (b: BadgeDef) => (b.unit === 'm' ? ' km' : '');
const openAll = () => router.push('/achievements' as never);

export function AchievementsCard() {
  const { colors } = useStudyTheme();
  const { ready, earned, latest, next } = useAchievements();
  if (!ready || (!latest && !next)) return null;
  const unlocked = new Set(earned.map(e => e.badge.id));
  const shelf = [...badges.filter(b => unlocked.has(b.id)), ...badges.filter(b => !unlocked.has(b.id))].slice(0, 6);
  const progress = next ? Math.min(1, next.current / next.target) : 0;
  const nextText = next ? `${amount(next.badge, next.current)}/${amount(next.badge, next.target)}${unit(next.badge)}` : '';
  const head = latest ? latest.badge : next!.badge;
  const label = latest
    ? `Latest win: ${latest.badge.name}. ${latest.badge.description}${next ? ` Next: ${next.badge.name}, ${nextText}.` : ''}`
    : `Your first badge is close. ${next!.badge.name}, ${nextText}.`;
  return <View style={{ gap: 10 }}>
    <SectionHead title="Achievements" action="See all" onPress={openAll} />
    <Touch label={label} onPress={openAll} style={{ borderRadius: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine }}>
        <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.goldLine }}>
          <Icon name={head.icon as IconName} size={26} color={colors.onGold} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={{ fontSize: 10.5, letterSpacing: 1.3, fontFamily: fonts.bold, color: colors.secondary }}>{latest ? 'LATEST WIN' : 'GETTING STARTED'}</Txt>
          <Txt numberOfLines={2} style={{ fontFamily: fonts.display, fontSize: 17 }}>{latest ? latest.badge.name : 'Your first badge is close'}</Txt>
          <Txt variant="small" numberOfLines={2}>{latest ? latest.badge.description : next!.badge.description}</Txt>
          {next && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <Txt variant="small" numberOfLines={1} style={{ flexShrink: 1, fontSize: 11 }}>Next: {next.badge.name}</Txt>
            <View style={{ flex: 1, minWidth: 40, height: 6, borderRadius: 3, backgroundColor: colors.goldLine }}>
              <View style={{ width: `${Math.round(progress * 100)}%`, height: 6, borderRadius: 3, backgroundColor: colors.focus }} />
            </View>
            <Txt variant="small" style={{ fontSize: 11 }}>{nextText}</Txt>
          </View>}
        </View>
      </View>
    </Touch>
    <Touch label={`Badges: ${earned.length} of ${badges.length} unlocked. See all achievements`} onPress={openAll} style={{ borderRadius: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        {shelf.map(b => {
          const on = unlocked.has(b.id);
          return <View key={b.id} style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.goldSoft : colors.surface, borderWidth: 1, borderColor: on ? colors.goldLine : colors.border, opacity: on ? 1 : 0.35 }}>
            <Icon name={b.icon as IconName} size={20} color={on ? colors.ink : colors.secondary} />
          </View>;
        })}
      </View>
    </Touch>
  </View>;
}
