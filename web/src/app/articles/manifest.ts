import { validate, type Article } from './catalog';

export const articles = validate([
  {
    id: 'a001', slug: 'animations', title: 'Entry and exit animations in Angular',
    description: 'Bring a notification into view and ease it out again with Angular and a few lines of CSS.',
    keywords: ['animate.enter', 'animate.leave', 'transitions', 'keyframes', 'reduced motion'],
    category: 'Animations', angularVersion: '21', contentType: 'hybrid',
    image: { src: '/articles/motion/entry.png', alt: 'A tile moves to the right as it fades from transparent to opaque.' },
    content: [
      { type: 'markdown', location: 'motion/intro.md' },
      { type: 'component', location: 'notice' },
      { type: 'markdown', location: 'motion/practice.md' },
    ],
  },
  {
    id: 'a002', slug: 'signals', title: 'Understanding Angular signals',
    description: 'Build a shopping basket that keeps its total in sync when the quantity changes.',
    category: 'Reactivity', angularVersion: '21', keywords: ['computed', 'effect', 'set', 'update', 'state'],
    contentType: 'markdown', content: [{ type: 'markdown', location: 'signals.md' }],
  },
  {
    id: 'a003', slug: 'components', title: 'Understanding Angular components',
    description: 'Compose a reading list from standalone components using inputs, outputs and templates.',
    category: 'Fundamentals', angularVersion: '21', keywords: ['composition', 'events', 'parent', 'child'],
    contentType: 'component', content: [{ type: 'component', location: 'components' }],
  },
] satisfies Article[]);
