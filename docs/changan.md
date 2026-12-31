# 从西市到龙首原 · 长安复原笔记

[进入西市](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=horse)　[23 镜实时游览](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema)　[全城鸟瞰](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=overview)　[82 秒实机短片](https://ziyuant222.github.io/ancient-cities/changan.mp4)　[逐条查证](https://ziyuant222.github.io/ancient-cities/?city=changan&view=evidence)

从西市南边骑马向北，左边是煮茶的釜，右边有胡饼和卸货的骆驼。路面上留着两条浅辙。走到东北十字街，能看到驼队横穿街口。再按 **F** 飞过坊墙，朱雀大街的宽度和坊的尺度才显出来。

[![西市东北十字街](images/changan-market.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=market)

下方「本轮样板」为本轮实机截图；其余旧截图、前后对照图和链接短片保留此前版本的记录。在线体验取决于最近一次部署；未发布的改动请在本地查看。

本版以八世纪长安为主。17 处地标及布局共记录 95 条判断，详见[长安数据](../cities/changan.json)中的 `sites[].evidence`、`sites[].uncertain` 和 `plan.evidence`。遗址的尺度、不同年代的文献、后世重修的建筑和为游览增加的生活细节需要分别看待。举例说，五桥的桥基可以测量，今天能看见的木栏却是推演。曲江荷花、斜阳和上元节夜属于不同季节与时刻的取景。

本轮的[街道与坊市核对](changan-streets-research.md)另列道路口径、坊门制度、市场时制和慈恩寺附近的用地。研究稿中的修正建议不等于已实现功能，尤其不能据此认定已按历史时制模拟开闭市与坊门。普通大街保留夯土材质；繁忙程度随目的地变化，不把礼仪大道、住宅坊和市场画成同一种商业街。

## 本轮样板

慈恩寺东侧普通街道保留 62 米路面，将缺乏依据的额外退让还给相邻坊区。78 米的坊墙间隔包含两侧过渡带，是模型组织方式，不是新的遗址实测数字。

![慈恩寺东侧街道与来往人群](images/changan-street-renewal.jpg)

| 慈恩寺南门的出入与等候                                 | 西市东门的商旅                                             |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| ![寺门前的来往行人](images/changan-temple-arrival.jpg) | ![西市入口的行旅与街面](images/changan-market-arrival.jpg) |

本轮正式构建与 106 项自动测试通过。桌面和手机竖屏窗口各检查了 23 个镜头，并复测开声、静音、夜景、骑行、起降与两轮切城。手机部分为浏览器窗口模拟；声音的播放与信号验证不等于人耳听感评价。

## 电影美术给了哪些线索

- [《长安十二时辰》美术指导杨志家访谈上篇](https://k.sina.cn/article_3914163006_e94d633e02000jo94.html)与[下篇](https://cinehello.com/stream/112955)谈到实景、壁画、建筑和用色。模型把颜色分配到构件上。日晒的朱褐木柱、暗灰瓦、灰白墙面占大面积，绢帛和摊幌承担醒目的色彩。铺子前沿的布篷、案几、陶碗、人物、车辙和远处的屋檐依次遮挡，骑行时会出现不同的视差。
- [《妖猫传》美术主创访谈](https://cinehello.com/stream/immerse/148572)提供了关于空间、光色和装饰层次的比较。这里将灯火集中在铺面、幌子和檐下，保留未照亮的坊墙和街面。夜景按节庆想象处理，长安有市时与夜禁，参见[故宫博物院上元风俗资料（PDF 第 8 页）](https://www.dpm.org.cn/Uploads/File/2019/11/30/u5de21dd5775cf.pdf#page=8)。
- 影视作品仅用来研究取景、层次和色彩。建筑尺寸回到遗址、研究和文献核对。画面全部由项目实时生成，未分发剧照、角色造型、场景资产或影视原声。

## 地图的尺子

[![从正上方核对外郭尺寸](images/changan-outline.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=overview)

从全城鸟瞰进入，南墙下方与东墙右边分别标示东西、南北长度。刻度按地面一公里的间距投影，城墙退到画面外时相应标线收起。按 **I** 显示地标，滚轮拉近可看坊墙和水渠。

旧版用约 780 × 631 个场景单位容纳外郭。新版一个场景单位相当于一米，X 向东，Z 向南。下面的数可以在[城市 JSON](../cities/changan.json)中用坐标相减复核。场景没有配准现代经纬度。

| 观察对象       | 场景取值                       | 依据和边界                                                                                                                                                                                                                                        |
| -------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 外郭           | 东西 9,721 米，南北 8,651.7 米 | [新华社关于唐长安城的报道](https://www.xinhuanet.com/politics/2016-01/12/c_128620368.htm)给出约数。模型保留布置街道所需的小数，测量精度不因此提高。                                                                                               |
| 朱雀门至明德门 | 5,020 米                       | 由 Z = 431.7 到 5,451.7。两沟间路面取 127 米，连同路沟、路肩的街宽有别的口径，参见[发掘报道](https://finance.sina.com.cn/jjxw/2023-02-25/doc-imyhwhwx1585047.shtml)和[大街尺度说明](https://i.ifeng.com/c/8NbyjwjSa8B)。                          |
| 朱雀门至五桥   | 约 1,208 米                    | [桥址介绍](https://www.peopleapp.com/rmharticle/30005523611)支持一千二百余米的量级。中桥与侧桥分开设置木柱、石础和砖桥台，桥面的曲率和栏杆有推演。                                                                                                |
| 丹凤门至含元殿 | 610 米                         | 中心线均在 X = 2,110。丹凤门墩台取 74.5 × 33 米。含元殿南约 130 米的水渠与三处桥址另建，见[何岁利《唐大明宫考古新成果与宫城建筑布局》（PDF 第 5 至 7 页）](https://img.dpm.org.cn/Uploads/file/2025/07/17/1752722606mrRKbMRSX218986.pdf#page=5)。 |
| 西市           | 东西约 927 米，南北约 1,031 米 | [陕西历史博物馆资料](https://www.sxhm.com/info/industry/detail/13160.html)和[考古丝绸之路资料](https://www.archaeologysr.net/2024-09/30/content_10849806.html)用于复核井字街道。东北十字街路宽取 16 米。东市以相近尺度推演。                      |

从[太极宫与龙首原研究](https://www.cssn.cn/lsx/lsx_kgx/202210/t20221024_5552697.shtml)提取宫城与地势的关系。城内以连续高度场表现原坡，北部接禁苑与平原，城南远景取秦岭方向。坡度、河道、田畴和山脊为合成地貌，不能充当唐代实测高程。朝南飞出城墙时，远山只构成天际线，可游览范围是中心两侧各 5,800 米。

[![朱雀大街和坊墙](images/changan-axis.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=avenue)

## 从坊墙到宫门

从空中看，坊墙把宅院分成大片街坊，越过坊墙才能看到院落里更细的巷道。坊的开门方向、尺度差异、十字街和分区参考[游学华《唐代长安城建筑规模与设计规划初探》](https://www.cuhk.edu.hk/ics/journal/articles/v26p111.pdf#page=25)。城内各坊的宅第、空地和树木按规则生成，有些街坊只有近似轮廓。南面远山的方位参考[西安自然地理](https://www.xa.gov.cn/sq/csgk/zrdl/1.html)。

普通坊屋现在分别使用低矮住屋、五间正房和作坊模板，再组合成紧凑院、偏院、作坊院或双进院。院门留出通道，厢房低于正房，侧窗、墙裙和门框在近中景保留。每座宅院按自己的坐标生成，修改邻居不会重新排列它的房屋。这些组合用于改善重复造型，不能据此认定某一坊实际存在这样的宅第。

| 西南普通坊 · 修改前                             | 同机位 · 修改后                                           |
| ----------------------------------------------- | --------------------------------------------------------- |
| ![旧版重复宅院](images/changan-ward-before.jpg) | ![偏置院门与不同宅屋组合](images/changan-ward-detail.jpg) |

含元殿从两侧龙尾道登台。柱网、出檐、铺作、板门、直棂和瓦垄分开建造。柱和石础的比例参考[大明宫研究](https://www.aisixiang.com/data/98143.html)，木门和直棂旁参[佛光寺东大殿资料](https://www.edb.gov.hk/attachment/sc/curriculum-development/kla/pshe/references-and-resources/ethics-and-religious-studies/Nan_Lian_Garden/3iii_sc.pdf#page=2)。同朝不同地点的木构只能提供比较。黑灰瓦、绿琉璃剪边、方形泡钉、鸱尾和莲花瓦当的依据与局限逐项列在[构件说明](materials.md#唐长安)。

含元殿以北的两进殿群补上了侧廊、门廊和低附属房，让院落之间的关系更清楚；丹凤门至含元殿的六百一十米前庭仍保持开阔。北院新增构件的尺寸和布局属于推演，不作为宣政殿、紫宸殿的测绘复原。

| 含元殿北侧 · 修改前                                   | 同机位 · 修改后                                         |
| ----------------------------------------------------- | ------------------------------------------------------- |
| ![旧版北侧孤立殿屋](images/changan-courts-before.jpg) | ![连接北侧殿群的廊庑](images/changan-courts-detail.jpg) |

| [丹凤门脊端](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=chiwei) | [太液池水榭的瓦当](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=lotustile) |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![鸱尾近景](images/changan-chiwei.jpg)                                                          | ![檐口莲花瓦当](images/changan-tile.jpg)                                                                 |

## 西市街面的尺度

西市的井字街留出车马走的中段。路两边有沟、铺面和临街货案。东北十字街的车辙间距参考[陕西历史博物馆所载发掘信息](https://www.sxhm.com/info/industry/detail/13160.html)，约 1.3 米。排水沟取较早的木构做法，[后期石板盖沟资料](https://www.chinaqw.com/zhwh/kgfj/200611/29/53267.shtml)用于对比。沟盖分段、车辙深浅和磨损轨迹是造型选择。

道路材质沿同一份道路数据区分夯实路心和松土路肩，路口先画各条路的边缘，再画路心，避免出现横向色带。零散小石只用于路肩近景，避开水面、路口和地标入口；它们不是新铺设的石路，也不改变骑行碰撞。

行道树使用三套固定枝冠模板，近、中、远景共用叶簇的位置。叶纹的透明边缘同时用于绘制和投影，远处按纹理缩小后的覆盖率保留树冠；六百五十米外省去枝干几何。含元殿前的松树另用分层针叶簇，仍保留原种植位置。树形、种植密度与季节设色均属环境演绎。

地表现在保留已有 CC0 照片的土粒、草叶和枯屑颜色，近处叠加受控的厘米级起伏。草簇根部取实际三角面高度；路心和门洞的裸土数据在墙、树与投影绘制后重新保护，避免阴影把道路误画成草地。普通宅院以使用过的土地为主，园地另保留植被。这些表面细节是造型选择，不代表历史实测高程或覆盖率。

重做后，普通坊内采用相连的住宅地块和服务巷，扩大屋顶覆盖，保留寺院和园地的开敞部分；普通宽街补上避开路口与坊门的行道树及浅土路缘。路面区分压实路心、松土路肩和不连续车辙，远景也能辨认材料层次。新布局仍属类型推演，不对应某座出土宅院的地籍。建筑实例增加了，不能把绘制批次接近原值当成没有性能成本。

下图采用相同机位、视角和画幅，对比此前 `c513dc1` 与本轮重做。人物和树影并非同一时刻，不用于逐像素性能比较。

| 此前版本                                                       | 本轮重做                                                                |
| -------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![此前：孤立宅院和大面积裸地](images/changan-retry-before.jpg) | ![重做：相连坊内宅院、行道树和路面层次](images/changan-retry-after.jpg) |

西市入口、五桥与慈恩寺周边增加了结伴来往、过街和门口停留。部分普通街道两侧过大的模型空档回到相邻坊区，保留道路中心线和已记录的路宽；调整后的坊墙位置仍属推演。两门坊与四门坊继续分开，南部空地也没有为了显得热闹而全部填成住宅。

按 **B** 可开启配乐和环境音，三层音量可独立调整。配乐使用 Kevin MacLeod 的《Guzheng City》和《Ripples》，依 CC BY 4.0 分发；昼夜切换先停上一首再淡入下一首，人物开口时配乐降低。微风之外，只保留一种当前位置的主要环境声。声音的来源、许可和复原边界见[声音设计](soundscape.md)。

市场内可见帛匹、货架、陶瓷器、饼食、茶釜、手推车和驮货。茶炉和器具旁参[中国国家博物馆的茶具资料](https://www.chnmuseum.cn/zp/zpml/201812/t20181218_26045.shtml)与[故宫博物院关于唐代茶器的研究](https://www.dpm.org.cn/Uploads/File/2021/07/23/u60fa9714c2a13.pdf)。器物的复原与铺位的确认是两个问题。招幌用字、店铺位置、货品组合和煮茶动作均属演绎。

双峰驼背上有鞍垫、驮囊、成卷货物和壶，形制参照故宫博物院的[驮物骆驼](https://www.dpm.org.cn/collection/sculpture/229963.html)与[骆驼造型资料](https://www.dpm.org.cn/collection/sculpture/234681.html)。迈步参考[双峰驼的行走方式](https://www.eindhovenzoo.nl/en/animals/bactrian-camel)。驼队往返的时刻、驭者和装载量为游览编排。

## 人怎么穿，马怎么走

| [西市 · 选瓷](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=shawl) | [朱雀大街 · 骑队](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=horses) |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![近处可见眉钿、髻发和披帛](images/changan-shawl.jpg)                                           | ![朱雀大街的马匹与骑者](images/changan-horses.jpg)                                                   |

- 男装取圆领袍、幞头、窄袖、翻领和靴等不同组合，参考[唐代人物衣装资料](https://www.thepaper.cn/newsDetail_forward_14883743)与[有关胡服的讨论](https://m.thepaper.cn/newsDetail_forward_3837951)。路人的身份、衣色和面貌没有逐一对应到历史人物。
- 女装取高腰长裙、短衣、高髻与披帛，参考[国家博物馆唐代女俑](https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252272.shtml)、[故宫博物院藏俑](https://www.dpm.org.cn/collection/sculpture/233405.html)及[旅顺博物馆的花钿资料](https://lvshunmuseum.cn/mobile/service_Detail.aspx?ID=69)。披帛搭在肘部，活动时帛端继续下垂。织纹、衣料褶皱和个体配色是创作。
- 骑姿和马具参看[陕西历史博物馆](https://www.sxhm.com/detail/515.html)、[故宫博物院](https://www.dpm.org.cn/collection/sculpture/228314.html)及[维多利亚国家美术馆藏品](https://www.ngv.vic.gov.au/explore/collection/work/54187/)。近处的马体采用连续曲面，肢体分关节运动，鞍上骑者随步态起伏。常步的落蹄顺序和速度参考[步态研究](https://www.mdpi.com/2076-2615/13/16/2557)和[速度资料](https://pubmed.ncbi.nlm.nih.gov/7574149/)。游戏速度、骑队走哪座桥和进入宫殿的自由度不代表唐代通行制度。
- [四城人物](people.md)从有明确开放许可的全身网格出发。头颈、双手和衣袖随同一具骨架活动。捧盏时手指和手腕跟着盏走，交谈时视线在物件和对方脸上停留。源数据和署名见[素材清单](../public/film/SOURCES.md)。近处可看见眨眼、口型和手指，远处优先保持轮廓和动作。

[听西市瓷摊的一问一答](https://ziyuant222.github.io/ancient-cities/people.mp4)　实时游览时按 **B** 或点喇叭开启街巷人声。默认静音并显示字幕。对白为现代创作，普通话人声由 AI 合成。

## 安福门外的一夜

[![上元灯轮与安福门](images/changan-lights.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=anfu)

[万晋的研究](https://www.sinoss.net/uploadfile/2013/0320/20130320110316595.pdf#page=12)将安福门放在皇城西墙的北段，讨论了门外大街作为广场的用法。先天二年（713）上元节的记载给了我们灯轮、观灯和踏歌几个线索。关于哪一夜、哪一扇门，笔记和研究有辨析，画面采用安福门一说。

[梁志贤对唐代上元节名物的梳理](https://clajc.ouc.edu.cn/ctwhyjzx/2020/1013/c16720a301921/page.htm)引述张鷟对二十丈灯轮的描写，也列举敦煌灯楼和灯树图像。参照[国家博物馆的唐尺资料](https://www.chnmuseum.cn/zp/zpml/201812/t20181218_25629.shtml)，按每尺约三十厘米换算，得到六十米的量级。高度和灯数有夸饰的可能。这里把灯轮设计成九层带锦帛的木架，分别表现油盏、莲灯和近人的多枝灯。文献中的“五万盏”没有按字面建模。白天还能看到架子，入夜后灯花点亮，人群聚集。[骑马进入灯会](https://ziyuant222.github.io/ancient-cities/?city=changan&site=anfu&mode=horse&light=night)后可以穿过安福门。切换坐骑会保留昼夜与出发地，分享链接将从该地标的推荐机位出发，途中位置不写入链接。

[![灯下的舞队](images/changan-dance.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=dance)

## 镜头索引

[短片](https://ziyuant222.github.io/ancient-cities/changan.mp4)前九秒保留飞鸟视角、切换骑马和西市穿行的操作画面。下表时间向下取整到秒。点击镜头名称可从该处开始实时游览，实时版停留时间较长，便于停下观察。按 **C** 退出，按 **F** 切到自由游览，按 **M** 选其他地标。浏览器启用减少动态效果时可用前后按钮逐镜查看。

| 短片时间 | 进入实时场景                                                                                              | 看点                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 0:09     | [西市 · 十字街](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=market)        | 俯看西市东北街口。两横两纵的市街把市区分成九个街区。                                     |
| 0:12     | [西市 · 风炉煮茶](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=tea)         | 釜下燃火，沸水起雾。茶具参考唐代器物，铺面和交易情景为推演。                             |
| 0:17     | [西市 · 绢帛](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=wares)           | 斜阳照进檐下的布肆。麻布幌子、绢匹与陶罐分开上色，店址为设想。                           |
| 0:19     | [西市 · 选瓷](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=shawl)           | 客人捧起青釉盏，问身旁的老者能否配成一对。髻上簪花，额前花钿取意于唐代彩绘女俑。         |
| 0:26     | [西市 · 驮囊](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=camel)           | 驼背两侧分悬货囊与水壶。驮具轮廓取意于唐代三彩骆驼俑。                                   |
| 0:28     | [西市 · 商旅](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=street)          | 驼队沿十六米宽的土路穿过街口。留意行人的圆领袍、翻领窄袖与披帛。                         |
| 0:32     | [朱雀街 · 五桥](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=span)          | 一渠横穿大街，桥面分五路。木柱、石础和桥台有迹可循，栏杆式样为推演。                     |
| 0:35     | [朱雀街 · 过桥](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=horses)        | 沿东侧木桥跟随骑手。幞头、长靴与鞍鞯取意于唐代骑马俑。                                   |
| 0:38     | [朱雀街 · 中轴](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=avenue)        | 从朱雀门向南望，远处是终南山。到明德门，大街长约五公里，两沟之间的路面宽约一百二十七米。 |
| 0:41     | [慈恩寺 · 雁塔](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=daci)          | 俯瞰晋昌坊内的寺院。塔身采用七层意象，院落只示意大致关系。                               |
| 0:44     | [慈恩寺 · 石楣](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=tablet)        | 塔下南门两侧立碑。砖券与门楣保留了深度，碑文留空，券门与塔身外观为推演。                 |
| 0:46     | [大明宫 · 丹凤门](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=gate)        | 五条门道依次排开。远望门楼时，也能看见两侧连续的夯土宫墙。                               |
| 0:48     | [丹凤门 · 鸱尾](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=chiwei)        | 从城楼脊端向南望长街与终南山。门址出土过鸱尾残片，这里的卷尾和背部短棱取意于馆藏唐鸱尾。 |
| 0:51     | [大明宫 · 含元殿](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=hanyuan)     | 沿殿南御道抬头，殿阁立在龙首原高处。台基、坡道与殿身依次展开。                           |
| 0:54     | [含元殿 · 前檐](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=threshold)     | 柱下方础约一米四宽。门窗参考唐代木构实例，铺首、钉列与地砖位置为推演。                   |
| 0:56     | [龙首原 · 南望](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=longshou)      | 越过含元殿，御道、水渠、三桥和丹凤门依次铺开。两座建筑的中轴相合，相距约六百一十米。     |
| 0:59     | [太液池 · 水廊](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=corridor)      | 柱列投下长影。水中石础提供廊桥线索，柱高、色彩与屋盖为推演。                             |
| 1:02     | [太液池 · 临水](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=pavilion)      | 从池面回望廊亭。水面映出屋脊、勾栏和柱列，倒影随视线移动。                               |
| 1:04     | [太液池 · 莲花瓦当](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=lotustile) | 水榭筒瓦末端压出莲花和珠圈。遗址曾出土莲花瓦当，直径和纹样参考另一件唐代藏品。           |
| 1:07     | [曲江 · 荷岸](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=lotus)           | 城东南的水岸，垂柳与荷叶挡住近处的水面。岸线、花期与植被为意象。                         |
| 1:10     | [安福门 · 踏歌](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=dance)         | 先天二年上元节，张鷟记下安福门外灯下踏歌的情景。此处取联袖、踏节之意，舞步与队形为创作。 |
| 1:13     | [安福门 · 灯轮](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=anfu)          | 远处是皇城西门，近处是复层灯架。高二十丈见于笔记，数值可能夸饰，层数与锦帛装饰经过推演。 |
| 1:17     | [西市 · 节夜想象](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=dusk)        | 借上元放夜设想一段灯市。唐代有市时与夜禁，不能据此推断西市夜夜通宵。                     |

## 怎样复查和修改

在[史料城图](https://ziyuant222.github.io/ancient-cities/?city=changan&view=evidence)选一个地标，可按依据类别读原文、核对说明、提出修订，也可以[新建一座城](https://ziyuant222.github.io/ancient-cities/?contribute=new)。补充新材料时请指出它对应的建筑、位置、年代和具体构件。没有直接证据的用色和结构可以写进推演说明。参见[贡献指南](../CONTRIBUTING.md)与[数据字段](data.md)。

[![从龙首原上回望城中](images/changan-palace.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=longshou)

长安的道路、区块与活动路线记录在[城市数据](../cities/changan.json)，新增的同行与停留编排见[街巷活动模块](../src/scene/tang/streetlife.ts)。路线人数表示场景调度规模，另有摊主、骑队、驼队与节庆队列，不对应人口统计。每个区域的宅院、树木、街面和路人按视距分批绘制。近处有逐件瓦当、木架、织物和器具，极远处只保留体量与地貌。模型仍会有穿插、重复造型、光影近似和远近切换的痕迹，不能作为建筑测绘成果。

[![西市驼队](images/changan-camel.jpg)](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=camel)

开发时先按[本地运行](../README.md#在本地运行)启动服务。另开一个终端，在项目根目录执行以下命令。浏览测试与录制默认使用已安装的 Chrome，转码需要 FFmpeg。录制使用独立的场景时钟和同一份[镜头表](../src/scene/tang/journey.ts)。取帧间隔与机器实际帧率无关。下列命令是复查步骤，不代表本轮已全部执行；`reel-audio.mjs` 只重建人物对白与字幕，不会录入新增配乐和环境混音。

```sh
npm run test:cinema
npm run test:ride
npm run test:walk
npm run test:people
node scripts/changan-reel.mjs
node scripts/reel-audio.mjs .local/changan-frames
ffmpeg -framerate 24 -i .local/changan-frames/%04d.jpg \
  -i .local/changan-frames/dialogue.wav -i .local/changan-frames/dialogue.srt \
  -c:v libx264 -crf 21 -maxrate 4750k -bufsize 8500k -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 128k -c:s mov_text -metadata:s:s:0 language=zho \
  -metadata comment="城阙志原创对白，AI 合成普通话人声" -movflags +faststart .local/changan.mp4
```
