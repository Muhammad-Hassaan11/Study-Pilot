'use client';
import { useEffect,useRef,useState } from 'react';
import { EXTERNAL_PROVIDERS,PRACTICE_LIMITS,askPayload,type AskDraft } from '@/lib/practice-types';
import type { StudyRevision } from '@/lib/study-types';
export type AskContext={id:string;source:string;question:string;excerpt:string;page:number};
export default function AskAI({source,page,online,context}:{source:StudyRevision;page:number;online:boolean;context?:AskContext|null}){
  const [draft,setDraft]=useState<AskDraft>({question:'',excerpt:'',include:false,page,version:0}),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[copied,setCopied]=useState(''),[fallback,setFallback]=useState(false),[undo,setUndo]=useState<string|null>(null);
  const [destination,setDestination]=useState<keyof typeof EXTERNAL_PROVIDERS>('ChatGPT');
  const applied=useRef('');
  const payload=askPayload(source.title,draft.page,draft),tooLong=draft.question.length>PRACTICE_LIMITS.question||draft.excerpt.length>PRACTICE_LIMITS.excerpt;
  useEffect(()=>{let live=true;fetch(`/api/study/practice?source=${source.id}&draft=1`,{cache:'no-store'}).then(async response=>{const result=await response.json();if(!response.ok)throw new Error(result.error);if(live){if(result.draft)setDraft(result.draft);setLoaded(true);}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[source.id]);
  useEffect(()=>{
    if(!loaded||!context||context.source!==source.id||context.id===applied.current)return;
    applied.current=context.id;
    if((draft.question.trim()||draft.excerpt.trim())&&!window.confirm('Replace this draft with the selected quiz question context?'))return;
    setDraft({...draft,question:context.question,excerpt:context.excerpt,page:context.page,include:false});
  },[context,loaded,source.id]);
  async function save(){
    if(tooLong)throw new Error('Shorten the question or excerpt to the displayed limits. Nothing is truncated.');
    const response=await fetch('/api/study/practice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'draft',id:source.id,draft})});const result=await response.json();if(!response.ok)throw new Error(result.error);setDraft(result);return result as AskDraft;
  }
  async function persist(){setBusy(true);setError('');try{await save();setNotice('Draft saved privately on this server.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function copy(){setBusy(true);setError('');try{await save();try{await navigator.clipboard.writeText(payload);setCopied(payload);setFallback(false);setNotice('Copied. Nothing was sent to an external provider.');}catch{setFallback(true);setNotice('Clipboard access failed. Select and copy the complete preview below.');}}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function openProvider(){
    // Open synchronously for popup blockers, but send no draft through a URL.
    const opened=window.open('about:blank','_blank');if(opened)opened.opener=null;
    setBusy(true);setError('');
    try{await save();if(opened){opened.location.replace(EXTERNAL_PROVIDERS[destination]);setNotice(`${destination} opened. Paste your question there yourself; StudyPilot has not sent it or received a reply.`);}else setNotice('New tab was blocked. Your draft is saved. Use the destination link below.');}
    catch(e){opened?.close();setError((e as Error).message);}finally{setBusy(false);}
  }
  function suggest(text:string){if(draft.question.trim()&&!window.confirm('Replace your current question with this editable suggestion? You can undo this replacement.'))return;setUndo(draft.question);setDraft({...draft,question:text});}
  return <section className="practice-section"><h3>Ask AI, on your terms</h3><p>Prepare a question, review exactly what will be copied, then open a provider and paste it yourself. No external conversation is stored or imported here.</p>
    <p className="fine">This draft belongs to this source revision and account. It stays on this server until source/workspace deletion. Content you paste elsewhere cannot be recalled by StudyPilot. External accounts and limits may apply.</p>
    {error&&<><p className="error" role="alert">{error}</p><button className="secondary" disabled={busy||!online} onClick={async()=>{if(!window.confirm('Discard these unsaved edits and reload the saved draft?'))return;setBusy(true);try{const response=await fetch(`/api/study/practice?source=${source.id}&draft=1`,{cache:'no-store'}),result=await response.json();if(!response.ok)throw new Error(result.error);setDraft(result.draft||{question:'',excerpt:'',include:false,page,version:0});setLoaded(true);setError('');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Reload saved draft</button></>}
    {!loaded?<p role="status">Loading your draft…</p>:<><p>Context: {source.title} · Page {draft.page}</p><label className="field"><span>Your AI question</span><textarea aria-label="Your AI question" value={draft.question} rows={5} disabled={busy} onChange={e=>setDraft({...draft,question:e.target.value})}/><span>{draft.question.length} / 4,000 characters</span></label>
      <div className="study-actions">{[['Explain more simply','Explain this topic more simply. Preserve important conditions and say when the excerpt is insufficient.'],['Worked example','Show a worked example for this topic. Clearly label anything you add beyond the source.'],['Test understanding','Ask me a few questions to test my understanding. Do not reveal the answers immediately.']].map(([label,text])=><button className="secondary" disabled={busy} key={label} onClick={()=>suggest(text)}>{label}</button>)}{undo!==null&&<button className="text-button" onClick={()=>{setDraft({...draft,question:undo});setUndo(null);}}>Undo suggestion</button>}</div>
      <label className="practice-check"><input type="checkbox" checked={draft.include} disabled={busy} onChange={e=>setDraft({...draft,include:e.target.checked})}/>Include excerpt in copied question</label>
      <label className="field"><span>Selected excerpt (editable)</span><textarea rows={6} value={draft.excerpt} disabled={busy} onChange={e=>setDraft({...draft,excerpt:e.target.value})}/><span>{draft.excerpt.length} / 8,000 characters. Hidden from the outgoing preview unless Include excerpt is checked.</span></label>
      <button className="secondary" disabled={busy} onClick={()=>{if(draft.excerpt&&!window.confirm('Replace the current excerpt with text from the selected source page?'))return;setDraft({...draft,page,excerpt:source.pages.find(p=>p.number===page)?.text||''});}}>Use source page {page} as excerpt</button>
      {tooLong&&<p role="alert" className="error">Shorten your question or excerpt before saving or copying. No content is silently truncated.</p>}
      <h4>Complete outgoing preview</h4><textarea aria-label="Complete outgoing preview" readOnly value={payload} rows={10} className="practice-payload" onFocus={e=>{if(fallback)e.target.select();}}/>
      {copied&&copied!==payload&&<p role="status" className="banner">Your copied question is out of date.</p>}{notice&&<p role="status">{notice}</p>}
      <div className="study-actions"><button className="secondary" disabled={busy||!online||tooLong} onClick={()=>void persist()}>Save draft</button><button className="primary" disabled={busy||!online||tooLong||!draft.question.trim()} onClick={()=>void copy()}>{copied&&copied!==payload?'Copy updated question':'Copy question'}</button></div>
      <label className="field"><span>External provider</span><select aria-label="External provider" value={destination} disabled={busy} onChange={e=>setDestination(e.target.value as keyof typeof EXTERNAL_PROVIDERS)}>{Object.keys(EXTERNAL_PROVIDERS).map(name=><option key={name}>{name}</option>)}</select></label><button className="secondary" disabled={busy||!online||tooLong} onClick={()=>void openProvider()}>Open {destination}</button><p><a href={EXTERNAL_PROVIDERS[destination]} target="_blank" rel="noopener noreferrer">Go directly to {destination}</a> if the new tab is blocked. Copy your question first. This link never includes your draft.</p>
    </>}
  </section>;
}
