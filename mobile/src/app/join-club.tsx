import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Field, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { inviteToken } from '@/features/rooms/model';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, MAX_MEMBERS, categoryOf } from '@/features/clubs/model';
import { ClubAvatar } from '@/features/clubs/components';

type Preview = { id: string; name: string; category: string; description: string; members: number; full: boolean; joined: boolean };
export default function JoinClub() {
  const { token: param } = useLocalSearchParams<{ token?: string }>();
  const foundation = useFoundation(), clubs = useClubs();
  const [input, setInput] = useState(param ?? ''), [preview, setPreview] = useState<Preview | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const operation = useRef(randomUUID()), working = useRef(false);
  const token = inviteToken(input);
  async function run(work: () => Promise<void>) {
    if (working.current) return;
    working.current = true; setBusy(true); setError('');
    try { await work(); } catch (e) { setError((e as Error).message); } finally { working.current = false; setBusy(false); }
  }
  const inspect = async () => { if (!token) throw new Error('Paste a valid invite link or code.'); setPreview(await clubs.request<Preview>('preview', { token })); };
  const join = async () => {
    const club = await clubs.request<{ id: string }>('join', { token, operation: operation.current });
    await clubs.refresh(); router.replace({ pathname: '/club' as never, params: { id: club.id } });
  };
  return <Screen decorated={false}><PageHeader title="Join a club" back={() => foundation.account ? router.replace('/clubs' as never) : router.replace('/')} /><View style={{ gap: 16 }}>
    <Txt variant="muted">Paste the invite link or code a friend shared. You see the club first and join only when you choose to.</Txt>
    <Field label="Invite link or code" value={input} autoCapitalize="none" editable={!busy} onChangeText={value => { setInput(value); setPreview(null); operation.current = randomUUID(); }} />
    {!foundation.account || !clubs.available ? <Notice>Sign in with Google to join clubs.</Notice> : <>
      {!foundation.profile?.name.trim() && <Button title="Add your name first" secondary onPress={() => router.push({pathname:'/profile',params:{edit:'1'}})} />}
      <Button needsInternet title="Preview club" busy={busy} onPress={() => void run(inspect)} />
      {preview && <Card style={{ padding: 18, gap: 10, alignItems: 'center' }}>
        <ClubAvatar category={preview.category} size={64} />
        <Txt variant="section" numberOfLines={1}>{preview.name}</Txt>
        <Txt variant="muted" style={{ textAlign: 'center' }}>{CLUB_CATEGORIES[categoryOf(preview.category)].label} club{preview.description ? ` Â· ${preview.description}` : ''}</Txt>
        <Txt variant="small">{preview.members} of {MAX_MEMBERS} members</Txt>
        <View style={{ alignSelf: 'stretch' }}><Button needsInternet title={preview.joined ? 'Open club' : 'Join club'} busy={busy} disabled={!foundation.profile?.name.trim() || (!preview.joined && preview.full)} onPress={() => void run(join)} /></View>
        {preview.full && !preview.joined && <Notice>This club is full.</Notice>}
      </Card>}
    </>}
    {!!error && <Notice error>{error}</Notice>}
  </View></Screen>;
}
