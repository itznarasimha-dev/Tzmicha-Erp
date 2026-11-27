import { expect, test } from 'playwright/test';

const adminEmail = 'rajesh.verma@apexflow-erp.com';
const adminPassword = 'admin@2026';

const expectedDepartments = ['Admin', 'Marketing', 'Sales', 'Store', 'Service'];

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(adminEmail);
  await page.locator('input[type="password"]').fill(adminPassword);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.goto('/hr/employees');
  await expect(page.getByRole('heading', { name: /employees/i })).toBeVisible({ timeout: 15_000 });
});

test('Add Employee department dropdown shows only exact five departments', async ({ page }) => {
  await page.getByRole('button', { name: /add employee/i }).first().click();
  const dialog = page.getByRole('dialog', { name: /add a new employee/i });
  await dialog.waitFor({ state: 'visible' });
  const departmentSelect = page.locator('select').filter({ hasText: /Select department/i }).first();
  await expect(departmentSelect).toBeVisible();
  const departmentValues = await departmentSelect.locator('option').evaluateAll((options) => (options as HTMLOptionElement[]).map((option) => option.value));
  expect(departmentValues.filter(Boolean).sort()).toEqual(expectedDepartments.sort());
});
