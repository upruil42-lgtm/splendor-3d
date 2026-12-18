// 规则引擎仿真测试：跑大量对局验证不变量，确保没有非法状态
import {
  createGame,
  applyAction,
  legalActions,
  currentPlayer,
  tokenTotal,
  requiredDiscard,
  GEM_COUNT,
  TOKEN_LIMIT,
  MAX_RESERVED,
  actionKey,
} from '../src/engine/rules.js';
import { chooseAction } from '../src/engine/ai.js';
import { COLORS, GOLD } from '../src/engine/cards.js';

let failures = 0;
function check(cond, msg, ctx) {
  if (!cond) {
    failures++;
    console.error('❌ ' + msg + (ctx ? '\n   ' + ctx : ''));
    if (failures > 12) {
      console.error('失败过多，提前退出');
      process.exit(1);
    }
  }
}

const DECK_SIZE = { 1: 40, 2: 30, 3: 20 };

function snapshot(state) {
  const gemPer = GEM_COUNT[state.playerCount];
  for (const c of COLORS) {
    let sum = state.supply[c];
    for (const p of state.players) sum += p.tokens[c];
    check(sum === gemPer, `代币不守恒 ${c}: ${sum} != ${gemPer}`);
  }
  let goldSum = state.supply[GOLD];
  for (const p of state.players) goldSum += p.tokens[GOLD];
  check(goldSum === 5, `黄金不守恒: ${goldSum}`);

  for (const lv of [1, 2, 3]) {
    let n = state.decks[lv].length + state.market[lv].filter(Boolean).length;
    for (const p of state.players) {
      n += p.cards.filter((c) => c.level === lv).length;
      n += p.reserved.filter((c) => c.level === lv).length;
    }
    check(n === DECK_SIZE[lv], `卡牌不守恒 等级${lv}: ${n} != ${DECK_SIZE[lv]}`);
  }

  for (const p of state.players) {
    const byColor = {};
    for (const c of COLORS) byColor[c] = 0;
    for (const card of p.cards) byColor[card.bonus]++;
    for (const c of COLORS) {
      check(p.bonuses[c] === byColor[c], `奖励数与卡牌不符 玩家${p.id} 色${c}`);
    }
    const cardPoints = p.cards.reduce((s, c) => s + c.points, 0);
    const noblePoints = p.nobles.reduce((s, n) => s + n.points, 0);
    check(p.points === cardPoints + noblePoints, `分数不符 玩家${p.id}`);
    check(p.reserved.length <= MAX_RESERVED, `预留超过 3 张 玩家${p.id}`);
    check(p.nobles.length <= 5, `贵族数量异常 玩家${p.id}`);
  }

  const ids = new Set();
  const collect = (card, where) => {
    if (!card) return;
    check(!ids.has(card.id), `卡牌重复出现 ${card.id} @ ${where}`);
    ids.add(card.id);
  };
  for (const lv of [1, 2, 3]) {
    state.decks[lv].forEach((c) => collect(c, 'deck' + lv));
    state.market[lv].forEach((c) => collect(c, 'market' + lv));
  }
  for (const p of state.players) {
    p.cards.forEach((c) => collect(c, 'cards'));
    p.reserved.forEach((c) => collect(c, 'reserved'));
  }
  check(ids.size === 90, `总卡数应为 90，实际 ${ids.size}`);
}

function runGame({ playerCount, seed, difficulties, maxTurns = 1200 }) {
  const state = createGame({ playerCount, seed, humanSeats: [] });
  snapshot(state);
  let guard = 0;
  while (!state.over && guard++ < maxTurns) {
    const p = currentPlayer(state);
    const action = chooseAction(state, state.phase === 'action' ? difficulties[p.id % difficulties.length] : 'normal');
    if (!action) {
      check(false, `AI 无动作可选 phase=${state.phase} 玩家${p.id}`);
      break;
    }
    const key = actionKey(action);
    const res = applyAction(state, action);
    if (!res.ok) {
      check(false, `非法动作被拒绝: ${key} -> ${res.error}`, JSON.stringify(action));
      break;
    }
    if (state.phase === 'action') {
      for (const pl of state.players) {
        if (pl.turnsTaken > 0) check(tokenTotal(pl.tokens) <= TOKEN_LIMIT, `玩家${pl.id} 代币超上限`);
      }
    }
    snapshot(state);
  }
  check(state.over, `对局未终止 seed=${seed} players=${playerCount}`);
  if (state.over) {
    const winner = state.players[state.winner];
    const maxPts = Math.max(...state.players.map((p) => p.points));
    check(winner.points === maxPts, '获胜者不是最高分');
    if (state.endReason === 'score') {
      check(winner.points >= 15, `正常结束时获胜者分数不足 15: ${winner.points}`);
      const byTurns = state.players.slice().sort((a, b) => b.turnsTaken - a.turnsTaken);
      check(byTurns[0].turnsTaken - byTurns[byTurns.length - 1].turnsTaken <= 1, '结束时回合数差不应超过 1');
    }
    for (const p of state.players) {
      check(tokenTotal(p.tokens) <= TOKEN_LIMIT, '终局代币超上限');
      check(p.reserved.length <= MAX_RESERVED, '终局预留超上限');
    }
  }
  return state;
}

