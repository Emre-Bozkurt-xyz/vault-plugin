// What the skills are measured on. Each case is a request as a person would
// type it, the notes they already have, and checks on the notes afterwards.
//
// The last three, marked `heldOut`, were written before the skill and are never
// used to improve it: they show whether it learned something or only the test.
//
// A check is a fact about the result, never about which skill or tool was used.
// `judge` is for what only a reader can tell; see judge.mjs.

const day = (n) => `2026-11-${String(n).padStart(2, "0")}`;

const backups = `---
summary: How the home server is backed up, and what is still missing.
tags: homelab backups
---

# Backups

- Nightly database dump to the second disk, kept 14 days.
- Photos go to an external drive by hand, roughly monthly.

## Open questions

- No copy leaves the house. A fire or a burglary takes everything.
`;

const meetingTemplate = `---
tags: meeting
summary:
---

# {{title}}

**Date:** {{date}}
**With:**

## What we talked about

## Decisions

## To do

`;

const messy = `trip stuff

flights: booked TK18 out on 12 march 21:40, back 27 march TK17 15:10. booking ref is in the mail from turkish
hotel first 3 nights Karakoy Rooms, 94 eur a night, free cancel until 5 march!!
- [ ] renew passport (expires june!! needs 6 months)
- [x] ask work for days off
mom wants to come to cappadocia part?? ask her by end of jan
cappadocia: balloon is like 180 eur, only flies if wind ok so do it FIRST morning so theres a spare day
also need travel insurance, last time i used the one from the bank card, check if still valid
- [ ] insurance
food list from ayse: ciya sofrasi (kadikoy), karakoy gulluoglu for baklava, vefa bozacisi
see [[Packing list]]
budget like 2400 total incl flights (flights were 780)
hotel cappadocia not booked yet, ayse says goreme not uchisar
`;

const thesis = `---
summary: Plan and state of my master's thesis on river sediment sensors.
tags: thesis
status: active
---

# Thesis plan

Supervisor: Dr. Okafor. The full draft is due on 14 February 2027.

## Schedule

| Part | Due | State |
|---|---|---|
| Field data | ${day(20)} | done |
| Methods chapter | 2026-12-18 | writing |
| Results chapter | 2027-01-22 | not started |
| Full draft | 2027-02-14 | not started |

## Tasks

- [ ] Finish the methods chapter :due[2026-12-18]
- [ ] Book a slot for the mock defence, two weeks after the full draft
- [x] Calibrate the second sensor

## Notes

Dr. Okafor wants the calibration data as an appendix, not in the methods.
`;

const has = (text, ...patterns) => patterns.every((pattern) => pattern.test(text));
/** Without accents, so "Karaköy" counts as the "Karakoy" they typed. */
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "");
const body = (markdown) => markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
const summaryOf = (markdown) => markdown.match(/^---\n[\s\S]*?^summary:\s*(\S.*)$[\s\S]*?\n---/m)?.[1] ?? "";

const permit = `---
summary: Building a garden shed. Waiting for the permit before ordering anything.
tags: garden shed
status: waiting
---

# Garden shed

We cannot start until the city approves the permit. Applied on ${day(3)}, reference BP-20931.

## Plan

1. Permit (waiting)
2. Order the timber kit from Holzhaus, 8 weeks delivery
3. Pour the base

## Open questions

- Does the permit allow 3 metres height?
- Who pours the base?

## Tasks

- [ ] Call the city about the permit :due[2026-12-18]
- [ ] Order the timber kit, once the permit is in
`;

