import type { InputSignal, Type } from '@angular/core';

export interface Heading {
  level: 2 | 3;
  title: string;
}

export interface Section extends Heading {
  id: string;
}

interface EducationalBlock {
  headings: readonly Heading[];
  component: Type<{ sections: InputSignal<readonly Section[]> }>;
}

const registry = {
  notice: () => import('./notice').then(module => module.notice),
  components: () => import('./components').then(module => module.components),
} satisfies Record<string, () => Promise<EducationalBlock>>;

export type BlockName = keyof typeof registry;

export function approved(name: string): name is BlockName {
  return Object.hasOwn(registry, name);
}

export async function loadBlock(name: BlockName): Promise<EducationalBlock> {
  if (!approved(name)) throw new Error('Unregistered article block');
  return registry[name]();
}
