import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { checklistCommand, editorCSS, type NoteEditorHandle, type NoteEditorProps } from './editor-types';

// The browser uses the same editing engine as the native WebView.
export const NoteEditor=forwardRef<NoteEditorHandle,NoteEditorProps>(function NoteEditor(props,ref){
  const frame=useRef<HTMLIFrameElement>(null),latest=useRef(props),initial=useRef(props.initialHTML);
  latest.current=props;
  const [source,setSource]=useState(''),[height,setHeight]=useState(340);
  function send(type:string,name:string,data?:unknown){frame.current?.contentWindow?.postMessage(JSON.stringify({type,name,data}),'*');}
  useImperativeHandle(ref,()=>({
    format(action){if(action==='checkboxList'){send('content','focus');send('content','command',checklistCommand);}else send(action,'result');},link(label,url){send('link','result',{title:label,url});},
    async html(){const element=frame.current?.contentDocument?.querySelector('.pell-content');if(!element)throw new Error('Editor is still loading.');return element.innerHTML;},
  }),[]);
  useEffect(()=>{
    let mounted=true;
    void import('react-native-pell-rich-editor/src/editor').then(({createHTML})=>{if(mounted)setSource(createHTML({backgroundColor:latest.current.colors.surface,color:latest.current.colors.ink,placeholderColor:latest.current.colors.secondary,pasteAsPlainText:true,firstFocusEnd:false,cssText:editorCSS+`a{color:${latest.current.colors.success}} input{accent-color:${latest.current.colors.success}}`}));});
    function receive(event:MessageEvent){
      if(event.source!==frame.current?.contentWindow||typeof event.data!=='string')return;
      try{const message=JSON.parse(event.data);if(message.type==='CONTENT_CHANGE')latest.current.onChange(message.data);if(message.type==='SELECTION_CHANGE')latest.current.onSelection(message.data.filter((x:unknown)=>typeof x==='string'));if(message.type==='OFFSET_HEIGHT')setHeight(Math.max(340,message.data));if(message.type==='LINK_TOUCHED')latest.current.onLink(message.data);}catch{/* Ignore unrelated browser messages. */}
    }
    window.addEventListener('message',receive);return()=>{mounted=false;window.removeEventListener('message',receive);};
  },[]);
  return <iframe ref={frame} title="Class note rich text editor" srcDoc={source} style={{width:'100%',height,border:0,display:'block',background:props.colors.surface}} onLoad={()=>{if(!source)return;send('content','setHtml',initial.current);send('content','setPlaceholder','Start writing your class notes…');send('init','result');latest.current.onReady();}}/>;
});
