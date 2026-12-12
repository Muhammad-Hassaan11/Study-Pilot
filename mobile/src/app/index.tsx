import { useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useFoundation } from '@/features/foundation/provider';
import { authConfigured } from '@/lib/supabase';
import { Button, Card, Notice, Screen, Txt } from '@/components/ui';
import { CapLogo, GoogleMark, Icon, Orbit } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';

export default function Welcome(){
  const {account,legacy,google}=useFoundation(); const {colors}=useStudyTheme();
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  if(account)return <Redirect href="/overview"/>;
  if(legacy)return <Redirect href="/migration"/>;
  async function start(){setError('');setBusy(true);try{await google();}catch(e){setError(e instanceof Error?e.message:'Please try again.');}finally{setBusy(false);}}
  return <Screen><View style={{flex:1,justifyContent:'center',paddingVertical:25,gap:28}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}><CapLogo size={49}/><Txt variant="brand">Kaivo</Txt></View>
    <View style={{gap:16}}><Txt variant="small" style={{letterSpacing:2,color:colors.success}}>A LITTLE CLARITY. EVERY DAY.</Txt><Txt variant="hero" accessibilityRole="header">Make room{'\n'}for your best work.</Txt><Txt variant="muted" style={{fontSize:18,lineHeight:27}}>Your classes, your goals, your people.{'\n'}One calmer place to begin.</Txt></View>
    <Card style={{padding:20,backgroundColor:colors.mint,gap:15}}><Orbit/><Icon name="book" size={32}/><Txt variant="section">A space that’s yours.</Txt><Txt style={{fontSize:15}}>Start with a name. Set your own rhythm.{'\n'}Build your study day, one step at a time.</Txt></Card>
    <View style={{gap:12}}>
      {!!error&&<Notice error>{error}</Notice>}
      {!authConfigured&&<Notice error>Google sign-in is not configured. Contact the app operator, then retry.</Notice>}
      <Button needsInternet title="Continue with Google" disabled={!authConfigured||busy} busy={busy} onPress={()=>void start()} icon={<GoogleMark/>}/>
      <Txt variant="small" style={{textAlign:'center',lineHeight:19}}>Sign in with Google to securely access your study workspace.</Txt>
    </View>
    <View style={{flexDirection:'row',justifyContent:'center',gap:7,alignItems:'center'}}><Icon name="shield" size={15} color={colors.secondary}/><Txt variant="small">Your workspace starts empty. Your data stays yours.</Txt></View>
  </View></Screen>;
}
