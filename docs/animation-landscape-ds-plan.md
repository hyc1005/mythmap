# 动画山水场景改善计划（交付 DS）

状态更新（2026-11-12）：工作区已出现精卫、夸父、大禹动画地标的代码、配置及运行时 WebP 改动；本次交接仅确认文件存在和 diff，**未复核实现、未运行验证、未确认部署**。以下保留原实施计划供对照，部分“尚未接入”描述为计划编写时状态，继续前以当前代码为准。不要覆盖并行工作或删除其过程文件。

## 一、现状与代码入口

- 精卫填海：`frontend/src/animations/StoryAnimation.jsx`，id `03-04`；`if (bird)` 创建东海 Polygon 和西山 LineString，标签为“示意”。数据及 18 秒往返阶段在 `frontend/public/data/atlas/story-animations.json`。
- 夸父逐日：`frontend/src/animations/KuafuJourney.jsx` 独立实现，河、渭是 LineString，大泽是 Polygon，路径、阶段及固定坐标在 `frontend/public/data/atlas/kuafu-journey.json`。它不走通用 StoryAnimation；不要只改一个组件就宣称覆盖三段。
- 大禹治水：`StoryAnimation.jsx` 的 `story.kind === 'flood'`，id `05-01`；坐标与14秒阶段在 `story-animations.json`。已用 `dayu-wave-loop.webp` 网格帧画动态水效，应保留其流动和退水逻辑。
- 三者均运行在 OpenLayers 地图；当前线条是 OpenLayers 矢量要素，不一定是 SVG 文件。用可定位的图片地标改善，不修改故事文案、真实地理或动画时序。
- `frontend/src/asset-cache.js` 的 `loadImage` 已处理 `assetUrl`、缓存、超时和解码失败；项目 `MapPanel.jsx` 对夸父和通用故事分别懒加载。

## 二、素材清单与选择

文件路径均相对于仓库根，URL 仅写 public 内从 /data 开始的逻辑路径，使用现有 `assetUrl` 处理 Pages 子路径。下列是**示意候选**，画中地貌不是对故事实际地点的考证。

| 用途 | 可用素材（精确文件） | 处理及约束 |
| --- | --- | --- |
| 精卫取木石处“西山” | `frontend/public/data/atlas/myth-icons/nanshan/scene-yuanyi-v1-preview.webp`；备用 `scene-danyuan-v1-preview.webp`（同目录） | 已有发布素材，先用小图验证；画的是其他条目的艺术山水，仅借外形，标签仍为“西山木石·示意”。不可显示原素材的其他地名。 |
| 精卫目的地东海 | `frontend/public/data/atlas/myth-icons/terrain/sea-cloud.webp` | 已有透明波浪素材，可作海岸／远海图形；看实际视觉是否需要缩放裁切，不能画成已填平。注意其很宽，不能直接按原像素尺寸铺满地图。 |
| 夸父河、渭和大禹通道周边 | `frontend/public/data/atlas/myth-icons/nanshan/scene-daoguo-v1-preview.webp`，备用 `scene-danyuan-v1-preview.webp` | 两者为已有山水示意，小图优先；河、渭仍应保留两个可辨标签，不标为图片来源地；大禹水流要在底景上方可见。 |
| 夸父远处大泽 | `frontend/public/data/atlas/myth-icons/animations/generic-marsh-v1.webp` | 已转换、未接入的通用水泽；不对应任何真实湖泊。大泽始终未到达，地标不能出现在已到达路径上。接入时登记来源。 |
| 夸父弃杖化邓林 | `frontend/artwork-source/haiwai-bei/denglin-two-trees-v1.png` | 海外北经候选，非 runtime 资源；有两株示意。接入前先按现有流程导出 WebP、登记清单；按阶段渐现，不取代已有角色动作帧。 |
| 大禹动态水流 | `frontend/public/data/atlas/myth-icons/animations/dayu-wave-loop.webp` | 已有四帧资源，继续使用，不将静态水面误认为水流动画。 |

不以 `artwork-source` 当浏览器可访问目录；DS 接入候选 PNG 前，确认图形和授权、运行项目素材流程生成最小必要的 WebP，更新项目对应素材清单与验证信息。不要复制已存在的 public 图或批量生成全尺寸图。旧版、原图和其他工作区变更不得擅自删除。

### 新水泽来源

- 源文件：`frontend/artwork-source/animation-landscapes/generic-marsh-v1.png`；RGBA，1774×887，约 1.31 MiB；SHA-256 `c84816ed864249661d50ff5d17631a7d5137d2db786f2ab28c5da9024c0f360e`。
- 原件：`C:/Users/48427/.codex/generated_images/01a1c917-bba1-7aa0-b612-052ac39a9ed3/exec-3c3c78cf-4056-49d6-b982-4db7b8d86834.png`。
- 网页 WebP：`frontend/public/data/atlas/myth-icons/animations/generic-marsh-v1.webp`；逻辑 URL `/data/atlas/myth-icons/animations/generic-marsh-v1.webp`，188526 字节，1774×887，RGBA，SHA-256 `cbc31ad51ee35839dbc4bab5ee97999a386a4d91f036fd28a059665fcd33aaa4`。转换时保留 PNG，网页尚未引用。
- 工具：内置 image_gen，透明背景；生成提示词：

