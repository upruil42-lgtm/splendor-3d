// 联机网络层：云端房间状态 ↔ 本地规则引擎
// 架构：云端只存 seed + actions（动作列表）+ lobby（席位/心跳），
// 每个客户端用确定性引擎本地重放出完全一致的对局；写操作全部走
// 服务端 SECURITY DEFINER 事务函数 room_op（行锁 + 乐观锁）。
// SDK 为 CDN 全局形式（index.html 引入）；不可用时所有入口自动禁用。

const PUBLIC_CONFIG = {
  endpoint: 'https://splendor-3d.app.workbuddy.host',
  publishableKey: 'wbpk_Xn78HWhauVQRb5jF41r1HZ_OyJcUmhTL2T48DKYRzwucVDkDcGvke7u',
};

const HEARTBEAT_MS = 5000;
const POLL_MS = 1000;

let cloud = null;

export function cloudAvailable() {
  return typeof window !== 'undefined' && !!window.WorkBuddyCloud;
}

function ensureCloud() {
  if (!cloudAvailable()) throw new Error('联机 SDK 未加载（离线版不支持联机）');
  if (!cloud) {
    cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: PUBLIC_CONFIG.endpoint,
      publishableKey: PUBLIC_CONFIG.publishableKey,
    });
  }
  return cloud;
}

function unwrap(res) {
  if (res.error) throw res.error;
  return res.data;
}

export function getClientId() {
  let id = localStorage.getItem('splendor_client_id');
  if (!id) {
    id = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem('splendor_client_id', id);
  }
  return id;
}

export function getSavedName() {
  return localStorage.getItem('splendor_name') || '';
}

export function saveName(name) {
  localStorage.setItem('splendor_name', name);
}

/** 一次性 RPC 调用 */
async function op(opName, code, payload = {}) {
  const db = ensureCloud().database;
  const rows = unwrap(
    await db.rpc('room_op', {
      p_op: opName,
      p_code: code,
      p_payload: { client_id: getClientId(), ...payload },
    })
  );
  return rows;
}

export class RoomSession {
  constructor() {
    this.room = null; // 最近一次房间快照
    this.code = null;
    this.seat = -1;
    this.pollTimer = null;
    this.heartTimer = null;
    this._polling = false;
    this.onRoom = null; // (room, reason) reason: 'poll'|'op'
  }

  get myEntry() {
    const lobby = (this.room && this.room.lobby) || [];
    const cid = getClientId();
    return lobby.find((e) => e.clientId === cid) || null;
  }

  get isHost() {
    return this.myEntry && this.myEntry.seat === 0;
  }

  get maxPlayers() {
    return (this.room && this.room.max_players) || 4;
  }

  _takeRoom(row) {
    this.room = row;
    this.code = row.code;
    const me = this.myEntry;
    this.seat = me ? me.seat : -1;
    return row;
  }

  async create({ name, maxPlayers, mode = 'friends' }) {
    const row = await op('create', null, { name, max_players: maxPlayers, mode });
    return this._takeRoom(row);
  }

  async join(code, name) {
    const row = await op('join', String(code || '').trim().toUpperCase(), { name });
    if (row && row.ok === false) {
      const err = new Error(row.error || 'join_failed');
      err.code = row.error;
      err.room = row.room;
      throw err;
    }
    return this._takeRoom(row);
  }

  async quickMatch({ name, maxPlayers }) {
    const row = await op('match', null, { name, max_players: maxPlayers });
    return this._takeRoom(row);
  }

  async heartbeat() {
    try {
      await op('heartbeat', this.code);
    } catch (e) {
      /* 心跳失败不打断对局，下一轮重试 */
    }
  }

  async leave() {
    this.stop();
    if (!this.code) return;
    try {
      await op('leave', this.code);
    } catch (e) {
      /* 忽略 */
    }
    this.room = null;
    this.code = null;
    this.seat = -1;
  }

  async start() {
    const row = await op('start', this.code);
    if (row && row.ok === false) {
      const err = new Error(row.error || 'start_failed');
      err.code = row.error;
      throw err;
    }
    this._takeRoom(row);
    return row;
  }

  async restart() {
    const row = await op('restart', this.code);
    if (row && row.ok === false) {
      const err = new Error(row.error || 'restart_failed');
      err.code = row.error;
      throw err;
    }
    this._takeRoom(row);
    return row;
  }

  /** 提交真人动作 */
  async submitAction(action, expected) {
    return op('action', this.code, { action, expected });
  }

  /** 提交 AI 动作（任意在线客户端可代跑） */
  async submitAiMove(action, expected) {
    return op('ai_move', this.code, { action, expected });
  }

  async fetchRoom() {
    const db = ensureCloud().database;
    const rows = unwrap(
      await db
        .from('rooms')
        .select('code,mode,status,max_players,seed,actions,lobby,lobby_version')
        .eq('code', this.code)
        .maybeSingle()
    );
    if (rows) this._takeRoom(rows);
    return rows;
  }

  startPolling(onTick) {
    this.stopPolling();
    this._polling = true;
    const loop = async () => {
      if (!this._polling || !this.code) return;
      try {
        const row = await this.fetchRoom();
        if (row && onTick) onTick(row, 'poll');
      } catch (e) {
        /* 网络抖动：下一轮重试 */
      }
      if (this._polling) this.pollTimer = setTimeout(loop, POLL_MS);
    };
    loop();
    this.heartTimer = setInterval(() => this.heartbeat(), HEARTBEAT_MS);
  }

  stopPolling() {
    this._polling = false;
    clearTimeout(this.pollTimer);
    clearInterval(this.heartTimer);
    this.pollTimer = null;
    this.heartTimer = null;
  }

  stop() {
    this.stopPolling();
  }
}
