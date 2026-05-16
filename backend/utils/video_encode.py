"""Browser-safe video encoding (H.264) for activity clips."""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np

from backend.utils.logger import get_logger

logger = get_logger("video_encode")


def _even_size(w: int, h: int) -> tuple[int, int]:
    return w - (w % 2), h - (h % 2)


def _ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def transcode_browser_mp4(src_path: str, dst_path: str | None = None) -> str | None:
    """Re-encode to H.264 + yuv420p so Safari / mobile <video> can play the file."""
    if not os.path.isfile(src_path):
        return None
    out = dst_path or src_path
    tmp = out + ".browser.mp4" if out == src_path else out

    if not _ffmpeg_available():
        logger.warning("ffmpeg not found — clip may not play in mobile browsers")
        return src_path if os.path.isfile(src_path) else None

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        src_path,
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        tmp,
    ]
    try:
        subprocess.run(cmd, check=True, capture_output=True, timeout=90)
    except (subprocess.CalledProcessError, FileNotFoundError, subprocess.TimeoutExpired) as e:
        logger.warning("ffmpeg transcode failed: %s", e)
        return src_path

    if not os.path.isfile(tmp) or os.path.getsize(tmp) < 500:
        return src_path

    if out == src_path:
        os.replace(tmp, out)
    elif tmp != out:
        os.replace(tmp, out)

    return out


def write_frames_mp4(
    frames: list[np.ndarray],
    output_path: str,
    fps: float = 8.0,
) -> str | None:
    """Write frames to a browser-playable MP4 (H.264 when ffmpeg is available)."""
    if not frames:
        return None

    h, w = frames[0].shape[:2]
    w, h = _even_size(w, h)
    resized = []
    for f in frames:
        if f.shape[1] != w or f.shape[0] != h:
            f = cv2.resize(f, (w, h))
        resized.append(f)

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    raw_path = output_path
    fd, temp_raw = tempfile.mkstemp(suffix=".mp4")
    os.close(fd)

    writer = cv2.VideoWriter(
        temp_raw,
        cv2.VideoWriter_fourcc(*"mp4v"),
        fps,
        (w, h),
    )
    if not writer.isOpened():
        logger.error("VideoWriter failed for %s", temp_raw)
        try:
            os.remove(temp_raw)
        except OSError:
            pass
        return None

    for f in resized:
        writer.write(f)
    writer.release()

    result = transcode_browser_mp4(temp_raw, output_path)
    try:
        os.remove(temp_raw)
    except OSError:
        pass
    if result and os.path.isfile(result):
        return result
    return output_path if os.path.isfile(output_path) else None


def write_preview_montage(frames: list[np.ndarray], output_path: str, cols: int = 3) -> str | None:
    """Single JPEG montage for Activity UI fallback / poster."""
    if not frames:
        return None
    thumbs: list[np.ndarray] = []
    for f in frames[:6]:
        thumbs.append(cv2.resize(f, (320, 180)))

    cols = min(cols, len(thumbs))
    rows = (len(thumbs) + cols - 1) // cols
    tile_h, tile_w = 180, 320
    canvas = np.zeros((rows * tile_h, cols * tile_w, 3), dtype=np.uint8)
    for i, thumb in enumerate(thumbs):
        r, c = divmod(i, cols)
        canvas[r * tile_h : (r + 1) * tile_h, c * tile_w : (c + 1) * tile_w] = thumb

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    ok = cv2.imwrite(output_path, canvas, [cv2.IMWRITE_JPEG_QUALITY, 85])
    return output_path if ok else None
