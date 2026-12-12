import { useEffect, useRef, useState } from 'react';
import { Image, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, LoadError, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci, type MciName } from '@/features/wellness/icons';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { fileSize, validatePost, type ClubPost, type ClubProfile } from '@/features/clubs/model';
import { discard, pickPhoto, pickVideo, purge, upload, videoThumbnail, type LocalMedia } from '@/features/clubs/media';

type Mode = 'photo' | 'video' | 'text';
export default function ClubPostEditor() {
  const { id, challenge: challengeParam } = useLocalSearchParams<{ id: string; challenge?: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme();
  const [club, setClub] = useState<ClubProfile | null>(null), [mode, setMode] = useState<Mode>('photo'), [media, setMedia] = useState<LocalMedia | null>(null), [thumb, setThumb] = useState<LocalMedia | null>(null);
  const [title, setTitle] = useState(''), [caption, setCaption] = useState(''), [entry, setEntry] = useState(!!challengeParam);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [tried, setTried] = useState(false);
  const postId = useRef(randomUUID()), operation = useRef(randomUUID()), mounted = useRef(true);
  useEffect(() => { void clubs.request<ClubProfile>('read', { club: id }).then(setClub).catch(e => setError(loadError(e))); }, [id, clubs]);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => () => { discard(media); discard(thumb); }, [media, thumb]);
  const challenge = club?.challenge && (!challengeParam || club.challenge.id === challengeParam) ? club.challenge : null;
  const errors = validatePost({ title, caption, mediaKind: mode, size: media?.size, durationS: media?.durationS });
  const missing = mode !== 'text' && !media;

  async function choose(next: Mode, camera = false) {
    setError('');
    try {
      const picked = next === 'video' ? await pickVideo() : await pickPhoto(camera);
      if (!picked) return;
      setMedia(picked); setThumb(next === 'video' ? await videoThumbnail(picked) : null);
    } catch (e) { setError((e as Error).message); }
  }
  async function share() {
    setTried(true);
    if (Object.keys(errors).length || missing || busy) return;
    setError(''); const uploaded: string[] = [];
    try {
      let mediaPath: string | null = null, thumbPath: string | null = null;
      if (media) {
        setBusy(mode === 'video' ? 'Uploading video…' : 'Uploading photo…');
        mediaPath = await upload(id, mode === 'video' ? 'video' : 'photo', media); uploaded.push(mediaPath);
        if (thumb) { thumbPath = await upload(id, 'thumb', thumb); uploaded.push(thumbPath); }
      }
      setBusy('Sharing…');
      await clubs.request<ClubPost>('create-post', { club: id, id: postId.current, operation: operation.current, title: title.trim(), caption: caption.trim(), mediaKind: mode,
        mediaPath, thumbPath, width: media?.width ?? null, height: media?.height ?? null, durationS: media?.durationS ?? null, size: media?.size ?? null, challenge: entry && challenge ? challenge.id : null });
      if (mounted.current) router.back();
    } catch (e) {
      void purge(id, uploaded);
      operation.current = randomUUID();
      if (mounted.current) setError((e as Error).message);
    } finally { if (mounted.current) setBusy(''); }
  }
  const modes: [Mode, string, MciName][] = [['photo', 'Photo', 'image-outline'], ['video', 'Video', 'video-outline'], ['text', 'Tip', 'format-quote-open']];
  return <Screen tab="Clubs" decorated={false} footer={<Button needsInternet title={busy || 'Share with the club'} busy={!!busy} onPress={() => void share()} />}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="New post" subtitle={club?.name ?? 'Share with the club'} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {modes.map(([key, label, icon]) => <Touch key={key} label={label} selected={mode === key} onPress={() => { setMode(key); setMedia(null); setThumb(null); }} style={{ flex: 1, minHeight: 64, gap: 4, alignItems: 'center', borderRadius: 14, borderWidth: mode === key ? 2 : 1, borderColor: mode === key ? colors.accent : colors.border, backgroundColor: mode === key ? colors.mint : colors.surface }}>
          <Mci name={icon} size={22} color={colors.ink} /><Txt style={{ fontSize: 13, fontFamily: mode === key ? fonts.bold : fonts.regular }}>{label}</Txt>
        </Touch>)}
      </View>
      {mode !== 'text' && <View style={{ gap: 8 }}>
        {(thumb ?? media) ? <View style={{ height: 220, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={{ uri: (thumb ?? media)!.uri }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
          {mode === 'video' && <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, position: 'absolute', bottom: 10, right: 10 }}><Txt style={{ color: '#FFFFFF', fontSize: 12 }}>{Math.round(media?.durationS ?? 0)}s · {fileSize(media?.size ?? 0)}</Txt></View>}
        </View> : <View style={{ height: 140, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Mci name={mode === 'video' ? 'video-outline' : 'image-outline'} size={30} color={colors.secondary} />
          <Txt variant="small">{mode === 'video' ? 'Up to 60 seconds, 50 MB' : 'Photos are resized for quick loading'}</Txt>
        </View>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {mode === 'photo' && <View style={{ flex: 1 }}><Button title="Take photo" secondary onPress={() => void choose('photo', true)} /></View>}
          <View style={{ flex: 1 }}><Button title={mode === 'video' ? (media ? 'Choose another video' : 'Choose video') : (media ? 'Choose another' : 'Choose photo')} secondary onPress={() => void choose(mode)} /></View>
        </View>
        {tried && missing && <Txt style={{ fontSize: 13, color: colors.danger }}>Choose a {mode} first.</Txt>}
      </View>}
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={80} placeholder={mode === 'text' ? 'Tip for beginners' : 'Acoustic fingerstyle'} error={tried ? errors.title ?? errors.media : undefined} />
      <Field label={mode === 'text' ? 'Your tip' : 'Caption (optional)'} value={caption} onChangeText={setCaption} maxLength={500} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} error={tried ? errors.caption : undefined} />
      {challenge && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.goldSoft, borderRadius: 14, padding: 12 }}>
        <Mci name="trophy-outline" size={20} color={colors.warningLabel} />
        <View style={{ flex: 1, minWidth: 0 }}><Txt numberOfLines={1} style={{ fontSize: 14, fontFamily: fonts.semibold }}>Enter “{challenge.title}”</Txt><Txt variant="small" style={{ fontSize: 11 }}>Weekly challenge entry</Txt></View>
        <Switch value={entry} onValueChange={setEntry} accessibilityLabel="Enter the weekly challenge" />
      </View>}
      <LoadError error={error} loaded={true} />
    </View>
  </Screen>;
}
