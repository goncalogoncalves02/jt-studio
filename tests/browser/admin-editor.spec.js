import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const id = 'b64a04cf-4451-4cce-a27b-ea5ac877f085';
const post = {
  id, revision: 1, title: 'Como cuidar da pele após a micropigmentação',
  slug: 'cuidados-apos-micropigmentacao', excerpt: 'Os primeiros dias fazem a diferença. Veja os cuidados essenciais.',
  document: { type: 'doc', content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Os primeiros cuidados' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Respeite o tempo de recuperação da pele e siga os cuidados que combinámos na sua sessão.' }] },
  ] },
  coverMediaId: null, serviceId: 1, preparedAction: null, contentModifiedAt: '2026-11-24T12:00:00Z',
};

async function beforeUnloadIsBlocked(page) {
  return page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

async function setup(page, initialUserId = id, initiallyLoggedIn = true, initialFixturePost = post, initialMedia = []) {
  const writes = [];
  const expectedRevisions = [];
  const savedIds = [];
  const completedMedia = [];
  let createdPosts = 0;
  let postReads = 0;
  let confirms = 0;
  let allowLive = false;
  let expireNextWrite = false;
  let fixturePost = structuredClone(initialFixturePost);
  let currentRevision = fixturePost.revision;
  let currentUserId = initialUserId;
  let loggedIn = initiallyLoggedIn;
  let expireNextRead = false;
  let holdNextRead = false;
  let holdNextSessionRead = false;
  let releaseHeldRead;
  const releaseHeldSessionReads = [];
  let heldSessionReadCount = 0;
  const heldSessionReadWaiters = [];
  let markHeldRead;
  const heldReadStarted = new Promise(resolve => { markHeldRead = resolve; });
  function waitForHeldSessionReads(count) {
    if (heldSessionReadCount >= count) return Promise.resolve();
    return new Promise(resolve => heldSessionReadWaiters.push({ count, resolve }));
  }
  const status = { requestId: id, releaseId: id };
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173(?:\/|$))/u, (route) => route.abort());
  await page.route('**/api/admin/**', async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const reply = (json) => route.fulfill({ json });
    switch (url.pathname) {
      case '/api/admin/session':
        if (method === 'GET' && holdNextSessionRead) {
          holdNextSessionRead = false;
          const readIndex = heldSessionReadCount++;
          heldSessionReadWaiters.splice(0).forEach(waiter => {
            if (heldSessionReadCount >= waiter.count) waiter.resolve();
            else heldSessionReadWaiters.push(waiter);
          });
          await new Promise(resolve => { releaseHeldSessionReads[readIndex] = resolve; });
        }
        if (method === 'GET' && !loggedIn) return route.fulfill({ status: 401, json: { error: { code: 'BLOG_AUTH_REQUIRED' } } });
        if (method === 'POST') loggedIn = true;
        return reply({ user: { id: currentUserId }, csrfToken: 'fixture-csrf-token', expiresAt: '2026-12-24T12:00:00Z' });
      case '/api/admin/publication/confirm':
        confirms += 1;
        return reply({ ...status, state: 'confirmed' });
      case '/api/admin/publication/progress': return reply({ ...status, state: 'queued' });
      case '/api/admin/publication/reconcile': return reply({ ...status, state: allowLive ? 'live' : 'building' });
      case '/api/admin/publication/current': return reply({ publication: null });
      case '/api/admin/publication/review':
        return reply({ changes: [{ postId: id, revision: 1, action: 'upsert', title: fixturePost.title, slug: fixturePost.slug }] });
      case '/api/admin/media/upload': return route.fulfill({ status: 204, body: '' });
      case '/api/admin/media/preview': return route.fulfill({ path: 'tests/fixtures/media/small.webp', contentType: 'image/webp' });
      case '/api/admin/media/complete': {
        const body = route.request().postDataJSON();
        const media = { id: body.mediaId, variants: [{ width: 480, height: 320 }] };
        completedMedia.push(media);
        return reply({ media });
      }
      case '/api/admin/posts':
        if (method === 'GET' && url.searchParams.has('id')) postReads += 1;
        if (method === 'GET' && url.searchParams.has('id') && expireNextRead) {
          expireNextRead = false;
          return route.fulfill({ status: 401, json: { error: { code: 'BLOG_AUTH_REQUIRED', message: 'Sign in again.' } } });
        }
        if (method === 'GET' && url.searchParams.has('id') && holdNextRead) {
          holdNextRead = false;
          markHeldRead();
          await new Promise(resolve => { releaseHeldRead = resolve; });
        }
        if (method === 'PUT') {
          const body = route.request().postDataJSON();
          expectedRevisions.push(body.expectedRevision);
          if (expireNextWrite) {
            expireNextWrite = false;
            return route.fulfill({ status: 401, json: { error: { code: 'BLOG_AUTH_REQUIRED', message: 'Sign in again.' } } });
          }
          if (body.post.id && body.expectedRevision !== currentRevision) return route.fulfill({ status: 409, json: { error: { code: 'BLOG_STALE_REVISION', message: 'Conflict.' } } });
          writes.push(body);
          const saved = { ...fixturePost, ...body.post, id: body.post.id ?? `00000000-0000-4000-8000-${String(2000 + createdPosts++).padStart(12, '0')}`, revision: body.expectedRevision + 1 };
          savedIds.push(saved.id);
          fixturePost = saved;
          currentRevision = fixturePost.revision;
          return reply({ post: fixturePost });
        }
        return reply(url.searchParams.has('id') ? { post: { ...fixturePost, revision: currentRevision }, media: initialMedia } : {
          posts: [fixturePost, { ...fixturePost, id: '7d85d808-02c7-48b5-9f36-ab3a36551d6e', title: 'Nanoblading e Shadow', preparedAction: 'upsert' }],
          hasNext: false,
        });
      default: return route.fulfill({ status: 404, json: {} });
    }
  });
  return { writes, expectedRevisions, savedIds, completedMedia, getPostReads: () => postReads, waitForHeldRead: () => heldReadStarted, holdNextRead: () => { holdNextRead = true; }, releaseRead: () => releaseHeldRead?.(), waitForHeldSessionRead: (count = 1) => waitForHeldSessionReads(count), holdNextSessionRead: () => { holdNextSessionRead = true; }, releaseSessionRead: (index = 0) => releaseHeldSessionReads[index]?.(), getConfirms: () => confirms, publish: () => { allowLive = true; }, expireNextWrite: () => { expireNextWrite = true; }, expireNextRead: () => { expireNextRead = true; }, setRevision: value => { currentRevision = value; }, setUser: value => { currentUserId = value; } };
}

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test('responsive editor and keyboard controls at ' + viewport.width, async ({ page, request }) => {
    await page.setViewportSize(viewport);
    const { writes, getConfirms, publish } = await setup(page);
    const response = await request.get('/admin');
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect(await response.text()).not.toContain(post.title);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Painel editorial' })).toBeVisible();
    await page.getByRole('button', { name: post.title, exact: false }).click();
    await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    expect((await new AxeBuilder({ page }).include('.editor-surface').analyze()).violations).toEqual([]);

    const screenshotRoot = process.env.JT_EDITOR_SCREENSHOTS;
    if (screenshotRoot) await page.screenshot({ path: screenshotRoot + '/editor-' + viewport.width + '.png', fullPage: true });

    await page.getByRole('textbox', { name: 'Corpo do artigo' }).click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Negrito' }).click();
    await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).toBeFocused();
    await page.keyboard.type('Texto em negrito');
    const bold = page.getByRole('button', { name: 'Negrito' });
    await expect(bold).toHaveAttribute('aria-pressed', 'true');
    await bold.hover();
    await expect(bold).toHaveCSS('box-shadow', /inset/u);
    await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).toContainText('Texto em negrito');
    await page.getByRole('button', { name: 'Guardar agora' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible();
    expect(writes.at(-1).post.document.content.at(-1).content[0]).toEqual({
      type: 'text', text: 'Texto em negrito', marks: [{ type: 'bold' }],
    });
    await page.getByRole('button', { name: 'Rever publicação' }).click();
    const review = page.getByRole('region', { name: 'Rever publicação' });
    await expect(review.getByText(post.title)).toBeVisible();
    if (screenshotRoot) await page.screenshot({ path: screenshotRoot + '/revisao-' + viewport.width + '.png', fullPage: true });
    if (viewport.width === 390) {
      await review.getByRole('button', { name: 'Confirmar publicação' }).click();
      await expect(review.getByText('A aguardar o build')).toBeVisible();
      expect(getConfirms()).toBe(1);
      await expect(review.getByText('Publicação online')).toHaveCount(0);
      publish();
      await expect(review.getByText('Publicação online')).toBeVisible({ timeout: 10_000 });
      expect(getConfirms()).toBe(1);
    }
  });
}

