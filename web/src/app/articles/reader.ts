import { afterRenderEffect, Component, computed, effect, inject, signal } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MarkdownView } from '../content/markdown-view';
import { articles } from './manifest';
import { loadArticle } from './loader';

@Component({
  imports: [RouterLink, MarkdownView, NgComponentOutlet],
  templateUrl: './reader.html',
})
export class Reader {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {requireSync: true});
  private readonly fragment = toSignal(this.route.fragment);
  readonly article = computed(() => articles.find(entry => entry.slug === this.params().get('slug')));
  readonly page = signal<Awaited<ReturnType<typeof loadArticle>> | null>(null);
  readonly failed = signal(false);
  readonly retry = signal(0);

  constructor() {
    effect(cleanup => {
      this.retry();
      const article = this.article();
      this.page.set(null);
      this.failed.set(false);
      if (!article) return;
      const controller = new AbortController();
      cleanup(() => controller.abort());
      loadArticle(article, controller.signal).then(result => {
        if (!controller.signal.aborted) this.page.set(result);
      }).catch(() => {
        if (!controller.signal.aborted) this.failed.set(true);
      });
    });

    afterRenderEffect(cleanup => {
      const page = this.page();
      const id = this.fragment();
      if (!page || !id || !page.tree.some(h => h.id === id || h.children.some(c => c.id === id))) return;
      const frame = requestAnimationFrame(() => this.jump(id));
      cleanup(() => cancelAnimationFrame(frame));
    });
  }

  jump(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView();
  }
}
