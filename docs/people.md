# 西市选瓷 · 四城的人物、对白和行动

[进入选瓷镜头](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=shawl) · [看七秒带声实机](https://ziyuant222.github.io/ancient-cities/people.mp4) · [18 秒四城人物跟拍](https://ziyuant222.github.io/ancient-cities/cast.mp4) · [西市茶摊](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=tea) · [骑马逛西市](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=horse)

客人先低头看青釉盏，托稳后转向旁边的老者，问能否配成一对。老者等她停下，抬手答话，再看向案上的碗。骑马离开摊前，声音随距离变轻。走到街口，前面的行人会给驼队让路。

进入游览后，按 **B** 或点上方的喇叭开启街巷人声，再按一次静音。在自动游览的对话镜头中，第一次开声会等语音包就绪后从头播放这段对话。自由游览时下载语音不影响移动。默认显示字幕，按 **H** 可以连同其他提示一起隐藏。移动镜头可以暂停，按 **F** 可转入自由游览。开启系统的“减少动态效果”时，场景可以保持静止，开启人声仍能听对白。

| 旧版的西市瓷摊 | 新版的客人 | 同一镜里老者接话 |
| --- | --- | --- |
| [![旧版角色](images/changan-shawl-before.jpg)](images/changan-shawl-before.jpg) | [![客人捧盏询问](images/changan-shawl.jpg)](images/changan-shawl.jpg) | [![老者转头示意](images/changan-talk.jpg)](images/changan-talk.jpg) |

三张均来自项目的 WebGL 场景。为拍到手、眼睛和说话双方，新版调整了站位、陈设和镜头轨迹。服装依据、动作、具体情节与人物身份的可信程度各不相同。

## 从两个参考作品学到了什么

**Bike NYC 的街头对白。** [制作清单的 People 与 Voices](https://bikenyc.netlify.app/credits/) 说明，大部分路人的面孔由 MakeHuman 塑造，少部分使用获授权的扫描素材。清单也列出了用 Anny 和 MakeHuman 数据塑造的 11 张虚构面孔。街头短句由作者创作，Maya-1 和 SNAC 用于合成和处理声音。

在这次查阅的[官网浏览器程序](https://bikenyc.netlify.app/code/main-CGLIIyFK.js)中，检索 `street.scenes`、`heardAt`、`fw-words` 可以依次定位情境、台词记录和字幕。街道上有可选地点。车铃、接近、险些相撞等事件会改变情境。角色可以转向、看人和打手势。每条语音带时长和音量，当前一句结束前不会让另一句抢占。声音按发生位置播放，字幕另有约 34 米的显示范围。该链接对应查阅时的一次部署，站点更新后文件名可能变化。这里仅描述实际能从公开构建中核对的行为。

**Boris Bikes 的人物生产方式。** [人物制作说明](https://github.com/terminum-labs/boris-bikes/blob/41c265b98adc1358bde6e6a56a4b0ae064589a9b/docs/PEOPLE.md)列出 26 套身体，每套有 3 至 5 种配色。构建时把体型、头发和衣物做在同一个人身上。一份顶点配三组索引，约 8,200、1,950 和 340 个三角形。浏览器按距离切换，将人群汇入同一网格和着色器。[人物渲染代码](https://github.com/terminum-labs/boris-bikes/blob/41c265b98adc1358bde6e6a56a4b0ae064589a9b/src/people/crowd.js)负责读取、换色与绘制。[姿态求解器](https://github.com/terminum-labs/boris-bikes/blob/41c265b98adc1358bde6e6a56a4b0ae064589a9b/src/people/pose.js)负责关节、手持物和脚步，[行人逻辑](https://github.com/terminum-labs/boris-bikes/blob/41c265b98adc1358bde6e6a56a4b0ae064589a9b/src/people.js)负责走向、驻足、过街、避人和对来车的反应。公交站、长椅、咖啡馆和同伴给人提供了停留的理由。碰撞后的失衡、跌倒和起身另有一套处理。它的 [voice.js](https://github.com/terminum-labs/boris-bikes/blob/41c265b98adc1358bde6e6a56a4b0ae064589a9b/src/voice.js) 是玩家间的近距离语音，范围 40 米，不能据此推断路人用麦克风或大模型对谈。

本项目采用了 Boris Bikes 允许复用的 MIT 人体读取、基础姿态和骨骼计算代码，保留[许可](../public/licenses/boris-bikes.txt)。古城角色、古装、街道行为、对白和声音由本项目制作。没有打包两作的人物成品、现代服装、台词或录音。两作也没有为下文的汉语口型和古代礼俗提供历史证据。

## 从身体到动作

[旧版人物处理](https://github.com/ziyuant222/ancient-cities/blob/881b892901259eed2d5d9b91429e83d217404cb4/scripts/profiles.mjs)保留局部头面与一只手，身体和衣服另行拼装。单独调眼睛、袖口或手指都改变不了共用支点不一致的问题。现在每个角色从一具身体出发。

1. [体型与关节](../scripts/cast/actors.mjs)一起变形。11 个成年基础角色各有自己的身高、年龄、体格、五官和双手。保留头颈、下颌和手指的连续结构。人群实例在固定范围内改变鼻形、颧部和下颌，也有稳定的配色和体量差异。相同角色从远走到近不会重新随机。
2. [脸和手](../scripts/cast/skin.mjs)、[发式与首服](../scripts/cast/hair.mjs)、[衣裙](../scripts/cast/robes.mjs)按实测关节和头部轮廓放置。眼球、眼睑、口周、发际线和胡须随同一张脸移动。肩、肘、手腕和袖口共用骨架。髋、膝、足决定每个高度的衣摆需要留出多少空间。披帛两端从手肘自然垂下。
3. [姿态](../src/scene/people/movement.ts)按实际位移累计步相。走路、骑乘、撑篙、牵驼、踏歌和捧盏使用相同的 34 个变换位置，包含身体关节、眼睛、指节、衣料和道具锚点。捧盏时双手朝向同一件器物，驼绳跟随手的位置。抬脚、眨眼、看人和说话可以同时发生。
4. [打包](../scripts/cast/pack.mjs)按唐、宋、清分别输出人物。浏览器只加载当下所需的一包，汴京和临安共用宋装。每包约 6.5 至 6.7 MiB。每人近景约 5.7 万至 7.7 万个三角形，中景约 1.1 万至 1.5 万，远景约 1,353 至 1,734。每个体型共用顶点，按体型和精度批次[实例化](../src/scene/people/company.ts)，关节矩阵存入 GPU 纹理。近景优先保留脸、手和衣摆，远处降低姿态更新频率。

Boris Bikes 的做法适合骑车经过时看人。长安镜头会停在眼睛和端盏的手上，近景网格和骨骼细节占用更多显存。这里按体型和精度分别绘制，保留单人表情、衣摆和道具变化的余地。切城时回收上一座城的绘制资源，浏览器会话内保留已下载的压缩包。

## 谁停下，谁说话

[路线和避让](../src/scene/people/itinerary.ts)把移动过程分成加速、行进、放缓和停留。在可见范围外，行程仍然可以由场景时间求出。对近处的人，用空间网格查找邻居，预测相交位置。过街时先判断驼队、骑队的方向和长度，需要等待就暂缓行程。横向绕步会先检查落点。守卫、船夫、摊主和舞者各自有岗位。同行者停下时能彼此朝向。

[调度](../src/scene/people/dialogue.ts)每秒最多四次选择下一段对白。可选角色要在视野前方和附近，还要看店铺经营什么、有无合适的应答者、时刻、坐骑速度以及当前镜头还剩多久。每次只允许一人发声。两句之间留约 0.29 秒。角色和句子各有冷却时间。转头优先看实际交谈对象。站在案子同一侧时先调整站姿，避免只拧脖子。视线在两句间短暂停留，说到器物时可以再看向手边。

[街巷人声](../src/scene/people/voices.ts)含 26 条原创短句、47 条普通话合成录音，按需加载约 1.1 MiB。音量随距离衰减，声像随镜头改变。时间轴同时驱动字幕、转头、手势和口型。音量包络控制力度，核过的逐字起止时间和拼音控制张颌、展唇、圆唇、闭唇。比如“配”要先合唇，“一”横向展开，“釉”有圆唇过渡。这是按字近似的口型动画。网页没有麦克风采集、在线模型调用或自由问答。

## 街上遇到的其他人

[18 秒四城人物跟拍](https://ziyuant222.github.io/ancient-cities/cast.mp4)记录了四条日常路线。镜头跟着原有角色走。步速、停步、相遇和选句沿用游览逻辑。录像在场景时钟上按每秒 24 帧取样，频率与访问设备的实时帧率无关。

| 唐长安 · 等同伴 | 北宋汴京 · 过虹桥 |
| --- | --- |
| [![从落后半步到并肩停下](images/cast-changan.jpg)](https://ziyuant222.github.io/ancient-cities/cast.mp4#t=0) | [![虹桥上的路人](images/cast-bianjing.jpg)](https://ziyuant222.github.io/ancient-cities/cast.mp4#t=6.21) |
| 南宋临安 · 船家撑篙 | 北京 · 宫门守卫 |
| [![船家双手和竹篙](images/cast-linan.jpg)](https://ziyuant222.github.io/ancient-cities/cast.mp4#t=10.13) | [![太和门附近的守卫](images/cast-beijing.jpg)](https://ziyuant222.github.io/ancient-cities/cast.mp4#t=14.50) |

同行者走路时前后相差约八十厘米。靠近计划中的停留点，走在后面的人会加快脚步，前面的人放慢。停下时两人前后相差约九厘米，身体转向同伴，肩颈和眼睛接着转动。再起步时还原前后距离。让同伴等等的话由落后的人说。画面里的临时避让会改变实际间距。

说到西市、虹桥、州桥或苏堤附近的去处时，程序先在本城数据里查找对应的地标。找不到地点，或说话者离得太远，就跳过相关台词。这里按附近地标选句，未做到逐路口的目的地导航。

## 服饰与复原边界

| 场景 | 形制线索 | 本版的取舍 |
| --- | --- | --- |
| 唐长安 | 国博[陶男俑](https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252268.shtml)、[三彩釉陶女俑](https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252272.shtml) | 参照幞头、圆领窄袖袍、长靴、高束裙腰和披帛。发式、花钿和配色按角色分别推演。 |
| 汴京、临安 | [宋代仕女服装研究](https://web.chinese.hku.hk/upload/page/30/self/6253e7efc2b44.pdf#page=2)和[南宋褙子](https://www.cssn.cn/skgz/bwyc/202610/t20261030_6075770.shtml) | 调整衣长、领缘、裙腰与发髻，采用长外衣。南北宋仍共用一组基本裁片，后期实物只能用于比较。 |
| 北京 | 故宫博物院[清代服饰艺术](https://www.dpm.org.cn/embroiders/talk/203177.html)与[旅顺博物馆服饰展](https://lvshunmuseum.cn/mobile/service_Detail.aspx?ID=194) | 人物暂取清代衣冠意象，另制袍襟、盘扣、发辫和帽形。明清建筑并置，人物未按朝代、旗民和品秩分别复原。 |

脸型、年龄、肤色、职业搭配、台词、语音和动作均为现代创作。服装、器物与灯景按场景推演。没有从古画或影视作品提取真人面孔。人群由有限模板合成，近距离仍可见发丝、衣物和手指的简化，拥挤时会有穿插。语音使用现代普通话，不能作为古代发音或具体交易的证据。

## 参与人物制作

**只改路线或提供考据。** 从[城市数据](../cities)的 `plan.routes` 入手，或按[共建说明](../CONTRIBUTING.md)提供地点、年代、引用和建议。衣冠、动作与台词的变动请通过 Pull Request 提交。附上角色所处城市、白天与夜间实机、参考资料和许可。资料只能确定衣长时，请另外标明颜色和配饰由谁推演。

**修改或新增角色。** 常规安装和浏览直接用已提交的包。只改配色、岗位分配或路人组合时改 [crowd.ts](../src/scene/people/crowd.ts)。新增基础身体时同步更新 `cast`、[Role](../src/scene/people/wardrobe.ts)、岗位和声线选择、[解包测试清单](../tests/people.test.mjs)。先看网格正侧面，再看持物、过桥、转身与步行。测量点应从同一具身体取得。不要把某个角色的手腕或视线修正值复用到所有人。

```sh
# 只有改动基础人体、发式或衣服时才需要这些原料
git clone https://github.com/makehumancommunity/mpfb2.git .local/mpfb2
git -C .local/mpfb2 checkout 33c2ef9af463d4e3c245026dfb5e27902584102c
export MH="$PWD/.local/mpfb2/src/mpfb/data"

# 小样单独输出，保留完整人物包
ERA=tang ACTORS=shawl,elder OUT=.local/sample node scripts/cast/build.mjs
node scripts/cast/build.mjs
```

从零开始配音，可以跟着[用 Qwen3-TTS 给《城阙志》人物配音](qwen3-tts.md)先生成西市的两句对白，再批量生成整套候选录音。

**修改一条录音。** [台词清单](../scripts/cast/lines.json)中的 `f`、`m` 表示两个声音组。新录音请标明来源和公开分发许可，使用合成声音要说明合成工具。网页只需已发布的 MP3 和配套时间表，下面的再制作步骤不影响正常编译。

1. 把全套原始声音放进本地目录。命名如 `potAsk-f.wav`、`potAnswer-m.wav`。同目录的 `lines.json` 可覆盖项目清单，完整稿要同步回项目。原始合成工程、声线模型和 WAV 母带不随站点分发。
2. 运行 `node scripts/voices.mjs .local/takes`。需要 FFmpeg 和 libmp3lame。脚本会重建 [street.mp3](../src/scene/people/street.mp3)、[lines.json](../src/scene/people/lines.json) 与每秒 25 次取样的声音包络。此时有随音量开合的基础口型。
3. 按最终音轨填写或校正 [syllables.json](../scripts/cast/syllables.json)，每字依次为汉字、无声调拼音、相对本句起止毫秒。也可用 [align.py](../scripts/cast/align.py) 获得初稿。此步骤在 Apple Silicon 上用 Python 3.12、mlx-audio 0.6.13、pypinyin 0.56.0 和[本地对齐模型](../public/film/SOURCES.md#中文对白)验证过。执行 `python scripts/cast/align.py /path/to/model .local/aligned.json` 后请听音校正轻声、多音字、停顿和零时长片段。
4. `node scripts/lip-sync.mjs` 从逐字表重建每秒 50 次采样的三通道口型。重新生成配音后不能沿用未经检查的旧时间。修改选句条件时也要核对 [dialogue.ts](../src/scene/people/dialogue.ts) 和旁白字幕。
5. 用 `npm run build` 检查各城数据、人物包和动作。启动 `npm run dev` 后在另一终端跑 `npm run test:people`、`npm run test:ride`、`npm run test:cinema`。除测试结果外，提交正常视距下的连续片段，让审阅者能看清走近、说话、应答、转身和走远。[长安录制步骤](changan.md#怎样复查和修改)可复用。

## 复查实机动作

启动开发服务器后，`npm run review:people` 会遍历有活动路线的城市，从各类角色中取样。当前四城共输出 54 张全身或同伴近景，位于 `.local/cast/review`。同目录的 `frames.json` 记录城市、路线上的人物序号、职业、时刻、角色位置和镜头坐标。`CITIES=changan npm run review:people` 可以只看长安。脚本检查坐标、近景网格与浏览器报错，遮挡、比例和动作是否自然还要看图和连续片段。

要复拍四城路人，可在项目根目录运行以下命令。镜头表里的序号指向各城的实际行人或船只。修改路线顺序或人数后先复核选中了谁。截取单镜时把记录中的镜头名作为 [reel-audio.mjs](../scripts/reel-audio.mjs) 的第二个参数，同步截取脚本给出的起始帧和帧数。合成时需要 FFmpeg。

```sh
node scripts/cast-reel.mjs
node scripts/reel-audio.mjs .local/cast-frames
ffmpeg -framerate 24 -i .local/cast-frames/%04d.jpg \
  -i .local/cast-frames/dialogue.wav -i .local/cast-frames/dialogue.srt \
  -c:v libx264 -crf 20 -maxrate 6600k -bufsize 13000k -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 128k -c:s mov_text -metadata:s:s:0 language=zho \
  -metadata comment="城阙志原创对白，AI 合成普通话人声" -movflags +faststart .local/cast.mp4
```

[第三方素材和署名](../NOTICE.md) · [人物素材与声音来源](../public/film/SOURCES.md#makehuman)
