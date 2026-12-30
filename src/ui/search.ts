import { type Entry, tag } from './labels.ts';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ALIAS: Record<string, string> = { avenue: 'ave', street: 'st', road: 'rd', drive: 'dr', crescent: 'cres', central: 'ctrl', north: 'nth', south: 'sth', bukit: 'bt', jalan: 'jln', lorong: 'lor', upper: 'upp', block: 'blk', close: 'cl', place: 'pl' };
const ASCII = /^[\x00-\x7f]*$/, NON_WORD = /[^\p{L}\p{N}]+/u, ASCII_WORD = /[^a-z0-9]+/;
export const fold = (s: string) => {
  const t = s.toLowerCase();
  const words = ASCII.test(t) ? t.replace(/['’.]/g, '').split(ASCII_WORD) : t.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').split(NON_WORD);
  return words.filter(Boolean).map((w) => ALIAS[w] ?? w).join(' ');
};

/** Every query word must start a word of the entry; better name matches and more prominent places come first. */
export function search(entries: Entry[], keys: string[], query: string, limit = 8): Entry[] {
  const q = fold(query); if (!q) return [];
  const words = q.split(' ').map((w) => ' ' + w), out: [number, Entry][] = [];
  keys.forEach((k, i) => {
    if (!words.every((w) => k.includes(w))) return;
    const e = entries[i]!, name = fold(e[0]);
    out.push([(name === q ? 20 : name.startsWith(q) ? 8 : 0) + e[5] - name.length * .02 + (e[4] === 'hdb' && k.includes(` ${q} `) ? 4 : 0), e]);
  });
  return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map((o) => o[1]);
}

export function bindSearch(input: HTMLInputElement, list: HTMLElement, entries: Entry[], suggested: Entry[], go: (e: Entry) => void) {
  let keys: string[] | undefined; const getKeys = () => keys ??= entries.map((e) => ` ${fold(e[0] + ' ' + e[1])} `);
  let hits: Entry[] = [], at = 0;
  const show = () => {
    const blank = !input.value.trim(); if (blank) hits = suggested;
    list.hidden = false; input.setAttribute('aria-expanded', String(!list.hidden));
    list.innerHTML = hits.length ? hits.map((e, i) => { const [name, detail] = tag(e); return `<li role="option" id="r${i}" data-i="${i}" aria-selected="${i === at}"><span>${name}</span><small>${esc(detail)}</small></li>`; }).join('') : '<li>No matches</li>';
    if (hits.length) input.setAttribute('aria-activedescendant', 'r' + at); else input.removeAttribute('aria-activedescendant');
  };
  const pick = (i: number) => { const e = hits[i]; if (!e) return; input.value = e[0]; list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.blur(); go(e); };
  input.onfocus = () => { input.select(); at = 0; hits = search(entries, getKeys(), input.value); show(); };
  input.oninput = () => { hits = search(entries, getKeys(), input.value); at = 0; show(); };
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; show(); }
    else if (e.key === 'Enter') pick(at); else if (e.key === 'Escape') { list.hidden = true; input.blur(); }
  };
  input.onblur = () => setTimeout(() => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }, 150);
  list.onpointerdown = (e) => { e.preventDefault(); const li = (e.target as HTMLElement).closest('li'); if (li?.dataset['i']) pick(+li.dataset['i']); };
  // Build the search index while the browser is idle, so that it does not hold up the first frame.
  const build = () => getKeys();
  setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(build, { timeout: 2000 }); else build(); }, 500);
}
