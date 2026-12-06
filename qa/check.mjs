import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import axe from 'axe-core';
import { preview } from './preview.mjs';

const sites = ['construction', 'coffee', 'fitness', 'it', 'interior'];
const widths = [320, 390, 768, 1024, 1440];
const scenarios = {
  async construction(page, skipsLinksOnTab = false) {
    const skip = page.locator('.skip-link');
    // The Windows WebKit build omits links from its default Tab sequence.
    if (skipsLinksOnTab) await skip.focus();
    else await page.keyboard.press('Tab');
    assert.ok(await skip.evaluate((link) => document.activeElement === link && link.getBoundingClientRect().top >= 0));
    await page.locator('.hero a[href="#estimate"]').click();
    assert.ok(new URL(page.url()).hash === '#estimate');
    const area = page.locator('#area');
    const submit = page.locator('#estimate-form button[type=submit]');
    await page.locator('#work-kind').focus();
    await page.keyboard.press('Tab');
    assert.ok(await area.evaluate((input) => {
      const { top, bottom } = input.getBoundingClientRect();
      return document.activeElement === input && top >= 0 && bottom <= innerHeight;
    }));
    await submit.click();
    assert.ok(await page.locator('#area-error').isVisible());
    await area.fill('0');
    await submit.click();
    assert.ok(await page.locator('#area-error').isVisible());
    await area.fill('54,5');
    await submit.click();
    const result = () => page.locator('#estimate-price').innerText();
    assert.match((await result()).replace(/\s/g, ''), /299750[–—-]463250₽/);
    await page.locator('#work-kind').selectOption('full');
    await submit.click();
    assert.doesNotMatch((await result()).replace(/\s/g, ''), /299750/);
    return '#estimate';
  },
  async coffee(page) {
    await page.locator('a.button[href="#menu"]').click();
    assert.equal(new URL(page.url()).hash, '#menu');
    await page.locator('#category-classic').focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('#category-filter').isChecked());
    assert.ok(await page.locator('#menu-filter').isVisible());
    assert.ok(await page.locator('#category-filter + span').evaluate((label) => getComputedStyle(label).outlineStyle !== 'none'));
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('#category-bakery').isChecked());
    assert.match(await page.locator('#menu-bakery').innerText(), /Круассан/i);
    return '#menu';
  },
  async fitness(page) {
    assert.ok(await page.locator('.format-row').evaluateAll((rows) => rows.every((row) => {
      const title = row.querySelector('dt');
      const text = document.createRange();
      text.selectNodeContents(title);
      const contents = text.getBoundingClientRect();
      const description = row.querySelector('dd').getBoundingClientRect();
      return contents.bottom <= description.top + 1 || contents.right <= description.left + 1;
    })));
    await page.locator('.button[href="#schedule"]').click();
    assert.equal(new URL(page.url()).hash, '#schedule');
    await page.locator('#day-mon').focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('#day-tue').isChecked());
    assert.ok(await page.locator('label[for="day-tue"]').evaluate((label) => getComputedStyle(label).outlineStyle !== 'none'));
    await page.locator('#classes-tue summary').filter({ hasText: 'Интервалы' }).click();
    assert.match(await page.locator('#classes-tue').innerText(), /45 минут\s*·\s*Средний уровень/);
    return '#schedule';
  },
  async it(page) {
    await page.locator('.button[href="#demo"]').click();
    assert.equal(new URL(page.url()).hash, '#demo');
    await page.locator('#normal').focus();
    await page.keyboard.press('ArrowRight');
    assert.match(await page.locator('#status').innerText(), /Сбой/);
    assert.ok(await page.locator('#incident + span').evaluate((label) => getComputedStyle(label).outlineStyle !== 'none'));
    assert.match(await page.locator('#latency').innerText(), /1 420/);
    assert.match(await page.locator('#diagnosis').innerText(), /запросы к базе данных/);
    assert.match(await page.locator('#chart').getAttribute('aria-label'), /растёт/);
    await page.keyboard.press('ArrowLeft');
    assert.match(await page.locator('#status').innerText(), /В норме/);
    await page.keyboard.press('ArrowRight');
    return '#demo';
  },
  async interior(page) {
    await page.locator('.hero a[href="#projects"]').click();
    assert.equal(new URL(page.url()).hash, '#projects');
    const firstPlan = page.locator('#oak-plan summary');
    await firstPlan.focus();
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('#oak-plan .plan').isVisible());
    assert.match(await page.locator('#oak-plan .materials').innerText(), /Дуб/);
    await page.keyboard.press('Enter');
    assert.ok(!(await page.locator('#oak-plan .plan').isVisible()));
    await page.locator('#stone-plan summary').click();
    assert.match(await page.locator('#stone-plan .plan').innerText(), /Кабинет/);
    return '#projects';
  },
};

