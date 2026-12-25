// The meter cluster's numbers, extracted so tests can hold them:
// Hunger, Energy, Happy, Curious — one row each, 0-100, with a
// level word for colour. Hunger is the odd one out (high is bad);
// its level flips so "good" always means the same colour.
import { cleanNeeds } from './rules.js?v=20261224i';

const level = (v, invert = false) => {
  const good = invert ? 100 - v : v;
  return good >= 55 ? 'good' : good >= 30 ? 'mid' : 'low';
};

export function meterRows(state) {
  const needs = cleanNeeds(state?.needs);
  const energy = Number.isFinite(Number(state?.energy))
    ? Math.max(0, Math.min(100, Math.round(Number(state.energy)))) : 80;
  return [
    { key: 'hunger', label: 'Hunger', icon: '🍞', value: needs.hunger, level: level(needs.hunger, true) },
    { key: 'energy', label: 'Energy', icon: '⚡', value: energy, level: level(energy) },
    { key: 'happiness', label: 'Happy', icon: '☺', value: needs.happiness, level: level(needs.happiness) },
    { key: 'curiosity', label: 'Curious', icon: '?', value: needs.curiosity, level: level(needs.curiosity) },
  ];
}
