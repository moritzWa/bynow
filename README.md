# ByNow

A Chrome new-tab extension. Your timeline and up to three other lives share one horizontal age scale. A blue line marks your current age across all four rows.

![new tab](docs/newtab.png)

- Hover any dot for the event, its date and how it compares with your age ("You reach this age in 3.4 years").
- Hover or focus a living person's endpoint to see the calculation: current age + average remaining years for that age and sex. ByNow uses the [SSA 2023 period life table](https://www.ssa.gov/oact/STATS/table4c6.html) from the 2026 Trustees Report, interpolating between birthdays. If sex is unspecified, it averages the two tables. These are population averages under 2023 mortality rates. A chosen endpoint in your profile overrides the estimate; deceased people show their actual endpoint.
- Separate from the older `age-motivation` extension.

## Install (unpacked)

1. `chrome://extensions` → Developer mode → Load unpacked → pick this folder.
2. The setup page opens. Copy the coding-agent prompt and run it in the extension folder. When the agent writes your timeline, open a new tab.

No build step, no dependencies, no network calls. Everything is stored in `chrome.storage.local`.

## Setup flows

- **Chat assistant:** copy the prompt, paste the reply (a fenced JSON block is fine) into the setup page. Valid replies save automatically. During validation, bad dates, events before birth and future events are skipped with a message.
- **Coding agent:** run Claude Code, Codex or similar in this folder with the "Coding agent" prompt. It writes `profile.json`. Each new tab checks for a changed file. Edits made in Setup survive if the file stays the same. Personal profile files are ignored by Git.
- **More people:** the setup page has a prompt that makes your assistant write timelines for people you name. They are stored next to your profile and join the pool. Check the dates; AI biographies get things wrong.

## Layout

```text
manifest.json, background.js   MV3 shell, opens setup on install
newtab.html/css/js             the timeline page (SVG built in JS)
onboarding.html/css/js         setup + options page
lib/core.js                    dates, ages, life expectancy, validation, label placement (pure, tested)
lib/prompts.js                 the three AI prompts
lib/storage.js                 chrome.storage with a localStorage fallback for previews
data/people.js                 built-in people and their dated events
sample/sample-profile.json     fictional profile for previews (newtab.html?demo)
tests/core.test.mjs            node --test tests/core.test.mjs
tests/e2e.mjs                  loads the real extension in Chromium and runs onboarding -> new tab
tools/shot.sh                  headless screenshot of a page
```

## Default roster

All 84 individuals in the [original Age-Motivation cards](https://github.com/moritzWa/age-motivation/blob/e3db57a082f854fca9bad64a65e07b2940288e42/src/Components/successfulPeopleData.ts) are included. The original has 97 cards with 83 distinct name labels; Larry Page and Sergey Brin shared one label. Each has a separate timeline here. The upstream spellings “Isaak Newton” and “Austin Russel” map to Isaac Newton and Austin Russell. Brendan Foody, Jensen Huang, Peter Thiel, and Warren Buffett bring the default rotation to 88. An optional personal shortlist only changes what that user sees.

## Open questions

- Whether the user's lane should zoom in on the last ~10 years so recent events are not crowded.
