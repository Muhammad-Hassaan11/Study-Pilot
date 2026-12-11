import {entryDates,visibleSections,type Cv,type CvEntry} from '../cv/model.ts';
// CV and job matching helpers (023 Part C). Pure. The CV text sent to AI leaves out contact
// details, links and the photo (FR-040).

const SECTION:Record<string,string>={education:'Education',experience:'Experience',projects:'Projects',certificates:'Certificates',awards:'Awards'};
function entryText(e:CvEntry,section:string){
 return [[e.title,e.subtitle].filter(s=>s.trim()).join(', '),entryDates(e,section as never),e.grade?`Grade ${e.grade}`:'',e.tech?.length?`Tech: ${e.tech.join(', ')}`:'',...e.bullets.filter(b=>b.trim()).map(b=>`- ${b.trim()}`)].filter(Boolean).join('\n');
}
export function cvText(cv:Cv){
 const parts:string[]=[cv.headline.trim()&&`Headline: ${cv.headline.trim()}`,cv.summary.trim()&&`Summary: ${cv.summary.trim()}`].filter(Boolean);
 for(const s of visibleSections(cv)){
  if(s==='skills'&&cv.skills.length)parts.push(`Skills: ${cv.skills.join(', ')}`);
  else if(s==='languages'&&cv.languages.length)parts.push(`Languages: ${cv.languages.map(l=>l.name).join(', ')}`);
  else if(s==='interests'&&cv.interests.length)parts.push(`Interests: ${cv.interests.join(', ')}`);
  else if(SECTION[s]){const items=(cv[s as 'education']).map(e=>entryText(e,s)).filter(Boolean);if(items.length)parts.push(`${SECTION[s]}:\n${items.join('\n')}`);}
  else if(s==='custom')for(const c of cv.custom)if(c.body.trim())parts.push(`${c.title||'More'}: ${c.body.trim()}`);
 }
 // Belt and braces: drop anything that still looks like an email address, phone number or link.
 return parts.join('\n\n').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'').replace(/https?:\/\/\S+/g,'').replace(/\+?\d[\d\s-]{8,}\d/g,'').slice(0,12000);
}

// "React.js", "ReactJS" and "react" are the same skill.
export function normaliseSkill(skill:string){
 return skill.toLowerCase().replace(/[“”"']/g,'').trim().replace(/\s*\.?\s*js$/i,'').replace(/\s+/g,' ').replace(/[^\p{L}\p{N}+#. ]/gu,'').trim();
}
const words=(text:string)=>` ${text.toLowerCase().replace(/[^\p{L}\p{N}+#.]+/gu,' ').replace(/\.js\b|js\b/g,'')} `;
// True when the skill appears in the CV text as a whole word or phrase.
export function inCv(skill:string,text:string){const s=normaliseSkill(skill);return !!s&&words(text).includes(` ${s} `);}

// Server-side check mirrored here: keep only "have" skills that really are in the CV.
export function checkMatch(result:{have:unknown;missing:unknown},text:string){
 const list=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((s):s is string=>typeof s==='string').map(s=>s.trim()).filter(Boolean))].slice(0,30):[];
 const have=list(result.have).filter(s=>inCv(s,text)),haveKeys=new Set(have.map(normaliseSkill));
 const missing=list(result.missing).filter(s=>!haveKeys.has(normaliseSkill(s))&&!inCv(s,text));
 return {have,missing};
}
