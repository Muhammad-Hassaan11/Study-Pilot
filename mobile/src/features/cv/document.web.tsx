import {useEffect,useMemo,useRef,useState} from 'react';
import {View,type StyleProp,type ViewStyle} from 'react-native';
import {previewHtml,pageHeight,type CvReady} from './preview';
// Web preview: the same HTML in a sandboxed iframe. Links are disabled by the preview styles.
export function CvDocument({html,width,gap=12,firstPageOnly=false,onReady,label,style}:{html:string;width:number;gap?:number;firstPageOnly?:boolean;onReady?:(r:CvReady)=>void;label:string;style?:StyleProp<ViewStyle>}){
 const frame=useRef<HTMLIFrameElement|null>(null),[pages,setPages]=useState(1),scale=width/794,doc=useMemo(()=>previewHtml(html,scale,gap),[html,scale,gap]);
 const ready=useRef(onReady);useEffect(()=>{ready.current=onReady;},[onReady]);
 useEffect(()=>{const listen=(e:MessageEvent)=>{if(e.source!==frame.current?.contentWindow||typeof e.data!=='string')return;try{const m=JSON.parse(e.data) as CvReady&{type:string};if(m.type==='cv-ready'){setPages(m.pages);ready.current?.({pages:m.pages,html:m.html});}}catch{}};window.addEventListener('message',listen);return()=>window.removeEventListener('message',listen);},[]);
 const height=firstPageOnly?pageHeight(scale):pages*pageHeight(scale)+(pages-1)*gap;
 return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{width,height,overflow:'hidden'},style]}>
  {width>0&&<iframe ref={frame} title={label} aria-hidden srcDoc={doc} sandbox="allow-scripts" tabIndex={-1} style={{border:0,width,height,display:'block',background:'transparent',pointerEvents:'none'}}/>}
 </View>;
}
