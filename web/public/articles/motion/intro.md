## From a state change to a frame

A save finishes. A small notice appears, stays long enough to read, then disappears when dismissed. The tricky part is the last frame. If the element is removed immediately, there is nothing left for CSS to fade out.

Angular 21 coordinates the lifetime of the view with CSS. Put `animate.enter` and `animate.leave` on the element created by an `@if` block. Angular applies the entry classes when the element is inserted. On removal it applies the leave classes and waits for the longest relevant CSS animation or transition before detaching the element.

### Transitions or keyframes?

| Technique | Starting point | Useful for |
| --- | --- | --- |
| Transition | Previous style or `@starting-style` | A simple fade between two states |
| Keyframes | Explicit frames in `@keyframes` | A sequence, pause or reversed motion |

For a transition, the final visible style belongs on the element. A freshly inserted node has no previous painted state, so provide one with `@starting-style`. Try these styles with the classes used below as an alternative to the keyframes.

```css
.notice { opacity: 1; }
.arrive { transition: opacity 240ms ease-out; }
@starting-style {
  .notice.arrive { opacity: 0; }
}
.depart {
  opacity: 0;
  transition: opacity 160ms ease-in;
}
@media (prefers-reduced-motion: reduce) {
  .arrive, .depart { transition: none; }
}
```
