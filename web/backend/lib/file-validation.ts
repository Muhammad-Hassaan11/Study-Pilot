import { inflateRawSync } from 'node:zlib';
import { StoreError } from './store-error';
const invalid=():never=>{throw new StoreError('File content does not match a supported PDF, PNG, JPEG, WebP, DOCX, XLSX or PPTX file.',400);};
export function validateFile(filename:string,bytes:Uint8Array) {
  if(bytes.length>10_000_000)throw new StoreError('Files must be at most 10,000,000 bytes.',413);
  if(!bytes.length)invalid();
  const b=Buffer.from(bytes),ext=filename.toLowerCase().split('.').pop();
  if(ext==='pdf' && b.subarray(0,5).toString()==='%PDF-' && b.subarray(-2048).includes(Buffer.from('%%EOF')))return 'application/pdf';
  if(ext==='png' && b.length>=33 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && b.subarray(12,16).toString()==='IHDR' && b.readUInt32BE(16)>0 && b.readUInt32BE(20)>0 && b.subarray(-12,-8).readUInt32BE()===0 && b.subarray(-8,-4).toString()==='IEND')return 'image/png';
  if(['jpg','jpeg'].includes(ext || '') && b.length>10 && b[0]===255 && b[1]===216 && b[2]===255 && b[b.length-2]===255 && b[b.length-1]===217)return 'image/jpeg';
  if(ext==='webp' && b.length>=20 && b.subarray(0,4).toString()==='RIFF' && b.subarray(8,12).toString()==='WEBP' && b.readUInt32LE(4)===b.length-8 && ['VP8 ','VP8L','VP8X'].includes(b.subarray(12,16).toString()))return 'image/webp';
  const office:Record<string,[string,string]>={docx:['word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],xlsx:['xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],pptx:['ppt/presentation.xml','application/vnd.openxmlformats-officedocument.presentationml.presentation']};
  if(ext && office[ext]) {
    // Inspect central directory and inflate only the package declaration with strict caps.
    try {
      let eocd=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(b.readUInt32LE(i)===0x06054b50){eocd=i;break;}
      if(eocd<0 || b.readUInt16LE(eocd+4)!==0 || b.readUInt16LE(eocd+6)!==0)invalid();
      const entries=b.readUInt16LE(eocd+10);if(entries>10000 || !entries)invalid();
      let offset=b.readUInt32LE(eocd+16),total=0,declaration='',hasMain=false;
      const seen=new Set<string>();
      for(let i=0;i<entries;i++) {
        if(b.readUInt32LE(offset)!==0x02014b50)invalid();
        const flags=b.readUInt16LE(offset+8),method=b.readUInt16LE(offset+10),packed=b.readUInt32LE(offset+20),unpacked=b.readUInt32LE(offset+24),length=b.readUInt16LE(offset+28),extra=b.readUInt16LE(offset+30),comment=b.readUInt16LE(offset+32),local=b.readUInt32LE(offset+42);
        const name=b.subarray(offset+46,offset+46+length).toString();total+=unpacked;
        if(flags&1 || ![0,8].includes(method) || total>100_000_000 || seen.has(name) || name.includes('..') || /vbaProject|\.exe$|\.dll$/i.test(name))invalid();seen.add(name);
        if(name===office[ext][0])hasMain=true;
        if(name==='[Content_Types].xml') {
          if(unpacked>1_000_000 || b.readUInt32LE(local)!==0x04034b50)invalid();
          const start=local+30+b.readUInt16LE(local+26)+b.readUInt16LE(local+28);if(start+packed>b.length)invalid();
          declaration=(method===0?b.subarray(start,start+packed):inflateRawSync(b.subarray(start,start+packed),{maxOutputLength:1_000_000})).toString();
        }
        offset+=46+length+extra+comment;
      }
      if(!hasMain || !declaration.includes(`/${office[ext][0]}`) || /macroEnabled/i.test(declaration))invalid();
      return office[ext][1];
    }catch{invalid();}
  }
  return invalid();
}
