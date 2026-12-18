import { createGame, applyAction, legalActions, currentPlayer, tokenTotal } from '../src/engine/rules.js';
import { chooseAction, rankActions } from '../src/engine/ai.js';
import { COLORS } from '../src/engine/cards.js';

function label(s, a) {
  if (!a) return 'null';
  if (a.type === 'buy') {
    const c = a.source.kind === 'market' ? s.market[a.source.level][a.source.index] : currentPlayer(s).reserved[a.source.index];
    return `buy L${c.level}${c.bonus}${c.points}分(${a.source.kind})`;
  }
  if (a.type === 'reserve') return `reserve ${a.source.kind}${a.source.level ?? ''}`;
  if (a.type === 'take3') return `take3 ${a.colors.join('')}`;
  if (a.type === 'take2') return `take2 ${a.color}`;
  if (a.type === 'discard') return `discard ${JSON.stringify(a.tokens)}`;
  return a.type;
}

let found = 0;
outer: for (let seed = 1; seed <= 300 && found < 2; seed++) {
  for (const pc of [2, 4]) {
    const s = createGame({ playerCount: pc, seed: seed + pc * 500, humanSeats: [] });
    const hist = [];
    let guard = 0;
    while (!s.over && guard++ < 4000) {
      const p = currentPlayer(s);
      const a = chooseAction(s, 'normal');
      if (!a) break;
      hist.push(`P${p.id} tok=${tokenTotal(p.tokens)}/${JSON.stringify(p.tokens)} pts=${p.points} cards=${p.cards.length} buys=${legalActions(s).filter((x) => x.type === 'buy').length} -> ${label(s, a)}`);
      if (hist.length > 70) hist.shift();
      const r = applyAction(s, a);
      if (!r.ok) {
        console.log('非法!!', r.error);
        break;
      }
    }
    if (s.endReason === 'stall' || !s.over) {
      found++;
      console.log(`===== seed=${seed} pc=${pc} 结束方式=${s.endReason} 回合数=${s.turnNo} =====`);
      console.log('supply=', JSON.stringify(s.supply), 'decks=', [1, 2, 3].map((l) => s.decks[l].length).join('/'), 'market=', [1, 2, 3].map((l) => s.market[l].filter(Boolean).length).join('/'));
      for (const p of s.players) {
        console.log(`  P${p.id} pts=${p.points} cards=${p.cards.length} res=${p.reserved.length} tok=${JSON.stringify(p.tokens)} bonus=${JSON.stringify(p.bonuses)}`);
      }
      console.log('--- 最后 30 手 ---');
      console.log(hist.slice(-30).join('\n'));
      if (found >= 2) continue outer;
    }
  }
}
