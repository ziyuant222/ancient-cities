# 数据规范

每个时段的城市占用一个 UTF-8 文件。`cities/<id>.json` 的名字与记录的 `id` 一致。`npm run check` 和网页预览共用[校验器](../src/validate.mjs)。[类型](../src/types.ts)、[生成参数](../src/catalog.mjs)与[完整样例](../cities/linan.json)可直接查阅。

## 坐标约定

平面为 `[X,Z]`，向东 X 增大，向南 Z 增大，Y 是竖直高度。原点取场景平面的中心。坐标没有配准经纬度或现代路网。

| 城图 | 地标中心 | 布局折点与分区边界 | 单位与说明 |
| --- | --- | --- | --- |
| 汴京、临安、北京与新建城市 | ±478 | ±550 | 省略 `extent`。场景压缩了距离。 |
| 唐长安 | ±5778 | ±5850 | `"extent": 5800` 是可游览范围的半宽。一个单位为一米。零点在南北中轴线上，朱雀门位于 `[0, 431.7]`，明德门位于 `[0, 5451.7]`。 |

目前仅 `id=changan`、`theme=tang` 启用大范围城图和配套地形。详见[长安的尺度和推演边界](changan.md)。旧版长安的小图坐标不能直接复用，建议按地标 ID 对照，重新核对位置、观察距离和道路宽度。

## 城市对象

| 字段 | 内容 |
| --- | --- |
| `id` | 以小写英文字母开头的稳定短名，允许小写字母、数字、单个连接号，最长 42 字符。推荐使用朝代和地名区分时期。`index`、`evidence` 和 `manifest` 为发布目录保留。 |
| `name`、`era`、`period` | 城市名、朝代简称、年代或取景范围。涉及多个年代时显式写出。 |
| `summary`、`intro` | 首页短句和城志说明，分别不超过 64、600 字。 |
| `theme` | `tang` 里坊城郭、`song` 汴水市街、`lake` 江南湖山、`capital` 宫城中轴。参数控制色调及默认布局，不提供史实依据。 |
| `seed` | 0 到 2147483647 之间的整数。控制生成细节。 |
| `home` | `[焦点X,焦点Z,焦点高度,距离,环绕角,仰角]`，角度制。环绕角 0 表示镜头位于焦点南侧，90 位于东侧。 |
| `walk` | 步行和骑马共用的 `[起点X,起点Z,方向角]`，0 朝北，正角向西转。起点应放在可通行的位置。 |
| `sites` | 1 至 80 处有据可查的地标。数组顺序就是导览顺序。 |
| `plan` | 可省略。省略时用 `starterPlan(theme)` 作为示意底图。提供时需包含 `ways`、`zones`、`lakes` 三个数组。 |

## 地标对象

| 字段 | 内容 |
| --- | --- |
| `id`、`name` | 城内唯一稳定 ID、中文名称。外链格式为 `?city=linan&site=leifeng`。 |
| `at`、`kind` | 中心点和建筑类型。 |
| `text`、`uncertain` | 地标说明与推演范围。每项都必填，分别不超过 480、360 字。 |
| `evidence` | 1 至 10 条依据。每条包括 `basis`（考古、文献、研究、遗存之一）、`claim`（具体支持的判断）、`title`（题名和出处）、`url`（HTTPS 链接）。 |
| `size`、`angle` | 可选。缩放 0.3 到 2，默认 1。绕 Y 轴旋转角度，0 朝南，90 朝东。 |
| `levels`、`bays` | 可选。适用模板的层数或檐数、开间数，整数。请逐处核对实际依据和模板用途。 |
| `passages` | 城门模板 `gate` 的门道数，1 至 7 的整数，未指定时用 3 示意。与门楼面阔 `bays` 分开，例如汴京宣德门采用七开间、五门道。 |
| `roof` | 可选。屋面材料 `material` 和对应依据序号 `evidence`。见下文。 |
| `approach` | 可选。步行与骑马的相对起点 `[向右偏移,向前偏移,仰角]`。前方为建筑朝向，默认南，偏移随建筑一同旋转缩放。 |
| `view` | 可选，详情和导览用的相机，格式同 `home`。 |

```text
palace    宫殿与双阙     hall       大殿          gate       城门
tower     楼阁           pagoda    木檐塔        brick      方形砖塔
iron      八角砖塔       temple    寺院          circle     圆形坛殿
garden    园林           market    市集          pavilion   水榭
five      五桥           seven     七桥          courtgate  殿式宫门
stone     平桥           bow       木拱桥
street    街巷           watergate 水门          causeway   堤桥
```

同一处遗址可有多条相互补充的依据。请分别注明它们在支持什么。如果材料只能支持地点存在，就把尺寸、柱网、颜色、朝向等具体假设置于推演部分。书目、链接和自动校验均不能替代人工复核。

