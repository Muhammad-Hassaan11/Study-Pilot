import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useNotifications } from '@/features/rooms/notifications';
import { supportedOffsets } from '@/features/rooms/notification-model';
export default function NotificationSettings() {
    const data = useNotifications(), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    async function act(work: () => Promise<void>) { if (busy)
        return; setBusy(true); setError(''); try {
        await work();
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    return <Screen><PageHeader title="Notification preferences" back={() => router.back()}/><View style={{ gap: 16 }}>{!!(error || data.error) && <Notice error>{error || data.error}</Notice>}<Card style={{ padding: 16, gap: 10 }}><Txt variant="section">In-app reminders</Txt><Txt>{data.preferences.inApp ? 'On' : 'Off'} · Account-scoped on this device</Txt><Button title={data.preferences.inApp ? 'Turn off in-app reminders' : 'Enable in-app reminders'} busy={busy} disabled={!data.ready} onPress={() => void act(() => data.save({ inApp: !data.preferences.inApp, enabledAt: Date.now() }))}/></Card><Card style={{ padding: 16, gap: 10 }}><Txt variant="section">{Platform.OS === 'web' ? 'Browser notifications' : 'Device notifications'}</Txt><Txt>Permission: {data.permission}</Txt><Txt>Delivery: {data.preferences.device && data.permission === 'granted' ? 'Foreground alerts enabled' : 'Not enabled'}</Txt><Notice>Alerts are attempted only while StudyPilot is open and active. Background and closed-app delivery are not supported. Enabling permission does not guarantee an alert was displayed.</Notice><Button title={data.preferences.device ? 'Turn off device alerts' : 'Enable device alerts'} busy={busy} disabled={!data.ready || data.permission === 'unsupported'} onPress={() => void act(data.preferences.device ? () => data.save({ device: false }) : data.enableDevice)}/>{data.permission === 'denied' && <><Notice>Permission was denied. Change it in system settings to enable alerts; StudyPilot will not repeatedly prompt.</Notice>{Platform.OS !== 'web' && <Button title="Open system settings" secondary onPress={() => void act(() => Linking.openSettings())}/>}</>}</Card><Txt variant="section">Default deadline timing</Txt><Txt>Applies to new deadlines. Existing deadlines keep their saved offsets. Room events alert at their exact event time.</Txt>{supportedOffsets.map(offset => <Touch key={offset} label={`${offset} minutes before`} selected={data.preferences.offsets.includes(offset)} disabled={busy || !data.ready} onPress={() => void act(() => data.save({ offsets: data.preferences.offsets.includes(offset) ? data.preferences.offsets.filter(v => v !== offset) : [...data.preferences.offsets, offset] }))}><Txt>{data.preferences.offsets.includes(offset) ? '✓ ' : ''}{offset >= 1440 ? `${offset / 1440} day(s)` : offset >= 60 ? `${offset / 60} hour(s)` : `${offset} minutes`} before</Txt></Touch>)}</View></Screen>;
}
