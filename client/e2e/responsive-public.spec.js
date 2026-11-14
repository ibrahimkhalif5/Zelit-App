import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'large desktop', width: 1920, height: 1080 },
  { name: 'laptop', width: 1366, height: 900 },
  { name: 'tablet landscape', width: 1024, height: 768 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'small mobile', width: 360, height: 800 },
];

let providerChart;
let providerSearch;
let providerCatalogAvailable = true;

const getLiveProviderData = async (url) => {
  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url);
    lastStatus = response.status;
    if (response.ok) return response.json();
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Live provider route returned HTTP ${lastStatus}: ${url}`);
};

test.beforeAll(async () => {
  providerChart = await getLiveProviderData('http://127.0.0.1:5000/api/music/new-releases');
  try {
    providerSearch = await getLiveProviderData('http://127.0.0.1:5000/api/music/search?q=Daft%20Punk');
  } catch (error) {
    providerSearch = [];
    providerCatalogAvailable = false;
    console.warn(`Skipping iTunes-dependent E2E cases: ${error.message}`);
  }
});

const routeLiveFixtures = async (page) => {
  // These are captured real API responses from the local Express app, reused to avoid repeated upstream calls in one viewport suite.
  await page.route('**/api/music/new-releases', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(providerChart) }));
  await page.route('**/api/music/search**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(providerSearch) }));
};

const expectNoHorizontalOverflow = async (page, viewportName) => {
  const measurements = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(Math.max(measurements.document, measurements.body), `${viewportName} horizontal overflow`).toBeLessThanOrEqual(measurements.viewport + 1);
};

const checkAllViewports = async (page, pageName) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page, `${pageName} ${viewport.name}`);
  }
};

test('public discovery and mobile navigation fit the requested viewport widths', async ({ page }) => {
  await routeLiveFixtures(page);
  await page.setViewportSize(viewports[0]);
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: 'Popular Music Worldwide' })).toBeVisible();

  const countryTrigger = page.getByRole('button', { name: /Explore by country/ });
  await countryTrigger.click();
  await expect(page.getByRole('option')).toHaveCount(250);
  await page.getByRole('searchbox', { name: 'Search countries' }).fill('ZW');
  await expect(page.getByRole('option', { name: /Zimbabwe/ })).toBeVisible();
  expect(await page.getByRole('option', { name: /Zimbabwe/ }).innerText()).toContain('🇿🇼');
  await page.getByRole('searchbox', { name: 'Search countries' }).fill('Mexico');
  await expect(page.getByRole('option', { name: /Mexico/ })).toBeVisible();
  await countryTrigger.click();

  const genreTrigger = page.getByRole('button', { name: 'All genres' });
  await genreTrigger.click();
  await expect(page.getByRole('option')).toHaveCount(24);
  await page.getByRole('searchbox', { name: 'Search genres' }).fill('Afrobeats');
  await expect(page.getByRole('option', { name: /Afrobeats/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search genres' }).fill('Gospel');
  await expect(page.getByRole('option', { name: /Gospel/ })).toBeVisible();
  await genreTrigger.click();

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expectNoHorizontalOverflow(page, viewport.name);

    if (viewport.width <= 390) {
      const menu = page.getByRole('button', { name: 'Open navigation menu' });
      await expect(menu).toBeVisible();
      await menu.click();
      await expect(page.locator('#primary-navigation a[href="/explore"]')).toBeVisible();
      await expectNoHorizontalOverflow(page, `${viewport.name} with navigation open`);
      if (viewport.width === 390) {
        await page.locator('#primary-navigation a[href="/playlists"]').click();
        await expect(page.getByRole('heading', { name: 'Free account required' })).toBeVisible();
        await expect(page.getByText(/Public music discovery and playback remain available/)).toBeVisible();
        await page.getByRole('button', { name: 'Not now' }).click();
      } else {
        await page.getByRole('button', { name: 'Close navigation menu' }).click();
      }
    }
  }
});

test('public home, search, auth, artist and album views render without horizontal overflow', async ({ page, request }) => {
  test.skip(!providerCatalogAvailable, 'The live iTunes Search provider is unavailable in this environment.');
  await routeLiveFixtures(page);
  const catalogTrack = providerChart.find((track) => track.trackId && track.artistId);
  test.skip(!catalogTrack, 'The live chart did not include an iTunes-enriched catalog track.');
  expect(catalogTrack).toBeTruthy();
  const trackResponse = await request.get(`http://127.0.0.1:5000/api/music/tracks/${catalogTrack.trackId}`);
  expect(trackResponse.ok()).toBeTruthy();
  const track = await trackResponse.json();
  expect(track.collectionId).toBeTruthy();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Find the soundtrack to your next moment/i })).toBeVisible();
  await checkAllViewports(page, 'home');

  await page.goto('/search?q=Daft%20Punk');
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
  await checkAllViewports(page, 'search');

  await page.goto('/trending');
  await expect(page.getByRole('heading', { name: 'Popular Music Worldwide' })).toBeVisible();
  await checkAllViewports(page, 'trending');

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();
  await checkAllViewports(page, 'login');

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: /Create account/i })).toBeVisible();
  await checkAllViewports(page, 'registration');

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);

  await page.goto(`/tracks/${catalogTrack.trackId}`);
  await expect(page.getByRole('heading', { name: 'Track details' })).toBeVisible();
  await checkAllViewports(page, 'track details');

  await page.goto(`/artists/${catalogTrack.artistId}`);
  await expect(page.getByRole('heading', { name: catalogTrack.artist, exact: true })).toBeVisible();
  await checkAllViewports(page, 'artist details');

  await page.goto(`/albums/${track.collectionId}`);
  await expect(page.getByRole('heading', { name: 'Album details' })).toBeVisible();
  await checkAllViewports(page, 'album details');
});

