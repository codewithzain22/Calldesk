// Runs every test file in this folder. Use: npm test
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { readdirSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const here = resolve(import.meta.dirname)
const out = resolve(here, '..', '.test-build')
mkdirSync(out, { recursive: true })

let failed = 0
for (const file of readdirSync(here).filter((f) => f.endsWith('.test.ts')).sort()) {
  const name = file.replace('.test.ts', '')
  console.log(`\n=== ${name} ===`)
  await build({
    entryPoints: [resolve(here, file)],
    outfile: resolve(out, `${name}.mjs`),
    bundle: true,
    platform: 'node',
    format: 'esm',
    banner: { js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" },
    logLevel: 'error',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': '"https://test.supabase.co"',
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"test-key"',
    },
    alias: { 'npm:@supabase/supabase-js@2': resolve(here, 'stubs/supabase.ts') },
  })
  const run = spawnSync('node', [resolve(out, `${name}.mjs`)], { stdio: 'inherit' })
  if (run.status !== 0) failed++
}
console.log(failed === 0 ? '\nAll test files passed.' : `\n${failed} test file(s) failed.`)
process.exit(failed ? 1 : 0)
