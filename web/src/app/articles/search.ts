import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { articles } from './manifest';
import { search } from './catalog';

@Component({
  selector: 'article-search',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <label class="filter">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/>
      </svg>
      <input type="search" [attr.aria-label]="detailed() ? 'Search the library' : 'Search articles'" placeholder="Search articles" autocomplete="off"
        #field [value]="query()" (input)="query.set(field.value)"/>
    </label>
    <nav [attr.aria-label]="detailed() ? 'Library results' : 'Articles'">
      @for (article of visible(); track article.id) {
        <a [routerLink]="['/articles', article.slug]" routerLinkActive="current"
          ariaCurrentWhenActive="page" (click)="selected.emit()">
          <span>
            <small>{{ article.category }}</small>{{ article.title }}
            @if (detailed()) { <span class="summary">{{ article.description }}</span> }
          </span>
        </a>
      } @empty {
        <p role="status">No matching articles.</p>
        <button (click)="query.set(''); field.focus()">Clear search</button>
      }
      @if (visible().length < results().length) {
        <button (click)="limit.set(limit() + 20)">More articles</button>
      }
    </nav>
  `,
})
export class ArticleSearch {
  readonly selected = output<void>();
  readonly query = signal('');
  readonly entries = input(articles);
  readonly detailed = input(false);
  readonly limit = signal(20);
  readonly results = computed(() => search(this.entries(), this.query()));
  readonly visible = computed(() => this.results().slice(0, this.limit()));
}

@Component({
  imports: [ArticleSearch],
  template: '<h1>Article library</h1><article-search [detailed]="true"/>',
})
export class Library {}