test('public pages do not load the editor or image codecs', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173(?:\/|$))/u, (route) => route.abort());
  await page.goto('/blog');
  await expect(page.getByRole('heading', { name: 'Notas de beleza' })).toBeVisible();
  expect(requests.filter((path) => /\/api\/admin\/|\/(?:Admin|ArticleEditor|image-worker)-|\.wasm$/u.test(path))).toEqual([]);
});

test('a new article opens the empty editor', async ({ page }) => {
  await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Novo artigo' }).click();
  await expect(page.getByRole('textbox', { name: 'Título', exact: true })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);
});

test('saving a new article and choosing new again opens a second revision-zero draft', async ({ page }) => {
  const state = await setup(page, id, true, { ...post, revision: 0 });
  await page.goto('/admin');
  const newArticle = page.getByRole('button', { name: 'Novo artigo', exact: true });
  const title = page.getByRole('textbox', { name: 'Título', exact: true });
  await newArticle.click();
  await title.fill('Primeiro artigo');
  await page.getByRole('button', { name: 'Guardar agora', exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  await expect(page.getByRole('status').filter({ hasText: /^Guardado$/u })).toBeVisible();
  await newArticle.click();
  await expect(title).toHaveValue('');
  await title.fill('Segundo artigo');
  await page.getByRole('button', { name: 'Guardar agora', exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(2);
  expect(state.expectedRevisions).toEqual([0, 0]);
  expect(new Set(state.savedIds).size).toBe(2);
  expect(state.writes.map(({ post: saved }) => saved.title)).toEqual(['Primeiro artigo', 'Segundo artigo']);
});

test('an unavailable referenced image does not show a width slider', async ({ page }) => {
  const missingMediaId = 'aef302eb-18ee-40c9-87e2-3d8dbd874fb5';
  const fixturePost = {
    ...post,
    document: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Artigo com media indisponível.' }] },
      { type: 'image', attrs: { mediaId: missingMediaId, alt: 'Imagem em falta' } },
    ] },
  };
  await setup(page, id, true, fixturePost);
  await page.goto('/admin');
  await page.getByRole('button', { name: fixturePost.title, exact: false }).click();
  await expect(page.getByText('Imagem indisponível')).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);
});

test('cover and each existing image have independent native width sliders that save and reopen', async ({ page }) => {
  const sharedMediaId = '3a8c46bd-0b28-4387-97cc-7c6adbd4b86f';
  const fixturePost = {
    ...post,
    coverMediaId: sharedMediaId,
    document: { type: 'doc', attrs: { coverWidth: 80 }, content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Texto publicado.' }] },
      { type: 'image', attrs: { mediaId: sharedMediaId, alt: 'Primeira ocorrência', width: 60 } },
      { type: 'image', attrs: { mediaId: sharedMediaId, alt: 'Segunda ocorrência', width: 40 } },
    ] },
  };
  const imageMedia = [{ id: sharedMediaId, variants: [{ width: 640, height: 480 }] }];
  const state = await setup(page, id, true, fixturePost, imageMedia);
  await page.goto('/admin');
  await page.getByRole('button', { name: fixturePost.title, exact: false }).click();

  const first = page.getByRole('slider', { name: 'Largura da imagem: Primeira ocorrência' });
  const second = page.getByRole('slider', { name: 'Largura da imagem: Segunda ocorrência' });
  const cover = page.getByRole('slider', { name: 'Largura da capa' });
  await expect(first).toHaveValue('60');
  await expect(second).toHaveValue('40');
  await expect(cover).toHaveValue('80');
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(first).toHaveValue('65');
  await expect(second).toHaveValue('40');
  await expect(page.locator('.editor-inline-image').nth(0).locator('img')).toHaveAttribute('style', /width: 65%;/u);
  await expect(page.locator('.editor-inline-image').nth(1).locator('img')).toHaveAttribute('style', /width: 40%;/u);
  await cover.focus();
  await page.keyboard.press('End');
  await expect(cover).toHaveValue('100');

  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible();
  const saved = state.writes.at(-1).post.document;
  expect(saved.attrs).toEqual({ coverWidth: 100 });
  expect(saved.content.slice(1).map((node) => node.attrs.width)).toEqual([65, 40]);
  await page.getByRole('button', { name: 'Pré-visualizar' }).click();
  const previewCover = page.getByRole('article', { name: 'Pré-visualização do artigo' }).locator('figure img').first();
  await expect.poll(() => previewCover.evaluate((image) => image.getBoundingClientRect().width / image.parentElement.clientWidth)).toBeCloseTo(1, 1);

  await page.goto('/admin');
  await page.getByRole('button', { name: fixturePost.title, exact: false }).click();
  await expect(page.getByRole('slider', { name: 'Largura da imagem: Primeira ocorrência' })).toHaveValue('65');
  await expect(page.getByRole('slider', { name: 'Largura da imagem: Segunda ocorrência' })).toHaveValue('40');
  await expect(page.getByRole('slider', { name: 'Largura da capa' })).toHaveValue('100');
});

