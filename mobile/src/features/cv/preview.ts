export type CvReady={pages:number;html:string};
// A4 is 297 mm = 1122.5 CSS px tall and 793.7 px wide.
export const pageHeight=(scale:number)=>Math.ceil(1122.5*scale);
// Preview-only styles. The paginator strips the #preview tag before it hands back the HTML to print.
export function previewHtml(html:string,scale:number,gap:number){
 const css=`<style id="preview">html,body{background:transparent!important;overflow:hidden}#pages{transform:scale(${scale});transform-origin:0 0;width:210mm}.page{margin-bottom:${gap/scale}px;box-shadow:0 0 0 1px rgba(0,0,0,.06)}a{pointer-events:none}</style>`;
 return html.replace('<meta name="viewport" content="width=794">','<meta name="viewport" content="width=device-width,initial-scale=1">').replace('</head>',css+'</head>');
}
