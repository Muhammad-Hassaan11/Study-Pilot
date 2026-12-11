import {extractExams, extractWithProviders, groqProvider, ImportError, type Provider} from './provider.ts';
const assert=(value:unknown)=>{if(!value)throw new Error('Assertion failed');};
const empty={timetable_found:false,classes:[]};
const response=(result:unknown,finish_reason='stop')=>Response.json({choices:[{finish_reason,message:{content:JSON.stringify(result)}}]});
Deno.test('Groq sends the image with JSON mode and server key, accepts no-timetable without invention',async()=>{
  const result=await groqProvider(' test-key ',' test-model ',async(input,init)=>{
    assert(String(input)==='https://api.groq.com/openai/v1/chat/completions');
    const body=JSON.parse(String(init?.body));
    assert((init?.headers as Record<string,string>).Authorization==='Bearer test-key');
    assert(body.model==='test-model');
    assert(body.messages[1].content[0].image_url.url==='data:image/jpeg;base64,test-image');
    assert(body.response_format.type==='json_object');
    return response(empty);
  }).extract('test-image');
  assert(result.timetable_found===false&&result.classes.length===0);
});
Deno.test('refused, truncated, malformed and out-of-schema responses fail closed',async()=>{
  for(const body of [
    ()=>response(empty,'length'),
    ()=>Response.json({choices:[{finish_reason:'stop',message:{refusal:'no',content:null}}]}),
    ()=>response({...empty,unexpected:'data'}),
    ()=>new Response('not json'),
  ]){
    let code='';
    try{await groqProvider('key','model',async()=>body()).extract('image');}catch(e){code=(e as ImportError).code;}
    assert(code==='AI_INVALID_RESPONSE');
  }
});
Deno.test('fallback only uses retryable provider errors and never leaks error body',async()=>{
  for(const status of [400,401,403,404,429,500]){
    let called=false;
    const second:Provider={name:'backup',extract:async()=>{called=true;return empty;}};
    try{await extractWithProviders([groqProvider('key','model',async()=>new Response('secret error',{status})),second],'image');}
    catch(e){assert(!(e as Error).message.includes('secret error'));}
    assert(called===(status===429||status>=500));
  }
  let called=false;
  const result=await extractWithProviders([{name:'first',extract:async()=>empty},{name:'second',extract:async()=>{called=true;return empty;}}],'image');
  assert(!called&&!result.timetable_found);
});
Deno.test('exam datesheet scan validates rows and fails closed on bad output',async()=>{
  const ok=await extractExams('key','model','image',async(_input,init)=>{
    const body=JSON.parse(String(init?.body));
    assert(String(body.messages[0].content).includes('exam schedule'));
    return response({datesheet_found:true,exams:[{course:'Calculus I',date:'12-10',start:'09:00',end:'12:00',room:'Hall A',needs_review:false,review_reason:null},{course:null,date:null,start:null,end:null,room:null,needs_review:false,review_reason:null}]});
  });
  assert(ok.exams.length===2&&ok.exams[0].date==='12-10'&&!ok.exams[0].needs_review&&ok.exams[1].needs_review);
  let code='';
  try{await extractExams('key','model','image',async()=>response({datesheet_found:true,exams:[{course:'X',date:'2026-13-40',start:null,end:null,room:null,needs_review:false,review_reason:null}]}));}catch(e){code=(e as ImportError).code;}
  assert(code==='AI_INVALID_RESPONSE');
});
