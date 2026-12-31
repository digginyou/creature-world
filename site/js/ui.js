import { RENO, RENO_STAGES } from './growth.js?v=20261231c';
import { GOODS, SHOPS } from './shopData.js?v=20261231c';
import { placeBubbleBox } from './bubblePlace.js?v=20261231c';
import { shortBubble, THOUGHT_MAX_WORDS, SAY_MAX_WORDS } from './bubbleText.js?v=20261231c';
import { bubbleSeconds } from './bubbleTime.js?v=20261231c';
import { meterRows } from './needsMeter.js?v=20261231c';
import { giftPlace } from './giftSpots.js?v=20261231c';
import { giftKindLabel } from './giftKinds.js?v=20261231c';
import { KEEPERS, KEEPER_IDS, VENUES, greetingFor } from './townLifeData.js?v=20261231c';
import { weekView, friendsView, activeHomeProject, projectStage, HOME_PROJECTS } from './phase2Data.js?v=20261231c';
import { aboutPhase3, diaryPhase3 } from './phase3Data.js?v=20261231c';
import {
  FIRST_VISIT_KEY, SMALL_THING_KEY, RETURN_KEY, MAP_KEY, QUOTES_KEY,
  SMALL_THINGS, PLACES, QUOTE_CATALOG, winnipegDay, cleanUnlocked, unlockAt,
  cleanQuotes, collectQuote, quotesInText, catalogCount, readJson, writeJson,
} from './retention.js?v=20261231c';
// The overlay. All text from the AI or Wikipedia is set with textContent, never as HTML.
const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- About Noodle -----------------------------------------------------------
// The diary's personality section, shaped by a pure function so tests can
// hold it. The site cannot import brain/state.mjs, so the trait labels,
// band descriptors and seeded defaults are mirrored here — keep them in
// step with brain/state.mjs (DEFAULT_TRAITS / TRAIT_WORDS /
// defaultPersonality). A state saved before personality existed, or a
// corrupt one, still renders as the seeded Noodle rather than breaking.
const ABOUT_TRAITS = [
  ['bravery', 'Bravery', ['very cautious, happiest on known paths', 'cautious, but curiosity keeps winning', 'quietly brave', 'bold — first through any new door']],
  ['tidiness', 'Tidiness', ['happily messy', 'tidy in bursts, then a glorious relapse', 'likes things in their places', 'fiercely tidy; would label his labels']],
  ['pride', 'Pride', ['self-deprecating about his work', 'pleased when a thing he made works', 'proud of his handiwork and keen to show it', 'grandly proud; accepts applause from the furniture']],
  ['sentimentality', 'Sentimentality', ['unsentimental; things are just things', 'keeps the odd keepsake', 'sentimental about gifts, treasures and letters', 'deeply sentimental; everything has a story']],
  ['mischief', 'Mischief', ['earnest; rarely teases', 'a gentle tease', 'mischievous in a kind way', 'a tiny menace, kindly meant']],
  ['sociability', 'Sociability', ['solitary; recharges alone', 'friendly in small doses', 'sociable; loves mail, visitors and shop counters', 'thrives on company and an audience']],
];
const ABOUT_DEFAULT_TRAITS = { bravery: 38, tidiness: 67, pride: 58, sentimentality: 74, mischief: 46, sociability: 62 };
const ABOUT_DEFAULT_LIKES = [
  { thing: 'making things by hand', strength: 42, kind: 'activity' },
  { thing: 'gifts and letters from visitors', strength: 38, kind: 'people' },
  { thing: 'blizzards', strength: -38, kind: 'weather' },
  { thing: 'hot soup on a cold day', strength: 34, kind: 'food' },
  { thing: 'the library', strength: 30, kind: 'place' },
  { thing: 'reno dust on everything', strength: -22, kind: 'home' },
];
const ABOUT_DEFAULT_QUIRKS = [
  'Names leftover screws and gears, then feels guilty about selling treasures.',
  'Inspects every gift from four angles before assigning it a place of honour.',
  'Counts his coins twice, in case arithmetic has changed its mind.',
];
const ABOUT_DEFAULT_CATCHPHRASES = ['For science.', 'Well now.', 'Barely, but with style.'];
const ABOUT_DEFAULT_SELF = 'I am Noodle: deeply sentimental; everything has a story, and likes things in their places. I have learned I love making things by hand and gifts and letters from visitors. I could do without blizzards.';
const aboutBand = (v) => (v >= 70 ? 3 : v >= 45 ? 2 : v >= 25 ? 1 : 0);
const aboutText = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function aboutNoodle(state) {
  const p = state?.personality && typeof state.personality === 'object' ? state.personality : {};
  const traitsIn = p.traits && typeof p.traits === 'object' ? p.traits : {};
  const traits = ABOUT_TRAITS.map(([key, label, words]) => {
    const raw = Number(traitsIn[key]);
    const value = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : ABOUT_DEFAULT_TRAITS[key];
    // raw scores stay internal: the diary shows the bar and the words, never the number (user, Dec 23)
    return { key, label, fill: value, band: aboutBand(value), descriptor: words[aboutBand(value)] };
  });
  const rawLikes = Array.isArray(p.likes) ? p.likes : ABOUT_DEFAULT_LIKES;
  const cleaned = rawLikes
    .filter((l) => l && typeof l === 'object' && aboutText(l.thing, 60) && Number.isFinite(Number(l.strength)) && Number(l.strength) !== 0)
    .map((l) => ({
      thing: aboutText(l.thing, 60),
      strength: Math.max(-100, Math.min(100, Math.round(Number(l.strength)))),
      kind: aboutText(l.kind, 20) || 'thing',
    }))
    .sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength))
    .slice(0, 24);
  const stringList = (list, max) => (Array.isArray(list)
    ? [...new Set(list.map((v) => aboutText(v, 140)).filter(Boolean))].slice(0, max) : []);
  const dominant = traits.reduce((best, t) => (t.fill > best.fill ? t : best), traits[0]);
  return {
    traits,
    dominant: dominant.key,
    likes: cleaned.filter((l) => l.strength > 0).map(({ thing, kind }) => ({ thing, kind })),
    dislikes: cleaned.filter((l) => l.strength < 0).map(({ thing, kind }) => ({ thing, kind })),
    quirks: stringList(p.quirks, 8).length ? stringList(p.quirks, 8) : [...ABOUT_DEFAULT_QUIRKS],
    catchphrases: stringList(p.catchphrases, 5).length ? stringList(p.catchphrases, 5) : [...ABOUT_DEFAULT_CATCHPHRASES],
    selfConcept: aboutText(p.selfConcept, 340) || ABOUT_DEFAULT_SELF,
    // Phase 3: season, story arc and year goal as words + bar fills,
    // never raw numbers (same Dec 23 rule as the traits above)
    phase3: aboutPhase3(state),
  };
}

