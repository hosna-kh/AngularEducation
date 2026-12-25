// Isolated optimized fixture. No application routes or provider dependencies.
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import hljs from 'highlight.js/lib/core';
import { MarkdownView } from '../src/app/content/markdown-view';
import { MarkdownBuffer } from '../src/app/content/markdown';
import type { Policy } from '../src/app/content/content-policy';

const metrics = { highlights: 0, renders: 0 };
hljs.addPlugin({ 'before:highlight': () => metrics.highlights++ });
const render = MarkdownBuffer.prototype.render;
MarkdownBuffer.prototype.render = function (...args) {
  metrics.renders++;
  return render.apply(this, args);
};

@Component({
  selector: 'app-root',
  imports: [MarkdownView],
  template: `
    <div class="shell" style="display:block" [attr.data-theme]="mode()">
      <section style="max-width: 46rem; margin: auto; padding: 1.25rem">
        <markdown-view [source]="text()" [policy]="policy()" [streaming]="streaming()" [headingIds]="ids"/>
        <aside aria-label="Sibling"></aside>
      </section>
    </div>`,
})
class Trial {
  readonly ids = ['example', 'second'];
  readonly mode = signal('light');
  readonly text = signal('');
  readonly streaming = signal(false);
  readonly policy = signal<Policy>({kind: 'assistant'});

  constructor() {
    Object.assign(window, {
      metrics,
      update: (value: string, partial = false) => {
        this.text.set(value);
        this.streaming.set(partial);
      },
      dark: () => this.mode.set('dark'),
      editorial: () => this.policy.set({kind: 'editorial', images: ['/articles/sample.png']}),
    });
  }
}
bootstrapApplication(Trial).catch(console.error);
