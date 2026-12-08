import fs from 'node:fs/promises'
import path from 'node:path'

const SOURCE_FILE = '47niZL3vGMgiDiz0ddgzMD'
const EVENT_TYPES = [
  'בר מצווה',
  'בת מצווה',
  'ברית',
  'בריתה',
  'הפרשת חלה',
  'יום הולדת',
  'אירוע עסקי',
  'מסיבת אירוסין',
  'חתונה',
  'חינה',
]
const SOURCE_NODES = [
  '1498:698',
  '1498:1388',
  '1498:1500',
  '1498:1647',
  '1498:1695',
  '1617:133',
  '1617:162',
  '1618:5429',
  '1618:5452',
  '1618:5525',
]

// Bind designer examples to existing form fields; do not persist sample personal data.
const BINDINGS = {
  '1498:812': '{name}',
  '1498:817': '{weekday}, {hebrewDate} | שעה {time}',
  '1498:818': '{date}',
  '1498:819': 'באולמי {hallName}',
  '1498:820': '{hallAddress}',
  '1498:822': '{parents}',
  '1498:1402': '',
  '1498:1410': '{name} חוגגת בת מצווה',
  '1498:1412': '{weekday} {date} בשעה {time}',
  '1498:1413': 'באולמי {hallName}, {hallAddress}',
  '1498:1415': '{parents}',
  '1498:1497': '{hebrewDate}',
  '1498:1638': 'שתתקיים אי״ה {weekday}',
  '1498:1639': '{hebrewDate}',
  '1498:1640': 'בשעה {time}',
  '1498:1641': 'באולמי {hallName}',
  '1498:1642': '{hallAddress}',
  '1498:1643': '{date}',
  '1498:1644': '{parents}',
  '1498:1673': '{date}',
  '1498:1675': '{time}',
  '1498:1677': '{hebrewDate}',
  '1498:1679': '{weekday}',
  '1498:1691': '{parents}',
  '1498:1692': 'באולם האירועים {hallName}',
  '1498:1693': '{hallAddress}',
  '1498:1721': 'שיתקיים אי״ה {weekday}',
  '1498:1722': '{hebrewDate}, {date}',
  '1498:1723': 'בשעה {time}',
  '1498:1724': 'ב{hallName}',
  '1498:1725': '{hallAddress}',
  '1498:1727': '{hostName}',
  '1617:135': '{dateSpaced}',
  '1617:136': '{hallName}',
  '1617:137': '',
  '1617:138': '{hallAddress}',
  '1617:139': 'בשעה {time}',
  '1617:142': '{birthdayName}',
  '1617:219': '{businessName}',
  '1617:221': '{hallAddress}',
  '1617:223': 'למידע נוסף: {businessContact}',
  '1617:224': '',
  '1617:225': '',
  '1617:226': '',
  '1618:5441': '{hallName}',
  '1618:5442': '{hallAddress}',
  '1618:5444': '{coupleNames}',
  '1618:5445': '{date}',
  '1618:5447': '{time}',
  '1618:5449': '{hebrewDate}',
  '1618:5451': '{weekday}',
  '1618:5513': '{coupleNames}',
  '1618:5515': '{time}',
  '1618:5517': '{weekday}',
  '1618:5520': '{date}',
  '1618:5521': '{hebrewDate}',
  '1618:5523': '{hallName}',
  '1618:5524': '{hallAddress}',
  '1618:5601': '{coupleNames}',
  '1618:5603': '{time}',
  '1618:5605': '{weekday}',
  '1618:5608': '{date}',
  '1618:5609': '{hebrewDate}',
  '1618:5612': '{hallName}',
  '1618:5613': '{hallAddress}',
}

const PHOTO_SLOTS = {
  '1498:1388': {
    id: 'final-bat-mitzvah-portrait',
    x: 112.22222137451172,
    y: 232.97906494140625,
    width: 375.5555419921875,
    height: 373.20831298828125,
  },
  '1618:5452': {
    id: 'final-wedding-couple',
    x: -1.0000073909759521,
    y: -0.0004665674932766706,
    width: 600,
    height: 600,
  },
}

async function main() {
  const input = process.argv[2]
  if (!input)
    throw new Error('Usage: node scripts/build-final-template-catalog.mjs <metadata-directory>')
  const batches = await Promise.all(
    [0, 1, 2].map(async (index) =>
      JSON.parse(await fs.readFile(path.join(input, `metadata-${index}.json`), 'utf8')),
    ),
  )
  const templates = batches.flatMap((batch) => batch.templates)
  if (templates.length !== SOURCE_NODES.length) throw new Error('Expected all ten source frames')
  const catalog = await Promise.all(
    SOURCE_NODES.map(async (sourceNode, index) => {
      const source = templates.find((template) => template.sourceNode === sourceNode)
      if (!source || source.width !== 600 || source.height !== 1060)
        throw new Error(`Invalid frame: ${sourceNode}`)
      const root = `/templates/final-2026-11/${sourceNode.replace(':', '-')}`
      const photo = PHOTO_SLOTS[sourceNode]
      const hasForeground = sourceNode === '1498:1388'
      const assets = [
        'background',
        'preview',
        ...(photo ? ['photo'] : []),
        ...(hasForeground ? ['foreground'] : []),
      ]
      for (const asset of assets) {
        const file = await fs.stat(path.join(process.cwd(), 'public', root, `${asset}.png`))
        if (!file.size) throw new Error(`Empty asset: ${sourceNode}/${asset}`)
      }
      return {
        id: `figma-final-${sourceNode.replace(':', '-')}-v1`,
        sourceFile: SOURCE_FILE,
        sourceNode,
        name: source.name,
        eventType: EVENT_TYPES[index],
        width: source.width,
        height: source.height,
        cropInset: 0,
        background: `${root}/background.png`,
        preview: `${root}/preview.png`,
        ...(photo
          ? {
              ...(hasForeground ? { foreground: `${root}/foreground.png` } : {}),
              photos: [{ ...photo, source: `${root}/photo.png`, feather: 0 }],
            }
          : {}),
        texts: source.texts
          .filter((text) => text.visible && text.opacity > 0 && text.id !== '1498:1402')
          .map(({ stroke, ...text }) => {
            delete text.visible
            return {
              ...text,
              content: BINDINGS[text.id] ?? text.content,
              noWrap: !text.content.includes('\n'),
              ...(stroke
                ? {
                    stroke: `rgb(${Math.round(stroke.r * 255)},${Math.round(stroke.g * 255)},${Math.round(stroke.b * 255)})`,
                  }
                : {}),
            }
          }),
      }
    }),
  )
  await fs.writeFile(
    'src/domain/final-invitation-template-catalog.json',
    JSON.stringify(catalog, null, 2) + '\n',
  )
  console.log(
    `Prepared ${catalog.length} final templates with ${catalog.reduce((count, template) => count + template.texts.length, 0)} editable text layers`,
  )
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
