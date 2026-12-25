import { Component, input } from '@angular/core';

const paths = {
  system: 'M3 4H21V17H3ZM12 17V21M8 21H16',
  light: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  dark: 'M21 14A9 9 0 0 1 10 3A9 9 0 1 0 21 14Z',
  close: 'M6 6L18 18M18 6L6 18',
  menu: 'M3 6H21M3 12H21M3 18H21',
  motion: 'M2 8H8M1 12H6M2 16H8M22 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  pulse: 'M2 12H7L10 3L14 21L17 12H22',
  box: 'M3 7L12 2L21 7V17L12 22L3 17ZM3 7L12 12L21 7M12 12V22',
  spark: 'M10 4Q10 13 1 13Q10 13 10 22Q10 13 19 13Q10 13 10 4ZM19 2V8M16 5H22',
};

@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  template: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="paths[name()]"/></svg>`,
})
export class Icon {
  readonly paths = paths;
  readonly name = input.required<keyof typeof paths>();
}
