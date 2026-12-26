import { computed, Injectable, signal } from '@angular/core';
import type { ChatConfig, ChatAttachment } from '../../../../contracts/chat-types';
import { admit, bytes, prepare, type Outcome, type Turn } from './context';
import { ChatFailure, errors } from './protocol';
import { configuration, stream } from './stream-client';

type Active = {id:number; controller:AbortController; timer:ReturnType<typeof setTimeout>};
const unavailable = 'Cannot reach the local backend. Check the server and try again.';

@Injectable({providedIn:'root'})
export class Conversation {
  readonly config = signal<ChatConfig | null>(null);
  readonly setupError = signal('');
  readonly draft = signal('');
  readonly files = signal<ChatAttachment[]>([]);
  readonly reading = signal(false);
  private selection = 0;
  readonly validation = signal('');
  readonly turns = signal<readonly Turn[]>([]);
  readonly removed = signal(0);
  readonly status = computed(() => this.turns().at(-1)?.outcome ?? 'idle');
  readonly busy = computed(() => this.status() === 'connecting' || this.status() === 'streaming');
  private serial = 0;
  private active?: Active;
  private loading?: AbortController;

  async load() {
    if (this.config() || this.loading) return;
    this.setupError.set('');
    const controller = this.loading = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const config = await configuration(controller.signal);
      controller.signal.throwIfAborted();
      if (this.loading === controller) this.config.set(config);
    } catch (error) {
      if (this.loading === controller) this.setupError.set(error instanceof ChatFailure ? error.message : unavailable);
    } finally {
      clearTimeout(timer);
      if (this.loading === controller) this.loading = undefined;
    }
  }

  edit(value: string) {
    this.draft.set(value);
    this.validation.set('');
  }

  async attach(list: FileList | File[]) {
    const config = this.config();
    if (!config || this.reading() || this.busy()) return;
    const version = ++this.selection;
    this.reading.set(true);
    try {
      const next = [...this.files()];
      if (next.length + list.length > 5) throw Error('Attach up to five files.');
      let total = next.reduce((n,f)=>n+bytes(f.content),0);
      for (const file of Array.from(list)) {
        if (!/^[^/\\\x00-\x1f]+\.(ts|html|css|scss|json|txt|log)$/i.test(file.name)) throw Error('Unsupported file: ' + file.name);
        total += file.size;
        if (file.size > (config.maxAttachmentBytes ?? 16384) || total > (config.maxTotalAttachmentBytes ?? 49152)) throw Error('Attachment size limit exceeded. Remove or shorten a file.');
        let content: string;
        try { content = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()); }
        catch { throw Error('Cannot read ' + file.name + ' as UTF-8 text.'); }
        if (/[\x00-\x08\x0e-\x1f]/.test(content)) throw Error('Binary file: ' + file.name);
        next.push({name:file.name,content});
      }
      if (version === this.selection) { this.files.set(next); this.validation.set(''); }
    } catch (e) {
      if (version === this.selection) this.validation.set(e instanceof Error ? e.message : 'Cannot read file.');
    } finally { if (version === this.selection) this.reading.set(false); }
  }

  remove(index:number) {
    this.files.update(files=>files.filter((_,i)=>i!==index));
    this.validation.set('');
  }

  async send() {
    const config = this.config();
    if (!config || this.active || this.reading()) return;
    const question = this.draft();
    const attachments = this.files();
    const request = prepare(this.turns(),question,config,attachments);
    if (!request.body) {
      this.validation.set(request.error!);
      return;
    }
    const id = ++this.serial;
    const turn: Turn = {id, question, omittedPairs:request.omittedPairs ?? 0, answer:'', attachments, size:bytes(question) + (attachments.length ? bytes('\n\nAttachments (JSON):\n' + JSON.stringify(attachments)) : 0), outcome:'connecting'};
    const next = admit(this.turns(),turn,config);
    this.removed.update(n => n + this.turns().length + 1 - next.length);
    this.turns.set(next);
    this.files.set([]);
    this.edit('');
    const controller = new AbortController();
    const timer = setTimeout(() => this.finish(id,'failed',errors.timeout), config.clientTimeoutMs);
    this.active = {id,controller,timer};
    try {
      await stream(request.body, controller.signal, config.outputBytes, (text,size) => {
        if (this.active?.id !== id) return;
        this.changeLast(t => ({...t, outcome:'streaming', answer:t.answer + text, size:t.size + size}));
      }, count => {
        if (this.active?.id === id) this.changeLast(t => ({...t, omittedPairs:(t.omittedPairs ?? 0) + count}));
      });
      this.finish(id,'completed');
    } catch (error) {
      this.finish(id,'failed',error instanceof ChatFailure ? error.message : unavailable);
    }
  }

  private changeLast(update: (turn:Turn) => Turn) {
    this.turns.update(list => [...list.slice(0,-1), update(list.at(-1)!)]);
  }

  private finish(id:number, outcome:Outcome, error?:string) {
    const active = this.active;
    if (active?.id !== id) return;
    this.active = undefined;
    clearTimeout(active.timer);
    if (outcome !== 'completed') active.controller.abort();
    this.changeLast(t => {
      if (error && !t.answer && !this.draft() && !this.files().length) {
        this.edit(t.question);
        this.files.set(t.attachments ?? []);
      }
      return {...t,outcome,error};
    });
  }

  stop() {
    if (this.active) this.finish(this.active.id,'interrupted');
  }

  reset() {
    this.stop();
    this.selection++;
    this.reading.set(false);
    this.files.set([]);
    this.turns.set([]);
    this.removed.set(0);
    this.edit('');
  }

  dispose() {
    this.reset();
    this.loading?.abort();
    this.loading = undefined;
  }
}
