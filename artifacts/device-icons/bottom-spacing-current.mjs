import { chromium, expect } from '../../../aio-life-mobile/node_modules/@playwright/test/index.mjs';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { setup } = require('../../../aio-life-mobile/tests/e2e/qa-records-fixtures.js');
const catalog = require('../../../aio-life-mobile/src/services/icons/catalog.generated.json');
const out = 'artifacts/bottom-spacing';
const typeId = '9223372036854775807';
const types = [
  {id:typeId,dictLabel:'手机',icon:'solar:smartphone-line-duotone',color:'#1890ff'},
  {id:'81',dictLabel:'电脑',icon:'solar:laptop-2-line-duotone',color:'#52c41a'},
  {id:'82',dictLabel:'其他',icon:'',color:null},
];
const rows = [
  {name:'随身手机',type:typeId}, {name:'工作笔记本电脑，包含较长的设备名称',type:'81'},
  {name:'未设置分类图标',type:'82'}, {name:'分类已移除',type:'missing'},
  {name:'手动上传图片',type:typeId,fileId:'photo'}, {name:'图片损坏后的分类回退',type:'81',fileId:'broken'},
].map((r,i)=>({id:String(100+i),purchasePrice:1000,purchaseDate:'2026-09-01',status:'1',spec:'模拟配置',...r}));
const picture='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" rx="20" fill="#dbeafe"/><rect x="75" y="15" width="50" height="120" rx="8" fill="#2563eb"/></svg>';
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try {
 for (const app of (process.env.VERIFY_APP ? [process.env.VERIFY_APP] : ['web','mobile'])) {
  const origin=app==='web'?'http://127.0.0.1:5666':'http://127.0.0.1:5180';
  console.log('start',app);
  const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(20000);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  let release; let hold = new Promise(resolve=>release=resolve); let fixed=false;
  if(app==='mobile') await setup(page,origin);
  const fixtures={
   '/auth/login':{accessToken:'synthetic-device-token'},
   '/user/info':{id:'7',userId:'7',username:'fixture',realName:'模拟用户',roles:['admin'],homePath:'/my-hub/device'},
   '/auth/codes':['admin'], '/auth/secondary-lock/menus':[],
   '/message/unread-count':{count:0}, '/menu/visuals':{menus:[],cards:{}},
   '/menu/preferences':{menus:[],hiddenMenuIds:[]}, '/auth/wechat/web/capabilities':{enabled:false},
   '/menu/all':[{name:'MyHub',path:'/my-hub',component:'BasicLayout',meta:{title:'生活'},children:[{name:'Device',path:'/my-hub/device',component:'my-hub/device/index',meta:{title:'设备',menuId:'1'}}]}],
  };
  await page.route('**/api/**',async route=>{
   const u=new URL(route.request().url()); if (!u.pathname.startsWith('/api/')) return route.fallback(); const path=u.pathname.replace(/^\/api/,'');
   if(path.startsWith('/file/preview/')) {
    if(hold) await Promise.race([hold, new Promise(resolve=>setTimeout(resolve,10000))]);
    return route.fulfill({contentType:'image/svg+xml',body:path.endsWith('/broken')&&!fixed?'broken-image':picture});
   }
   let data;
   if(path==='/device/query') data={items:rows,total:rows.length};
   else if (path.startsWith('/device/')) data=rows.find(row => path.endsWith('/' + row.id));
   else if(path.endsWith('/getByDictType')) data={dictDetailList:u.searchParams.get('dictType')==='device_type'?types:[{id:'1',dictValue:'1',value:'1',dictLabel:'使用中',label:'使用中'}]};
   else if(app==='mobile') return route.fallback();
   else data=fixtures[path]??[];
   return route.fulfill({json:{code:0,message:null,data}});
  });
  if(app==='web') {
   console.log('login nav'); await page.goto(origin+'/auth/login'); console.log('login form');
   await page.locator('input:not([type="password"])').first().fill('fixture');
   await page.locator('input[type="password"]').fill('fixture-password');
   await page.locator('button').filter({hasText:/^登录$/}).click(); console.log('clicked login',page.url());
   await page.waitForURL('**/my-hub/device', {waitUntil:'domcontentloaded'});
  } else await page.goto(origin+'/#/pages/goods/devices', {waitUntil:'domcontentloaded'});
  release(); hold = null;
  const cards = page.locator('.electronics-card');
  await expect(cards).toHaveCount(rows.length);
  await expect(page.locator('.global-floating-btn')).toBeVisible();
  const menu = page.getByRole('menuitem', {name: '设备', exact: true});
  if (await menu.isVisible()) await menu.click();
  await cards.last().scrollIntoViewIfNeeded();
  await page.screenshot({path: out + '/web-device.png'});
  await cards.first().click();
  await expect(page.getByRole('dialog', {name: '编辑设备'})).toBeVisible();
  await expect(page.getByRole('dialog', {name: '编辑设备'}).locator('input').first()).toHaveValue(rows[0].name);
  await page.screenshot({path: out + '/web-device-edit.png'});
  await page.reload();
  await expect(cards).toHaveCount(rows.length);
  await page.locator('.global-floating-btn').click();
  await expect(page.getByRole('dialog', {name: '新增设备'})).toBeVisible();
  await expect(page.getByRole('dialog', {name: '新增设备'}).locator('input').first()).toBeVisible();
  console.log('Web 设备列表 6 条，编辑及新增弹窗已打开');
 }
} catch(e) { console.error(e); process.exitCode=1; } finally {await browser.close();}