test('editing text does not add a width field to a legacy image', async ({ page }) => {
  const legacyMediaId = '72b5c6d2-e08d-4ff3-bf79-772654297ff7';
  const fixturePost = {
    ...post,
    coverMediaId: legacyMediaId,
    document: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Artigo antigo.' }] },
      { type: 'image', attrs: { mediaId: legacyMediaId, alt: 'Capa antiga' } },
    ] },
  };
  const imageMedia = [{ id: legacyMediaId, variants: [{ width: 640, height: 480 }] }];
  const state = await setup(page, id, true, fixturePost, imageMedia);
  await page.goto('/admin');
  await page.getByRole('button', { name: fixturePost.title, exact: false }).click();
  expect(await page.locator('.editor-inline-image img').getAttribute('style')).toBeNull();
  await expect(page.getByRole('slider', { name: 'Largura da capa' })).toHaveValue('100');
  await expect.poll(() => page.locator('.editor-cover-width-image').evaluate((image) => image.getBoundingClientRect().width / image.parentElement.clientWidth)).toBeCloseTo(1, 1);
  const body = page.getByRole('textbox', { name: 'Corpo do artigo' });
  await body.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Só uma edição de texto.');
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible();
  const savedImage = state.writes.at(-1).post.document.content.find((node) => node.type === 'image');
  expect(savedImage.attrs).toEqual({ mediaId: legacyMediaId, alt: 'Capa antiga', caption: '' });
  expect(savedImage.attrs).not.toHaveProperty('width');
});

