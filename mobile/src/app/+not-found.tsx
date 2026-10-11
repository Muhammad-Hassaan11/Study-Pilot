import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
export default function MissingScreen(){
  const {account}=useFoundation();
  return <Screen><View style={{flex:1,justifyContent:'center',gap:18}}><Txt variant="title">A little off course.</Txt><Txt variant="muted">This page isn’t available. Let’s head back to your workspace.</Txt><Button title="Back to StudyPilot" onPress={()=>router.replace(account?'/overview':'/')}/></View></Screen>;
}
