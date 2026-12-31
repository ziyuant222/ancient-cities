"""Optionally align the packaged Mandarin takes. The site never runs an ASR model.

Usage on Apple Silicon from the repository root:
  python scripts/cast/align.py /path/to/mlx-qwen3-forced-aligner /path/to/timing.json
Read the resulting pinyin, listen to the takes and revise polyphones before packing.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
from mlx_audio.stt.utils import load_model
import numpy as np
from pypinyin import lazy_pinyin

model = load_model(Path(sys.argv[1]).resolve())
root = Path("src/scene/people")
book = json.loads((root / "lines.json").read_text())
rate = 16000
pcm = np.frombuffer(
    subprocess.check_output(
        ["ffmpeg", "-nostdin", "-v", "error", "-i", root / "street.mp3",
         "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"]
    ), dtype="<f4"
)
out = {}
for key, clip in book.items():
    start = round(clip["start"] * rate)
    n = round(rate * clip["duration"])
    # Exclude the 80 ms separating each recording in the bank.
    result = model.generate(audio=pcm[start:start+n], text=clip["words"], language="Chinese")
    syllables = lazy_pinyin(clip["words"], errors="ignore")
    if len(syllables) != len(result.items):
        raise ValueError(f"{key} expected {syllables}, got {result.items}")
    data = [[item.text, pinyin, round(1000 * item.start_time), round(1000 * item.end_time)]
            for pinyin, item in zip(syllables, result.items)]
    print(key, data, flush=True)
    out[key] = data
Path(sys.argv[2]).write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
