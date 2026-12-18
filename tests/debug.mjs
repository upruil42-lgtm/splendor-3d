import { createGame, applyAction, legalActions, currentPlayer, tokenTotal } from '../src/engine/rules.js';
import { chooseAction } from '../src/engine/ai.js';
import { COLORS, GOLD, TOKEN_COLORS } from '../src/engine/cards.js';

function dump(state, tag) {
  console.log('==== ' + tag + ' ====');
  console.log('phase=', state.phase, 'current=', state.current, 'turnNo=', state.turnNo, 'over=', state.over);
  console.log('supply=', JSON.stringify(state.supply));
  console.log('decks=', [1, 2, 3].map((l) => state.decks[l].length).join('/'));
  console.log('market=', [1, 2, 3].map((l) => state.market[l].filter(Boolean).length).join('/'));
  console.log('nobles=', state.nobles.length);
  for (const p of state.players) {
    console.log(
      `  P${p.id} pts=${p.points} cards=${p.cards.length} res=${p.reserved.length} tokens=${JSON.stringify(p.tokens)} bonus=${JSON.stringify(p.bonuses)}`
    );
  }
}

let found = 0;
outer: for (let seed = 1; seed <= 400 && found < 3; seed++) {
  for (const pc of [2, 3, 4]) {
    const state = createGame({ playerCount: pc, seed: seed + pc * 1000, humanSeats: [] });
    let guard = 0;
    while (!state.over && guard++ < 3000) {
      const acts = legalActions(state);
      if (acts.length === 0) {
        dump(state, `死锁 seed=${seed} pc=${pc} guard=${guard}`);
        found++;
        continue outer;
      }
      const a = chooseAction(state, 'normal');
      if (!a) {
        console.log('AI 返回空动作，但存在 ' + acts.length + ' 个合法动作', JSON.stringify(acts.slice(0, 3)));
        found++;
        continue outer;
      }
      const r = applyAction(state, a);
      if (!r.ok) {
        console.log('非法动作', JSON.stringify(a), r.error);
        found++;
        continue outer;
      }
      if (guard > 2900) {
        dump(state, `疑似不终止 seed=${seed} pc=${pc}`);
        found++;
        continue outer;
      }
    }
  }
}
if (!found) console.log('未发现死锁');
