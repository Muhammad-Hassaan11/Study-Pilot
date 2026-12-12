// Keep first: the boot clock starts when this module is evaluated.
import { markBoot, markBootPainted, usePerfReport } from '@/lib/perf';
import { JournalProvider } from '@/features/journal/provider';
import { WellnessProvider } from '@/features/wellness/provider';
import { AccountTrackerGuard } from '@/features/activities/context';
import { ActivityAutoDetectHost } from '@/features/activities/use-auto-detect';
import { HisaabProvider } from '@/features/hisaab/provider';
import { ShareToCareer } from '@/features/career/share';
import { PlannerReminderScheduler } from '@/features/planner/reminder-provider';
import { StudyProvider } from '@/features/study/provider';
import { RoomsProvider } from '@/features/rooms/provider';
import { CollaborationProvider } from '@/features/rooms/collaboration-provider';
import { NotificationsProvider } from '@/features/rooms/notifications';
import { ClubsProvider } from '@/features/clubs/provider';
import { GradingProvider } from '@/features/grading/provider';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Stack, ThemeProvider, DefaultTheme, DarkTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { FoundationProvider, useFoundation } from '@/features/foundation/provider';
import { StudyTheme, useStudyTheme } from '@/theme/provider';
import { Button, Screen, Txt, Notice } from '@/components/ui';
import { OfflineStrip } from '@/components/offline-strip';
import { PlannerProvider } from '@/features/planner/provider';
import { CoursesProvider } from '@/features/courses/provider';
import { openOfflineDatabase } from '../lib/offline/database';
import { OfflineSyncLifecycle } from '../lib/offline/sync-lifecycle';
import { NotesProvider } from '@/features/notes/provider';
import { NavigationPreferencesProvider } from '@/features/navigation/preferences';
import { CareerProvider } from '@/features/career/provider';
import { WardrobeProvider } from '@/features/wardrobe/store';

