# ByNow

**What had other people done by your age?** ByNow replaces Chrome’s new tab with your milestones and theirs, lined up by age instead of calendar year. The blue dotted line marks where you are today.

[Download for Chrome](https://github.com/moritzWa/bynow/archive/refs/heads/main.zip) · [Installation](#try-it-in-chrome) · [Add your timeline](#add-your-timeline)

![ByNow new tab showing a sample timeline and comparison lives on one age scale](docs/newtab.png)

Each new tab draws from a shuffled roster of founders, scientists, artists, and writers. A short window might show two people alongside you; a tall one can show five. Resizing keeps the visible rows in order. Hover or focus a milestone to see its date and how far it falls from your age.

The 89 timelines include early accomplishments as well as the famous ones. Before founding Cognition, Scott Wu [scored 600/600 at the International Olympiad in Informatics](https://stats.ioinformatics.org/results/2014). Before joining PayPal, Keith Rabois [clerked on the Fifth Circuit and worked as an associate at Sullivan & Cromwell](https://signal.nfx.com/investors/keith-rabois). All 84 people from the original Age-Motivation extension are included.

## Try it in Chrome

1. [Download ByNow](https://github.com/moritzWa/bynow/archive/refs/heads/main.zip) and unzip it somewhere you’ll keep it. You can also clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`. No build or API key is required.
4. Open a new tab. Choose **Preview with a sample profile** to try it before adding your own life.

## Add your timeline

**With a coding agent:** Copy the prompt from Setup and give it to your agent. Under **Coding agent → Import profile.json**, choose the file the agent saved. For an unpacked installation, you can also save the file beside `manifest.json` and open a new tab to load it.

**With a chat assistant:** Choose **Chat assistant** in Setup, copy its prompt, then paste the JSON reply back. Valid entries save automatically. You can review and remove individual events.

![ByNow setup, with the coding-agent and chat-assistant options](docs/setup.png)

The extension stores your profile in Chrome on this computer. It doesn’t send it to a server. If you use an external assistant, you choose what to share with it. A [fictional profile](sample/sample-profile.json) shows the file format; your own profile file is ignored by Git.

## Reading the chart

- **People:** Everyone is eligible by default. Open the gear at the bottom right to choose a shortlist, add someone, or set a fixed row count.
- **Milestones:** Darker labels mark major events. The major event nearest your age gets full contrast. Approximate dates stay approximate in the tooltip.
- **Weeks left:** The estimate uses your current age plus the average years remaining for that age and sex in the [SSA 2023 period life table](https://www.ssa.gov/oact/STATS/table4c6.html). Hover an endpoint for the calculation. People who have died are shown at their actual age at death.

## Development

ByNow is a Manifest V3 extension written in JavaScript. Edit the files, reload the extension in Chrome, then open a new tab. The [roster](data/people.js) includes the [original profiles](data/age-motivation.js); the [short labels](data/short-labels.js) keep detail available on hover.

Run the logic tests with `node --test tests/core.test.mjs`. To exercise the unpacked extension, install Playwright and its Chromium browser, then run `node tests/e2e.mjs`.
