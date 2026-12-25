/**
 * Fills the whole screen on the first tap on Android. iPhone has no such call and iPad covers the
 * picture with a close button, so there the scene is full screen when opened from the Home Screen.
 * It asks once per visit: whoever leaves full screen on purpose is not pulled back in.
 */
export function fullscreenOnTap(root: HTMLElement): () => void {
  if (!/Android/.test(navigator.userAgent) || !document.fullscreenEnabled) return () => {};
  let armed = true;
  const enter = () => {
    if (!armed || document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches) return;
    armed = false;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  };
  const rearm = () => { if (document.visibilityState === 'visible') armed = true; };
  root.addEventListener('pointerup', enter);
  document.addEventListener('visibilitychange', rearm);
  return () => {
    root.removeEventListener('pointerup', enter);
    document.removeEventListener('visibilitychange', rearm);
  };
}
