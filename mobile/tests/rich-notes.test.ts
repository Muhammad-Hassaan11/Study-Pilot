import test from 'node:test';
import assert from 'node:assert/strict';
import {noteToHTML,notePlainText,saveNoteHTML,safeNoteURL} from '../src/features/notes/rich-content.ts';
test('legacy formatting migrates and checked tasks survive save and reopen',()=>{
 const html=noteToHTML('## Today\n**Important** and _remember_\n• First\n☑ Done\n☐ Next\n[Guide](https://example.com)');
 assert.match(html,/<h2>Today<\/h2>/);assert.match(html,/<strong>Important<\/strong>/);assert.match(html,/<em>remember<\/em>/);
 assert.match(html,/checked=""/);assert.equal(noteToHTML(saveNoteHTML(html)),noteToHTML(saveNoteHTML(noteToHTML(saveNoteHTML(html)))));
 assert.equal(notePlainText(saveNoteHTML(html)),'Today Important and remember First Done Next Guide');
});
test('literal HTML in old notes remains text and stored markup cannot execute scripts',()=>{
 assert.match(noteToHTML('<img src=x onerror=alert(1)>'),/&lt;img/);
 const saved=saveNoteHTML('<h2 onclick="bad()">Title</h2><script>bad()</script><a href="javascript:bad()">link</a><input type="checkbox" checked="" onchange="bad()">');
 assert.doesNotMatch(saved,/onclick|onchange|javascript|<script/);assert.match(saved,/checked=""/);
 assert.equal(safeNoteURL('https://'),null);
});
