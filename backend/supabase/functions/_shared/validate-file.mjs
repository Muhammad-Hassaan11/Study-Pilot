export const FILE_CAP=10000000;
const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
export async function validateFile(bytes,name,{unzip,loadPdf}){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>FILE_CAP)throw new Error('File must be between 1 and 10,000,000 bytes.');
 const extension=name.split('.').pop()?.toLowerCase(),mime=types[extension];if(!mime)throw new Error('Choose PDF, PNG, JPEG, WebP, DOCX, XLSX, or PPTX.');
 const text=(start,end)=>new TextDecoder().decode(bytes.slice(start,end)),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const invalid=()=>{throw new Error('The actual file content does not match a valid supported file.');};
 if(extension==='pdf'){
   if(!text(0,8).startsWith('%PDF-')||!text(Math.max(0,bytes.length-1024),bytes.length).includes('%%EOF'))invalid();
   const pdf=await loadPdf(bytes);if(pdf.getPageCount()<1)invalid();
 }else if(extension==='png'){
   if(bytes.length<45||text(1,4)!=='PNG'||bytes[0]!==137||text(12,16)!=='IHDR'||view.getUint32(8)!==13||!view.getUint32(16)||!view.getUint32(20))invalid();
   let position=8,ended=false,hasData=false;while(position+12<=bytes.length){const size=view.getUint32(position),kind=text(position+4,position+8);if(position+size+12>bytes.length)invalid();
     let crc=0xffffffff;for(const byte of bytes.subarray(position+4,position+8+size)){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}if(((crc^0xffffffff)>>>0)!==view.getUint32(position+8+size))invalid();
     hasData ||= kind==='IDAT';position+=size+12;if(kind==='IEND'){ended=size===0&&position===bytes.length;break;}}
   if(!ended||!hasData)invalid();
 }else if(extension==='jpg'||extension==='jpeg'){
   if(bytes.length<16||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)invalid();
   let p=2,frame=false,scan=false;while(p+4<bytes.length){if(bytes[p++]!==255)invalid();while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===218){scan=true;break;}const size=view.getUint16(p);if(size<2||p+size>bytes.length)invalid();if([192,193,194].includes(marker)){if(size<8||!view.getUint16(p+3)||!view.getUint16(p+5))invalid();frame=true;}p+=size;}if(!frame||!scan)invalid();
 }else if(extension==='webp'){
   if(bytes.length<30||text(0,4)!=='RIFF'||text(8,12)!=='WEBP'||view.getUint32(4,true)+8!==bytes.length)invalid();
   let p=12,image=false;while(p+8<=bytes.length){const kind=text(p,p+4),size=view.getUint32(p+4,true);if(p+8+size>bytes.length)invalid();if(kind==='VP8 '){if(size<10||bytes[p+11]!==157||bytes[p+12]!==1||bytes[p+13]!==42)invalid();image=true;}if(kind==='VP8L'){if(size<5||bytes[p+8]!==47)invalid();image=true;}p+=8+size+(size%2);}if(!image||p!==bytes.length)invalid();
 }else{
   let total=0;const files=unzip(bytes,{filter:entry=>{total+=entry.originalSize;if(total>50000000||entry.originalSize>10000000)throw new Error('Expanded document is too large.');return true;}});
   const main={docx:'word/document.xml',xlsx:'xl/workbook.xml',pptx:'ppt/presentation.xml'}[extension];
   if(!files['[Content_Types].xml']||!files['_rels/.rels']||!files[main]||Object.keys(files).some(n=>n.toLowerCase().endsWith('vbaproject.bin')||n.includes('../')))invalid();
   const xml=new TextDecoder().decode(files[main]);if(!xml.includes('schemas.openxmlformats.org')||!/\<(?:\w+:)?(?:document|workbook|presentation)\b/.test(xml))invalid();
 }
 return mime;
}
