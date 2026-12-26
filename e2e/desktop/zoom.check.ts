import {test,expect,chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';

import {join} from 'node:path';

for(const percent of [100,110,125,150,175,200]){
  test('desktop reflow at native '+percent+' percent browser zoom',async({},info)=>{

    const profile=info.outputPath('profile');
    await mkdir(join(profile,'Default'),{recursive:true});
    const ratio=percent/100;
    const zoom=Math.log(ratio)/Math.log(1.2);
    await writeFile(join(profile,'Default','Preferences'),JSON.stringify({
      partition:{default_zoom_level:{x:zoom},per_host_zoom_levels:{x:{'127.0.0.1':{zoom_level:zoom}}}},
    }));
    const context=await chromium.launchPersistentContext(profile,{
      channel:'msedge',viewport:null,args:['--window-size=1440,960','--force-device-scale-factor=1'],
    });
    try{
      const page=await context.newPage();
      await page.goto('http://127.0.0.1:4200/articles/animations');
      await expect(page.locator('notice-example')).toBeVisible();
      const dimensions=await page.evaluate(()=>({ratio:devicePixelRatio,width:innerWidth,
        scroll:document.documentElement.scrollWidth}));
      console.log('Native zoom',dimensions);
      expect(dimensions.ratio).toBeCloseTo(ratio);
      expect(dimensions.scroll).toBe(dimensions.width);
      if(dimensions.width<960) await page.getByLabel('Open AI panel').click();
      await expect(page.getByLabel('Programming question')).toBeInViewport();
      await expect(page.getByLabel('Dismiss AI panel')).toBeInViewport();
      await expect(page.locator('#panel .action')).toBeInViewport();
      expect(await page.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    }finally{await context.close();}
  });
}
