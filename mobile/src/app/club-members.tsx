import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Avatar, Button, Dialog, LoadError, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci } from '@/features/wellness/icons';
import { useFoundation } from '@/features/foundation/provider';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { MAX_MEMBERS, type ClubMember, type ClubProfile } from '@/features/clubs/model';
import { purgeClub } from '@/features/clubs/media';

const roleLabel = { owner: 'Owner', admin: 'Admin', member: 'Member' } as const;
export default function ClubMembers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { account } = useFoundation();
  const [club, setClub] = useState<ClubProfile | null>(null), [target, setTarget] = useState<ClubMember | null>(null), [confirm, setConfirm] = useState<'' | 'leave' | 'delete' | 'remove' | 'transfer'>('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const load = useCallback(async () => { try { setClub(await clubs.request<ClubProfile>('read', { club: id })); setError(''); } catch (e) { setError(loadError(e)); } }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function run(action: string, args: Record<string, unknown> = {}, after?: () => void) {
    setBusy(true); setError('');
    try { const result = await clubs.request<ClubProfile>(action, { club: id, operation: randomUUID(), ...args }); if (after) after(); else if (result?.memberList) setClub(result); setTarget(null); setConfirm(''); }
    catch (e) { setError((e as Error).message); setConfirm(''); } finally { setBusy(false); }
  }
  const leaveAll = () => { void clubs.refresh(); router.dismissTo('/clubs' as never); };
  async function deleteClub() {
    setBusy(true); setError('');
    try { await purgeClub(id); await clubs.request('delete', { club: id, operation: randomUUID() }); leaveAll(); }
    catch (e) { setError((e as Error).message); setConfirm(''); } finally { setBusy(false); }
  }
  if (!club) return <Screen tab="Clubs" decorated={false}><View style={{ gap: 12 }}><TitleHeader title="Members" subtitle="" />{error ? <LoadError error={error} loaded={false} /> : <Txt variant="muted">Opening…</Txt>}</View></Screen>;
  const me = club.role, alone = club.members === 1;
  const canAct = (m: ClubMember) => m.id !== account?.id && m.role !== 'owner' && (me === 'owner' || (me === 'admin' && m.role === 'member'));
  return <Screen tab="Clubs" decorated={false}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="Members" subtitle={`${club.name} · ${club.members} of ${MAX_MEMBERS}`} />
      <LoadError error={error} loaded={true} />
      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16 }}>
        {club.memberList.map((m, i) => <Touch key={m.id} label={`${m.name}, ${roleLabel[m.role]}${canAct(m) ? ', options' : ''}`} disabled={!canAct(m)} onPress={() => setTarget(m)} style={{ borderRadius: 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: 1 }}>
          <Avatar name={m.name} size={38} userId={m.id} />
          <Txt numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>{m.name}{m.id === account?.id ? ' (you)' : ''}</Txt>
          {m.role !== 'member' && <Txt style={{ fontSize: 11, fontFamily: fonts.semibold, color: m.role === 'owner' ? colors.warningLabel : colors.tileMutedFg, backgroundColor: m.role === 'owner' ? colors.goldSoft : colors.mint, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' }}>{roleLabel[m.role]}</Txt>}
          {canAct(m) && <Mci name="dots-vertical" size={18} color={colors.secondary} />}
        </Touch>)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14 }}>
        <Mci name={club.muted ? 'volume-off' : 'volume-high'} size={20} color={colors.ink} />
        <View style={{ flex: 1 }}><Txt style={{ fontSize: 15 }}>Notifications</Txt><Txt variant="small" style={{ fontSize: 11 }}>{club.muted ? 'Muted: no push alerts from this club' : 'On: new messages and events'}</Txt></View>
        <Switch value={!club.muted} onValueChange={on => void clubs.request<ClubProfile>('mute', { club: id, muted: !on }).then(setClub).catch(e => setError((e as Error).message))} accessibilityLabel="Club notifications" />
      </View>
      <Button title={me === 'owner' && !alone ? 'Leave club (make someone else owner first)' : 'Leave club'} secondary disabled={me === 'owner' && !alone} onPress={() => setConfirm('leave')} />
      {me === 'owner' && <Button needsInternet title="Delete club" danger onPress={() => setConfirm('delete')} />}
    </View>
    <Dialog visible={!!target && !confirm} title={target?.name ?? ''} onClose={() => setTarget(null)} actions={<View style={{ gap: 10 }}>
      {me === 'owner' && target?.role === 'member' && <Button needsInternet title="Make admin" secondary busy={busy} onPress={() => void run('role', { user: target.id, role: 'admin' })} />}
      {me === 'owner' && target?.role === 'admin' && <Button needsInternet title="Make member" secondary busy={busy} onPress={() => void run('role', { user: target.id, role: 'member' })} />}
      {me === 'owner' && <Button title="Make owner" secondary onPress={() => setConfirm('transfer')} />}
      <Button title="Remove from club" danger onPress={() => setConfirm('remove')} />
      <Button title="Close" secondary onPress={() => setTarget(null)} />
    </View>}>{target ? `${roleLabel[target.role]} of ${club.name}` : ''}</Dialog>
    <Dialog visible={confirm === 'remove'} title={`Remove ${target?.name ?? ''}?`} onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Remove" danger busy={busy} onPress={() => target && void run('remove-member', { user: target.id })} /><Button title="Cancel" secondary onPress={() => setConfirm('')} />
    </View>}>They lose access right away. They can only come back with a new invite.</Dialog>
    <Dialog visible={confirm === 'transfer'} title={`Make ${target?.name ?? ''} the owner?`} onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Make owner" busy={busy} onPress={() => target && void run('transfer', { user: target.id })} /><Button title="Cancel" secondary onPress={() => setConfirm('')} />
    </View>}>You will become an admin. Only the owner can delete the club or change roles.</Dialog>
    <Dialog visible={confirm === 'leave'} title="Leave this club?" onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Leave" danger busy={busy} onPress={() => (me === 'owner' && alone ? void deleteClub() : void run('leave', {}, leaveAll))} /><Button title="Stay" secondary onPress={() => setConfirm('')} />
    </View>}>{alone ? 'You are the only member, so the club will be deleted.' : 'You can rejoin later with an invite.'}</Dialog>
    <Dialog visible={confirm === 'delete'} title="Delete this club?" onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Delete for everyone" danger busy={busy} onPress={() => void deleteClub()} /><Button title="Keep club" secondary onPress={() => setConfirm('')} />
    </View>}>All chat, events, posts, photos, videos and files are removed for every member. This can’t be undone.</Dialog>
  </Screen>;
}
