import { View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Card, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { SignOutButton } from '@/features/foundation/sign-out';
export default function AccountScreen(){
 const {account,profile}=useFoundation();
 return <Screen><PageHeader title="Account and data" back={()=>router.canGoBack()?router.back():router.replace('/settings')}/>
  <View style={{gap:20}}><Card style={{padding:20,gap:15}}><Avatar name={profile?.name??''} size={58} userId={account?.id}/><Txt variant="section">{profile?.name||'Your workspace'}</Txt><Txt variant="muted">Google account · {account?.email}</Txt></Card>
  <Txt variant="section">Where your data lives</Txt><Txt>Changes save on this device first. Until synced, they are not backed up to your account. Uninstalling the app or clearing its storage can lose unsynced work. Sign-out clears your local account records and reminders.</Txt>
  <SignOutButton/><Button title="Review legacy data import" secondary onPress={()=>router.push('/migration')}/>
  <Txt variant="section">Account deletion</Txt><Notice>Account deletion is not enabled. Transfer ownership of owned rooms and wait for acceptance, or delete those rooms, before requesting account removal from the operator. No account deletion has been scheduled.</Notice></View></Screen>;
}
