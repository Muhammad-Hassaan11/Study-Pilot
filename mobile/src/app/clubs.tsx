import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { LoadError, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, categoryOf } from '@/features/clubs/model';
import { ClubAvatar, eventTime, openClub } from '@/features/clubs/components';

export default function Clubs() {
  const clubs = useClubs(), { colors } = useStudyTheme(), { profile } = useFoundation(), zone = profile?.timezone || 'UTC';
  const [query, setQuery] = useState('');
  const list = clubs.clubs.filter(c => `${c.name} ${CLUB_CATEGORIES[categoryOf(c.category)].label}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <Screen tab="Clubs" decorated={false}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="Clubs" subtitle="Your hobbies, together." right={clubs.available ? <Touch label="Create club" onPress={() => router.push('/club-editor' as never)} style={{ backgroundColor: colors.accent, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}><Icon name="plus" size={15} color={colors.onAccent} /><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.onAccent }}>Create club</Txt></Touch> : undefined} />
      {!clubs.available ? <Notice>Clubs need a connected Google account.</Notice> : <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 12, minHeight: 46 }}>
          <Icon name="search" size={16} color={colors.secondary} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search your clubs…" placeholderTextColor={colors.secondary} accessibilityLabel="Search your clubs" style={{ flex: 1, fontSize: 14, fontFamily: fonts.regular, color: colors.ink, paddingVertical: 8 }} />
        </View>
        <LoadError error={clubs.error} loaded={!!clubs.clubs.length} />
        {clubs.loading && !clubs.ready && <ActivityIndicator />}
        {clubs.ready && <Txt variant="section" style={{ fontSize: 18 }}>Your clubs</Txt>}
        {clubs.ready && !clubs.clubs.length && !clubs.error && <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, gap: 6 }}>
          <Txt variant="label" style={{ fontFamily: fonts.display }}>Start your first club</Txt>
          <Txt variant="muted" style={{ fontSize: 13 }}>Create a club for a hobby you love, or join one with an invite code from a friend.</Txt>
        </View>}
        {list.map(club => <Touch key={club.id} label={`Open ${club.name}${club.unread ? `, ${club.unread} new messages` : ''}`} onPress={() => openClub(club.id)} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ClubAvatar category={club.category} size={58} square club={club.id} path={club.avatarPath} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Txt variant="label" numberOfLines={1} style={{ flexShrink: 1, fontSize: 16, fontFamily: fonts.display }}>{club.name}</Txt>
              {club.unread > 0 && <Txt style={{ fontSize: 11, color: '#FFFFFF', backgroundColor: colors.danger, borderRadius: 6, paddingHorizontal: 5, overflow: 'hidden' }}>{club.unread > 99 ? '99+' : club.unread}</Txt>}
            </View>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{club.members} members{club.nextEvent ? ` · Next: ${eventTime(club.nextEvent, zone)}` : ''}</Txt>
          </View>
          <Icon name="chevron" size={16} color={colors.secondary} />
        </Touch>)}
        {clubs.ready && !!clubs.clubs.length && !list.length && <Txt variant="muted">No clubs match “{query.trim()}”.</Txt>}
        <Touch label="Join a club with an invite code" onPress={() => router.push('/join-club' as never)} style={{ backgroundColor: colors.mint, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt numberOfLines={1} style={{ flex: 1, fontSize: 14, color: colors.tileMutedFg }}>Have an invite code?</Txt>
          <View style={{ backgroundColor: colors.accent, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.onAccent }}>Join</Txt><Icon name="arrow" size={13} color={colors.onAccent} /></View>
        </Touch>
      </>}
    </View>
  </Screen>;
}
