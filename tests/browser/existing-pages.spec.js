import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const pages = [
  { path: '/', title: 'JT Studio', marker: 'Micropigmentação' },
  { path: '/servicos', title: 'Serviços', marker: 'Seis técnicas.' },
  { path: '/info', title: 'Info & FAQ', marker: 'Perguntas Frequentes' },
  { path: '/galeria', title: 'Galeria', marker: 'Resultados reais' },
  { path: '/contactos', title: 'Contactos', marker: 'Marque a' },
  { path: '/servicos/', title: 'Serviços', marker: 'Seis técnicas.' },
  { path: '/info/', title: 'Info & FAQ', marker: 'Perguntas Frequentes' },
  { path: '/galeria/', title: 'Galeria', marker: 'Resultados reais' },
  { path: '/contactos/', title: 'Contactos', marker: 'Marque a' },
];

test('five existing routes prerender, hydrate with slash variants, and keep navigation working', async ({ page, request }) => {
  const browserErrors = [];
  const interceptedProviders = new Set();
  const requestedExternalHosts = new Set();
  const providerHosts = new Set([
    'consent.cookiebot.com',
    'www.googletagmanager.com',
    'www.google-analytics.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'maps.googleapis.com',
    'www.google.com',
  ]);

  await page.route(/^https:\/\/(?:consent\.cookiebot\.com|www\.googletagmanager\.com|www\.google-analytics\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|maps\.googleapis\.com|www\.google\.com)\//, async (route) => {
    const url = new URL(route.request().url());
    interceptedProviders.add(url.hostname);
    const resourceType = route.request().resourceType();
    const contentType = resourceType === 'stylesheet' ? 'text/css' : resourceType === 'script' ? 'application/javascript' : 'text/html';
    const body = resourceType === 'document' ? '<!doctype html><html><head></head><body></body></html>' : '';
    await route.fulfill({ status: 200, contentType, body });
  });

  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  page.on('request', (requestEvent) => {
    const requestUrl = new URL(requestEvent.url());
    if (requestUrl.origin !== 'http://127.0.0.1:4173') requestedExternalHosts.add(requestUrl.hostname);
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).origin === 'http://127.0.0.1:4173') {
      browserErrors.push(`${response.status()} ${response.url()}`);
    }
  });

  for (const route of pages) {
    const rawResponse = await request.get(route.path);
    expect(rawResponse.ok(), `${route.path} should return a page`).toBeTruthy();
    const prerenderedHtml = await rawResponse.text();
    expect(prerenderedHtml, `${route.path} should include content before JavaScript`).toContain(route.marker);
    const prerenderedCanonical = prerenderedHtml.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    const prerenderedMainClass = prerenderedHtml.match(/<main[^>]*\bclass="([^"]*)"/)?.[1] ?? null;

    await page.goto(route.path);
    await expect(page.locator('main')).toContainText(route.marker);
    const effectivePath = new URL(page.url()).pathname;
    expect(effectivePath).toBe(route.path);
    const canonicalPath = effectivePath.replace(/\/+$/, '') || '/';
    const expectedCanonical = `https://jaquelinetakiutistudio.com${canonicalPath === '/' ? '' : canonicalPath}`;
    expect(prerenderedCanonical).toBe(expectedCanonical);
    await expect(page.locator('head title')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical);
    await expect(page.locator('main')).toHaveAttribute('class', prerenderedMainClass ?? '');
    if (route.title === 'JT Studio') await expect(page).toHaveTitle(/JT Studio/);
    else await expect(page).toHaveTitle(new RegExp(route.title));
  }

  await page.getByRole('link', { name: /Serviços/i }).first().click();
  await expect(page).toHaveURL(/\/servicos$/);
  await expect(page.locator('main')).toContainText('Seis técnicas.');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jaquelinetakiutistudio.com/servicos');
  expect(interceptedProviders.has('consent.cookiebot.com')).toBeTruthy();
  expect(interceptedProviders.has('www.googletagmanager.com')).toBeTruthy();
  expect([...requestedExternalHosts].every((host) => providerHosts.has(host))).toBeTruthy();
  expect([...requestedExternalHosts].every((host) => interceptedProviders.has(host))).toBeTruthy();
  expect(browserErrors).toEqual([]);
});

