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

- `content/`: the lessons, quizzes and practice checks. `feedback.txt` holds an example for each question, and `again.txt` a worked example and a second question for each typed one.
- `src/`: the page. `electron/`: the Windows app around it.
- `test/`: `content.mjs` runs every solution and example, `answers.mjs` checks the grading of typed answers, `audit.mjs` runs cases that must and must not pass, `quiz.mjs` checks the rules, `ui.mjs` and `practice.mjs` click through the app, `electron.mjs`, `update.mjs` and `from-2.0.mjs` test the Windows app's code on Linux.
- `update/`: what installed apps download. Written by the release script.

## Typed answers

In a quiz, `~` is an accepted answer, `^` names its kind (`src/answers.js` lists them), and `!` comments on a typical mistake. The kind decides what counts: a path is compared letter by letter, HTML by its tags, attributes and text, CSS by property and value, and JavaScript by its smallest parts. Answers are never run.