test('reauth restores only the in-memory draft and keeps its original revision without autosaving', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const body = page.getByRole('textbox', { name: 'Corpo do artigo' });
  await body.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Rascunho recuperável');
  state.expireNextWrite();
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  expect(await beforeUnloadIsBlocked(page)).toBe(true);
  const loginNavigation = new Promise(resolve => page.once('dialog', async prompt => { resolve(prompt.message()); await prompt.dismiss(); }));
  await page.locator('nav').getByRole('link', { name: 'Início' }).click();
  expect(await loginNavigation).toMatch(/rascunho.*descartá-lo/iu);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  expect(await beforeUnloadIsBlocked(page)).toBe(true);
  state.setRevision(2);
  state.expireNextRead();
  await page.getByLabel('Email').fill('editor@example.test');
  await page.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('button', { name: 'Iniciar sessão' }).click();
  await expect.poll(() => state.getPostReads()).toBe(2);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.getByLabel('Email').fill('editor@example.test');
  await page.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('button', { name: 'Iniciar sessão' }).click();
  const recoveredBody = page.getByRole('textbox', { name: 'Corpo do artigo' });
  await expect(recoveredBody).toContainText('Rascunho recuperável');
  await expect(page.getByRole('status').filter({ hasText: 'Alterações por guardar' })).toBeVisible();
  await page.waitForTimeout(900);
  expect(state.writes).toHaveLength(0);
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Conflito de edição' })).toBeVisible();
  expect(state.expectedRevisions).toEqual([1, 1]);
});

