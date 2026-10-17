const PREFIX = '<!--studypilot-rich-v1-->';
export const escapeHTML = (text:string) => text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function safeNoteURL(value:string):string|null {
  try { const url=new URL(value.trim()); return ['https:','http:'].includes(url.protocol)&&url.hostname ? url.href : null; } catch { return null; }
}
// Rebuild only the editor's supported tags and attributes. Saved notes never execute HTML.
export function cleanNoteHTML(html:string):string {
  return html.replace(/<(script|style|iframe|object|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,tag=>{
    const match=/^<(\/?)\s*([a-z0-9]+)/i.exec(tag); if(!match)return '';
    const [,closing,rawName]=match,name=rawName.toLowerCase();
    if(!['p','div','br','h1','h2','h3','h4','h5','h6','b','strong','i','em','u','s','strike','ul','ol','li','a','span','input','blockquote'].includes(name))return '';
    if(closing)return name==='input'||name==='br'?'':`</${name}>`;
    if(name==='a') { const href=/\bhref\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]?.replace(/&amp;/g,'&');const safe=safeNoteURL(href??'');return safe?`<a href="${escapeHTML(safe)}">`:'<a>'; }
    if(name==='input')return /\btype\s*=\s*["']checkbox["']/i.test(tag)?`<input type="checkbox"${/\schecked(?:\s|=|>|\/)/i.test(tag)?' checked=""':''}>`:'';
    const todo=/\bclass\s*=\s*["'](x-todo(?:-box)?)["']/i.exec(tag)?.[1];
    return `<${name}${todo?` class="${todo}"`:''}${todo==='x-todo-box'?' contenteditable="false"':''}>`;
  });
}
function inline(text:string):string {
  return escapeHTML(text).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,url)=>`<a href="${url}">${label}</a>`).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/_([^_]+)_/g,'<em>$1</em>');
}
export function noteToHTML(content:string):string {
  if(content.startsWith(PREFIX))return cleanNoteHTML(content.slice(PREFIX.length));
  return content.split('\n').map(line=>{
    const heading=/^(#{1,6})\s+(.*)$/.exec(line);if(heading)return `<h2>${inline(heading[2])}</h2>`;
    const check=/^(?:([☐☑])|[-*] \[([ xX])\])\s*(.*)$/.exec(line);
    if(check)return `<ol class="x-todo"><li><span class="x-todo-box" contenteditable="false"><input type="checkbox"${check[1]==='☑'||check[2]?.toLowerCase()==='x'?' checked=""':''}></span>${inline(check[3])}</li></ol>`;
    const bullet=/^[•*-]\s+(.*)$/.exec(line);if(bullet)return `<ul><li>${inline(bullet[1])}</li></ul>`;
    return `<div>${inline(line)||'<br>'}</div>`;
  }).join('');
}
export const saveNoteHTML=(html:string)=>PREFIX+cleanNoteHTML(html);
export function notePlainText(content:string):string {
  const html=noteToHTML(content);
  return html.replace(/<\/(?:div|p|h[1-6]|li)>|<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,e=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&nbsp;':' '}[e]??e)).replace(/\s+/g,' ').trim();
}
