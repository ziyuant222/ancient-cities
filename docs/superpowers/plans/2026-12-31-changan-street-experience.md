# 长安街道体验实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复截图中的平涂地表与荒芜街景，先完成西市入口、朱雀五桥、慈恩寺周边的连贯样板，并加入许可明确、可以分别控制的背景音乐和环境音。

**Architecture:** 历史判断与展示取舍分开记录。地表仍使用同一份宏观地形和通行数据，照片材质、厘米级起伏及近地面草簇分层绘制；街头活动按目的地组织，声音按区域、昼夜、视点高度和人物对白混合。

**Tech Stack:** TypeScript、Three.js、Web Audio、Vite、Node.js 测试、Orca 浏览器实机验证。

---

## 工作边界与分工

本轮以 `69c2f66` 为修改前基准。用户已授权并行工作，规划后直接执行，无需再次确认。各组共享当前仓库，但不共享文件写权限；只由协调者提交和发布。

| 工作 | 文件所有权 | 交付 |
| --- | --- | --- |
| 历史调研 | `docs/changan-streets-research.md` | 主张、实际读过的出处、不确定性、场景修正 |
| 街道活动 | `cities/changan.json` 的路线与审慎区块调整、`src/scene/tang/capital.ts`、`src/scene/activity.ts`、`src/scene/people/crowd.ts`、新 `streetlife.ts`、`tests/streetlife.test.mjs` | 目的地附近的交通和停留，保持通道可走 |
| 地表 | `src/scene/tang/terrain.ts`、`tests/ground-surface.test.mjs` | 保留照片细节的材质、受控起伏、固定机位对照 |
| 近地面结构 | `src/scene/tang/groundCover.ts`、`tests/ground-cover.test.mjs` | 草土覆盖与材质共用判定，固定预算的近景几何 |
| 声音 | `src/scene/audio/`、`src/scene/people/voices.ts`、`src/main.ts`、必要控制 UI、`scripts/audio-*`、`public/audio/`、`tests/audio.test.mjs`、声音说明 | 原创或可再分发的 BGM、区域环境音和独立音量 |

## 历史尺度先核查，不按空旷程度猜尺寸

- [ ] 逐条核对道路宽度、裸土路面、路沟、行道树及坊门资料，标明地段和年代。
- [ ] 区分礼仪性大道、一般横街、坊内巷道、市场入口与寺院周边；禁止把所有街道变成连续临街商铺。
- [ ] 人流数字只作为展示调度，不当作历史人口估算；日常昼景与上元夜景分别处理。
- [ ] 将有依据的修正与纯展示选择分别写入研究稿；新增声音不宣称是真实唐代录音或音乐复原。

已有数据约束的复查入口：

```sh
node scripts/check.mjs
node --test tests/data.test.mjs tests/scene.test.mjs
```

预期：来源结构仍有效，原有门桥、坡道、行人和骑队路线全部可通。

## 地面从大色块改为有尺度的表面

- [x] 先截取宫前、北院、道路边缘、近地面和园地的固定机位，并保存相机与视野角度。
- [x] 为 `soilDisplacement(x,z)` 和 `closeGroundGeometry(p,cx,cz,low)` 写失败测试，确认旧版缺少这两个接口。
- [x] 去除以大尺度噪声替代草地颜色的混合；直接保留 `earth/dust/turf/track` 已有 CC0 照片的颜色与法线。
- [x] 厘米级位移幅度限制在 ±0.028 米内，最高可见地表低于站立平面；不改宏观地形、门桥高差或碰撞。
- [ ] 固定近地面网格预算，并在高空撤下；仔细检查近远切换边界、排水沟与桥头。
- [ ] 裸土／草皮覆盖由 CPU 与 GLSL 共用 `groundCoverSoil`，不用阴影 G 通道决定地面植被。
- [ ] 近地面草、枯屑最多三个实例批次、十五万可见三角；路心、水面、建筑和桥面不撒草。

约束直接写入回归：

```js
const y = soilDisplacement(x, z)
assert.ok(Math.abs(y) <= 0.028)
assert.ok(Math.abs(y - soilDisplacement(x + 0.01, z)) < 0.001)
assert.ok(geometry.index.count / 3 <= 58000)
```

验证命令：

```sh
node --test tests/ground-surface.test.mjs tests/ground-cover.test.mjs tests/road-detail.test.mjs
npx tsc --noEmit
```

## 繁华程度随目的地变化

- [ ] 统计现有路线长度与人数，定位整条大街只有稀疏均匀行人的原因。
- [ ] 先调整西市入口、五桥、慈恩寺周边的步行、过街、商旅和停留；保留路心车马通道。
- [ ] 让坊门内外有连续路线，而不只在导览镜头里有人；清静宫苑保持稀疏。
- [ ] 所有新增路线沿线采样 `Ground.height` 与 `canStep`，验证不得穿墙、涉水或跳过高差。
- [ ] 明确近景演员上限与手机降级策略，不靠无限叠加模型表现繁华。

验证命令：

```sh
node --test tests/streetlife.test.mjs tests/scene.test.mjs tests/people.test.mjs
npx tsc --noEmit
```

## 声音分层，先保证可控

- [ ] 查清素材许可。影视原声、许可不明的乐曲和禁止单独再分发的素材不进入仓库；原创音乐保存生成源码。
- [ ] 制作低存在感的日／夜循环 BGM，目标约八十至一百二十秒，避免短旋律机械重复。
- [ ] 市集、主街、林荫和水边使用不同环境层；蹄声随骑行速度，地面声随视点升高而衰减。
- [ ] 人物讲话时音乐自动降低；区域切换渐变，隐藏页面或暂停时不继续无控制发声。
- [ ] 保留明确的总开声操作，并提供音乐、环境、人声独立控制与持久偏好。
- [ ] 静音启动不下载音频；慢网和解码失败不阻塞场景。新增音频目标小于 6 MiB。
- [ ] 保留原有首句等待、字幕、空间声像、暂停、静音与切城行为。

验证命令：

```sh
node --test tests/audio.test.mjs tests/people.test.mjs
npx tsc --noEmit
```

试听验收须包含对白、区域渐变、起降和夜景；不能仅凭波形或单元测试判断音乐悦耳。

## 集成后再推广与发布

- [ ] 用同机位对照地面，不换角度或加雾掩盖问题；保存近、中、远三档截图。
- [ ] 连续骑行样板路段，检查坊门、路沟、五桥与坡道；飞鸟近屋檐时不穿模。
- [ ] 桌面与竖屏各走完整导览，检查低细节切换、帧时与切城资源。
- [ ] 真实开启声音并检查音量、循环接缝、声像、暂停和失败降级；手机窗口模拟与真机测试分开说明。
- [ ] 运行 `npm run build`、复核最终 diff 与许可、由协调者统一提交发布。
- [ ] 从公开站点核对提交版本，保留新旧截图和可试听内容，最后关闭本轮临时服务。

验收不以“测试全绿”代替画面与声音。若地面仍是一片色块、主街仍像均匀布点、BGM 仍像重复提示音，就继续修样板，不急于向全城推广。
