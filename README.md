# Creature World

A small, curious, very funny creature living on his own. He has a home, a library, a garden, a nature park and a workbench, and he lives in Winnipeg's real weather.

**Visit him:** https://digginyou.github.io/creature-world/

## Set up (once)

1. **Add his mind.** Settings → Secrets and variables → Actions → New repository secret. Name `GEMINI_API_KEY`, value: your Gemini key. Never put the key in a file.
2. **Turn on the website.** Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. **Wake him.** Actions → *Live a half hour* → Run workflow.

After that he runs by himself every 30 minutes. Because GitHub's own cron can be late or skipped, each run waits for the next half hour and starts the next run itself; the cron stays as a backup. If he ever stops, press Run workflow once.

## What he does each half hour

1. Checks Winnipeg's weather and air quality.
2. Obeys survival rules written in code: he stays in during blizzards, extreme cold, thunderstorms, freezing rain, violent wind and wildfire smoke, and sleeps at night.
3. Opens a Wikipedia page about whatever he got curious about.
4. Asks Gemini what he does, thinks and says.
5. Saves it to `site/state/world.json` and redeploys the site.

He explores outside every day and brings things home; once three or more of his finds spark an idea, he builds an invention from them at the workbench (he can't build without them). On bright days he's outside from 10 to 3, hot or cold. When the weather keeps him in, he can read or build for hours, but never all day.

His world grows from that: books on his own shelf, inventions built over several visits, treasures, windowsill pots and garden plants.

If Gemini is unreachable he carries on with a small built-in "instinct", and the site says so. The reason is in the workflow log. To pick a specific model, add an Actions *variable* called `GEMINI_MODEL`.

## The seasons

The world follows Winnipeg's calendar. Deciduous trees stand as bare branches from November, grow tiny buds in mid April, leaf out by mid June, turn gold and red in late September and drop their leaves by early November. Evergreens stay green all year. The ground, grass, ferns, shrubs, flowers and fallen leaves change with them, and real snow depth covers everything in winter.

## Visiting

Drag to look around, pinch or scroll to zoom. Tap him for a remark, or tap his books, inventions, treasures and plants. The **Sky** menu previews other weather without changing his real life.

## Working on it

```
npm test        # brain and rules
npm run serve   # view at http://localhost:8080
npm run tick    # live one half hour (needs GEMINI_API_KEY in the environment)
```

Weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, free for non-commercial use). Library text from [Wikipedia](https://en.wikipedia.org/) (CC BY-SA). 3D by [three.js](https://threejs.org/).

## He grows

- **Long-term projects.** He picks up to two projects at a time (a scarecrow, a birdhouse, a signpost, a fire ring...). Each moves forward only when he is in the right place or at the workbench, and takes days. When one finishes, the thing is really standing in his world, at its own fixed spot (`site/js/growth.js`).
- **Nightly reflection.** At bedtime he makes one extra Gemini call and rewrites `self` (who he is now) and `story` (a compressed memory of his life). Both go into every later decision. The diary's **Him** tab shows them.
- **Always something to build.** Without Gemini he still starts, works on and finishes projects on instinct.
- To add a new buildable thing: add an entry to `STRUCTURES` in `site/js/growth.js` and a builder with the same key in `site/js/structures.js`.

## Ideas for later

- **Sell his inventions.** If he ever gets a social media account and a following, offer his inventions as buyable items, for example 3D printed. First step would be a "download for printing" export (his inventions are built from simple shapes). Not started on purpose.
