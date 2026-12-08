import fs from 'node:fs/promises'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const run = promisify(execFile)
const manifestPath = process.argv[2]
if (!manifestPath) throw new Error('Pass the Figma artwork export manifest path')
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
// Preserve background locks and hit regions when refreshing Figma assets.
const previousCatalog = JSON.parse(
  await fs.readFile('src/domain/editable-template-artwork.json', 'utf8'),
)
const scratch = path.join(path.dirname(manifestPath), 'downloads')
await fs.mkdir(scratch, { recursive: true })
let downloads = manifest.downloads
if (manifest.batches) {
  const sources = new Map()
  let index = 0
  for (const batch of manifest.batches) {
    if (batch.truncated) throw new Error('Native image batch was truncated')
    for (const image of batch.images) {
      const url = new URL(image.url)
      if (url.origin !== 'https://www.figma.com') throw new Error('Unexpected asset origin')
      const file = path.join(scratch, `native-${index++}.png`)
      await run('curl.exe', ['-f', '-L', '--retry', '2', '-o', file, image.url])
      const hash = createHash('sha1')
        .update(await fs.readFile(file))
        .digest('hex')
      sources.set(hash, { file, url: image.url })
    }
  }
  downloads = manifest.batches.flatMap((batch) =>
    batch.jobs.map((job) => {
      const source = sources.get(job.hash)
      if (!source) throw new Error(`Missing native image for ${job.nodeId}`)
      return { ...job, url: source.url, localFile: source.file }
    }),
  )
}
const catalog = { ...previousCatalog }
for (const template of manifest.templates) {
  const root = `/templates/editable-2026-11/${template.sourceNode.replace(':', '-')}`
  const directory = path.join(process.cwd(), 'public', root)
  await fs.mkdir(directory, { recursive: true })
  const jobs = downloads.filter((item) => item.template === template.sourceNode)
  const templateId = `figma-final-${template.sourceNode.replace(':', '-')}-v1`
  const previousTemplate = previousCatalog[templateId]
  const replacedIds = new Set(jobs.map((job) => job.sourceNode))
  const entry = {
    ...previousTemplate,
    background: previousTemplate?.background ?? `${root}/background.png`,
    decorations: manifest.partial
      ? previousTemplate.decorations.filter((decoration) => !replacedIds.has(decoration.id))
      : [],
  }
  for (const job of jobs) {
    if (!job.url || job.error) throw new Error(`Missing export for ${job.nodeId}`)
    const url = new URL(job.url)
    if (url.origin !== 'https://www.figma.com') throw new Error('Unexpected asset origin')
    const input = job.localFile ?? path.join(scratch, `${job.nodeId.replace(':', '-')}.png`)
    if (!job.localFile) await run('curl.exe', ['-f', '-L', '--retry', '2', '-o', input, job.url])
    const filename =
      job.assetName ??
      (job.kind === 'background' ? 'background.png' : `${job.sourceNode.replace(':', '-')}.png`)
    if (job.kind === 'background') {
      await fs.copyFile(input, path.join(directory, filename))
      continue
    }
    const { data, info } = await sharp(input)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    let left = info.width
    let top = info.height
    let right = -1
    let bottom = -1
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * info.channels + 3] === 0) continue
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
    }
    // Source layers entirely clipped by the invitation have no visible artwork to move.
    if (right < left || bottom < top) {
      await fs.rm(path.join(directory, filename), { force: true })
      continue
    }
    if (job.bounds) {
      left = job.bounds.left
      top = job.bounds.top
      right = left + job.bounds.width - 1
      bottom = top + job.bounds.height - 1
    }
    const width = right - left + 1
    const height = bottom - top + 1
    await sharp(input)
      .extract({ left, top, width, height })
      .png()
      .toFile(path.join(directory, filename))
    const previous = previousCatalog[
      `figma-final-${template.sourceNode.replace(':', '-')}-v1`
    ]?.decorations.find((decoration) => decoration.id === job.sourceNode)
    entry.decorations.push({
      id: job.sourceNode,
      name: job.name,
      source: `${root}/${filename}`,
      x: (job.origin?.x ?? 0) + left,
      y: (job.origin?.y ?? 0) + top,
      width,
      height,
      order: job.order,
      ...(previous?.isLocked !== undefined ? { isLocked: previous.isLocked } : {}),
      ...(previous?.usesBoundingBox !== undefined
        ? { usesBoundingBox: previous.usesBoundingBox }
        : {}),
      ...(previous?.previousPositions ? { previousPositions: previous.previousPositions } : {}),
      ...(job.preservePreviousPosition && previous
        ? {
            previousPosition: {
              x: previous.x,
              y: previous.y,
              revision: previousTemplate.artworkRevision ?? 0,
            },
          }
        : previous?.previousPosition
          ? { previousPosition: previous.previousPosition }
          : {}),
    })
  }
  entry.decorations.sort((a, b) => a.order - b.order)
  const photo = template.layers.find((layer) => layer.kind === 'photo')
  if (photo) entry.photoOrder = photo.order
  catalog[`figma-final-${template.sourceNode.replace(':', '-')}-v1`] = entry
  console.log(
    `Imported artwork for ${template.sourceNode}: ${entry.decorations.length} movable layers`,
  )
}
await fs.writeFile(
  'src/domain/editable-template-artwork.json',
  `${JSON.stringify(catalog, null, 2)}\n`,
)
