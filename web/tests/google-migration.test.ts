import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../backend/lib/store';
import {initialData} from '../backend/lib/model';

test('existing Google workspace imports proved legacy data with new IDs once',()=>{
 const directory=mkdtempSync(join(tmpdir(),'studypilot-web-import-')),path=join(directory,'workspace.sqlite');
 try{
  const identity=randomUUID(),source=randomUUID(),legacyToken=randomUUID(),period=randomUUID(),course=randomUUID();
  const initial=createStore(path),destination=initial.createGoogle(identity,'UTC');initial.close();
  const db=new DatabaseSync(path),data=initialData('UTC');
  data.periods.push({id:period,name:'Old term',start:'',end:'',goal:'',goalRuleId:''});
  data.courses.push({id:course,periodId:period,name:'Same name',code:'OLD',color:'',credits:'3',archived:false,attendanceRequirement:'',attendancePolicy:false,gradingPolicy:false,gradeRuleId:'',target:null,ruleHistory:[]});
  db.prepare('INSERT INTO students VALUES (?,?)').run(source,JSON.stringify(data));
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(legacyToken).digest('hex'),source,Date.now()+3600000);
  db.close();
  const store=createStore(path);
  try{
   const linked=store.createGoogle(identity,'UTC',legacyToken);
   assert.ok(linked.importProof);assert.equal(store.previewLegacyImport(linked.token,linked.importProof).courses,1);
   const receipt=store.commitLegacyImport(linked.token,linked.importProof);
   assert.equal(receipt.complete,true);assert.deepEqual(store.commitLegacyImport(linked.token,linked.importProof),receipt);
   const imported=store.read(linked.token);assert.equal(imported.courses.length,1);assert.notEqual(imported.courses[0].id,course);assert.equal(imported.courses[0].periodId,imported.periods[0].id);
   assert.equal(store.read(destination.token).courses.length,1);
   assert.throws(()=>store.previewLegacyImport(destination.token,'invalid'),/proof/i);
  }finally{store.close();}
 }finally{rmSync(directory,{recursive:true,force:true});}
});
