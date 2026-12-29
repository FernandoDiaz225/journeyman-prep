// Creates the sync database on Cloudflare, writes its id to wrangler.jsonc and creates the table.
// Safe to run again: it skips whatever is already done.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const NAME = 'journeyman-prep'
const run = (args, quiet) => spawnSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit', shell: process.platform === 'win32' })
const must = (args) => { if (run(args).status !== 0) { console.error(`\nThis step failed: wrangler ${args.join(' ')}`); process.exit(1) } }
const list = () => {
  const { status, stdout } = run(['d1', 'list', '--json'], true)
  if (status !== 0) return null
  try { return JSON.parse(stdout.slice(stdout.indexOf('['))) } catch { return null }
}

let databases = list()
if (!databases) {
  console.log('Sign in to Cloudflare in the browser window that opens.')
  must(['login'])
  databases = list()
}
if (!databases) { console.error('Could not read your databases from Cloudflare.'); process.exit(1) }

if (!databases.some((d) => d.name === NAME)) {
  must(['d1', 'create', NAME, '--update-config=false'])
  databases = list() ?? []
}
const id = databases.find((d) => d.name === NAME)?.uuid
if (!id) { console.error('The database was not found after creating it. Run this again.'); process.exit(1) }

const config = readFileSync('wrangler.jsonc', 'utf8')
const entry = /("database_name": "journeyman-prep")(, "database_id": "[^"]*")?/
if (!entry.test(config)) { console.error(`Add this to d1_databases in wrangler.jsonc: "database_id": "${id}"`); process.exit(1) }
writeFileSync('wrangler.jsonc', config.replace(entry, `$1, "database_id": "${id}"`))

must(['d1', 'migrations', 'apply', 'DB', '--remote'])
console.log('\nDone. Now commit wrangler.jsonc and push.')
