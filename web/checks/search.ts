import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ArticleSearch } from '../src/app/articles/search';
import { articles } from '../src/app/articles/manifest';

@Component({
  selector: 'app-root',
  imports: [ArticleSearch],
  template: '<div class="shell"><article-search [entries]="records"/></div>',
})
class SearchBenchmark {
  readonly records = Array.from({length:500}, (_, i) => ({
    ...articles[i % articles.length]!, id: 'record-' + i, slug:'article-' + i,
    title: 'Reading example ' + i,
  }));
}
bootstrapApplication(SearchBenchmark,{providers:[provideRouter([])]});
