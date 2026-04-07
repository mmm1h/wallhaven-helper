const { test, expect } = require('@playwright/test');
const path = require('path');

const scriptPath = path.resolve(__dirname, '..', 'wallhaven-helper.user.js');
const shouldRunLive = process.env.LIVE_WALLHAVEN === '1';

async function openPanel(page) {
  await page.hover('#whh-panel-handle');
  await expect(page.locator('#whh-panel-body')).toBeVisible();
}

async function triggerSort(page) {
  await page.locator('#whh-sort-button').evaluate((button) => {
    button.click();
  });
}

async function setFilterValue(page, value) {
  await page.locator('#whh-filter-input').evaluate((input, nextValue) => {
    input.value = String(nextValue);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function resetFilter(page) {
  await page.locator('#whh-filter-reset').evaluate((button) => {
    button.click();
  });
}

async function getStarValues(page) {
  return page.locator('figure.thumb').evaluateAll((figures) =>
    figures.map((figure) => {
      const starValue = figure.getAttribute('data-whh-star-value');
      return starValue ? Number.parseInt(starValue, 10) : 0;
    })
  );
}

async function getVisibleCount(page) {
  return page.locator('figure.thumb').evaluateAll((figures) =>
    figures.filter((figure) => {
      const item = figure.closest('li') || figure;
      return !item.classList.contains('whh-filter-hidden');
    }).length
  );
}

test.describe('wallhaven live smoke', () => {
  test.skip(!shouldRunLive, 'Set LIVE_WALLHAVEN=1 to run live smoke tests.');

  test('injects badges, supports filtering, and sorts loaded results on the live search page', async ({ page }) => {
    await page.goto('https://wallhaven.cc/search?q=landscape', {
      waitUntil: 'domcontentloaded'
    });
    await page.addScriptTag({ path: scriptPath });

    const badges = page.locator('.whh-star-badge');
    await expect(badges.first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#whh-panel-handle')).toBeVisible();

    await openPanel(page);
    await expect(page.locator('#whh-sort-button')).toBeVisible();

    const initialStars = await getStarValues(page);
    const visibleBeforeFilter = await getVisibleCount(page);
    const maxStar = Math.max(...initialStars);

    await setFilterValue(page, maxStar + 1);
    await expect.poll(() => getVisibleCount(page)).toBe(0);

    await resetFilter(page);
    await expect.poll(() => getVisibleCount(page)).toBe(visibleBeforeFilter);

    await triggerSort(page);

    const sortedStars = await getStarValues(page);
    expect(sortedStars.length).toBeGreaterThan(0);

    for (let index = 1; index < sortedStars.length; index += 1) {
      expect(sortedStars[index - 1]).toBeGreaterThanOrEqual(sortedStars[index]);
    }
  });
});
