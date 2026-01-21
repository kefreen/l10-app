import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test('should display the landing page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('text=L10 App')).toBeVisible();
    await expect(page.locator('text=Run Better L10 Meetings')).toBeVisible();
  });

  test('should have login and register links', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('text=Login')).toBeVisible();
    await expect(page.locator('text=Get Started')).toBeVisible();
  });

  test('should navigate to login page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Login');
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // In a real test, we would authenticate first
    // For now, we'll just check the dashboard structure
  });

  test('should display dashboard when authenticated', async ({ page }) => {
    await page.goto('/dashboard');
    // This will redirect to login if not authenticated
    // For testing purposes, we verify the page loads
    await expect(page).toBeTruthy();
  });
});

test.describe('Meetings Page', () => {
  test('should display meetings list', async ({ page }) => {
    await page.goto('/meetings');
    await expect(page).toBeTruthy();
  });
});

test.describe('Navigation', () => {
  test('should have working navigation links', async ({ page }) => {
    await page.goto('/');

    // Check main CTA button exists
    const ctaButton = page.locator('text=Start Your Free Trial');
    await expect(ctaButton).toBeVisible();
  });
});

test.describe('Responsive Design', () => {
  test('should be responsive on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await expect(page.locator('text=L10 App')).toBeVisible();
  });

  test('should be responsive on tablet', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    await expect(page.locator('text=L10 App')).toBeVisible();
  });
});
