import { createGame, applyAction, legalActions, currentPlayer, tokenTotal } from '../src/engine/rules.js';
import { chooseAction, rankActions, cardValue } from '../src/engine/ai.js';
import { COLORS } from '../src/engine/cards.js';

function label(s, a) {
  if (a.type === 'buy') {
    const c = a.source.kind === 'market' ? s.market[a.source.level][a.source.index] : currentPlayer(s).reserved[a.source.index];
    return `buy L${c.level}${c.bonus}${c.points}分(${a.source.kind})`;
  }
  if (a.type === 'reserve') return `reserve ${a.source.kind}${a.source.level ?? ''}`;
  if (a.type === 'take3') return `take3 ${a.colors.join('')}`;
  if (a.type === 'take2') return `take2 ${a.color}`;
  return a.type;
}

const s = createGame({ playerCount: 2, seed: 5, humanSeats: [] });

for (let i = 0; i < 30 && !s.over; i++) {
  const p = currentPlayer(s);
  const acts = legalActions(s);
  const { scored } = rankActions(s, 'normal');
  const a = chooseAction(s, 'normal');
  console.log(
    `#${i} P${p.id} ${s.phase} tok=${tokenTotal(p.tokens)} pts=${p.points} cards=${p.cards.length} acts=${acts.length} -> ${label(s, a)}`
  );
  console.log('   top: ' + scored.slice(0, 5).map((x) => `${label(s, x.a)}=${x.s.toFixed(1)}`).join('  '));
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log('   !! 非法:', r.error);
    break;
  }
}
console.log('end over=', s.over, 'reason=', s.endReason, 'turns=', s.turnNo);
console.log('P0 pts=', s.players[0].points, 'cards=', s.players[0].cards.length);
console.log('P1 pts=', s.players[1].points, 'cards=', s.players[1].cards.length);