## 屋面材料和依据

[含元殿](../cities/changan.json)用 `"roof": {"material":"greyGreen","evidence":4}` 表达灰黑瓦配绿琉璃剪边。`roof.evidence` 是**本地标** `evidence` 数组中从 **1** 开始的序号，调整顺序后要一并核对。引用须能支持对应时代及构件的用材。自动检查可以发现越界的序号，判断依据是否恰当仍需人工阅读。

- `grey` 为灰陶瓦，`greyGreen` 为灰黑瓦配绿琉璃剪边，`blackGreen` 为黑琉璃瓦配绿琉璃剪边。`yellow`、`blue`、`green` 分别为黄、蓝、绿琉璃瓦。
- [允许指定用材的模板](../src/catalog.mjs)见 `canCover`。桥、街道、砖塔等不可设置该字段。未考定时省略 `roof`，有瓦屋面的模板默认以灰瓦示意。
- 要新增一种用材，请先说明出处、地域和时代，参看[复原用材与形制](materials.md)。同一种建筑里的主殿、附属建筑和普通街坊应分别考虑。

## 布局

- `ways` 为折线数组。每条含 `kind`、`width` 和按顺序排列的 `points`。线型有 `road`、`avenue`、`river`、`wall`、`moat`、`causeway`。闭合城墙需要重复首点，避免连续重复点。
- `zones` 为分区数组。每项含 `kind` 和 `rect`，后者为 `[西北角X,西北角Z,宽,深]`。可选 `ward`、`house`、`bazaar`、`forest`、`court`、`park`、`garden`、`plaza`。生成器给道路、水体和地标预留空间。
- `lakes` 是多个多边形的数组，每个多边形至少三个点，自动闭合。请避免自交。
- `routes` 为可选的活动路线。每项含 `kind`、起终点 `from` 与 `to`、数量 `count`。可选 `walk` 行人、`attendants` 仪卫、`skiff` 篷船、`sail` 帆船。示例 `{"kind":"walk","from":[370,72],"to":[370,176],"count":13}`。行人和船只会在两端转弯折返。请为船体、转弯和桥下净高留足空间。在根目录运行 `npm test` 可检查四城行走高度、路线障碍和船体岸线。普通场景至多 64 条路线、合计 360 个活动对象。长安米制场景至多 96 条、合计 1440 个。另有渲染器根据街道和摊位生成的骑队、驼队与摊主。活动属于艺术演绎。
- 平面图用于定位，地标矩形表示模型预留空间。修改河道或城墙后，需实地在三维视图核对桥面、门洞、步行起点与镜头。

## 提案与只读数据

网页提案版本 `version: 1` 使用 `action`、`cityId` 和 `reason`。`new` 携带完整的 `city`，`add` 和 `edit` 携带完整的 `site`，`edit` 还需原记录的 `previous` 版本提示。`layout` 只修改地图，`previous` 对应 `planOf(city)` 的版本，`edits` 中每项包含 `layer`、`index` 和 `value`。图层只能是 `ways`、`zones`、`lakes`、`routes`。操作按顺序发生，索引从 0 起，等于当前长度表示追加，`value` 为 `null` 表示移除。其余索引用完整的新要素替换。修改历史布局需另附 `source`，格式与地标中单条依据相同，审核通过的来源保留在 `plan.evidence` 中。仅调整活动路线可省略出处。`previous` 用于发现并发修订，不用于身份认证。详见[维护者流程](../CONTRIBUTING.md)。

站点提供[数据目录](https://ziyuant222.github.io/ancient-cities/data/index.json)。相对路径 `path` 是对应的城市文件。可以在静态站点之外独立读取。

```js
const index = new URL('https://ziyuant222.github.io/ancient-cities/data/index.json')
const entries = await (await fetch(index)).json()
const link = new URL(entries.find(c => c.id === 'changan').path, index)
const city = await (await fetch(link)).json()
console.table(city.sites.map(s => ({ 地标: s.name, 依据: s.evidence.length })))
```

每次 Pages 部署都会生成[版本清单](https://ziyuant222.github.io/ancient-cities/data/manifest.json)。`schemaVersion` 标识数据约定，`version` 对应项目版本，`revision` 是生成该站点的 Git 提交。缺少 CI 变量时本地构建的提交字段为 `null`。需要固定版本时请按 `revision` 查询该提交下的 `cities/`。

[依据表 JSON](https://ziyuant222.github.io/ancient-cities/data/evidence.json)与 [CSV](https://ziyuant222.github.io/ancient-cities/data/evidence.csv) 按每条依据一行展开。重复 URL 可能支持多条不同判断。CSV 采用 UTF-8 BOM，并对可能被表格软件当作公式的字符串增加前缀。原始文本请以 JSON 为准。

使用数据时请按 [CC BY 4.0](../cities/README.md) 署名，说明修改内容。
