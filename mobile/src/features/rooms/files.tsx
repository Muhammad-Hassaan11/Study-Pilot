import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { randomUUID } from 'expo-crypto';
import { getNetworkStateAsync } from 'expo-network';
import { Button, Notice, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';
import { useFoundation } from '../foundation/provider';
import { readPicked, openDownloaded, previewDownloaded } from './file-device';
import {RoomButton,RoomIconButton} from './presentation';
import type { Resource } from './collaboration';
async function transfer(payload: Record<string, unknown>, signal: AbortSignal, owner: string) {
    const network = await getNetworkStateAsync();
    if (network.isConnected === false || network.isInternetReachable === false)
        throw new Error('Reconnect before transferring files.');
    const { data } = await supabase!.auth.getSession();
    if (!data.session || data.session.user.id !== owner)
        throw new Error('Sign in to continue.');
    const token = data.session.access_token;
    const response = await perf.time(`api:mobile-room-file:${String(payload.action ?? 'unknown')}`, () => fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/mobile-room-file`, { method: 'POST', signal, headers: { Authorization: `Bearer ${token}`, apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }), r => String(r.status));
    if (!response.ok) {
        const value = await response.json().catch(() => ({ error: 'File service unavailable.' }));
        if (response.status === 404)
            throw new Error('Room file service is not deployed. Deploy mobile-room-file and try again.');
        if (response.status === 413)
            throw new Error('This file is too large. Choose a file smaller than 10 MB.');
        const detail = typeof value.error === 'string' ? value.error : '';
        if (/function|fetch|network|host/i.test(detail))
            throw new Error('Room files could not connect. Check your connection and try again.');
        throw new Error(detail || 'The file could not be uploaded. Please try again.');
    }
    return response;
}
export function FileTransfer({ room, current, onSaved,mode='all',compact=false }: {
    room: string;
    current?: Resource;
    onSaved: () => void;
    mode?:'all'|'upload'|'download'|'preview'|'replace';
    compact?:boolean;
}) {
    const { account } = useFoundation(), [status, setStatus] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [canRetry, setCanRetry] = useState(false);
    const active = useRef(true), controller = useRef<AbortController | null>(null), working = useRef(false), attempt = useRef<Record<string, unknown> | null>(null);
    useEffect(() => { active.current = true; return () => { active.current = false; controller.current?.abort(); attempt.current = null; }; }, [account?.id, room]);
    async function upload(retry = false) {
        if (working.current)
            return;
        working.current = true;
        setBusy(true);
        setError('');
        try {
            if (!retry || !attempt.current) {
                const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false, type: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'] });
                if (!active.current)
                    return;
                if (picked.canceled) {
                    setStatus('Selection cancelled.');
                    return;
                }
                const asset = picked.assets[0];
                if (asset.size !== undefined && asset.size > 10000000)
                    throw new Error('Maximum file size is 10,000,000 bytes.');
                const base64 = await readPicked(asset);
                if (!active.current)
                    return;
                attempt.current = { room, id: current?.id ?? randomUUID(), revision: current?.revision ?? 0, operation: randomUUID(), filename: asset.name, title: current?.title ?? asset.name, base64 };
            }
            controller.current = new AbortController();
            setStatus('Uploading and validating…');
            await transfer(attempt.current!, controller.current.signal, account!.id);
            if (active.current) {
                setStatus('Ready · File saved.');
                attempt.current = null;
                onSaved();
            }
        }
        catch (e) {
            if (active.current) {
                setCanRetry(!!attempt.current);
                setStatus('Not confirmed ready.');
                setError((e as Error).name === 'AbortError' ? 'Transfer cancelled locally. Reload Library to check whether the server accepted it before cancellation.' : (e as Error).message);
            }
        }
        finally {
            working.current = false;
            if (active.current)
                setBusy(false);
        }
    }
    async function download(preview=false) { if (working.current || !current)
        return; working.current = true; setBusy(true); setError(''); controller.current = new AbortController(); try {
        setStatus('Checking access and downloading…');
        const response = await transfer({ action: 'download', room, id: current.id }, controller.current.signal, account!.id);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (active.current) {
            await (preview?previewDownloaded:openDownloaded)(bytes, current.filename ?? 'resource', current.file_type ?? 'application/octet-stream');
            setStatus('Download opened.');
        }
    }
    catch (e) {
        if (active.current)
            setError((e as Error).message);
    }
    finally {
        working.current = false;
        if (active.current)
            setBusy(false);
    } }
    if(mode!=='all'){
      const title=mode==='upload'?'Upload file':mode==='replace'?'Replace file':mode==='preview'?'Preview':'Download';
      const icon=mode==='preview'?'eye':mode==='download'?'download':'upload';
      const press=()=>void (mode==='download'||mode==='preview'?download(mode==='preview'):upload());
      return <View style={{gap:6}}>{compact?<RoomIconButton label={`${title} ${current?.title??'file'}`} icon={icon} busy={busy} onPress={press} style={{borderRadius:24,backgroundColor:'#F1F4F2'}}/>:<RoomButton title={title} icon={icon} tone={mode==='download'?'teal':'outline'} busy={busy} onPress={press}/ >}{!!error&&<Notice error>{error}</Notice>}{canRetry&&<Button title="Retry upload" secondary busy={busy} onPress={()=>void upload(true)}/>}</View>;
    }
    return <View style={{ gap: 8 }}>{current && <><Txt variant="small">Ready · {current.filename} · {current.file_size} bytes</Txt><Button title={`Download ${current.title}`} secondary busy={busy} onPress={() => void download()}/></>}<Button title={current ? 'Replace file' : 'Upload private file'} secondary busy={busy} onPress={() => void upload()}/>{busy && <Button title="Cancel transfer" secondary onPress={() => controller.current?.abort()}/>}{!!status && <Txt accessibilityLiveRegion="polite">{status}</Txt>}{!!error && <><Notice error>{error}</Notice>{canRetry && <Button title="Retry same upload" secondary onPress={() => void upload(true)}/>}</>}</View>;
}