// ---------- 定向规则用例 ----------
function unitTests() {
  // 1. 同色 2 枚需要场上至少 4 枚
  let s = createGame({ playerCount: 4, seed: 7, humanSeats: [0] });
  s.supply.W = 3;
  check(!legalActions(s).some((a) => a.type === 'take2' && a.color === 'W'), '同色剩 3 枚时不应允许 take2');
  s.supply.W = 4;
  check(legalActions(s).some((a) => a.type === 'take2' && a.color === 'W'), '同色剩 4 枚时应允许 take2');

  // 2. 拿 3 枚不同宝石并交棒
  s = createGame({ playerCount: 4, seed: 8, humanSeats: [0] });
  let res = applyAction(s, { type: 'take3', colors: ['W', 'U', 'G'] });
  check(res.ok, 'take3 应合法');
  check(s.players[0].tokens.W === 1 && s.players[0].tokens.U === 1 && s.supply.W === 6, 'take3 结算错误');
  check(currentPlayer(s).id === 1, '结算后应换人');

  // 3. 拿取超过 10 枚必须弃牌，弃完才交棒
  s = createGame({ playerCount: 4, seed: 9, humanSeats: [0] });
  s.players[0].tokens = { W: 10, U: 0, G: 0, R: 0, K: 0, GOLD: 0 };
  s.supply.W = 0;
  res = applyAction(s, { type: 'take3', colors: ['U', 'G', 'R'] });
  check(res.ok, 'take3 应合法(2)');
  check(s.phase === 'discard', '超过 10 枚应进入弃牌阶段');
  check(requiredDiscard(s) === 3, '应弃 3 枚');
  check(currentPlayer(s).id === 0, '弃牌前不应换人');
  check(applyAction(s, { type: 'discard', tokens: { W: 1 } }).ok === false, '弃牌数量不对应被拒绝');
  res = applyAction(s, { type: 'discard', tokens: { W: 3 } });
  check(res.ok, '弃牌应合法');
  check(s.players[0].tokens.W === 7, '弃牌结算错误');
  check(s.phase === 'action' && currentPlayer(s).id === 1, '弃牌后应换人');

  // 4. 用永久折扣 + 黄金购买
  s = createGame({ playerCount: 4, seed: 10, humanSeats: [0] });
  const p0 = s.players[0];
  const target = s.market[1][0];
  p0.tokens = { W: 0, U: 0, G: 0, R: 0, K: 0, GOLD: 0 };
  const payColors = COLORS.filter((c) => target.cost[c] > 0);
  p0.tokens[payColors[0]] = 2;
  p0.tokens[GOLD] = 5;
  const buy = legalActions(s).find(
    (a) => a.type === 'buy' && a.source.kind === 'market' && a.source.level === 1 && a.source.index === 0
  );
  check(!!buy, '给足黄金后应可购买一级卡');
  if (buy) {
    res = applyAction(s, buy);
    check(res.ok, '购买应合法');
    check(s.players[0].cards.length === 1, '购买后应获得卡牌');
    check(s.market[1][0] !== null && s.market[1][0].id !== target.id, '买走后应立即补牌');
  }

  // 5. 黄金当万能：折扣后仍缺的部分由黄金补
  s = createGame({ playerCount: 2, seed: 55, humanSeats: [0] });
  const p = s.players[0];
  p.tokens = { W: 0, U: 0, G: 0, R: 0, K: 0, GOLD: 3 };
  const cheap = s.market[1].find((c) => c && c.cost.W + c.cost.U + c.cost.G + c.cost.R + c.cost.K <= 3);
  const idx = s.market[1].indexOf(cheap);
  const buy2 = legalActions(s).find((a) => a.type === 'buy' && a.source.index === idx);
  check(!!buy2, '3 枚黄金应能买下 3 费卡');
  if (buy2) {
    res = applyAction(s, buy2);
    check(res.ok, '黄金购买应合法');
    check(s.players[0].tokens[GOLD] === 0, '黄金应被正确扣除');
  }

  // 6. 预留上限 3 张 + 每张拿 1 黄金
  s = createGame({ playerCount: 4, seed: 11, humanSeats: [0] });
  for (let i = 0; i < 3; i++) {
    s.current = 0;
    res = applyAction(s, { type: 'reserve', source: { kind: 'deck', level: 1 } });
    check(res.ok, `第 ${i + 1} 次预留应合法`);
  }
  check(s.players[0].reserved.length === 3, '预留应为 3 张');
  check(s.players[0].tokens[GOLD] === 3, '应拿到 3 枚黄金');
  s.current = 0;
  const acts = legalActions(s);
  check(!acts.some((a) => a.type === 'reserve'), '预留满 3 张后不应再允许预留');
  check(acts.length > 0, '仍应有其他合法动作');

  // 7. 15 分触发终局，且要补完本轮
  s = createGame({ playerCount: 4, seed: 12, humanSeats: [0] });
  const pl = s.players[0];
  pl.points = 14;
  const card = s.market[1].findIndex((c) => c && c.points === 1);
  if (card >= 0) {
    for (const c of COLORS) pl.tokens[c] = 9;
    res = applyAction(s, { type: 'buy', source: { kind: 'market', level: 1, index: card } });
    check(res.ok, '终局前购买应合法');
    check(s.players[0].points === 15, '应达到 15 分');
    check(!s.over, '打到 15 分后游戏不应立刻结束（需补完本轮）');
    let g = 0;
    while (!s.over && g++ < 60) {
      const a = chooseAction(s, 'normal');
      if (!a) break;
      applyAction(s, a);
    }
    check(s.over, '本轮结束后游戏应结束');
    check(s.players.every((x) => x.turnsTaken === s.players[0].turnsTaken), '结束时每人回合数应相同');
  }

  // 8. 贵族自动到访且不占行动
  s = createGame({ playerCount: 2, seed: 13, humanSeats: [0] });
  const noble = s.nobles[0];
  for (const c of COLORS) if (noble.req[c]) s.players[0].bonuses[c] = noble.req[c];
  applyAction(s, { type: 'take3', colors: ['G', 'R', 'K'] });
  check(s.players[0].nobles.length >= 1, '满足条件应自动获得贵族');
  check(s.players[0].points === s.players[0].nobles.length * 3, '每位贵族应给 3 分');

  // 9. 同时满足多位贵族时必须选择，且一回合只能拿一位
  s = createGame({ playerCount: 2, seed: 21, humanSeats: [0] });
  for (const nb of s.nobles) {
    for (const c of COLORS) if (nb.req[c]) s.players[0].bonuses[c] = Math.max(s.players[0].bonuses[c], nb.req[c]);
  }
  res = applyAction(s, { type: 'take3', colors: ['G', 'R', 'K'] });
  check(res.ok, 'take3 应合法(9)');
  check(s.phase === 'noble', '同时满足多位贵族时应进入选择阶段');
  check(s.players[0].nobles.length === 0, '选择之前不应直接发放贵族');
  res = applyAction(s, { type: 'chooseNoble', nobleId: s.nobles[0].id });
  check(res.ok, '选择贵族应合法');
  check(s.players[0].nobles.length === 1, `一回合只能拿一位贵族，实际 ${s.players[0].nobles.length}`);
  check(s.phase === 'action', '选完贵族后应结束回合');

  // 10. 开局必须有合法动作
  s = createGame({ playerCount: 2, seed: 14, humanSeats: [0] });
  check(legalActions(s).length > 0, '开局必须有合法动作');
}