const safeLink = (url) => typeof url === 'string' && url.startsWith('https://en.wikipedia.org/');
const when = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export function makeUI({ onMode, onPreview, onPoke, onQuality, onGoPlace = () => {}, onStyle, styleOn, onMiniature, miniatureOn }) {
  let bubbleUntil = 0;
  let bubbleBox = null; // measured once per line of speech, not once per frame
  let thoughtUntil = 0;
  let thoughtBox = null;
  let thoughtShownAt = 0;
  let tab = 'journal';
  let world = null;
  // Retention (Dec 29): what this visitor has found/kept, on this
  // device only. Private mode just means nothing is remembered.
  const storage = (() => { try { return localStorage; } catch { return null; } })();
  let unlockedPlaces = cleanUnlocked(readJson(storage, MAP_KEY, []));
  let keptQuotes = cleanQuotes(readJson(storage, QUOTES_KEY, []));
  let toastTimer = 0;
  function toast(text, ms = 5600) {
    const box = $('toast');
    if (!box || !text) return;
    box.textContent = text;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, ms);
  }
  function keepQuote(text, source, quiet = false) {
    const { quotes, added } = collectQuote(keptQuotes, text, source);
    if (!added) return null;
    keptQuotes = quotes;
    writeJson(storage, QUOTES_KEY, keptQuotes);
    if (added.catalog && !quiet) {
      toast(`Kept that line. Quotes: ${catalogCount(keptQuotes)} of ${QUOTE_CATALOG.length} — in his diary, under Quotes.`);
    }
    if (tab === 'quotes') list();
    return added;
  }
  // the status card's rendered bounds, so bubbles can keep clear of it;
  // refreshed when its text changes and on resize, not every frame
  let cardRect = null;
  const measureCard = () => {
    const r = $('status').getBoundingClientRect();
    cardRect = r.height > 0 ? { left: r.left, right: r.right, bottom: r.bottom } : null;
  };
  addEventListener('resize', measureCard);

  // the chrome stays out of the world's way: the status card starts as a
  // one-line chip (tap the chevron for the full card), the tools live
  // behind one menu button, and everything fades back while untouched
  {
    const status = $('status');
    let open = false;
    try { open = localStorage.getItem('cw-status-open') === 'on'; } catch { /* private mode */ }
    const applyStatus = () => {
      status.classList.toggle('open', open);
      $('statusToggle').setAttribute('aria-expanded', String(open));
      $('statusToggle').setAttribute('aria-label', open ? 'Show less about Noodle' : 'Show more about Noodle');
      measureCard();
    };
    applyStatus();
    $('statusToggle').addEventListener('click', () => {
      open = !open;
      try { localStorage.setItem('cw-status-open', open ? 'on' : 'off'); } catch { /* private mode */ }
      applyStatus();
    });
    const groups = [...document.querySelectorAll('.railGroup')];
    const closeRail = (except = null) => groups.forEach((g) => {
      if (g === except) return;
      g.classList.remove('open');
      g.querySelector('.railBtn')?.setAttribute('aria-expanded', 'false');
    });
    const setMenu = (show) => { if (!show) closeRail(); };
    groups.forEach((g) => g.querySelector('.railBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !g.classList.contains('open');
      closeRail(g);
      g.classList.toggle('open', open);
      e.currentTarget.setAttribute('aria-expanded', String(open));
    }));
    document.addEventListener('click', (e) => { if (!e.target.closest('#rail')) closeRail(); });
    $('rail').addEventListener('click', (e) => { if (e.target.closest('#openDiary, #openGuests, #openMap, #poke, #openShop')) setMenu(false); });
    let idleTimer = 0;
    const wake = () => {
      document.body.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if ($('diary').classList.contains('open') || !$('guestForm').hidden || !$('card').hidden || !$('firstVisit').hidden || !$('mapPanel').hidden || document.querySelector('.railGroup.open')) { wake(); return; }
        document.body.classList.add('idle');
      }, 6000);
    };
    for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, wake, { passive: true });
    wake();
  }

  for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => { onMode(button.dataset.mode); button.blur(); });
  // a small controls hint, worded for the pointer at hand; once
  // dismissed it stays dismissed
  {
    const hint = $('controlsHint');
    let dismissed = false;
    try { dismissed = localStorage.getItem('cw-controls-hint-v3') === 'off'; } catch { /* private mode */ }
    if (hint && !dismissed) {
      $('controlsHintText').textContent = matchMedia('(pointer: coarse)').matches
        ? 'Follow Noodle: drag to look around him · Explore: left thumb walks, right thumb looks'
        : 'Explore: click the ground to walk there · scroll to step forward/back · hold to walk, drag to look · WASD/arrows too, Shift hurries';
      hint.hidden = false;
      const dismissHint = () => {
        hint.hidden = true;
        try { localStorage.setItem('cw-controls-hint-v3', 'off'); } catch { /* private mode */ }
      };
      $('controlsHintClose').addEventListener('click', dismissHint);
      setTimeout(dismissHint, 9000);
    }
  }
  $('preview').addEventListener('change', (e) => { onPreview(e.target.value || null); e.target.blur(); });
  $('quality').addEventListener('change', (e) => onQuality(e.target.value));
  // coral-porcelain prototype toggle (off by default; main.js owns
  // persistence + the exact-look revert)
  const coralToggle = $('coralStyle');
  if (coralToggle) {
    coralToggle.checked = Boolean(styleOn);
    coralToggle.addEventListener('change', (e) => { onStyle?.(e.target.checked); e.target.blur(); });
  }
  const miniatureToggle = $('miniatureStyle');
  if (miniatureToggle) {
    miniatureToggle.checked = Boolean(miniatureOn);
    miniatureToggle.addEventListener('change', (e) => { onMiniature?.(e.target.checked); e.target.blur(); });
  }
  $('poke').addEventListener('click', onPoke);
  $('openDiary').addEventListener('click', () => {
    const open = $('diary').classList.toggle('open');
    $('openDiary').setAttribute('aria-expanded', String(open));
    $('card').hidden = true;
  });
  const closeGuestForm = () => {
    $('guestForm').hidden = true;
    $('openGuests').setAttribute('aria-expanded', 'false');
  };
  $('openGuests').addEventListener('click', () => {
    const form = $('guestForm');
    form.hidden = !form.hidden;
    $('openGuests').setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) $('guestName').focus();
  });
  $('closeGuests').addEventListener('click', () => {
    closeGuestForm();
    $('menuBtn').focus();
  });
  $('sendGuest').addEventListener('click', async () => {
    const name = $('guestName').value.trim() || 'a visitor';
    const item = $('guestItem').value.trim();
    const message = $('guestMessage').value.trim();
    if (!item && !message) {
      $('guestHint').textContent = 'Write him a message, or name a small gift — he cannot read blank paper. He has tried.';
      return;
    }
    // once the no-login mailbox proxy is deployed, delivery is one quiet POST
    const GUEST_ENDPOINT = 'https://creature-world-guestbook.boosttor.workers.dev';
    if (GUEST_ENDPOINT) {
      $('sendGuest').disabled = true;
      $('guestHint').textContent = 'Delivering…';
      try {
        const res = await fetch(GUEST_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, item, message, website: $('guestWebsite').value }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'delivery failed');
        $('guestHint').textContent = 'Delivered! Noodle checks his mailbox every few minutes — his reply will land in the Guests tab of his diary, and any gift will appear in his world. Tonight he writes the day up; come back tomorrow and he may mention you by name.';
        writeJson(storage, RETURN_KEY, { chosenDay: winnipegDay(), kind: item ? 'gift' : 'note' });
        $('guestItem').value = '';
        $('guestMessage').value = '';
      } catch (error) {
        $('guestHint').textContent = `That did not go through (${error.message}). Try again in a moment.`;
      } finally {
        $('sendGuest').disabled = false;
      }
      return;
    }
    const title = `For Noodle: ${item || 'a note'}`;
    const body = `Name: ${name}\nItem: ${item}\nMessage: ${message}\n\n<!-- Delivered by the Creature World guest book. Noodle reads his mail every few minutes and replies on his page. -->`;
    const url = `https://github.com/digginyou/creature-world/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener');
    $('guestHint').textContent = 'GitHub will ask you to confirm the delivery. Then come back here — Noodle checks his mailbox every few minutes, and his reply lands in the Guests tab of his diary.';
  });
  $('closeDiary').addEventListener('click', () => $('openDiary').click());
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    $('diary').classList.remove('open');
    $('openDiary').setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.railGroup').forEach((g) => { g.classList.remove('open'); g.querySelector('.railBtn')?.setAttribute('aria-expanded', 'false'); });
    $('mapPanel').hidden = true;
    $('openMap').setAttribute('aria-expanded', 'false');
    closeGuestForm();
  });
  $('closeCard').addEventListener('click', () => { $('card').hidden = true; });

  // ---- retention: first minute, map, welcome back -------------------------
  // No wall and no signup: the card floats over a live, walkable
  // world, every choice does something at once, and the promise is
  // always tonight's diary / tomorrow's mention.
  function sayLine(text, seconds = 7) {
    if (!text) return;
    $('bubble').textContent = shortBubble(text, SAY_MAX_WORDS);
    bubbleBox = null;
    const coarse = matchMedia('(pointer: coarse)').matches;
    bubbleUntil = performance.now() + bubbleSeconds(text, seconds, { coarse, kind: 'say' }) * 1000;
    keepQuote($('bubble').textContent, 'bubble');
  }
  const firstCard = $('firstVisit');
  const markFirstSeen = (action) => writeJson(storage, FIRST_VISIT_KEY, { seenDay: winnipegDay(), action });
  const showPromise = (text) => {
    const p = $('firstVisitPromise');
    p.textContent = text;
    p.hidden = false;
  };
  if (!readJson(storage, FIRST_VISIT_KEY, null)) firstCard.hidden = false;
  $('closeFirstVisit').addEventListener('click', () => { markFirstSeen('dismissed'); firstCard.hidden = true; });
  $('firstPoke').addEventListener('click', () => {
    markFirstSeen('poke');
    onPoke();
    showPromise('There. We are acquainted. Tonight I write the day up in my diary — come back tomorrow and see if you made it in.');
  });
  $('firstNote').addEventListener('click', () => {
    markFirstSeen('note');
    firstCard.hidden = true;
    if ($('guestForm').hidden) $('openGuests').click();
    toast('No account needed. He replies in the Guests tab, and tonight\'s diary may mention you by name.');
  });
  $('firstSmall').addEventListener('click', () => {
    const box = $('smallThings');
    const open = box.hidden;
    box.hidden = !open;
    $('firstSmall').setAttribute('aria-expanded', String(open));
    if (!open || box.childElementCount) return;
    for (const thing of SMALL_THINGS) {
      const b = el('button', '', thing.label);
      b.type = 'button';
      b.addEventListener('click', () => {
        markFirstSeen('small-thing');
        writeJson(storage, SMALL_THING_KEY, { day: winnipegDay(), id: thing.id });
        writeJson(storage, RETURN_KEY, { chosenDay: winnipegDay(), kind: 'small', label: thing.label });
        if (thing.place) onGoPlace(thing.place); else onMode('follow');
        sayLine(thing.reaction);
        showPromise(thing.promise);
        box.hidden = true;
        $('firstSmall').setAttribute('aria-expanded', 'false');
      });
      box.append(b);
    }
  });
  // welcome back: yesterday's note/gift/small thing points at the diary
  {
    const back = readJson(storage, RETURN_KEY, null);
    const today = winnipegDay();
    if (back?.chosenDay && back.chosenDay < today && back.dismissedDay !== today && firstCard.hidden) {
      $('returnText').textContent = back.kind === 'gift'
        ? 'Welcome back. Yesterday you left Noodle a gift — he may have used it, and mentioned you by name in the diary.'
        : back.kind === 'note'
          ? 'Welcome back. Yesterday you left Noodle a note — his reply, and maybe a mention by name, are in the diary.'
          : 'Welcome back. Yesterday\'s small thing is done; last night he wrote the day up in his diary.';
      $('returnBanner').hidden = false;
      const dismiss = () => {
        writeJson(storage, RETURN_KEY, { ...back, dismissedDay: today });
        $('returnBanner').hidden = true;
      };
      $('returnDismiss').addEventListener('click', dismiss);
      $('returnDiary').addEventListener('click', () => {
        dismiss();
        if (!$('diary').classList.contains('open')) $('openDiary').click();
        showTab(back.kind === 'small' ? 'journal' : 'guests');
      });
    }
  }
  // the map: silhouettes until walked into, then a door to return to
  function renderMap() {
    $('mapCount').textContent = `${unlockedPlaces.length} of ${PLACES.length} places found`;
    const rows = PLACES.map((place) => {
      const found = unlockedPlaces.includes(place.id);
      const li = el('li', found ? 'mapFound' : 'mapUndiscovered');
      li.append(el('span', 'mapSilhouette'));
      const text = el('span', 'mapPlaceText');
      text.append(el('strong', '', found ? place.name : '? ? ?'));
      text.append(el('span', '', found ? place.hint : `${place.hint} — walk inside to unlock`));
      li.append(text);
      if (found) {
        const go = el('button', '', 'Go there');
        go.type = 'button';
        go.addEventListener('click', () => {
          $('mapPanel').hidden = true;
          $('openMap').setAttribute('aria-expanded', 'false');
          onGoPlace(place.id);
          toast(`Outside ${place.name}. The door is yours to walk through.`);
        });
        li.append(go);
      }
      return li;
    });
    $('mapPlaces').replaceChildren(...rows);
  }
  renderMap();
  $('openMap').addEventListener('click', () => {
    const panel = $('mapPanel');
    panel.hidden = !panel.hidden;
    $('openMap').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) renderMap();
  });
  $('closeMap').addEventListener('click', () => {
    $('mapPanel').hidden = true;
    $('openMap').setAttribute('aria-expanded', 'false');
    $('menuBtn').focus();
  });
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.addEventListener('click', () => {
      tab = button.dataset.tab;
      for (const other of document.querySelectorAll('[data-tab]')) other.setAttribute('aria-selected', String(other === button));
      list();
    });
  }

  function showTab(name, anchorId) {
    tab = name;
    for (const other of document.querySelectorAll('[data-tab]')) other.setAttribute('aria-selected', String(other.dataset.tab === name));
    list();
    if (anchorId) document.getElementById(anchorId)?.scrollIntoView({ block: 'center' });
  }
  const stamp = (iso) => iso ? new Date(iso).toLocaleString('en-CA', { timeZone: 'America/Winnipeg', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

  function entry(title, body, meta, url) {
    const li = el('li');
    if (meta) li.append(el('small', '', meta));
    li.append(el('strong', '', title));
    if (body) li.append(el('p', '', body));
    if (safeLink(url)) {
      const a = el('a', '', 'Read the source');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      li.append(a);
    }
    return li;
  }

  // About Noodle: who he is becoming, at the top of his diary's Him tab.
  // Rebuilt on every state poll (render -> list), so it moves as he does.
  function aboutEntry() {
    const about = aboutNoodle(world);
    const li = el('li', 'about-noodle');
    li.append(el('small', '', 'about noodle · who he is becoming'));
    li.append(el('strong', '', 'About Noodle'));
    if (about.selfConcept) li.append(el('p', 'about-self', about.selfConcept));
    const bars = el('div', 'about-traits');
    for (const trait of about.traits) {
      const row = el('div', `about-trait${trait.key === about.dominant ? ' dominant' : ''}`);
      row.title = `${trait.label} — ${trait.descriptor}`;
      row.append(el('span', 'about-trait-label', trait.label));
      const track = el('span', 'about-track');
      const fill = el('span', 'about-fill');
      fill.style.width = `${trait.fill}%`;
      track.append(fill);
      row.append(track);
      row.append(el('span', 'about-trait-words', trait.descriptor));
      bars.append(row);
    }
    li.append(bars);
    const feelings = (title, items) => {
      if (!items.length) return;
      li.append(el('p', 'about-heading', title));
      const ul = el('ul', 'about-feelings');
      for (const item of items) {
        const row = el('li');
        row.append(el('span', '', item.thing));
        ul.append(row);
      }
      li.append(ul);
    };
    feelings('He has learned he likes', about.likes);
    feelings('He could do without', about.dislikes);
    if (about.quirks.length) {
      li.append(el('p', 'about-heading', 'Quirks'));
      const ul = el('ul', 'about-quirks');
      for (const quirk of about.quirks) ul.append(el('li', '', quirk));
      li.append(ul);
    }
    if (about.phase3) {
      const p3 = about.phase3;
      li.append(el('p', 'about-heading', 'His year, so far'));
      li.append(el('p', '', `${p3.season.label} in Winterpeg — ${p3.season.descriptor}.`));
      const bar = (label, descriptor, fill) => {
        const row = el('div', 'about-trait');
        row.append(el('span', 'about-trait-label', label));
        const track = el('span', 'about-track');
        const fillEl = el('span', 'about-fill');
        fillEl.style.width = `${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%`;
        track.append(fillEl);
        row.append(track);
        row.append(el('span', 'about-trait-words', descriptor));
        return row;
      };
      const bars3 = el('div', 'about-traits');
      if (p3.goal) bars3.append(bar('Year goal', p3.goal.descriptor, p3.goal.fill));
      if (p3.arc) bars3.append(bar('Story', p3.arc.descriptor, p3.arc.fill));
      li.append(bars3);
    }
    if (about.catchphrases.length) {
      li.append(el('p', 'about-catchphrases', `He says, now and then: ${about.catchphrases.map((c) => `“${c}”`).join(' · ')}`));
    }
    return li;
  }

  function list() {
    if (!world) return;
    const rows = {
      journal: () => {
        // curiosity loop, surfaced: his open promise and current
        // question pin the journal, so tonight/tomorrow has a hook
        const pins = [];
        const loop = world.social?.loop;
        if (loop?.text) pins.push(entry('A promise to his readers',
          `He said he would ${loop.text} The next diary entry tells whether he managed it.`,
          `curiosity loop · due ${loop.dueDay ?? 'tomorrow'}`));
        if (world.nextCuriosity) pins.push(entry('Currently wondering about',
          `${world.nextCuriosity}. He looks these up at the library — tonight's diary may have the answer, and his take on it.`,
          'check back tomorrow'));
        const recent = [...world.journal].reverse().slice(0, 60);
        // quotes seen in the diary join the set (quietly: opening the
        // journal should not toast twenty times)
        for (const j of recent) for (const q of quotesInText(j.text)) {
          if (QUOTE_CATALOG.includes(q)) keepQuote(q, 'diary', true); // set lines only; diary prose is not collectible
        }
        return [...pins, ...recent.map((j) => {
        const li = entry(j.text, '', `${stamp(j.at) || when(j.at)} · ${j.location} · ${j.weather}`);
        if (j.id) li.id = `diary-${j.id}`;
        const photo = j.photoId ? (world.album?.photos ?? []).find((p) => p.id === j.photoId && p.file) : null;
        if (photo) {
          const img = document.createElement('img');
          img.src = `album/${photo.file}`; img.alt = photo.caption; img.loading = 'lazy'; img.style.cssText = 'width:100%;border-radius:8px;margin-top:6px';
          const a = el('a', '', 'See it in his album'); a.href = `#album-photo-${photo.id}`;
          a.addEventListener('click', (e) => { e.preventDefault(); showTab('album', `album-photo-${photo.id}`); });
          li.append(img, a);
        }
        return li;
        })];
      },
      quotes: () => {
        const kept = cleanQuotes(keptQuotes);
        const heard = new Set(kept.filter((q) => q.catalog).map((q) => q.text));
        const rows = [entry(`${catalogCount(kept)} of ${QUOTE_CATALOG.length} lines kept`,
          'His wonder lines and catchphrases, collected by hearing them in his bubbles or reading them in the diary. The rest are still out there, being thought.',
          'quote collectibles · kept on this device')];
        for (const q of [...kept].reverse()) {
          const li = entry(`“${q.text}”`, '', q.catalog ? `from the set · heard in his ${q.source}` : `kept along the way · his ${q.source}`);
          li.classList.add('quoteKept');
          rows.push(li);
        }
        for (const q of QUOTE_CATALOG) {
          if (heard.has(q)) continue;
          const li = entry('· · ·', 'not heard yet — stay close, poke him, or read the diary', 'still thinking it');
          li.classList.add('quoteUnheard');
          rows.push(li);
        }
        return rows;
      },
      him: () => {
        const active = (world.projects ?? []).filter((p) => !p.doneAt);
        const built = [...(world.structures ?? [])].reverse();
        return [
          aboutEntry(),
          world.self ? entry('Who he is now', world.self, 'rewritten each night while he sleeps') : null,
          world.story ? entry('His story so far', world.story, 'what he remembers') : null,
          world.forest?.felled ? entry('Lumber and seedlings', `${world.forest.felled} spruce felled for the building, and every one replaced with a seedling.`, `${Math.round(world.wood ?? 0)} planks in stock`) : null,
          world.reno ? entry(world.reno.doneAt ? 'The house has five rooms' : 'Renovating the house', world.reno.doneAt ? 'Library, bedroom, workshop, kitchen and bathroom, built by his own long arms.' : `${RENO[world.reno.stage].label}.${world.reno.note ? ` Latest: ${world.reno.note}` : ''}`, world.reno.doneAt ? `done · ${when(world.reno.doneAt)}` : `renovation · stage ${world.reno.stage} of ${RENO_STAGES} · ${world.reno.progress}%`) : null,
          ...active.map((p) => entry(p.name, `${p.why}${p.note ? ` Latest: ${p.note}` : ''}`, `project · ${p.progress}% done`)),
          ...built.map((s) => entry(s.name, s.why, `built · ${when(s.at)}`)),
        ].filter(Boolean);
      },
      books: () => [
        ...[...(world.web?.notes ?? [])].reverse().map((n) => entry(`Looked up online: ${n.q}`, n.answer, `café computer · ${n.sources?.length ? n.sources.join(', ') : n.via} · ${when(n.at)}`)),
        ...[...world.books].reverse().map((b) => entry(b.topic, [b.learned, b.joke].filter(Boolean).join(' — '), when(b.at), b.url)),
      ],
      made: () => [...world.inventions].reverse().map((i) => entry(i.name, i.inspiredBy?.length ? `${i.description} Made from: ${i.inspiredBy.join(', ')}.` : i.description, i.progress >= 100 ? `finished · in the ${i.zone}` : `${i.progress}% built`)),
      found: () => [
        ...[...world.finds].reverse().map((f) => entry(f.name, f.note, `treasure · ${when(f.at)}`)),
        ...[...world.plants].reverse().map((p) => entry(p.name, `${Math.round(p.growth)}% grown`, p.place === 'pot' ? 'windowsill' : 'garden bed')),
      ],
      album: () => [...(world.album?.photos ?? [])].filter((p) => p.file && /^\d+\.jpg$/.test(p.file)).reverse().map((p) => {
        const li = entry(p.caption, '', `${stamp(p.takenAt) || p.clock || ''} · ${p.location ?? ''}`);
        li.id = `album-photo-${p.id}`;
        const img = document.createElement('img');
        img.src = `album/${p.file}`; img.alt = p.caption; img.loading = 'lazy'; img.style.cssText = 'width:100%;border-radius:8px;margin-top:6px';
        li.append(img);
        if (p.diaryId) {
          const a = el('a', '', 'Diary entry for this photo'); a.href = `#diary-${p.diaryId}`;
          a.addEventListener('click', (e) => { e.preventDefault(); showTab('journal', `diary-${p.diaryId}`); });
          li.append(a);
        }
        return li;
      }),
      guests: () => [
        ...[...(world.letters?.sent ?? [])].reverse().map((l) => entry(`His letter: ${l.subject}`, l.body, `to ${l.to === 'noticeboard' ? 'the town noticeboard' : l.to} · sent ${when(l.sentAt)}`)),
        ...(world.letters?.pending ?? []).map((l) => entry(`Waiting for his maker's OK: ${l.subject}`, l.body, `a letter to ${l.to}, not sent yet`)),
        ...(world.gifts ?? []).slice(-12).map((gift, i) => entry(
          `${gift.name} — from ${gift.from}`,
          gift.note ?? '',
          `${giftKindLabel(gift)} · ${giftPlace(i)}${gift.uses ? ` · used ${gift.uses}x` : ' · not used yet'}`,
        )).reverse(),
        ...[...(world.guestbook ?? [])].reverse().map((g) => entry(
        g.item ? `${g.name} brought ${g.item}` : `${g.name} wrote`,
        [g.message ? `"${g.message}"` : '', Number.isFinite(g.coinsCredited) ? `${g.coinsCredited} coin${g.coinsCredited === 1 ? '' : 's'} into his jar${g.coinsExcess ? `, the rest to the town fountain` : ''}.` : '', `Noodle: "${g.reply}"`].filter(Boolean).join(' — '),
        when(g.at),
      ))],
      shops: () => {
        const coins = Number.isFinite(world.coins) ? world.coins : 12;
        const supplies = Object.entries(world.supplies ?? {}).filter(([, n]) => n > 0);
        const trades = [...(world.ledger ?? [])].reverse().slice(0, 14);
        const keepers = world.keepers ?? {};
        const jobHistory = [...(world.jobs?.history ?? [])].reverse().slice(0, 8);
        const home = activeHomeProject(world);
        const p3 = diaryPhase3(world);
        return [
          entry(`${p3.season.label} in Winterpeg`,
            `${p3.season.descriptor}. Keeper specials: ${Object.entries(p3.season.keeperSpecials).map(([k, v]) => `${k}: ${v}`).join('; ')}. Foods of the season: ${p3.season.foods.join(', ')}.`,
            p3.season.notice),
          ...(p3.arc ? [entry(`Story: ${p3.arc.title}`,
            `Current chapter: ${p3.arc.chapterTitle} — ${p3.arc.progressWords}. ${p3.arc.notice}`,
            'story arc · one at a time, no rush')] : []),
          ...(p3.goal ? [entry(`Year goal: ${p3.goal.title}`,
            `${p3.goal.progressWords}, ${p3.goal.why}. ${p3.goal.reflection}`,
            'year goal · he chose it himself')] : []),
          entry('This week in Winterpeg',
            weekView().map((e) => `${e.today ? '▸ ' : ''}${e.dayName.slice(0, 3)}: ${e.title}`).join(' · '),
            'weekly rhythm · an invitation, never a duty'),
          ...(home ? [entry(`Home project: ${home.name}`,
            `Stage ${projectStage(home.builds, home.progress).index + 1} of ${projectStage(home.builds, home.progress).total} — ${projectStage(home.builds, home.progress).label}. When finished: ${HOME_PROJECTS[home.builds].use}.`,
            `home project · ${home.progress}% done`)] : []),
          ...friendsView(world).filter((f) => f.visits > 0).map((f) => entry(
            `${f.name} — ${f.tier}`,
            [f.preference ? `Remembers he likes ${f.preference}` : '', f.favours ? `${f.favours} favours done` : '', f.sharedJokes ? `${f.sharedJokes} shared jokes` : '', f.giftsReceived ? `${f.giftsReceived} small gifts received` : ''].filter(Boolean).join(' · ') || 'Getting to know each other.',
            `friendship · ${f.place}`,
          )),
          ...KEEPER_IDS.map((id) => {
            const k = KEEPERS[id]; const mem = keepers[id] ?? {};
            return entry(
              `${k.name} — ${k.place}`,
              mem.visits ? `“${greetingFor(id, mem)}”` : k.greetings[0],
              `open ${k.hours[0]}:00–${k.hours[1]}:00${mem.visits ? ` · ${mem.visits} visits${mem.purchases ? ` · ${mem.purchases} purchases` : ''}${mem.jobs ? ` · ${mem.jobs} jobs done` : ''}${mem.lastItem ? ` · last bought ${mem.lastItem}` : ''}` : ' · not met yet'}`,
            );
          }),
          ...Object.entries(VENUES).map(([id, v]) => entry(
            v.name,
            v.menu.map((m) => `${m.name.replace(/^an? /, '')} ${m.price}c`).join(' · '),
            'Main Street · walk in and sit down',
          )),
          ...(jobHistory.length ? [entry(
            'Jobs he has done',
            jobHistory.map((j) => `${j.title} (+${j.pay}c)`).join(' · '),
            `${world.jobs?.earned ?? 0} coins earned in all`,
          )] : []),
          ...Object.entries(SHOPS).map(([id, shop]) => entry(
            shop.name,
            Object.entries(GOODS).filter(([, g]) => g.shop === id).map(([, g]) => `${g.name.replace(/^an? /, '')} ${g.price}c`).join(' · '),
            `${shop.district} · walk in and browse`,
          )),
          entry(`${coins} coins`, world.parcel?.items?.length ? `Carrying a parcel home: ${world.parcel.items.map((id) => GOODS[id]?.name ?? id).join(', ')}.` : 'His purse, for the shops scattered across Winterpeg.', 'his purse'),
          ...supplies.map(([id, n]) => entry(GOODS[id]?.name ?? id, `x${n}`, `supplies · ${SHOPS[GOODS[id]?.shop]?.name ?? ''}`)),
          world.sketchbook ? entry('His sketchbook', `${world.sketches ?? 0} sketches so far.`, 'bought at Ink & Paper') : null,
          world.bookmark ? entry('His ribbon bookmark', 'He is very proud of it.', 'bought at Ink & Paper') : null,
          ...trades.map((l) => entry(
            l.kind === 'buy' ? `Bought ${l.name}` : l.kind === 'gift' ? `Gifted ${l.name}` : l.kind === 'job' ? `Earned: ${l.name}` : l.kind === 'cafe' ? `Ordered ${l.name}` : `Sold ${l.name}`,
            `${l.coins} coin${l.coins === 1 ? '' : 's'}`,
            `${l.kind === 'gift' ? 'into his jar' : (SHOPS[l.shop]?.name ?? VENUES[l.shop]?.name ?? 'around town')} · ${when(l.at)}`,
          )),
        ].filter(Boolean);
      },
    }[tab]();
    const empty = { him: 'He is still working out who he is. Ask again after his first night.', journal: 'Nothing written yet. His first half hour is coming.', books: 'No books finished yet.', made: 'The workbench has not produced anything yet.', found: 'No treasures or plants yet.', album: 'His camera has not taken a photo yet. He will, when something is worth remembering.', quotes: 'No lines kept yet. Stay close — he thinks out loud.', guests: 'No visitors yet. Be the first — the gift button is in the menu, and he replies to everyone.', shops: 'The shops stand scattered across Winterpeg. He has not been yet.' }[tab];
    $('entries').replaceChildren(...(rows.length ? rows : [el('li', 'empty', empty)]));
  }

  return {
    render(next, { preview, weather }) {
      if (!next) return;
      world = next;
      $('name').textContent = next.name ?? 'The little one';
      $('doing').textContent = `${next.now.activity} · ${Number.isFinite(next.coins) ? next.coins : 12} coins · ${next.now.location} · feeling ${next.now.mood}`;
      $('thought').textContent = next.now.thought;
      const w = next.weather;
      $('weather').textContent = preview
        ? `Preview only: ${preview}`
        : w ? `Winnipeg: ${w.summary ?? w.sky}${w.stale ? ' (last report)' : ''}` : 'Winnipeg weather: waiting for the first report';
      const alerts = (weather?.alerts ?? []).join(', ');
      $('alert').hidden = !alerts;
      $('alert').textContent = alerts ? `Weather warning: ${alerts}` : '';
      // his needs at a glance: Hunger, Energy, Happy, Curious
      const needsBox = $('needs');
      if (needsBox) {
        needsBox.replaceChildren(...meterRows(next).map((row) => {
          const cell = el('div', `need ${row.level}`);
          cell.title = `${row.label}: ${row.value}/100`;
          cell.append(el('span', 'need-icon', row.icon));
          const track = el('span', 'need-track');
          const fill = el('span', 'need-fill');
          fill.style.width = `${row.value}%`;
          track.append(fill);
          cell.append(track, el('span', 'need-label', row.label));
          return cell;
        }));
      }
      const mind = next.now.source === 'gemini' ? 'Gemini' : next.mindProblem ? 'instinct (Gemini unreachable)' : 'instinct';
      $('updated').textContent = next.ticks ? `Last lived ${when(next.updatedAt)} · mind: ${mind}` : 'Waiting for his first half hour';
      $('updated').title = next.mindProblem ?? '';
      measureCard();
      list();
    },
    say(text, seconds) {
      // web bubbles linger (Dec 21 report); touch keeps the old feel —
      // sayLine owns the timing and keeps quotable lines for the set
      sayLine(text, seconds ?? 6);
    },
    toast,
    // Explore-mode feet: walking inside an enterable unlocks it on
    // the map, with his voice announcing the find exactly once.
    noteVisitorPlace(x, z) {
      const { unlocked, added } = unlockAt(unlockedPlaces, x, z);
      if (!added) return null;
      unlockedPlaces = unlocked;
      writeJson(storage, MAP_KEY, unlockedPlaces);
      renderMap();
      toast(`${added.toast} Places found: ${unlockedPlaces.length} of ${PLACES.length}.`, 7000);
      return added;
    },
    speaking() {
      return performance.now() < bubbleUntil;
    },
    // a quieter cloud for the thoughts he does not say out loud
    think(text, seconds) {
      if (!text) return;
      const box = $('thoughtBubble');
      box.textContent = shortBubble(text, THOUGHT_MAX_WORDS);
      thoughtBox = null;
      thoughtShownAt = performance.now();
      const coarse = matchMedia('(pointer: coarse)').matches;
      thoughtUntil = performance.now() + bubbleSeconds(text, seconds, { coarse, kind: 'think' }) * 1000;
      keepQuote(box.textContent, 'thought');
    },
    placeThought(x, y, onScreen) {
      const b = $('thoughtBubble');
      let show = onScreen && performance.now() < thoughtUntil;
      if (!show) { b.classList.toggle('show', false); return; }
      // measure again while the bubble settles, so a late font swap cannot clip it
      if (!thoughtBox || performance.now() - thoughtShownAt < 500) thoughtBox = { w: b.offsetWidth, h: b.offsetHeight };
      if (!cardRect) measureCard();
      const placed = placeBubbleBox({ x, y, w: thoughtBox.w, h: thoughtBox.h, viewW: innerWidth, viewH: innerHeight, card: cardRect, margin: 12 });
      // no room below the status card: the card already shows the thought
      show = placed.show;
      b.classList.toggle('show', show);
      if (!show) return;
      b.style.left = `${placed.left}px`;
      b.style.top = `${placed.top}px`;
      b.style.setProperty('--tail-x', `${placed.tailShift}px`);
    },
    placeBubble(x, y, onScreen) {
      const b = $('bubble');
      let show = onScreen && performance.now() < bubbleUntil;
      if (!show) { b.classList.toggle('show', false); return; }
      // reading offsetWidth every frame forces a layout; measure only when the line changes
      if (!bubbleBox) bubbleBox = { w: b.offsetWidth, h: b.offsetHeight };
      if (!cardRect) measureCard();
      const placed = placeBubbleBox({ x, y, w: bubbleBox.w, h: bubbleBox.h, viewW: innerWidth, viewH: innerHeight, card: cardRect, margin: 8 });
      show = placed.show;
      b.classList.toggle('show', show);
      if (!show) return;
      b.style.left = `${placed.left}px`;
      b.style.top = `${placed.top}px`;
      b.style.setProperty('--tail-x', `${placed.tailShift}px`);
    },
    card(info) {
      $('cardKind').textContent = info.kind;
      $('cardTitle').textContent = info.title;
      $('cardBody').textContent = info.body ?? '';
      $('cardExtra').textContent = info.extra ?? '';
      $('cardLink').hidden = !safeLink(info.url);
      if (safeLink(info.url)) $('cardLink').href = info.url;
      $('card').hidden = false;
    },
    setMode(name) {
      for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === name));
    },
    problem(message) {
      $('updated').textContent = message;
    },
  };
}
