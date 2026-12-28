# Creature World

A small, curious, funny creature living on his own. He has a home, a library, a garden, a nature park and a workbench, and he lives in Winnipeg's real weather.

**Visit him:** https://digginyou.github.io/creature-world/

## Set up (once)

1. **Add his mind.** Settings → Secrets and variables → Actions → New repository secret. Name `GEMINI_API_KEY`, value: your Gemini key. Never put the key in a file.
2. **Turn on the website.** Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. **Wake him.** Actions → *Live* → Run workflow.

After that he wakes by himself every five minutes. Most of those wake ups are quiet: he keeps doing whatever he is doing and only the weather outside moves. He chooses a new activity every 45 minutes (set an Actions *variable* called `DECIDE_EVERY_MINUTES` to change that; `0` makes him decide on every wake up). GitHub's cron can be a few minutes late, which is harmless at this cadence. If he ever stops, press Run workflow once.

## What he does when he decides

1. Checks Winnipeg's weather and air quality.
2. Obeys survival rules written in code: he stays in during blizzards, extreme cold, thunderstorms, freezing rain, violent wind and wildfire smoke, and sleeps at night. Those rules also interrupt a stretch early: a blizzard cuts a walk in the park short.
3. Opens a Wikipedia page about whatever he got curious about.
4. Asks Gemini what he does, thinks and says.
5. Saves it to `site/state/world.json` and redeploys the site.

## The quiet wake ups

Every five minutes he checks the weather and nothing else. No AI call, no new journal entry, no change to what he is doing. If the weather actually turned (the words in the sidebar or the sky would change) he saves that, and the page picks it up; otherwise he writes nothing at all, so the repository does not fill up with empty commits.

