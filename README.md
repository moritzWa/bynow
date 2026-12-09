# ByNow

A Chrome new-tab extension. Every new tab shows your life on one horizontal timeline next to one or two people who built something big, aligned by age, with an estimated death for everyone.

![new tab](docs/newtab.png)

- Hover any dot for the event, its date and how it compares with your age ("You reach this age in 3.4 years").
- The caption above each timeline says what that person had done at your age, and what came next.
- Death markers: actual for people who died, a statistical estimate (US-style life table, by current age and sex) for everyone alive, including you. You can override your own age at death.
- Separate from the older `age-motivation` extension.

## Install (unpacked)

1. `chrome://extensions` → Developer mode → Load unpacked → pick this folder.
2. The setup page opens. Enter your birthdate, copy the prompt, give it to your AI assistant, paste the JSON answer back, save.

No build step, no dependencies, no network calls. Everything is stored in `chrome.storage.local`.

## Setup flows

- **Chat assistant:** copy the prompt, paste the reply (a fenced JSON block is fine) into the setup page. It is validated live: bad dates, events before birth and future events are skipped with a message.
- **Coding agent:** run Claude Code, Codex or similar in this folder with the "Coding agent" prompt. It writes `profile.json`. A fresh install picks it up automatically; otherwise press "Load profile.json" on the setup page.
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