async function checkPage(page, url, tag) {
  const problems = [];
  const pageError = (error) => problems.push(error.message);
  const badResponse = (response) => {
    if (response.status() >= 400) problems.push(response.status() + ' ' + response.url());
  };
  const failedRequest = (request) => {
    const reason = request.failure()?.errorText;
    // Navigating to the next demo can cancel the previous page's favicon request.
    if (reason === 'net::ERR_ABORTED' || reason === 'NS_BINDING_ABORTED') return;
    problems.push('Failed request ' + request.url() + ': ' + reason);
  };
  page.on('pageerror', pageError);
  page.on('response', badResponse);
  page.on('requestfailed', failedRequest);
  try {
    assert.ok((await page.goto(url)).ok(), tag);
    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      const images = [...document.images];
      await Promise.allSettled(images.map((image) => {
        image.loading = 'eager';
        return image.decode();
      }));
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        brokenImages: images.filter((image) => !image.naturalWidth).map((image) => image.src),
        missingTargets: [...document.querySelectorAll('a[href^="#"]')].map((link) => link.hash.slice(1))
          .filter((id) => !id || !document.getElementById(decodeURIComponent(id))),
        headings: document.querySelectorAll('h1').length,
      };
    });
    assert.equal(state.headings, 1, tag + ' h1');
    assert.ok(state.overflow <= 1, tag + ' overflow ' + state.overflow);
    assert.deepEqual(state.brokenImages, [], tag + ' broken images');
    assert.deepEqual(state.missingTargets, [], tag + ' broken anchors');
    assert.deepEqual(problems, [], tag + ' resource failures');
  } finally {
    page.off('pageerror', pageError);
    page.off('response', badResponse);
    page.off('requestfailed', failedRequest);
  }
}

async function audit(page, tag) {
  await page.evaluate(axe.source);
  const { violations } = await page.evaluate(() => window.axe.run({
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  }));
  assert.deepEqual(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]), [], tag);
}

async function capture(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const output = fileURLToPath(new URL('../.qa-output/', import.meta.url));
  await mkdir(output, { recursive: true });
  for (const site of sites) {
    const folder = output + site + '/';
    await mkdir(folder, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await checkPage(page, url + site + '/', site);
    await page.screenshot({ path: folder + 'desktop.png', fullPage: true });
    await page.screenshot({ path: folder + 'hero.png' });
    const target = await scenarios[site](page);
    if (site === 'it') {
      await page.locator(target).screenshot({ path: folder + 'scenario.png' });
    } else {
      const section = site === 'interior' ? page.locator('.project.reverse') : page.locator(target);
      await section.screenshot({ path: folder + 'scenario.png' });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await checkPage(page, url + site + '/', site + ' mobile');
    await page.screenshot({ path: folder + 'mobile.png' });
    await page.screenshot({ path: folder + 'mobile-full.png', fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkPage(page, url, 'portfolio');
  await page.screenshot({ path: output + 'portfolio.png', fullPage: true });
  await page.close();
}

async function verifyBrowser(browserType, url) {
  const browser = await browserType.launch();
  try {
    if (process.argv.includes('--screenshots')) {
      await capture(browser, url);
      return;
    }
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
      for (const path of ['', ...sites.map((site) => site + '/')]) {
        await checkPage(page, url + path, browserType.name() + ' ' + width + ' ' + path);
        if (width === 390 && browserType === chromium) await audit(page, path || 'portfolio');
      }
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const site of sites) {
        await page.goto(url + site + '/');
        await scenarios[site](page, browserType === webkit);
      }
    }
    await page.goto(url);
    for (const site of sites) {
      await page.locator('a[href="' + site + '/"]').click();
      assert.equal(page.url(), url + site + '/');
      await page.goBack();
    }
    console.log(browserType.name() + ': 30 проверок страниц и 10 интерактивных сценариев');
  } finally {
    await browser.close();
  }
}

const { server, url } = await preview();
try {
  for (const browserType of process.argv.includes('--screenshots') ? [chromium] : [chromium, firefox, webkit]) {
    await verifyBrowser(browserType, url);
  }
} finally {
  server.close();
}
