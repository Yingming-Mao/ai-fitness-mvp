import {test, expect, type Page} from '@playwright/test';
import {createHash} from 'node:crypto';

const origin = 'https://workouts.example.org';
const profile = {supabaseUrl:origin, publishableKey:'sb_publishable_publictest'};
const email = 'native-test@example.org';
const user = {id:'00000000-0000-4000-8000-000000000012', email, aud:'authenticated', role:'authenticated'};
const token = [Buffer.from('{"alg":"HS256"}').toString('base64url'), Buffer.from(JSON.stringify({
  sub:user.id,exp:Math.floor(Date.now()/1000)+3600,
})).toString('base64url'), Buffer.from('mock').toString('base64url')].join('.');
const session = {access_token:token, refresh_token:'test-refresh', expires_in:3600, token_type:'bearer', user};
const callback = 'io.github.yingmingmao.aifitness://auth/callback?code=11111111-2222-4333-a444-555555555555';

async function simulateDevice(page: Page) {
  await page.addInitScript(() => {
    const win = window as any;
    win.androidBridge = {};
    win.Capacitor = {
      PluginHeaders:[{name:'App',methods:[{name:'getLaunchUrl',rtype:'promise'},{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]}],
      nativeCallback:(_plugin: string, method: string, {eventName}: {eventName:string}, cb: (event: unknown) => void) => {
        if (method === 'addListener' && eventName === 'appUrlOpen') win.receiveAppUrl = cb;
        return Promise.resolve('listener');
      },
      nativePromise:(_plugin:string, method:string) => Promise.resolve(method === 'getLaunchUrl' && sessionStorage.getItem('testLaunchUrl')
        ? {url:sessionStorage.getItem('testLaunchUrl')} : undefined),
    };
  });
}

async function configure(page: Page, nativeRedirect: boolean) {
  await page.goto('/');
  await expect(page.getByRole('button',{name:'开始训练'})).toBeVisible();
  await page.getByRole('button',{name:'云端账号'}).click();
  await page.getByLabel('或粘贴配置').fill(JSON.stringify({...profile,nativeRedirect}));
  await page.getByRole('button',{name:'检查配置'}).click();
  await expect(page.getByText(origin,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'连接此服务'}).click();
  await page.getByLabel('邮箱地址').fill(email);
  await page.getByRole('button',{name:'发送登录邮件'}).click();
  await expect(page.getByRole('heading',{name:'查看登录邮件'})).toBeVisible();
}

for (const path of ['email link','cold callback','warm callback'] as const) {
  test('native cloud login with ' + path, async ({page}) => {
    await simulateDevice(page);
    const authRequests: {url: URL; body:any}[] = [];
    await page.route(origin + '/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const data = req.method() === 'POST' ? req.postDataJSON() : null;
      let response: unknown = [];
      if (url.pathname === '/auth/v1/user') response = user;
      else if (url.pathname === '/auth/v1/otp') response = {};
      else if (url.pathname === '/auth/v1/verify' || url.pathname === '/auth/v1/token') response = session;
      if (data && url.pathname.startsWith('/auth/')) authRequests.push({url,body:data});
      await route.fulfill({json:response, headers:{'access-control-allow-origin':'*'}});
    });
    await configure(page, path !== 'email link');
    if (path === 'email link') {
      const input = page.getByLabel('邮件链接或验证码');
      await input.fill('https://other.example.org/auth/v1/verify?type=magiclink&token='+'a'.repeat(64));
      await page.getByRole('button',{name:'验证并登录'}).click();
      await expect(page.getByRole('status')).toContainText('原始登录链接');
      expect(authRequests).toHaveLength(1);
      await input.fill(origin+'/auth/v1/verify?type=magiclink&token='+'c'.repeat(64));
      await page.getByRole('button',{name:'验证并登录'}).click();
    } else if (path === 'cold callback') {
      await page.evaluate(url => sessionStorage.setItem('testLaunchUrl',url), callback);
      await page.reload();
    } else {
      await page.evaluate(url => (window as any).receiveAppUrl({url}), callback);
    }
    await expect(page.getByRole('button',{name:'退出登录'})).toBeVisible();
    expect(authRequests).toHaveLength(2);
    if (path === 'email link') {
      expect(authRequests[1].body).toEqual({type:'magiclink', token_hash:'c'.repeat(64)});
    } else {
      expect(authRequests[1].url.searchParams.get('grant_type')).toBe('pkce');
      expect(authRequests[0].body.code_challenge).toBe(createHash('sha256').update(authRequests[1].body.code_verifier).digest('base64url'));
    }
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
    await page.reload();
    await expect(page.getByRole('button',{name:'退出登录'})).toBeVisible();
  });
}

