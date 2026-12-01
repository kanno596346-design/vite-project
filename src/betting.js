import { GAME_RULES, isTerminal, isDrawStreet, isStud } from './gameRules.js';

export function limitUnit(state) {
  if (isStud(state.gameType)) {
    return ['third', 'fourth'].includes(state.street) && !state.studFourthBig ? 10 : 20;
  }
  return ['preflop', 'bet1'].includes(state.street) ? 10 : 20;
}
export function visiblePair(state) {
  return ['player', 'bot'].some(who => {
    const ranks = state[`${who}Hand`].slice(2, 4).map(card => card.slice(0, -1));
    return ranks.length === 2 && ranks[0] === ranks[1];
  });
}
export function getBettingOptions(state, who = 'player') {
  const rule = GAME_RULES[state.gameType];
  const other = who === 'player' ? 'bot' : 'player';
  const highest = Math.max(state.playerBet, state.botBet);
  const call = Math.max(0, highest - state[`${who}Bet`]);
  const unit = rule?.betting === 'FL' ? limitUnit(state) : (state.lastFullRaise ?? 10);
  const cap = state.street === 'preflop' ? 3 : 4;
  const minTo = rule?.betting === 'FL' && highest < unit ? unit : highest + unit;
  let maxTo = state[`${who}Bet`] + state[`${who}Stack`];
  if (rule?.betting === 'PL') maxTo = Math.min(maxTo, state[`${who}Bet`] + state.pot + 2 * call);
  if (rule?.betting === 'FL') {
    const optionalBig = state.gameType === 'stud' && state.street === 'fourth' && visiblePair(state);
    maxTo = Math.min(maxTo, optionalBig ? highest + 20 : minTo);
  }
  const shortAllIn = maxTo < minTo && maxTo === state[`${who}Bet`] + state[`${who}Stack`];
  const canRaise = !!rule && rule.betting !== 'BANK' && !isTerminal(state) && !isDrawStreet(state) &&
    state.toAct === who && state[`${other}Stack`] > 0 && state[`${who}Stack`] > call &&
    state.raiseLockedFor !== who && (rule.betting !== 'FL' || state.raisesThisStreet < cap) &&
    maxTo > highest && (maxTo >= minTo || shortAllIn);
  return { mode: rule?.betting, call, unit, cap, minTo, maxTo,
    defaultTo: Math.min(minTo, maxTo), canRaise, shortAllIn };
}

// Amounts are totals for this street, never increments or total-hand amounts.
export function applyRaise(state, who, target) {
  const options = getBettingOptions(state, who);
  if (!options.canRaise) return false;
  const amountTo = target === undefined ? options.defaultTo : Number(target);
  const highest = Math.max(state.playerBet, state.botBet);
  const other = who === 'player' ? 'bot' : 'player';
  if (!Number.isSafeInteger(amountTo) || amountTo <= highest || amountTo > options.maxTo ||
      (amountTo < options.minTo && amountTo !== state[`${who}Bet`] + state[`${who}Stack`])) {
    state.message = `ベット総額は${options.minTo}～${options.maxTo}（チップ不足時はAll-in）の整数で指定してください。`;
    return false;
  }
  if (options.mode === 'FL' && amountTo > options.minTo && amountTo !== highest + 20 &&
      amountTo !== state[`${who}Bet`] + state[`${who}Stack`]) return false;
  const increase = amountTo - highest;
  const paid = amountTo - state[`${who}Bet`];
  state[`${who}Stack`] -= paid;
  state[`${who}Bet`] += paid;
  state.pot += paid;
  const full = options.mode === 'FL' ? increase >= options.unit / 2 : increase >= options.unit;
  state.raiseLockedFor = !full && state.acted[other] ? other : null;
  if (full) {
    state.raisesThisStreet += 1;
    if (options.mode !== 'FL') state.lastFullRaise = increase;
  }
  if (state.gameType === 'stud' && state.street === 'fourth' && amountTo > options.minTo) state.studFourthBig = true;
  state.acted[who] = true;
  state.acted[other] = false;
  state.toAct = other;
  state.toCall = Math.max(0, state.botBet - state.playerBet);
  state.message = `${who === 'player' ? 'YOU' : 'BOT'} bet/raised to ${amountTo}.`;
  return true;
}
