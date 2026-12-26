## Angular Signals
Keywords: signal, computed, writable signal, سیگنال, محاسبه شده
Read signals by calling them inside a computed derivation. Multiplying the signal function itself does not read or track its value.

~~~ts
const count = signal(1);
const total = computed(() => count() * 4);
~~~

## Component lifecycle
Keywords: ngoninit, ngonchanges, lifecycle, چرخه حیات, چرخه عمر
Initial inputs are available in ngOnInit. For later input changes, derive from an input signal or use ngOnChanges. Reading an input once in the constructor can capture the wrong value.

~~~ts
@Component({selector: 'app-summary', template: ''})
class Summary {
  readonly quantity = input(0);
  readonly doubled = computed(() => this.quantity() * 2);
}
~~~

## HTTP error handling
Keywords: httperrorresponse, httpclient, http error, خطای شبکه, خطای سرور
Handle HttpClient failures on the Observable error channel. A status of zero can indicate a transport failure. Return a typed fallback only if empty data is meaningful to the caller.

~~~ts
function load(http: HttpClient) {
  return http.get<string[]>('/items').pipe(catchError(() => of<string[]>([])));
}
~~~

## Template binding
Keywords: ngmodel, template binding, property binding, (click), [disabled], اتصال قالب, بایندینگ
Bind a boolean DOM property to a boolean expression. A literal disabled="false" still disables the button. Call a signal to read its value in the template.

~~~html
<button [disabled]="saving()" (click)="save()">Save</button>
~~~

## Reactive Forms
Keywords: formcontrol, formgroup, reactive forms, formcontrolname, فرم واکنشی, فرم اعتبارسنجی
Use ReactiveFormsModule for reactive form directives. Match formControlName to a key in the bound FormGroup. Use a non-nullable control when reset should restore its initial value.

For a group named form with a name control:

~~~html
<form [formGroup]="form"><input formControlName="name"></form>
~~~

## switchMap and cancellation
Keywords: switchmap, cancellation, autocomplete, لغو درخواست, جستجوی زنده
For latest-only reads, switchMap unsubscribes the previous inner stream on each new value. HttpClient aborts an in-flight request on unsubscribe. Avoid this policy for writes that must finish.

~~~ts
function search(ids: Observable<string>, http: HttpClient) {
  return ids.pipe(switchMap(id => http.get('/items/' + encodeURIComponent(id))));
}
~~~

## catchError placement
Keywords: catcherror, stream stops, error recovery, مدیریت خطا, توقف جریان
Recover inside switchMap if future search terms should still work after an HTTP failure. An outer catchError that returns EMPTY completes the entire subscription.

~~~ts
function results(terms: Observable<string>, http: HttpClient) {
  return terms.pipe(switchMap(q => http.get('/search', {params: {q}}).pipe(catchError(() => EMPTY))));
}
~~~

## finalize and loading state
Keywords: finalize, loading, spinner, بارگذاری, لودینگ
finalize also runs on cancellation. For a single switchMap pipeline, set loading inside the new inner subscription so the previous teardown cannot clear the new loading state.

~~~ts
function track<T>(request: Observable<T>, loading: WritableSignal<boolean>) {
  return defer(() => {
    loading.set(true);
    return request.pipe(finalize(() => loading.set(false)));
  });
}
~~~

## Subscription cleanup
Keywords: takeuntildestroyed, destroyref, unsubscribe, subscription cleanup, لغو اشتراک, پاکسازی اشتراک
Use takeUntilDestroyed with an explicit DestroyRef outside an injection context. Place it after higher-order operators when destruction should tear down active inner subscriptions too.

~~~ts
function watch(values: Observable<string>, ref: DestroyRef) {
  return values.pipe(takeUntilDestroyed(ref)).subscribe();
}
~~~

## Race conditions
Keywords: race condition, stale response, out of order, پاسخ قدیمی, شرایط رقابتی
Overlapping requests can finish out of order. Use switchMap for replaceable reads. When every write must finish in order within one subscription, queue it with concatMap.

~~~ts
function persist(edits: Observable<string>, http: HttpClient) {
  return edits.pipe(concatMap(body => http.post('/edits', {body})));
}
~~~
