import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { useNotifications } from '@/features/rooms/notifications';
import { supportedOffsets } from '@/features/rooms/notification-model';
import { useFoundation } from '@/features/foundation/provider';
import { hourLabel } from '@/features/insights/estimate';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { useReminderHour } from '@/features/insights/hooks';
import { backgroundSetup } from '@/features/rooms/background-setup';
const setup = backgroundSetup(Platform.OS === 'android' ? (Platform.constants as { Brand?: string }).Brand : undefined);
export default function NotificationSettings() {
    const data = useNotifications(), { account } = useFoundation(), smart = useSmartSettings(), usualHour = useReminderHour(account?.id ?? '', smart.value?.reminderTime === true), [error, setError] = useState(''), [busy, setBusy] = useState(false);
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
    return <Screen><PageHeader title="Notification preferences" back={() => router.back()}/><View style={{ gap: 16 }}>{!!(error || data.error) && <Notice error>{error || data.error}</Notice>}<Card style={{ padding: 16, gap: 10 }}><Txt variant="section">In-app reminders</Txt><Txt>{data.preferences.inApp ? 'On' : 'Off'} · Account-scoped on this device</Txt><Button title={data.preferences.inApp ? 'Turn off in-app reminders' : 'Enable in-app reminders'} busy={busy} disabled={!data.ready} onPress={() => void act(() => data.save({ inApp: !data.preferences.inApp, enabledAt: Date.now() }))}/></Card><Card style={{ padding: 16, gap: 10 }}><Txt variant="section">{Platform.OS === 'web' ? 'Browser notifications' : 'Device notifications'}</Txt><Txt>Permission: {data.permission}</Txt><Txt>Delivery: {data.preferences.device && data.permission === 'granted' ? (Platform.OS === 'web' ? 'Alerts while Kaivo is open' : 'Scheduled on this device') : 'Not enabled'}</Txt><Notice>{Platform.OS === 'web' ? 'Alerts are attempted only while Kaivo is open.' : 'Planner and room reminders are scheduled on this device, so they can alert while Kaivo is closed. Alerts never show a room or reminder title. Android may deliver them a couple of minutes late.'}</Notice><Button title={data.preferences.device ? 'Turn off device alerts' : 'Enable device alerts'} busy={busy} disabled={!data.ready || data.permission === 'unsupported'} onPress={() => void act(data.preferences.device ? () => data.save({ device: false }) : data.enableDevice)}/>{data.permission === 'denied' && <><Notice>Permission was denied. Change it in system settings to enable alerts; Kaivo will not repeatedly prompt.</Notice>{Platform.OS !== 'web' && <Button title="Open system settings" secondary onPress={() => void act(() => Linking.openSettings())}/>}</>}</Card>{Platform.OS === 'android' && <Card style={{ padding: 16, gap: 10 }}><Txt variant="section" accessibilityRole="header">Reminders when Kaivo is closed</Txt><Txt>Some phones stop closed apps from showing scheduled reminders. On {setup.maker}, allow Kaivo once:</Txt>{setup.steps.map((step, i) => <Txt key={step}>{i + 1}. {step}</Txt>)}<Button title="Open Kaivo settings" secondary onPress={() => void act(() => Linking.openSettings())}/><Txt variant="small">Android does not let apps change these settings themselves.</Txt></Card>}{usualHour !== null && <Txt variant="small">You usually check reminders around {hourLabel(usualHour)}</Txt>}<Txt variant="section">Default deadline timing</Txt><Txt>Applies to new deadlines. Existing deadlines keep their saved offsets. Room events alert at their exact event time.</Txt>{supportedOffsets.map(offset => <Touch key={offset} label={`${offset} minutes before`} selected={data.preferences.offsets.includes(offset)} disabled={busy || !data.ready} onPress={() => void act(() => data.save({ offsets: data.preferences.offsets.includes(offset) ? data.preferences.offsets.filter(v => v !== offset) : [...data.preferences.offsets, offset] }))}><Txt>{data.preferences.offsets.includes(offset) ? '✓ ' : ''}{offset >= 1440 ? `${offset / 1440} day(s)` : offset >= 60 ? `${offset / 60} hour(s)` : `${offset} minutes`} before</Txt></Touch>)}</View></Screen>;
}
