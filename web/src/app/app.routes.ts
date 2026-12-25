import { Component } from '@angular/core';
import { RouterLink, type Routes } from '@angular/router';
import { articles } from './articles/manifest';
import { Library } from './articles/search';

@Component({
  imports: [RouterLink],
  template: '<h1>Page not found</h1><a routerLink="/">Return to articles</a>',
})
class MissingPage {}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'articles/animations' },
  { path: 'articles', component: Library, title: 'Article library' },
  {
    path: 'articles/:slug',
    title: route => articles.find(entry => entry.slug === route.params['slug'])?.title ?? 'Article not found',
    loadComponent: () => import('./articles/reader').then(module => module.Reader),
  },
  { path: '**', component: MissingPage, title: 'Page not found' },
];
