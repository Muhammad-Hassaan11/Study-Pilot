'use client';
import { useEffect, useState } from 'react';

type Preview={periods:number;courses:number;slots:number;deadlines:number;attendance:number;assessments:number;gradingRules:number;rooms:number;sourceRetained:boolean;complete:boolean};
export default function Migration(){
 const [preview,setPreview]=useState<Preview|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
 useEffect(()=>{let live=true;void fetch('/api/auth/import',{cache:'no-store'}).then(async response=>{const value=await response.json();if(!response.ok)throw new Error(value.error);if(live){setPreview(value);setDone(value.complete);}}).catch(e=>{if(live)setError((e as Error).message);});return()=>{live=false;};},[]);
 async function commit(){if(busy)return;setBusy(true);setError('');try{const response=await fetch('/api/auth/import',{method:'POST'}),value=await response.json();if(!response.ok)throw new Error(value.error);setDone(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <main style={{maxWidth:580,margin:'4rem auto',padding:'1.5rem',fontFamily:'sans-serif'}}><h1>Review your workspace import</h1><p>This Google account already has a StudyPilot workspace. The records below belong to the original session on this browser. Their IDs will be remapped so both workspaces remain distinct. Original personal records stay recoverable.</p>
 {preview&&<dl>{Object.entries(preview).filter(([key])=>!['sourceRetained','complete'].includes(key)).map(([key,value])=><div key={key} style={{display:'flex',justifyContent:'space-between',padding:'0.4rem 0'}}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>}
 {error&&<p role="alert">{error}</p>}
 {preview&&!done&&<button type="button" disabled={busy} onClick={()=>void commit()}>{busy?'Importing…':'Import these records'}</button>}
 {done&&<p role="status">Import complete. The original personal records remain recoverable.</p>}
 <p><a href="/overview">Open Google workspace</a></p></main>;
}
