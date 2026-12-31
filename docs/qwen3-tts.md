# 用 Qwen3-TTS 给《城阙志》人物配音

瓷摊前，客人问“这只盏，能配成一对么？”摊主先答一声“能”，停了片刻，才请客人看釉色。两个人说什么、用什么声音、隔多久接话，分别由台词、声音描述和游戏里的对话程序决定。

[听西市选瓷的 7 秒实机片段](https://ziyuant222.github.io/ancient-cities/people.mp4)，再[进入同一处瓷摊](https://ziyuant222.github.io/ancient-cities/?city=changan&mode=cinema&shot=shawl)，按 **B** 或点喇叭开声。

## 瓷摊上的两段录音

我们在 Mac 上用 [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) 把每句台词录成 WAV，试听选定后再剪辑、打包。玩家打开声音时，浏览器才下载约 1.14 MiB 的语音包。玩家无需下载模型或打开麦克风，游戏也不会在线合成语音。

| 片段编号      | 角色和台词                         | 原始录音 |  剪辑后 |
| ------------- | ---------------------------------- | -------: | ------: |
| `potAsk-f`    | 客人　这只盏，能配成一对么？       |  2.48 秒 | 2.45 秒 |
| `potAnswer-m` | 摊主　能。您瞧，这两只釉色最相近。 |  4.00 秒 | 3.36 秒 |

![西市选瓷的两句对白在实机片段中的位置](images/qwen3-tts-timeline.png)

图中按短片时间排列剪辑后的两段人声。两句之间的 0.292 秒由游戏预留，摊主说完“能”之后的停顿则在同一段录音里。

## 该选哪个模型

**按描述创造新声音。** VoiceDesign 只需要台词和自然语言描述。我们用它为虚构人物设计现代普通话对白，没有使用真人参考录音。台词和发音都属于当代演绎。

**需要固定音色。** [Qwen 官方使用说明](https://github.com/QwenLM/Qwen3-TTS#quickstart)还提供两条路线。CustomVoice 可指定预设说话人。Base 可用获授权的参考录音复用音色。若同一角色连续出场，先用几句长短不同的台词检查声音是否稳定。

**其他平台。** 有 NVIDIA 显卡时，可按[官方 Python 示例](https://github.com/QwenLM/Qwen3-TTS#voice-design)使用 `qwen-tts`，返回值是波形列表和采样率。下文用 MLX 的非流式接口，以 `next()` 取出一条结果，再读 `audio` 和 `sample_rate`。

## 在 Mac 上先合成一句话

在 Apple 芯片 Mac 上安装 [uv](https://docs.astral.sh/uv/getting-started/installation/) 后，用空目录试一句。要做整套对白，直接在[项目仓库](https://github.com/ziyuant222/ancient-cities)根目录运行。下面的命令会安装 Python 3.12 和 [mlx-audio 0.6.13](https://pypi.org/project/mlx-audio/0.6.13/)。

### 1. 建立独立环境，下载模型

```sh
uv venv --python 3.12.11 .local/tts/env
source .local/tts/env/bin/activate
uv pip install mlx-audio==0.6.13 mlx==0.33.0 soundfile==0.14.0 \
  numpy==2.6.0 transformers==5.27.1 huggingface-hub==2.9.0

hf download mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit \
  --revision f90d617701d9f7f4ca499291e0b57f2b3c2fd2ee \
  --local-dir .local/tts/model
```

下载[MLX 8 位模型](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit)约需 3.1 GB。保留 `speech_tokenizer` 子目录，之后即可离线合成。

### 2. 把这段代码保存为 demo.py

```python
from pathlib import Path
import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model

model = load_model(Path(".local/tts/model").resolve())
mx.random.seed(622)
voice = (
    "二十七岁的青年女声。汉语普通话，清澈温润的中音，"
    "语气自然带一点笑，在露天集市上对身边熟人随口说话。"
    "节奏舒缓但利落，真实影视对白，无配乐。"
)
take = next(model.generate_voice_design(
    text="这只盏，能配成一对么？", language="Chinese", instruct=voice,
    temperature=0.72, top_p=0.93, max_tokens=120,
))
audio = np.asarray(take.audio).reshape(-1)
sf.write(".local/tts/demo.wav", audio, take.sample_rate)
```

### 3. 运行并试听

```sh
HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 python demo.py
afplay .local/tts/demo.wav
```

本机输出 24 kHz 单声道 WAV，时长 2.48 秒。换台词改 `text`，换语气改 `voice`。再次运行会覆盖 `demo.wav`。

## 从一句试听到整条街的对白

### 把台词和表演分开写

`text` 里只放角色要念的字和标点。把声线、语速、情绪、说话对象和距离写进 `instruct`。例如，为摊主保留“能。您瞧”之间的句号，再给他这段表演提示。

> 中年男子，四十多岁，嗓音醇厚带一点沙哑，有市井烟火气。普通话清楚流畅，语速适中，和身边的人随意交谈，亲切自然的电影原声对白。

如果想让他招呼过路客，可以追加“场景是在开阔的街头，向几步外的人稍微提高了声音”。把两版连着听。近处的回答应像闲谈，远处的招呼要让路人听得清。

### 每次只改一个条件

| 参数                   | 本例取值           | 调整时听什么                               |
| ---------------------- | ------------------ | ------------------------------------------ |
| `language`             | `Chinese`          | 注意多音字、轻声和句尾语气。               |
| `temperature`、`top_p` | 0.72、0.93         | 分别控制随机性和候选范围。先固定二者。     |
| `max_tokens`           | 120                | 句尾被截断时先拆句，再考虑调高上限。       |
| `mx.random.seed`       | 客人 622，摊主 621 | 固定随机起点。换设备或版本后声音可能变化。 |

### 用台词清单批量生成

在仓库根目录沿用前面的环境。[配套脚本](../scripts/cast/synthesize.py)读取[台词清单](../scripts/cast/lines.json)，每个编号对应台词和声音组。`fm` 表示女声和男声各一条，每组有三种声音描述。21 句各配两版，另有 5 句仅配男声，合计 47 条。

```sh
# 默认只做西市这一问一答
python scripts/cast/synthesize.py
# 换个基础种子试叫卖，另存试听版
python scripts/cast/synthesize.py --take stallCall-f --seed 730 \
  --out .local/tts/alt
# 补齐全套，跳过 .local/tts/takes 中的同名文件
python scripts/cast/synthesize.py --all
```

`--seed` 是基础值。上例的女声叫卖在 730 上加 1，实际种子为 731，本机生成 2.88 秒。选定一版后，先备份旧稿，再把同名 WAV 放进 `.local/tts/takes`。

**复现范围。** 本机重跑 47 条，46 条与留存的 WAV 逐字节一致。女声叫卖 `stallCall-f` 经过重录，定稿 3.04 秒，默认生成 2.80 秒。仓库提供成品语音包，原始 WAV 留在本地。

## 让声音、字幕和嘴形同步

**先定声音，再对齐嘴形。** 换录音、裁静音或调语速都会改变字的时间。只需要 WAV 的读者可以到此为止。下面用定稿录音重建游戏里的整套对白。

### 1. 用定稿录音重建语音包

准备 Node.js 22.12 或更高版本及带 libmp3lame 的 FFmpeg。在仓库根目录执行。请先保存本地修改。以下打包命令会覆盖 `src/scene/people/` 里的 `street.mp3` 和 `lines.json`。

```sh
node scripts/voices.mjs .local/tts/takes
```

[打包脚本](../scripts/voices.mjs)按清单读齐 47 条 WAV，滤掉低频、调整语速、裁去两端静音、平衡音量。摊主答话用 1.133 倍速，其他台词用 1.014 倍速。它把人声合成一条 24 kHz 单声道 MP3，并为每句记录起点、时长和每秒 25 次的音量。

### 2. 在剪辑后的声音上标出每个字

[Qwen3-ForcedAligner](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B) 根据录音和已知台词估计每个字的起止时间。首次下载[对齐模型](https://huggingface.co/mlx-community/Qwen3-ForcedAligner-0.6B-8bit)约需 1.3 GB。保持前面的 Python 环境激活。

```sh
uv pip install pypinyin==0.56.0
hf download mlx-community/Qwen3-ForcedAligner-0.6B-8bit \
  --revision 0e1a68e91d815300c7c9754b2a7639378b23db15 \
  --local-dir .local/tts/aligner
python scripts/cast/align.py .local/tts/aligner .local/tts/auto.json
```

对照录音复核 `auto.json`。每行[逐字记录](../scripts/cast/syllables.json)依次是汉字、拼音、相对本句的起止毫秒。`meet-f` 的“我”在初稿里起止都是 1280 毫秒，定稿改为 1150–1280 毫秒。摊主的“瞧”则从 1200–1600 延到 1200–1711 毫秒。听完每个改动，把核准的条目更新到 `scripts/cast/syllables.json`，避免零时长、重叠和超出句尾。

### 3. 生成口型，回到镜头里检查

```sh
node scripts/lip-sync.mjs
npm ci
npm run build
npm run dev
```

[口型脚本](../scripts/lip-sync.mjs)每秒计算 50 次张颌、圆唇或展唇、闭唇的幅度。打开本地网址，进入长安西市并开声。检查“配”前先合唇、“一”时嘴角展开、“釉”时嘴唇收圆。再按 **B** 静音，字幕和口型应继续。

[对话程序](../src/scene/people/dialogue.ts)决定谁先说。[播放器](../src/scene/people/voices.ts)从 `start + age` 开始读音频，`start` 是这句在语音包里的位置，`age` 是这句已经说了多久。暂停再继续，听听是否从原处接上。
