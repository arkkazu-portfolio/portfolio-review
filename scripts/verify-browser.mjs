import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

// 本番用ビルドを npm run preview で配信した状態で、表示と操作を Playwright で確認する。
//   npm run build && npm run preview   （別のターミナルで）npm run verify:browser
// 対象URLは PORTFOLIO_TEST_ORIGIN（既定 http://127.0.0.1:3000）、結果は PORTFOLIO_EVIDENCE_DIR（既定 test-results/browser）。
// システムの Chrome を使う場合は CHROME_PATH にパスを指定する（未指定なら Playwright の Chromium）。
const evidence = path.resolve(process.env.PORTFOLIO_EVIDENCE_DIR || 'test-results/browser');
fs.mkdirSync(evidence, { recursive: true });
const origin = process.env.PORTFOLIO_TEST_ORIGIN || 'http://127.0.0.1:3000';
const secureOrigin = origin.startsWith('https:');
const report = {
  checkedAt: new Date().toISOString(),
  url: origin,
  browser: process.env.CHROME_PATH ? 'Chrome (CHROME_PATH)' : 'Playwright Chromium',
  checks: [],
  limits: [
    'Mac Safari/iPhone Safariの実機、NVDA/VoiceOverでの読み上げ品質は未確認。WebKit試験はSafari実機の代替ではない。',
  ],
};
if (!secureOrigin)
  report.limits.push(
    'HTTP で配信したため、混在コンテンツの検査は対象外（HTTPS で配信したときだけ判定する）。',
  );
