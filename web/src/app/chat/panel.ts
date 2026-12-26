import { Component, DestroyRef, ElementRef, inject, signal, viewChild, type AfterViewInit } from '@angular/core';
import { MarkdownView } from '../content/markdown-view';
import { bytes } from './context';
import { Conversation } from './store';

@Component({
  selector:'assistant-host',
  imports:[MarkdownView],
  templateUrl:'./panel.html',
  styleUrl:'./panel.scss',
  host:{'(window:pagehide)':'chat.dispose()', '(window:pageshow)':'chat.load()'},
})
export class AssistantHost implements AfterViewInit {
  readonly chat = inject(Conversation);
  readonly size = bytes;
  select(input: HTMLInputElement) {
    if (input.files) void this.chat.attach(Array.from(input.files));
    input.value = '';
  }
  drop(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer) void this.chat.attach(event.dataTransfer.files);
  }
  readonly prompts = ['Show me a TypeScript counter', 'How do I increment a value in Python?'];
  readonly following = signal(true);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('history');
  private readonly input = viewChild.required<ElementRef<HTMLTextAreaElement>>('input');
  private readonly destroy = inject(DestroyRef);

  ngAfterViewInit() {
    void this.chat.load();
    const el = this.viewport().nativeElement;
    const observer = new ResizeObserver(() => {
      if (this.following()) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    this.destroy.onDestroy(() => {
      observer.disconnect();
      this.chat.dispose();
    });
  }

  scroll() {
    const el = this.viewport().nativeElement;
    if (el.clientHeight) this.following.set(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
  }

  bottom() {
    this.following.set(true);
    const el = this.viewport().nativeElement;
    el.scrollTop = el.scrollHeight;
  }

  focus() { this.input().nativeElement.focus({preventScroll:true}); }

  reset() {
    this.chat.reset();
    this.following.set(true);
    this.focus();
  }

  key(event:KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat && !this.chat.busy()) this.send();
  }

  send() {
    void this.chat.send();
    if (this.chat.busy()) this.bottom();
    this.focus();
  }
}
