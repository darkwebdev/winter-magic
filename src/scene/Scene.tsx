import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { fullscreenOnTap } from '../interactions/fullscreen';
import { updateOnReturn } from '../interactions/update';
import type { Target } from '../interactions/gestures';
import { flushSync } from 'react-dom';
import { SceneEngine } from './engine';
import { computeLayout, type Box, type SceneLayout } from './layout';
import { SPRITES, spriteUrl, type SpriteKey } from './sprites';
import { placeTabby, type Perch } from './tabby';

const LABELS: [Exclude<Target, 'open'>, string][] = [
  ['mage', 'Ice Mage: cast a spell'],
  ['princess', 'Winter Princess: say hello'],
  ['tabby', 'Tabby the cat: make him hop'],
  ['tree', 'Christmas tree: light it up'],
  ['aurora', 'Northern lights: change the colors'],
];

const boxStyle = (b: Box): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });

/** Where the aurora's keyboard focus ring sits. */
function auroraBox(l: SceneLayout): Box {
  const r = l.sky.r;
  return { x: l.sky.x - r, y: Math.max(8, l.sky.y - r * 0.8), w: Math.min(r * 2, l.w - 8 - l.sky.x + r), h: r * 1.5 };
}

export function Scene() {
  const root = useRef<HTMLElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const canvases = useRef<Record<string, HTMLCanvasElement | null>>({});
  const sprites = useRef<Partial<Record<SpriteKey, HTMLElement | null>>>({});
  const engine = useRef<SceneEngine | null>(null);
  const [base, setBase] = useState<SceneLayout | null>(null);
  const [perch, setPerch] = useState<Perch | null>(null);
  const layout = useMemo(() => base && placeTabby(base, perch), [base, perch]);
  const [ready, setReady] = useState(false);
  const [music, setMusic] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const s = getComputedStyle(probe.current!);
      setBase(computeLayout(root.current!.clientWidth, root.current!.clientHeight, {
        top: parseFloat(s.paddingTop), right: parseFloat(s.paddingRight),
        bottom: parseFloat(s.paddingBottom), left: parseFloat(s.paddingLeft),
      }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvases.current;
    const s = sprites.current as Record<SpriteKey, HTMLElement>;
    const images = (Object.keys(SPRITES) as SpriteKey[]).map((key) => {
      const img = new Image();
      img.src = spriteUrl(key);
      return [key, img] as const;
    });
    const e = new SceneEngine({
      root: root.current!, sky: c.sky!, aurora: c.aurora!, land: c.land!, back: c.back!, front: c.front!, sprites: s,
      treeArt: images.find(([key]) => key === 'tree')![1],
      balls: c.balls!,
    }, (p) => flushSync(() => setPerch(p)), setMusic);
    engine.current = e;
    let live = true;
    void Promise.allSettled(images.map(([, img]) => img.decode())).then(() => { if (live) setReady(true); });
    return () => {
      live = false;
      engine.current = null;
      e.dispose();
    };
  }, []);

  useEffect(() => fullscreenOnTap(root.current!), []);
  useEffect(updateOnReturn, []);

  useEffect(() => {
    if (layout) engine.current?.setLayout(layout);
  }, [layout]);

  const canvas = (name: string) => (
    <canvas key={name} aria-hidden="true" ref={(el) => { canvases.current[name] = el; }} />
  );
  // backgrounds, not <img>: phones offer to search or save any image element on a long press
  const sprite = (key: SpriteKey) => (
    <div
      key={key}
      className="sprite"
      data-sprite={key}
      ref={(el) => { sprites.current[key] = el; }}
      style={{ backgroundImage: `url("${spriteUrl(key)}")`, ...(layout && boxStyle(layout.boxes[key])) }}
    >
      {key === 'tree' && canvas('balls')}
    </div>
  );

  return (
    <>
    <main ref={root} className={ready ? 'scene ready' : 'scene'} aria-label="Winter Magic">
      <div ref={probe} className="safe-probe" />
      {canvas('sky')}
      {canvas('aurora')}
      {canvas('land')}
      {sprite('tree')}
      {canvas('back')}
      {sprite('mage')}
      {sprite('princess')}
      {sprite('tabby')}
      {canvas('front')}
      {layout && LABELS.map(([target, label]) => (
        <button
          key={target}
          type="button"
          className="hotspot"
          aria-label={label}
          data-target={target}
          style={boxStyle(target === 'aurora' ? auroraBox(layout) : layout.boxes[target])}
          onClick={() => engine.current?.tap(target)}
        />
      ))}
    </main>
    {/* outside the scene, which claims every touch for itself */}
    <button
      type="button"
      className="music"
      aria-label={music ? 'Pause the music' : 'Play the music'}
      onClick={() => engine.current?.toggleMusic()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={music ? 'M8 6v12M16 6v12' : 'M8.5 6v12l9.5-6z'} />
      </svg>
    </button>
    </>
  );
}
