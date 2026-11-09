import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {cvCompletion,datesWrong,emptyCv,entryDates,hiddenWithContent,migrate,parseDates,moveSection,parseCvs,sectionsFor,setKind,statusOf,visibleSections} from '../src/features/cv/model.ts';
import {cvPdf,encodePdf,decodePdf} from '../src/features/cv/pdf.ts';
test('CV completion is based on saved fields and missing requirements',()=>{const cv=emptyCv('one');assert.equal(cvCompletion(cv).percent,0);assert.deepEqual(cvCompletion(cv).missing,['Name','Email','Education']);cv.name='Sara Ahmed';cv.email='sara@example.com';cv.education=[{id:'e',title:'BS Computer Science',subtitle:'University',dates:'2021–2025',location:'',bullets:[]}];assert.equal(cvCompletion(cv).ready,true);assert.equal(cvCompletion(cv).percent,43);});
test('reordering and legacy import preserve content',()=>{const cv=emptyCv('one');const moved=moveSection(cv,'projects',-1);assert.equal(moved.order.indexOf('projects'),cv.order.indexOf('projects')-1);assert.equal(cv.order.indexOf('projects'),3);const old=parseCvs(null,'Sara\nExperience');assert.equal(old[0].summary,'Sara\nExperience');assert.equal(old[0].title,'Imported CV');});
test('attached PDF stores the exact generated snapshot',()=>{const cv=emptyCv('one');cv.name='Sara Ahmed';cv.summary='Built a student planner.';const first=cvPdf(cv),saved=encodePdf(first);cv.summary='Changed later';assert.equal(new TextDecoder().decode(decodePdf(saved)),new TextDecoder().decode(first));assert.ok(new TextDecoder().decode(first).startsWith('%PDF-1.4'));assert.notEqual(encodePdf(cvPdf(cv)),saved);});
test('PDF export reports characters it cannot draw',()=>{const cv=emptyCv('one');cv.name='علی';assert.throws(()=>cvPdf(cv),/cannot render/);});

