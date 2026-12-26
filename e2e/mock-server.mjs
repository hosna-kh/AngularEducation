// Playwright process only. Application startup always constructs the ordinary mock.
import { setTimeout as sleep } from 'node:timers/promises';
import { readConfig } from '../server/dist/server/src/config.js';
import { createApi } from '../server/dist/server/src/http.js';
import { MockProvider } from '../server/dist/server/src/ai/mock.js';

const config = readConfig(process.env);
class BrowserFixture extends MockProvider {
  async *generate(request) {
    const {signal, messages} = request;
    const question = messages.at(-1).content;
    if (question === 'fixture:partial') {
      yield* new MockProvider(100,'partialError').generate(request);
      return;
    }
    if (question === 'fixture:format') {
      for (const text of ['## Sample\n\nGrowing',' paragraph\n\n- one\n- two\n\n| A | B |\n',
        '|---|---|\n| a | b |\n\n~~','~ts\nconst n = 1;\n','~~~\n\n[bad](java',
        'script:alert(1))\n\n<img src=x on','error=alert(1)>\n\n![remote](https://invalid.test/image)\n\n~~~js\nconst unfinished = 1;']) {
        await sleep(220,undefined,{signal});
        yield {type:'text',text};
      }
      await sleep(3000,undefined,{signal});
    } else if (question === 'fixture:timing') {
      yield {type:'text',text:'~~~ts\nconst n = 1;\n~~~\n\n'};
      const start = performance.now();
      for (let i=0;i<1500;i++) {
        await sleep(Math.max(1,start + 20*(i+1) - performance.now()),undefined,{signal});
        yield {type:'text',text:String(Date.now()%10000).padStart(4,'0')+' '};
      }
    } else {
      yield* super.generate(request);
      return;
    }
    yield {type:'finish',reason:'stop'};
  }
}
const api = createApi(config,new BrowserFixture(config.delayMs));
process.once('SIGINT',api.shutdown);
process.once('SIGTERM',api.shutdown);
api.listen(config.port,config.host);
