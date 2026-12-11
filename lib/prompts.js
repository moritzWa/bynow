// Prompts the user pastes into their own AI assistant. The assistant knows them;
// the extension only validates and stores the result.

const EVENT_RULES = `- "date": YYYY-MM-DD, YYYY-MM or YYYY. Use the least precise form you are sure of.
- "title": aim for 2–3 words (e.g. "Creates Git"); put extra detail in "note". Use present tense, no emoji (e.g. "Co-founds RemNote").
- "note": optional, 80 characters max.
- "major": true for only the 5 to 8 biggest milestones, false for the rest.
- Only real, verifiable facts. Do not invent or guess. If you are unsure about an event, leave it out.
- Nothing in the future.`;

const USER_SHAPE = `{
  "name": "First name",
  "birthdate": "YYYY-MM-DD",
  "sex": "male | female | null",
  "estDeathAge": null,
  "events": [
    { "date": "2020-04", "title": "Co-founds Acme", "note": "optional detail", "major": true }
  ]
}`;

const PEOPLE_SHAPE = `{
  "people": [
    {
      "id": "short-slug",
      "name": "Full Name",
      "born": "YYYY-MM-DD",
      "died": "YYYY-MM-DD, omit if still alive",
      "sex": "male | female",
      "tagline": "what they are known for, 6 words max",
      "events": [
        { "date": "YYYY-MM", "title": "Founds X", "note": "", "major": true }
      ]
    }
  ]
}`;

const birthLine = (birthdate) =>
  birthdate
    ? `My birthdate is ${birthdate}.`
    : "If you do not know my exact birthdate (YYYY-MM-DD), ask me for it before answering.";

export function chatPrompt({ birthdate } = {}) {
  return `I'm setting up a Chrome extension that plots my life on a timeline next to people I admire. Build my timeline from everything you know about me: our past chats, your memory, anything I've shared.

${birthLine(birthdate)}

Reply with ONE JSON code block and nothing else, in exactly this shape:

${USER_SHAPE}

Rules:
- 10 to 25 events: founding or joining companies, launches, funding, degrees, big moves, awards, major projects, personal turning points I would want on a timeline of my life.
${EVENT_RULES}
- "estDeathAge": leave null unless I told you what I expect.`;
}

export function agentPrompt({ birthdate } = {}) {
  return `I'm setting up ByNow, a Chrome extension that plots my life on a timeline next to people I admire. Save my timeline as a local file named profile.json in our working folder.

Use everything you know about me: your memory, notes, and (if you have access) my CV, bio and project files on this machine. ${birthLine(birthdate)}

Write the file in exactly this shape:

${USER_SHAPE}

Rules:
- 10 to 25 events: founding or joining companies, launches, funding, degrees, big moves, awards, major projects, personal turning points.
${EVENT_RULES}
- "estDeathAge": leave null unless I told you what I expect.

Check that the file parses as JSON. Tell me its full path so I can select it in ByNow’s Setup under Coding agent → Import profile.json. If I am using the unpacked extension and you saved the file beside its manifest.json, tell me to open a new tab to import it automatically.`;
}

export function peoplePrompt({ names = "" } = {}) {
  return `I'm adding people to a Chrome extension that compares my life timeline with theirs. Build timelines for these people: ${names.trim() || "[list the people here]"}

Reply with ONE JSON code block and nothing else, in exactly this shape:

${PEOPLE_SHAPE}

Rules:
- 8 to 15 events per person, covering education, first ventures, breakthroughs, big wins and the late-career milestones.
- Include a documented early result when available: a first job, a project, or a competition placement. Distinguish team from individual results and a medal from first place.
${EVENT_RULES}
- Use well documented public facts only. Dates must be right to the year, ideally the month.
- Anyone who is not famous enough for you to be certain: skip them and say so after the code block.`;
}