const old014={id:'old',title:'My CV',name:'Sara Ahmed',headline:'Student',email:'sara@example.com',phone:'0300',location:'Lahore',website:'sara.dev',summary:'Hi',education:[{id:'e',title:'BS CS',subtitle:'FAST',dates:'2021',location:'',bullets:['GPA 3.6']}],experience:[],projects:[{id:'p',title:'Planner',subtitle:'',dates:'',location:'',bullets:['Built it']}],skills:['TypeScript'],custom:[{id:'c',title:'Clubs',body:'Debate'}],order:['personal','summary','education','experience','skills','projects','custom'],template:'Modern',revision:4,updatedAt:5,junk:true};
test('014 CVs migrate with every field kept and old templates mapped',()=>{
 const cv=migrate(old014)!;
 assert.equal(cv.kind,'cv');assert.deepEqual(cv.design,{template:'accent-minimal',accent:'forest'});assert.equal(cv.photo.on,false);
 for(const k of ['title','name','headline','email','phone','location','website','summary','skills','custom','revision','updatedAt'] as const)assert.deepEqual(cv[k],old014[k]);
 // "2021" is now read as a year; everything else in the entry is unchanged.
 assert.deepEqual(cv.education,[{...old014.education[0],dates:'',start:{y:2021,m:null},end:null,current:false,expected:null}]);assert.deepEqual(cv.projects,old014.projects);
 assert.deepEqual(cv.order.slice(0,7),old014.order);assert.equal(cv.order.length,12);
 assert.equal('junk' in cv||'template' in cv,false);
 assert.deepEqual(migrate(cv),cv);
 assert.equal(migrate({...old014,template:'Compact'})!.design.template,'classic');
 assert.equal(migrate({...old014,template:'Classic'})!.design.template,'classic');
 assert.equal(parseCvs(JSON.stringify([old014,{nope:1}]),null).length,1);
});
test('resume and CV show their own sections, and switching never loses data',()=>{
 const r=emptyCv('r');assert.equal(r.kind,'resume');assert.deepEqual(r.design,{template:'classic',accent:'forest'});assert.equal(r.photo.on,false);
 assert.deepEqual(visibleSections(r),sectionsFor('resume'));
 assert.ok(!sectionsFor('resume').includes('certificates'));assert.ok(sectionsFor('cv').includes('references'));
 let cv=setKind(r,'cv');cv={...cv,certificates:[{id:'x',title:'AWS',subtitle:'',dates:'',location:'',bullets:[]}]};
 const back=setKind(cv,'resume');assert.equal(back.certificates.length,1);assert.deepEqual(hiddenWithContent(back),['certificates']);
 assert.ok(visibleSections({...back,extra:['certificates']}).includes('certificates'));
 assert.deepEqual(hiddenWithContent(setKind(back,'cv')),[]);
});
test('ready badge has three states',()=>{
 const cv=emptyCv('b');assert.deepEqual(statusOf(cv),{tone:'missing',text:'Add your name, your email and education to download',tab:'personal'});
 cv.name='Ayesha';cv.email='a@b.c';assert.deepEqual(statusOf(cv),{tone:'missing',text:'Add education to download',tab:'education'});
 cv.education=[{id:'e',title:'BS CS',subtitle:'',dates:'',location:'',bullets:[]}];assert.equal(statusOf(cv).tone,'better');
 cv.summary='Hello';assert.deepEqual(statusOf(cv),{tone:'ready',text:'Ready — all sections complete'});
});
test('older text dates become month and year; what cannot be read is kept',()=>{
 const entry=(dates:string)=>({id:'a',title:'X',subtitle:'',dates,location:'',bullets:[]});
 const cv=migrate({...old014,experience:[entry('Jun 2025 – Aug 2025'),entry('2022 - Present'),entry('Summer 2023')]})!;
 assert.deepEqual([cv.experience[0].start,cv.experience[0].end,cv.experience[0].dates],[{y:2025,m:6},{y:2025,m:8},'']);
 assert.deepEqual([cv.experience[1].start,cv.experience[1].current],[{y:2022,m:null},true]);
 assert.equal(cv.experience[2].start,undefined);assert.equal(cv.experience[2].dates,'Summer 2023');
 assert.equal(entryDates(cv.experience[1],'experience'),'2022 – Present');
 assert.equal(entryDates(cv.experience[2],'experience'),'Summer 2023');
 assert.equal(cv.portfolioOn,true);assert.equal(cv.github,'');assert.equal(cv.references.on,false);
});
test('dates read as month and year, with expected graduation and a check for end before start',()=>{
 const e={id:'e',title:'BS',subtitle:'',dates:'',location:'',bullets:[],start:{y:2022,m:9}};
 assert.equal(entryDates({...e,current:true},'education'),'Sep 2022 – Present');
 assert.equal(entryDates({...e,current:true,expected:{y:2026,m:6}},'education'),'Sep 2022 – Expected Jun 2026');
 assert.equal(entryDates({...e,current:true,expected:{y:2026,m:6}},'experience'),'Sep 2022 – Present');
 assert.equal(entryDates({...e,end:{y:2024,m:null}},'experience'),'Sep 2022 – 2024');
 assert.equal(entryDates(e,'certificates'),'Sep 2022');
 assert.equal(datesWrong({...e,end:{y:2021,m:1}}),true);assert.equal(datesWrong({...e,end:{y:2022,m:10}}),false);
 assert.equal(datesWrong({...e,current:true,expected:{y:2021,m:1}}),true);
 assert.equal(parseDates('Sept 2021 to Mar 2022')?.end?.m,3);assert.equal(parseDates('abc'),null);
});
test('references stay off until the student turns them on',()=>{
 const cv=emptyCv('r','cv');assert.ok(!visibleSections(cv).includes('references'));
 assert.ok(visibleSections({...cv,references:{...cv.references,on:true}}).includes('references'));
});
