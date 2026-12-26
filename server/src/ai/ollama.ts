import type { ChatMessage } from '../../../contracts/chat.js';
import type { Generation, Provider, ProviderEvent } from './provider.js';
import { createHash } from 'node:crypto';

type Settings = {
  baseUrl: string;
  model: string;
  contextLength: number;
  maxOutputTokens: number;
  temperature: number;
};

const encoder = new TextEncoder();
const frameLimit = 64 * 1024;
const profiles = {
  qwen25: { family: 'qwen2.5-coder', contextKey: 'qwen2.context_length', hash: 'd5495a1e5db0611132a97e46a65dbb64a642a499421228b9c8b93229097fa9a4' },
  qwen35: { family: 'qwen3.5', contextKey: 'qwen35.context_length', hash: '7f0e529032c25183bcd66c7f238da2d377f43be754a94e2725a58c4e16d2ed67' },
} as const;
const markers = {
  systemStart:'<|im_start|>system\n', end:'<|im_end|>\n',
  userStart:'<|im_start|>user\n', assistantStart:'<|im_start|>assistant\n',
};

export function localBaseUrl(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Invalid Ollama URL'); }
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.port !== '11434' ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Ollama must use the local loopback endpoint');
  }
  return url.origin;
}

export class OllamaProvider implements Provider {
  readonly limits: { input: number; output: number; combined: number };
  lastStats?: {promptTokens:number; outputTokens:number; promptNanos:number; outputNanos:number};
  private readonly baseUrl: string;
  private verified?: Promise<void>;

  constructor(private readonly settings: Settings) {
    this.baseUrl = localBaseUrl(settings.baseUrl);
    this.limits = {
      input: settings.contextLength - settings.maxOutputTokens,
      output: settings.maxOutputTokens,
      combined: settings.contextLength,
    };
  }

  // Every UTF-8 byte is an upper bound of one tokenizer token. Render the
  // installed model's inspected Qwen chat template, including all wrappers.
  inputCost(instructions: string, messages: readonly ChatMessage[]) {
    let prompt = markers.systemStart + instructions + markers.end;
    for (const message of messages) {
      prompt += (message.role === 'user' ? markers.userStart : markers.assistantStart) +
        message.content + markers.end;
    }
    prompt += markers.assistantStart;
    return encoder.encode(prompt).length;
  }

  outputCost(text: string) {
    // Ollama reports the exact generated token count on its terminal event.
    // The shared generator validates that count before accepting completion.
    return 0;
  }

  private verifyModel(signal: AbortSignal) {
    this.verified ??= (async()=>{
      const response=await fetch(this.baseUrl+'/api/show',{
        method:'POST',redirect:'error',signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model:this.settings.model}),
      });
      if(!response.ok) throw new Error('Local Ollama model unavailable');
      const details=await response.json();
      const template=details?.template;
      const parent=details?.details?.parent_model;
      const profile = this.settings.model === 'qwen35-local:latest' ? profiles.qwen35 : profiles.qwen25;
      const modelContext=details?.model_info?.[profile.contextKey];
      if(typeof template!=='string' || typeof parent!=='string' ||
          !parent.toLowerCase().startsWith(profile.family) ||
          !Number.isSafeInteger(modelContext) || modelContext<this.settings.contextLength ||
          createHash('sha256').update(template).digest('hex')!==profile.hash) {
        throw new Error('Local Ollama model template is not reviewed');
      }
    })().catch(error=>{
      this.verified=undefined;
      throw error;
    });
    return this.verified;
  }

  async *generate(request: Generation): AsyncGenerator<ProviderEvent> {
    await this.verifyModel(request.signal);
    const messages = [{role:'system',content:request.instructions},...request.messages];
    let response: Response;
    try {
      response = await fetch(this.baseUrl + '/api/chat', {
        method:'POST', redirect:'error', signal:request.signal,
        headers:{'Content-Type':'application/json','Accept':'application/x-ndjson'},
        body:JSON.stringify({model:this.settings.model,messages,stream:true,
          ...(this.settings.model === 'qwen35-local:latest' ? {think:true} : {}),options:{
          num_ctx:this.settings.contextLength,
          num_predict:Math.min(this.settings.maxOutputTokens,request.maxOutputTokens),
          temperature:this.settings.temperature,
          truncate:false,
        }}),
      });
    } catch (error) {
      request.signal.throwIfAborted();
      throw new Error('Local Ollama request failed',{cause:error});
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(response.status === 404 ? 'Local Ollama model unavailable' : 'Local Ollama request rejected');
    }
    if (!response.headers.get('content-type')?.toLowerCase().includes('application/x-ndjson') ||
        !response.body) {
      await response.body?.cancel();
      throw new Error('Invalid local Ollama stream');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let pending = '';
    let size = 0;
    let finished = false;
    try {
      while (true) {
        const {done,value} = await reader.read();
        request.signal.throwIfAborted();
        if (done) break;
        for (let start=0;start<value.length;) {
          const newline=value.indexOf(10,start);
          const end=newline<0?value.length:newline+1;
          size+=end-start;
          if(size>frameLimit) throw new Error('Oversized local Ollama frame');
          pending+=decoder.decode(value.subarray(start,end),{stream:true});
          start=end;
          if(newline<0) continue;
          size=0;
          const line=pending.endsWith('\r\n')?pending.slice(0,-2):pending.slice(0,-1);
          pending='';
          if(!line) continue;
          const event=JSON.parse(line);
          if(event.error) throw new Error('Local Ollama generation failed');
          const thinking=event.message?.thinking;
          if(thinking!==undefined && typeof thinking!=='string') throw new Error('Malformed thinking content');
          const text=event.message?.content;
          if(text!==undefined) {
            if(typeof text!=='string') throw new Error('Malformed local Ollama content');
            if(text) yield {type:'text',text};
          }
          if(event.done===true) {
            const reason=event.done_reason ?? 'stop';
            const stats={promptTokens:event.prompt_eval_count,outputTokens:event.eval_count,
              promptNanos:event.prompt_eval_duration,outputNanos:event.eval_duration};
            if(!Number.isSafeInteger(stats.outputTokens) || stats.outputTokens<0) {
              throw new Error('Missing local Ollama token accounting');
            }
            if(Object.values(stats).every(value=>Number.isSafeInteger(value) && value>=0)) this.lastStats=stats;
            if(reason==='stop') yield {type:'finish',reason:'stop',outputTokens:stats.outputTokens};
            else if(reason==='length') yield {type:'finish',reason:'length',outputTokens:stats.outputTokens};
            else throw new Error('Unexpected local Ollama finish reason');
            finished=true;
            if(start<value.length || pending) throw new Error('Data after local Ollama terminal event');
            break;
          }
          if(event.done!==false) throw new Error('Malformed local Ollama event');
        }
        if(finished) break;
      }
      if(decoder.decode() || pending || !finished) throw new Error('Interrupted local Ollama stream');
    } catch (error) {
      request.signal.throwIfAborted();
      throw error;
    } finally {
      if(!finished) void reader.cancel().catch(()=>undefined);
      reader.releaseLock();
    }
  }
}
