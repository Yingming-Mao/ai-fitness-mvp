import {test,expect} from '@playwright/test';
test('mobile save, history, offline reload and reconnect retry (mock Supabase)',async({page,context})=>{
 const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'test@example.com'};
 const rows:any[]=[];
 const catalog:any[]=[{id:'leg_press',name:'腿举机',muscle:'腿/臀',weight_unit:'machine_total'}];
 const activities:any[]=[{id:'activity-test',activity_type:'swimming',started_at:'2026-11-07T08:00:00+08:00',duration_sec:1800,distance_m:1000,source:'apple_health',source_detail:'测试来源',notes:'轻松游',active_energy_kcal:null,avg_heart_rate:null,rpe:null}];
 const plan={id:'00000000-0000-4000-8000-000000000003',title:'计划测试',scheduled_on:'2026-11-07',notes:'',exercises:[{id:'leg_press',name:'腿举机',muscle:'腿/臀',unit:'machine_total',targetSets:3,targetReps:10,weight:26,restSec:90}]};
 const plans:any[]=[{...plan,revision:1}];
 await context.addInitScript(({user})=>{
  if(!localStorage.getItem('sb-fitness-test-auth-token'))localStorage.setItem('sb-fitness-test-auth-token',JSON.stringify({access_token:'test-token',refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user}));
  const original=window.fetch.bind(window);
  window.fetch=async(input,init)=>{
   const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
   if(!url.startsWith('https://fitness-test.supabase.co/'))return original(input,init);
   if(!navigator.onLine)throw new TypeError('Offline');
   const result=await (window as any).mockSupabase(url,init?.method||'GET',init?.body);
   return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
  };
 },{user});
 await page.exposeFunction('mockSupabase',(url:string,method:string,body:string)=>{
  if(url.includes('/auth/'))return user;
  if(url.includes('issue_fitness_agent_token'))return 'a'.repeat(64);
  if(url.includes('revoke_fitness_agent_token'))return null;
  if(url.includes('create_personal_exercise')){const e={...JSON.parse(body).p_payload,id:'custom_qa'};catalog.push(e);return e}
  if(url.includes('save_manual_activity')){const row={...JSON.parse(body).p_record,source:'user_reported',source_detail:'手机手动记录'};activities.unshift(row);return row}
  if(url.includes('/activities'))return activities;
  if(url.includes('/exercises'))return catalog;
  if(url.includes('workout_plans')){
   if(method==='POST'){const p={...JSON.parse(body),id:crypto.randomUUID(),revision:1};plans.unshift(p);return p}
   if(method==='PATCH'){const id=new URL(url).searchParams.get('id')?.slice(3);const p=plans.find(x=>x.id===id);Object.assign(p,JSON.parse(body),{revision:p.revision+1});return p}
   return plans;
  }
  if(url.includes('workout_sessions')&&url.includes('plan_id='))return [];
  if(url.includes('workout_sessions')&&url.includes('workout_sets'))return [{id:'00000000-0000-4000-8000-000000000002',started_at:'2026-11-07T08:00:00Z',status:'active',plan_snapshot:plan,workout_sets:rows}];
  if(url.includes('workout_sessions'))return {id:'00000000-0000-4000-8000-000000000002',plan_snapshot:plan,status:'active'};
  if(method==='POST'){
   const row=JSON.parse(body);if(!rows.some(r=>r.client_event_id===row.client_event_id))rows.push(row);
   return null;
  }
  return rows;
 });
 await page.goto('/');await expect(page.getByLabel('训练计划')).toHaveValue(plan.id);
 await expect(page.getByText('Codex 连接',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'生成连接码'})).toHaveCount(0);
 await page.locator('.account-settings summary').click();
 await expect(page.getByRole('link',{name:'ChatGPT 授权管理'})).toHaveAttribute('href','https://fitness-bridge.example.com');
 await page.getByRole('button',{name:'本地 MCP 连接'}).click();
 await page.getByRole('button',{name:'生成新连接码'}).click();
 await expect(page.getByLabel('本地连接码',{exact:true})).toHaveValue('a'.repeat(64));
 await page.getByRole('button',{name:'本地 MCP 连接'}).click();
 await expect(page.getByLabel('本地连接码',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'本地 MCP 连接'}).click();
 await page.getByRole('button',{name:'撤销连接码'}).click();
 await expect(page.getByText('旧连接码已撤销。')).toBeVisible();
 await page.locator('.account-settings summary').click();
 await page.screenshot({path:'test-results/plan-picker.png',fullPage:true});
 await page.getByRole('button',{name:'新建计划',exact:true}).click();
 await page.getByRole('button',{name:'自定义动作',exact:true}).click();
 await page.getByLabel('自定义动作名称').fill('靠墙静蹲');
 await page.getByLabel('自定义训练部位').fill('腿');
 await page.getByLabel('重量口径').selectOption('bodyweight');
 await page.getByLabel('记录方式').selectOption('duration');
 await page.getByRole('button',{name:'创建并添加动作'}).click();
 await expect(page.getByLabel('靠墙静蹲 每组秒数')).toHaveValue('40');
 await page.getByRole('button',{name:'移除靠墙静蹲'}).click();
 await page.getByLabel('计划名称',{exact:true}).fill('手动腿部训练');
 await page.getByLabel('添加动作',{exact:true}).selectOption('leg_press');
 await page.getByRole('button',{name:'添加所选动作'}).click();
 await page.getByLabel('腿举机 建议重量 kg').fill('26');
 await page.setViewportSize({width:320,height:844});
 expect(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.screenshot({path:'test-results/plan-editor-mobile.png',fullPage:true});
 await context.setOffline(true);
 await page.getByRole('button',{name:'保存计划',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('请联网后保存');
 await expect(page.getByLabel('计划名称',{exact:true})).toHaveValue('手动腿部训练');
 await context.setOffline(false);
 await page.getByRole('button',{name:'保存计划',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'编辑',exact:true}).click();
 await page.getByLabel('计划名称',{exact:true}).fill('调整后的训练');
 await page.getByRole('button',{name:'保存计划',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'复制计划',exact:true}).click();
 await expect(page.getByLabel('计划名称',{exact:true})).toHaveValue('调整后的训练（副本）');
 await page.getByRole('button',{name:'保存计划',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(plans.length).toBe(3);
 await page.getByRole('button',{name:'开始训练',exact:true}).click();
 await page.getByRole('button',{name:'完成这一组',exact:true}).click();
 await expect.poll(()=>rows.length).toBe(1);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>{}));
 await context.setOffline(true);
 await page.getByRole('button',{name:'完成这一组',exact:true}).click();
 await expect(page.locator('.sync')).toContainText('1 组待同步');
 await page.reload();await expect(page.locator('.upper')).toContainText('第 3 / 3 组');
 await context.setOffline(false);
 await page.getByTitle('同步数据').click();await expect.poll(()=>rows.length).toBe(2);
 await expect(page.locator('.sync')).toContainText('云端已同步');
 for(let i=0;i<8;i++){
  await page.getByRole('button',{name:'记录',exact:true}).click();
  await expect(page.getByRole('heading',{name:'力量训练',exact:true})).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'有氧运动',exact:true})).toHaveCount(1);
  await page.getByRole('button',{name:'计划',exact:true}).click();
  await expect(page.locator('.training-history')).toHaveCount(0);
  await expect(page.locator('.activity-history')).toHaveCount(0);
 }
 await page.getByRole('button',{name:'记录',exact:true}).click();await expect(page.locator('.session-record')).toHaveCount(1);
 await expect(page.locator('.set-record').first()).not.toBeVisible();
 await page.locator('.session-record>summary').click();await page.locator('.exercise-record>summary').click();
 await expect(page.locator('.set-record')).toHaveCount(2);
 await expect(page.getByRole('heading',{name:'有氧运动'})).toBeVisible();
 await expect(page.locator('.activity-row')).toContainText('游泳');
 await expect(page.locator('.activity-row')).toContainText('Apple Health');
 await expect(page.locator('.activity-row')).toContainText('1.00 km');
 await expect(page.locator('.activity-row')).not.toContainText('kcal');
 await page.getByRole('button',{name:'补记运动'}).click();
 await page.getByLabel('运动类型',{exact:true}).selectOption('cycling');
 await page.getByLabel('运动开始时间').fill('2026-11-01T18:00');
 await page.getByLabel('运动时长').fill('60');
 await page.getByLabel('运动距离').fill('20000');
 await page.setViewportSize({width:320,height:844});
 expect(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.screenshot({path:'test-results/manual-activity-mobile.png',fullPage:true});
 await context.setOffline(true);
 await page.getByRole('button',{name:'保存运动记录'}).click();
 await expect(page.getByRole('alert')).toContainText('请联网后保存');
 await context.setOffline(false);
 await page.getByRole('button',{name:'保存运动记录'}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.locator('.activity-row').filter({hasText:'骑行'})).toContainText('20.00 km');
 await expect(page.locator('.activity-row').filter({hasText:'骑行'})).toContainText('手动记录');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/iphone-history.png',fullPage:true});
 await page.getByRole('button',{name:'计划',exact:true}).click();
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`test-results/training-${width}.png`,fullPage:true});
 }
 await page.getByRole('button',{name:'结束训练并同步',exact:true}).click();
 await expect(page.locator('.notice')).toContainText('训练结束');
 await page.getByRole('button',{name:'退出登录',exact:true}).click();
 await expect(page.getByRole('button',{name:'发送登录链接'})).toBeVisible();
 await expect(page.locator('.history')).toHaveCount(0);
});
