// A class server for tests. Never used by the app.
import { classError, type ClassItem, type ClassLink } from '../src/features/lms/demo/class-wire.ts';

/** The server of 202612120001_lms_demo.sql, as far as the phones can tell. */
export function server() {
  const s = { code: null as string | null, next: 482913, version: 100, items: [] as { item: ClassItem; version: number }[], down: false, loseAnswer: false, calls: [] as string[], refuse: '' };
  const mine = () => ({ code: s.code, ids: s.items.map((i) => i.item.id) });
  const begin = (name: string) => { s.calls.push(name); if (s.down) throw classError({ unreachable: true }); };
  const open = () => { s.code ??= String(s.next++); };
  const link: ClassLink = {
    async mine() { begin('mine'); open(); return mine(); },
    async save(i) {
      begin(`save ${i.id}`); open();
      if (s.refuse === i.id) throw classError({ hint: 'BAD_ITEM', unreachable: false });
      const old = s.items.find((x) => x.item.id === i.id);
      if (!old && s.items.length >= 50) throw classError({ hint: 'CLASS_FULL', unreachable: false });
      s.version++;
      if (old) { old.item = i; old.version = s.version; } else s.items.push({ item: i, version: s.version });
      if (s.loseAnswer) { s.loseAnswer = false; throw classError({ unreachable: true }); }
      return mine();
    },
    async remove(ids) {
      begin(`remove ${ids.join()}`);
      if (!s.code) return { code: null, ids: [] };
      s.items = s.items.filter((i) => !ids.includes(i.item.id)); s.version++;
      return mine();
    },
    async read(code, since) {
      begin(`read ${code} ${since}`);
      if (code !== s.code) return { status: 'not-found' };
      return { status: 'ok', version: s.version, ids: mine().ids, items: s.items.filter((i) => i.version > since).map((i) => i.item) };
    },
  };
  const expire = () => { s.code = null; s.items = []; };
  return { s, link, expire };
}
