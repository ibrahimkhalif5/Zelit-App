import { test, expect } from '@playwright/test';
import { Buffer } from 'node:buffer';

const token = () => {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  return `header.${payload}.signature`;
};

const mockProfile = (username, email) => ({
  _id: '507f1f77bcf86cd799439011',
  username,
  email,
  role: 'USER',
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
});

const fillLogin = async (page) => {
  await page.getByLabel('Email address').fill('listener@example.invalid');
  await page.getByLabel('Password').fill('correct-password');
};

test('login and registration password fields can be shown and hidden', async ({ page }) => {
  for (const route of ['/login', '/register']) {
    await page.goto(route);
    const password = page.getByRole('textbox', { name: 'Password' });
    await password.fill('correct-password');
    await expect(password).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue('correct-password');
    await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue('correct-password');
  }
});

test('successful login stores the session, closes the modal, and updates protected navigation', async ({ page }) => {
  const sessionToken = token();
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ token: sessionToken, username: 'listener', role: 'USER', status: 'ACTIVE' }),
  }));
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(mockProfile('listener', 'listener@example.invalid')),
  }));

  await page.goto('/about');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await fillLogin(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.navbar-username')).toContainText('listener');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByText('Processing...')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(sessionToken);

  await page.locator('.swal2-confirm').click();
  await page.getByRole('link', { name: 'Open your profile' }).click();
  await expect(page).toHaveURL(/\/dashboard\/profile$/);
  await expect(page.getByRole('heading', { name: 'Profile settings' })).toBeVisible();
});

test('incorrect login closes processing state, keeps the modal open, and shows the API error', async ({ page }) => {
  let loginRequests = 0;
  await page.route('**/api/auth/login', async (route) => {
    loginRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Invalid credentials' }),
    });
  });

  await page.goto('/about');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await fillLogin(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Log in' }).click();
  await page.locator('.auth-form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  await expect(page.getByRole('heading', { name: 'Authentication failed' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await page.locator('.swal2-confirm').click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Log in' })).toBeEnabled();
  await expect(page.getByText('Processing...')).toHaveCount(0);
  expect(loginRequests).toBe(1);
  expect(page.url()).toContain('/about');
});

test('successful registration stops processing, redirects, and displays success feedback', async ({ page }) => {
  const sessionToken = token();
  await page.route('**/api/auth/register', (route) => route.fulfill({
    status: 201,
    contentType: 'application/json',
    body: JSON.stringify({ token: sessionToken, username: 'new-listener', role: 'USER', status: 'ACTIVE' }),
  }));
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(mockProfile('new-listener', 'new-listener@example.invalid')),
  }));
  await page.route('**/api/music/new-releases', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));
  await page.route('**/api/playlists', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));
  await page.route('**/api/library/favourites', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));

  await page.goto('/register');
  await page.getByLabel('Username').fill('new-listener');
  await page.getByLabel('Email address').fill('new-listener@example.invalid');
  await page.getByLabel('Password').fill('correct-password');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.locator('.navbar-username')).toContainText('new-listener');
  await expect(page.getByRole('heading', { name: 'Account created' })).toBeVisible();
  await expect(page.getByText('Processing...')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(sessionToken);
});

test('duplicate-email registration keeps the form available and displays a meaningful error', async ({ page }) => {
  await page.route('**/api/auth/register', (route) => route.fulfill({
    status: 400,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'Username or email already in use' }),
  }));

  await page.goto('/register');
  await page.getByLabel('Username').fill('existing-listener');
  await page.getByLabel('Email address').fill('existing@example.invalid');
  await page.getByLabel('Password').fill('correct-password');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Authentication failed' })).toBeVisible();
  await expect(page.getByText('Username or email already in use')).toBeVisible();
  await page.locator('.swal2-confirm').click();
  await expect(page.getByRole('button', { name: 'Create account' })).toBeEnabled();
  await expect(page.getByText('Processing...')).toHaveCount(0);
  await expect(page).toHaveURL(/\/register$/);
});
