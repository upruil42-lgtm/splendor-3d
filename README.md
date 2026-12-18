# 璀璨宝石 · 3D（Splendor 3D）

经典桌游《璀璨宝石》(Splendor) 的网页 3D 重制版。纯前端、零构建，浏览器打开即玩。

**在线游玩 → https://upruil42-lgtm.github.io/splendor-3d/**

> 仓库 `main` 分支根目录即站点根目录，GitHub Pages 选择 `main` / `(root)` 即可发布，无构建步骤。

## 玩法

你是文艺复兴时期的宝石商人：在矿区收集五色宝石，购买发展卡建立永久折扣，吸引贵族到访，最先拿到 **15 声望分**获胜。本作由你对抗 3 位 AI 对手。

- 拿宝石：同色 2 枚，或三种不同颜色各 1 枚（金色万能珠只能通过预留获得）
- 预留卡牌：从市场或牌库顶预留，同时获得 1 枚金色万能珠
- 购买卡牌：费用可用宝石支付，发展卡提供永久折扣
- 贵族到访：满足条件自动获得，额外 3 分
- 手机横屏体验最佳，竖屏会提示旋转

两种形态：**单机人机版**（本仓库 Pages，开箱即玩）与 **联机版**（好友房 / 匹配池 / 缺位 AI 补位，仅在 WorkBuddy 白名单域名开放）。

## 快速导航

| 我想… | 去哪里 |
|---|---|
| 了解项目、逐项核对文件 | [docs/01-项目总览与审核指南.md](docs/01-项目总览与审核指南.md) |
| 看懂代码怎么分层、每块干什么 | [docs/02-代码结构与模块职责.md](docs/02-代码结构与模块职责.md) |
| 本地跑起来、验证能玩 | [docs/03-运行与验证.md](docs/03-运行与验证.md) |
| 看版本迭代记录 | [CHANGELOG.md](CHANGELOG.md) |
| 直接玩离线版 | [releases/璀璨宝石-单文件离线版.html](releases/璀璨宝石-单文件离线版.html) |

## 目录结构

```
.                               仓库根 = 站点根（Pages 直接发布）
├── index.html                  站点入口，含 importmap（three 指向 vendor/）
├── styles.css                  界面样式（横屏/竖屏断点）
├── manifest.webmanifest        PWA 配置
├── .nojekyll                   禁用 Jekyll，保证 ES Module 正常加载
├── package.json                项目元信息与脚本
├── src/                        应用源码
│   ├── main.js                 主流程：场景 ←→ 规则引擎 ←→ HUD
│   ├── engine/                 纯逻辑层（不依赖 DOM / three.js）
│   │   ├── cards.js            牌库与贵族数据
│   │   ├── rules.js            规则引擎：行动合法性、结算、事件流
│   │   └── ai.js               电脑对手：分级优先级决策
│   ├── render/                 渲染层
│   │   ├── scene.js            渲染器 / 相机 / 光照 / 桌台 / 环境反射
│   │   ├── board.js            牌桌对象、增量更新与缓动动画
│   │   ├── textures.js         程序化 Canvas 贴图（卡牌/筹码/木纹等）
│   │   └── tavern.js           战棋酒馆环境层（拱廊/彩窗/吧台/酒瓶/浮尘）
│   ├── ui/hud.js               HUD 覆盖层（纯 DOM，按需更新）
│   └── net/online.js           联机网络层（seed + actions 确定性重放）
├── vendor/                     three.js r161 本地副本（免 CDN）
├── icons/                      PWA 图标
├── docs/                       审核文档（本仓库的文字说明）
├── tools/                      辅助工具
│   ├── server.mjs              零依赖静态服务器
│   └── 推送到GitHub.bat        一键推送脚本（Windows）
└── releases/                   分发产物
    └── 璀璨宝石-单文件离线版.html  全部资源内嵌，双击即开
```

## 技术栈

| 项目 | 说明 |
|---|---|
| 渲染 | three.js r161 + WebGL 2.0，PMREM 环境反射、ACES 色调映射、PCF 软阴影 |
| 贴图 | 全程序化 Canvas 绘制，零外部图片资源 |
| 架构 | `src/engine` 纯规则逻辑 + `src/render` 场景与动画 + `src/ui` HUD + `src/net` 联机 |
| 性能 | 按需渲染：静止时零重绘；点光/投影裁剪；自适应取景 |
| 适配 | 桌面 / 手机横屏 / 平板，触控目标 ≥44px，支持 PWA |

## 本地运行

```bash
npm run serve        # 启动 tools/server.mjs，默认 http://127.0.0.1:5178
# 或用任意静态服务器：
npx serve .
python -m http.server 8000
```

> ES Module + importmap 需要 HTTP 协议，直接双击 `index.html`（file://）会被浏览器拦截。想双击打开请用 `releases/` 里的单文件离线版。

## 联机说明

`src/net/online.js` 的 `publishableKey` 是占位符 `YOUR_PUBLISHABLE_KEY`；自建联机服务需填入自己的 key。GitHub Pages 域名不在联机白名单内，公开站点上联机按钮默认隐藏——这是预期行为，不影响单机对战。
