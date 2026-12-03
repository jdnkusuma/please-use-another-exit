import { expect, test } from '@playwright/test';

test('the same daily escape works with WebGL disabled', async ({ page }) => {
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type:string, ...args:unknown[]) {
      return type.includes('webgl') ? null : Reflect.apply(get,this,[type,...args]);
    } as typeof get;
  });
  await page.goto('/last-showing.html?night=one');
  const root=page.locator('#showing-root');
  const tap=(id:string)=>page.locator(`#showing-still [data-action="${id}"]`).click();
  await expect(root).toHaveAttribute('data-view','still');
  await tap('pushBar');await tap('ticket');await tap('lightCounter');await tap('lightCounter');
  await expect(root).toHaveAttribute('data-ticket-light','moon,bell');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Film archive'}).click();
  await tap('drawer-bell-moon');
  await expect(page.locator('[data-action="reel"]')).toHaveCount(0);
  await tap('drawer-moon-bell');await tap('reel');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await tap('projectorBody');await tap('spindle');await tap('projectorSwitch');
  for(let n=0;n<13;n++) await tap('trackRight');
  for(let n=0;n<23;n++) await tap('collarRight');
  await expect(root).toHaveAttribute('data-released','true');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await tap('pushBar');
  await expect(root).toHaveAttribute('data-escaped','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});

test('losing a live graphics context keeps the ticket and the exit playable', async ({ page }) => {
  await page.goto('/last-showing.html?night=one');
  const root=page.locator('#showing-root');
  await expect(root).toHaveAttribute('data-view',/3d|still/);
  test.skip(await root.getAttribute('data-view')!=='3d','Host browser started in the still view');
  const point=await page.evaluate(()=> (window as unknown as {__lastShowing:{project(id:string):{x:number;y:number}}}).__lastShowing.project('pushBar'));
  await page.mouse.click(point.x,point.y);
  await expect(root).toHaveAttribute('data-ticket-location','floor');
  await page.evaluate(()=>{
    const canvas=document.querySelector('canvas')!;
    const extension=canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (extension) extension.loseContext();
    else canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}));
  });
  await expect(root).toHaveAttribute('data-view','still');
  await page.getByRole('button',{name:'Pick up ticket'}).click();
  await expect(root).toHaveAttribute('data-held','ticket');
});
