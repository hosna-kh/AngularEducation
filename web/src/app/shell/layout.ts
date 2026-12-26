import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ArticleSearch } from '../articles/search';
import { Icon } from './icon';
import { modes, Theme } from './theme';

import { AssistantHost } from '../chat/panel';

@Component({
  selector: 'app-root',
  imports: [RouterLink, ArticleSearch, RouterOutlet, Icon, AssistantHost],
  templateUrl: './layout.html',
})
export class Layout {
  readonly modes = modes;
  readonly theme = new Theme();
  private readonly narrow = matchMedia('(max-width: 959px)');
  readonly compact = signal(this.narrow.matches);
  readonly pinned = signal(true);
  readonly modal = signal<'navigation' | 'assistant' | null>(null);
  readonly navigation = viewChild.required<ElementRef<HTMLDialogElement>>('navigation');
  readonly assistant = viewChild.required<ElementRef<HTMLDialogElement>>('assistant');

  constructor() {
    const resize = () => {
      if (this.modal()) this.dismiss();
      this.compact.set(this.narrow.matches);
    };
    this.narrow.addEventListener('change', resize);
    inject(DestroyRef).onDestroy(() => this.narrow.removeEventListener('change', resize));
  }

  open(which: 'navigation' | 'assistant') {
    if (!this.compact()) {
      this.pinned.set(true);
      return;
    }
    this.modal.set(which);
    this[which]().nativeElement.showModal();
  }

  wrapFocus(event: KeyboardEvent) {
    const active = this.modal();
    if (!active || event.key !== 'Tab') return;
    const controls = this[active]().nativeElement.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea, a[href], [tabindex="0"]');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  dismiss() {
    const active = this.modal();
    if (active) {
      this[active]().nativeElement.close();
      this.modal.set(null);
    }
  }

  closeAssistant(opener: HTMLButtonElement) {
    if (this.compact()) return this.dismiss();
    this.pinned.set(false);
    opener.focus({ preventScroll: true });
  }
}
