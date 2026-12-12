import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, LoadError, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { loadError, onReconnect, useOffline } from '@/lib/network';
import { NOT_LOADED } from '@/lib/network-error';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, clubCategories, validateClub, type ClubCategory, type ClubProfile } from '@/features/clubs/model';
import { ClubAvatar } from '@/features/clubs/components';

export default function ClubEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { profile } = useFoundation();
  const [name, setName] = useState(''), [category, setCategory] = useState<ClubCategory>('music'), [description, setDescription] = useState(''), [rules, setRules] = useState('');
  const [revision, setRevision] = useState(0), [loaded, setLoaded] = useState(!id), [busy, setBusy] = useState(false), [error, setError] = useState(''), [tried, setTried] = useState(false), [attempt, setAttempt] = useState(0), offline = useOffline();
  const operation = useRef(randomUUID()), newId = useRef(randomUUID());
  // Only request, which never changes: a list refresh must not reload the form over typed text.
  const { request } = clubs;
  useEffect(() => {
    if (!id) return;
    let live = true;
    void request<ClubProfile>('read', { club: id }).then(c => {
      if (!live) return;
      setName(c.name); setCategory(c.category); setDescription(c.description); setRules(c.rules); setRevision(c.revision); setLoaded(true); setError('');
    }).catch(e => { if (live) setError(loadError(e)); });
    return () => { live = false; };
  }, [id, request, attempt]);
  // Until the club has loaded, load it again when the connection returns.
  useEffect(() => loaded ? undefined : onReconnect(() => setAttempt(n => n + 1)), [loaded]);
  const errors = validateClub({ name, category, description, rules });
  async function save() {
    setTried(true);
    if (Object.keys(errors).length || busy) return;
    setBusy(true); setError('');
    try {
      const fields = { name: name.trim(), category, description: description.trim(), rules: rules.trim(), operation: operation.current };
      if (id) await clubs.request('update', { club: id, revision, ...fields });
      else await clubs.request('create', { id: newId.current, ...fields });
      await clubs.refresh();
      if (id) router.back(); else router.replace({ pathname: '/club' as never, params: { id: newId.current } });
    } catch (e) { setError((e as Error).message); operation.current = randomUUID(); }
    finally { setBusy(false); }
  }
  return <Screen tab="Clubs" decorated={false} footer={<Button needsInternet title={busy ? 'Saving…' : id ? 'Save changes' : 'Create club'} busy={busy} disabled={!loaded} onPress={() => void save()} />}>
    <View style={{ gap: 16 }}>
      <TitleHeader title={id ? 'Edit club' : 'Create a club'} subtitle={id ? 'Admins can change these details.' : 'You will be the owner and can invite friends.'} />
      {!profile?.name.trim() && <Notice>Add your name in your profile so members know who you are.</Notice>}
      <Field label="Club name" value={name} onChangeText={setName} maxLength={60} placeholder="Code Crew" error={tried ? errors.name : undefined} />
      <View style={{ gap: 8 }}>
        <Txt variant="label">What is it about?</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {clubCategories.map(c => {
            const on = c === category, info = CLUB_CATEGORIES[c];
            return <Touch key={c} label={`${info.label}${on ? ', selected' : ''}`} selected={on} onPress={() => setCategory(c)} style={{ width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.mint : colors.surface }}>
              <ClubAvatar category={c} size={40} />
              <Txt numberOfLines={1} style={{ fontSize: 12, fontFamily: on ? fonts.bold : fonts.regular }}>{info.label}</Txt>
              <Txt variant="small" numberOfLines={1} style={{ fontSize: 10 }}>Events: {info.word}</Txt>
            </Touch>;
          })}
        </View>
      </View>
      <Field label="Short description (optional)" value={description} onChangeText={setDescription} maxLength={160} placeholder="Build small projects together" error={tried ? errors.description : undefined} />
      <Field label="Rules (optional)" value={rules} onChangeText={setRules} maxLength={2000} multiline placeholder={'Be kind and respectful.\nNo spam.'} style={{ minHeight: 110, textAlignVertical: 'top' }} error={tried ? errors.rules : undefined} />
      <LoadError error={error} loaded={loaded} />
      {!loaded && error === NOT_LOADED && !offline && <Button title="Try again" secondary onPress={() => setAttempt(n => n + 1)} />}
    </View>
  </Screen>;
}
