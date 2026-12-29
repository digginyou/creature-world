// Grounded speech (Dec 29): Noodle only says/thinks things that match
// where he actually is, what he is actually doing, and who is actually
// with him. Keeper greetings are the keeper's words, never his thought.
export const KEEPER_NAMES = { walter:'Walter', june:'June', ellis:'Ellis', mabel:'Mabel', petra:'Petra' };
const PLACE_WORDS = {
  home:/\b(home|cottage|kitchen|bedroom|window|porch|kettle|sofa|bed)\b/i,
  workbench:/\b(workbench|bench|hammer|chisel|saw|plank|wood|paint|brush|nail|screw)\b/i,
  garden:/\b(garden|plant|seed|soil|watering|beds?)\b/i,
  park:/\b(park|pond|bench|trail|bridge|trees?|snow)\b/i,
  library:/\b(library|book|books|shelf|shelves|reading|staircase|loft|fireplace)\b/i,
  shops:/\b(shop|store|counter|shelf|shelves|coins?|planks?|screws?|sandpaper|supplies)\b/i,
  town:/\b(town|street|café|cafe|bakery|soup|bun|fountain|plaza)\b/i,
};
export const wordCount = t => String(t??'').trim().split(/\s+/).filter(Boolean).length;
export function capWords(t,max=12){const w=String(t??'').replace(/\s+/g,' ').trim().split(' ').filter(Boolean);return w.length<=max?w.join(' '):w.slice(0,max).join(' ').replace(/[,;:]$/,'')+'…';}
// Reasons a line does not make sense in context; [] = grounded.
export function speechProblems(line,{location,keeperId=null,activity=''}={}){
  const t=String(line??'').trim(); if(!t) return ['empty'];
  const p=[];
  // third-person / meta narration about himself
  if(/\b(he|him|his|noodle)\b[^.?!]{0,40}\b(is|was|has|have|does|did|goes|went|talking|said|says)\b/i.test(t) && !/\bI\b/.test(t)) p.push('third-person');
  if(/\b(i have nothing to do with|currently|in the store currently|as an ai|the creature|the little one)\b/i.test(t)) p.push('meta');
  // keeper named who is not the keeper present
  for(const [id,name] of Object.entries(KEEPER_NAMES))
    if(id!==keeperId && new RegExp(`\\b${name}\\b`).test(t)) p.push(`wrong-keeper:${name}`);
  // strong place claim for a different place (only when no current-place word)
  const here=PLACE_WORDS[location];
  if(here && !here.test(t) && !activityWords(activity).some(w=>t.toLowerCase().includes(w))){
    for(const [place,re] of Object.entries(PLACE_WORDS))
      if(place!==location && re.test(t) && ['library','shops','town'].includes(place)) {p.push(`wrong-place:${place}`);break;}
  }
  return p;
}
const activityWords=a=>String(a).toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3);
const FALLBACK={
  home:['Home. The kettle and I have an understanding.','I am home. Everything is roughly where I left it.'],
  workbench:['Measure twice. Apologise to the wood once.','I am building. The wood is cooperating, mostly.'],
  garden:['Garden inspection. The plants pretend not to notice.','I am in the garden. Very official business.'],
  park:['Park air. My ears approve of this.','I am out walking. The snow keeps the minutes.'],
  library:['Library quiet. Even my thoughts use indoor voices.','I am reading. The book is winning, politely.'],
  shops:['Shop counter. I counted my coins twice.','I am buying supplies. Walter would approve of the list.'],
  town:['Town stroll. I nod at buildings I respect.','I am in town. Everything smells faintly of soup.'],
};
export function groundedSay(line,ctx){
  const capped=capWords(line,12);
  if(!speechProblems(capped,ctx).length && wordCount(capped)>=2) return capped;
  const pool=FALLBACK[ctx.location]??FALLBACK.home;
  // keeper-specific shop line only when that keeper is present
  let fb=pool[Math.abs(ctx.tick??0)%pool.length];
  if(ctx.location==='shops'&&ctx.keeperId&&KEEPER_NAMES[ctx.keeperId])
    fb=`Morning, ${KEEPER_NAMES[ctx.keeperId]}. I have a list and everything.`;
  return capWords(fb,12);
}
export function groundedThought(line,ctx){
  const t=String(line??'').replace(/\s+/g,' ').trim();
  if(t && !speechProblems(t,ctx).length && (/\b(I|my|me)\b/.test(t) || wordCount(t)<=4)) return t.slice(0,260);
  const act=ctx.activity||'pottering';
  const keeper=ctx.keeperId?` ${KEEPER_NAMES[ctx.keeperId]} is at the counter, and I am trying to look like a creature with a plan.`:'';
  return `I am ${act}. I take it one small step at a time, and my long arms help more than they hinder.${keeper}`.slice(0,260);
}
