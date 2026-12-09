/* Trusted, explicitly invoked importer. Never imported by application code. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import nextEnv from '@next/env'
const { loadEnvConfig } = nextEnv
import { createClient } from '@supabase/supabase-js'

const BUCKET = 'invitation-templates'
const MAX_BYTES = 5 * 1024 * 1024
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')

async function main() {
  const [assetsRoot, projectRef] = process.argv.slice(2)
  if (!assetsRoot || !/^[a-z]{20}$/.test(projectRef ?? ''))
    throw new Error(
      'Usage: node scripts/import-invitation-templates.mjs <webp-directory> <project-ref>',
    )
  loadEnvConfig(process.cwd(), true, { info() {}, error() {} })
  const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  if (origin.origin !== `https://${projectRef}.supabase.co`)
    throw new Error('Configured project does not match the explicitly requested project')
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Service role key is required')
  const client = createClient(origin.origin, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const catalog = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'src/domain/invitation-template-catalog.json'),
      'utf8',
    ),
  )
  const plans = catalog.flatMap((template) =>
    ['background', 'preview'].map((kind) => ({
      target: template[`${kind}Path`],
      source: path.join(assetsRoot, `${template.sourceNode.replace(':', '-')}-${kind}.webp`),
    })),
  )
  // Validate every source before the first write.
  for (const plan of plans) {
    const buffer = await fs.readFile(plan.source)
    if (buffer.length > MAX_BYTES || buffer.toString('ascii', 8, 12) !== 'WEBP')
      throw new Error(`Invalid catalog source: ${path.basename(plan.source)}`)
    plan.buffer = buffer
  }
  for (let start = 0; start < plans.length; start += 4) {
    await Promise.all(
      plans.slice(start, start + 4).map(async (plan) => {
        const { error } = await client.storage.from(BUCKET).upload(plan.target, plan.buffer, {
          contentType: 'image/webp',
          cacheControl: '31536000',
          upsert: false,
        })
        if (error && !['409', '400'].includes(String(error.statusCode)))
          throw new Error(
            `Catalog upload failed: ${plan.target} (${error.statusCode ?? 'unknown'})`,
          )
        // Also makes reruns safe: an existing version must have identical bytes.
        const { data, error: readError } = await client.storage.from(BUCKET).download(plan.target)
        if (readError || !data || hash(Buffer.from(await data.arrayBuffer())) !== hash(plan.buffer))
          throw new Error(
            `Catalog verification failed: ${plan.target}; create a new version instead of overwriting`,
          )
      }),
    )
    console.log(`Verified ${Math.min(start + 4, plans.length)}/${plans.length} catalog assets`)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
