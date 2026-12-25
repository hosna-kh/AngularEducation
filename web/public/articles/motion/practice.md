## Build the notice

Keep one boolean signal for visibility. The button changes that value. Angular handles the timing of insertion and removal, so no timeout has to mirror the CSS duration.

```typescript
import { Component, signal } from '@angular/core';

@Component({
  selector: 'save-notice',
  styleUrl: './save-notice.css',
  template: `
    <button (click)="visible.set(!visible())">
      {{ visible() ? 'Dismiss notice' : 'Show notice' }}
    </button>
    <div role="status">
      @if (visible()) {
        <div class="notice" animate.enter="arrive" animate.leave="depart">
          Changes saved.
        </div>
      }
    </div>
  `,
})
export class SaveNotice {
  readonly visible = signal(true);
}
```

### Reverse the motion

Save the following as `save-notice.css`. The omitted end frame uses the element’s normal style. Playing the same frames in reverse makes the exit shorter while keeping the route back to the starting position.

```css
.arrive { animation: slide-in 240ms ease-out; }
.depart { animation: slide-in 160ms ease-in reverse; }

@keyframes slide-in {
  from { opacity: 0; transform: translateX(-1rem); }
}

@media (prefers-reduced-motion: reduce) {
  .arrive, .depart { animation: none; }
}
```

## Check the experience

- **Respect reduced motion.** Keep the message and dismiss button available even when movement is disabled.
- Prefer opacity and transforms for a small notice. Reserve room if nearby controls must stay still.
- Keep the live region mounted so it can announce newly inserted text.

### If the notice disappears abruptly

Check that the leave class is on the element controlled by `@if`. Removing its surrounding container first can cut the animation short. Inspect the computed duration, then check whether the reduced-motion rule is active.
