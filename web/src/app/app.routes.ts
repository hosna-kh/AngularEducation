import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, type Routes } from '@angular/router';

export const samples = [
  { path: 'articles/animations', label: 'Entry and exit animations', topic: 'Animations',
    title: 'Entry and exit animations in Angular',
    intro: 'Explore how Angular works with CSS to bring elements into view and ease them out when they leave the page.',
    heading: 'When an element enters the view',
    body: 'Imagine a notification appearing above a list. A small shift in position and opacity can draw attention to the new message without interrupting the reader.',
    icon: 'motion' },
  { path: 'articles/signals', label: 'Understanding signals', topic: 'Reactivity',
    title: 'Understanding Angular signals',
    intro: 'Follow a value from a change in application state to an update on screen.',
    heading: 'A changing value', body: 'Imagine a counter that updates whenever a new notification arrives.',
    icon: 'pulse' },
  { path: 'articles/components', label: 'Component basics', topic: 'Components',
    title: 'Angular component basics',
    intro: 'Explore the building blocks of an Angular interface.',
    heading: 'A reusable view', body: 'A notification can have its own template, styles and behavior.',
    icon: 'box' },
] as const;

@Component({
  template: `
    <div class="crumb">Articles <span aria-hidden="true">/</span> {{ sample.topic }}</div>
    <h1>{{ sample.title }}</h1>
    <p class="lead">{{ sample.intro }}</p>
    <div class="meta">Angular 21 <span aria-hidden="true">·</span> Sample article</div>
    <div class="art" aria-hidden="true">
      <svg viewBox="0 0 640 230" fill="none">
        <defs>
          <linearGradient id="face" x2="1" y2="1">
            <stop stop-color="#b39bff"/><stop offset=".54" stop-color="#7845fa"/><stop offset="1" stop-color="#4321bc"/>
          </linearGradient>
          <rect id="tile" width="116" height="116" rx="26"/>
        </defs>
        <path d="M32 178C220 178 213 49 380 49H601" stroke="#9971ed" stroke-dasharray="5 6" stroke-width="2"/>
        <g stroke="#9169ef" stroke-width="2">
          <use href="#tile" transform="translate(104 124) rotate(-23) scale(.8)" stroke-dasharray="5 5" fill="#9469ff" fill-opacity=".08"/>
          <use href="#tile" transform="translate(191 86) rotate(-14) scale(.9)" fill="#bda4ff" fill-opacity=".5"/>
          <use href="#tile" transform="translate(267 67) rotate(-8)" fill="#ad87ff"/>
        </g>
        <g transform="translate(352 44)">
          <use href="#tile" y="7" fill="#4621ab"/>
          <use href="#tile" fill="url(#face)"/>
          <path d="M32 60H83M62 38L84 60L62 82" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <g fill="#8554ef"><circle cx="32" cy="178" r="5"/><circle cx="601" cy="49" r="5"/>
          <path d="M155 30q0 17 17 17-17 0-17 17 0-17-17-17 17 0 17-17M520 144q0 22 22 22-22 0-22 22 0-22-22-22 22 0 22-22"/>
        </g>
      </svg>
    </div>
    <h2>{{ sample.heading }}</h2>
    <p>{{ sample.body }}</p>
  `,
})
class SamplePage {
  readonly sample: typeof samples[number] = inject(ActivatedRoute).snapshot.data['sample'];
}

@Component({
  imports: [RouterLink],
  template: '<h1>Page not found</h1><a routerLink="/">Return to articles</a>',
})
class MissingPage {}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: samples[0].path },
  ...samples.map(sample => ({ path: sample.path, component: SamplePage, data: { sample }, title: sample.title })),
  { path: '**', component: MissingPage, title: 'Page not found' },
];
