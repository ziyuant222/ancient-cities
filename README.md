# 城阙志 · Ancient Cities

[在线游城](https://ziyuant222.github.io/ancient-cities/) · [如何贡献](CONTRIBUTING.md) · [提供考据线索](https://github.com/ziyuant222/ancient-cities/issues/new/choose) · [数据规范](docs/data.md) · [下载目录](https://ziyuant222.github.io/ancient-cities/data/index.json)

一起复原中国古代城市。沿着唐长安的中轴走向含元殿，过汴京虹桥看河岸街市，去西湖边找雷峰塔，再回到北京宫城。点击地标，查阅每个判断的出处和模型中仍有疑问的部分。

| 城市与入口 | 游览线索 | 地标 | 开放数据 |
| --- | --- | ---: | --- |
| [唐长安](https://ziyuant222.github.io/ancient-cities/?city=changan) | 含元殿、朱雀大街五桥、东西两市 | 8 | [changan.json](cities/changan.json) |
| [北宋汴京](https://ziyuant222.github.io/ancient-cities/?city=bianjing) | 虹桥、州桥与汴河水门 | 8 | [bianjing.json](cities/bianjing.json) |
| [南宋临安](https://ziyuant222.github.io/ancient-cities/?city=linan) | 雷峰塔、苏堤、临安御街 | 7 | [linan.json](cities/linan.json) |
| [明清北京](https://ziyuant222.github.io/ancient-cities/?city=beijing) | 太和门、内外金水桥、钟鼓楼与外城中轴 | 11 | [beijing.json](cities/beijing.json) |

**复原边界**　首版收录 34 处地标及 45 条依据。城图压缩了距离，部分年代并置。地标记载、遗址依据和形制推演分开描述。街坊、行人、仪卫、舟船和光照等用于呈现环境，不宜用于测绘、定年或推断某一年的全城原貌。

## 怎么逛

拖动转动视角，右键或 Shift 拖动平移，滚轮和双指缩放。用城图鸟瞰或从地标册跳转到一处建筑。选择步行，用 WASD、方向键或手机摇杆移动，拖动环顾。选择导览自动依次游览。点月亮切到夜景。

## 建一座城，或修一座桥

- **有资料**　从地标点「完善地标」，改说明、补出处、点图选址或调整造型。只有纸质书线索也可以直接发 [Issue](https://github.com/ziyuant222/ancient-cities/issues/new/choose)。
- **想开一座新城**　打开「参与共建 → 共建一座新城」，填入年代、风貌与第一处有资料的地标。预览后下载提案，或前往 GitHub 提交审核。
- **想画图**　在网页选择「参与共建 → 编辑城图」。点图绘制道路、街区和水系，拖动圆点可校正位置。可从一份新城草稿继续加地标和编辑布局。
- **想写代码或批量整理数据**　参阅[贡献指南](CONTRIBUTING.md)。每城一份 JSON，新增文件自动出现在菜单和数据发布目录，不用另建网页。

## 在本地运行

需要 Node.js 22.12 以上版本和支持 WebGL 2 的浏览器。常规运行无需地图密钥、云端建模服务或数据库。

```sh
git clone https://github.com/ziyuant222/ancient-cities.git
cd ancient-cities
npm ci
npm run dev
```

打开终端提示的地址，默认为 http://127.0.0.1:5196/ 。

| 命令 | 作用 |
| --- | --- |
| `npm run check` | 检查全部城市、来源和 TypeScript 类型 |
| `npm test` | 检查导入、冲突、异常值、提案往返和四城步行路线 |
| `npm run test:browser` | 开发服务器运行时，用本机 Chrome 验证四城与编辑流程，截图保存在 `.local/browser` |
| `npm run build` | 执行检查、测试并生成可静态部署的 `dist/` 和 `dist/data/` |
| `npm run preview` | 本地预览构建产物 |

TypeScript 与 Three.js 将[城市记录](cities)变成可浏览的场景。[建筑模板](src/scene/sights.ts)与[街坊生成](src/scene/city.ts)共用种子和局部坐标。[实例化绘制](src/scene/pen.ts)批量处理梁柱、屋顶、树木和铺面。浏览器和命令行共用[数据校验与提案逻辑](src/validate.mjs)。Pull Request 触发检查，主分支通过构建后自动部署至 GitHub Pages。

## 许可

软件采用 [MIT](LICENSE)。自建城市数据采用 [CC BY 4.0](cities/README.md)，请保留署名与许可并标明修改。外部资料和第三方组件保留原有权利，详见[鸣谢与许可](NOTICE.md)。