test('a different identity logged in from another tab cannot receive the previous editor draft', async ({ page, context }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const body = page.getByRole('textbox', { name: 'Corpo do artigo' });
  await body.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Privado do primeiro utilizador');
  state.expireNextWrite();
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();

  const otherId = 'e570b29a-6316-43bc-81a2-206f6f9ef8f5';
  state.setUser(otherId);
  const otherTab = await context.newPage();
  await setup(otherTab, otherId, false);
  await otherTab.goto('/admin');
  await otherTab.getByLabel('Email').fill('other@example.test');
  await otherTab.getByLabel('Palavra-passe').fill('fixture-password');
  await otherTab.getByRole('button', { name: 'Iniciar sessão' }).click();

  await expect(page.getByRole('heading', { name: 'Comece a escrever' })).toBeVisible();
  await expect(page.getByText('Privado do primeiro utilizador')).toHaveCount(0);
  await otherTab.close();
});

test('same-owner login from another tab keeps a dirty draft in memory through a temporary session-read failure', async ({ page, context }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const title = page.getByRole('textbox', { name: 'Título', exact: true });
  const otherTab = await context.newPage();
  await setup(otherTab, id, false);
  await otherTab.route('**/api/admin/session', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 503, json: { error: { code: 'BLOG_AUTH_UNAVAILABLE' } } });
    return route.fallback();
  });
  await otherTab.goto('/admin');
  await otherTab.getByLabel('Email').fill('editor@example.test');
  await otherTab.getByLabel('Palavra-passe').fill('fixture-password');
  await title.fill('Rascunho não guardado antes de login noutra aba');
  await otherTab.getByRole('button', { name: 'Iniciar sessão' }).click();
  await expect(otherTab.getByRole('heading', { name: 'Comece a escrever' })).toBeVisible();
  await expect(title).toHaveValue('Rascunho não guardado antes de login noutra aba');
  await expect(page.getByRole('status').filter({ hasText: 'Alterações por guardar' })).toBeVisible();
  await page.waitForTimeout(900);
  expect(state.writes).toHaveLength(0);
});

