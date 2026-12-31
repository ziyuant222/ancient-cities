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

四座城的基础身体使用 [MPFB 数据目录](https://github.com/makehumancommunity/mpfb2/tree/33c2ef9af463d4e3c245026dfb5e27902584102c/src/mpfb/data)中的 `3dobjs/base.obj`、`targets` 和 `rigs/standard` 中的 `weights.game_engine.json`、`weights.default.json`。采用[该版本许可第 C 节](https://github.com/makehumancommunity/mpfb2/blob/33c2ef9af463d4e3c245026dfb5e27902584102c/LICENSE.md)标明的 CC0 1.0 美术资产。后者两份文件分别用于身体蒙皮和识别上下唇边缘。工程不包含 MPFB 或 MakeHuman 的程序代码。详见[人物构建与重现](https://github.com/ziyuant222/ancient-cities/blob/main/docs/people.md#参与人物制作)。

`faces.webp` 是四张面部贴图裁切、合并成的 1472 × 2768 图集。来源为 [MakeHuman CC0 资源包](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip)，参见[MakeHuman 许可第 C 节](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)和[开发工具说明](https://www.makehumancommunity.org/mpfb/faq/build_other_chargen.html)。要重建图集，请把该包存为 `core.zip`，装好 `unzip`、`ffmpeg` 和 `cwebp`，在仓库根目录运行 `node scripts/profiles.mjs /path/to/directory-containing-core-zip`。只用到包内 `skins` 中的 `young_asian_male`、`young_asian_female`、`old_asian_male` 和 `young_caucasian_male`。正常游览和编译直接使用已发布的图集及人物包。

上述名称仅用于定位工具输入。人物的五官、年龄、肤色、体型与职业搭配均为现代创作。衣服、首服、发式、马匹、骆驼、道具和身姿由项目代码塑造。参见[复原笔记](https://github.com/ziyuant222/ancient-cities/blob/main/docs/changan.md)及[第三方材料和代码署名](https://github.com/ziyuant222/ancient-cities/blob/main/NOTICE.md)。

## 中文对白

[台词](https://github.com/ziyuant222/ancient-cities/blob/main/scripts/cast/lines.json)由项目原创。`street.mp3` 和三段有声演示中的普通话人声为 AI 合成。按文字描述设计虚构的声线，未提供真人样本或复制原作声音。录音没有背景音乐。台词场景、用词、发音与逐字口型均供演绎。

- 语音生成使用 [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) 的[本地 MLX 8 位版](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit/tree/f90d617701d9f7f4ca499291e0b57f2b3c2fd2ee)。
- 音字对齐使用 [Qwen3 ForcedAligner](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B) 的[本地 MLX 8 位版](https://huggingface.co/mlx-community/Qwen3-ForcedAligner-0.6B-8bit/tree/0e1a68e91d815300c7c9754b2a7639378b23db15)。拼音来自 pypinyin，再校正读音和时间。两个上游模型的模型卡均标注 Apache-2.0。
- 网页按需播放站内语音包。模型、合成环境与原始 WAV 不随项目分发。音轨内有合成来源说明。修改台词或口型时请参照[制作步骤](https://github.com/ziyuant222/ancient-cities/blob/main/docs/people.md#参与人物制作)。
