/** Accent/case-insensitive title, stable ID and filename search; never renumber results. */
export function filterExamples<T extends { id: string; titleKey: string; files: { name: string }[] }>(
  examples: T[], query: string, title: (key: string) => string,
): T[] {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  return examples.filter((example) => {
    const text = normalize([title(example.titleKey), example.id, ...example.files.map((file) => file.name)].join(' '))
    return words.every((word) => text.includes(word))
  })
}
