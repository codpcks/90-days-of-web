// Puts the built course into update/, where the installed apps look for it.
// Usage: node scripts/release.mjs "First change" "Second change"
import fs from 'node:fs'; import crypto from 'node:crypto';
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8')), notes = process.argv.slice(2);
const page = fs.readFileSync('dist/index.html');
if (!page.includes(`"${version}"`)) throw Error('dist/ is not built from this version. Run: npm run build');
let old = {}; try { old = JSON.parse(fs.readFileSync('update/latest.json', 'utf8')); } catch { /* first release */ }
const sha256 = crypto.createHash('sha256').update(page).digest('hex');
if (old.version === version && old.sha256 !== sha256) throw Error(`Version ${version} is already published. Raise "version" in package.json.`);
fs.mkdirSync('update', { recursive: true });
// The version before stays for a while, because caches may still name it.
for (const f of fs.readdirSync('update')) if (f.endsWith('.html') && f !== `${old.version}.html`) fs.rmSync(`update/${f}`);
fs.writeFileSync(`update/${version}.html`, page);
fs.writeFileSync('update/latest.json', JSON.stringify({ version, shell: 2, sha256, notes: notes.length ? notes : old.notes || [] }, null, 2) + '\n');
console.log('Release', version, sha256);
