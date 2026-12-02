import {test, expect} from '@playwright/test';

test('demo records actual sets, reloads offline and exports without accessing cloud data', async ({page, context}) => {
  const external: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', request => {
    if (!request.url().startsWith('http://localhost:4175/')) external.push(request.url());
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('fitness:queue:v1')) localStorage.setItem('fitness:queue:v1', '["untouched"]');
  });
  await page.goto('/?demo=1');
  await expect(page.getByText('免登录体验 · 记录仅存于当前浏览器')).toBeVisible();
  await expect(page.getByRole('heading', {name:'全身力量 A'})).toBeVisible();
  await page.getByRole('button', {name:'开始训练'}).click();
  await page.getByRole('spinbutton', {name:'实际重量'}).fill('22.5');
  await page.getByRole('spinbutton', {name:'实际次数或秒数'}).fill('8');
  await page.getByLabel('RPE（可选）').selectOption('8');
  await page.getByRole('button', {name:'完成这一组'}).click();
  await expect(page.locator('.upper')).toContainText('第 2 / 2 组');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.upper')).toContainText('第 2 / 2 组');
  await page.getByRole('button', {name:'平板支撑', exact:true}).click();
  await page.getByRole('spinbutton', {name:'实际次数或秒数'}).fill('37');
  await page.getByRole('button', {name:'完成这一组'}).click();
  await page.getByRole('button', {name:'结束训练'}).click();
  await expect(page.getByRole('heading', {name:'训练记录'})).toBeVisible();
  const recent = page.locator('.demo-session').first();
  await expect(recent).toContainText('22.5 kg × 8 次 · RPE 8');
  await expect(recent).toContainText('37 秒');
  await expect(recent).toContainText('已结束');
  await recent.getByRole('button', {name:'生成复盘文本'}).click();
  await expect(recent.getByRole('textbox')).toHaveValue(/器械推胸[\s\S]+22.5 kg × 8 次 · RPE 8[\s\S]+平板支撑[\s\S]+37 秒/);
  await page.reload();
  await page.getByRole('button', {name:'记录', exact:true}).click();
  await expect(recent).toContainText('22.5 kg × 8 次 · RPE 8');
  expect(await page.evaluate(() => localStorage.getItem('fitness:queue:v1'))).toBe('["untouched"]');
  expect(external).toEqual([]);
  expect(pageErrors).toEqual([]);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width, height:844});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
