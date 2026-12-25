import { devices, expect, test, type Page } from '@playwright/test';

const SIZES = [[360, 640], [390, 844], [844, 390], [740, 300], [568, 232], [768, 1024], [1024, 768], [1440, 900]] as const;
const scene = (p: Page) => p.locator('.scene');

async function open(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto('./');
  await expect(page.locator('.scene.ready')).toBeVisible();
  return problems;
}

/** A point on the sprite, normalized to its box. */
async function spot(page: Page, key: string, nx: number, ny: number) {
  const b = (await page.locator(`[data-sprite=${key}]`).boundingBox())!;
  return [b.x + b.width * nx, b.y + b.height * ny] as const;
}

for (const [width, height] of SIZES) {
  test(`every object reacts at ${width}x${height} with no overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const problems = await open(page);
    const root = scene(page);

    await page.mouse.click(...(await spot(page, 'mage', 0.47, 0.27)));
    const spell = await root.getAttribute('data-effect');
    expect(spell).toBeTruthy();
    await page.mouse.click(...(await spot(page, 'tree', 0.5, 0.08)));
    await expect(root).not.toHaveAttribute('data-effect', spell!);
    await page.mouse.click(...(await spot(page, 'princess', 0.45, 0.3)));
    await expect(root).toHaveAttribute('data-princess', /.+/);
    await page.mouse.click(...(await spot(page, 'tabby', 0.45, 0.4)));
    await expect(root).toHaveAttribute('data-tabby', 'hop');

    // the ribbon moves, so sweep down the open sky until it answers
    for (let y = 0.02; y < 0.5 && !(await root.getAttribute('data-aurora')); y += 0.05)
      await page.mouse.click(width * 0.5, height * y);
    await expect(root).toHaveAttribute('data-aurora', /\d/);

    const overflow = await page.evaluate(() => {
      const d = document.documentElement;
      return [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight];
    });
    expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test('the mage deals twelve spells and the princess ten surprises, then the scene returns to idle', async ({ page }) => {
  await open(page);
  const seen = new Set<string | null>();
  for (let i = 0; i < 12; i++) {
    await page.mouse.click(...(await spot(page, 'mage', 0.47, 0.6)));
    seen.add(await scene(page).getAttribute('data-effect'));
  }
  expect(seen.size).toBe(12);
  const joys = new Set<string | null>();
  for (let i = 0; i < 10; i++) {
    await page.mouse.click(...(await spot(page, 'princess', 0.45, 0.6)));
    joys.add(await scene(page).getAttribute('data-princess'));
  }
  expect(joys.size).toBe(10);
  await expect(scene(page)).not.toHaveAttribute('data-effect', /.+/, { timeout: 9000 });
});

test('works from the keyboard with a visible focus ring', async ({ page }) => {
  await open(page);
  for (const [key, attr] of [['mage', 'effect'], ['princess', 'princess'], ['tabby', 'tabby'], ['tree', 'effect'], ['aurora', 'aurora']]) {
    await page.keyboard.press('Tab');
    const focused = page.locator(`[data-target=${key}]`);
    await expect(focused).toBeFocused();
    expect(await focused.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(scene(page)).toHaveAttribute(`data-${attr}`, /.+/);
  }
});

test('two fingers: Tabby purrs while the mage casts', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await open(page);
  const cdp = await ctx.newCDPSession(page);
  const [tx, ty] = await spot(page, 'tabby', 0.4, 0.6);
  const [mx, my] = await spot(page, 'mage', 0.47, 0.27);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: number[][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) });
  await send('touchStart', [[1, tx, ty]]);
  await send('touchMove', [[1, tx + 10, ty + 5]]);
  await send('touchMove', [[1, tx + 25, ty + 8]]);
  await expect(scene(page)).toHaveAttribute('data-tabby', 'purr');
  await send('touchStart', [[1, tx + 25, ty + 8], [2, mx, my]]);
  // touchEnd names the finger being lifted; the first one stays down
  await send('touchEnd', [[2, mx, my]]);
  await expect(scene(page)).toHaveAttribute('data-effect', /.+/);
  const purring = () => page.locator('[data-sprite=tabby]').evaluate((el) =>
    el.getAnimations().some((a) => a.effect?.getTiming().iterations === Infinity));
  expect(await purring()).toBe(true);
  await send('touchEnd', []);
  await expect.poll(purring).toBe(false);
  await ctx.close();
});

test('reduced motion keeps every reaction but calms sprite movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await open(page);
  await page.mouse.click(...(await spot(page, 'princess', 0.45, 0.3)));
  const frames = await page.locator('[data-sprite=princess]').evaluate((el) =>
    el.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().map((k) => k.transform)));
  expect(frames).toContain('scale(1.012)');
  await page.mouse.click(...(await spot(page, 'mage', 0.47, 0.27)));
  await expect(scene(page)).toHaveAttribute('data-effect', /.+/);
  expect(problems).toEqual([]);
});

test('re-lays out on rotation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => {
    const b = (await page.locator('[data-sprite=princess]').boundingBox())!;
    return b.y >= 0 && b.y + b.height <= 390 && b.x + b.width <= 844;
  }).toBe(true);
});

test('Tabby hops aside, stays there, and can be tapped again', async ({ page }) => {
  await open(page);
  const tabby = page.locator('[data-sprite=tabby]');
  const resting = () => tabby.evaluate((el) => parseFloat(el.style.left));
  const xs = [await resting()];
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(...(await spot(page, 'tabby', 0.45, 0.4)));
    await expect.poll(() => tabby.evaluate((el) => el.getAnimations().length)).toBe(0);
    xs.push(await resting());
    expect(Math.abs(xs[i + 1] - xs[i])).toBeGreaterThan(20);
    expect((await tabby.boundingBox())!.x).toBeCloseTo(xs[i + 1], 0);
    const target = (await page.locator('[data-target=tabby]').boundingBox())!;
    expect(target.x).toBeCloseTo(xs[i + 1], 0);
  }
});

test('a long press never opens the phone search or save menu', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await open(page);
  expect(await page.locator('img').count()).toBe(0);
  await page.evaluate(() => {
    const w = window as unknown as { leaks: string[] };
    w.leaks = [];
    for (const type of ['touchstart', 'contextmenu', 'selectstart'])
      window.addEventListener(type, (e) => { if (!e.defaultPrevented) w.leaks.push(type); });
  });
  const cdp = await ctx.newCDPSession(page);
  for (const key of ['mage', 'tabby']) {
    const [x, y] = await spot(page, key, 0.45, 0.5);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(900);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  expect(await page.evaluate(() => (window as unknown as { leaks: string[] }).leaks)).toEqual([]);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
  // a slow press still counts as a tap
  await expect(scene(page)).toHaveAttribute('data-effect', /.+/);
  await expect(scene(page)).toHaveAttribute('data-tabby', 'hop');
  await ctx.close();
});

test('an Android tap fills the screen once, and the site can be installed', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await context.newPage();
  await open(page);
  const isFull = () => page.evaluate(() => !!document.fullscreenElement);
  expect(await isFull()).toBe(false);
  await page.touchscreen.tap(...(await spot(page, 'tabby', 0.45, 0.4)));
  await expect.poll(isFull).toBe(true);
  await expect(scene(page)).toHaveAttribute('data-tabby', 'hop');
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(isFull).toBe(false);
  await page.touchscreen.tap(...(await spot(page, 'princess', 0.45, 0.3)));
  await expect(scene(page)).toHaveAttribute('data-princess', /.+/);
  expect(await isFull()).toBe(false);

  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const url = new URL(href!, page.url());
  const manifest = await (await page.request.get(url.href)).json();
  expect(new URL(manifest.start_url, url).pathname).toBe('/winter-magic/');
  const icons = [...manifest.icons.map((i: { src: string }) => new URL(i.src, url).href),
    new URL((await page.locator('link[rel=apple-touch-icon]').getAttribute('href'))!, page.url()).href];
  for (const link of await page.locator('link[rel=icon]').all()) icons.push(new URL((await link.getAttribute('href'))!, page.url()).href);
  expect(icons.length).toBe(7);
  for (const icon of icons) expect((await page.request.get(icon)).headers()['content-type']).toBe('image/png');
  await context.close();
});

test('a tapped tree ball bursts and a new one grows; the rest of the tree still does its magic', async ({ page }) => {
  const problems = await open(page);
  const root = scene(page);
  const painted = () => page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('[data-sprite=tree] canvas')!;
    const { data } = c.getContext('2d')!.getImageData(Math.round(c.width * 0.365), Math.round(c.height * 0.5), 1, 1);
    return [...data];
  });
  expect((await painted())[3]).toBe(0);
  const ball = await spot(page, 'tree', 0.3647, 0.4912);
  await page.mouse.click(...ball);
  await expect(root).toHaveAttribute('data-ball', '4');
  await expect(root).not.toHaveAttribute('data-effect', /.+/);
  await page.waitForTimeout(1900);
  expect((await painted())[3]).toBe(255);
  await page.mouse.click(...(await spot(page, 'tree', 0.5, 0.08)));
  await expect(root).toHaveAttribute('data-effect', 'star-fireworks');
  await expect(root).toHaveAttribute('data-star', 'turning');
  await page.mouse.click(...(await spot(page, 'tree', 0.47, 0.95)));
  await expect(root).not.toHaveAttribute('data-effect', 'star-fireworks');
  // it always comes to rest upright, as the painted star
  await expect(root).not.toHaveAttribute('data-star', /.+/, { timeout: 7000 });
  expect(await page.locator('[data-sprite=tree]').evaluate((el) => el.style.clipPath)).toBe('');
  expect(problems).toEqual([]);
});

test('a comet snowflake visits when nobody plays, and any tap chases it off', async ({ page }) => {
  const problems = await open(page);
  const root = scene(page);
  await expect(root).toHaveAttribute('data-comet', 'away');
  await expect(root).toHaveAttribute('data-comet', 'flying', { timeout: 9000 });
  await page.waitForTimeout(1200);
  await page.mouse.click(5, 5);
  await expect(root).toHaveAttribute('data-comet', 'away', { timeout: 2500 });
  expect(problems).toEqual([]);
});

test('the corner button pauses and resumes the music by touch', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const Real = window.Audio;
    window.Audio = function (src?: string) { return ((window as unknown as { song: HTMLAudioElement }).song = new Real(src)); } as unknown as typeof Audio;
  });
  const problems = await open(page);
  const song = () => page.evaluate(() => {
    const { song } = window as unknown as { song?: HTMLAudioElement };
    return song ? { paused: song.paused, at: song.currentTime } : null;
  });
  const button = page.locator('.music');
  await expect(button).toHaveAccessibleName('Play the music');
  await page.touchscreen.tap(...(await spot(page, 'tabby', 0.45, 0.4)));
  await expect(button).toHaveAccessibleName('Pause the music');
  await expect.poll(async () => (await song())!.at).toBeGreaterThan(0.3);

  await button.tap();
  await expect(button).toHaveAccessibleName('Play the music');
  const stopped = (await song())!;
  expect(stopped.paused).toBe(true);
  await page.touchscreen.tap(...(await spot(page, 'mage', 0.47, 0.27)));
  await expect(scene(page)).toHaveAttribute('data-effect', /.+/);
  expect(await song()).toEqual(stopped);

  // still paused after a reload, until the button is pressed again
  await page.reload();
  await expect(page.locator('.scene.ready')).toBeVisible();
  await page.touchscreen.tap(...(await spot(page, 'tabby', 0.45, 0.4)));
  await expect(scene(page)).toHaveAttribute('data-tabby', 'hop');
  await page.waitForTimeout(400);
  expect(await song()).toBeNull();
  await expect(button).toHaveAccessibleName('Play the music');

  await button.tap();
  await expect(button).toHaveAccessibleName('Pause the music');
  await expect.poll(async () => (await song())!.at).toBeGreaterThan(0.3);
  await page.reload();
  await expect(page.locator('.scene.ready')).toBeVisible();
  await page.touchscreen.tap(...(await spot(page, 'tabby', 0.45, 0.4)));
  await expect(button).toHaveAccessibleName('Pause the music');
  expect(problems).toEqual([]);
  await context.close();
});

test('an open copy updates itself when returned to, but never while someone plays', async ({ page }) => {
  let live = '';
  let slow = 0;
  let loads = 0;
  // the server's page, renamed to a newer build once `live` is set
  await page.route(/\/winter-magic\/$/, async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    if (route.request().isNavigationRequest()) loads++;
    else await new Promise((r) => setTimeout(r, slow));
    await route.fulfill({ response: res, body: live ? html.replace(/(name="build" content=")[^"]+/, `$1${live}`) : html });
  });
  const comeBack = async () => {
    const answered = page.waitForResponse((r) => /\/winter-magic\/$/.test(r.url()) && !r.request().isNavigationRequest());
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    return answered;
  };
  const build = () => page.locator('meta[name=build]').getAttribute('content');
  const problems = await open(page);
  expect(await build()).toMatch(/.+/);

  await comeBack();
  await page.waitForTimeout(300);
  expect(loads).toBe(1);

  // a tap while it is still looking keeps the page
  live = 'newer-1';
  slow = 500;
  const answer = comeBack();
  await page.waitForTimeout(100);
  await page.mouse.click(...(await spot(page, 'tabby', 0.45, 0.4)));
  await answer;
  await page.waitForTimeout(300);
  expect(loads).toBe(1);

  slow = 0;
  await comeBack().catch(() => {});
  await expect.poll(() => loads).toBe(2);
  await expect(page.locator('.scene.ready')).toBeVisible();
  expect(await build()).toBe('newer-1');
  await page.waitForTimeout(500);
  expect(loads).toBe(2);
  expect(problems).toEqual([]);
});

test('without focus it finishes the show, then only the simplest animation runs until focus returns', async ({ page }) => {
  await open(page);
  const root = scene(page);
  const frames = () => page.evaluate(async () => {
    let n = 0;
    const real = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...a) { n++; return real.apply(this, a); };
    await new Promise((r) => setTimeout(r, 1000));
    CanvasRenderingContext2D.prototype.clearRect = real;
    return n;
  });
  await page.mouse.click(...(await spot(page, 'mage', 0.47, 0.6)));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(root).toHaveAttribute('data-effect', /.+/);
  await expect(root).toHaveAttribute('data-pace', 'quiet', { timeout: 12000 });
  await expect(root).not.toHaveAttribute('data-effect', /.+/);
  const slow = await frames();
  expect(slow).toBeGreaterThan(4); // it still snows
  expect(slow).toBeLessThan(32);

  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(root).not.toHaveAttribute('data-pace', /.+/);

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(root).toHaveAttribute('data-pace', 'quiet', { timeout: 12000 });
  await page.mouse.click(...(await spot(page, 'tabby', 0.45, 0.4)));
  await expect(root).toHaveAttribute('data-tabby', 'hop');
  await expect(root).not.toHaveAttribute('data-pace', /.+/);
});
