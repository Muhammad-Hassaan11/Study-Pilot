export function legacyPrivateText(raw:string):string|null{
  const value=raw.trim();
  if(!value||(!value.startsWith('{')&&!value.startsWith('[')))return null;
  try{
    JSON.parse(value);
    return raw;
  }catch{
    return null;
  }
}
