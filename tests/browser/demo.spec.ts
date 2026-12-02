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

test('personal plans persist offline, show the last actual workout, and retain historical targets', async ({page, context}) => {
  await page.goto('/?demo=1');
  await expect(page.getByRole('region', {name:'上次训练'})).toHaveCount(0);
  await page.getByRole('button', {name:'改成我的计划'}).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('计划名称', {exact:true}).fill('我的上肢日');
  await editor.getByLabel('器械推胸 每组次数').fill('12');
  await editor.getByRole('button', {name:'移除高位下拉'}).click();
  await editor.getByLabel('添加动作', {exact:true}).selectOption('custom');
  await editor.getByLabel('动作名称', {exact:true}).fill('侧桥');
  await editor.getByLabel('记录方式').selectOption('duration');
  await editor.getByRole('button', {name:'添加到计划'}).click();
  await editor.getByLabel('侧桥 每组秒数').fill('35');
  await page.setViewportSize({width:320, height:760});
  expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await editor.getByRole('button', {name:'保存计划'}).click();
  await expect(page.getByRole('heading', {name:'我的上肢日'})).toBeVisible();
  await page.reload(); await expect(page.getByRole('heading', {name:'我的上肢日'})).toBeVisible();
  await page.getByRole('button', {name:'开始训练'}).click();
  await page.getByLabel('实际次数或秒数').fill('8');
  await page.getByRole('button', {name:'完成这一组'}).click();
  await page.getByRole('button', {name:'侧桥', exact:true}).click();
  await expect(page.getByLabel('实际次数或秒数')).toHaveValue('35');
  await page.getByLabel('实际次数或秒数').fill('31');
  await page.getByRole('button', {name:'完成这一组'}).click();
  await page.getByRole('button', {name:'结束训练', exact:true}).click();
  await expect(page.getByRole('heading', {name:'训练记录'})).toBeVisible();
  await page.reload(); const last = page.getByRole('region', {name:'上次训练'});
  await expect(last).toContainText('我的上肢日'); await expect(last).toContainText('20 kg × 8 次'); await expect(last).toContainText('31 秒');
  await page.getByRole('button', {name:'编辑计划'}).click();
  await editor.getByLabel('计划名称', {exact:true}).fill('周三训练');
  await editor.getByLabel('器械推胸 每组次数').fill('9');
  await editor.getByRole('button', {name:'移除侧桥'}).click();
  await editor.getByRole('button', {name:'保存计划'}).click();
  await page.getByLabel('选择计划', {exact:true}).selectOption('example-plan');
  await page.getByRole('button', {name:'记录',exact:true}).click();
  const recent = page.locator('.demo-session').first(); await expect(recent).toContainText('我的上肢日');
  await recent.getByRole('button', {name:'生成复盘文本'}).click();
  await expect(recent.getByRole('textbox')).toHaveValue(/器械推胸（目标 2 组 × 12 次）[\s\S]*20 kg × 8 次[\s\S]*平板支撑（目标 2 组 × 30 秒）\n本次无已记录组[\s\S]*侧桥（目标 2 组 × 35 秒）[\s\S]*31 秒/);
  await page.getByRole('button', {name:'计划',exact:true}).click();
  await page.getByLabel('选择计划', {exact:true}).selectOption({label:'周三训练'});
  await page.getByRole('button', {name:'开始训练'}).click();
  await expect(page.getByLabel('实际次数或秒数')).toHaveValue('9');
  await expect(page.locator('.last')).toContainText('20 kg × 8 次');
});

test('existing v1 sessions resume with the original example plan snapshot', async ({page}) => {
  await page.addInitScript(() => {
    const key = 'ai-fitness:public-demo:v1';
    if (localStorage.getItem(key)) return;
    const startedAt = '2026-01-25T11:00:00Z';
    localStorage.setItem(key, JSON.stringify([{id:'old-active', startedAt, finished:false,
      sets:[{exercise:'chest_press',weight:20,reps:7,rpe:null,completedAt:startedAt}]}]));
  });
  await page.goto('/?demo=1');
  await expect(page.locator('.upper')).toContainText('第 2 / 2 组');
  await page.getByRole('button', {name:'结束训练',exact:true}).click();
  await expect(page.getByRole('heading', {name:'训练记录'})).toBeVisible();
  await page.reload(); const last=page.getByRole('region', {name:'上次训练'});
  await expect(last).toContainText('全身力量 A'); await expect(last).toContainText('20 kg × 7 次');
});
