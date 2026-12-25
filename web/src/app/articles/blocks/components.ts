import { Component, input, output, signal } from '@angular/core';
import { CodeBlock } from '../../content/code-block';
import type { Section } from './registry';

@Component({
  selector: 'reading-item',
  template: '<button (click)="picked.emit(title())">Read {{ title() }}</button>',
})
export class ReadingItem {
  readonly title = input.required<string>();
  readonly picked = output<string>();
}

@Component({
  imports: [ReadingItem, CodeBlock],
  template: `
    @for (section of sections(); track section.id; let i = $index) {
      @if (section.level === 2) {
        <h2 [id]="section.id">{{ section.title }}</h2>
      } @else {
        <h3 [id]="section.id">{{ section.title }}</h3>
      }
      @switch (i) {
        @case (0) {
          <p>Start with a reading list. The list owns the current selection. Each item knows how to display a title and report a click. This boundary lets two items share behavior without sharing their state.</p>
          <p>A component pairs a TypeScript class with a template. Its selector identifies where Angular should create an instance. In Angular 21 components are standalone by default, so a parent imports its child directly.</p>
        }
        @case (1) {
          <p>The required input is a signal. Call <code>title()</code> to read it. Interpolation displays that value as text. The click binding runs when the native button is activated with a mouse or keyboard.</p>
          <content-code label="typescript" [source]="itemSource" [closed]="true"/>
        }
        @case (2) {
          <p>Calling <code>picked.emit()</code> sends a title to the listening parent. The output has a string payload. The parent chooses what to do with it, so the child needs no reference to the list.</p>
        }
        @case (3) {
          <p>Import the item class into the parent. Square brackets supply a value, while parentheses listen for an event. Here each click passes the emitted string as <code>$event</code>.</p>
          <content-code label="typescript" [source]="listSource" [closed]="true"/>
        }
        @case (4) {
          <p>Choose either item. Only the parent’s selection changes. Both child components keep their own titles.</p>
          <div class="demo">
            <reading-item title="Signals" (picked)="selection.set($event)"/>
            <reading-item title="Animations" (picked)="selection.set($event)"/>
            <p role="status">Selected: {{ selection() }}</p>
          </div>
        }
      }
    }
  `,
})
export class ComponentArticle {
  readonly sections = input.required<readonly Section[]>();
  readonly selection = signal('None');
  readonly itemSource = `import { Component, input, output } from '@angular/core';

@Component({
  selector: 'reading-item',
  template: '<button (click)="picked.emit(title())">Read {{ title() }}</button>',
})
export class ReadingItem {
  readonly title = input.required<string>();
  readonly picked = output<string>();
}`;
  readonly listSource = `import { Component, signal } from '@angular/core';
import { ReadingItem } from './reading-item';

@Component({
  selector: 'reading-list',
  imports: [ReadingItem],
  template: \u0060
    <reading-item [title]="first" (picked)="selection.set($event)" />
    <reading-item title="Animations" (picked)="selection.set($event)" />
    <p>Selected: {{ selection() }}</p>
  \u0060,
})
export class ReadingList {
  readonly first = 'Signals';
  readonly selection = signal('None');
}`;
}

export const components = {
  component: ComponentArticle,
  headings: [
    { level: 2, title: 'A standalone component' },
    { level: 3, title: 'Templates and inputs' },
    { level: 3, title: 'Outputs' },
    { level: 2, title: 'Compose the reading list' },
    { level: 3, title: 'Try the reading list' },
  ],
} as const;
