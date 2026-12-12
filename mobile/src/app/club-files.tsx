import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Dialog, LoadError, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { useStudyTheme } from '@/theme/provider';
import { Mci, type MciName } from '@/features/wellness/icons';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { canManage, fileSize, type ClubFile, type ClubProfile } from '@/features/clubs/model';
import { discard, mediaUrls, pickFile, purge, upload, verifyFile } from '@/features/clubs/media';

const iconFor = (type: string): MciName => type.includes('pdf') ? 'file-pdf-box' : type.includes('presentation') ? 'file-powerpoint-outline' : type.includes('sheet') ? 'file-excel-outline' : type.includes('word') ? 'file-word-outline' : type.startsWith('image/') ? 'file-image-outline' : 'file-document-outline';

export default function ClubFiles() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme();
  const [club, setClub] = useState<ClubProfile | null>(null), [files, setFiles] = useState<ClubFile[] | null>(null), [busy, setBusy] = useState(''), [error, setError] = useState(''), [removing, setRemoving] = useState<ClubFile | null>(null);
  const load = useCallback(async () => {
    try { const [c, list] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<ClubFile[]>('files', { club: id })]); setClub(c); setFiles(list); setError(''); }
    catch (e) { setError(loadError(e)); }
  }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  async function add() {
    setError('');
    const picked = await pickFile().catch(e => { setError((e as Error).message); return null; });
    if (!picked) return;
    let path = '';
    try {
      setBusy('Uploading…'); path = await upload(id, 'file', picked);
      setBusy('Checking file…'); await verifyFile(id, path, picked.name ?? `file.${picked.ext}`);
      await clubs.request('add-file', { club: id, id: randomUUID(), operation: randomUUID(), title: (picked.name ?? 'File').replace(/\.[^.]+$/, ''), filename: picked.name ?? `file.${picked.ext}`, fileType: picked.mime, path });
      await load();
    } catch (e) { if (path) void purge(id, [path]); setError((e as Error).message); }
    finally { setBusy(''); discard(picked); }
  }
  async function open(file: ClubFile) {
    try { const urls = await mediaUrls(id, [file.path]); if (urls[file.path]) await Linking.openURL(urls[file.path]); else throw new Error(); }
    catch { setError('This file could not be opened. Try again.'); }
  }
  async function remove(file: ClubFile) {
    setRemoving(null);
    try { const result = await clubs.request<{ paths: string[] }>('remove-file', { club: id, id: file.id, operation: randomUUID() }); void purge(id, result.paths); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  const admin = canManage(club?.role);
  return <Screen tab="Clubs" decorated={false} footer={<Button needsInternet title={busy || '+ Add file'} busy={!!busy} onPress={() => void add()} />}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="Files" subtitle={club ? `${club.name} · PDF, Word, slides, sheets, images` : 'Shared files'} />
      <LoadError error={error} loaded={!!files} />
      {files && !files.length && <Notice>No files yet. Share chord sheets, guides or rules (up to 10 MB each).</Notice>}
      {!!files?.length && <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16 }}>
        {files.map((f, i) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
          <Touch label={`Open ${f.title}`} onPress={() => void open(f)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Mci name={iconFor(f.type)} size={22} color={colors.tileMutedFg} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><Txt numberOfLines={1} style={{ fontSize: 14 }}>{f.title}</Txt><Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{fileSize(f.size)} · {f.by}</Txt></View>
          </Touch>
          {(f.mine || admin) && <Touch label={`Remove ${f.title}`} onPress={() => setRemoving(f)} style={{ width: 40, alignItems: 'center' }}><Mci name="delete-outline" size={20} color={colors.secondary} /></Touch>}
        </View>)}
      </View>}
    </View>
    <Dialog visible={!!removing} title={`Remove ${removing?.title ?? 'file'}?`} onClose={() => setRemoving(null)} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Remove" danger onPress={() => removing && void remove(removing)} /><Button title="Keep" secondary onPress={() => setRemoving(null)} />
    </View>}>It is removed for every member.</Dialog>
  </Screen>;
}
