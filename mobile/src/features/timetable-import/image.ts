import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { perf } from '@/lib/perf';
import { parseExtraction } from './schema';
import { scanErrorMessage } from './errors';
import { recognizeText } from '@/features/ocr/recognize';
import { parseTimetableText, validClasses } from '@/features/ocr/parse-timetable';
import { scanWithFallback } from '@/features/ocr/flow';
import { isOnline } from '@/features/ocr/online';
import { PDF_MESSAGES } from '@/features/pdf/model';
import { discardPdf, readPdfText, type PdfPages } from '@/features/pdf/read';

/** A photo, or page 1 of a PDF as a JPEG with the rendered pages in `pdf` (spec 034). */
export type ImportImage = { uri: string; base64: string; pdf?: PdfPages };
export async function pickTimetable(camera: boolean): Promise<ImportImage|null> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in Settings, or choose an existing image.');
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes:['images'], quality:1, allowsMultipleSelection:false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const context=ImageManipulator.manipulate(asset.uri);
  if(Math.max(asset.width,asset.height)>1600) context.resize(asset.width>=asset.height?{width:1600}:{height:1600});
  const rendered=await context.renderAsync();
  const output=await rendered.saveAsync({format:SaveFormat.JPEG,compress:0.8,base64:true});
  const image={uri:output.uri,base64:output.base64||''};
  if(!image.base64||image.base64.length>6*1024*1024*4/3){discardImage(image);throw new Error('Choose a clearer, smaller image under 6 MB.');}
  return image;
}
export function discardImage(image:ImportImage|null) {
  discardPdf(image?.pdf);
  if(image&&Platform.OS!=='web')try{const file=new File(image.uri);if(file.exists)file.delete();}catch{/* OS cache cleanup is a backup. */}
}
export async function scanTimetable(image:ImportImage,signal:AbortSignal) {
  if(!supabase)throw new Error('Sign in to scan your timetable.');
  const client=supabase;
  const result=await perf.time('api:timetable-import',()=>client.functions.invoke('timetable-import',{body:{mimeType:'image/jpeg',image:image.base64},signal}),r=>r.error?`error ${r.error.context?.status??''}`:`ok ${Math.round(image.base64.length*3/4/1024)}KB`);
  if(result.error) {
    throw new Error(await scanErrorMessage(result.error));
  }
  const parsed=parseExtraction({timetable_found:result.data?.timetable_found,classes:result.data?.classes});
  if(!parsed.timetable_found||!parsed.classes.length)throw new Error('No classes were found. Choose a photo showing the full timetable. For an exam datesheet, use Exam Datesheet → Import from photo.');
  return parsed;
}

/** A PDF without readable text (a scan) goes on to the server scan of page 1 when online, as a photo does. */
export async function readPdfOrServer(pages:NonNullable<ImportImage['pdf']>){
  try{return await readPdfText(pages);}catch(e){if((e as Error).message===PDF_MESSAGES.noText&&await isOnline())return null;throw e;}
}
/** Spec 029 REQ-OCR: on-device read first when "Offline photo scan" is on, else (or with forceAi) the server scan. */
export async function scanTimetableSmart(image:ImportImage,signal:AbortSignal,o:{onDevice:boolean;forceAi?:boolean}) {
  // A PDF is always read on the phone first (all rendered pages); "Scan with AI" sends page 1 only (spec 034).
  const pdf=image.pdf&&!o.forceAi?await readPdfOrServer(image.pdf):null;
  return scanWithFallback<ReturnType<typeof parseExtraction>>({
    device:async()=>{const ocr=pdf??await recognizeText(image.uri);return ocr?parseTimetableText(ocr):null;},
    server:()=>scanTimetable(image,signal),
    count:r=>validClasses(r.classes),
    online:isOnline,
    skipDevice:image.pdf&&!o.forceAi?pdf===null:!o.onDevice||o.forceAi,
  });
}
