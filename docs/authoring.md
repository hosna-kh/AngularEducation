# Adding Angular articles

Start with the [local setup and metadata guide](../README.md). Each entry in web/src/app/articles/manifest.ts is a compiled TypeScript object. The library indexes its metadata without downloading the body.

```ts
{
  id: 'a004',
  slug: 'derived-state',
  title: 'Choosing derived state',
  description: 'Calculate a subtotal from two signals.',
  keywords: ['computed', 'quantity', 'price'],
  category: 'Reactivity',
  angularVersion: '21',
  contentType: 'markdown',
  content: [{ type: 'markdown', location: 'guides/subtotal.md' }],
}
```

Create web/public/articles/guides/subtotal.md before adding that example. Use simple ASCII filenames containing letters, digits, hyphens or underscores. No absolute Markdown paths, encoded separators, dot segments, queries or arbitrary imports. Static assets are public. Keep credentials and private files out of this directory.

## Editing checklist

1. Give each independent article a concrete problem. Use a short description and at least one keyword. Keep the slug stable after sharing links.
2. Start with a top-level H2. Nest H3s below that heading. Keep headings outside lists and quotes. Duplicate titles are disambiguated in document order. Changing heading titles can change existing fragments.
3. Put language names on fences. Keep source indentation inside nested list fences. Validate examples independently. The renderer never runs snippets or compiles Markdown. Explicit HTTPS links are supported. Images must be approved local PNG, JPEG, WebP or AVIF paths.
4. For a live example, create a trusted standalone component patterned on [notice.ts](../web/src/app/articles/blocks/notice.ts). Export a constant containing headings and component. Register its literal import in [the registry](../web/src/app/articles/blocks/registry.ts). Each descriptor has level 2 or 3 and a title. Bind the section ID and text from the same positional entry. Verify rendered headings match descriptors in order. Never derive module paths from user input.
5. The same block can be used alone or between Markdown sections. A component-only article can compose child components and use content-code for trusted examples. Keep it independent of the assistant.
6. Run npm.cmd run typecheck and npm.cmd run build. The build runs catalog and local asset tests. Run npm.cmd test and npm.cmd run e2e. Check dark and light appearance, keyboard focus, contents links after refresh, exact clipboard text, narrow reflow and reduced motion. Refresh the browser after editing cached assets.
