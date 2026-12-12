import { useCallback, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Avatar, Button, Dialog, Field, LoadError, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci } from '@/features/wellness/icons';
import { useFoundation } from '@/features/foundation/provider';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { canManage, type ClubPost, type ClubProfile } from '@/features/clubs/model';
import { mediaUrls, purge } from '@/features/clubs/media';

function Player({ url }: { url: string }) {
  const player = useVideoPlayer({ uri: url }, p => { p.loop = false; });
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width: '100%', height: 300, borderRadius: 16, backgroundColor: '#000000' }} />;
}

export default function ClubPostView() {
  const { id, post: postId } = useLocalSearchParams<{ id: string; post: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { account } = useFoundation();
  const [club, setClub] = useState<ClubProfile | null>(null), [post, setPost] = useState<ClubPost | null>(null), [url, setUrl] = useState(''), [error, setError] = useState('');
  const [confirm, setConfirm] = useState<'' | 'delete' | 'report'>(''), [detail, setDetail] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [c, posts] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<ClubPost[]>('posts', { club: id })]);
      setClub(c);
      let found = posts.find(p => p.id === postId);
      // Older posts are beyond the first page; page back until it is found.
      for (let page = posts; !found && page.length === 30;) {
        const last = page[page.length - 1];
        page = await clubs.request<ClubPost[]>('posts', { club: id, beforeAt: last.cursor, beforeId: last.id });
        found = page.find(p => p.id === postId);
      }
      if (!found) { setError('This post is no longer available.'); return; }
      setPost(found); setError('');
    } catch (e) { setError(loadError(e)); }
  }, [id, postId, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { let live = true; if (post?.mediaPath) void mediaUrls(id, [post.mediaPath]).then(map => { if (live) setUrl(map[post.mediaPath!] ?? ''); }).catch(e => { if (live) setError(loadError(e)); }); return () => { live = false; }; }, [id, post?.mediaPath]);
  if (!post) return <Screen tab="Clubs" decorated={false}><View style={{ gap: 12 }}><TitleHeader title="Post" subtitle={club?.name ?? ''} />{error ? <LoadError error={error} loaded={false} /> : <Txt variant="muted">Opening…</Txt>}</View></Screen>;
  const mine = post.author === account?.id, admin = canManage(club?.role);
  async function like() { try { setPost(await clubs.request<ClubPost>('like', { club: id, id: post!.id, active: !post!.liked })); } catch (e) { setError((e as Error).message); } }
  async function remove() {
    setBusy(true);
    try {
      if (mine || admin) { const result = await clubs.request<{ paths: string[] }>('delete-post', { club: id, id: post!.id, operation: randomUUID() }); void purge(id, result.paths); }
      router.back();
    } catch (e) { setError((e as Error).message); setConfirm(''); } finally { setBusy(false); }
  }
  async function hide() { try { await clubs.request('hide', { club: id, operation: randomUUID(), kind: 'post', target: post!.id }); router.back(); } catch (e) { setError((e as Error).message); } }
  async function report() {
    setBusy(true);
    try { await clubs.request('report', { club: id, id: randomUUID(), target: post!.id, kind: 'post', reason: 'Other', detail: detail.trim() }); setConfirm(''); setError(''); setDetail(''); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const date = new Date(post.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return <Screen tab="Clubs" decorated={false}>
    <View style={{ gap: 14 }}>
      <TitleHeader title={post.title} subtitle={club?.name ?? ''} />
      {post.mediaKind === 'video' ? (url ? <Player url={url} /> : <View style={{ height: 300, borderRadius: 16, backgroundColor: colors.muted }} />)
        : post.mediaKind === 'photo' ? <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: colors.muted, aspectRatio: post.width && post.height ? Math.max(0.6, Math.min(1.8, post.width / post.height)) : 1.33 }}>
          {!!url && <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel={post.title} />}
        </View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={post.authorName} size={36} userId={post.author} />
        <View style={{ flex: 1, minWidth: 0 }}><Txt numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.semibold }}>{post.authorName}</Txt><Txt variant="small" style={{ fontSize: 11 }}>{date}</Txt></View>
        <Touch label={post.liked ? 'Unlike' : 'Like'} onPress={() => void like()} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.border }}>
          <Mci name={post.liked ? 'heart' : 'heart-outline'} size={18} color={post.liked ? colors.danger : colors.ink} /><Txt style={{ fontSize: 14 }}>{post.likes}</Txt>
        </Touch>
      </View>
      {!!post.caption && <Txt style={{ fontSize: 15, lineHeight: 22 }}>{post.caption}</Txt>}
      <LoadError error={error} loaded={true} />
      {(mine || admin) && <Button title="Delete post" secondary onPress={() => setConfirm('delete')} />}
      {admin && !mine && <Button needsInternet title="Hide from the club" secondary onPress={() => void hide()} />}
      {!mine && <Button title="Report" secondary onPress={() => setConfirm('report')} />}
    </View>
    <Dialog visible={confirm === 'delete'} title="Delete this post?" onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Delete" danger busy={busy} onPress={() => void remove()} /><Button title="Keep" secondary onPress={() => setConfirm('')} />
    </View>}>It disappears from the showcase for everyone, and its photo or video is removed.</Dialog>
    <Dialog visible={confirm === 'report'} title="Report this post" onClose={() => setConfirm('')} actions={<View style={{ gap: 10 }}>
      <Field label="What is wrong with it?" value={detail} onChangeText={setDetail} maxLength={4000} multiline />
      <Button needsInternet title="Send report" danger busy={busy} disabled={!detail.trim()} onPress={() => void report()} /><Button title="Cancel" secondary onPress={() => setConfirm('')} />
    </View>}>Reports go to the Kaivo team.</Dialog>
  </Screen>;
}
