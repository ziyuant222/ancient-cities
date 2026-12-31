# 署名与第三方材料

- 城阙志贡献者编写的软件使用 [MIT](LICENSE)，自建城市数据使用 [CC BY 4.0](cities/README.md)。每个地标的 `evidence` 字段收录来源标题、外链及其支持的判断。原资料的著作权及使用条件归各权利人。
- [Poly Haven](https://polyhaven.com/license) 的通用纹理与纯天空全景按 CC0 1.0 使用并转码。见[作品、作者和用途清单](public/film/SOURCES.md)。云层和材料表面的微小变化用于环境表现，手绘纹样与构件选材见[形制说明](docs/materials.md)。
- 四城人物的基础人体、变形数据、权重和面部贴图来自 MakeHuman 社区的 CC0 美术资产。型号、版本与重建方式见[人物素材清单](public/film/SOURCES.md#makehuman)。
- [Boris Bikes](https://github.com/terminum-labs/boris-bikes/tree/41c265b98adc1358bde6e6a56a4b0ae064589a9b) 的部分人体读取、几何和姿态代码经修改后用于[离线制作](scripts/cast/boris/)和[实时骨骼计算](src/scene/people/boris/)，保留其 [MIT 许可](public/licenses/boris-bikes.txt)。[Bike NYC](https://bikenyc.netlify.app/credits/) 的街头互动设计提供参考。没有取用两作的人物成品或录音。
- [meshoptimizer](https://github.com/zeux/meshoptimizer) 用于简化和压缩人物网格，网页通过 Three.js 提供的解码器读取人物包。保留 [MIT 许可](public/licenses/meshoptimizer.txt)。
- [西市选瓷](public/people.mp4)、[四城人物跟拍](public/cast.mp4)、[长安实机短片](public/changan.mp4)、[四城游览演示](public/tour.mp4)和[项目截图](docs/images)采自本项目此前版本的实时三维场景，不作为本轮验收记录。三段有声演示配有原创台词和 AI 合成普通话人声，使用与游览时相同的[语音素材](public/film/SOURCES.md#中文对白)。这些旧版演示未附音乐或外部影像。
- 日间配乐 **Guzheng City** 与夜间配乐 **Ripples** 均为 **Kevin MacLeod（[incompetech.com](https://incompetech.com/)）** 的作品，依 [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) 分发。本站做了响度归一、首尾安全淡化和 MP3 转码，保留完整作品；不代表作者为本项目背书。详见[来源、录音标识与修改说明](public/audio/SOURCES.md)及[许可全文](public/audio/CC-BY-4.0.txt)。这两首不是本项目原创，不适用 CC0。
- 另外六个[环境音与蹄声](public/audio/SOURCES.md)由本项目脚本离线原创合成，无外部采样，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，署名为自愿。配乐和环境音都属于现代氛围演绎，不是唐代音乐或历史录音的复原。处理脚本使用 MIT 许可，FFmpeg/libmp3lame 仅为离线制作工具，不随站点分发。
- [Three.js](https://github.com/mrdoob/three.js) 提供三维渲染和水面反射辅助代码。随站点分发的[许可](public/licenses/three.txt)为 MIT。
- [Lucide](https://github.com/lucide-icons/lucide) 提供界面图标。详见[随附许可](public/licenses/lucide.txt)。
- 标题使用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 字体子集，来源为 `@fontsource/ma-shan-zheng`，保留 [SIL Open Font License 1.1](public/licenses/ma-shan-zheng.txt)。如需补入新城字形，安装 `fonttools[woff]` 和项目依赖后运行 `sh scripts/subset-font.sh`。其余文字使用系统字体。
- 项目借鉴了 [OpenCities](https://opencities.dev/zh) 以城市为单位组织资料、程序化构建场景及社区审阅的思路。本项目独立编写场景、代码和城市记录，未打包其地图、建筑或数据。
