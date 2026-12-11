import { mkdirSync, writeFileSync } from 'node:fs'
import { CATEGORIES, PACKS, WEAPONS } from '../shared/arsenal.ts'

const lines: string[] = []
lines.push('# Vesper Gulch armory')
lines.push('')
lines.push(`${WEAPONS.length} original weapons. Each row is one ordinance: its pack, category, and the numbers the simulator uses.`)
lines.push('')
for (const pack of PACKS) {
  const list = WEAPONS.filter((w) => w.pack === pack.id)
  lines.push(`## ${pack.name}`)
  lines.push('')
  lines.push(pack.motto)
  lines.push('')
  lines.push('| Weapon | Category | Damage | Reach | Behavior |')
  lines.push('| --- | --- | ---: | ---: | --- |')
  for (const w of list) {
    const note = [
      w.params.airburst ? 'airburst' : '',
      w.params.dig ? `dig ${w.params.dig}` : '',
      w.params.roll ? `roll ${w.params.roll}` : '',
      w.params.bounces ? `${w.params.bounces} bounces` : '',
      w.params.homing ? 'homing' : '',
      w.params.linger ? `lasts ${w.params.linger}` : '',
      w.params.count > 1 ? `×${w.params.count}` : '',
      w.params.kind !== 'standard' ? w.params.kind : '',
    ].filter(Boolean).join(', ')
    lines.push(`| ${w.name} | ${w.category} | ${w.damage} | ${w.radius} | ${note || w.behavior} |`)
  }
  lines.push('')
}
lines.push('## Categories')
lines.push('')
for (const c of CATEGORIES) lines.push(`- **${c.name}** — ${c.tactic}`)
lines.push('')
mkdirSync('docs', { recursive: true })
writeFileSync('docs/ARMORY.md', lines.join('\n'))
console.log(`wrote docs/ARMORY.md (${WEAPONS.length} weapons)`)