test('legacy createRoot replaces template metadata without duplicates', async ({ page }) => {
  const legacyHtml = readFileSync(path.join(projectRoot, 'dist/index.html'), 'utf8');
  const browserErrors = [];
  await page.route(/^https:\/\/(?:consent\.cookiebot\.com|www\.googletagmanager\.com|www\.google-analytics\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|maps\.googleapis\.com|www\.google\.com)\//, async (route) => {
    const resourceType = route.request().resourceType();
    const contentType = resourceType === 'stylesheet' ? 'text/css' : resourceType === 'script' ? 'application/javascript' : 'text/html';
    const body = resourceType === 'document' ? '<!doctype html><html><head></head><body></body></html>' : '';
    await route.fulfill({ status: 200, contentType, body });
  });
  await page.route('http://127.0.0.1:4173/', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: legacyHtml }));
  await page.route('http://127.0.0.1:4173/assets/**', (route) => {
    const asset = path.basename(new URL(route.request().url()).pathname);
    return route.fulfill({ path: path.join(projectRoot, 'dist/assets', asset) });
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('main')).toContainText('Micropigmentação');
  await expect(page.locator('head title')).toHaveCount(1);
  await expect(page).toHaveTitle('JT Studio | Micropigmentação & Estética');
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'JT Studio em Setúbal: especialistas em Nanoblading, Micropigmentação Labial, Soft Eyeliner, Tattoo e Remoção a Laser. Avaliação 4.9★ no Google. Agende já.');
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#be185d');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jaquelinetakiutistudio.com');
  const businessSchemas = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) => scripts.flatMap((script) => {
    try {
      const schema = JSON.parse(script.textContent);
      return schema['@type'] === 'BeautySalon' ? [schema] : [];
    } catch {
      return [];
    }
  }));
  expect(businessSchemas).toHaveLength(1);
  expect(businessSchemas[0]).toMatchObject({ name: 'Jaqueline Takiuti Studio', telephone: '+351962149209' });
  await expect(page.locator('#Cookiebot')).toHaveCount(1);
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);
  expect(browserErrors).toEqual([]);
});

