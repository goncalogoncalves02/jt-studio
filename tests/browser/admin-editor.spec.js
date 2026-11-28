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

async function setup(page, initialUserId = id, initiallyLoggedIn = true, initialFixturePost = post, initialMedia = []) {
  const writes = [];
  const expectedRevisions = [];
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
  let releaseHeldRead;
  let markHeldRead;
  const heldReadStarted = new Promise(resolve => { markHeldRead = resolve; });
  const status = { requestId: id, releaseId: id };
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173(?:\/|$))/u, (route) => route.abort());
  await page.route('**/api/admin/**', async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const reply = (json) => route.fulfill({ json });
    switch (url.pathname) {
      case '/api/admin/session':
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
          if (body.expectedRevision !== currentRevision) return route.fulfill({ status: 409, json: { error: { code: 'BLOG_STALE_REVISION', message: 'Conflict.' } } });
          writes.push(body);
          fixturePost = { ...fixturePost, ...body.post, revision: body.expectedRevision + 1 };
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
  return { writes, expectedRevisions, getPostReads: () => postReads, waitForHeldRead: () => heldReadStarted, holdNextRead: () => { holdNextRead = true; }, releaseRead: () => releaseHeldRead?.(), getConfirms: () => confirms, publish: () => { allowLive = true; }, expireNextWrite: () => { expireNextWrite = true; }, expireNextRead: () => { expireNextRead = true; }, setRevision: value => { currentRevision = value; }, setUser: value => { currentUserId = value; } };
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

test('canceling navigation while a recovered draft is reopening preserves the draft', async ({ page }) => {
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
  state.releaseRead();
  await expect(page.getByRole('textbox', { name: 'Corpo do artigo' })).toContainText('Não perder durante a recuperação');
});
