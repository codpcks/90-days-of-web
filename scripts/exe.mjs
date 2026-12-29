import fs from 'node:fs'; import * as R from 'resedit';
const [, , a, b] = process.argv; const exe = R.NtExecutable.from(fs.readFileSync(a), { ignoreCert: true }); const res = R.NtExecutableResource.from(exe);
const ico = R.Data.IconFile.from(fs.readFileSync('assets/icon.ico')); const g = R.Resource.IconGroupEntry.fromEntries(res.entries)[0];
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map(i => i.data));
const v = R.Resource.VersionInfo.fromEntries(res.entries)[0]; const lang = v.getAllLanguagesForStringValues()[0];
const n = JSON.parse(fs.readFileSync('package.json', 'utf8')).version.split('.').map(Number); v.setFileVersion(...n, 0); v.setProductVersion(...n, 0);
v.setStringValues(lang, { ProductName: '90 Days of Web', FileDescription: '90 Days of Web', InternalName: '90 Days of Web', OriginalFilename: '90 Days of Web.exe', CompanyName: '', LegalCopyright: '' });
v.outputToResourceEntries(res.entries); res.outputResource(exe); fs.writeFileSync(b, Buffer.from(exe.generate())); console.log('exe ok');
