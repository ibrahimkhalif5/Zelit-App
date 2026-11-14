import { test, expect } from '@playwright/test';

test('country and genre filters combine and display provider metadata', async ({ page }) => {
  const countryRequests = [];
  await page.route('**/api/music/new-releases', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([]),
  }));
  await page.route('**/api/music/genres', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 'afrobeats', label: 'Afrobeats', aliases: ['afrobeats'], hasGlobalChart: false },
      { id: 'gospel', label: 'Gospel', aliases: ['gospel'], hasGlobalChart: false },
    ]),
  }));
  await page.route('**/api/music/country/**', async (route) => {
    const url = new URL(route.request().url());
    countryRequests.push({
      country: url.pathname.split('/').at(-1),
      genre: url.searchParams.get('genre') || '',
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        country: 'NG',
        genre: url.searchParams.get('genre') || null,
        page: 1,
        pageSize: 12,
        hasMore: false,
        originCoverage: { verifiedArtists: 1, unknownArtists: 0, conflictingArtists: 0, wikidataAvailable: true },
        ranking: { mode: 'verified-origin-and-provider-genre' },
        tracks: url.searchParams.get('genre') === 'gospel' ? [{
          spotifyId: 'itunes-e2e-gospel',
          title: 'Mocked Provider Gospel Track',
          artist: 'Mock Nigerian Artist',
          genre: 'Christian & Gospel',
          originCountry: 'NG',
          verifiedOriginArtists: ['Mock Nigerian Artist'],
          originMetadataSources: ['MusicBrainz'],
          previewUrl: null,
        }] : [],
      }),
    });
  });

  await page.goto('/explore');
  await page.getByRole('button', { name: 'Explore by country' }).click();
  await page.getByRole('searchbox', { name: 'Search countries' }).fill('Nigeria');
  await page.getByRole('option', { name: /Nigeria/ }).click();
  await expect(page).toHaveURL(/country=NG/);

  await page.getByRole('button', { name: 'All genres' }).click();
  await page.getByRole('searchbox', { name: 'Search genres' }).fill('Gospel');
  await page.getByRole('option', { name: 'Gospel' }).click();

  await expect(page).toHaveURL(/country=NG.*genre=gospel|genre=gospel.*country=NG/);
  await expect(page.getByRole('heading', { name: 'Gospel Music from Nigeria' })).toBeVisible();
  await expect(page.getByText('Mocked Provider Gospel Track')).toBeVisible();
  await expect.poll(() => countryRequests.some((request) => request.country === 'NG' && request.genre === 'gospel')).toBe(true);
  await expect(page.getByText(/verified artist origin/)).toBeVisible();

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).not.toHaveURL(/country=|genre=/);
});