void SplashScreen.preventAutoHideAsync();
// Open SQLite while fonts load instead of after the first render. openOfflineDatabase() shares this
// in-flight promise with the effect below, and clears it on failure so the effect retries and reports.
if(Platform.OS!=='web')void openOfflineDatabase().catch(()=>{});
export default function RootLayout() {
  const [fontsLoaded,fontError]=useFonts({...MaterialCommunityIcons.font,PlusJakartaSans_700Bold,DMSans_400Regular,DMSans_500Medium,DMSans_600SemiBold,DMSans_700Bold});
  const [databaseReady,setDatabaseReady]=useState(Platform.OS==='web');
  const [databaseError,setDatabaseError]=useState('');
  const [databaseAttempt,setDatabaseAttempt]=useState(0);
  usePerfReport();
  useEffect(()=>{
    if(Platform.OS==='web')return;
    let active=true;
    void openOfflineDatabase().then(()=>{markBoot('database');if(active){setDatabaseReady(true);setDatabaseError('');}}).catch((error:unknown)=>{
      if(active)setDatabaseError(error instanceof Error?error.message:'Local database could not be opened.');
    });
    return()=>{active=false;};
  },[databaseAttempt]);
  useEffect(()=>{if(fontsLoaded||fontError)markBoot('fonts',fontError?'error':undefined);},[fontsLoaded,fontError]);
  // One continuous splash instead of splash → spinner → spinner while fonts and the database finish.
  const bootSettled=(fontsLoaded||!!fontError)&&(databaseReady||!!databaseError);
  useEffect(()=>{if(bootSettled)void SplashScreen.hideAsync();},[bootSettled]);
  if(!fontsLoaded&&!fontError)return <View style={{flex:1,backgroundColor:'#FAFAF4',justifyContent:'center'}}><ActivityIndicator color="#103747"/></View>;
  if(databaseError)return <SafeAreaProvider><Screen><View style={{flex:1,justifyContent:'center',gap:20}}><Txt variant="title">Local storage is unavailable</Txt><Notice error>{databaseError} Your existing data has not been reset.</Notice><Button title="Try again" onPress={()=>{setDatabaseError('');setDatabaseAttempt(value=>value+1);}}/></View></Screen></SafeAreaProvider>;
  if(!databaseReady)return <View style={{flex:1,backgroundColor:'#FAFAF4',justifyContent:'center'}}><ActivityIndicator color="#103747"/></View>;
  return <SafeAreaProvider><FoundationProvider><StudyTheme><NavigationPreferencesProvider><CoursesProvider><PlannerProvider><GradingProvider><NotesProvider><JournalProvider><WellnessProvider><CareerProvider><RoomsProvider><CollaborationProvider><NotificationsProvider><ClubsProvider><HisaabProvider><StudyProvider><WardrobeProvider><PlannerReminderScheduler/><OfflineSyncLifecycle/><OfflineStrip><AppRoutes/></OfflineStrip></WardrobeProvider></StudyProvider></HisaabProvider></ClubsProvider></NotificationsProvider></CollaborationProvider></RoomsProvider></CareerProvider></WellnessProvider></JournalProvider></NotesProvider></GradingProvider></PlannerProvider></CoursesProvider></NavigationPreferencesProvider></StudyTheme></FoundationProvider></SafeAreaProvider>;
}
function AppRoutes(){
  const {loading,error,retry,account,cached}=useFoundation();
  const {colors,isDark}=useStudyTheme();
  const base=isDark?DarkTheme:DefaultTheme;
  const settled=!(loading&&!account);
  useEffect(()=>{if(!settled)return;markBoot('account',error?'error':account?(cached?'cached':'online'):'signed-out');if(!error)markBootPainted('first-screen');},[settled,error,account,cached]);
  if(loading&&!account)return <View style={{flex:1,backgroundColor:colors.background,justifyContent:'center',alignItems:'center',gap:16}}><ActivityIndicator color={colors.accent}/><Txt variant="muted">Opening your workspace…</Txt></View>;
  if(error)return <Screen><View style={{flex:1,justifyContent:'center',gap:20}}><Txt variant="title">Let’s try that again.</Txt><Notice error>{error}</Notice><Button title="Try again" onPress={()=>void retry()}/></View></Screen>;
  return <ThemeProvider value={{...base,colors:{...base.colors,background:colors.background,card:colors.surface,text:colors.ink,border:colors.border,primary:colors.accent}}}><StatusBar style={isDark?'light':'dark'}/><View style={{flex:1}}><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.background},animation:'none'}}>
    <Stack.Screen name="index"/>
    <Stack.Screen name="auth/callback"/><Stack.Screen name="migration"/>
    <Stack.Screen name="join-room"/>
    <Stack.Protected guard={account?.kind==='google'}>
      <Stack.Screen name="sync-status"/>
      <Stack.Screen name="activities"/>
      <Stack.Screen name="lms"/>
      <Stack.Screen name="ai-planner"/><Stack.Screen name="wardrobe"/><Stack.Screen name="wardrobe-items"/><Stack.Screen name="wardrobe-add"/><Stack.Screen name="wardrobe-review"/><Stack.Screen name="wardrobe-item"/><Stack.Screen name="wardrobe-outfit"/><Stack.Screen name="wardrobe-outfits"/><Stack.Screen name="wardrobe-stylist"/><Stack.Screen name="wardrobe-colors"/><Stack.Screen name="wardrobe-insights"/><Stack.Screen name="ai-items"/><Stack.Screen name="focus"/><Stack.Screen name="overview"/><Stack.Screen name="workspace"/><Stack.Screen name="settings"/>
      <Stack.Screen name="rooms"/><Stack.Screen name="room"/><Stack.Screen name="room-activity"/>
      <Stack.Screen name="room-chat"/><Stack.Screen name="room-library"/><Stack.Screen name="room-reminders"/>
      <Stack.Screen name="room-report"/>
      <Stack.Screen name="notifications"/><Stack.Screen name="notification-settings"/>
      <Stack.Screen name="room-editor" options={{gestureEnabled:false}}/><Stack.Screen name="room-task-editor" options={{gestureEnabled:false}}/>
      <Stack.Screen name="achievements"/><Stack.Screen name="profile" options={{gestureEnabled:false}}/><Stack.Screen name="account"/>
      <Stack.Screen name="exams"/><Stack.Screen name="timetable"/><Stack.Screen name="deadlines"/>
      <Stack.Screen name="timetable-import" options={{gestureEnabled:false}}/>
      <Stack.Screen name="class-editor" options={{gestureEnabled:false}}/><Stack.Screen name="deadline-editor" options={{gestureEnabled:false}}/>
      <Stack.Screen name="classroom"/><Stack.Screen name="exam-import"/><Stack.Screen name="courses"/><Stack.Screen name="course/[id]"/>
      <Stack.Screen name="notes"/><Stack.Screen name="journal"/><Stack.Screen name="journal-entry" options={{gestureEnabled:false}}/><Stack.Screen name="cv-list"/><Stack.Screen name="cv-style"/><Stack.Screen name="cv-builder"/><Stack.Screen name="cv-preview"/><Stack.Screen name="cv-improve"/><Stack.Screen name="cv-attach"/><Stack.Screen name="cv-attached"/><Stack.Screen name="customize-navigation"/>
      <Stack.Screen name="clubs"/><Stack.Screen name="club"/><Stack.Screen name="club-editor" options={{gestureEnabled:false}}/><Stack.Screen name="join-club"/><Stack.Screen name="club-chat"/><Stack.Screen name="club-events"/><Stack.Screen name="club-event-editor" options={{gestureEnabled:false}}/><Stack.Screen name="club-post" options={{gestureEnabled:false}}/><Stack.Screen name="club-showcase"/><Stack.Screen name="club-post-view"/><Stack.Screen name="club-members"/><Stack.Screen name="club-files"/><Stack.Screen name="club-challenge"/>
      <Stack.Screen name="wellness"/><Stack.Screen name="wellness-log"/><Stack.Screen name="wellness-session/[sessionId]"/>
      <Stack.Screen name="career"/><Stack.Screen name="career/[id]"/><Stack.Screen name="career-editor" options={{gestureEnabled:false}}/><Stack.Screen name="career-import"/><Stack.Screen name="career-match"/><Stack.Screen name="career-prep"/><Stack.Screen name="career-search"/>
      <Stack.Screen name="course-note" options={{gestureEnabled:false}}/>
      <Stack.Screen name="course-editor" options={{gestureEnabled:false}}/>
      <Stack.Screen name="period-editor" options={{gestureEnabled:false}}/>
    </Stack.Protected>
    <Stack.Screen name="+not-found"/>
  </Stack><AccountTrackerGuard/><ActivityAutoDetectHost/>{account?.kind==='google'&&<ShareToCareer/>}</View></ThemeProvider>;
}
