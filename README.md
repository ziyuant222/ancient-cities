# 城阙志 · Ancient Cities

一起复原中国古代城市。收集可核实的史料，用开放数据和程序化建筑表达不同城市的格局。欢迎提交一处门址的考订，也欢迎建立一座新城。

| 城市 | 取景 | 已整理地标 |
| --- | --- | --- |
| [唐长安](cities/changan.json) | 大明宫、朱雀大街与东西市 | 8 |
| [北宋汴京](cities/bianjing.json) | 汴河、御街与城门 | 8 |
| [南宋临安](cities/linan.json) | 西湖、街河与皇城 | 7 |
| [明清北京](cities/beijing.json) | 宫城、坛庙与中轴 | 8 |

场景压缩了距离，不是测绘图。地标的历史依据与造型推演分别记录，其他街坊是规则生成的示意。使用 Node.js 22.12+，可用 `node scripts/check.mjs` 在本地校验数据。

软件采用 [MIT](LICENSE)，自建城市数据采用 [CC BY 4.0](cities/README.md)。引用的第三方资料不包含在内。