test('a stale cross-tab session read cannot overwrite a locally restored draft', async ({ page, context }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const title = page.getByRole('textbox', { name: 'Título', exact: true });

  const otherTab = await context.newPage();
  await setup(otherTab, id, false);
  await otherTab.route('**/api/admin/session', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 503, json: { error: { code: 'BLOG_AUTH_UNAVAILABLE' } } });
    return route.fallback();
  });
  await otherTab.goto('/admin');
  await otherTab.getByLabel('Email').fill('editor@example.test');
  await otherTab.getByLabel('Palavra-passe').fill('fixture-password');
  state.holdNextSessionRead();
  await title.fill('Rascunho conservado após login concorrente');
  await otherTab.getByRole('button', { name: 'Iniciar sessão' }).click();
  await state.waitForHeldSessionRead();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();

  await page.getByLabel('Email').fill('editor@example.test');
  await page.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('button', { name: 'Iniciar sessão' }).click();
  await expect(page.getByRole('textbox', { name: 'Título', exact: true })).toHaveValue('Rascunho conservado após login concorrente');
  await expect(page.getByRole('status').filter({ hasText: 'Alterações por guardar' })).toBeVisible();
  const staleSessionResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/admin/session' && response.request().method() === 'GET');
  state.releaseSessionRead();
  await staleSessionResponse;
  await page.waitForTimeout(50);
  await expect(page.getByRole('textbox', { name: 'Título', exact: true })).toHaveValue('Rascunho conservado após login concorrente');
  await page.waitForTimeout(900);
  await expect(page.getByRole('textbox', { name: 'Título', exact: true })).toHaveValue('Rascunho conservado após login concorrente');
  expect(state.writes).toHaveLength(0);
});

test('the latest of two cross-tab session reads stays active when responses arrive in reverse order', async ({ page, context }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const title = page.getByRole('textbox', { name: 'Título', exact: true });
  const loginTabs = await Promise.all([context.newPage(), context.newPage()]);
  for (const [index, tab] of loginTabs.entries()) {
    await setup(tab, id, false);
    await tab.route('**/api/admin/session', (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ status: 503, json: { error: { code: 'BLOG_AUTH_UNAVAILABLE' } } });
      return route.fallback();
    });
    await tab.goto('/admin');
    await tab.getByLabel('Email').fill(`editor${index}@example.test`);
    await tab.getByLabel('Palavra-passe').fill('fixture-password');
  }
  await title.fill('Rascunho mantido pela sessão mais recente');
  state.holdNextSessionRead();
  await loginTabs[0].getByRole('button', { name: 'Iniciar sessão' }).click();
  await state.waitForHeldSessionRead(1);
  state.holdNextSessionRead();
  await loginTabs[1].getByRole('button', { name: 'Iniciar sessão' }).click();
  await state.waitForHeldSessionRead(2);

  const latestResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/admin/session' && response.request().method() === 'GET');
  state.releaseSessionRead(1);
  await latestResponse;
  await expect(title).toHaveValue('Rascunho mantido pela sessão mais recente');
  const olderResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/admin/session' && response.request().method() === 'GET');
  state.releaseSessionRead(0);
  await olderResponse;
  await page.waitForTimeout(50);
  await expect(title).toHaveValue('Rascunho mantido pela sessão mais recente');
  await page.waitForTimeout(900);
  expect(state.writes).toHaveLength(0);
  await Promise.all(loginTabs.map(tab => tab.close()));
});

test('same-owner reauth restores new cover and inline media from in-memory dimensions only', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  await page.getByRole('button', { name: 'Inserir imagem' }).click();
  await page.getByLabel('Escolher imagem').setInputFiles('tests/fixtures/media/small.webp');
  await expect(page.getByRole('status').filter({ hasText: 'Imagem privada pronta para usar.' })).toBeVisible({ timeout: 10_000 });
  await page.getByLabel('Descrição alternativa').fill('Imagem recuperada no corpo');
  await page.getByRole('button', { name: 'Inserir no artigo' }).click();
  await page.getByRole('button', { name: 'Adicionar capa' }).click();
  await page.getByLabel('Escolher imagem').setInputFiles('tests/fixtures/media/small.webp');
  await expect.poll(() => state.completedMedia.length).toBe(2);
  const inlineMediaId = state.completedMedia[0].id;
  const coverMediaId = state.completedMedia[1].id;
  state.expireNextWrite();
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(inlineMediaId);
  await expect(page.locator('body')).not.toContainText(coverMediaId);
  await page.getByLabel('Email').fill('editor@example.test');
  await page.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('button', { name: 'Iniciar sessão' }).click();
  const inlineImage = page.locator('.editor-inline-image img');
  const coverImage = page.locator('.editor-cover-width-image');
  await expect(inlineImage).toHaveAttribute('src', new RegExp(`mediaId=${inlineMediaId}`, 'u'));
  await expect(coverImage).toHaveAttribute('src', new RegExp(`mediaId=${coverMediaId}`, 'u'));
  await expect(inlineImage).toHaveAttribute('width', '480');
  await expect(coverImage).toHaveAttribute('width', '480');
  const storageValues = await page.evaluate(() => [localStorage, sessionStorage].flatMap(storage => Object.entries(storage).flat()).join('|'));
  expect(storageValues).not.toContain(inlineMediaId);
  expect(storageValues).not.toContain(coverMediaId);
  expect(storageValues).not.toMatch(/access_token|refresh_token|csrfToken/iu);
  expect(state.writes).toHaveLength(0);
});