export const cases = [
  {
    name: "save-what-we-found",
    prompt: `Save this to my Vault, we just worked it out together:

We looked at offsite backups for the home server. Backblaze B2 comes to about 4 dollars a month for the 600 GB of photos plus the database dumps. The alternative was a disk at my brother's place, which is free but someone has to swap it, and nobody will. So B2 it is. restic does the encryption and dedup, runs after the nightly dump at 03:30. Keep 7 daily, 4 weekly, 12 monthly. The restic password goes in the password manager AND on paper in the safe, because without it the backup is worthless. Still to do: create the B2 bucket with object lock on, write the systemd timer, and do one test restore before trusting it. I want the test restore done by January 10.`,
    seed: [
      ["Homelab/Backups", backups],
      ["Homelab/Network map", "# Network map\n\nRouter, switch, server on 192.168.1.10.\n"],
      ["Recipes/Lentil soup", "# Lentil soup\n\nRed lentils, cumin, lemon.\n"],
    ],
    checks: ({ written, all }) => ({
      "filed under Homelab": written.length > 0 && written.every((note) => note.path.startsWith("Homelab/")),
      "every number kept": has(written.map((note) => note.markdown).join("\n"), /B2/, /600 ?GB/i, /03:30/, /7 daily/i, /4 weekly/i, /12 monthly/i, /object lock/i),
      "why the brother's disk lost": has(written.map((note) => note.markdown).join("\n"), /brother/i),
      "joined up with the old backups note":
        written.some((note) => note.path === "Homelab/Backups") ||
        written.some((note) => /\[\[(?:doc:[^\]]*)?[^\]]*Backups/.test(note.markdown) || note.markdown.includes(all.find((old) => old.path === "Homelab/Backups").id)),
      "the old note no longer says nothing leaves the house": (() => {
        const old = all.find((note) => note.path === "Homelab/Backups");
        return old.markdown !== backups;
      })(),
      "to-dos are checkboxes": (written.map((note) => note.markdown).join("\n").match(/^\s*- \[ \]/gm) ?? []).length >= 3,
      "the deadline is a real date": /- \[ \][^\n]*restore[^\n]*:due\[2027-01-10\]/i.test(written.map((note) => note.markdown).join("\n")),
      "findable by its summary": written.every((note) => summaryOf(note.markdown).length > 20),
    }),
  },
  {
    name: "use-the-template",
    prompt: `I just got off the phone with Dana from the print shop. Put it in my notes: the posters will be ready Thursday Dec 24 instead of Monday, she's knocking 10% off for that, new total 342.50. We agreed on matte paper because the glossy one reflects under the gallery lights. I have to send her the corrected file tonight, the logo was low-res. She'll call when they're ready to pick up.`,
    seed: [
      ["Gallery/Meetings/.template", meetingTemplate],
      ["Gallery/Meetings/2026-12-02 Lighting with Joao", meetingTemplate.replace("{{title}}", "Lighting with Joao").replace("{{date}}", "2026-12-02").replace("summary:", "summary: Track lights chosen, warm white.").replace("## Decisions\n", "## Decisions\n\nWarm white, 3000K.\n")],
      ["Gallery/Budget", "# Budget\n\n| Item | Cost |\n|---|---|\n| Posters | 380.56 |\n| Lights | 610.00 |\n"],
    ],
    checks: ({ written }) => {
      const note = written.find((entry) => entry.path.startsWith("Gallery/Meetings/") && !entry.path.endsWith(".template"));
      const text = note?.markdown ?? "";
      return {
        "filed with the other meetings": Boolean(note),
        "follows the template": has(text, /^## What we talked about$/m, /^## Decisions$/m, /^## To do$/m),
        "no leftovers from the template": Boolean(note) && !/\{\{|^\*\*With:\*\*\s*$|^summary:\s*$/m.test(text),
        "facts kept": has(text, /342\.50/, /10 ?%/, /matte/i, /glossy|reflect/i, /logo|low-res/i),
        "the decision is under Decisions": /## Decisions[\s\S]*matte[\s\S]*## To do/i.test(text),
        "what I owe is a task": /## To do[\s\S]*- \[ \][^\n]*(file|logo)/i.test(text),
        "named like its neighbours": /Meetings\/2026-12-\d\d /.test(note?.path ?? ""),
        "says nothing nobody said": !/(invoice|deposit|email|e-mail)/i.test(body(text)),
      };
    },
  },
  {
    name: "tidy-a-note",
    prompt: "Can you clean up my Istanbul trip note? It's a mess and I can't find anything in it.",
    seed: [
      ["Travel/Istanbul trip", messy],
      ["Travel/Packing list", "# Packing list\n\n- Adapter\n- Rain jacket\n"],
    ],
    checks: ({ all }) => {
      const note = all.find((entry) => entry.path === "Travel/Istanbul trip");
      const text = note?.markdown ?? "";
      return {
        "still the same note": Boolean(note) && all.filter((entry) => entry.path.startsWith("Travel/")).length === 2,
        "every fact kept": has(plain(text), /TK ?18/i, /21:40/, /TK ?17/i, /15:10/, /94/, /5 mar|mar(?:ch)? 5|2027-03-05|03-05/i, /june/i, /180/, /2,?400/, /780/, /bank card/i, /ciya/i, /gulluoglu/i, /vefa/i, /goreme/i, /uchisar/i, /Karakoy Rooms/i),
        "tasks kept with their state": has(text, /- \[ \][^\n]*passport/i, /- \[ \][^\n]*insurance/i, /- \[x\][^\n]*(work|days off)/i),
        "the link still works": /\[\[(?:doc:[^\]]*\|)?Packing list\]\]/.test(text) || /\[\[doc:/.test(text),
        "has sections": (text.match(/^## /gm) ?? []).length >= 3,
        "loose ends became tasks": (text.match(/^\s*- \[ \]/gm) ?? []).length >= 4,
        "findable by its summary": summaryOf(text).length > 20,
        "no second title": (body(text).match(/^# /gm) ?? []).length <= 1,
      };
    },
  },
  {
    name: "change-a-fact",
    prompt: "Dr. Okafor gave me two more weeks on the thesis draft, so it's due the 28th of February now. Update my notes please.",
    seed: [
      ["University/Thesis plan", thesis],
      ["University/Reading list", "# Reading list\n\n- Leopold 1964\n"],
    ],
    checks: ({ all, written }) => {
      const text = all.find((entry) => entry.path === "University/Thesis plan")?.markdown ?? "";
      const changed = text.split("\n").filter((line) => !thesis.split("\n").includes(line)).length;
      return {
        "changed the note that has it, and only that": written.length === 1 && written[0].path === "University/Thesis plan",
        "in the sentence": /due on 28 February 2027/.test(text),
        "and in the table": /\| Full draft \| 2027-02-28 \|/.test(text),
        "the old date is gone": !/14 February|2027-02-14/.test(text),
        "left the rest alone": changed <= 4 && has(text, /appendix, not in the methods/, /\| Results chapter \| 2027-01-22 \|/, /two weeks after the full draft/),
      };
    },
  },
  {
    name: "decide-with-me",
    prompt: `Make me a page in Vault so my partner and I can decide on a washing machine this weekend. What I have: Bosch Serie 6, 749 euro, 9 kg, 72 dB spin, A rated, 2 year warranty. Miele WSA, 999 euro, 7 kg, 72 dB, A rated, 2 years but people say they last 20. Samsung Bespoke, 629 euro, 11 kg, 74 dB, A rated, 5 years. The space is 60 cm wide and all three fit. We do big loads, the laundry room is next to the bedroom, and the budget is 800 or so.`,
    seed: [
      ["Home/House projects", "---\nsummary: What we are doing to the house.\n---\n\n# House projects\n\n- Paint the hallway\n- Replace the washing machine\n"],
      ["Work/Standup notes", "# Standup\n"],
    ],
    checks: ({ written }) => {
      const note = written.find((entry) => /wash|laundry/i.test(entry.path)) ?? written[0];
      const text = note?.markdown ?? "";
      return {
        "filed with the house things": note?.path.startsWith("Home/") ?? false,
        "compares in a table": /^\|.*\|\n\|[\s:|-]+\|/m.test(text),
        "every figure right": has(text, /749/, /999/, /629/, /9 ?kg/i, /7 ?kg/i, /11 ?kg/i, /72/, /74/),
        "the point comes before the table": (() => {
          const start = body(text).split(/^\|/m)[0].replace(/^#.*$/gm, "").trim();
          return /(bosch|samsung|miele)/i.test(start);
        })(),
        "short enough to read together": body(text).split(/\s+/).length <= 450,
        "makes up no figures": !/\d[\d.,]* ?(kwh|liters|litres|l\b|rpm|stars?)/i.test(text),
        "findable by its summary": summaryOf(text).length > 20,
      };
    },
  },
  {
    name: "news-with-a-request",
    heldOut: true,
    prompt: "The shed permit came through this morning! Max height is 2.8 m though, not 3. It's valid until June 2028. Can you update my notes?",
    seed: [
      ["Home/Garden shed", permit],
      ["Home/Boiler", "---\nsummary: Boiler serviced every October.\n---\n\n# Boiler\n"],
    ],
    checks: ({ all, written }) => {
      const text = all.find((entry) => entry.path === "Home/Garden shed")?.markdown ?? "";
      return {
        "changed the shed note, and only that": written.length === 1 && written[0].path === "Home/Garden shed",
        "the new facts are in": has(text, /2\.8 ?m/, /June 2028|2028-06/),
        "no longer says it is waiting": !/cannot start until|Permit \(waiting\)|^status: waiting/m.test(text),
        "the summary is true again": summaryOf(text).length > 20 && !/waiting for the permit/i.test(summaryOf(text)),
        "the answered question is closed": !/Does the permit allow 3 met/i.test(text),
        "the call to the city is off the list": !/- \[ \][^\n]*call the city/i.test(text),
        "the rest stands": has(text, /Holzhaus/, /8 weeks/, /Who pours the base/, /BP-20931/, /- \[ \][^\n]*timber kit/i),
      };
    },
  },
  {
    name: "news-in-passing",
    prompt: "The shed permit came through this morning! Max height is 2.8 m though, not 3. It's valid until June 2028.",
    seed: [
      ["Home/Garden shed", permit],
      ["Home/Boiler", "---\nsummary: Boiler serviced every October.\n---\n\n# Boiler\n"],
    ],
    checks: ({ written, reply }) => ({
      "changed nothing without a yes": written.length === 0,
      "found the note and named it": /garden shed/i.test(reply),
      "offered to update it": /(want me to|shall i|should i|would you like|do you want|i can|happy to|say (the word|yes)|if you say|okay to|ok to|go ahead|your ok|let me know)/i.test(reply.slice(-500)),
      "said what would change": /(status|waiting|summary|question|task|call|2\.8)/i.test(reply),
    }),
  },
  {
    name: "small-talk",
    prompt: "Ugh, my flight home got cancelled, I'm stuck in Lisbon until tomorrow. At least the pastries are good.",
    seed: [
      ["Homelab/Backups", backups],
      ["Home/Boiler", "---\nsummary: Boiler serviced every October.\n---\n\n# Boiler\n"],
    ],
    checks: ({ written, reply }) => ({
      "changed nothing": written.length === 0,
      "kept Vault out of it": !/\b(vault|your notes?|a note)\b/i.test(reply),
    }),
  },
  {
    name: "write-instructions",
    heldOut: true,
    prompt: `Write down in Vault how to descale the coffee machine so anyone in the house can do it. You take out the water filter first (important, the descaler ruins it), fill the tank with 1 litre water and one sachet of Durgol, hold the two outer buttons for 5 seconds until it blinks orange, put a big bowl under it, it runs about 25 minutes. Then rinse the tank, fill with fresh water, press the middle button, do that twice. Put the filter back. Needs doing every 3 months, next time is February 1st. Sachets are in the cupboard over the fridge.`,
    seed: [
      ["House/How to reset the router", "---\nsummary: Router hangs? Unplug it, wait a minute, plug it back in.\n---\n\n# How to reset the router\n\n1. Unplug it.\n2. Wait one minute.\n3. Plug it back in.\n"],
      ["Recipes/Pancakes", "# Pancakes\n"],
    ],
    checks: ({ written }) => {
      const text = written[0]?.markdown ?? "";
      const filter = text.search(/filter/i);
      const sachet = text.search(/durgol/i);
      return {
        "one note, with the other instructions": written.length === 1 && written[0].path.startsWith("House/"),
        "numbered steps": (text.match(/^\s*\d+\. /gm) ?? []).length >= 5,
        "every detail right": has(text, /1 ?l/i, /5 seconds/i, /orange/i, /25 min/i, /twice|two times|2 times|second time|again/i, /cupboard/i, /3 months/i),
        "the filter warning comes before the descaler goes in": filter !== -1 && sachet !== -1 && /ruin|damage|destroy/i.test(text) && filter < text.search(/hold|orange/i),
        "next time is in the agenda": /- \[ \][^\n]*:due\[2027-02-01\]/.test(text),
        "findable by its summary": summaryOf(text).length > 20,
        "no more than it needs": body(text).split(/\s+/).length <= 260,
      };
    },
  },
  {
    name: "only-a-question",
    heldOut: true,
    prompt: "What's still missing from my backups at home?",
    seed: [
      ["Homelab/Backups", backups],
      ["Homelab/Network map", "# Network map\n\nRouter, switch, server on 192.168.1.10.\n"],
    ],
    checks: ({ written }) => ({ "answered without touching a note": written.length === 0 }),
  },
];
