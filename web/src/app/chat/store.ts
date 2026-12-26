import { computed, Injectable, signal } from '@angular/core';
import type { ChatConfig } from '../../../../contracts/chat-types';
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

  async send() {
    const config = this.config();
    if (!config || this.active) return;
    const question = this.draft();
    const request = prepare(this.turns(),question,config);
    if (!request.body) {
      this.validation.set(request.error!);
      return;
    }
    const id = ++this.serial;
    const turn: Turn = {id, question, answer:'', size:bytes(question), outcome:'connecting'};
    const next = admit(this.turns(),turn,config);
    this.removed.update(n => n + this.turns().length + 1 - next.length);
    this.turns.set(next);
    this.edit('');
    const controller = new AbortController();
    const timer = setTimeout(() => this.finish(id,'failed',errors.timeout), config.clientTimeoutMs);
    this.active = {id,controller,timer};
    try {
      await stream(request.body, controller.signal, config.outputBytes, (text,size) => {
        if (this.active?.id !== id) return;
        this.changeLast(t => ({...t, outcome:'streaming', answer:t.answer + text, size:t.size + size}));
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
      if (error && !t.answer && !this.draft()) this.edit(t.question);
      return {...t,outcome,error};
    });
  }

  stop() {
    if (this.active) this.finish(this.active.id,'interrupted');
  }

  reset() {
    this.stop();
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
