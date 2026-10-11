// SDK 57's root entry point also loads remote push token registration, which
// errors in Android Expo Go. Import only the modules needed for local reminders.
import { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications/build/NotificationPermissions';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
import { Platform } from 'react-native';
export async function permission() { return (await getPermissionsAsync()).status; }
export async function enable() {
    if (Platform.OS === 'android')
        await setNotificationChannelAsync('study-reminders', { name: 'Study reminders', importance: AndroidImportance.DEFAULT });
    const current = await getPermissionsAsync();
    return current.status === 'undetermined' && current.canAskAgain ? (await requestPermissionsAsync()).status : current.status;
}
export async function present(id: string) {
    setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
    // Generic copy deliberately contains no private task or room data. Opening the app reauthorizes destinations.
    await scheduleNotificationAsync({ identifier: id, content: { title: 'StudyPilot reminder', body: 'Open StudyPilot to view your current reminders.' }, trigger: null });
}
