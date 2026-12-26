// What his activity looks like and where it happens: the pose decisions the
// frame loop makes, as pure functions of the brain's words. Kept apart from
// main.js so the tests run the same decisions the page does.

// what his current activity looks like, read from the words his brain chose
export function activityPose(activity) {
  const a = (activity ?? '').toLowerCase();
  if (/sleep/.test(a)) return 'sleep';
  // hands-on work first: "calibrating draft trap" is bench work, not writing.
  // The renovation verbs matter just as much: "chiseling window frame
  // timber" read as browsing (window!) while he stood at the reno
  // sawhorse with empty hands (2026-12-16)
  if (/build|fix|repair|tinker|craft|assemble|hammer|saw|construct|calibrat|adjust|tune|fit|install|polish|sand|carve|whittle|paint|glue|nail|screw|tighten|loosen|oil|winding|wind up|sharpen|mend|measure|test|gear|clockwork|mechanism|trap|engine|device|machine|invention|workpiece|bench|chisel|chisell|reno|renovat|timber|lumber|joist|rafter|studs|stud wall|drywall|plaster|grout|caulk|shingle|siding|framing|window frame|door frame|planing|tiling|demolish|knock|sweep|deliver|stocking|shelving|cleanup|cleaning up|tidying litter/.test(a)) return 'tinker';
  if (/read|book|study|learn|chapter|page/.test(a)) return 'read';
  if (/draft|writ|sketch|draw|plan|blueprint|design|note/.test(a)) return 'write';
  if (/examin|investigat|inspect|peer|buy|sell|pay|counter|till|coins|trading/.test(a)) return 'examine';
  if (/plant|water|garden|weed|seed|dig|harvest/.test(a)) return 'garden';
  if (/brows|shelf|search|hunt for|look for|window|shop|goods/.test(a)) return 'browse';
  if (/think|ponder|wonder|decide|remember|dream/.test(a)) return 'think';
  if (/watch|look|gaze|stargaz|bird|christmas|lights|wreath|garland/.test(a)) return 'look';
  return null;
}

// the base room for a home activity. A window activity belongs at
// the window — unless the words are hands-on work: "chiseling
// window frame timber" is reno work at the sawhorse, not window
// gazing. main.js once routed it to the window spot on the word
// "window" alone, leaving him idle by the rug while his status
// claimed he was chiseling (live, 2026-12-16).
export function baseForHome(activity) {
  if (/window/i.test(activity ?? '') && activityPose(activity) !== 'tinker') return 'homeWindow';
  return 'home';
}

// the spot his activity belongs at, given the room his brain chose.
// reno: the house renovation state — while it runs (stages 1-7),
// hands-on work at home happens at the sawhorse stand in the
// bedroom, where the timber and tools are
export function mainSpotFor(base, activity, shop, reno = null) {
  const pose = activityPose(activity);
  if (base === 'library') {
    const a = (activity ?? '').toLowerCase();
    if (/nook|loft|upstairs|window seat|alcove/.test(a)) return 'libNook';
    if (/fireplace|fireside|hearth|warm/.test(a) || pose === 'think') return 'libFire';
    if (/christmas tree|library tree|the big tree|ornaments/.test(a)) return 'libTree';
    if (/shelving|returned books/.test(a) || pose === 'browse') return 'libShelf';
    return pose === 'read' ? 'libTable' : 'library';
  }
  if (base === 'home') {
    if (pose === 'tinker' && reno && !reno.doneAt && reno.stage >= 1 && reno.stage <= 7) return 'renoStand';
    return pose === 'write' || pose === 'read' ? 'homeTable' : pose === 'browse' ? 'homeShelf' : 'home';
  }
  if (base === 'workbench') return pose === 'think' ? 'benchPace' : 'workbench';
  if (base === 'shops') {
    // the brain says which shop and whether he traded; the words are the fallback
    const spotName = (id, kind) => `${id === 'books' ? 'book' : id}${kind}`;
    if (shop?.id) return spotName(shop.id, shop.action === 'buy' || shop.action === 'sell' ? 'Counter' : 'Browse');
    const a = (activity ?? '').toLowerCase();
    const id = /garden|seed|soil|pot|bulb/.test(a) ? 'garden' : /book|ink|paper|sketch|pencil/.test(a) ? 'books' : 'hardware';
    return /buy|sell|pay|counter/.test(a) ? spotName(id, 'Counter') : spotName(id, 'Browse');
  }
  if (base === 'town') {
    const a = (activity ?? '').toLowerCase();
    if (/sweeping the café|sweeping the cafe/.test(a)) return 'cafeSweep';
    if (/delivering.*bun|bakery delivery/.test(a)) return 'bakeryOrder';
    if (/computer|online|internet|wi-?fi|web ?search|search(ing)? the web/.test(a)) return 'cafeComputer';
    if (/caf|coffee|tea|cocoa|mabel/.test(a)) return /window seat/.test(a) ? 'cafeWindowSeat' : /sit|sitting|table|soup|bun|toast/.test(a) ? 'cafeSit' : 'cafeOrder';
    if (/bak|bread|crumb|bun|pastry|muffin|petra/.test(a)) return /order|buy|loaf|roll/.test(a) ? 'bakeryOrder' : 'bakeryBrowse';
    if (/cinema|movie|film|picture|marquee/.test(a)) return 'cinemaFront';
    if (/christmas tree|tree lighting|plaza tree|the big tree|ornaments/.test(a)) return 'christmasTree';
    if (/fountain|plaza|splash|coin/.test(a)) return 'townFountain';
    if (/clock|tower|bell|chime/.test(a)) return 'clockTower';
    if (/post|mail|letter|parcel|stamp/.test(a)) return 'postOffice';
    if (/diner|pancake|breakfast|lunch|burger|pie/.test(a)) return 'dinerWindow';
    if (/grocer|groceries|milk|supermarket|produce/.test(a)) return 'groceryWindow';
    if (/timber|tack|hardware|tools|nails|screws|hinge/.test(a)) return 'hardwareBrowse';
    if (/seed|soil|garden centre|garden center/.test(a)) return 'gardenBrowse';
    if (/ink|paper|bookshop/.test(a)) return 'bookBrowse';
    if (/apartment|neighbours|neighbors|balcon/.test(a)) return 'apartmentsFront';
    if (/chapel|church|quiet|prayer|hymn/.test(a)) return 'chapelFront';
    if (/school|class|lesson|playground|teacher/.test(a)) return 'schoolFront';
    if (/community hall|hall|meeting|gather|dance/.test(a)) return 'communityHall';
    if (/arena|rink|hockey/.test(a)) return 'arenaFront';
    if (/skating pond|pond|skating|skate|ice/.test(a)) return 'parkPond';
    if (/centennial park|park square|the green|picnic/.test(a)) return 'parkSquare';
    if (/lookout|horizon|sunrise|sunset|view over/.test(a)) return 'lookoutSpot';
    if (/market|stall|vendor|workshop/.test(a)) return 'marketStroll';
    if (/elm avenue|elm street/.test(a)) return 'elmStroll';
    if (/east end|east main/.test(a)) return 'mainStrollEast';
    if (/sit|bench|rest|watch|people/.test(a)) return 'townBench';
    if (/stroll|walk|street|wander|explor|window/.test(a)) return 'mainStroll';
    return 'townPlaza';
  }
  return base;
}

