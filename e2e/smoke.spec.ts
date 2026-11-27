import { expect, test } from 'playwright/test';

const adminEmail = 'rajesh.verma@apexflow-erp.com';
const adminPassword = 'admin@2026';

const marketingEmail = 'meera.iyer@apexflow-erp.com';
const marketingPassword = 'marketing@2026';

test('API health responds', async ({ request }) => {
  const health = await request.get('http://localhost:4000/api/health');
  expect(health.status()).toBe(200);
  const body = await health.json();
  expect(body.status).toBe('ok');
  expect(body.database).toBe('reachable');
});

test('admin login lands on the admin dashboard', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(adminEmail);
  await page.locator('input[type="password"]').fill(adminPassword);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
  await expect(page.getByRole('heading', { name: /executive operations overview/i })).toBeVisible({ timeout: 15_000 });
});

test('marketing login lands on the marketing workspace', async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(marketingEmail);
  await page.locator('input[type="password"]').fill(marketingPassword);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(/\/marketing/);
  await expect(page.locator('nav')).toBeVisible({ timeout: 15_000 });
});

test('core pages load without fatal console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto('/login');
  await page.locator('input[type="email"]').fill(marketingEmail);
  await page.locator('input[type="password"]').fill(marketingPassword);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL(/\/marketing/);

  const pages = ['/marketing/workspace/department', '/marketing/workspace/tasks', '/marketing/workspace/pipeline'];
  for (const path of pages) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toBeVisible();
  }

  const fatal = consoleErrors.filter((error) => !error.includes('Failed to load resource'));
  expect(fatal).toEqual([]);
});
