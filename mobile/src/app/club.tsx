import { useCallback, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import * as Linking from 'expo-linking';
import { randomUUID } from 'expo-crypto';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, Dialog, Field, LoadError, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci, type MciName } from '@/features/wellness/icons';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { useTopicSignals } from '@/lib/realtime/room-signals';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, canManage, categoryOf, untilText, type ClubPost, type ClubProfile } from '@/features/clubs/model';
import { ClubAvatar, ClubCover, PostMedia, SectionTitle, eventTime, useClash } from '@/features/clubs/components';
import { discard, pickImage, purge, upload } from '@/features/clubs/media';

const go = (pathname: string, id: string, extra: Record<string, string> = {}) => router.push({ pathname: pathname as never, params: { id, ...extra } });

export default function Club() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { profile: me } = useFoundation(), now = usePlannerClock(), zone = me?.timezone || 'UTC';
  const [club, setClub] = useState<ClubProfile | null>(null), [posts, setPosts] = useState<ClubPost[]>([]), [error, setError] = useState('');
  const [dialog, setDialog] = useState<'' | 'pinned' | 'rules' | 'menu'>(''), [pin, setPin] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [profile, latest] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<ClubPost[]>('posts', { club: id })]);
      setClub(profile); setPosts(latest.slice(0, 10)); setError('');
    } catch (e) { setError(loadError(e)); }
  }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useTopicSignals(id ? ['mobile-club:' + id] : [], ['mobile_clubs', 'mobile_club_members', 'mobile_club_events', 'mobile_club_posts', 'mobile_club_challenges', 'mobile_club_messages'], () => { void load(); });
  const clash = useClash(club?.nextEvent ?? null);

  if (!club) return <Screen tab="Clubs" decorated={false}><View style={{ gap: 12 }}>{error ? <><LoadError error={error} loaded={false} /><Button title="Back to clubs" secondary onPress={() => router.replace('/clubs' as never)} /></> : <Txt variant="muted">Opening club…</Txt>}</View></Screen>;
  const info = CLUB_CATEGORIES[categoryOf(club.category)], admin = canManage(club.role), next = club.nextEvent;

  async function invite() {
    try {
      const { token } = await clubs.request<{ token: string }>('invite', { club: id });
      const link = Linking.createURL('join-club', { queryParams: { token } });
      await Share.share({ message: `Join "${club!.name}" on Kaivo: ${link}\n\nOr open Clubs → Have an invite code? and paste: ${token}` });
    } catch (e) { setError((e as Error).message); }
  }
  async function savePin() {
    setBusy(true);
    try { setClub(await clubs.request<ClubProfile>('pin', { club: id, operation: randomUUID(), text: pin })); setDialog(''); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  // Pick, upload and save a new club photo or cover (or remove it), then delete the old file.
  async function setImage(kind: 'avatar' | 'cover', remove = false) {
    setDialog(''); setError('');
    const picked = remove ? null : await pickImage(kind === 'avatar' ? 'square' : 'wide').catch(e => { setError((e as Error).message); return null; });
    if (!remove && !picked) return;
    setBusy(true);
    try {
      const path = picked ? await upload(id, kind, picked) : null;
      const next = await clubs.request<ClubProfile & { replaced: string | null }>('set-image', { club: id, operation: randomUUID(), kind, path });
      setClub(next); void clubs.refresh();
      if (next.replaced) void purge(id, [next.replaced]);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); discard(picked); }
  }
  async function mute() {
    try { setClub(await clubs.request<ClubProfile>('mute', { club: id, muted: !club!.muted })); void clubs.refresh(); }
    catch (e) { setError((e as Error).message); }
  }
  const highlights: { key: string; label: string; icon: MciName; active?: boolean; onPress: () => void }[] = [
    { key: 'event', label: info.word, icon: info.icon as MciName, active: !!next, onPress: () => go('/club-events', id) },
    { key: 'challenge', label: 'Challenge', icon: 'trophy-outline', active: !!club.challenge, onPress: () => go('/club-challenge', id) },
    { key: 'pinned', label: 'Pinned', icon: 'pin-outline', active: !!club.pinned, onPress: () => { setPin(club.pinned?.text ?? ''); setDialog('pinned'); } },
    { key: 'files', label: 'Files', icon: 'folder-outline', onPress: () => go('/club-files', id) },
    { key: 'rules', label: 'Rules', icon: 'book-outline', onPress: () => setDialog('rules') },
  ];
  return <Screen tab="Clubs" decorated={false} overlay={
    <Touch label="Share a post" onPress={() => go('/club-post', id)} style={{ position: 'absolute', right: 20, bottom: 16, borderRadius: 26, minHeight: 50, paddingHorizontal: 18, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 6, elevation: 4 }}>
      <Icon name="plus" size={18} color={colors.onAccent} /><Txt style={{ fontSize: 15, fontFamily: fonts.semibold, color: colors.onAccent }}>Post</Txt>
    </Touch>
  }>
    <View style={{ gap: 14, paddingBottom: 72 }}>
      <View>
        <ClubCover category={club.category} club={id} path={club.coverPath}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 8 }}>
            <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/clubs' as never))} style={{ width: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center' }}><Icon name="back" size={20} color="#091C30" /></Touch>
            <Touch label="Club options" onPress={() => setDialog('menu')} style={{ width: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center' }}><Mci name="dots-vertical" size={20} color="#091C30" /></Touch>
          </View>
        </ClubCover>
        <View style={{ alignItems: 'center', marginTop: -52 }}>
          <View style={{ borderWidth: 4, borderColor: colors.background, borderRadius: 52 }}><ClubAvatar category={club.category} size={96} club={id} path={club.avatarPath} /></View>
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: 4, marginTop: -6 }}>
        <Txt variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 26, textAlign: 'center' }}>{club.name}</Txt>
        <Txt variant="muted" numberOfLines={2} style={{ fontSize: 13, textAlign: 'center' }}>{info.label} club{club.description ? ` · ${club.description}` : ''}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          {[[club.members, 'Members', '/club-members'], [club.shared, 'Shared', '/club-showcase'], [club.events, 'Events', '/club-events']].map(([count, label, path], i) =>
            <Touch key={String(label)} label={`${count} ${label}`} onPress={() => go(String(path), id)} style={{ paddingHorizontal: 12, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.border, borderRadius: 0 }}>
              <Txt numberOfLines={1} style={{ fontSize: 14 }}><Txt style={{ fontSize: 14, fontFamily: fonts.bold }}>{count}</Txt> {label}</Txt>
            </Touch>)}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Touch label="Members and options" onPress={() => go('/club-members', id)} style={{ flex: 1, minHeight: 46, borderRadius: 23, backgroundColor: colors.accent, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.onAccent }}>{club.role === 'member' ? 'Joined' : club.role === 'owner' ? 'Owner' : 'Admin'}</Txt><Icon name="check" size={14} color={colors.onAccent} />
        </Touch>
        <Touch label="Invite friends" onPress={() => void invite()} style={{ flex: 1, minHeight: 46, borderRadius: 23, backgroundColor: colors.mint, alignItems: 'center' }}>
          <Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.tileMutedFg }}>Invite</Txt>
        </Touch>
        <Touch label={`Club chat${club.unread ? `, ${club.unread} new` : ''}`} onPress={() => go('/club-chat', id)} style={{ minHeight: 46, borderRadius: 23, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Mci name="chat-outline" size={18} color={colors.ink} /><Txt style={{ fontSize: 14 }}>Chat</Txt>
          {club.unread > 0 && <Txt style={{ fontSize: 11, color: colors.onAccent, backgroundColor: colors.accent, borderRadius: 9, paddingHorizontal: 6, overflow: 'hidden' }}>{club.unread}</Txt>}
        </Touch>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingVertical: 2 }}>
        {highlights.map(h => <Touch key={h.key} label={h.label} onPress={h.onPress} style={{ alignItems: 'center', gap: 6, width: 68 }}>
          <View style={{ width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: h.active ? colors.goldSoft : colors.muted, borderWidth: h.active ? 2 : 0, borderColor: colors.gold }}>
            <Mci name={h.icon} size={24} color={colors.ink} />
          </View>
          <Txt numberOfLines={1} style={{ fontSize: 12 }}>{h.label}</Txt>
        </Touch>)}
      </ScrollView>
      {next && <Touch label={`Next ${info.word}: ${eventTime(next, zone)}`} onPress={() => go('/club-events', id)} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 12, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.semibold }}>Next {info.word.toLowerCase()}: {next.title}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{eventTime(next, zone)}{next.place ? ` · ${next.place}` : ''} · {untilText(next.startsAt, now)}</Txt>
          </View>
          {next.mine === 'going' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}><Txt style={{ fontSize: 11, color: colors.onAccent }}>Going</Txt><Icon name="check" size={11} color={colors.onAccent} /></View>}
          <Txt variant="small" style={{ fontSize: 11 }}>{next.going} going</Txt>
        </View>
        {!!clash && <Txt numberOfLines={1} style={{ fontSize: 11, color: colors.danger }}>⚠ {clash}</Txt>}
      </Touch>}
      <LoadError error={error} loaded={true} />
      <SectionTitle title="Showcase" action={posts.length ? 'See all' : undefined} onPress={() => go('/club-showcase', id)} />
      {posts.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {posts.map(post => <Touch key={post.id} label={`Open ${post.title} by ${post.authorName}`} onPress={() => go('/club-post-view', id, { post: post.id })} style={{ width: 236, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 8, gap: 8 }}>
          <PostMedia club={id} post={post} height={150} />
          <Txt variant="label" numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.display, paddingHorizontal: 4 }}>{post.title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4, paddingBottom: 4 }}>
            <Txt numberOfLines={1} style={{ flex: 1, fontSize: 12, color: colors.secondary }}>{post.authorName}</Txt>
            <Mci name={post.liked ? 'heart' : 'heart-outline'} size={14} color={post.liked ? colors.danger : colors.secondary} /><Txt style={{ fontSize: 12, color: colors.secondary }}>{post.likes}</Txt>
          </View>
        </Touch>)}
      </ScrollView> : <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14 }}><Txt variant="muted" style={{ fontSize: 13 }}>Nothing shared yet. Tap + Post to share a photo, video or tip with the club.</Txt></View>}
    </View>
    <Dialog visible={dialog === 'pinned'} title="Pinned" onClose={() => setDialog('')} actions={<View style={{ gap: 10 }}>
      {admin && <Field label="Pinned note for everyone" value={pin} onChangeText={setPin} maxLength={300} multiline placeholder="Practice moved to Friday this week" />}
      {admin && <Button needsInternet title={pin.trim() ? 'Save pinned note' : 'Remove pinned note'} busy={busy} disabled={!pin.trim() && !club.pinned} onPress={() => void savePin()} />}
      <Button title="Close" secondary onPress={() => setDialog('')} />
    </View>}>{club.pinned ? `${club.pinned.text}${club.pinned.by ? `\n\nPinned by ${club.pinned.by}` : ''}` : admin ? 'Pin a short note that every member sees first.' : 'Nothing pinned right now.'}</Dialog>
    <Dialog visible={dialog === 'rules'} title="Club rules" onClose={() => setDialog('')} actions={<View style={{ gap: 10 }}>
      {admin && <Button title="Edit rules" secondary onPress={() => { setDialog(''); go('/club-editor', id); }} />}
      <Button title="Close" secondary onPress={() => setDialog('')} />
    </View>}>{club.rules || 'This club has no rules yet. Be kind and respectful.'}</Dialog>
    <Dialog visible={dialog === 'menu'} title={club.name} onClose={() => setDialog('')} actions={<View style={{ gap: 10 }}>
      <Button title="Members" secondary onPress={() => { setDialog(''); go('/club-members', id); }} />
      {admin && <Button title="Edit club" secondary onPress={() => { setDialog(''); go('/club-editor', id); }} />}
      {admin && <Button needsInternet title={club.coverPath ? 'Change cover' : 'Add cover photo'} secondary busy={busy} onPress={() => void setImage('cover')} />}
      {admin && <Button needsInternet title={club.avatarPath ? 'Change club photo' : 'Add club photo'} secondary busy={busy} onPress={() => void setImage('avatar')} />}
      {admin && !!club.coverPath && <Button needsInternet title="Remove cover photo" secondary onPress={() => void setImage('cover', true)} />}
      {admin && !!club.avatarPath && <Button needsInternet title="Remove club photo" secondary onPress={() => void setImage('avatar', true)} />}
      <Button needsInternet title={club.muted ? 'Unmute notifications' : 'Mute notifications'} secondary onPress={() => { setDialog(''); void mute(); }} />
      <Button title="Close" secondary onPress={() => setDialog('')} />
    </View>}>Leave or delete the club from Members.</Dialog>
  </Screen>;
}
