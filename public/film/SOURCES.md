# 地表纹理、天空与人物素材

## Poly Haven

下表中的 WebP 源自 [Poly Haven](https://polyhaven.com/) 以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 公开的素材。每个名称都链接到原始作品，参见 [Poly Haven 的许可说明](https://polyhaven.com/license)。

| 本地文件 | 作品 | 作者 | 用途 |
| --- | --- | --- | --- |
| `earth.webp`、`earthN.webp` | [Dirt Floor](https://polyhaven.com/a/dirt_floor) | eye-candy.xyz | 压土路面与夯层的颗粒、凹凸 |
| `clay.webp`、`clayN.webp` | [Clay Plaster](https://polyhaven.com/a/clay_plaster) | Amal Kumar | 抹面的小尺度颗粒 |
| `timber.webp`、`timberN.webp` | [Rough Wood](https://polyhaven.com/a/rough_wood) | Rob Tuytel | 未髹漆的木梁、摊架与桥板木纹 |
| `bark.webp`、`barkN.webp` | [Trident Maple Bark](https://polyhaven.com/a/trident_maple_bark) | Charlotte Baglioni | 树干表皮 |
| `turf.webp`、`turfN.webp` | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | 野地、山坡与林下草皮 |
| `dust.webp`、`dustN.webp` | [Dirt](https://polyhaven.com/a/dirt) | Charlotte Baglioni | 长安压实路面的松土、粉尘及色差 |
| `track.webp`、`trackN.webp` | [Grass Path 2](https://polyhaven.com/a/grass_path_2) | Rob Tuytel | 路肩混有草屑的土纹 |
| `linen.webp` | [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass、Rico Cilliers | 仅取织纹变化，供市棚、幌子及衣料使用，不能据此判断织物成分 |
| `afternoon.webp` | [Qwantani Late Afternoon (Pure Sky)](https://polyhaven.com/a/qwantani_late_afternoon_puresky) | Greg Zaal、Jarod Guest | 长安的斜阳 |
| `dusk.webp` | [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) | Greg Zaal、Jarod Guest | 汴京的暮色 |
| `overcast.webp` | [Kloofendal Overcast (Pure Sky)](https://polyhaven.com/a/kloofendal_overcast_puresky) | Greg Zaal | 临安的薄雾 |
| `sun.webp` | [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) | Greg Zaal、Jarod Guest | 北京的晴昼 |
| `moon.webp` | [Qwantani Moon Noon (Pure Sky)](https://polyhaven.com/a/qwantani_moon_noon_puresky) | Greg Zaal、Jarod Guest | 夜空 |

表中前七项从漫反射图和 OpenGL 法线图转码而来，织物只取漫反射图。文件名末尾的 N 表示线性空间法线图。材质程序按尺度重新映射纹理，用亮度、法线和少量色彩变化表达表面起伏。末五项从已映射色调的纯天空全景转码而来，用于环境光与天空背景。摄影地点和树种不代表历史场址和历史植被。

砖缝、筒板瓦、车辙、绿琉璃剪边、额枋纹样、门窗格心等由本项目代码绘制。博物馆藏品照片及古画均未作为贴图分发。
## MakeHuman

`faces.webp` 是四个面部区域组成的局部图集。`src/scene/tang/profiles.json` 只保留头部正面和一只手的网格、UV、眼部定位与简化版本。基础资产沿用 [MakeHuman 资产许可第 C 节](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)和 [CC0 资源包](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip)的 CC0 1.0 条件。可对照[项目方关于开发工具的说明](https://www.makehumancommunity.org/mpfb/faq/build_other_chargen.html)。工程不包含 MakeHuman 程序源码。

重建局部资产时，准备一个本地目录，按以下名称放入原料。游览与通常的源码构建无需此步骤。

1. [基础几何](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj)保留为 `base.obj`。
2. 从[同一版本的目标形状库](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/macrodetails)取得 `asian-male-young.target`、`asian-female-young.target`、`asian-male-old.target`、`caucasian-male-young.target`。
3. 将上面的 CC0 资源包保存成 `core.zip`。脚本只用 `skins` 内的 `young_asian_male`、`young_asian_female`、`old_asian_male` 和 `young_caucasian_male`。
4. 装好工程开发依赖和 `unzip`、`ffmpeg`、`cwebp`，在仓库根目录执行 `node scripts/profiles.mjs /path/to/input`。脚本筛选面与手、变形、简化、量化，写回几何和面部图集。原始输入文件无需分发。

人物五官、肤色、体型与身份搭配为现代创作。原始文件名只用于指明工具输入。服装、幞头、髻发、披帛、骑姿、马匹、驼队和货物由项目代码绘制。历史依据和场景推演见[长安复原笔记](https://github.com/ziyuant222/ancient-cities/blob/main/docs/changan.md)。
