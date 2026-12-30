# 署名与第三方材料

- 城阙志贡献者编写的软件使用 [MIT](LICENSE)，自建城市数据使用 [CC BY 4.0](cities/README.md)。每个地标的 `evidence` 字段收录来源标题、外链及其支持的判断。原资料的著作权及使用条件归各权利人。
- [Poly Haven](https://polyhaven.com/license) 的通用纹理与纯天空全景按 CC0 1.0 使用并转码。见[作品、作者和用途清单](public/film/SOURCES.md)。云层和材料表面的微小变化用于环境表现，手绘纹样与构件选材见[形制说明](docs/materials.md)。
- 唐长安市民面部与手部基础网格、面部肤色取自 MakeHuman 社区的 CC0 美术资产。变形参数、网格处理和来源见[人物素材清单](public/film/SOURCES.md#makehuman)。处理网格使用的 [meshoptimizer](https://github.com/zeux/meshoptimizer) 为构建工具。
- [长安实机短片](public/changan.mp4)、[四城游览演示](public/tour.mp4)和[项目截图](docs/images)直接采集自本项目的实时三维场景，使用上述自建数据和开放纹理。演示未附音乐或外部影像。
- [Three.js](https://github.com/mrdoob/three.js) 提供三维渲染和水面反射辅助代码。随站点分发的[许可](public/licenses/three.txt)为 MIT。
- [Lucide](https://github.com/lucide-icons/lucide) 提供界面图标。详见[随附许可](public/licenses/lucide.txt)。
- 标题使用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 字体子集，来源为 `@fontsource/ma-shan-zheng`，保留 [SIL Open Font License 1.1](public/licenses/ma-shan-zheng.txt)。如需补入新城字形，安装 `fonttools[woff]` 和项目依赖后运行 `sh scripts/subset-font.sh`。其余文字使用系统字体。
- 项目借鉴了 [OpenCities](https://opencities.dev/zh) 以城市为单位组织资料、程序化构建场景及社区审阅的思路。本项目独立编写场景、代码和城市记录，未打包其地图、建筑或数据。