```text
Use case: illustration-story. Project asset for an illustrated Shanhaijing atlas.
ONE complete compact isolated mountain-and-water vignette on a genuinely transparent background,
generous clear margins.
Ancient Chinese hand-carved woodblock print: bold warm black-brown contours, flat warm ivory and
ochre, restrained muted mineral-green, visibly cut curved lines and sparse stipple.
Archaic decorative silhouette readable at 320px.
No photorealism, 3D, glow, digital gradients, text, labels, seals, compass arrows, frame or watermark.

Subject: ONE isolated broad calm freshwater marsh or pool icon for a mythic map animation, a naturally irregular oval body of still muted blue-green water, minimal ivory woodcut ripples and a few ochre stones at the outer bank, fully visible in elevated three-quarter view. Wide horizontal silhouette with transparent exterior and wide margins. Generic symbolic wetland, no claim to identify any real named lake or sea. No people, boats, houses, animals, tall mountains, trees, writing, labels, arrows, frame, paper background, glow, shadow or watermark.

Genuinely transparent alpha outside the subject: NO glow, halo, brown backdrop, paper rectangle, cast shadow or vignette. Flat carved ink areas only. Make the whole subject occupy at most 70% of the canvas width and height, all extremities complete with empty margins. No nipples or areolas on any human-like torso. No added anatomy, weapons, regalia, scenery or magic effects unless explicitly requested above. Pose, unspecified costume and fine details are artistic interpretation. Dignified archaic presence, not cute cartoon. Single illustration, not a page of alternatives.
```

## 三、实施顺序

### 阶段 A：精卫试点

1. 在现有故事数据或局部配置中定义两张地标：西山坐标以现有 `[635,215]…[696,215]` 的视觉中心为起点；东海以现有多边形约 `[900,245]` 为起点。实际锚点、比例依浏览器画面调，不改角色路线与 18 秒往返节奏。
2. 使用 `loadImage` 和 OpenLayers `Icon` / `Feature` 加载，仅在对应动画激活时创建，退出时跟随现有图层销毁；地标放在角色、木石、水波下方，文字置于可读层。水面可以与现有路径组合，不要用整图覆盖点击对象。
3. 预览小屏、桌面、缩放、跟随与手动拖图；检查西山、东海、鸟和落点不会被面板遮挡，两个往返都能看见。若图片加载失败，保留线条和文案作为兜底，播放不应因此失败。
4. 输出截图和与原画面对照，确认风格与认知后进入后两阶段。

### 阶段 B：夸父

1. 在独立 `KuafuJourney.jsx` 读取静态可选地标；以 `kuafu-journey.json` 的 `rivers=[1040,350]`、`end=[1050,580]`、`marsh=[1060,690]` 为初始参考，最终以画面为准。
2. 河、渭配山水底景并保留名称；大泽使用水泽缩略图并保持“未至”及未到达虚线路径；邓林只在 forest 阶段出现或渐现。不要把山水图当作实际行程或真实河道。
3. 控制地标相对人物的层级、透明度及相机跟随；核验饮水涟漪、力竭、倒下、弃杖成林、暂停和重播没有被遮挡或重置。

### 阶段 C：大禹

1. 在 `05-01` 局部使用现成山水底景，围绕 `origin=[500,400]` 与 `waypoints` 作视觉配置；场景随现有屏幕布局和 routeScale 一起适配，不写死只适用桌面的像素坐标。
2. 静态地形在底层，动态 waveLoop 与人物处在上层；水流须随现有通道推进并逐步退去，不能用单张静态水图遮住动态效果或让背景图随每帧重复解码。
3. 保持“局部疏导示意、不表示洪水完全退尽”的文案和剧情语义。检查与旁白、面板和地图标签重叠。

## 四、技术与性能要求

- 每段最多先使用 2—3 张去重纹理，优先现有 preview；大尺寸只在实际清晰度不足时比较使用。解码内存按宽×高×4 评估，不能只看压缩文件大小；尊重现有 32 MiB 图片缓存预算和 24 MiB 精灵缓存预算。
- 地标采用 `loadImage` 缓存并缓存 Icon/Style，异步失败可降级；避免动画每帧创建图片、画布、图层或启动请求。使用已有图层 cleanup，处理卸载竞态和切换故事。
- 保持暂停、继续、倍速、拖拽终止跟随、隐藏页面、reduced motion、跳过、关闭、错误重试和语言切换；不能改变用户已经完成的地图视图行为。
- 项目根保留当前未提交工作，勿覆盖海经候选。用户磁盘敏感：仅生成必要 WebP，先记录新增字节；不清理其他资源。新图和既有公开图需要分别追踪来源与授权。

## 五、验收与交付

1. 在 `frontend` 执行 `npm run build`、`npm run verify:assets`、`npm run verify:narrative`、`npm run verify:playback-speed`、`npm run verify:exploration`、`npm run verify:discovery`，若脚本依赖服务按其既有说明启动；报告实际运行和失败，不把未运行写成通过。
2. 真实浏览器至少桌面与窄屏各看三段的起点、经过点、目的点及结束，检查人物、场景、标签、控制面板、波纹层级；录屏或截图能够证明动作确实变化，不只检查播放状态。
3. 检查 slow network/图片缺失时降级、连续打开关闭及切换、暂停/倍速/reduced motion、GitHub Pages base 路径；评估加载耗时及网络传输、解码缓存，列出新旧资源大小。
4. 提交给用户审看前给出三段截图、逐项素材来源和新增磁盘体积；不将单独测试通过说成已经部署，不擅自发布。
