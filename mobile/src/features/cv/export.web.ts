// Web: the browser prints the same HTML; the student picks "Save as PDF" in the dialog (FR-031).
export const OLD_APP='';
export async function sharePdf(html:string,_name:string,_title:string){
 const frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
 document.body.appendChild(frame);
 try{const doc=frame.contentDocument!;doc.open();doc.write(html);doc.close();await new Promise(r=>setTimeout(r,250));frame.contentWindow!.focus();frame.contentWindow!.print();}
 finally{setTimeout(()=>frame.remove(),60000);}
}
// The web keeps the plain PDF for application snapshots, because the browser can't hand back PDF bytes.
export async function pdfBytes(_html:string):Promise<Uint8Array>{throw new Error('Designed PDFs can only be attached from the app.');}
export const designedAttach=false;
