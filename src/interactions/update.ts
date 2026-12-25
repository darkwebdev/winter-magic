const TRIED_KEY = 'winter-magic:updated-to';

/** The build named in a page's HTML; empty while developing. */
export const buildIn = (html: string): string => /<meta name="build" content="([^"]+)"/.exec(html)?.[1] ?? '';

/**
 * Keeps a copy opened from the Home Screen up to date: whenever the scene is opened or returned to,
 * it looks for a newer build and reloads once if there is one, but never after someone began to play.
 */
export function updateOnReturn(): () => void {
  const running = document.querySelector<HTMLMetaElement>('meta[name=build]')?.content;
  if (!running) return () => {};
  const abort = new AbortController();
  const opt = { signal: abort.signal };
  let playing = false;
  let busy = false;

  const check = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try {
      // 'reload' also replaces the copy the browser keeps, so the reload below gets the new page
      const res = await fetch(location.pathname, { cache: 'reload', signal: AbortSignal.timeout(8000) });
      const latest = res.ok ? buildIn(await res.text()) : '';
      if (!latest || latest === running || playing || document.hidden || abort.signal.aborted) return;
      if (sessionStorage.getItem(TRIED_KEY) === latest) return; // an old copy came back: do not loop
      sessionStorage.setItem(TRIED_KEY, latest);
      location.reload();
    } catch {
      // offline, or storage refused: stay with this version
    } finally {
      busy = false;
    }
  };
  const back = () => {
    playing = false;
    void check();
  };
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { playing = true; }, { ...opt, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) back(); }, opt);
  addEventListener('pageshow', (e) => { if (e.persisted) back(); }, opt);
  void check();
  return () => abort.abort();
}
