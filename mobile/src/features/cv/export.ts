import {requireOptionalNativeModule} from 'expo-modules-core';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
// Phones: the paginated HTML from the preview is printed to an A4 PDF (FR-030). A4 = 595 × 842 points.
export const OLD_APP='Update the app to download designed PDFs.';
async function print(html:string){if(!requireOptionalNativeModule('ExpoPrint'))throw new Error(OLD_APP);const Print=await import('expo-print');const {uri}=await Print.printToFileAsync({html,width:595,height:842});return new File(uri);}
export async function sharePdf(html:string,name:string,title:string){
 if(!await Sharing.isAvailableAsync())throw new Error('Sharing is not available on this device.');
 const printed=await print(html),target=new File(Paths.cache,name.replace(/[\\/:*?"<>|]+/g,' '));
 try{if(target.exists)target.delete();await printed.copy(target);await Sharing.shareAsync(target.uri,{mimeType:'application/pdf',dialogTitle:title,UTI:'com.adobe.pdf'});}
 finally{for(const f of [printed,target])if(f.exists)f.delete();}
}
// The designed PDF's bytes, for attaching a snapshot to an application (FR-033).
export async function pdfBytes(html:string){const printed=await print(html);try{return await printed.bytes();}finally{if(printed.exists)printed.delete();}}
export const designedAttach=true;
