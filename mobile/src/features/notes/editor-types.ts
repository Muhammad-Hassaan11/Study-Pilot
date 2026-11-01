import type { Palette } from '@/theme/tokens';
export type EditorAction='heading2'|'paragraph'|'bold'|'italic'|'unorderedList'|'orderedList'|'checkboxList'|'undo'|'redo';
export type NoteEditorHandle={format:(action:EditorAction)=>void;link:(label:string,url:string)=>void;html:()=>Promise<string>};
export type NoteEditorProps={initialHTML:string;colors:Palette;onChange:(html:string)=>void;onSelection:(actions:string[])=>void;onReady:()=>void;onLink:(url:string)=>void;placeholder?:string};
// Normalize the selection to a real list item; Pell's checkbox action can receive
// a Text node and silently fail to insert its checkbox.
export const checklistCommand=`
var selection=window.getSelection(), root=document.querySelector('.pell-content');
var node=selection.anchorNode, element=node && (node.nodeType===1?node:node.parentElement);
var list=element && element.closest('ol,ul');
if(list && list.classList.contains('x-todo')){
 list.querySelectorAll('.x-todo-box').forEach(function(box){box.remove()});list.classList.remove('x-todo');
 document.execCommand('insertOrderedList',false,null);
}else{
 if(!list){document.execCommand('insertOrderedList',false,null);node=selection.anchorNode;element=node.nodeType===1?node:node.parentElement;list=element.closest('ol,ul');}
 if(list){list.classList.add('x-todo');Array.from(list.children).forEach(function(li){if(li.tagName!=='LI'||li.querySelector('.x-todo-box'))return;var box=document.createElement('span');box.className='x-todo-box';box.contentEditable='false';var input=document.createElement('input');input.type='checkbox';input.setAttribute('aria-label','Complete task');box.appendChild(input);li.insertBefore(box,li.firstChild);});}
}
root.dispatchEvent(new Event('input',{bubbles:true}));root.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true}));
`;
export const editorCSS=`.pell-content{font-size:17px;line-height:1.65;padding:18px 16px 48px;min-height:340px;overflow-wrap:anywhere} h1,h2,h3{font-family:Georgia,serif;line-height:1.25;margin:18px 0 8px;font-size:25px} p,div{margin-top:0} ul,ol{padding-left:26px;margin:8px 0} li{padding:3px 0} a{text-decoration:underline} .x-todo-box input{width:19px;height:19px;margin:5px 0 0;cursor:pointer} .x-todo li:has(input:checked){text-decoration:line-through;opacity:.6}`;
