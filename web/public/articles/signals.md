## A value that can change

A signal is a value Angular can track when a consumer reads it. Consider a basket with one item priced at four dollars. Only the quantity needs to be writable. The total follows from it.

### Read and write

```ts
import { signal } from '@angular/core';

const quantity = signal(1);
console.log(quantity()); // 1
quantity.set(3);
quantity.update(current => current + 1);
console.log(quantity()); // 4
```

Calling `quantity()` reads the current number. Use `set()` when you know the replacement. Use `update()` when the replacement depends on the previous value.

## Derive the total

A `computed()` signal calculates its result on demand and caches it until a dependency changes. Reading it in a template lets Angular track the value that view depends on.

```typescript
import { Component, computed, effect, signal } from '@angular/core';

@Component({
  selector: 'basket-summary',
  template: `
    <button (click)="add()">Add one</button>
    <p>Items: {{ quantity() }} · Total: {{ total() }} dollars</p>
  `,
})
export class BasketSummary {
  readonly quantity = signal(1);
  readonly total = computed(() => this.quantity() * 4);

  constructor() {
    effect(() => console.log('Basket quantity', this.quantity()));
  }

  add() {
    this.quantity.update(n => n + 1);
  }
}
```

### When to use an effect

The effect logs the quantity on its initial run and responds to subsequent changes. Logging is a side effect outside the value calculation. The constructor supplies an injection context, and Angular cleans up this effect with the component.

A computed value has no setter. If the price becomes editable, make the price another writable signal and read both signals inside the computation.

## Common mistakes

1. Passing the signal itself to arithmetic. Call it first to get the number.
2. Keeping a second writable total in sync with an effect. Derive it instead.
3. Mutating an array in place. Return a new reference when updating a collection.

   ```ts
   const items = signal<string[]>([]);
   items.update(previous => [
     ...previous,
     'Tea',
   ]);
   ```

## Predict the next render

Start with one item, then press **Add one** twice. The quantity is three and the total is twelve dollars. Reset the quantity with `this.quantity.set(1)` and the next read of the total returns four.
