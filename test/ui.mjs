import { chromium } from 'playwright-core'; import fs from 'node:fs';
const days = JSON.parse(fs.readFileSync('dist/days.json'));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const cx = await b.newContext({ viewport: { width: 1320, height: 880 } }); const pg = await cx.newPage();
pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message)); const A = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); };
const U = 'file://' + process.cwd() + '/dist/index.html'; const shot = (n, f) => pg.screenshot({ path: `/tmp/s-${n}.png`, fullPage: !!f });
const strip = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
const key = new Map(); days.forEach(d => d.quiz.forEach(q => { key.set(strip(q.q) + '|' + d.n, q.typed ? { typed: q.typed[0] } : strip(q.a[0])); if (q.again) key.set(strip(q.again.q) + '|' + d.n, { typed: q.again.typed[0] }); }));
// `which` says which questions get the right answer: a number (the first ones) or a function.
async function answer(n, which) {
  const right = typeof which === 'number' ? i => i < which : which;
  const fs_ = await pg.locator('fieldset').all();
  for (const [i, f] of fs_.entries()) {
    const q = (await f.locator('legend > span').nth(1).textContent()).trim(); const from = await f.locator('.from').count() ? +(await f.locator('.from').textContent()).match(/\d+/)[0] : n;
    const good = key.get(q + '|' + from); if (!good) throw Error('no key ' + q); if (good.typed) { await f.locator('.typed input').fill(right(i) ? ` ${good.typed} ` : 'zzz'); continue; }
    const opts = await f.locator('.opt').all(); for (const o of opts) if (((await o.locator('span').textContent()).trim() === good) === right(i)) { await o.click(); break; }
  }
  await pg.click('button[type=submit]'); return fs_.length;
}
await pg.goto(U); await shot('home');
await pg.goto(U + '#/day/2/quiz'); A(await pg.locator('.today').count() === 1, 'locked day 2 cannot be opened by address');
await pg.locator('.cell').nth(1).click({ force: true }); A(await pg.locator('.today').count() === 1, 'locked square does nothing');
await pg.click('.today .btn'); await shot('overview'); await pg.click('.page .btn.big'); await pg.waitForTimeout(700); await shot('lesson', true);
await pg.click('#practice .tools .btn:has-text("Check")'); await pg.waitForFunction(() => /done|works/.test(document.querySelector('#practice .verdict').textContent)); A((await pg.textContent('#practice .verdict')).startsWith('0 of 2'), 'practice reports open points');
await pg.click('.next button'); await shot('quiz', true);
await pg.click('button[type=submit]'); A((await pg.textContent('form .small')).includes('Question 1'), 'unanswered questions are caught');
await answer(1, 2); A(await pg.textContent('h1') === 'Not yet', '40% fails'); A(await pg.locator('text=Right answer:').count() === 0, 'fail does not name the right answer'); A(await pg.locator('.answers li').first().locator('text=Why:').count() === 1 && await pg.locator('.answers li').first().locator('text=Another example:').count() === 1, 'a mistake gets a reason and an example'); await shot('fail', true);
A(await pg.evaluate(() => !JSON.parse(localStorage.web90).days[1].passed), 'day 2 still locked');
await pg.locator('.answers a').first().click(); await pg.waitForTimeout(300); A(pg.url().endsWith('/day/1/lesson') && await pg.evaluate(() => document.activeElement.tagName === 'H2'), 'the link opens the section'); await pg.goto(U + '#/day/1/quiz'); await pg.waitForTimeout(100); await answer(1, 3); A(await pg.textContent('h1') === 'Review passed', '60% passes'); await shot('pass', true);
await pg.click('text=Go to day 2'); await pg.waitForTimeout(150); A((await pg.textContent('h1')) === days[1].title, 'day 2 opens');
await pg.goto(U + '#/day/1/quiz'); await pg.reload(); await answer(1, 0); A(await pg.evaluate(() => JSON.parse(localStorage.web90).days[1].passed && JSON.parse(localStorage.web90).days[1].best === 60), 'later fail keeps the pass, survives reload');
const jump = async n => { await pg.evaluate(n => { const s = JSON.parse(localStorage.web90); for (let i = 1; i < n; i++) s.days[i] = { ...s.days[i], passed: 'x', best: 80, tries: 1 }; localStorage.web90 = JSON.stringify(s); }, n); await pg.reload(); };
await jump(10); await pg.goto(U + '#/day/10/quiz'); A(await answer(10, 6) === 10, 'project day has 10 questions'); A(await pg.textContent('h1') === 'Not yet', '5 of today and 1 earlier fails, although it is 60%');
await pg.click('.act button:has-text("Retake")'); await answer(10, i => i === 0 || i > 4); A(await pg.textContent('h1') === 'Not yet', '1 of today and 5 earlier fails');
await pg.click('.act button:has-text("Retake")'); await answer(10, i => i < 3 || i > 6); A(await pg.textContent('h1') === 'Review passed', '3 and 3 passes'); await shot('mixed', true); A((await pg.locator('.group').count()) === 2, 'two bars in a mixed review');
await jump(50); await pg.goto(U + '#/day/50/lesson'); await pg.waitForTimeout(400); await pg.locator('#practice').scrollIntoViewIfNeeded(); await pg.waitForTimeout(500); await pg.locator('#practice .bench').screenshot({ path: '/tmp/s-bench50.png' });
await jump(70); await pg.goto(U + '#/day/70/lesson'); await pg.waitForTimeout(500);
console.log(pg.url(), await pg.textContent('h1'), await pg.locator('#practice .pane').count(), errs); const ed = pg.locator('#practice .pane:not([hidden]) .cm-content'); await ed.click(); await pg.keyboard.press('Control+A'); await pg.evaluate(t => navigator.clipboard?.writeText?.(t).catch(() => 0), ''); await pg.keyboard.insertText(days[69].practice.solution.js);
await pg.keyboard.press('Control+Enter'); await pg.click('#practice .tools .btn:has-text("Check")'); await pg.waitForFunction(() => /of|works/.test(document.querySelector('#practice .verdict').textContent)); A((await pg.textContent('#practice .verdict')).startsWith('Everything'), 'typed solution passes in the app');
await pg.locator('#practice').screenshot({ path: '/tmp/s-prac70.png' });
await pg.reload(); await pg.waitForTimeout(400); A((await pg.locator('#practice .pane:not([hidden]) .cm-content').textContent()).includes('createRow'), 'practice code is saved');
await jump(89); await pg.goto(U + '#/day/89/lesson'); await pg.waitForTimeout(300); await pg.locator('#practice').screenshot({ path: '/tmp/s-ticks.png' });
await pg.goto(U + '#/day/65/lesson'); await pg.waitForTimeout(300); await pg.evaluate(() => scrollTo(0, 700)); await pg.waitForTimeout(500); await shot('live65');
await jump(90); await pg.goto(U + '#/day/90/quiz'); await answer(90, 10); A((await pg.textContent('h1')) === 'All 90 reviews passed', 'finish');
await pg.goto(U + '#/'); await pg.waitForTimeout(150); A((await pg.textContent('h1')).startsWith('One thing left'), 'reviews alone do not verify the site'); await pg.click('.today .btn'); await pg.waitForTimeout(150);
const send = async () => { await pg.click('.final button[type=submit]'); await pg.waitForTimeout(200); return (await pg.locator('.final .verdict').count()) ? pg.textContent('.final .verdict') : 'home'; };
const pts = async a => { for (const [i, v] of a.entries()) await pg.locator('.final fieldset').nth(i).locator(`input[value="${v}"]`).check(); };
A((await send()).includes('6 of 6 areas'), 'final: points are needed'); await pts([2, 2, 2, 2, 2, 0]); A((await send()).includes('No area may be missing'), 'final: no zero'); await pts([2, 2, 2, 1, 1, 1]); A((await send()).startsWith('9 of 12'), 'final: 9 is not enough');
await pts([2, 2, 2, 2, 1, 1]); A((await send()).includes('write what you saw for: Structure'), 'final: an observation for each area'); for (const x of ['structure', 'layout', 'interaction', 'access', 'form', 'upkeep']) await pg.fill('#seen-' + x, 'I saw it');
A((await send()).includes('how you can show'), 'final: how to show it'); await pg.locator('input[value=local]').check(); A((await send()).includes('your explanation'), 'final: explanation'); await pg.fill('#proof', 'Documents, my-website'); await pg.fill('#why', 'Because'); await shot('final', true);
A(await send() === 'home' && await pg.textContent('h1') === 'You did it.', 'final: a local demonstration is enough'); A(/Self-assessed, .*not published/.test(await pg.textContent('.tally')), 'home: self-assessed, and not published');
await pg.goto(U + '#/final'); await pg.fill('#why', 'Changed'); A((await pg.textContent('.final .tip')).startsWith('Draft.'), 'final: a later change is a draft'); await pg.fill('#why', 'Because'); A((await pg.textContent('.final .tip')).startsWith('Self-assessed'), 'final: the same text is the submitted one'); await pg.fill('#why', 'Changed'); await pg.goto(U + '#/'); await pg.waitForTimeout(150); A((await pg.textContent('.tally')).includes('changed since then') && await pg.evaluate(() => JSON.parse(localStorage.web90).final.submitted.why === 'Because'), 'the submitted version stays');
await pg.selectOption('#theme', 'dark'); await shot('homedark', true); await pg.goto(U + '#/day/53/lesson'); await pg.waitForTimeout(700); await shot('dark');
await pg.setViewportSize({ width: 420, height: 800 }); await pg.goto(U + '#/'); await pg.waitForTimeout(200); A(await pg.evaluate(() => document.documentElement.scrollWidth <= 420), 'fits narrow'); await shot('narrow');
await pg.goto(U + '#/day/53/lesson'); await pg.waitForTimeout(300); A(await pg.evaluate(() => document.documentElement.scrollWidth <= 420), 'lesson fits narrow');
await pg.setViewportSize({ width: 1320, height: 880 }); await pg.goto(U + '#/'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Save a backup')]); await dl.saveAs('/tmp/backup.json');
await pg.click('.settings button:has-text("Start again")'); await pg.click('dialog button:has-text("Start again")'); await pg.waitForTimeout(200); A((await pg.textContent('.today .kicker')).includes('day 1 of'), 'start again resets');
fs.writeFileSync('/tmp/broken.json', JSON.stringify({ v: 1, days: { 5: { passed: 'x', code: { html: 7 } } } })); const input = '.settings input[type=file]';
await pg.setInputFiles(input, '/tmp/broken.json'); await pg.waitForTimeout(150); A((await pg.textContent('.settings')).includes('day 5 is damaged. Your progress has not changed'), 'a damaged backup is refused');
await pg.setInputFiles(input, '/tmp/backup.json'); await pg.waitForSelector('dialog[open]'); const q = await pg.textContent('dialog'); A(/90 days passed, \d+ drafts?/.test(q) && q.includes('0 days passed'), 'the backup is shown before it is loaded'); await pg.click('text=Keep what I have'); A((await pg.textContent('.today .kicker')).includes('day 1 of'), 'saying no changes nothing');
await pg.setInputFiles(input, '/tmp/backup.json'); await pg.click('dialog button:has-text("Load the backup")'); await pg.waitForTimeout(300); A((await pg.textContent('h1')) === 'You did it.', 'backup restores');
await pg.click('text=Bring back earlier progress'); await pg.click('text=Bring it back'); await pg.waitForTimeout(200); A((await pg.textContent('.today .kicker')).includes('day 1 of'), 'the progress from before comes back');
console.log('page errors', errs); await b.close();
