// Import only the modules needed; the expo-notifications root entry also loads Expo Go-only code.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { getExpoPushTokenAsync } from 'expo-notifications/build/getExpoPushTokenAsync';
import { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

export const supported = true;
// Device-level, not per account: the server moves the token to whoever registers it.
const tokenKey = 'studypilot.device.pushToken';

export async function registerPush() {
  if (!supabase) return;
  if (Platform.OS === 'android') await setNotificationChannelAsync('room-messages', { name: 'Room messages', importance: AndroidImportance.HIGH });
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Push notifications are not configured for this build.');
  const token = (await getExpoPushTokenAsync({ projectId })).data;
  const { error } = await supabase.rpc('mobile_push_api', { action: 'register', token, platform: Platform.OS });
  if (error) throw new Error(error.message);
  await AsyncStorage.setItem(tokenKey, token);
}

export async function unregisterPush() {
  if (!supabase) return;
  const token = await AsyncStorage.getItem(tokenKey);
  if (!token) return;
  const { error } = await supabase.rpc('mobile_push_api', { action: 'unregister', token, platform: Platform.OS });
  if (error) throw new Error(error.message);
  await AsyncStorage.removeItem(tokenKey);
}
