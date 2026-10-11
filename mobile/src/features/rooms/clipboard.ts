import * as Clipboard from 'expo-clipboard';
export async function copyInviteText(value:string){
  if(!await Clipboard.setStringAsync(value))throw new Error('Clipboard unavailable.');
}
