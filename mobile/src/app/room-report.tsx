import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, LoadError, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { useCollaboration } from '@/features/rooms/collaboration-provider';
import { loadError } from '@/lib/network';
import { Choices } from '@/features/planner/components';
import { useDraftGuard } from '@/features/courses/components';
type Capabilities = {
    reports: boolean;
    operator: string | null;
    appeals: string | null;
};
export default function Report() {
    const params = useLocalSearchParams<{
        id: string;
        target: string;
        kind: string;
    }>(), room = useRooms().rooms.find(r => r.id === params.id);
    if (!room)
        return <Screen><PageHeader title="Report content" back={() => router.back()}/><Notice>This room is unavailable.</Notice></Screen>;
    return <ReportForm key={`${params.id}:${params.target}`} {...params}/>;
}
function ReportForm({ id, target, kind }: {
    id: string;
    target: string;
    kind: string;
}) {
    const { request } = useCollaboration(), [capabilities, setCapabilities] = useState<Capabilities | null>(null), [reason, setReason] = useState('Other'), [detail, setDetail] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [receipt, setReceipt] = useState('');
    const [operation] = useState(() => randomUUID()), working = useRef(false), guard = useDraftGuard(!!detail && !receipt, busy);
    useEffect(() => { let alive = true; request<Capabilities>('capabilities', { room: id }).then(value => { if (alive)
        setCapabilities(value); }).catch(e => { if (alive)
        setError(loadError(e)); }); return () => { alive = false; }; }, [id, request]);
    async function submit() { if (working.current)
        return; if (!detail.trim() || detail.length > 4000) {
        setError('Explain the concern in 1–4,000 characters.');
        return;
    } working.current = true; setBusy(true); setError(''); try {
        const response = await request<{
            receipt: string;
        }>('report', { room: id, target, kind, id: operation, reason, detail });
        setReceipt(response.receipt);
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        working.current = false;
        setBusy(false);
    } }
    return <Screen><PageHeader title="Report content" back={() => router.back()}/><View style={{ gap: 16 }}><LoadError error={error} loaded={!!capabilities}/>{receipt ? <><Notice>Report received. Receipt: {receipt}</Notice><Txt>This is an intake receipt, not a moderation decision.</Txt><Button title="Done" onPress={() => router.back()}/></> : capabilities?.reports ? <><Notice>Reported private-room content is shared with {capabilities.operator} for review. The review/reply target is 72 hours, not a guarantee. Appeals: {capabilities.appeals}.</Notice><Txt>Three distinct reporting accounts hide content pending review. Threats, self-harm, and illegal-content reports hide it immediately. Access requires a verified Google identity.</Txt><Choices label="Reason" value={reason} onChange={setReason} disabled={busy} options={['Harassment', 'Spam', 'Threat', 'Self-harm', 'Illegal content', 'Other'].map(name => ({ id: name, name }))}/><Field label="Details" multiline value={detail} editable={!busy} onChangeText={setDetail}/><Button needsInternet="Needs internet. Your text is kept." title="Submit report" busy={busy} onPress={() => void submit()}/></> : (capabilities || !error) && <Notice>{capabilities ? 'Reporting is unavailable until a real operator and intake are configured. No report has been submitted.' : 'Checking reporting availability…'}</Notice>}</View>{guard}</Screen>;
}