test('another owner logging in from a second tab cannot receive the prior owner draft', async ({ page, context }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const otherId = 'e570b29a-6316-43bc-81a2-206f6f9ef8f5';
  const otherTab = await context.newPage();
  await setup(otherTab, otherId, false);
  await otherTab.route('**/api/admin/session', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 503, json: { error: { code: 'BLOG_AUTH_UNAVAILABLE' } } });
    return route.fallback();
  });
  await otherTab.goto('/admin');
  await otherTab.getByLabel('Email').fill('other@example.test');
  await otherTab.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('textbox', { name: 'Título', exact: true }).fill('Privado do primeiro utilizador');
  state.setUser(otherId);
  await otherTab.getByRole('button', { name: 'Iniciar sessão' }).click();
  await expect(otherTab.getByRole('heading', { name: 'Comece a escrever' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toHaveCount(0);
  await expect(page.getByText('Privado do primeiro utilizador')).toHaveCount(0);
  expect(state.writes).toHaveLength(0);
});

test('canceling navigation during recovery preserves the snapshot until explicit discard', async ({ page }) => {
  const state = await setup(page);
  await page.goto('/admin');
  await page.getByRole('button', { name: post.title, exact: false }).click();
  const body = page.getByRole('textbox', { name: 'Corpo do artigo' });
  await body.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Não perder durante a recuperação');
  state.expireNextWrite();
  await page.getByRole('button', { name: 'Guardar agora' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  state.holdNextRead();
  await page.getByLabel('Email').fill('editor@example.test');
  await page.getByLabel('Palavra-passe').fill('fixture-password');
  await page.getByRole('button', { name: 'Iniciar sessão' }).click();
  await state.waitForHeldRead();
  expect(await beforeUnloadIsBlocked(page)).toBe(true);

  const dialog = new Promise(resolve => page.once('dialog', async prompt => {
    resolve(prompt.message());
    await prompt.dismiss();
  }));
  await page.getByRole('button', { name: 'Novo artigo' }).click();
  expect(await dialog).toMatch(/texto recuperado.*descartá-lo/iu);
  const linkDialog = new Promise(resolve => page.once('dialog', async prompt => {
    resolve(prompt.message());
    await prompt.dismiss();
  }));
  await page.locator('nav').getByRole('link', { name: 'Início' }).click();
  expect(await linkDialog).toMatch(/rascunho recuperado.*descartá-lo/iu);
  const accepted = new Promise(resolve => page.once('dialog', async prompt => { resolve(prompt.message()); await prompt.accept(); }));
  await page.getByRole('button', { name: 'Novo artigo' }).click();
  expect(await accepted).toMatch(/texto recuperado.*descartá-lo/iu);
  await expect(page.getByRole('textbox', { name: 'Título', exact: true })).toHaveValue('');
  expect(await beforeUnloadIsBlocked(page)).toBe(false);
  state.releaseRead();
  await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).not.toContainText('Não perder durante a recuperação');
});
