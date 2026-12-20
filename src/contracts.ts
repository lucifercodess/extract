import { z } from 'zod';
import { designSchema } from './domain';
export const title = z.string().trim().min(1).max(80);
export const draft = z.object({
  name: title,
  design: designSchema,
  pinned: z.boolean().default(false),
});
export type Draft = z.infer<typeof draft>;
export type Design = Draft['design'];
export type Entry = Omit<Draft, 'design'> & {
  id: string;
  revision: number;
  updated: number;
};
export type Document = Entry & Draft;
export type Snapshot = {
  revision: number;
  updated: number;
  name: string;
};
export const settings = z.object({
  current: z.string().max(80).default(''),
  order: z.enum(['recent', 'name', 'oldest']).default('recent'),
  sidebar: z.boolean().default(true),
});
export type Settings = z.infer<typeof settings>;
export const initial = settings.parse({});
export function sortEntries(
  entries: Entry[],
  prefs: Settings,
  query: string,
) {
  return entries
    .filter((e) =>
      e.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      switch (prefs.order) {
        case 'name':
          return a.name.localeCompare(b.name, undefined, {
            numeric: true,
          });
        case 'recent':
          return b.updated - a.updated;
        case 'oldest':
          return a.updated - b.updated;
      }
    });
}