test('publishes one consistent studio address and approved map across public pages', async ({ page, request }) => {
  const address = 'Avenida 5 de outubro, 101, 2900-312 Setúbal';
  const mapUrl = 'https://maps.app.goo.gl/ow78yqB8xa1jrT7aA';
  const iframeUrl = 'https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d780.3419506084326!2d-8.8932039!3d38.525289!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xd19432173fbe0a7%3A0x167eb00bf4a5e166!2sTakiuti%20Studio%20-%20Micropigmenta%C3%A7%C3%A3o%20%26%20Tattoo%20Set%C3%BAbal!5e0!3m2!1spt-PT!2spt!4v1796059218945!5m2!1spt-PT!2spt';
  await page.route(/^https:\/\/(?:consent\.cookiebot\.com|www\.googletagmanager\.com|www\.google-analytics\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|maps\.googleapis\.com|www\.google\.com)\//, async (route) => {
    const resourceType = route.request().resourceType();
    const contentType = resourceType === 'stylesheet' ? 'text/css' : resourceType === 'script' ? 'application/javascript' : 'text/html';
    const body = resourceType === 'document' ? '<!doctype html><html><head></head><body></body></html>' : '';
    await route.fulfill({ status: 200, contentType, body });
  });
  const contactResponse = await request.get('/contactos');
  const contactHtml = await contactResponse.text();
  expect(contactHtml).toContain(address);
  expect(contactHtml).toContain(mapUrl);
  expect(contactHtml).toContain(iframeUrl);
  expect(contactHtml).toContain(`Morada: ${address}`);
  expect(contactHtml).toContain(`og:description" content="Contacte o JT Studio em Setúbal. Morada: ${address}`);
  expect(contactHtml).toContain(`twitter:description" content="Contacte o JT Studio em Setúbal. Morada: ${address}`);
  expect(contactHtml).toContain('geo.position" content="38.5254383;-8.8930472');
  expect(contactHtml).toContain('ICBM" content="38.5254383, -8.8930472');
  expect(contactHtml).not.toMatch(/Machadas|2900-466|38\.532176|-8\.898165|0x1ded7669472cf180/u);

  const faqResponse = await request.get('/info');
  const faqHtml = await faqResponse.text();
  expect(faqHtml).toContain(`O JT Studio fica na ${address}.`);
  expect(faqHtml).toContain(`"acceptedAnswer":{"@type":"Answer","text":"O JT Studio fica na ${address}.`);

  await page.goto('/contactos');
  await expect(page.locator('main a[href="https://maps.app.goo.gl/ow78yqB8xa1jrT7aA"]')).toHaveCount(2);
  await expect(page.locator('footer a[href="https://maps.app.goo.gl/ow78yqB8xa1jrT7aA"]')).toHaveCount(1);
  await expect(page.locator('main a[href="https://maps.app.goo.gl/ow78yqB8xa1jrT7aA"]').first()).toContainText(address);
  await expect(page.locator('main a[href="https://maps.app.goo.gl/ow78yqB8xa1jrT7aA"]').last()).toHaveText('Abrir no Maps →');
  await expect(page.getByRole('link', { name: 'Abrir no Maps →' })).toHaveAttribute('href', mapUrl);
  await expect(page.locator('footer').getByRole('link', { name: address })).toHaveAttribute('href', mapUrl);
  await expect(page.locator('iframe[title="Mapa de localização do JT Studio em Setúbal"]')).toHaveAttribute('src', iframeUrl);
  await expect(page.locator('meta[name="geo.position"]')).toHaveAttribute('content', '38.5254383;-8.8930472');
  await expect(page.locator('meta[name="ICBM"]')).toHaveAttribute('content', '38.5254383, -8.8930472');
  for (const [name, attribute] of [['description', 'name'], ['og:description', 'property'], ['twitter:description', 'name']]) {
    const selector = `meta[${attribute}="${name}"]`;
    await expect(page.locator(selector)).toHaveAttribute('content', new RegExp(address));
  }
  await expect(page.locator('iframe[title="Mapa de localização do JT Studio em Setúbal"]').locator('xpath=../..')).toContainText(address);
  const businessSchema = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) => scripts.flatMap((script) => {
    try { const value = JSON.parse(script.textContent); return value['@type'] === 'BeautySalon' ? [value] : []; } catch { return []; }
  }));
  expect(businessSchema).toHaveLength(1);
  expect(businessSchema[0].address).toMatchObject({ streetAddress: 'Avenida 5 de outubro, 101', postalCode: '2900-312', addressLocality: 'Setúbal', addressCountry: 'PT' });
  expect(businessSchema[0].geo).toMatchObject({ latitude: 38.5254383, longitude: -8.8930472 });
  await page.setViewportSize({ width: 390, height: 844 });
  const mapsLink = page.getByRole('link', { name: 'Abrir no Maps →' });
  await mapsLink.focus();
  await expect(mapsLink).toBeFocused();
  await expect(mapsLink).toBeVisible();

  await page.locator('footer').getByRole('link', { name: 'Info & FAQ' }).click();
  await expect(page).toHaveURL(/\/info$/u);
  await expect(page.locator('footer a[href="https://maps.app.goo.gl/ow78yqB8xa1jrT7aA"]')).toHaveCount(1);
  await expect(page.locator('footer').getByRole('link', { name: address })).toHaveAttribute('href', mapUrl);
  const faqQuestion = page.getByRole('button', { name: 'Onde fica o JT Studio em Setúbal?' });
  await faqQuestion.click();
  await expect(page.locator('main')).toContainText(`O JT Studio fica na ${address}.`);
  const faqSchema = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) => scripts.flatMap((script) => {
    try { const value = JSON.parse(script.textContent); return value['@type'] === 'FAQPage' ? [value] : []; } catch { return []; }
  }));
  expect(faqSchema[0].mainEntity.find((item) => item.name === 'Onde fica o JT Studio em Setúbal?').acceptedAnswer.text).toContain(`O JT Studio fica na ${address}.`);
});
