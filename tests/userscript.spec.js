const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const scriptPath = path.resolve(__dirname, '..', 'wallhaven-helper.user.js');
const fixtureUrl = pathToFileURL(path.resolve(__dirname, 'fixtures', 'wallhaven-search.html')).href;

async function loadFixtureWithScript(page) {
  await page.goto(fixtureUrl);
  await page.addScriptTag({ path: scriptPath });
}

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

async function getOrder(page) {
  return page.locator('ul.thumbs > li').evaluateAll((items) =>
    items.map((item) => item.getAttribute('data-seed'))
  );
}

test('shows persistent star badges and keeps the panel collapsed until hover', async ({ page }) => {
  await loadFixtureWithScript(page);

  const badges = page.locator('.whh-star-badge');
  await expect(badges).toHaveCount(4);
  await expect(badges.nth(0)).toHaveText('15');
  await expect(page.locator('#whh-panel-handle')).toBeVisible();
  await expect(page.locator('#whh-sort-button')).not.toBeInViewport();

  const handleBox = await page.locator('#whh-panel-handle').boundingBox();
  expect(handleBox).not.toBeNull();
  expect(handleBox.y).toBeGreaterThan(280);
  expect(handleBox.y).toBeLessThan(450);

  await openPanel(page);
  await expect(page.locator('#whh-sort-button')).toBeVisible();
  await expect(page.locator('#whh-filter-input')).toHaveValue('0');

  await page.mouse.move(0, 0);
  await expect(page.locator('#whh-sort-button')).not.toBeInViewport();
});

test('sorts loaded thumbnails by star count in descending order with stable ties', async ({ page }) => {
  await loadFixtureWithScript(page);
  await openPanel(page);

  await triggerSort(page);

  await expect.poll(() => getOrder(page)).toEqual(['beta', 'gamma', 'alpha', 'delta']);
});

test('filters thumbnails by minimum star threshold and can reset', async ({ page }) => {
  await loadFixtureWithScript(page);
  await openPanel(page);

  await setFilterValue(page, 20);
  await expect(page.locator('li[data-seed="alpha"]')).toBeHidden();
  await expect(page.locator('li[data-seed="delta"]')).toBeHidden();
  await expect(page.locator('li[data-seed="beta"]')).toBeVisible();
  await expect(page.locator('li[data-seed="gamma"]')).toBeVisible();
  await expect(page.locator('#whh-filter-status')).toContainText('>= 20 star');

  await resetFilter(page);
  await expect(page.locator('li[data-seed="alpha"]')).toBeVisible();
  await expect(page.locator('li[data-seed="delta"]')).toBeVisible();
  await expect(page.locator('#whh-filter-input')).toHaveValue('0');
});

test('applies the active filter to dynamically inserted thumbnails and keeps sorting manual', async ({ page }) => {
  await loadFixtureWithScript(page);
  await openPanel(page);

  await setFilterValue(page, 20);
  await expect(page.locator('li[data-seed="alpha"]')).toBeHidden();

  await page.evaluate(() => {
    const list = document.querySelector('ul.thumbs');
    const lowItem = document.createElement('li');
    lowItem.setAttribute('data-seed', 'epsilon');
    lowItem.innerHTML = `
      <figure class="thumb thumb-e5" data-wallpaper-id="e5">
        <a class="preview" href="https://wallhaven.cc/w/e5"></a>
        <div class="thumb-info">
          <span class="wall-res">5120 x 2880</span>
          <a class="wall-favs" data-href="https://wallhaven.cc/wallpaper/fav/e5">5<i class="fa fa-fw fa-star"></i></a>
        </div>
      </figure>
    `;

    const highItem = document.createElement('li');
    highItem.setAttribute('data-seed', 'zeta');
    highItem.innerHTML = `
      <figure class="thumb thumb-z6" data-wallpaper-id="z6">
        <a class="preview" href="https://wallhaven.cc/w/z6"></a>
        <div class="thumb-info">
          <span class="wall-res">3440 x 1440</span>
          <a class="wall-favs" data-href="https://wallhaven.cc/wallpaper/fav/z6">99<i class="fa fa-fw fa-star"></i></a>
        </div>
      </figure>
    `;

    list.append(lowItem, highItem);
  });

  await expect(page.locator('li[data-seed="epsilon"]')).toBeHidden();
  await expect(page.locator('li[data-seed="zeta"]')).toBeVisible();

  await expect.poll(() => getOrder(page)).toEqual(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta']);

  await triggerSort(page);

  await expect.poll(() => getOrder(page)).toEqual(['zeta', 'beta', 'gamma', 'alpha', 'delta', 'epsilon']);

  await resetFilter(page);
  await expect(page.locator('li[data-seed="epsilon"]')).toBeVisible();
  await expect.poll(() => getOrder(page)).toEqual(['zeta', 'beta', 'gamma', 'alpha', 'delta', 'epsilon']);
});

test('stays quiet on pages without thumbnails', async ({ page }) => {
  await page.setContent('<!DOCTYPE html><html><body><main><p>No thumbs here.</p></main></body></html>');
  await page.addScriptTag({ path: scriptPath });

  await expect(page.locator('#whh-control-panel')).toBeHidden();
  await expect(page.locator('.whh-star-badge')).toHaveCount(0);
});
