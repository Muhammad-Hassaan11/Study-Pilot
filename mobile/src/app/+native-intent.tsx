// iOS delivers a share as studypilot://dataUrl=…; send it to Paste a job instead of "not found".
// The share content itself is read by expo-share-intent (features/career/share.tsx).
export function redirectSystemPath({path}:{path:string;initial:boolean}){
 try{if(path.includes('dataUrl='))return '/career-import?shared=1';}catch{/* fall through */}
 return path;
}
