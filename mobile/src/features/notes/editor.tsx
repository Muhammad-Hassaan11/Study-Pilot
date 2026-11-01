import { forwardRef, useImperativeHandle, useRef } from 'react';
import { RichEditor } from 'react-native-pell-rich-editor';
import { checklistCommand, editorCSS, type NoteEditorHandle, type NoteEditorProps } from './editor-types';

export const NoteEditor=forwardRef<NoteEditorHandle,NoteEditorProps>(function NoteEditor(props,ref){
  const editor=useRef<RichEditor>(null);
  useImperativeHandle(ref,()=>({
    format(action){editor.current?.focusContentEditor();if(action==='checkboxList')editor.current?.command(checklistCommand);else editor.current?.sendAction(action,'result');},
    link(label,url){editor.current?.insertLink(label,url);},
    async html(){if(!editor.current)throw new Error('Editor is still loading.');return editor.current.getContentHtml();},
  }),[]);
  return <RichEditor ref={editor} initialContentHTML={props.initialHTML} initialHeight={340} useContainer pasteAsPlainText firstFocusEnd={false} placeholder={props.placeholder??"Start writing your class notes…"} onChange={props.onChange} onLink={props.onLink}
    editorInitializedCallback={()=>{editor.current?.registerToolbar(items=>props.onSelection(items.filter((item):item is string=>typeof item==='string')));props.onReady();}}
    editorStyle={{backgroundColor:props.colors.surface,color:props.colors.ink,caretColor:props.colors.success,placeholderColor:props.colors.secondary,cssText:editorCSS+`a{color:${props.colors.success}} input{accent-color:${props.colors.success}}`}}
  />;
});
