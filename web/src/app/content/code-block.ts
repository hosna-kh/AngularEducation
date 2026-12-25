import { Component, ViewEncapsulation, computed, effect, input, signal } from '@angular/core';
import { highlight } from './highlight';

@Component({
  selector: 'content-code',
  styleUrl: './code-block.scss',
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="code-bar" dir="ltr">
      <span>{{ language() }}</span>
      <span role="status">{{ feedback() }}</span>
      <button (click)="copy()">Copy code</button>
    </div>
    <pre tabindex="0" dir="ltr" [attr.aria-label]="language() + ' source'">@if (markup()) {<code [innerHTML]="markup()"></code>} @else {<code>{{ source() }}</code>}</pre>
  `,
})
export class CodeBlock {
  readonly source = input.required<string>();
  readonly label = input('');
  readonly closed = input(false);
  readonly language = computed(() => this.label().trim().split(/\s+/)[0]?.slice(0, 40) || 'text');
  readonly markup = signal<string | undefined>(undefined);
  readonly feedback = signal('');

  constructor() {
    effect(onCleanup => {
      const source = this.source();
      this.feedback.set('');
      this.markup.set(undefined);
      if (!this.closed()) return;
      let active = true;
      onCleanup(() => { active = false; });
      highlight(this.language(), source).then(value => {
        if (active) this.markup.set(value);
      }).catch(() => { /* Keep escaped source when the grammar is unavailable. */ });
    });
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.source());
      this.feedback.set('Copied');
    } catch {
      this.feedback.set('Select code to copy manually');
    }
  }
}