// The pose for this frame. Timer poses (hop/stretch/wave/sleep/shiver/walk)
// are the caller's; everything else is decided here. Seated at the bench
// with a workpiece waiting, he works on it — whatever the activity wording,
// his hands belong on the work, not in his lap. The same holds standing
// at the reno sawhorse with timber on it: construction shows him
// working wherever he works, not only at the bench.
export function framePose({ walking, target, main, spotPose, actPose, benchActive, renoActive = false, timerPose = null }) {
  if (walking) return 'walk';
  if (timerPose) return timerPose;
  const taskPose = target === main ? (actPose ?? spotPose) : spotPose;
  if (benchActive && target === 'workbench') return 'tinker';
  if (renoActive && target === 'renoStand') return 'tinker';
  return taskPose ?? 'idle';
}

// The work gate: whether this frame hands the creature a workpiece,
// and when it does not, exactly which condition refused. Bench rounds
// 2-4 failed live with "pose tinker, hands empty" and no way to tell
// which gate had closed; the reason rides the ?debugcam overlay so one
// screenshot settles it. benchState is belongings.workState():
// { hasWork, source, error } — a build failure reads set-error, an
// empty bench reads no-workpiece.
export function workGate({ walking, target, pose, benchInfo, renoInfo, benchState = null }) {
  if (pose !== 'tinker') return { work: null, reason: `pose:${pose}` };
  if (walking) return { work: null, reason: 'walking' };
  if (target === 'workbench') {
    if (benchInfo) return { work: benchInfo, reason: null };
    return { work: null, reason: benchState?.error ? `set-error:${benchState.error}` : 'no-workpiece' };
  }
  if (target === 'renoStand') {
    if (renoInfo) return { work: renoInfo, reason: null };
    return { work: null, reason: 'no-reno-timber' };
  }
  return { work: null, reason: `target:${target}` };
}

// Pottering: nobody sits in one chair for three quarters of an hour, not
// even him — but a build in progress keeps him at the bench. While bench
// work is active he stays put for long stretches and takes only short
// pacing breaks, facing the work; everywhere else he drifts as before.
// workSpot names the active work spot ('workbench' or 'renoStand');
// benchActive is the older spelling of workSpot === 'workbench'.
// rand: () => [0,1). Returns { go, until, stretch }.
export function potterDecision({ target, main, group, benchActive, workSpot = null, rand, positions = null }) {
  const spot = workSpot ?? (benchActive ? 'workbench' : null);
  if (spot) {
    if (target === spot) {
      // mostly stay and work; now and then a short pace to think it over
      if (rand() < 0.12) return { go: spot === 'workbench' ? 'benchPace' : 'home', until: 8 + rand() * 6, stretch: rand() < 0.25 };
      return { go: null, until: 90 + rand() * 60, stretch: false };
    }
    // pacing mid-build: back to the work, and stay there a while
    return { go: spot, until: 90 + rand() * 60, stretch: false };
  }
  // Dec 24, user: "he moves around way too much". Pottering used to
  // send him to a random group spot every 12-30 s — in town that
  // meant crossing Winterpeg constantly. Now he mostly stays put
  // for minutes at a time, and a potter is a short local drift:
  // only spots within 18 m, only about one time in six.
  if (target !== main && rand() < 0.5) {
    return { go: main, until: 60 + rand() * 60, stretch: false };
  }
  let others = (group ?? []).filter((s) => s !== target);
  if (positions?.[target]) {
    const [tx, , tz] = positions[target].pos ?? positions[target];
    others = others.filter((s) => {
      const pos = positions[s]?.pos ?? positions[s];
      return pos && Math.hypot(pos[0] - tx, pos[2] - tz) <= 18;
    });
  }
  if (!others.length || rand() >= 0.16) {
    return { go: null, until: 90 + rand() * 90, stretch: rand() < 0.2 };
  }
  return { go: others[Math.floor(rand() * others.length)], until: 90 + rand() * 90, stretch: rand() < 0.2 };
}