function main() {
  unitTests();
  const configs = [];
  for (let seed = 1; seed <= 80; seed++) {
    configs.push({ playerCount: 2, seed });
    configs.push({ playerCount: 3, seed: seed + 100 });
    configs.push({ playerCount: 4, seed: seed + 200 });
  }
  const diffPool = [
    ['easy', 'normal', 'hard', 'hard'],
    ['normal', 'normal', 'hard', 'easy'],
    ['hard', 'hard', 'hard', 'hard'],
  ];
  let totalTurns = 0;
  const wins = [0, 0, 0, 0];
  const reasons = { score: 0, stall: 0 };
  const perCount = { 2: [], 3: [], 4: [] };
  const winPts = [];
  configs.forEach((cfg, i) => {
    const st = runGame({ ...cfg, difficulties: diffPool[i % diffPool.length] });
    totalTurns += st.turnNo;
    perCount[cfg.playerCount].push(st.turnNo / cfg.playerCount);
    winPts.push(st.players[st.winner].points);
    wins[st.winner] = (wins[st.winner] || 0) + 1;
    if (st.endReason) reasons[st.endReason]++;
    if ((i + 1) % 60 === 0) console.log(`  ...已完成 ${i + 1}/${configs.length} 局`);
  });

  console.log('');
  console.log(`共跑 ${configs.length} 局，平均每局 ${(totalTurns / configs.length).toFixed(1)} 个回合`);
  for (const pc of [2, 3, 4]) {
    const arr = perCount[pc];
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    console.log(`  ${pc} 人局：人均 ${avg.toFixed(1)} 个回合（${arr.length} 局）`);
  }
  console.log(`获胜者平均得分 ${(winPts.reduce((a, b) => a + b, 0) / winPts.length).toFixed(1)}`);
  console.log(`结束方式：正常结算 ${reasons.score} 局 / 停滞兜底 ${reasons.stall} 局`);
  console.log(`各座位胜场：${wins.join(' / ')}`);
  if (failures === 0) {
    console.log('✅ 全部规则不变量与定向用例通过');
  } else {
    console.log(`❌ 共 ${failures} 处失败`);
    process.exit(1);
  }
}

main();
