import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { unzipSync,zipSync,strToU8 } from 'fflate';
import { validateFile,FILE_CAP } from '../supabase/functions/_shared/validate-file.mjs';
const adapters={unzip:unzipSync,loadPdf:bytes=>PDFDocument.load(bytes,{throwOnInvalidObject:true})};
test('actual PDF parser, file cap inclusive boundary, spoof and truncation rejection',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage();const small=await pdf.save();assert.equal(await validateFile(small,'notes.pdf',adapters),'application/pdf');
 const capped=new Uint8Array(FILE_CAP);capped.fill(32);capped.set(small);capped.set(strToU8('\n%%EOF'),FILE_CAP-6);assert.equal(await validateFile(capped,'notes.pdf',adapters),'application/pdf');
 await assert.rejects(validateFile(new Uint8Array(FILE_CAP+1),'notes.pdf',adapters),/10,000,000/);
 await assert.rejects(validateFile(strToU8('fake pdf'),'notes.pdf',adapters));await assert.rejects(validateFile(small.slice(0,100),'notes.pdf',adapters));await assert.rejects(validateFile(small,'notes.png',adapters));
});
test('Office archives require the matching document parts, bounded expansion, and no macro payload',async()=>{
 const main=strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>');
 const parts={'[Content_Types].xml':strToU8('<Types/>'),'_rels/.rels':strToU8('<Relationships/>'),'word/document.xml':main};
 assert.match(await validateFile(zipSync(parts),'notes.docx',adapters),/wordprocessingml/);
 await assert.rejects(validateFile(zipSync(parts),'notes.xlsx',adapters));
 await assert.rejects(validateFile(zipSync({...parts,'word/vbaProject.bin':new Uint8Array([1])}),'notes.docx',adapters));
 await assert.rejects(validateFile(zipSync({...parts,'word/large.xml':new Uint8Array(10000001)}),'notes.docx',adapters),/too large/);
});
test('PNG chunk integrity and JPEG/WebP container validation reject disguised content',async()=>{
 const png=new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRz8AAAAASUVORK5CYII=','base64'));
 // Validate corruption regardless of extension or claimed MIME; use a generated CRC-correct fixture below.
 await assert.rejects(validateFile(png.slice(0,30),'image.png',adapters));
 for(const name of ['image.jpg','image.webp','image.png'])await assert.rejects(validateFile(strToU8('<html>not an image</html>'),name,adapters));
});
