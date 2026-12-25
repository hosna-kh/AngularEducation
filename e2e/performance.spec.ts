import { test, expect } from '@playwright/test';
import { fixture, prose } from './content-fixtures';

test('optimized content timing and stream budget', async ({page}) => {
  test.setTimeout(90000);
  const runs: number[] = [];
  for (let i=0;i<5;i++) {
    await fixture(page);
    await page.waitForFunction(() => !!window.update);
    runs.push(await page.evaluate(async sample => {
      const now = performance.now();
      window.update(sample);
      while (!document.querySelector('.hljs-keyword')) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now()-now;
    },prose));
  }
  console.log('Cold prose and grammar ms',runs);
  const result = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const longTasks: number[] = [];
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) longTasks.push(entry.duration);
    });
    observer.observe({type:'longtask'});
    window.update('~~~ts\n'+'a'.repeat(40000),true);
    await new Promise(resolve => setTimeout(resolve,200));
    const large = performance.now();
    window.update('~~~ts\n'+'a'.repeat(40000)+'\n~~~');
    while (document.querySelector('pre')?.textContent?.length !== 40000) await frame();
    await frame();
    const largeMs = performance.now()-large;
    window.update('');
    await frame(); await frame();
    const initial = {...window.metrics};
    const start = performance.now();
    const latency: number[] = [];
    const times: number[] = [];
    let last = 0;
    let active = true;
    let painted = 0;
    const watch = () => {
      const visible = document.querySelector('markdown-view p')?.textContent?.length ?? 0;
      while (last < painted) latency.push(performance.now()-times[last++]!);
      painted = visible;
      if (active) requestAnimationFrame(watch);
    };
    watch();
    let source = '## Example\n\n~~~ts\nconst n = 1;\n~~~\n\n';
    for (let i=0;i<1500;i++) {
      const wait = start + i*20 - performance.now();
      if (wait>0) await new Promise(resolve => setTimeout(resolve,wait));
      times.push(performance.now());
      source += 'x';
      window.update(source,true);
    }
    window.update(source);
    await frame(); await frame(); await frame();
    active = false;
    observer.disconnect();
    latency.sort((a,b) => a-b);
    return {duration: performance.now()-start, largeMs, longTasks, visible:last,
      p95:latency[Math.floor(latency.length*.95)], max: latency.at(-1),
      renders: window.metrics.renders-initial.renders, highlights:window.metrics.highlights-initial.highlights};
  });
  console.log('Stream evidence',JSON.stringify(result));
  expect(result.visible).toBe(1500);
  expect(result.highlights).toBe(1);
  expect(result.renders).toBeLessThanOrEqual(301);
  expect(result.p95).toBeLessThanOrEqual(200);
  expect(result.longTasks.filter(n=>n>50)).toEqual([]);
});
