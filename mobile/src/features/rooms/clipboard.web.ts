// The SDK's legacy browser fallback ignores execCommand's false return value.
// Use the modern write promise so a denied copy never reports success.
export async function copyInviteText(value:string){
  if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable.');
  await navigator.clipboard.writeText(value);
}
