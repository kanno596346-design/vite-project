import { evaluateBestHand, compareEvaluations } from './handEvaluator.js';

export function rankOf(card, aceLow = false) {
  const raw = card.slice(0, -1);
  const rank = ({ A: 14, K: 13, Q: 12, J: 11 })[raw] ?? Number(raw);
  return aceLow && rank === 14 ? 1 : rank;
}
export const suitOf = card => card.slice(-1);
export function combinations(cards, count) {
  const result = [];
  const visit = (start, selected) => {
    if (selected.length === count) { result.push([...selected]); return; }
    for (let i = start; i <= cards.length - (count - selected.length); i++) {
      selected.push(cards[i]); visit(i + 1, selected); selected.pop();
    }
  };
  visit(0, []);
  return result;
}
function validate(cards, min, max) {
  if (!Array.isArray(cards) || cards.length < min || cards.length > max || new Set(cards).size !== cards.length ||
      cards.some(card => typeof card !== 'string' || !/^(A|K|Q|J|10|[2-9])[♠♥♦♣]$/.test(card))) {
    throw new Error('Invalid cards for evaluation.');
  }
}
export function evaluateAceToFive(cards, qualifier = null) {
  validate(cards, 5, 7);
  let best = null;
  for (const hand of combinations(cards, 5)) {
    const ranks = hand.map(card => rankOf(card, true));
    const counts = new Map();
    for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1);
    if (qualifier !== null && (counts.size !== 5 || Math.max(...ranks) > qualifier)) continue;
    const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const amounts = groups.map(group => group[1]);
    const category = amounts[0] === 4 ? 5 : amounts[0] === 3 && amounts[1] === 2 ? 4 :
      amounts[0] === 3 ? 3 : amounts[0] === 2 && amounts[1] === 2 ? 2 : amounts[0] === 2 ? 1 : 0;
    const values = groups.map(group => group[0]);
    const evaluation = { category: category === 0 ? 0 : -category, values: values.map(value => -value), cards: [...hand],
      name: `${values.join('-')} ${category === 0 ? 'low' : ['','pair','two pair','trips','full house','quads'][category]}` };
    if (!best || compareEvaluations(evaluation, best) > 0) best = evaluation;
  }
  return best;
}
export function evaluateBadugi(cards) {
  validate(cards, 1, 7);
  let best = null;
  for (let size = 1; size <= Math.min(4, cards.length); size++) for (const hand of combinations(cards, size)) {
    const ranks = hand.map(card => rankOf(card, true));
    if (new Set(ranks).size !== size || new Set(hand.map(suitOf)).size !== size) continue;
    const descending = ranks.sort((a, b) => b - a);
    const evaluation = { category: size, values: descending.map(value => -value), cards: [...hand],
      name: `${size}枚 ${descending.join('-')}${size === 4 ? ' Badugi' : ''}` };
    if (!best || compareEvaluations(evaluation, best) > 0) best = evaluation;
  }
  return best;
}
export function evaluateNiuNiu(cards) {
  validate(cards, 5, 5);
  const points = card => Math.min(10, rankOf(card, true));
  const total = cards.reduce((sum, card) => sum + points(card), 0);
  const triple = combinations(cards, 3).find(hand => hand.reduce((sum, card) => sum + points(card), 0) % 10 === 0);
  const bull = triple ? (total % 10 || 10) : 0;
  const suitRank = { '♦': 0, '♣': 1, '♥': 2, '♠': 3 };
  const highest = [...cards].sort((a, b) => rankOf(b, true) - rankOf(a, true) || suitRank[suitOf(b)] - suitRank[suitOf(a)])[0];
  return { category: bull, values: [rankOf(highest, true), suitRank[suitOf(highest)]], cards: [...cards],
    triple: triple ?? [], name: bull === 10 ? 'Niu Niu' : bull === 0 ? 'No Niu' : `Niu ${bull}` };
}

// Exposed Stud boards have only one to four cards, so five-card evaluation does not apply.
export function evaluateExposed(cards, low = false) {
  const counts = new Map();
  for (const card of cards) {
    const rank = rankOf(card, low);
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const category = groups[0]?.[1] === 4 ? 7 : groups[0]?.[1] === 3 ? 3 :
    groups[0]?.[1] === 2 && groups[1]?.[1] === 2 ? 2 : groups[0]?.[1] === 2 ? 1 : 0;
  return { category: low ? -category : category, values: groups.map(group => low ? -group[0] : group[0]) };
}
export { evaluateBestHand, compareEvaluations };
