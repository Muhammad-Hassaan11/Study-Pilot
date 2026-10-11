const fs=require('node:fs');
const path=require('node:path');
const sharp=require('../../web/node_modules/sharp');
const directory=path.resolve(__dirname,'../assets/branding');
fs.mkdirSync(directory,{recursive:true});
const cap='<path d="M200 420L512 270l312 150-312 150-312-150zm130 65v220c120 72 244 72 364 0V485M824 420v240" fill="none" stroke="#E3F5EB" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>';
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="235" fill="#103747"/>'+cap+'</svg>';
const adaptive='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><g transform="translate(150 150) scale(.707)">'+cap+'</g></svg>';
(async()=>{fs.writeFileSync(path.join(directory,'mark.svg'),svg);await sharp(Buffer.from(svg)).png().toFile(path.join(directory,'icon.png'));await sharp(Buffer.from(svg)).resize(96).png().toFile(path.join(directory,'favicon.png'));await sharp(Buffer.from(svg)).resize(240).png().toFile(path.join(directory,'splash.png'));await sharp(Buffer.from(adaptive)).png().toFile(path.join(directory,'adaptive-icon.png'));})();
