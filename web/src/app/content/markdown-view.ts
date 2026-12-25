import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, inject, input, signal, type OnChanges } from '@angular/core';
import { CodeBlock } from './code-block';
import { imageSource, linkTarget, type Policy } from './content-policy';
import { fence, MarkdownBuffer, type Block } from './markdown';

@Component({
  selector: 'markdown-view',
  imports: [NgTemplateOutlet, CodeBlock],
  templateUrl: './markdown-view.html',
  styleUrl: './markdown-view.scss',
})
export class MarkdownView implements OnChanges {
  readonly source = input.required<string>();
  readonly policy = input<Policy>({ kind: 'assistant' });
  readonly headingIds = input<readonly string[]>([]);
  readonly streaming = input(false);
  readonly blocks = signal<Block[]>([]);
  readonly fence = fence;
  readonly linkTarget = linkTarget;
  readonly imageSource = imageSource;
  // Keep Latin sentence punctuation with its run inside Persian prose.
  mixedRuns(text: string) {
    if (!/\p{Script=Arabic}/u.test(text)) return [text];
    return text.split(/(\b[A-Za-z][A-Za-z0-9]*[.!?]+)/g);
  }
  private readonly buffer = new MarkdownBuffer();
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  ngOnChanges() {
    if (!this.streaming()) {
      clearTimeout(this.timer);
      this.flush();
    } else {
      this.timer ??= setTimeout(() => this.flush(), 100);
    }
  }

  private flush() {
    this.timer = undefined;
    this.blocks.set(this.buffer.render(this.source(), !this.streaming(), this.headingIds()));
  }
}
