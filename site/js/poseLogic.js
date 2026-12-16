// What his activity looks like and where it happens: the pose decisions the
// frame loop makes, as pure functions of the brain's words. Kept apart from
// main.js so the tests run the same decisions the page does.

// what his current activity looks like, read from the words his brain chose
export function activityPose(activity) {
  const a = (activity ?? '').toLowerCase();
  if (/sleep/.test(a)) return 'sleep';
  // hands-on work first: "calibrating draft trap" is bench work, not writing
  if (/build|fix|repair|tinker|craft|assemble|hammer|saw|construct|calibrat|adjust|tune|fit|install|polish|sand|carve|whittle|paint|glue|nail|screw|tighten|loosen|oil|wind|sharpen|mend|measure|test|gear|clockwork|mechanism|trap|engine|device|machine|invention|workpiece|bench/.test(a)) return 'tinker';
  if (/read|book|study|learn|chapter|page/.test(a)) return 'read';
  if (/draft|writ|sketch|draw|plan|blueprint|design|note/.test(a)) return 'write';
  if (/examin|investigat|inspect|peer|buy|sell|pay|counter|till|coins|trading/.test(a)) return 'examine';
  if (/plant|water|garden|weed|seed|dig|harvest/.test(a)) return 'garden';
  if (/browse|shelf|search|hunt for|look for|window|shop|goods/.test(a)) return 'browse';
  if (/think|ponder|wonder|decide|remember|dream/.test(a)) return 'think';
  if (/watch|look|gaze|stargaz|bird/.test(a)) return 'look';
  return null;
}

// the spot his activity belongs at, given the room his brain chose
export function mainSpotFor(base, activity, shop) {
  const pose = activityPose(activity);
  if (base === 'library') return pose === 'browse' ? 'libShelf' : pose === 'think' ? 'libFire' : 'library';
  if (base === 'home') return pose === 'write' || pose === 'read' ? 'homeTable' : pose === 'browse' ? 'homeShelf' : 'home';
  if (base === 'workbench') return pose === 'think' ? 'benchPace' : 'workbench';
  if (base === 'shops') {
    // the brain says which shop and whether he traded; the words are the fallback
    const spotName = (id, kind) => `${id === 'books' ? 'book' : id}${kind}`;
    if (shop?.id) return spotName(shop.id, shop.action === 'buy' || shop.action === 'sell' ? 'Counter' : 'Window');
    const a = (activity ?? '').toLowerCase();
    const id = /garden|seed|soil|pot|bulb/.test(a) ? 'garden' : /book|ink|paper|sketch|pencil/.test(a) ? 'books' : 'hardware';
    return /buy|sell|pay|counter/.test(a) ? spotName(id, 'Counter') : /browse|window|shop|look/.test(a) ? spotName(id, 'Window') : 'plaza';
  }
  return base;
}

// The pose for this frame. Timer poses (hop/stretch/wave/sleep/shiver/walk)
// are the caller's; everything else is decided here. Seated at the bench
// with a workpiece waiting, he works on it — whatever the activity wording,
// his hands belong on the work, not in his lap.
export function framePose({ walking, target, main, spotPose, actPose, benchActive, timerPose = null }) {
  if (walking) return 'walk';
  if (timerPose) return timerPose;
  const taskPose = target === main ? (actPose ?? spotPose) : spotPose;
  if (benchActive && target === 'workbench') return 'tinker';
  return taskPose ?? 'idle';
}

// Pottering: nobody sits in one chair for three quarters of an hour, not
// even him — but a build in progress keeps him at the bench. While bench
// work is active he stays put for long stretches and takes only short
// pacing breaks, facing the work; everywhere else he drifts as before.
// rand: () => [0,1). Returns { go, until, stretch }.
export function potterDecision({ target, main, group, benchActive, rand }) {
  if (benchActive) {
    if (target === 'workbench') {
      // mostly stay and work; now and then a short pace to think it over
      if (rand() < 0.2) return { go: 'benchPace', until: 5 + rand() * 3, stretch: rand() < 0.25 };
      return { go: null, until: 40 + rand() * 30, stretch: false };
    }
    // pacing mid-build: back to the bench, and stay there a while
    return { go: 'workbench', until: 40 + rand() * 30, stretch: false };
  }
  if (target !== main && rand() < 0.65) {
    return { go: main, until: 18 + rand() * 22, stretch: false };
  }
  const others = (group ?? []).filter((s) => s !== target);
  if (!others.length) return { go: null, until: 20, stretch: false };
  return { go: others[Math.floor(rand() * others.length)], until: 12 + rand() * 18, stretch: rand() < 0.25 };
}
