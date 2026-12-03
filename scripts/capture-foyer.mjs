// Captures the still renderer's calibrated 1080 × 700 view. Its hit regions use this framing.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1080,height:700},deviceScaleFactor:1});
  await page.goto(new URL('last-showing.html?night=one',process.argv[2] || 'http://127.0.0.1:5173/').href);
  await page.locator('#showing-root[data-view="3d"]').waitFor();
  await page.waitForLoadState('networkidle');
  await page.addStyleTag({content:'#showing-opening,#showing-hud {visibility:hidden!important}'});
  await page.screenshot({path:fileURLToPath(new URL('../public/scenery/baked/foyer-still.jpg',import.meta.url)),quality:92});
} finally {await browser.close();}
