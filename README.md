# LinkedIn Wrapped

Turn your year on LinkedIn into a school report card. Your agent finds five stories, grades them and assigns homework. You get **one blue 2160 × 2700 PNG** and a short caption to edit.

<img src="examples/preview.png" alt="Fictional LinkedIn Wrapped sample. A first-time author earns an A+ for publishing a book and an F for getting outperformed by the cat sitting on it." width="480">

*Fictional example. Bring your own numbers, stories and optional portrait.*

## Install

Use an agent that supports [Agent Skills](https://agentskills.io) and can run Node.js 20+ and npm.

```sh
npx skills add Usgupta/linkedin-wrapped
```

Or clone directly into Codex's skills folder.

```sh
git clone https://github.com/Usgupta/linkedin-wrapped.git ~/.codex/skills/linkedin-wrapped
```

Start a new agent session and try this prompt.

> Use $linkedin-wrapped to make my 2026 LinkedIn Wrapped. I attached my creator analytics export and some posts. Give me a gentle roast, keep one real win, and bring the funniest detail back in the homework. Ask me for any missing stories.

## What to bring

- **Analytics.** Open [creator content analytics](https://www.linkedin.com/analytics/creator/content/), choose the dates and export the spreadsheet. The importer reads English XLSX sheets named ENGAGEMENT and FOLLOWERS with daily dates in M/D/YYYY, ISO or Excel date format. You can also use [monthly counts](examples/stats.json) in the order impressions, engagements, new followers.
- **Five moments.** Paste post text or dated notes, including the detail that made each one funny. The export can contain links to selected posts without their text. The agent can use your signed-in browser if you authorize it and the agent supports it.
- **Optional photo.** A square JPEG or PNG works best. Leave it out for the smiling star.

## Run the sample without an account

From a clone of this repository, run the following commands.

```sh
npm ci --ignore-scripts
npm run demo
```

Open `output/demo/preview.png`. The same folder contains the full-size PNG and caption. The renderer works without an API key or browser. To use your own data from the terminal, edit a private copy of [report.json](examples/report.json) and follow the [extraction and rendering commands](SKILL.md). Run `npm test` for the automated checks.

## How the numbers work

Totals come from daily rows within the selected year. The new follower total counts additions during that period. Each sparkline uses its own compressed logarithmic scale so a viral month leaves smaller changes visible. Compare trends within each chart. Partial periods show their endpoints. Missing days inside the range stop the import. Card typography targets English text.

## Privacy and license

The scripts process files locally and never open post links, upload your workbook or publish to LinkedIn. Your chosen agent may send inputs to its model provider. Keep personal files outside the repository and review the image and caption before sharing.

Independent project, unaffiliated with LinkedIn. Original code and templates use the [MIT license](LICENSE). Archivo Black, Caveat, IBM Plex Mono and Inter ship with their [SIL Open Font licenses](assets/fonts).
