# 90 Days of Web

A 90-day course in HTML, CSS and JavaScript, from the first heading to a published website. It runs as a Windows app or as a single HTML file, and it works without the internet.

## How updates reach the app

The app looks at `update/latest.json` when it starts. If the version there is newer, it downloads that one HTML file, checks its SHA-256 sum and uses it. Progress stays on the learner's computer and is never sent anywhere.

## Publish a new version

1. Change the lessons in `content/` or the code in `src/`.
2. Raise `version` in `package.json`.
3. `npm install`, then `npm run build` and `npm test`.
4. `npm run release -- "What changed" "Another change"`
5. Commit and push to `main`.

Changes in `electron/` do not travel this way. They need a new copy of the app (`scripts/package.sh`).

## Folders

- `content/`: the lessons, quizzes and practice checks. `feedback.txt` holds an example for each question.
- `src/`: the page. `electron/`: the Windows app around it.
- `test/`: `content.mjs` runs every solution and example, `audit.mjs` runs cases that must and must not pass, `ui.mjs` clicks through the app, `update.mjs` tests updates.
- `update/`: what installed apps download. Written by the release script.
