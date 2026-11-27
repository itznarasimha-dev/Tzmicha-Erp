import { expect, test } from 'playwright/test';

const adminEmail = 'rajesh.verma@apexflow-erp.com';
const adminPassword = 'admin@2026';

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(adminEmail);
  await page.locator('input[type="password"]').fill(adminPassword);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL(/\/admin\/dashboard/);
});

test('HR employee and attendance pages load', async ({ page }) => {
  await page.goto('/hr/employees');
  await expect(page).toHaveURL(/\/hr\/employees/);
  await expect(page.locator('body')).toBeVisible();

  await page.goto('/hr/attendance');
  await expect(page).toHaveURL(/\/hr\/attendance/);
  await expect(page.locator('body')).toBeVisible();
});

test('Marketing, Sales, Finance and Service role pages load', async ({ page }) => {
  const pages = [
    '/marketing/workspace/pipeline',
    '/sales/marketing-leads',
    '/finance/budget-requests',
    '/service/requests',
  ];
  for (const path of pages) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path.replace(/[/.]/g, (char) => `\\${char}`)));
    await expect(page.locator('body')).toBeVisible();
  }
});

test('direct protected API routes return 401 without a token', async ({ request }) => {
  const responses = await Promise.all([
    request.get('http://localhost:4000/api/hr/employees'),
    request.get('http://localhost:4000/api/marketing/leads'),
    request.get('http://localhost:4000/api/finance/store-charges'),
    request.get('http://localhost:4000/api/notifications'),
  ]);
  for (const response of responses) expect(response.status()).toBe(401);
});