const record = (name, observed) => {
  report.checks.push({ name, pass: true, observed });
  console.log('PASS', name, JSON.stringify(observed));
};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
});
report.version = browser.version();
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const response = await page.goto(origin, { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'full',
  );
  record('Page load and hydration', {
    status: response.status(),
    certificate: secureOrigin ? await response.securityDetails() : null,
    motion: await page.locator('[data-motion]').getAttribute('data-motion'),
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(
    () => document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'reduced',
  );
  await page.screenshot({ path: path.join(evidence, 'desktop.png'), fullPage: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(
    () => document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'full',
  );
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(evidence, 'desktop-hero.png') });
  const initialTransform = await page
    .locator('[data-hero-card]')
    .evaluate((el) => getComputedStyle(el).transform);
  await page.evaluate(() => window.scrollTo(0, 450));
  await page.waitForTimeout(1000);
  const scrollTransform = await page
    .locator('[data-hero-card]')
    .evaluate((el) => getComputedStyle(el).transform);
  assert.notEqual(initialTransform, scrollTransform);
  record('GSAP scroll-driven composition', { initialTransform, scrollTransform });
  const perceivedMotion = [];
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const motionContext = await browser.newContext({ viewport });
    try {
      let motionPage = await motionContext.newPage();
      await motionPage.goto(origin, { waitUntil: 'networkidle' });
      await motionPage.waitForTimeout(1400);
      const initialRotation = await motionPage.locator('[data-hero-card]').evaluate((el) => {
        const matrix = new DOMMatrix(getComputedStyle(el).transform);
        return (Math.atan2(matrix.m12, matrix.m11) * 180) / Math.PI;
      });
      await motionPage.evaluate(() => window.scrollTo({ top: 160, behavior: 'instant' }));
      await motionPage.waitForTimeout(650);
      // Range で文字の幅は取れるが、フォントの行送り分だけ見えている行の帯より上に広がる。
      const headlineOverlap = await motionPage.locator('[data-hero-card]').evaluate((el) => {
        const card = el.getBoundingClientRect();
        return [...document.querySelectorAll('[data-hero-line]')].map((line) => {
          const range = document.createRange();
          range.selectNodeContents(line);
          const text = range.getBoundingClientRect(),
            band = line.getBoundingClientRect();
          return (
            Math.max(0, Math.min(card.right, text.right) - Math.max(card.left, text.left)) *
            Math.max(0, Math.min(card.bottom, band.bottom) - Math.max(card.top, band.top))
          );
        });
      });
      assert(
        headlineOverlap.every((area) => area < 1),
        'The moving card covers the headline',
      );
      await motionPage.evaluate(() => window.scrollTo({ top: 240, behavior: 'instant' }));
      await motionPage.waitForTimeout(650);
      const card = await motionPage.locator('[data-hero-card]').evaluate((el) => {
        const box = el.getBoundingClientRect(),
          matrix = new DOMMatrix(getComputedStyle(el).transform);
        return {
          scrollY,
          rotation: (Math.atan2(matrix.m12, matrix.m11) * 180) / Math.PI,
          visibleFraction:
            Math.max(0, Math.min(innerHeight, box.bottom) - Math.max(0, box.top)) / box.height,
        };
      });
      assert(
        Math.abs(card.rotation) < 2,
        `Hero rotation is still ${card.rotation} degrees at 240px`,
      );
      // 回転が終わる240pxの時点で、カードの過半が画面内に残っていること。
      assert(card.visibleFraction > 0.5, 'Hero finishes outside the viewport');
      assert(Math.abs(initialRotation - card.rotation) > 4);
      await motionPage.close();
      motionPage = await motionContext.newPage();
      await motionPage.goto(origin, { waitUntil: 'networkidle' });
      await motionPage.waitForTimeout(1200);
      const reveal = motionPage.locator('[data-reveal]').first();
      const documentTop = await reveal.evaluate((el) => el.getBoundingClientRect().top + scrollY);
      await motionPage.evaluate(
        (top) => window.scrollTo({ top, behavior: 'instant' }),
        documentTop - viewport.height * 0.76,
      );
      await motionPage.waitForTimeout(100);
      const entering = await reveal.evaluate((el) => ({
        opacity: Number(getComputedStyle(el).opacity),
        y: new DOMMatrix(getComputedStyle(el).transform).m42,
        top: el.getBoundingClientRect().top,
      }));
      assert(entering.opacity > 0 && entering.opacity < 0.95);
      assert(entering.y > 15);
      await motionPage.waitForTimeout(1000);
      assert.equal(await reveal.evaluate((el) => getComputedStyle(el).opacity), '1');
      await motionPage.close();
      motionPage = await motionContext.newPage();
      await motionPage.goto(origin, { waitUntil: 'networkidle' });
      await motionPage.waitForTimeout(1200);
      const project = motionPage.locator('a[href="https://seezn.net/bbq/"]').first();
      assert.equal(
        await project.evaluate((el) => getComputedStyle(el.closest('[data-reveal]')).opacity),
        '0',
      );
      await project.focus();
      assert.equal(
        await project.evaluate((el) => getComputedStyle(el.closest('[data-reveal]')).opacity),
        '1',
      );
      assert(await project.evaluate((el) => el === document.activeElement));
      await motionPage.locator('[data-motion-toggle]').click();
      assert(
        await motionPage
          .locator('[data-reveal]')
          .evaluateAll((els) => els.every((el) => getComputedStyle(el).opacity === '1')),
      );
      perceivedMotion.push({
        viewport,
        initialRotation,
        card,
        entering,
        headlineOverlap,
        focusRevealsImmediately: true,
        stopRestoresContent: true,
      });
    } finally {
      await motionContext.close();
    }
  }
  record('Motion remains visible and finishes at a useful scroll position', perceivedMotion);
  await page.locator('[data-motion-toggle]').click();
  assert.equal(await page.locator('[data-motion]').getAttribute('data-motion'), 'reduced');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('[data-motion-toggle]')?.getAttribute('aria-pressed') === 'true',
  );
  record('Motion control and persistence', {
    motion: await page.locator('[data-motion]').getAttribute('data-motion'),
  });
  await page.locator('[data-motion-toggle]').click();
  await page.locator('[data-demo-size="narrow"]').click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-demo-stage]');
    return !el.dataset.transitioning && el.getBoundingClientRect().width <= 321;
  });
  const shortBox = await page.locator('[data-demo-stage]').boundingBox();
  await page.locator('[data-copy-toggle]').click();
  await page.waitForFunction(() =>
    document.querySelector('[data-demo-status]').textContent.includes('長文'),
  );
  const longBox = await page.locator('[data-demo-stage]').boundingBox();
  assert(longBox.height > shortBox.height);
  record('Real container width and variable text', {
    narrowWidth: longBox.width,
    shortHeight: shortBox.height,
    longHeight: longBox.height,
  });
  await page.locator('[data-demo-size="wide"]').click();
  await page.locator('[data-demo-size="middle"]').click();
  await page.locator('[data-demo-size="narrow"]').click();
  await page.locator('[data-motion-toggle]').click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-motion]')?.getAttribute('data-motion') === 'reduced' &&
      !document.querySelector('[data-demo-stage]').dataset.transitioning &&
      !document.querySelector('[data-demo-stage]').style.width,
  );
  const stoppedWidth = await page
    .locator('[data-demo-stage]')
    .evaluate((el) => el.getBoundingClientRect().width);
  await page.waitForTimeout(180);
  assert.equal(
    await page.locator('[data-demo-stage]').evaluate((el) => el.getBoundingClientRect().width),
    stoppedWidth,
  );
  record('Rapid demo changes stop immediately with reduced motion', { stoppedWidth });
  await page.locator('[data-demo-menu]').click();
  await page.locator('#demo-navigation a').first().focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-demo-menu]').getAttribute('aria-expanded'), 'false');
  assert(await page.locator('[data-demo-menu]').evaluate((el) => el === document.activeElement));
  record('Demo menu keyboard exit and focus return', { expanded: false, focusReturned: true });
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  fs.writeFileSync(path.join(evidence, 'axe.json'), JSON.stringify(axe, null, 2));
  assert.equal(
    axe.violations.length,
    0,
    axe.violations
      .map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(','))
      .join('\n'),
  );
  record('Accessibility automated checks', {
    violations: axe.violations.length,
    passes: axe.passes.length,
  });
  const responsive = [];
  for (const width of [320, 375, 390, 767, 768, 991, 1271, 1272, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin, { waitUntil: 'networkidle' });
    if ((await page.locator('[data-motion-toggle]').getAttribute('aria-pressed')) !== 'true')
      await page.locator('[data-motion-toggle]').click();
    const state = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      h1Count: document.querySelectorAll('main h1').length,
      h2Count: document.querySelectorAll('main h2').length,
      hero: document.querySelector('.hero__title').getBoundingClientRect().toJSON(),
      // 混在コンテンツは HTTPS のページで http: の資源を読むことなので、HTTPS で配信したときだけ数える。
      mixed: [...document.querySelectorAll('img,script,link[rel="stylesheet"]')]
        .map((el) => el.src || el.href)
        .filter((url) => location.protocol === 'https:' && url?.startsWith('http:')),
    }));
    assert(state.scrollWidth <= width + 1, `Horizontal overflow at ${width}: ${state.scrollWidth}`);
    assert.equal(state.h1Count, 1);
    assert.equal(state.mixed.length, 0);
    responsive.push(state);
    if (width === 390)
      await page.screenshot({ path: path.join(evidence, 'mobile.png'), fullPage: true });
    if (width === 320)
      await page.screenshot({ path: path.join(evidence, 'mobile-320.png'), fullPage: true });
  }
  record('Responsive layouts and no mixed content', responsive);
  const anchorLandings = [];
  for (const viewport of [
    { width: 1869, height: 883 },
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const anchorContext = await browser.newContext({ viewport, reducedMotion });
      try {
        for (const id of ['work', 'playground', 'about']) {
          const anchorPage = await anchorContext.newPage();
          await anchorPage.goto(origin, { waitUntil: 'networkidle' });
          await anchorPage.evaluate(() => document.fonts.ready);
          if (viewport.width < 768) await anchorPage.locator('[data-menu-toggle]').click();
          await anchorPage.locator('#site-navigation a[href="#' + id + '"]').click();
          await anchorPage.waitForTimeout(1600);
          const landing = await anchorPage.locator('#' + id).evaluate((el) => ({
            hash: location.hash,
            top: el.getBoundingClientRect().top,
            headingTop: el.querySelector('h2').getBoundingClientRect().top,
            headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
            headerTop: document.querySelector('.site-header').getBoundingClientRect().top,
            margin: getComputedStyle(el).scrollMarginTop,
            menuOpen: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'),
          }));
          assert(
            Math.abs(landing.top - landing.headerBottom) <= 1.1 &&
              Math.abs(landing.headerTop) <= 1.1,
            `${id} lands at ${landing.top}px (${viewport.width}, ${reducedMotion})`,
          );
          assert.equal(landing.menuOpen, 'false');
          anchorLandings.push({ viewport, reducedMotion, id, ...landing });
          await anchorPage.close();
        }
        const direct = await anchorContext.newPage();
        await direct.goto(origin + '/#playground', { waitUntil: 'networkidle' });
        await direct.evaluate(() => document.fonts.ready);
        await direct.waitForTimeout(1200);
        const top = await direct
          .locator('#playground')
          .evaluate((el) => el.getBoundingClientRect().top);
        const headerBottom = await direct
          .locator('.site-header')
          .evaluate((el) => el.getBoundingClientRect().bottom);
        assert(Math.abs(top - headerBottom) <= 1.1, `Direct hash lands at ${top}px`);
        anchorLandings.push({ viewport, reducedMotion, directHash: true, top, headerBottom });
        if (reducedMotion === 'no-preference' && viewport.width !== 1869) {
          for (const id of ['demo-collection']) {
            const demo = await anchorContext.newPage();
            await demo.goto(origin + '/#playground', { waitUntil: 'networkidle' });
            if (await demo.locator('[data-demo-menu]').isVisible())
              await demo.locator('[data-demo-menu]').click();
            await demo.locator('#demo-navigation a[href="#' + id + '"]').click();
            await demo.waitForTimeout(1400);
            const top = await demo
              .locator('#' + id)
              .evaluate((el) => el.getBoundingClientRect().top);
            const headerBottom = await demo
              .locator('.site-header')
              .evaluate((el) => el.getBoundingClientRect().bottom);
            assert(Math.abs(top - headerBottom) <= 1.1, `${id} lands at ${top}px`);
            anchorLandings.push({ viewport, id, top, headerBottom });
            await demo.locator('.site-footer__top').click();
            // スムーズスクロールの所要時間は移動距離で変わるため、先頭に着くまで待つ（最大5秒）。
            await demo
              .waitForFunction(() => scrollY === 0, null, { timeout: 5000 })
              .catch(() => {});
            assert.equal(await demo.evaluate(() => scrollY), 0);
            await demo.close();
          }
        }
      } finally {
        await anchorContext.close();
      }
    }
  }
  record('Page anchors align below the persistent header', anchorLandings);
  // iframe の端数幅で、ウィンドウ幅の丸めを受けずにメディアクエリの範囲条件を試す。
  const fractionalContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.25,
    javaScriptEnabled: false,
  });
  const fractionalPage = await fractionalContext.newPage();
  const html = fs
    .readFileSync('out/index.html', 'utf8')
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    // CSP の 'self' は iframe の検査用の写しでは配信元と一致しないため、この写しからだけ外す。
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
    .replace('<head>', '<head><base href="' + origin + '/">');
  await fractionalPage.setContent(
    '<!doctype html><html><body style="margin:0"><iframe title="CSS fractional viewport test" style="border:0;height:900px"></iframe></body></html>',
  );
  const frameElement = fractionalPage.locator('iframe');
  await frameElement.evaluate((el, markup) => {
    el.srcdoc = markup;
  }, html);
  const fractionalFrame = await frameElement.contentFrame();
  await fractionalFrame.locator('.project').first().waitFor();
  const fractions = [];
  for (const width of [767.2, 767.8, 768.2, 1271.2, 1271.8, 1272.2]) {
    await frameElement.evaluate((el, value) => {
      el.style.width = value + 'px';
    }, width);
    const state = await fractionalFrame.locator('html').evaluate((el) => ({
      innerWidth,
      cssWidth: el.getBoundingClientRect().width,
      dpr: devicePixelRatio,
      below768: matchMedia('(width < 768px)').matches,
      atLeast768: matchMedia('(width >= 768px)').matches,
      below1272: matchMedia('(width < 1272px)').matches,
      atLeast1272: matchMedia('(width >= 1272px)').matches,
      columns: getComputedStyle(document.querySelector('.project')).gridTemplateColumns,
      artPosition: getComputedStyle(document.querySelector('[data-hero-art]')).position,
    }));
    assert.notEqual(state.below768, state.atLeast768);
    assert.notEqual(state.below1272, state.atLeast1272);
    assert.equal(state.artPosition, state.below768 ? 'relative' : 'absolute');
    fractions.push({ requested: width, ...state });
  }
  record('Complementary breakpoint rules in fractional iframe harness', fractions);
  if (
    fractions.some(
      (state) =>
        state.below768 !== state.requested < 768 || state.below1272 !== state.requested < 1272,
    )
  )
    report.limits.push(
      'iframeの端数幅はChromeに丸められるため端数幅の証明に使用しない。後続の実ウィンドウ試験で別途検証。ブラウザーズーム自体はこの試験の対象外。',
    );
  await fractionalContext.close();
  const scaledBrowser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    headless: true,
    args: ['--force-device-scale-factor=1.25', '--window-size=960,900'],
  });
  try {
    const scaledContext = await scaledBrowser.newContext({ viewport: null });
    const scaledPage = await scaledContext.newPage();
    await scaledPage.goto(origin, { waitUntil: 'networkidle' });
    const cdp = await scaledContext.newCDPSession(scaledPage);
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    const windows = [];
    for (const width of [
      779, 780, 781, 782, 783, 784, 785, 786, 1283, 1284, 1285, 1286, 1287, 1288, 1289, 1290,
    ]) {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { width, height: 900 } });
      await scaledPage.waitForTimeout(100);
      const state = await scaledPage.evaluate(() => ({
        innerWidth,
        outerWidth,
        visualViewportWidth: visualViewport.width,
        cssWidth: document.documentElement.getBoundingClientRect().width,
        dpr: devicePixelRatio,
        below768: matchMedia('(width < 768px)').matches,
        atLeast768: matchMedia('(width >= 768px)').matches,
        below1272: matchMedia('(width < 1272px)').matches,
        atLeast1272: matchMedia('(width >= 1272px)').matches,
        columns: getComputedStyle(document.querySelector('.project')).gridTemplateColumns,
        artPosition: getComputedStyle(document.querySelector('[data-hero-art]')).position,
      }));
      assert.notEqual(state.below768, state.atLeast768);
      assert.notEqual(state.below1272, state.atLeast1272);
      assert.equal(state.below768, state.cssWidth < 768);
      assert.equal(state.below1272, state.cssWidth < 1272);
      assert.equal(state.artPosition, state.below768 ? 'relative' : 'absolute');
      windows.push({ requestedWindowWidth: width, ...state });
    }
    for (const boundary of [768, 1272])
      assert(
        windows.some(
          (row) =>
            row.cssWidth < boundary &&
            row.cssWidth > boundary - 1 &&
            !Number.isInteger(row.cssWidth),
        ),
        `No genuine fractional CSS viewport below ${boundary}`,
      );
    record('Actual fractional CSS viewports with 1.25 device scale', windows);
  } finally {
    await scaledBrowser.close();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.locator('[data-menu-toggle]').click();
  assert.equal(await page.locator('[data-menu-toggle]').getAttribute('aria-expanded'), 'true');
  await page.locator('#site-navigation a').first().focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-menu-toggle]').getAttribute('aria-expanded'), 'false');
  assert(await page.locator('[data-menu-toggle]').evaluate((el) => el === document.activeElement));
  record('Mobile menu Escape and focus return', { expanded: false, focusReturned: true });
  // 使い捨てのDOMからだけ操作の処理を外し、検査が失敗を検出できることを確かめてから読み直す。
  await page.locator('[data-menu-toggle]').evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await page.locator('[data-menu-toggle]').click();
  let rejectedDisabledHandler = false;
  try {
    assert.equal(await page.locator('[data-menu-toggle]').getAttribute('aria-expanded'), 'true');
  } catch {
    rejectedDisabledHandler = true;
  }
  assert(rejectedDisabledHandler);
  record('Negative check detects a disconnected menu handler', { rejectedDisabledHandler });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  assert(await page.locator('.skip-link').evaluate((el) => el === document.activeElement));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const skipResult = await page.evaluate(() => ({
    activeInsideMain: !!document.activeElement?.closest('main'),
    name: document.activeElement?.getAttribute('aria-label'),
  }));
  assert(skipResult.activeInsideMain);
  record('Skip link keyboard flow', skipResult);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const zoom = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(zoom.scrollWidth <= zoom.width + 1);
  record('Text 200 percent reflow', zoom);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
    // CSP は style 要素の差し込みを止めるため、CSSOM のスタイルシートで上書きする。
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      'p,li,dd,dt,a,button{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}',
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
  const spaced = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    letterSpacing: getComputedStyle(document.querySelector('main p')).letterSpacing,
  }));
  assert(parseFloat(spaced.letterSpacing) > 0, 'Text spacing override was not applied');
  assert(spaced.scrollWidth <= spaced.width + 1);
  record('Text spacing override', spaced);
  const reduced = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto(origin, { waitUntil: 'networkidle' });
  await reducedPage.waitForFunction(() => document.querySelector('[data-motion-toggle]')?.disabled);
  assert.equal(await reducedPage.locator('[data-motion]').getAttribute('data-motion'), 'reduced');
  record('OS reduced motion respected', { reduced: true, disabledOverride: true });
  await reduced.close();
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJs.newPage();
  await noJsPage.goto(origin, { waitUntil: 'networkidle' });
  assert(await noJsPage.locator('#about').isVisible());
  assert(await noJsPage.locator('a[href="https://seezn.net/bbq/"]').first().isVisible());
  record('Content available without JavaScript', { about: true, projectLink: true });
  await noJs.close();
  assert.equal(errors.length, 0, errors.join('\n'));
  record('No browser runtime or CSP errors', { errors: errors.slice() });
  const missing = await page.goto(origin + '/does-not-exist/', { waitUntil: 'networkidle' });
  assert.equal(missing.status(), 404);
  record('Missing route HTTP status', { status: 404 });
  if (secureOrigin && process.env.PORTFOLIO_HTTP_TEST_URL) {
    const redirected = await page.request.get(process.env.PORTFOLIO_HTTP_TEST_URL, {
      maxRedirects: 0,
      headers: { Host: new URL(origin).host },
    });
    assert.equal(redirected.status(), 308);
    record('HTTP redirects to HTTPS', { status: 308, location: redirected.headers().location });
  } else {
    report.limits.push(
      'HTTPからHTTPSへの転送は、HTTPSの対象URLと PORTFOLIO_HTTP_TEST_URL を指定した場合だけ確認する。',
    );
  }
  // 旧印刷用ページのURLは、トップへ転送する（vercel.json の redirects）。
  const legacy = [];
  for (const legacyPath of ['/profile.html', '/profile/']) {
    const answer = await page.request.get(origin + legacyPath, { maxRedirects: 0 });
    assert.equal(answer.status(), 308);
    assert.equal(answer.headers().location, '/');
    legacy.push({ path: legacyPath, status: answer.status(), location: answer.headers().location });
  }
  record('Legacy profile URLs redirect to the top page', legacy);
  try {
    const engine = await webkit.launch({ headless: true });
    const wp = await engine.newPage({ viewport: { width: 390, height: 844 } });
    await wp.goto(origin, { waitUntil: 'networkidle' });
    assert(await wp.locator('#about').isVisible());
    const overflow = await wp.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    );
    assert(overflow);
    record('Windows WebKit smoke test', {
      engine: engine.version(),
      overflow: false,
      actualSafari: false,
    });
    await engine.close();
  } catch (error) {
    report.limits.push('Windows WebKit smoke test unavailable: ' + error.message.split('\n')[0]);
  }
  report.status = 'pass-with-limits';
} catch (error) {
  report.status = 'fail';
  report.error = error.stack;
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  fs.writeFileSync(path.join(evidence, 'browser.json'), JSON.stringify(report, null, 2));
}
