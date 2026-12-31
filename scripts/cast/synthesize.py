"""Generate local Mandarin auditions for the Qwen3-TTS guide (Apple Silicon).

Defaults to the two pottery lines. No downloads or changes to the published bank.
Run from the repository root. See docs/qwen3-tts.md for setup and repacking.
"""
import argparse
import json
import os
from pathlib import Path

# Assign prompts by key so adding a line never changes another voice.
VOICES = {
    "f": (
        "二十七岁的青年女声。汉语普通话，清澈温润的中音，语气自然带一点笑，在露天集市上对身边熟人随口说话。节奏舒缓但利落，真实影视对白，无配乐。",
        "成年女子，三十多岁，音色圆润稍低，有爽朗的笑意。朴素口语，神情生动，语气真诚，像在与面前的人交谈。干净自然的汉语普通话电影对白。",
        "青年女子，中音略轻，嗓音明亮，吐字清晰，日常的对话语气，像是对旁边的人说话。自然的停顿，普通话电影现场录音，无配乐。",
    ),
    "m": (
        "中年男子，四十多岁，嗓音醇厚带一点沙哑，有市井烟火气。普通话清楚流畅，语速适中，和身边的人随意交谈，亲切自然的电影原声对白。",
        "青年男子，二十多岁，嗓音清亮干净，略带笑意，声音有力但温和。普通话，随口和身旁的友人说话，自然生活化，干净影视对白。",
        "年长男子，五十多岁，声音沉稳有厚度，略微沙哑。很随和的口语语气，朴实真诚。清晰的汉语普通话电影对白，语速中等。",
    ),
}
PROFILE = {
    "teaAsk": 1, "fabricAsk": 1, "fruitAnswer": 1, "ride": 1,
    "headToMarket": 1, "lake": 1, "watch": 1, "quiet": 1,
    "potLight": 2, "teaAnswer": 2, "fabricAnswer": 2, "pass": 2,
    "river": 2, "linan": 2, "lights": 2, "stallCall-m": 2,
}
STREET = {"ride", "convoy", "pass", "lake", "teaCall", "stallCall", "river", "capital", "watch"}
DEMO = ("potAsk-f", "potAnswer-m")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=Path(".local/tts/model"))
    parser.add_argument("--out", type=Path, default=Path(".local/tts/takes"))
    parser.add_argument("--lines", type=Path, default=Path(__file__).with_name("lines.json"))
    parser.add_argument("--seed", type=int, default=621, help="Base seed before profile and role offsets")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--all", action="store_true", help="Read every take in the manifest")
    group.add_argument("--take", nargs="+", help="Take IDs, e.g. teaAsk-f teaAnswer-m")
    args = parser.parse_args()

    lines = json.loads(args.lines.read_text(encoding="utf-8"))
    takes = {}
    for key, (text, roles) in lines.items():
        if not key.isidentifier() or not roles or any(role not in VOICES for role in roles):
            parser.error(f"Invalid key or roles for {key!r}")
        for role in roles:
            takes[f"{key}-{role}"] = (key, text, role)
    requested = list(takes) if args.all else (args.take or DEMO)
    unknown = set(requested) - takes.keys()
    if unknown:
        parser.error("Unknown takes: " + ", ".join(sorted(unknown)))
    pending = {}
    for name in requested:
        target = args.out / (name + ".wav")
        if target.exists():
            print(f"Skip existing {target}")
        else:
            pending[name] = target
    if not pending:
        return

    for part in ("", "speech_tokenizer"):
        weights = args.model / part / "model.safetensors"
        if not weights.is_file():
            parser.error(f"Missing {weights}. Download the complete VoiceDesign model first.")
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    import mlx.core as mx
    import numpy as np
    import soundfile as sf
    from mlx_audio.tts.utils import load_model

    args.out.mkdir(parents=True, exist_ok=True)
    model = load_model(args.model.resolve())
    for name, target in pending.items():
        key, text, role = takes[name]
        profile = PROFILE.get(name, PROFILE.get(key, 0))
        instruction = VOICES[role][profile]
        if key in STREET:
            instruction += "场景是在开阔的街头，向几步外的人稍微提高了声音。"
        seed = args.seed + profile + int(role == "f")
        mx.random.seed(seed)
        result = next(model.generate_voice_design(
            text=text, language="Chinese", instruct=instruction,
            temperature=0.72, top_p=0.93, max_tokens=120,
        ))
        audio = np.asarray(result.audio).reshape(-1)
        sf.write(target, audio, result.sample_rate)
        print(f"{target}  {result.sample_rate} Hz  {len(audio)/result.sample_rate:.2f} s  seed={seed}",
              flush=True)
        del result, audio
        mx.clear_cache()


if __name__ == "__main__":
    main()
