const { test, expect } = require('@playwright/test');

const baseURL = process.env.SITE_BASE_URL || 'http://127.0.0.1:4173';

for (const path of ['/pt/mapa-populacao.html', '/en/population-map.html']) {
  test(`Map controls stay clickable: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(baseURL + path);
    await expect(page.locator('.pin:visible')).toHaveCount(16);
    const nav = await page.locator('body > nav').boundingBox();
    const lang = await page.locator('.lang-switcher').boundingBox();
    expect(lang.y + lang.height).toBeLessThanOrEqual(nav.y + nav.height);
    const label = await page.locator('.pin-label').boundingBox();
    const pin = await page.locator('.pin[aria-label="Oliveira do Douro"]').boundingBox();
    expect(pin.y + pin.height <= label.y || pin.y >= label.y + label.height ||
      pin.x + pin.width <= label.x || pin.x >= label.x + label.width).toBe(true);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const buttons = page.locator('.layers button');
      const caption = page.locator('figcaption');
      const camera = page.locator('[data-action=camera]');
      await camera.click();
      await page.locator('#rotation').press('PageUp');
      await expect(page.locator('#rotation')).toHaveValue('36');
      await expect.poll(() => page.evaluate(() => {
        const pins = [...document.querySelectorAll('.pin:not([hidden])')];
        const controls = [...document.querySelectorAll('#camera,.controls,.pin-label,.layers')];
        return pins.length === 16 && pins.every((pin,i) => {
          const a = pin.getBoundingClientRect();
          return [...pins.slice(i+1), ...controls].every(other => {
            const b = other.getBoundingClientRect();
            return a.right<=b.left || a.left>=b.right || a.bottom<=b.top || a.top>=b.bottom;
          });
        });
      })).toBe(true);
      await page.locator('.pin[aria-label=Lomba]').click();
      await expect(page.locator('#facility')).toHaveValue('Lomba');
      await page.locator('[data-action=reset]').click();
      await camera.click();
      for (const index of [1, 0, 1]) {
        await buttons.nth(index).click();
        await expect(buttons.nth(index)).toHaveAttribute('aria-pressed', 'true');
        await expect(buttons.nth(1-index)).toHaveAttribute('aria-pressed', 'false');
        const box = await caption.boundingBox();
        const controls = await page.locator('.layers').boundingBox();
        expect(box.y + box.height <= controls.y || box.y >= controls.y + controls.height).toBe(true);
      }
      await buttons.nth(1).click();
      await expect(caption).toBeHidden();
    }
  });
}

for (const locale of ['pt', 'en']) {
  test(`${locale} secondary navigation focus and news anchor stay visible`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseURL}/${locale}/${locale === 'pt' ? 'sobre' : 'about'}.html`);
    const portrait = page.locator('.profile-heading .profile-photo');
    await expect(portrait).toBeInViewport();
    await expect.poll(() => portrait.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await page.locator('.section-nav a').first().focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.section-nav a').nth(1)).toHaveCSS('outline-color', 'rgb(183, 124, 0)');
    await page.goto(`${baseURL}/${locale}/${locale === 'pt' ? 'noticias' : 'news'}.html#phd-heading`);
    await expect.poll(() => page.evaluate(() => document.querySelector('#phd-heading').getBoundingClientRect().top - document.querySelector('body > nav').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  });
}

for (const locale of ['pt', 'en']) {
  test(`${locale} tablet menu and touch-friendly dialog controls`, async ({ page }) => {
    await page.setViewportSize({ width: 981, height: 780 });
    await page.goto(`${baseURL}/${locale}/${locale === 'pt' ? 'projetos' : 'projects'}.html`);
    await expect(page.locator('#navigation-toggle')).toBeVisible();
    const nav = await page.locator('body > nav').boundingBox();
    expect(nav.height).toBeLessThanOrEqual(64);
    await page.setViewportSize({ width: 320, height: 780 });
    await page.locator('[data-project="hospital"]').click();
    // The dialog scales during entry; measure its settled, usable touch target.
    await expect.poll(async () => (await page.locator('#close').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect.poll(async () => (await page.locator('#close').boundingBox()).width).toBeGreaterThanOrEqual(44);
    await page.locator('#close').press('Escape');
    await expect(page.locator('[data-project="hospital"]')).toBeFocused();
    await page.goto(`${baseURL}/${locale}/${locale === 'pt' ? 'formacao-palestras' : 'speaking-training'}.html`);
    await page.locator('[data-participate]').first().click();
    await expect.poll(async () => (await page.locator('#close-dialog').boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect.poll(async () => (await page.locator('#close-dialog').boundingBox()).width).toBeGreaterThanOrEqual(44);
  });
}

for (const locale of ['pt', 'en']) {
  test(`${locale} compact navigation and direct email contact`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 390, height: 844 });
    const route = locale === 'pt' ? '/pt/contacto.html' : '/en/contact.html';
    await page.goto(baseURL + route);
    const toggle = page.locator('#navigation-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#navigation-links')).toBeHidden();
    await expect(page.locator('#theme-toggle')).toBeVisible();
    await expect(page.locator('.lang-switcher')).toBeVisible();
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#navigation-links a').first().focus();
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.direct-contact a.email-action')).toHaveAttribute('href', 'mailto:hugo.filipe.b.monteiro@gmail.com');
    await page.locator('[data-copy-email]').click();
    await expect(page.locator('#email-copy-status')).toHaveText(locale === 'pt' ? 'Email copiado.' : 'Email copied.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hugo.filipe.b.monteiro@gmail.com');
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(toggle).toBeHidden();
    await expect(page.locator('#navigation-links')).toBeVisible();
  });
}

for (const locale of ['pt', 'en']) {
  test(`${locale} news navigation and optional LinkedIn privacy`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseURL}/${locale}/`);
    await expect(page.locator('#navigation-links > a')).toHaveCount(5);
    await page.locator('footer').getByRole('link', { name: locale === 'pt' ? 'Notícias' : 'News', exact: true }).click();
    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('#main')).toContainText('Big Data analysis techniques applied to cancer screening programs');
    await expect(page.locator('iframe')).toHaveCount(0);
    await page.setViewportSize({ width: 1440, height: 950 });
    const widths = await page.locator('.news-post').evaluateAll(posts => posts.map(el => el.getBoundingClientRect().width));
    expect(widths.length).toBeGreaterThanOrEqual(2);
    for (const width of widths) expect(width).toBeLessThanOrEqual(760);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBeFalsy();
    const theme = await page.locator('html').getAttribute('data-theme');
    await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', theme || 'light');
    await page.locator('[data-linkedin-load]').click();
    await expect(page.locator('iframe')).toHaveCount(1);
    await expect(page.locator('iframe')).toHaveAttribute('src', 'https://www.linkedin.com/embed/feed/update/urn:li:activity:7510770567529144320');
    await page.locator('.lang-switcher a').filter({ hasText: locale === 'pt' ? 'EN' : 'PT' }).click();
    await expect(page).toHaveURL(new RegExp(locale === 'pt' ? '/en/news.html' : '/pt/noticias.html'));
    await expect(page.locator('iframe')).toHaveCount(0);
  });
}

const cases = [
  { name: 'PT projects mobile light', path: '/pt/projetos.html', viewport: { width: 797, height: 958 }, theme: 'light', projects: true, locale: 'pt' },
  { name: 'PT projects mobile dark', path: '/pt/projetos.html', viewport: { width: 797, height: 958 }, theme: 'dark', projects: true, locale: 'pt' },
  { name: 'EN projects desktop dark', path: '/en/projects.html', viewport: { width: 1440, height: 950 }, theme: 'dark', projects: true, locale: 'en' },
  { name: 'PT publications mobile', path: '/pt/publicacoes.html', viewport: { width: 797, height: 958 }, theme: 'light', publications: true },
  { name: 'EN homepage mobile', path: '/en/', viewport: { width: 390, height: 844 }, theme: 'light', home: true, locale: 'en' },
  { name: 'PT homepage mobile', path: '/pt/', viewport: { width: 390, height: 844 }, theme: 'light', home: true, locale: 'pt' },
  { name: 'EN speaking desktop', path: '/en/speaking-training.html', viewport: { width: 1280, height: 900 }, theme: 'light', speaking: true },
  { name: '404 desktop', path: '/404.html', viewport: { width: 1024, height: 768 }, theme: 'light' }
];

function luminance([r, g, b]) {
  const values = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

function contrast(foreground, background) {
  const l1 = luminance(foreground);
  const l2 = luminance(background);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

for (const testCase of cases) {
  test(testCase.name, async ({ page }) => {
    const consoleErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('ERR_CERT_AUTHORITY_INVALID')) consoleErrors.push(msg.text());
    });
    page.on('requestfailed', (request) => {
      if (request.url().startsWith(baseURL)) failedRequests.push(`${request.method()} ${request.url()}`);
    });

    await page.setViewportSize(testCase.viewport);
    await page.addInitScript((theme) => {
      localStorage.setItem('theme', theme);
      document.documentElement.setAttribute('data-theme', theme);
    }, testCase.theme);
    await page.goto(`${baseURL}${testCase.path}`, { waitUntil: 'networkidle' });

    await expect(page.locator('#main')).toBeVisible();
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('#theme-toggle')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(overflow).toBeFalsy();

    if (testCase.projects) {
      await expect(page.locator('.gallery')).toBeVisible();
      await expect(page.locator('[data-project]')).toHaveCount(4);
      for (const key of ['hospital', 'webpls', 'mapping', 'pmtool']) {
        await page.locator('[data-project="' + key + '"]').click();
        await expect(page.locator('#project-dialog')).toBeVisible();
        await expect(page.locator('#detail-title')).not.toBeEmpty();
        await expect(page.locator('#detail-image')).toBeVisible();
        await page.locator('#close').press('Escape');
        await expect(page.locator('#project-dialog')).not.toBeVisible();
        await expect(page.locator('[data-project="' + key + '"]')).toBeFocused();
      }
    }

    if (testCase.home) {
      const bodyText = await page.locator('body').innerText();
      if (testCase.locale === 'en') {
        expect(bodyText).toMatch(/Public Health\s+and Digital Health/);
        expect(bodyText).toMatch(/View projects/);
      }
      if (testCase.locale === 'pt') {
        expect(bodyText).toMatch(/Saúde Pública\s+e Saúde Digital/);
        expect(bodyText).toMatch(/Ver projetos/);
      }
      await expect(page.locator('.home-work .activity-row')).toHaveCount(4);
      const gis = testCase.locale === 'pt' ? '/pt/mapa-populacao.html' : '/en/population-map.html';
      await expect(page.locator('.home-work a[href="' + gis + '"]')).toHaveCount(1);
      for (const key of ['hospital','webpls','pmtool']) {
        await expect(page.locator('.home-work a[href$="#project-' + key + '"]')).toHaveCount(1);
      }
      await expect(page.locator('.home-hero__portrait .profile-photo')).toBeVisible();
    }

    if (testCase.speaking) {
      const bodyText = await page.locator('body').innerText();
      expect(bodyText).toMatch(/AI training/);
      expect(bodyText).toMatch(/Price on request/);
      expect(bodyText).not.toMatch(/masterclass|500 participants|2 hours/i);
      await page.locator('[data-participate]').first().click();
      await expect(page.locator('#participation-dialog')).toBeVisible();
      await expect(page.locator('#participation-email')).toHaveAttribute('href', /^mailto:/);
      await page.locator('#close-dialog').press('Escape');
      await expect(page.locator('#participation-dialog')).not.toBeVisible();
    }

    if (testCase.publications) {
      await expect(page.locator('.publication-tools')).toHaveCount(0);
      await expect(page.locator('.publications-list li').first()).toBeVisible();
      expect(await page.locator('.publications-list li').count()).toBeGreaterThanOrEqual(10);
    }

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });
}

for (const locale of ['pt', 'en']) {
  test(`${locale} genealogy personal project remains private and responsive`, async ({ page }) => {
    await page.goto(baseURL + (locale === 'pt' ? '/pt/projetos.html' : '/en/projects.html'));
    const genealogy = page.locator('#project-genealogy');
    const orbit = page.locator('.side-project-list a[href^="https://orbitviva.com/"]');
    await expect(orbit).toHaveCount(1);
    await expect(genealogy.locator('strong')).toHaveText(locale === 'pt' ? 'Genealogia' : 'Genealogy');
    await expect(genealogy.locator('a, button, iframe')).toHaveCount(0);
    await expect(genealogy.locator('small')).toHaveText(locale === 'pt' ? 'Investigação pessoal · dados familiares reservados' : 'Personal research · family data kept private');
    await expect(genealogy.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await genealogy.scrollIntoViewIfNeeded();
      await expect(genealogy).toBeVisible();
      const a = await orbit.boundingBox(), b = await genealogy.boundingBox();
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width + 1);
    }
  });
}
