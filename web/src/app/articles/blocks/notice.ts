import { Component, input, signal } from '@angular/core';
import type { Section } from './registry';

@Component({
  selector: 'notice-example',
  template: `
    <h2 [id]="sections()[0]!.id">{{ sections()[0]!.title }}</h2>
    <p>Toggle the notice and watch its first and last frames. The space stays reserved while the notice is hidden.</p>
    <div class="demo">
      <button (click)="visible.set(!visible())">{{ visible() ? 'Dismiss notice' : 'Show notice' }}</button>
      <div class="stage" role="status">
        @if (visible()) {
          <div class="notice" animate.enter="arrive" animate.leave="depart">Changes saved.</div>
        }
      </div>
    </div>
  `,
  styles: `
    .stage { min-height: 4.5rem; padding-top: 1rem; }
    .notice { padding: .6rem 1rem; background: var(--active); border-radius: .6rem; }
    .arrive { animation: slide-in 240ms ease-out; }
    .depart { animation: slide-in 160ms ease-in reverse; }
    @keyframes slide-in { from { opacity: 0; transform: translateX(-1rem); } }
    @media (prefers-reduced-motion: reduce) { .arrive, .depart { animation: none; } }
  `,
})
export class NoticeExample {
  readonly sections = input.required<readonly Section[]>();
  readonly visible = signal(true);
}

export const notice = {
  headings: [{ level: 2, title: 'Try the notification' }],
  component: NoticeExample,
} as const;
