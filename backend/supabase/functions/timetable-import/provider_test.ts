import {extractWithProviders, geminiProvider, ImportError, type Provider} from './provider.ts';
const assert=(value:unknown)=>{if(!value)throw new Error('Assertion failed');};
const empty={timetable_found:false,classes:[]};
const response=(result:unknown,finishReason='STOP')=>Response.json({candidates:[{finishReason,content:{parts:[{thought:true,text:'Do not expose'},{text:JSON.stringify(result)}]}}]});
Deno.test('Gemini uses image, strict schema and server key, accepts no-timetable without invention',async()=>{
  const result=await geminiProvider('test-key','models/test-model',async(input,init)=>{
    assert(String(input).endsWith('/test-model:generateContent'));
    assert(!String(input).includes('test-key'));
    const body=JSON.parse(String(init?.body));
    assert((init?.headers as Record<string,string>)['x-goog-api-key']==='test-key');
    assert(body.contents[0].parts[0].inlineData.data==='test-image');
    assert(body.generationConfig.responseJsonSchema.additionalProperties===false);
    return response(empty);
  }).extract('test-image');
  assert(result.timetable_found===false&&result.classes.length===0);
});
Deno.test('blocked, truncated, malformed and out-of-schema responses fail closed',async()=>{
  for(const body of [
    ()=>response(empty,'MAX_TOKENS'),
    ()=>Response.json({promptFeedback:{blockReason:'SAFETY'}}),
    ()=>response({...empty,unexpected:'data'}),
    ()=>new Response('not json'),
  ]){
    let code='';
    try{await geminiProvider('key','model',async()=>body()).extract('image');}catch(e){code=(e as ImportError).code;}
    assert(code==='AI_INVALID_RESPONSE');
  }
});
Deno.test('fallback only uses retryable provider errors and never leaks error body',async()=>{
  for(const status of [400,401,403,404,429,500]){
    let called=false;
    const second:Provider={name:'backup',extract:async()=>{called=true;return empty;}};
    try{await extractWithProviders([geminiProvider('key','model',async()=>new Response('secret error',{status})),second],'image');}
    catch(e){assert(!(e as Error).message.includes('secret error'));}
    assert(called===(status===429||status>=500));
  }
  let called=false;
  const result=await extractWithProviders([{name:'first',extract:async()=>empty},{name:'second',extract:async()=>{called=true;return empty;}}],'image');
  assert(!called&&!result.timetable_found);
});