test('switching service isolates saved sessions and unsent sets for identical user IDs', async ({page}) => {
  await simulateDevice(page);
  const newOrigin = 'https://workouts.example.net';
  const postedSets: unknown[] = [];
  const priorRequests: string[] = [];
  await page.route(origin+'/**', route => {
    priorRequests.push(route.request().url());
    return route.abort();
  });
  await page.route(newOrigin+'/**', route => {
    const {pathname} = new URL(route.request().url());
    if (pathname === '/rest/v1/workout_sets' && route.request().method() === 'POST') postedSets.push(route.request().postDataJSON());
    let result: unknown = [];
    if (pathname.endsWith('/otp')) result = {};
    if (pathname.endsWith('/verify')) result = session;
    if (pathname.endsWith('/user')) result = user;
    return route.fulfill({json:result});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'云端账号'}).click();
  // Simulate stored data from an earlier connection that used the same user UUID.
  const previous = 'fitness:native:'+origin+':';
  await page.evaluate(({previous,session,user}) => {
    localStorage.setItem(previous+'auth',JSON.stringify({...session,expires_at:Math.floor(Date.now()/1000)+3600}));
    localStorage.setItem(previous+'fitness:queue:v1',JSON.stringify([{user_id:user.id,client_event_id:'old-event'}]));
  },{previous,session,user});
  await page.getByLabel('选择配置文件').setInputFiles({
    name:'training.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...profile,supabaseUrl:newOrigin})),
  });
  await expect(page.getByText(newOrigin,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'连接此服务'}).click();
  await page.getByLabel('邮箱地址').fill(email);
  await page.getByRole('button',{name:'发送登录邮件'}).click();
  await page.getByLabel('邮件链接或验证码').fill('123456');
  await page.getByRole('button',{name:'验证并登录'}).click();
  await expect(page.getByRole('button',{name:'退出登录'})).toBeVisible();
  await page.getByTitle('同步数据').click();
  await expect(page.locator('.sync')).toHaveText('云端已同步');
  expect(postedSets).toEqual([]);
  expect(priorRequests).toEqual([]);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]').length,previous+'fitness:queue:v1')).toBe(1);
});

test('native cloud workout syncs a set after reconnect and rereads it from the server history', async ({page,context}) => {
  await simulateDevice(page);
  const exercise = {id:'chest_press',name:'器械推胸',muscle:'胸',unit:'machine_total',targetSets:2,targetReps:8,weight:32,restSec:90};
  const plan = {id:'00000000-0000-4000-8000-000000000021',title:'周三推胸',scheduled_on:'2026-11-18',exercises:[exercise]};
  const sets: {id:string; user_id:string; session_id:string; client_event_id:string; weight_kg:number; reps:number}[] = [];
  let workout: {id:string; status:string; started_at:string; plan_snapshot:typeof plan} | null = null;
  let historyReads = 0;
  await page.route(origin+'/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    let result: unknown = [];
    if (url.pathname === '/auth/v1/otp') result = {};
    if (url.pathname === '/auth/v1/verify') result = session;
    if (url.pathname === '/auth/v1/user') result = user;
    if (url.pathname.startsWith('/rest/')) {
      expect(req.headers().authorization).toBe('Bearer '+token);
      if (url.pathname.endsWith('/exercises')) result = [{...exercise,weight_unit:exercise.unit}];
      if (url.pathname.endsWith('/workout_plans')) result = [plan];
      if (url.pathname.endsWith('/workout_sets')) {
        if (req.method() === 'POST') {
          const row = req.postDataJSON();
          expect(row.user_id).toBe(user.id);
          expect(row.session_id).toBe(workout!.id);
          if (!sets.some(set => set.client_event_id === row.client_event_id)) sets.push(row);
          result = null;
        } else result = sets;
      }
      if (url.pathname.endsWith('/workout_sessions')) {
        if (req.method() === 'POST') {
          const insertion = req.postDataJSON();
          expect(insertion.user_id).toBe(user.id);
          expect(insertion.plan_id).toBe(plan.id);
          workout = {id:insertion.id,status:'active',started_at:new Date().toISOString(),plan_snapshot:plan};
          result = workout;
        } else if (req.method() === 'PATCH') {
          expect(url.searchParams.get('id')).toBe('eq.'+workout!.id);
          workout!.status = req.postDataJSON().status;
          result = null;
        } else if (url.searchParams.get('select')?.includes('workout_sets')) {
          historyReads++;
          result = workout ? [{...workout,workout_sets:sets}] : [];
        } else if (url.searchParams.has('plan_id')) result = workout ? [{id:workout.id}] : [];
        else result = workout;
      }
    }
    await route.fulfill({json:result});
  });

  await configure(page, false);
  await page.getByLabel('邮件链接或验证码').fill('123456');
  await page.getByRole('button',{name:'验证并登录'}).click();
  await expect(page.getByLabel('训练计划')).toHaveValue(plan.id);
  await page.getByRole('button',{name:'开始训练'}).click();
  await expect(page.getByRole('button',{name:'完成这一组'})).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button',{name:'完成这一组'}).click();
  await expect(page.locator('.sync')).toContainText('1 组待同步');
  expect(sets).toHaveLength(0);
  await context.setOffline(false);
  await page.getByTitle('同步数据').click();
  await expect.poll(() => sets.length).toBe(1);
  expect(sets[0]).toMatchObject({weight_kg:32,reps:8,user_id:user.id});
  await expect(page.locator('.sync')).toContainText('云端已同步');
  await page.getByRole('button',{name:'结束训练并同步'}).click();
  await expect(page.locator('.session-record')).toContainText('已结束');
  const beforeReload = historyReads;
  await page.evaluate(org => {
    const prefix = 'fitness:native:'+org+':fitness:';
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key);
  }, origin);
  await page.reload();
  await page.getByRole('button',{name:'记录',exact:true}).click();
  await expect.poll(() => historyReads).toBeGreaterThan(beforeReload);
  await page.locator('.session-record>summary').click();
  await page.locator('.exercise-record>summary').click();
  await expect(page.locator('.set-record')).toContainText('第 1 组 · 32 kg × 8');
});