He explores outside every day and brings things home; once three or more of his finds spark an idea, he builds an invention from them at the workbench (he can't build without them). On bright days he's outside from 10 to 3, hot or cold. When the weather keeps him in, he can read or build for hours, but never all day.

His world grows from that: books on his own shelf, inventions built over several visits, treasures, windowsill pots and garden plants.

If Gemini is unreachable he carries on with a small built-in "instinct", and the site says so. The reason is in the workflow log. To pick a specific model, add an Actions *variable* called `GEMINI_MODEL`.

## The seasons

The world follows Winnipeg's calendar. Deciduous trees stand as bare branches from November, grow tiny buds in mid April, leaf out by mid June, turn gold and red in late September and drop their leaves by early November. Evergreens stay green all year. The ground, grass, ferns, shrubs, flowers and fallen leaves change with them, and real snow depth covers everything in winter.

## Visiting

Drag to look around, pinch or scroll to zoom. Tap him for a remark, or tap his books, inventions, treasures and plants. The **Sky** menu previews other weather without changing his real life.

## Working on it

```
npm test             # brain and rules
npm install          # once: three.js for the headless checks below
                     # (pinned in package.json to the version the
                     # site loads from its CDN importmap)
npm run harness      # build the whole 3D world headlessly, every
                     # builder main.js runs, in main.js order
npm run audit:low    # Low-tier mesh/triangle counts + merge pass
npm run audit        # full-detail counts
npm run serve        # view at http://localhost:8080
npm run tick         # live one half hour (needs GEMINI_API_KEY in the environment)
```

`harness.mjs` and `audit.mjs` read the site's current `?v=` cache
version from `site/js/main.js` at runtime and import `kit.js` and the
builders with that same suffix, so they always share the one kit
instance the builders use (a different suffix is a different module
with its own Low flag). Bumping the site cache version needs no edit
to either file; do not hardcode a version in them.

Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, free for non-commercial use). Library text from [Wikipedia](https://en.wikipedia.org/) (CC BY-SA). 3D by [three.js](https://threejs.org/).

## He grows

- **Long-term projects.** He picks up to two projects at a time (a scarecrow, a birdhouse, a signpost, a fire ring...). Each moves forward only when he is in the right place or at the workbench, and takes days. When one finishes, the thing is really standing in his world, at its own fixed spot (`site/js/growth.js`).
- **Nightly reflection.** At bedtime he makes one extra Gemini call and rewrites `self` (who he is now) and `story` (a compressed memory of his life). Both go into every later decision. The diary's **Him** tab shows them.
- **Always something to build.** Without Gemini he still starts, works on and finishes projects on instinct.
- To add a new buildable thing: add an entry to `STRUCTURES` in `site/js/growth.js` and a builder with the same key in `site/js/structures.js`.

### The extension

On his first awake day he draws blueprints; from the next day he builds a kitchen and a
bathroom on the west side of the cottage by himself, in nine stages (floor, outer walls,
inner wall, roof, siding and windows, drywall and a doorway through the old wall, fixtures,
paint), roughly three days each, only while he is at home or at the workbench. The 3D model
follows `reno` in `world.json`. Preview any stage with `?view=build&reno=3:60` or `?reno=done`.

### Lumber and the grove

The extension needs lumber (about half a plank per point of progress). When he is low he fells
one of twelve spruces in the grove behind the cottage, gets about 30 planks, and plants a
seedling on the same spot; it is a full tree again after about 30 days. `wood` and `forest`
in `world.json` hold the stock and the felled spots, `site/js/grove.js` draws them, and
`?grove=demo` previews stumps and seedlings.

## Ideas for later

- **Sell his inventions.** If he ever gets a social media account and a following, offer his inventions as buyable items, for example 3D printed. First step would be a "download for printing" export (his inventions are built from simple shapes). Not started on purpose.


## The café computer and the post office (Dec 26)

**Looking things up.** Mabel's Café has a public computer booth (west wall, "Wi-Fi password: BUN"). When he decides to
use it his answer includes `"web": {"ask": "..."}`; the brain then runs one Google-search-grounded Gemini call
(`brain/web.mjs`, Wikipedia if search is down) and keeps the answer as a note in `world.web.notes`, shown in the diary's
Books tab. Three lookups a day, read-only, from the town only. The answer is scrubbed (no links, tags or invisible
characters) and re-enters his prompt only inside `<web_result>` tags that the system prompt calls reference material.

**Writing letters.** At the post office he can write one letter a day (`"letter": {to, subject, body}`). Nothing leaves
until the repo owner comments **approve** on the issue the letter arrives as ("Letter from Noodle awaiting your OK");
only a comment by the OWNER counts, closing the issue bins it. An approved letter is pinned on the town noticeboard
(diary's Guests tab). `brain/outbox.mjs` is where real email would plug in later; it needs an email-service account,
which has to be opened by a person.

**Outside text is never an order.** Visitor notes, web results and letters are fenced (`brain/untrusted.mjs`) and the
system prompt says so. Nothing he reads can spend, post or publish anything: those steps only exist behind your approval.

**Tests that must not read live state.** `tests/giftRealObjects.test.mjs` used to read `site/state/world.json`, which
changes every few minutes; it now uses a fixed shelf. A failing `npm test` blocks the push-triggered deploy.

## His shop page and social page (Dec 27)
- `site/shop.html`: an empty shop with Noodle asking visitors what he should sell. Ideas go through the guestbook worker as notes ("Shop idea: …") and he replies to them in his diary.
- `brain/social.mjs`, `brain/bluesky.mjs`: once a day (after 9 am Winnipeg) he drafts one post about his own day, his camera's real screenshot goes with it (never an AI-painted picture; text only if he took none), and the first 10 wait as GitHub issues for the repo owner to comment "approve". After 10 approved posts he posts on his own, one a day. Built only from his own day, never from visitor mail; no links, mentions or hashtags. Set repo variable `SOCIAL_PAUSED=1` to stop everything.
- Needs a person: create the Bluesky account (mark it as automated in settings), make an **app password**, and add Actions secrets `BLUESKY_HANDLE` and `BLUESKY_APP_PASSWORD`. Until then posts are drafted and approved but not published.
