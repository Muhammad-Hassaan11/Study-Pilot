import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecorder,formatReport,frameInterval,frameStats,percentile,summarize} from '../src/lib/perf/metrics.ts';

test('percentile uses nearest rank and tolerates empty input',()=>{
  assert.equal(percentile([],0.5),0);
  assert.equal(percentile([10,20,30,40],0.5),20);
  assert.equal(percentile([10,20,30,40],0.95),40);
  assert.equal(percentile([5],0.95),5);
});
test('summaries group by label with median, p95 and max',()=>{
  const rows=summarize([{label:'api:b',value:30,unit:'ms'},{label:'api:a',value:5,unit:'ms'},{label:'api:b',value:10,unit:'ms'},{label:'api:b',value:20,unit:'ms'}]);
  assert.deepEqual(rows.map(r=>r.label),['api:a','api:b']);
  assert.deepEqual(rows[1],{label:'api:b',unit:'ms',count:3,median:20,p95:30,max:30});
});
test('frame budget adapts to 60 Hz and 120 Hz screens',()=>{
  assert.ok(Math.abs(frameInterval(Array(20).fill(16.7))-16.67)<0.1);
  assert.ok(Math.abs(frameInterval(Array(20).fill(8.3))-8.3)<0.1);
  assert.equal(frameInterval([]),1000/60);
});
test('a 50 ms stall on a 60 Hz screen counts as two dropped frames',()=>{
  const stats=frameStats([...Array(30).fill(16.7),50]);
  assert.equal(stats.dropped,2);
  assert.equal(stats.longest,50);
  assert.equal(stats.expected,33);
});
test('disabled recorder records nothing but still runs the work',async()=>{
  const lines:string[]=[];
  const perf=createRecorder({enabled:false,now:()=>0,log:line=>lines.push(line)});
  assert.equal(await perf.time('api:x',async()=>7),7);
  perf.record('boot:x',5);
  perf.frames('chat',[16,16,16],48);
  assert.deepEqual(perf.samples(),[]);
  assert.deepEqual(lines,[]);
});
test('timing records success detail and rethrows failures after recording them',async()=>{
  let clock=0;const lines:string[]=[];
  const perf=createRecorder({enabled:true,now:()=>clock,log:line=>lines.push(line)});
  await perf.time('api:ok',async()=>{clock+=120;return {status:200};},r=>String(r.status));
  await assert.rejects(perf.time('api:fail',async()=>{clock+=40;throw new TypeError('offline');}),TypeError);
  assert.deepEqual(perf.samples().map(s=>[s.label,s.value,s.detail]),[['api:ok',120,'200'],['api:fail',40,'threw TypeError']]);
  assert.match(lines[0],/^\[perf\] api:ok 120ms \(200\)$/);
});
test('sample buffer is bounded',()=>{
  const perf=createRecorder({enabled:true,now:()=>0,log:()=>{},limit:3});
  for(let i=0;i<5;i++)perf.record('x',i);
  assert.deepEqual(perf.samples().map(s=>s.value),[2,3,4]);
});
test('report lists every label and handles no samples',()=>{
  assert.match(formatReport([]),/no samples/);
  assert.match(formatReport([{label:'frames:chat',value:12.5,unit:'%'}]),/frames:chat\s+n=1\s+median=12.5%/);
});
