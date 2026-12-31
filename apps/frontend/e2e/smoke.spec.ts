import { expect, test, type Page } from '@playwright/test';

/** Clicks a visible header control, opening the mobile menu first when the desktop nav is hidden. */
async function clickHeader(page: Page, role: 'link' | 'button', name: string) {
  const target = page.getByRole(role, { name, exact: true }).locator('visible=true').first();
  if (!(await target.isVisible())) {
    const menu = page.getByRole('button', { name: /^(Menu|منو)$/ });
    if (await menu.isVisible()) await menu.click();
  }
  await page.getByRole(role, { name, exact: true }).locator('visible=true').first().click();
}

test.describe('public smoke', () => {
  test('root redirects to the default locale and renders RTL Persian', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/fa\/?$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('home → services → login', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    await clickHeader(page, 'link', 'Services');
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Services' })).toBeVisible();

    await clickHeader(page, 'link', 'Log in');
    await expect(page).toHaveURL(/\/en\/login/);
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  test('language switcher keeps the current page', async ({ page }) => {
    await page.goto('/fa/pricing');
    await clickHeader(page, 'button', 'تغییر زبان');
    await expect(page).toHaveURL(/\/en\/pricing$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('protected areas redirect anonymous visitors to login', async ({ page }) => {
    await page.goto('/en/dashboard');
    await expect(page).toHaveURL(/\/en\/login\?next=/);
  });

  test('pages publish hreflang alternates', async ({ page }) => {
    await page.goto('/fa/services');
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="fa"]')).toHaveCount(1);
  });

  test('robots and sitemap are served', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain('Sitemap:');
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
  });
});
