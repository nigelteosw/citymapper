/** What is being downloaded, and how fast the picture is. */
import type { Loader } from '../engine/loader.ts';
import type { Renderer } from '../engine/renderer.ts';

/** Gives what brings the lines up to date, for so many frames a second (0 at rest). Only what has changed is touched, since it is asked on every file that comes. */
export function status(loader: Loader, r: Renderer): (fps: number) => void {
  /** Say what is being downloaded, but only when something has to be. */
  const $ = (id: string) => document.getElementById(id)!, dataBox = $('data'), dataTitle = dataBox.children[0] as HTMLElement, dataText = dataBox.children[1] as HTMLElement, loadEl = $('load'), loadBar = loadEl.firstElementChild as HTMLElement, statsEl = $('stats');
  let dataShown = false, dataWas = '', statsWas = '', loadDone = -1;
  function showDownload(left: number) {
    const need = Math.ceil(loader.got + loader.left), stuck = loader.stuck > 0, show = !!left && (need > (loader.settled ? 5 : 1) || stuck);
    if (show !== dataShown) { dataShown = show; dataBox.hidden = !show; } if (!show) return;
    const title = stuck ? 'Some of the map is not loading' : `Downloading this area: ${Math.min(need, Math.floor(loader.got))} of ${need} MB`;
    const text = stuck ? 'Still trying. If this stays, check your connection or reload the page.' : 'Other areas load as you go to them. Each is saved in this browser, so it opens quicker next time.';
    const now = title + '\n' + text; if (now === dataWas) return; dataWas = now; if (dataTitle.textContent !== title) dataTitle.textContent = title; if (dataText.textContent !== text) dataText.textContent = text;
  }
  return (fps: number) => {
    const left = loader.remaining, s = r.stats, parts: string[] = [];
    const done = Math.round((1 - left / loader.inView) * 100);
    if (loadEl.hidden !== !left) loadEl.hidden = !left;
    if (done !== loadDone) { loadDone = done; loadEl.setAttribute('aria-valuenow', String(done)); loadBar.style.width = done + '%'; }
    if (left) parts.push(`Loading ${done}%`);
    if (loader.stuck) parts.push(`${loader.stuck} map files are being retried`);
    showDownload(left);
    if (fps > 1) parts.push(`${Math.round(fps)} fps`);
    if (s.gpuMs) parts.push(`${s.gpuMs.toFixed(1)} ms GPU`);
    if (s.tris) parts.push(`${(s.tris / 1e6).toFixed(1)}M triangles`);
    const text = parts.join('  ·  '); if (text !== statsWas) statsEl.textContent = statsWas = text;
  };
}
