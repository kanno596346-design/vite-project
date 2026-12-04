import { GAME_RULES } from './gameRules.js';

// Only predefined game identifiers and result categories reach the transport.
export function createPokerEvents({ mode, hasConsent = () => false, send = () => {} } = {}) {
  if (!['six_seat', 'heads_up'].includes(mode)) throw new TypeError('Unknown table mode');
  let activeGame = null;
  let completed = false;

  function reset() {
    activeGame = null;
    completed = false;
  }

  function allowed() {
    try {
      if (hasConsent() === true) return true;
    } catch {
      // A consent lookup failure is treated as no consent.
    }
    reset();
    return false;
  }

  function emit(name, game, outcome) {
    const payload = { game_variant: game, table_mode: mode };
    if (outcome) payload.outcome = outcome;
    try {
      send(name, payload);
    } catch {
      // Measurement must never interrupt a game.
    }
  }

  return {
    reset,
    start(game) {
      if (!allowed() || activeGame !== null || typeof game !== 'string' || !Object.hasOwn(GAME_RULES, game)) return;
      activeGame = game;
      const replay = completed;
      completed = false;
      emit('poker_game_start', game);
      if (replay) emit('poker_replay', game);
    },
    end(outcome) {
      if (!allowed() || activeGame === null || !['showdown', 'fold'].includes(outcome)) return;
      const game = activeGame;
      activeGame = null;
      completed = true;
      emit('poker_game_end', game, outcome);
    },
  };
}
