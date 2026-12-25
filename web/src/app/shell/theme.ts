import { signal } from '@angular/core';

export const modes = ['system', 'light', 'dark'] as const;
type Mode = typeof modes[number];

function initialMode(): Mode {
  try {
    return modes.find(mode => mode === localStorage.getItem('theme')) ?? 'system';
  } catch {
    return 'system';
  }
}

export class Theme {
  readonly mode = signal(initialMode());

  select(mode: Mode) {
    this.mode.set(mode);
    try {
      localStorage.setItem('theme', mode);
    } catch {
      // Private browsing may disable storage. The signal still works.
    }
  }
}
