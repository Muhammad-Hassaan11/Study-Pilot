import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, LoadError, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci } from '@/features/wellness/icons';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { mergeById, type ClubPost, type ClubProfile } from '@/features/clubs/model';
import { PostMedia } from '@/features/clubs/components';

export default function ClubShowcase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme();
  const [club, setClub] = useState<ClubProfile | null>(null), [posts, setPosts] = useState<ClubPost[] | null>(null), [more, setMore] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const load = useCallback(async () => {
    try { const [c, page] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<ClubPost[]>('posts', { club: id })]); setClub(c); setPosts(page); setMore(page.length === 30); setError(''); }
    catch (e) { setError(loadError(e)); }
  }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function older() {
    const last = posts?.[posts.length - 1]; if (!last || busy) return;
    setBusy(true);
    try { const page = await clubs.request<ClubPost[]>('posts', { club: id, beforeAt: last.cursor, beforeId: last.id }); setPosts(current => mergeById(current ?? [], page)); setMore(page.length === 30); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Screen tab="Clubs" decorated={false} footer={<Button title="+ Post" onPress={() => router.push({ pathname: '/club-post' as never, params: { id } })} />}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="Showcase" subtitle={club ? `${club.name} · ${club.shared} shared` : 'What members shared'} />
      <LoadError error={error} loaded={!!posts} />
      {posts && !posts.length && <Notice>Nothing shared yet. Be the first to post a photo, video or tip.</Notice>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {(posts ?? []).map(post => <Touch key={post.id} label={`Open ${post.title} by ${post.authorName}`} onPress={() => router.push({ pathname: '/club-post-view' as never, params: { id, post: post.id } })} style={{ width: '48%', flexGrow: 1, gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 6 }}>
          <PostMedia club={id} post={post} height={130} rounded={10} />
          <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.semibold, paddingHorizontal: 2 }}>{post.title}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2, paddingBottom: 2 }}>
            <Txt numberOfLines={1} style={{ flex: 1, fontSize: 11, color: colors.secondary }}>{post.authorName}</Txt>
            <Mci name={post.liked ? 'heart' : 'heart-outline'} size={13} color={post.liked ? colors.danger : colors.secondary} /><Txt style={{ fontSize: 11, color: colors.secondary }}>{post.likes}</Txt>
          </View>
        </Touch>)}
      </View>
      {more && <Button needsInternet title="Load more" secondary busy={busy} onPress={() => void older()} />}
    </View>
  </Screen>;
}
