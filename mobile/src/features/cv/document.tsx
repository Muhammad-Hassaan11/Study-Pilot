import {useMemo,useState} from 'react';
import {View,type StyleProp,type ViewStyle} from 'react-native';
import {WebView} from 'react-native-webview';
import {previewHtml,pageHeight,type CvReady} from './preview';
// Shows the template HTML exactly as it will print. The paginator inside the HTML reports the page
// count and the final static HTML through onReady; links never navigate (FR-011).
export function CvDocument({html,width,gap=12,firstPageOnly=false,onReady,label,style}:{html:string;width:number;gap?:number;firstPageOnly?:boolean;onReady?:(r:CvReady)=>void;label:string;style?:StyleProp<ViewStyle>}){
 const [pages,setPages]=useState(1),scale=width/794,source=useMemo(()=>({html:previewHtml(html,scale,gap)}),[html,scale,gap]);
 const height=firstPageOnly?pageHeight(scale):pages*pageHeight(scale)+(pages-1)*gap;
 return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{width,height,overflow:'hidden'},style]}>
  {width>0&&<WebView source={source} originWhitelist={['*']} scrollEnabled={false} javaScriptEnabled setSupportMultipleWindows={false} showsVerticalScrollIndicator={false}
   onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url.startsWith('data:')} style={{backgroundColor:'transparent'}} importantForAccessibility="no-hide-descendants"
   onMessage={e=>{try{const m=JSON.parse(e.nativeEvent.data) as CvReady&{type:string};if(m.type==='cv-ready'){setPages(m.pages);onReady?.({pages:m.pages,html:m.html});}}catch{}}}/>}
 </View>;
}
