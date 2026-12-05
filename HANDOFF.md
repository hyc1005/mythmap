# 山海寻踪交接

如果从新会话接手，先读本文件，再看 [项目 README](README.zh-CN.md)。实际 Git 仓库在 `C:\testfileplace\ai_repo\mythmap\checkout`，其上一级目录只是工作区容器。本轮改动已提交并推送至 `origin/main`；接手时先运行 `git status --short --branch` 与 `git log -3 --oneline` 确认工作区干净。

## 下轮重点

1. **真机与线上 Pages 验收。** 推送 `main` 后确认 GitHub Actions `deploy-pages.yml` 构建发布通过；在桌面与真机浏览器实测：
   - 木刻叙事 ↔ 真实地理切换时，顶栏模式胶囊与「全屏展示 / 退出全屏」按钮保持固定不跳变；
   - 全屏模式下顶栏对齐（含「本章条目」展开）与底栏出处完整无裁切，真实地理全屏地图占屏清晰；
   - 异兽谱「形貌 / 篇目」分布条形图点击筛选联动，以及「精卫填海」（有现代依据）与「夸父逐日」（无可靠现代坐标）的地理视图表现。
2. **核对通用控件与长页版式。** 检查桌面端（`>=1024px`）专题巡山录、海外南经的非对称两栏版式与窄屏单栏折叠，以及 `base-select` / `PaperMenu` 在键盘与长中英文选项下的表现。保持纸色、墨线边框和朱红焦点一致，不引入额外的自制选择器或动画库依赖。
3. **现版验收通过后再推进海经。** 《海外南经》目前开放卷首四段试读，来自卷六影印第 72–73 页的固定录文快照。下一步继续对校影印和段界，再决定开放范围；正文、郭注、疑字和现代地点推测保持边界清楚。

## 已实现和验证

- **设计 Token 与全站视觉精修**：新增 [design-tokens.css](frontend/src/styles/design-tokens.css) 与 [visual-polish.css](frontend/src/styles/visual-polish.css)，建立 4 阶暖纸表面明度（衬纸/正文/浮起/图井）与传统矿物色板；异兽卡片升级为浮起宣纸卡面 + 内嵌插画图井，专题巡山录与海外南经在桌面端采用编号非对称两栏版式。
- **页面数据可视化（零外部依赖）**：
  - [Timeline.jsx](frontend/src/components/Timeline.jsx) 升级为带已读/当前状态指示的章节脉络带；
  - 新增 [BestiaryDistribution.jsx](frontend/src/components/BestiaryDistribution.jsx)，在异兽谱提供「按形貌 / 按篇目」堆叠比例条与交互式矿物色图例芯片，点击色段或标签直接联动筛选器；
  - [GeographyMap.jsx](frontend/src/components/GeographyMap.jsx) 新增「地方传说 / 地理考证」证据构成微条与类型色标。
- **全屏重构、视野比例与模式切换稳定化**：
  - [MapPanel.jsx](frontend/src/components/MapPanel.jsx) 固定非全屏与全屏工具栏槽位顺序，消除切换「真实地理」时的按钮跳变；取消 `.fullscreen-dock` 写死高度裁切，修复全屏「本章条目」箭头压字，真实地理全屏地图高度提升至 `clamp(380px, 66svh, 760px)`；
  - 木刻 `fitStage` 优先按当前章节可见点位紧凑包围盒拟合视野，改善宽屏下点位聚在中央的问题；真实地理聚簇距离由 `36px` 收紧至 `24px`，单事件 `fit` 限制 `maxZoom: 7.5`。
- **遗留死代码清理**：清理 `myth-world.css`、`exploration.css`、`atlas-layout.css` 中 0 引用的旧地图内部浮层类（`.map-rule-note`、`.map-range-legend`、`.beast-layer-status`、`.divine-layer-mark`、`.prologue-caption` 等）及 `BlurRevealScope` 空壳导出，同时保留测试契约依赖的 `.blur-reveal-text` 与 `world-validation.js`。
- **全量验证通过**：`npm run build -- --base /mythmap/`、`verify:data`、`verify-design.mjs` + `verify-reading-clarity.mjs`（6 视口 × 双语）、`verify-paper-interactions.mjs`、`verify-bestiary.mjs`、`verify-geography.mjs`、`verify-map-frame.mjs` 均已在 Chromium 与 WebKit 双内核通过。注：`verify-exploration.mjs` 第 111 行仍按旧版常驻红印逻辑断言，与本轮改动无关。

## 接手命令

从仓库根目录运行 `npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort`，用 Ctrl+C 结束预览（本轮结束已确认 5173/4183 端口均关闭）。PowerShell 若因执行策略限制 `npm.ps1`，请使用 `npm.cmd`。

在 `frontend/` 中先构建，再运行对应的浏览器检查（测试使用临时端口，结束后自动关闭）：

```sh
npm run build -- --base /mythmap/
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-paper-interactions.mjs
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-design.mjs
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-bestiary.mjs
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-geography.mjs
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-map-frame.mjs
```

当前机器安装 Python 3.15.2，若新进程优先命中 `WindowsApps` 执行别名，可直接用 `C:\Users\48427\AppData\Local\Python\bin\python.exe`。截图和构建产物在被忽略的目录中，交接以源码和脚本为准。
