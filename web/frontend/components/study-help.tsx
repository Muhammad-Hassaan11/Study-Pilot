'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, FileText, Upload } from 'lucide-react';
import { COVERAGE_NOTE, STUDY_LIMITS, type StudyLibrary } from '@/lib/study-types';
import Practice from './practice';
import AskAI, { type AskContext } from './ask-ai';

export default function StudyHelp({ online }: { online: boolean }) {
  const [library,setLibrary] = useState<StudyLibrary | null>(null), [error,setError] = useState('');
  const [selected,setSelected] = useState(''), [page,setPage] = useState(1), [tab,setTab] = useState('Source');
  const [file,setFile] = useState<File | null>(null), [title,setTitle] = useState(''), [replace,setReplace] = useState('');
  const [busy,setBusy] = useState(false), [stage,setStage] = useState(''), [progress,setProgress] = useState<number | null>(null);
  const [previewError,setPreviewError] = useState(false), [copyFallback,setCopyFallback] = useState('');
  const [previewAttempt,setPreviewAttempt] = useState(0);
  const [isExpanded,setIsExpanded] = useState(false);
  const [askContext,setAskContext] = useState<AskContext|null>(null);
  const uploadId = useRef(''), input = useRef<HTMLInputElement>(null), expanded = useRef<HTMLDialogElement>(null);
  const activeUpload = useRef<XMLHttpRequest | null>(null);
  const refresh = useCallback(async () => {
    try { const response = await fetch('/api/study',{cache:'no-store'}); const result = await response.json(); if (!response.ok) throw new Error(result.error); setLibrary(result); }
    catch (e) { setError((e as Error).message); }
  },[]);
  useEffect(() => { void refresh(); const timer = setInterval(() => void refresh(),3000); return () => { clearInterval(timer); activeUpload.current?.abort(); }; },[refresh]);
  const revisions = library?.documents.flatMap(d => d.revisions) || [];
  const source = revisions.find(r => r.id === selected) || revisions[0];
  const currentPage = source?.pages[page-1];
  useEffect(() => { setPage(1); setCopyFallback(''); },[source?.id]);
  useEffect(() => { setPreviewError(false); },[source?.id,page,previewAttempt]);
  const open = (id: string) => { setSelected(id); setTab('Source'); setPage(1); };
  async function mutate(body: unknown) {
    setError('');
    try { const response = await fetch('/api/study',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const result = await response.json(); if (!response.ok) throw new Error(result.error); setLibrary(result); }
    catch (e) { setError((e as Error).message); }
  }
  function upload() {
    if (!file || busy) return;
    setError('');
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > STUDY_LIMITS.bytes) { setError('Choose a PDF of at most 10,000,000 bytes. Export presentations to PDF.'); return; }
    const form = new FormData(); form.set('file',file); form.set('title',title); form.set('requestId',uploadId.current ||= crypto.randomUUID());
    if (replace) { form.set('replaceId',replace); form.set('expectedRevision',library?.documents.find(d => d.id === replace)?.currentRevision || ''); }
    const xhr = new XMLHttpRequest(); activeUpload.current = xhr; xhr.open('POST','/api/study');
    setBusy(true); setStage('Uploading'); setProgress(null);
    xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded/event.total*100)); };
    xhr.upload.onload = () => { setStage('Validating and extracting on the server'); setProgress(null); };
    xhr.onload = () => {
      setBusy(false); activeUpload.current = null;
      try {
        const result = JSON.parse(xhr.responseText); if (xhr.status < 200 || xhr.status >= 300) throw new Error(result.error || 'Upload failed.');
        setLibrary(result); open(result.selectedRevision); setStage(result.reused ? 'Opened your existing identical source.' : 'Source processing finished. Review coverage below.');
        setFile(null); setTitle(''); setReplace(''); uploadId.current = ''; if (input.current) input.current.value = '';
      } catch (e) { setError((e as Error).message); setStage('Upload failed. Your selection is retained for retry.'); }
    };
    xhr.onerror = () => { setBusy(false); activeUpload.current = null; setError('Connection lost. Retry uses the same upload identifier. Check saved sources for work already received.'); };
    xhr.onabort = () => { activeUpload.current = null; };
    xhr.send(form);
  }
  async function copy() {
    if (!source || !currentPage) return;
    const text = `${source.title}\nSource revision ${source.id}\nPage ${page}\n\n${currentPage.text || 'No extracted text.'}\n\n${COVERAGE_NOTE}`;
    try { await navigator.clipboard.writeText(text); setStage('Page text copied with source revision and coverage note.'); setCopyFallback(''); }
    catch { setCopyFallback(text); }
  }
  const previewUrl = source ? `/api/study/source?id=${encodeURIComponent(source.id)}&page=${page}&attempt=${previewAttempt}` : '';
  return <div className="study-help">
    <section className="panel study-intro"><span className="stat-icon lavender"><BookOpen/></span><div><h2>Your sources, close at hand</h2><p>Read your private sources, practise with saved quizzes, or prepare a question for external AI.</p><p className="fine">PDF extraction runs on this server. Uploading alone never sends content to an AI service. Quiz generation has its own provider disclosure and explicit action. Short and detailed summaries are not enabled.</p></div></section>
    <section className="panel study-upload"><h2><Upload size={20}/> Add a study source</h2><p>PDF only · up to 10,000,000 bytes · 50 pages · one active job. Export PPT/PPTX to PDF. No OCR or encrypted files.</p>
      <p className="fine">Successfully processed originals, text and replacement revisions stay on this server until you delete the document or an eligible personal workspace. Failed or cancelled jobs discard original bytes. No scheduled expiry, recovery or backup is provided. Maximum 20 revisions / 100 MB per account. Replacement keeps old page references. Deletion retains upload fingerprints and attempt counts until account deletion to prevent replay and limit resets.</p>
      <form onSubmit={event => { event.preventDefault(); upload(); }}>
        <label className="field"><span>PDF file</span><input ref={input} type="file" accept=".pdf,application/pdf" disabled={busy} required onChange={e => { setFile(e.target.files?.[0] || null); uploadId.current=''; setStage('Selected'); }}/></label>
        {file && <p>{file.name} · {file.size.toLocaleString()} bytes</p>}
        <div className="form-two"><label className="field"><span>Source title (optional)</span><input value={title} maxLength={160} disabled={busy} onChange={e => { setTitle(e.target.value); uploadId.current=''; }}/></label>
        <label className="field"><span>Upload destination</span><select value={replace} disabled={busy} onChange={e => { setReplace(e.target.value); uploadId.current=''; }}><option value="">Upload another document</option>{library?.documents.map(d => <option value={d.id} key={d.id}>Replace: {d.title}</option>)}</select></label></div>
        <button className="primary" disabled={!file || busy || !online}>Start private processing</button>
      </form>
      {busy && progress !== null && <progress aria-label="Upload transfer progress" max={100} value={progress}/>}
      {stage && <p role="status">{stage}{busy && progress !== null ? ` · ${progress}% transferred` : ''}</p>}
      {library && <p className="fine">{library.attemptsRemaining} of 10 extraction attempts left today. Resets {new Date(library.resetsAt).toLocaleString()} (your device time). Failed or cancelled extraction uses an attempt; identical saved sources are reused. Quiz generation has a separate allowance shown in Practice.</p>}
      {!online && <p role="status" className="banner">Reconnect to upload or change documents.</p>}
    </section>
    {error && <p role="alert" className="error">{error}</p>}
    {!library ? <p role="status">Loading your private sources…</p> : !library.documents.length ? <section className="panel study-empty"><FileText size={36}/><h2>A home for your reading</h2><p>Choose a PDF above. Processing begins only when you start it.</p></section> : <div className="study-grid">
      <section className="panel study-library" aria-label="Saved study sources"><h2>Saved sources</h2>{library.documents.map(doc => <article key={doc.id}><h3>{doc.title}</h3>{doc.revisions.map((rev,index) => <button className={`study-source ${source?.id === rev.id ? 'selected' : ''}`} key={rev.id} onClick={() => open(rev.id)} aria-pressed={source?.id === rev.id}><strong>Revision {doc.revisions.length-index}{doc.currentRevision === rev.id ? ' · current' : ''}</strong><span>{rev.filename}</span><span>{rev.state.replaceAll('-',' ')} · {rev.pages.length} pages</span><small>{new Date(rev.createdAt).toLocaleString()}</small></button>)}<button className="danger-button" disabled={!online} onClick={() => { if (window.confirm(`Permanently delete “${doc.title}”, every revision, original and extracted page? There is no undo.`)) void mutate({kind:'delete',id:doc.id,confirmation:'DELETE'}); }}>Delete document</button></article>)}</section>
      {source && <section className="panel study-reader"><h2>{source.title}</h2><p className="fine study-revision">Source revision {source.id}</p><div className="segmented practice-tabs" aria-label="Study view">{['Source','Short','Detailed','Practice','Ask AI'].map(value => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{value}</button>)}</div>
        {['Short','Detailed'].includes(tab) ? <div className="study-empty"><BookOpen size={30}/><h3>{tab} summary is not available yet</h3><p>Short and detailed summaries have not been implemented. Your source and practice work remain available independently.</p><button className="secondary" onClick={() => setTab('Source')}>Read source</button></div> : tab === 'Source' ? <>
          {source.state === 'extracting' && <div role="status"><p>Extracting this source. You can return to this job after reloading.</p><button className="secondary" disabled={!online} onClick={() => void mutate({kind:'cancel',id:source.id})}>Cancel processing</button></div>}
          {source.error && <p className="banner">{source.error}</p>}
          {!!source.pages.length && <><p className="banner">{source.state === 'source-ready' ? `Text extracted from all ${source.pages.length} pages; this does not guarantee complete understanding.` : `${source.state === 'insufficient' ? 'Insufficient' : 'Partial'} text coverage. Pages with no usable text: ${source.pages.filter(p => p.quality !== 'text').map(p => p.number).join(', ')}.`} {COVERAGE_NOTE}</p>
            <div className="study-page-controls"><button className="secondary" aria-label="Previous source page" disabled={page <= 1} onClick={() => setPage(p => p-1)}><ChevronLeft size={18}/></button><label>Page <select aria-label="Source page" value={page} onChange={e => setPage(Number(e.target.value))}>{source.pages.map(p => <option key={p.number} value={p.number}>{p.number}</option>)}</select> of {source.pages.length}</label><button className="secondary" aria-label="Next source page" disabled={page >= source.pages.length} onClick={() => setPage(p => p+1)}><ChevronRight size={18}/></button></div>
            {previewError ? <p role="alert">Page preview unavailable. <button className="text-button" onClick={() => setPreviewAttempt(v => v+1)}>Retry preview</button> or download the original PDF below.</p> : <img className="study-page-image" src={previewUrl} alt={`Original PDF page ${page} of ${source.title}`} onError={() => setPreviewError(true)}/>}
            <div className="study-actions"><button className="secondary" disabled={previewError} onClick={() => { setIsExpanded(true); expanded.current?.showModal(); }}>Expand page</button><a className="secondary" href={`/api/study/source?id=${encodeURIComponent(source.id)}`}>Download original PDF</a></div>
            <h3>Extracted text · Page {page}</h3><p className="study-extracted">{currentPage?.text || 'No readable text was extracted from this page. Inspect the original page; no content has been invented.'}</p><button className="secondary" onClick={() => void copy()}>Copy page text</button>
            {copyFallback && <label className="field"><span>Clipboard unavailable. Select and copy this text.</span><textarea readOnly value={copyFallback} rows={8} onFocus={e => e.target.select()}/></label>}
          </>}
        </> : null}
        {!!source.pages.length ? <><div hidden={tab !== 'Practice'}><Practice key={`practice-${source.id}`} source={source} online={online} onCitation={number=>{setPage(number);setTab('Source');}} onAsk={context=>{setAskContext(context);setTab('Ask AI');}}/></div><div hidden={tab !== 'Ask AI'}><AskAI key={`ask-${source.id}`} source={source} page={page} online={online} context={askContext}/></div></> : ['Practice','Ask AI'].includes(tab) && <p>Wait for readable source pages before using this feature.</p>}
      </section>}
    </div>}
    <dialog ref={expanded} className="study-expanded" aria-label={`Expanded source page ${page}`} onClose={() => setIsExpanded(false)}><button className="secondary" onClick={() => expanded.current?.close()}>Close expanded page</button>{source && isExpanded && <img src={previewUrl} alt={`Original PDF page ${page} of ${source.title}`} onError={() => { setPreviewError(true); expanded.current?.close(); }}/>}</dialog>
  </div>;
}
