import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fixedGradingRule,applyFixedGrading,FIXED_GRADING_ID} from '../backend/lib/fixed-grading';
import {mapGrade,courseCalculation,semesterCalculation} from '../backend/lib/academic-calculations';
import {Q} from '../backend/lib/exact';
import {initialData,applyMutation} from '../backend/lib/model';
import {createStore} from '../backend/lib/store';

test('image scale covers every integer mark and decimal boundary with exact points',()=>{
 const rule=fixedGradingRule();
 const ranges:[number,number,string,string][]=[[0,49,'F','0.00'],[50,53,'D','1.00'],[54,57,'D+','1.30'],[58,60,'C-','1.66'],[61,63,'C','2.00'],[64,67,'C+','2.33'],[68,70,'B-','2.66'],[71,74,'B','3.00'],[75,79,'B+','3.33'],[80,84,'A-','3.66'],[85,100,'A','4.00']];
 for(const [lo,hi,label,points] of ranges){
  for(let mark=lo;mark<=hi;mark++){const mapped=mapGrade(Q.of(String(mark)),rule);assert.equal(mapped?.label,label);assert.equal(mapped?.points,points);}
  if(hi<100)assert.equal(mapGrade(Q.of(`${hi}.99`),rule)?.label,label);
 }
});
test('workspace automatically applies locked scale and computes credit-weighted GPA',()=>{
 const store=createStore(':memory:');try{
  const {token}=store.createGoogle(crypto.randomUUID(), 'UTC');let d=store.read(token);
  const write=(kind:string,payload:Record<string,unknown>)=>d=store.mutate(token,randomUUID(),d.revision,{kind,payload});
  assert.equal(d.gradeRules[0].id,FIXED_GRADING_ID);
  write('period',{id:'term',name:'Term',start:'',end:''});
  for(const [id,score,credits] of [['a','80','3'],['b','54','1']]){
   write('course',{id,name:id,code:'',color:'#6763d9',credits});
   assert.equal(d.courses.find(c=>c.id===id)?.gradeRuleId,FIXED_GRADING_ID);
   write('course-academic',{id,periodId:'term',credits,requirement:'',attendancePolicy:false,gradingPolicy:false});
   write('assessment',{id:`score-${id}`,courseId:id,title:'Final',type:'exam',max:'100',weight:'100',score,increment:'',due:''});
  }
  assert.equal(courseCalculation(d,d.courses[0]).grade?.points,'3.66');
  assert.equal(semesterCalculation(d,'term').gpa?.fixed(2),'3.07');
  assert.throws(()=>write('rule',{...fixedGradingRule(),id:'modified'}),/fixed/);
  assert.throws(()=>write('assign-rule',{id:'a',ruleId:'modified'}),/fixed/);
  assert.throws(()=>write('semester-goal',{id:'term',value:'5',ruleId:FIXED_GRADING_ID}),/4/);
  write('semester-goal',{id:'term',value:'3.5',ruleId:FIXED_GRADING_ID});
  assert.equal(store.read(token).periods[0].goal,'3.5');
 }finally{store.close();}
});
test('migration preserves scores and previous rules and is idempotent',()=>{
 let d=applyMutation(initialData('UTC'),{kind:'course',payload:{id:'a',name:'A',code:'',color:'#6763d9',credits:'3'}});
 d.gradeRules=[{...fixedGradingRule(),id:'legacy',familyId:'legacy'}];d.courses[0].gradeRuleId='legacy';
 const before=JSON.stringify(d.assessments),migrated=applyFixedGrading(d);
 assert.equal(JSON.stringify(migrated.assessments),before);assert.equal(migrated.gradeRules.length,2);
 assert.equal(migrated.courses[0].gradeRuleId,FIXED_GRADING_ID);assert.equal(migrated.courses[0].ruleHistory[0].from,'legacy');
 assert.deepEqual(applyFixedGrading(migrated),migrated);assert.equal(d.courses[0].gradeRuleId,'legacy');
});
