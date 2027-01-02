/** The little the title says about a story that is running. It reads the save itself: the service of the story brings a whole world of schools into the start bundle. */
const PARTS = { autumn: ['Herbst', 'autumn'], winter: ['Winter', 'winter'], spring: ['Frühling', 'spring'], summer: ['Sommer', 'summer'] } as const;

export function storyHint(raw: string | null): readonly [string, string] {
  try {
    const { story } = JSON.parse(raw ?? '{}') as { story?: { year?: unknown; part?: unknown } | null }, part = PARTS[story?.part as keyof typeof PARTS];
    if (typeof story?.year === 'number' && part) return [`Jahr ${story.year}, ${part[0]}: hier geht es weiter`, `Year ${story.year}, ${part[1]}: go on here`];
  } catch { /* A save that cannot be read is the business of the story itself. */ }
  return ['Ein Kolleg, das keiner ernst nimmt', 'A college nobody takes seriously'];
}
