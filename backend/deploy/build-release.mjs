import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Build outside the normal dist trees. They can contain local browser profiles,
// temporary credentials, test fixtures and logs that must never be packaged.
const root = fileURLToPath(new URL('../../', import.meta.url))
const output = resolve(root, 'backend/dist')
await mkdir(output, { recursive: true })
const release = await mkdtemp(resolve(output, 'release-'))
const api = resolve(release, 'backend')
const web = resolve(release, 'frontend/dist')
const backend = resolve(root, 'backend')
const frontend = resolve(root, 'frontend')
const buildEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
  /^(PATH|PATHEXT|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|LANG|HOME|USERPROFILE|LOCALAPPDATA|APPDATA)$/i.test(k)))
function run(cwd, tool, args) {
  execFileSync(process.execPath, [resolve(cwd, 'node_modules', tool), ...args], {
    cwd, env: { ...buildEnv, VITE_API_BASE_URL: '/' }, stdio: 'inherit',
  })
}
run(backend, 'typescript/bin/tsc', ['--outDir', resolve(api, 'dist')])
run(frontend, 'typescript/bin/tsc', ['--noEmit'])
run(frontend, 'vite/bin/vite.js', ['build', '--outDir', web, '--mode', 'production'])
for (const name of ['package.json', 'package-lock.json']) {
  await copyFile(resolve(backend, name), resolve(api, name))
}
await copyFile(resolve(backend, 'deploy/check-ready.mjs'), resolve(api, 'check-ready.mjs'))
for (const entry of await readdir(web, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue
  const file = resolve(entry.parentPath, entry.name)
  const relative = file.slice(web.length + 1).replaceAll('\\', '/')
  if (!entry.isFile() || !/^(index\.html|favicon\.svg|assets\/[\w.-]+\.(js|css|woff2?)|images\/(battaramulla|colombo|hero|kottawa|maharagama|malabe|nugegoda)\.webp)$/.test(relative)) {
    throw Error('Unexpected public build file. Review before releasing.')
  }
  if (entry.name.endsWith('.js') && (await readFile(file)).includes('localhost:5000')) {
    throw Error('Unexpected development endpoint')
  }
}
console.log('Local release candidate:', release)
