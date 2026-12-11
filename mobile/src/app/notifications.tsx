import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useNotifications } from '@/features/rooms/notifications';
import { exactDue } from '@/features/planner/time';
import type { NotificationRecord } from '@/features/rooms/notification-model';
export default function NotificationCenter() {
    const data = useNotifications(), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    async function open(item: NotificationRecord) { if (busy)
        return; setBusy(true); try {
        await data.markRead(item);
        if (item.room)
            router.push({ pathname: '/room-reminders', params: { id: item.room, event: item.target } });
        else if(item.target.includes(':')) { const split=item.target.lastIndexOf(':');router.push({pathname:'/class-editor',params:{id:item.target.slice(0,split),date:item.target.slice(split+1)}}); }
        else
            router.push({ pathname: '/deadline-editor', params: { id: item.target } });
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    async function remove(items: NotificationRecord[]) { if (busy)
        return; setBusy(true); try { await data.dismiss(items); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); } }
    return <Screen><PageHeader title="Notifications" back={() => router.back()}/><View style={{ gap: 14 }}>{!!(error || data.error) && <Notice error>{error || data.error}</Notice>}<Button title="Notification preferences" secondary onPress={() => router.push('/notification-settings')}/>{data.items.length > 1 && <Button title="Clear all" secondary busy={busy} onPress={() => void remove(data.items)}/>}{!data.items.length && <Notice>{data.preferences.inApp ? 'No current reminders.' : 'In-app reminders are turned off.'}</Notice>}{data.items.map(item => <Card key={item.id} style={{ padding: 16, gap: 8 }}><Txt variant="label">{item.read ? '' : '● Unread · '}{item.title}</Txt><Txt>{exactDue(item.due, item.timezone)}</Txt><View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Button title="Open" secondary busy={busy} onPress={() => void open(item)}/></View><View style={{ flex: 1 }}><Button title="Delete" danger busy={busy} onPress={() => void remove([item])}/></View></View></Card>)}</View></Screen>;
}
