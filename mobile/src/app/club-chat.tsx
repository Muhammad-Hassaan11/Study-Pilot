import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import * as Clipboard from 'expo-clipboard';
import { Avatar, Button, Dialog, Field, LoadError, NeedsInternet, Notice, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci } from '@/features/wellness/icons';
import { useFoundation } from '@/features/foundation/provider';
import { useTopicSignals } from '@/lib/realtime/room-signals';
import { reactionEmojis } from '@/features/rooms/collaboration';
import { loadError, onReconnect, useOffline } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, canManage, categoryOf, mergeById, pollOptions, type ClubMessage, type ClubProfile } from '@/features/clubs/model';
import { ClubAvatar, EventCard } from '@/features/clubs/components';
import { clock12 } from '@/features/planner/clash';
import { localParts } from '@/features/planner/time';

const reasons = ['Harassment', 'Spam', 'Threat', 'Self-harm', 'Illegal content', 'Other'] as const;

// Unsent text per account and club, in memory only, so leaving the chat while offline keeps it.
// The message id and operation stay with the text: sending the same text again can then never post it twice.
type Draft = { text: string; ids?: { id: string; operation: string } };
const drafts = new Map<string, Draft>();

export default function ClubChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const offline = useOffline(), clubs = useClubs(), { colors } = useStudyTheme(), { account, profile } = useFoundation(), insets = useSafeAreaInsets(), zone = profile?.timezone || 'UTC';
  const [club, setClub] = useState<ClubProfile | null>(null), [messages, setMessages] = useState<ClubMessage[]>([]), [more, setMore] = useState(true);
  const draftKey = `${account?.id}:${id}`, [text, setTextState] = useState(() => drafts.get(draftKey)?.text ?? ''), [sending, setSending] = useState(false), [error, setError] = useState(''), [loadProblem, setLoadProblem] = useState(''), [note, setNote] = useState('');
  // Two kinds of problem, so a quiet reload never wipes the reason a message was refused.
  const draft = useRef<Draft>(drafts.get(draftKey) ?? { text: '' });
  const setText = (value: string) => { setTextState(value); draft.current = { text: value }; if (value) drafts.set(draftKey, draft.current); else drafts.delete(draftKey); };
  const [selected, setSelected] = useState<ClubMessage | null>(null), [sheet, setSheet] = useState<'' | 'add' | 'poll' | 'report'>('');
  const [question, setQuestion] = useState(''), [options, setOptions] = useState(['', '']), [reason, setReason] = useState<string>('Spam'), [detail, setDetail] = useState('');
  const loadingOlder = useRef(false), pending = useRef<{ poll: string; ids: { id: string; operation: string } } | null>(null);

  // These two never change. Depending on the whole clubs value reloaded the chat after every list refresh, without end.
  const { request, refresh } = clubs;
  const loadLatest = useCallback(async () => {
    if (!id) return;
    try {
      const latest = await request<ClubMessage[]>('messages', { club: id });
      setMessages(current => mergeById(current, latest)); setLoadProblem('');
      void request('read-chat', { club: id }).then(() => refresh()).catch(() => {});
    } catch (e) { setLoadProblem(loadError(e)); }
  }, [id, request, refresh]);
  useEffect(() => {
    if (!id) return;
    const open = () => {
      void request<ClubProfile>('read', { club: id }).then(setClub).catch(e => setLoadProblem(loadError(e)));
      void loadLatest();
    };
    const first = setTimeout(open, 0), back = onReconnect(open);
    const timer = setInterval(() => { if (AppState.currentState === 'active') void loadLatest(); }, 15000);
    return () => { clearTimeout(first); clearInterval(timer); back(); };
  }, [id, request, loadLatest]);
  useTopicSignals(id ? ['mobile-club:' + id] : [], ['subscribed', 'mobile_club_messages', 'mobile_club_message_reactions', 'mobile_club_poll_votes', 'mobile_club_rsvps'], () => { void loadLatest(); });

  async function older() {
    const last = messages[messages.length - 1];
    if (!last || !more || loadingOlder.current) return;
    loadingOlder.current = true;
    try { const page = await clubs.request<ClubMessage[]>('messages', { club: id, beforeAt: last.cursor, beforeId: last.id }); setMore(page.length === 50); setMessages(current => mergeById(current, page)); }
    catch { /* scrolling up again retries */ } finally { loadingOlder.current = false; }
  }
  async function send(kind: 'text' | 'poll', body: string, extra: Record<string, unknown> = {}) {
    if (sending || !body.trim()) return false;
    const sent = draft.current, fresh = { id: randomUUID(), operation: randomUUID() };
    const poll = JSON.stringify([body, extra]);
    if (kind === 'poll' && pending.current?.poll !== poll) pending.current = { poll, ids: fresh };
    const ids = kind === 'poll' ? pending.current!.ids : (sent.ids ??= fresh);
    setSending(true); setError('');
    try {
      const message = await clubs.request<ClubMessage>('send', { club: id, ...ids, kind, body: body.trim(), ...extra });
      if (kind === 'poll') pending.current = null;
      else {
        if (drafts.get(draftKey) === sent) drafts.delete(draftKey);
        if (draft.current === sent) { draft.current = { text: '' }; setTextState(''); }
      }
      setMessages(current => mergeById(current, [message])); return true;
    } catch (e) { setError((e as Error).message); return false; } finally { setSending(false); }
  }
  const replace = (message: ClubMessage) => setMessages(current => mergeById(current, [message]));
  async function act(work: () => Promise<void>) { setError(''); try { await work(); } catch (e) { setError((e as Error).message); } }
  const react = (message: ClubMessage, emoji: string) => act(async () => { const mine = message.reactions.some(r => r.emoji === emoji && r.mine); replace(await clubs.request<ClubMessage>('react', { club: id, id: message.id, emoji, active: !mine })); });
  const vote = (message: ClubMessage, option: number) => act(async () => replace(await clubs.request<ClubMessage>('vote', { club: id, id: message.id, option })));

  const info = CLUB_CATEGORIES[categoryOf(club?.category ?? 'other')], admin = canManage(club?.role);
  const render = ({ item: m, index }: { item: ClubMessage; index: number }) => {
    const mine = m.author === account?.id, previous = messages[index + 1], grouped = previous && previous.author === m.author && m.at - previous.at < 300000 && m.kind === 'text';
    const time = clock12(localParts(m.at, zone).time);
    if (m.kind === 'event' && m.event) return <View style={{ marginVertical: 6, gap: 4 }}>
      <Txt variant="small" style={{ fontSize: 11, textAlign: 'center' }}>{m.authorName} added a {info.word.toLowerCase()} · {time}</Txt>
      <EventCard club={id} event={m.event} word={info.word} />
    </View>;
    return <View style={{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8, marginTop: grouped ? 2 : 10 }}>
      {!mine && <View style={{ width: 32 }}>{!grouped && <Avatar name={m.authorName} size={32} userId={m.author} />}</View>}
      <Touch label={`Message from ${m.authorName}: ${m.hidden ? 'removed' : m.body}`} onPress={() => !m.hidden && setSelected(m)} style={{ maxWidth: '80%', minHeight: 0, minWidth: 0, borderRadius: 16, padding: 10, gap: 4, backgroundColor: mine ? colors.accent : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
        {!mine && !grouped && <Txt style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.success }}>{m.authorName}</Txt>}
        {m.hidden ? <Txt style={{ fontSize: 14, fontStyle: 'italic', color: mine ? colors.onAccent : colors.secondary }}>Message removed</Txt> : <>
          <Txt style={{ fontSize: 15, color: mine ? colors.onAccent : colors.ink, fontFamily: m.kind === 'poll' ? fonts.semibold : fonts.regular }}>{m.body}</Txt>
          {m.poll && <View style={{ gap: 6, minWidth: 220 }}>
            {m.poll.options.map((option, i) => {
              const total = m.poll!.counts.reduce((a, b) => a + b, 0) || 1, share = m.poll!.counts[i] / total, chosen = m.poll!.mine === i;
              return <Touch key={i} label={`Vote ${option}, ${m.poll!.counts[i]} votes`} selected={chosen} onPress={() => void vote(m, i)} style={{ minHeight: 38, borderRadius: 10, overflow: 'hidden', backgroundColor: mine ? 'rgba(255,255,255,0.12)' : colors.muted, justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(share * 100)}%`, backgroundColor: colors.mintStrong, opacity: 0.7 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 }}>
                  {chosen && <Icon name="check" size={12} color={mine ? colors.onAccent : colors.ink} />}
                  <Txt numberOfLines={1} style={{ flex: 1, fontSize: 13, color: mine ? colors.onAccent : colors.ink }}>{option}</Txt>
                  <Txt style={{ fontSize: 12, color: mine ? colors.onAccent : colors.secondary }}>{m.poll!.counts[i]}</Txt>
                </View>
              </Touch>;
            })}
          </View>}
        </>}
        <Txt style={{ fontSize: 10, alignSelf: 'flex-end', color: mine ? colors.onAccent : colors.secondary, opacity: 0.8 }}>{time}</Txt>
        {!!m.reactions.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {m.reactions.map(r => <Touch key={r.emoji} label={`${r.emoji} ${r.count}`} onPress={() => void react(m, r.emoji)} style={{ minHeight: 26, minWidth: 0, borderRadius: 13, paddingHorizontal: 7, backgroundColor: r.mine ? colors.mint : colors.muted }}><Txt style={{ fontSize: 12 }}>{r.emoji} {r.count}</Txt></Touch>)}
        </View>}
      </Touch>
    </View>;
  };

  return <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/club' as never, params: { id } }))} style={{ width: 40 }}><Icon name="back" size={22} /></Touch>
      {club && <ClubAvatar category={club.category} size={36} square club={club.id} path={club.avatarPath} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="label" numberOfLines={1} style={{ fontSize: 16, fontFamily: fonts.display }}>{club?.name ?? 'Club chat'}</Txt>
        <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{club ? `${club.members} members` : ''}</Txt>
      </View>
    </View>
    {club?.pinned && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.goldSoft, paddingHorizontal: 14, paddingVertical: 8 }}>
      <Mci name="pin-outline" size={14} color={colors.warningLabel} /><Txt numberOfLines={1} style={{ flex: 1, fontSize: 12, color: colors.warningLabel }}>{club.pinned.text}</Txt>
    </View>}
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <FlatList inverted data={messages} keyExtractor={m => m.id} renderItem={render} onEndReached={() => void older()} onEndReachedThreshold={0.4}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={loadProblem ? null : <Txt variant="muted" style={{ textAlign: 'center', marginTop: 40, transform: [{ scaleY: -1 }] }}>Say hello to the club 👋</Txt>} />
      <View style={{ paddingHorizontal: 12, gap: 6 }}><LoadError error={loadProblem} loaded={!!messages.length} />{!!error && <Notice error>{error}</Notice>}</View>
      {!!note && <View style={{ paddingHorizontal: 12 }}><Notice>{note}</Notice></View>}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: offline ? 6 : Math.max(insets.bottom, 10), borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background }}>
        <Touch label="Add a poll, post or event" onPress={() => setSheet('add')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mint, alignItems: 'center' }}><Icon name="plus" size={20} color={colors.tileMutedFg} /></Touch>
        <TextInput value={text} onChangeText={setText} placeholder="Message the club…" placeholderTextColor={colors.secondary} multiline maxLength={4000} accessibilityLabel="Message the club"
          style={{ flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, fontFamily: fonts.regular, color: colors.ink, backgroundColor: colors.surface }} />
        <Touch label={sending ? 'Sending' : 'Send'} disabled={!text.trim() || sending || offline} onPress={() => void send('text', text)} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', opacity: text.trim() && !offline ? 1 : 0.5 }}><Mci name="send" size={19} color={colors.onAccent} /></Touch>
      </View>
      {offline && <View style={{ paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.background }}><NeedsInternet text="Needs internet. Your text is kept." /></View>}
    </KeyboardAvoidingView>

    <Dialog visible={!!selected && !sheet} title="Message" onClose={() => setSelected(null)} actions={<View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{reactionEmojis.map(emoji => <Touch key={emoji} label={`React ${emoji}`} onPress={() => { if (selected) void react(selected, emoji); setSelected(null); }} style={{ width: 44, borderRadius: 22, alignItems: 'center', backgroundColor: colors.muted }}><Txt style={{ fontSize: 20 }}>{emoji}</Txt></Touch>)}</View>
      <Button title="Copy text" secondary onPress={() => { if (selected) void Clipboard.setStringAsync(selected.body); setSelected(null); }} />
      {selected && selected.author !== account?.id && <Button title="Report" secondary onPress={() => { setDetail(''); setSheet('report'); }} />}
      {admin && <Button needsInternet title="Remove for everyone" danger onPress={() => { const target = selected; setSelected(null); if (target) void act(async () => { await clubs.request('hide', { club: id, operation: randomUUID(), kind: 'message', target: target.id }); await loadLatest(); }); }} />}
      <Button title="Close" secondary onPress={() => setSelected(null)} />
    </View>}>{selected?.body ?? ''}</Dialog>

    <Dialog visible={sheet === 'add'} title="Add to chat" onClose={() => setSheet('')} actions={<View style={{ gap: 10 }}>
      <Button title="Poll" secondary icon={<Mci name="poll" size={18} color={colors.ink} />} onPress={() => { setQuestion(''); setOptions(['', '']); setSheet('poll'); }} />
      <Button title="Photo, video or tip" secondary icon={<Mci name="image-plus" size={18} color={colors.ink} />} onPress={() => { setSheet(''); router.push({ pathname: '/club-post' as never, params: { id } }); }} />
      {admin && <Button title={`New ${info.word.toLowerCase()}`} secondary icon={<Mci name="calendar-plus" size={18} color={colors.ink} />} onPress={() => { setSheet(''); router.push({ pathname: '/club-event-editor' as never, params: { id } }); }} />}
      <Button title="Close" secondary onPress={() => setSheet('')} />
    </View>}>Share something with everyone in the club.</Dialog>

    <Dialog visible={sheet === 'poll'} title="New poll" onClose={() => setSheet('')} actions={<View style={{ gap: 10 }}>
      <Field label="Question" value={question} onChangeText={setQuestion} maxLength={300} placeholder="Next match day?" />
      {options.map((o, i) => <Field key={i} label={`Option ${i + 1}`} value={o} maxLength={80} onChangeText={v => setOptions(list => list.map((x, j) => (j === i ? v : x)))} />)}
      {options.length < 6 && <Button title="Add option" secondary onPress={() => setOptions(list => [...list, ''])} />}
      <Button needsInternet title="Send poll" busy={sending} disabled={!question.trim() || !pollOptions(options)} onPress={() => void send('poll', question, { options: pollOptions(options) }).then(ok => { if (ok) setSheet(''); })} />
      <Button title="Cancel" secondary onPress={() => setSheet('')} />
    </View>}>Members can pick one option and change their vote.</Dialog>

    <Dialog visible={sheet === 'report'} title="Report message" onClose={() => { setSheet(''); setSelected(null); }} actions={<View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{reasons.map(r => <Touch key={r} label={r} selected={reason === r} onPress={() => setReason(r)} style={{ minHeight: 36, borderRadius: 18, paddingHorizontal: 12, borderWidth: 1, borderColor: reason === r ? colors.accent : colors.border, backgroundColor: reason === r ? colors.mint : colors.surface }}><Txt style={{ fontSize: 12 }}>{r}</Txt></Touch>)}</View>
      <Field label="What happened?" value={detail} onChangeText={setDetail} maxLength={4000} multiline />
      <Button needsInternet title="Send report" danger disabled={!detail.trim()} onPress={() => { const target = selected; setSheet(''); setSelected(null); if (target) void act(async () => { await clubs.request('report', { club: id, id: randomUUID(), target: target.id, kind: 'message', reason, detail: detail.trim() }); setNote('Thanks. Your report was sent.'); }); }} />
      <Button title="Cancel" secondary onPress={() => { setSheet(''); setSelected(null); }} />
    </View>}>Reports go to the Kaivo team. Serious reports hide the message right away.</Dialog>
  </View>;
}
