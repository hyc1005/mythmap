# 前端脚本索引

网站运行代码在`src/`；此目录只放验收、预览与素材维护工具。Node验收命令从`frontend/`运行，Python生成命令从仓库根目录运行。

## 日常验收与预览

| 入口 | 职责 |
| --- | --- |
| `with-preview.mjs` | 启动独立预览，传入`ATLAS_URL`，退出时关闭并检查端口 |
| `verify-data.mjs`、`verify-cache.mjs`、`verify-publish.mjs` | 引用完整性、缓存行为和发布资源范围 |
| `verify-bestiary.mjs` | 短名、同名分组、组合筛选、原文保留、字体和双语布局 |
| `verify-reading.mjs`、`verify-resume.mjs`、`verify-reader.mjs` | 已读收藏、续读与原文阅读 |
| `verify-search.mjs`、`verify-place-search.mjs` | 全站搜索、别名、地点资料及返回状态 |
| `verify-design.mjs`、`verify-narrative.mjs` | 布局、全屏、插画、完整故事时钟与叙事 |
| `verify-animation-landscapes.mjs` | 精卫、夸父、大禹三段动画的山水地标、层级、窄屏与图片缺失/慢加载降级 |
| `verify-geography.mjs`、`verify-map-frame.mjs` | 地理证据、底图恢复与画布结构 |
| `verify-guided-tour.mjs`、`verify-onboarding.mjs`、`verify-exploration.mjs` | 游历、首次引导和探索流程 |
| `verify-blur-global.mjs`、`verify-blur-detail.mjs`、`verify-blur-main.mjs`、`verify-blur-reveal.mjs` | 全站/详情/主区文字显现、重入、阅读恢复与减少动态效果 |
| `verify-paper-interactions.mjs`（`npm run verify:paper`） | Chromium/WebKit 的纸色标签、语言宽度、折叠/键盘/快速反向及全文 1.2 秒显现；当前为本地入口，尚未加入 Actions 矩阵 |
| `verify-nanshan.mjs`、`verify-xishan.mjs`／`verify-xishan-complete.mjs`、`verify-beishan.mjs`、`verify-dongshan.mjs`、`verify-zhongshan.mjs` | 各山经的内容与交互回归 |
| `verify-repairs.mjs`、`verify-discovery.mjs`、`verify-ux.mjs`、`verify-playback-speed.mjs` | 修复项、发现入口、操作与播放倍率 |
| `mock-tianditu.mjs` | 浏览器测试的模拟瓦片助手；不是线上底图 |
| `publish-files.mjs` | Vite发布资源清单助手；不是独立验收命令 |

```bash
npm run build -- --base /mythmap/
node scripts/with-preview.mjs --base /mythmap/ -- node scripts/verify-bestiary.mjs
```

一般浏览器脚本使用`ATLAS_BROWSERS=chromium,webkit`；少数历史脚本仅支持Chromium，具体以脚本和Actions矩阵为准。QA保存在被Git忽略的`output/qa/`。

`verify-locale.mjs` 默认逐条检查全部独立记载；设置 `ATLAS_LOCALE_SCOPE=ui` 时仅省去逐条抽屉遍历，保留四尺寸、章节、语言持久化、筛选与故事播放器检查。该界面模式不替代上传前的完整内容验收。

## 素材工具：assets/

- `prepare-nanshan-artwork.py`：导出各山经已审核插画；使用`--chapter`选择篇目。
- `prepare-refined-artwork.py`：从保留原图生成精修插画与地图小图标。`--only <名字>` 只重建指定条目；`generation.json` 的 `variants` 决定输出变体，`source_frame` 中的变体保留原图比例并加透明边（其余用方图），`source` 可让条目复用另一份原图文件。
- `prepare-animation-landscapes.py`：从 `artwork-source/animation-landscapes/generation.json` 导出动画底景运行时 WebP；`--check` 只核对既有文件与记录，不重写。
- `optimize-assets.py`：生成优化图像及对应清单。

例如：`python frontend/scripts/assets/prepare-nanshan-artwork.py --chapter zhongshan`。原图和提示词位于`frontend/artwork-source/`，不作为临时缓存删除。

## 字体工具：fonts/

- `subset-title-font.py`、`subset-rare-font.py`：标题与罕字基础子集。
- `supplement-title-font.py`、`supplement-beishan-extb.py`：北山经补字。
- `supplement-dongshan-fonts.py`、`supplement-zhongshan-fonts.py`：东山经、中山经补字。
- `supplement-bestiary-font.py`：从短名、限定信息与界面字串检查并补足异兽谱字形。

例如：`python frontend/scripts/fonts/supplement-bestiary-font.py`。这些维护工具可能下载授权字体；常规网站构建直接使用仓库中的字体，不执行生成工具。授权文件随字体保存在`frontend/public/fonts/`。

## 本地诊断

临时探针与中间结果放`output/diagnostics/`；不进入Git，也不参与网站构建。2026-10-28的结构整理仅移动保留原文件，没有删除诊断记录。

西山入口会按当前内容状态导入`verify-xishan-complete.mjs`，两个文件均需保留。旧Natural Earth生成链仍为历史记录；新的`data/build_geography_basemap.py`独立固定v5.1.2来源。当前地理验收读取真实本地矢量，并注入失败、错误数据及慢加载，检查无外部地图请求。