test('the fixed player remains usable on mobile and desktop and keeps previews opt-in', async ({ page }) => {
  test.skip(!providerCatalogAvailable, 'The live iTunes Search provider is unavailable in this environment.');
  await routeLiveFixtures(page);
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.__zelitAudioInstances = [];
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args);
      window.__zelitAudioInstances.push(audio);
      return audio;
    };
    window.Audio.prototype = NativeAudio.prototype;
  });
  const previewTrackIndex = providerSearch.findIndex((track) => track.previewUrl);
  expect(previewTrackIndex).toBeGreaterThanOrEqual(0);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/search?q=Daft%20Punk');
  await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
  const firstTrackCard = page.locator('.track-card').nth(previewTrackIndex);
  await expect(firstTrackCard).toBeVisible({ timeout: 20_000 });
  await firstTrackCard.getByRole('button', { name: /^Play / }).click();
  await expect(page.locator('.player-bar')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play Apple preview' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Full playback unavailable · preview available')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Play Apple preview' }).click();
  await expect(page.locator('.player-caption')).toHaveText('Apple Music preview · up to 30 seconds', { timeout: 20_000 });
  await expect(page.locator('.player-bar').getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__zelitAudioInstances.at(-1)?.paused)).toBe(false);
  const urlBeforeClose = page.url();
  await page.getByRole('button', { name: 'Close music player' }).click();
  await expect(page.locator('.player-bar')).toHaveCount(0);
  expect(page.url()).toBe(urlBeforeClose);
  await expect.poll(() => page.evaluate(() => window.__zelitAudioInstances.at(-1)?.paused)).toBe(true);
  expect(await page.evaluate(() => window.__zelitAudioInstances.at(-1)?.getAttribute('src'))).toBeNull();

  const nextTrackIndex = providerSearch.findIndex((track, index) => index !== previewTrackIndex && track.previewUrl);
  expect(nextTrackIndex).toBeGreaterThanOrEqual(0);
  const nextTrackCard = page.locator('.track-card').nth(nextTrackIndex);
  const nextTrackTitle = await nextTrackCard.locator('.track-title').innerText();
  await nextTrackCard.getByRole('button', { name: /^Play / }).click();
  await expect(page.locator('.player-bar')).toBeVisible();
  await expect(page.locator('.player-title')).toHaveText(nextTrackTitle);

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expect(page.locator('.player-bar')).toBeVisible();
    await expect(page.locator('.player-bar').getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play Apple preview' })).toBeVisible();
    const playerBox = await page.locator('.player-bar').boundingBox();
    expect(playerBox.width, `${viewport.name} player width`).toBeLessThanOrEqual(viewport.width + 1);
    await expectNoHorizontalOverflow(page, `${viewport.name} player`);
  }

  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const footerAndPlayer = await page.evaluate(() => ({
    footerBottom: document.querySelector('.footer-meta').getBoundingClientRect().bottom,
    playerTop: document.querySelector('.player-bar').getBoundingClientRect().top,
  }));
  expect(footerAndPlayer.footerBottom).toBeLessThanOrEqual(footerAndPlayer.playerTop + 1);

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.locator('.player-bar').getByRole('button', { name: 'Play Apple preview' }).click();
  await expect(page.locator('.player-caption')).toHaveText('Apple Music preview · up to 30 seconds', { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.__zelitAudioInstances.at(-1)?.paused)).toBe(false);
  await page.locator('.player-bar').getByRole('button', { name: 'Close music player' }).click();
  await expect(page.locator('.player-bar')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__zelitAudioInstances.at(-1)?.paused)).toBe(true);
});
