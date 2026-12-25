import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { samples } from '../app.routes';
import { Icon } from './icon';
import { modes, Theme } from './theme';

@Component({
  selector: 'assistant-host',
  template: `
    <div class="emblem" aria-hidden="true">
      <svg viewBox="0 0 96 88" width="92" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">
        <path d="M37 37h34q10 0 10 10v26L70 66H37q-10 0-10-10v-9q0-10 10-10Z" fill="currentColor" fill-opacity=".12"/>
        <path d="M17 60V29q0-11 11-11h29q11 0 11 11v12q0 11-11 11H29Z" fill="var(--surface)"/>
        <path d="M30 35h3m8 0h3m8 0h3M79 6v14m-7-7h14M7 64v10m-5-5h10"/>
      </svg>
    </div>
    <h3>Programming assistant</h3>
    <p>Chat will be available here, separate from the article you’re reading.</p>
    <small>Keep passwords and API keys private.</small>
  `,
})
export class AssistantHost {}

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon, AssistantHost],
  templateUrl: './layout.html',
})
export class Layout {
  readonly samples = samples;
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
    const controls = this[active]().nativeElement.querySelectorAll<HTMLElement>('button, a[href]');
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
