#!/usr/bin/env python3
"""将 images/ 下的公益证书无损感官压缩为 WebP 并同步更新 data/donations.json。

规则：
- 最长边限制为 1600px（不放大原图），保留清晰证书文字与编号；
- 转为 WebP（quality=82, method=6）；
- 若原图已为 WebP 且无需缩放，或转换后体积反而更大，则保留原文件；
- 同步更新 data/donations.json 中的 image 字段并删除被替换的旧文件；
- 额外将 public/assets/avatar.png 瘦身到 256px PNG 供 favicon 与旧入口复用，并输出 public/assets/avatar.webp（384px, q=86）。
- 3 张扫码二维码（qr-reward/qr-charity/qr-wechat）严格保持原样无损 PNG。
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DONATIONS_PATH = ROOT / "data" / "donations.json"
IMAGES_DIR = ROOT / "images"
MAX_DIM = 1600
WEBP_QUALITY = 82


def fmt_size(num: int) -> str:
    if num >= 1024 * 1024:
        return f"{num / (1024 * 1024):.2f} MB"
    if num >= 1024:
        return f"{num / 1024:.1f} KB"
    return f"{num} B"


def convert_certificate(rel_path: str) -> tuple[str, int, int, str]:
    src = ROOT / rel_path
    if not src.exists():
        raise FileNotFoundError(f"缺失图片文件: {rel_path}")

    orig_size = src.stat().st_size
    ext = src.suffix.lower()

    with Image.open(src) as img:
        img = ImageOps.exif_transpose(img)
        w, h = img.size
        needs_resize = max(w, h) > MAX_DIM

        if ext == ".webp" and not needs_resize:
            return rel_path, orig_size, orig_size, "skipped"

        if needs_resize:
            scale = MAX_DIM / max(w, h)
            new_size = (max(1, round(w * scale)), max(1, round(h * scale)))
            img = img.resize(new_size, Image.Resampling.LANCZOS)

        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            rgb = img.convert("RGBA")
        else:
            rgb = img.convert("RGB")

        dst = src.with_suffix(".webp")
        tmp = src.with_suffix(".webp.tmp")
        rgb.save(tmp, format="WEBP", quality=WEBP_QUALITY, method=6)
        new_bytes = tmp.stat().st_size

        if dst == src:
            if new_bytes < orig_size:
                os.replace(tmp, dst)
                return rel_path, orig_size, new_bytes, "recompressed"
            tmp.unlink(missing_ok=True)
            return rel_path, orig_size, orig_size, "kept"

        if new_bytes < orig_size:
            os.replace(tmp, dst)
            src.unlink()
            new_rel = dst.relative_to(ROOT).as_posix()
            return new_rel, orig_size, new_bytes, "converted"

        tmp.unlink(missing_ok=True)
        return rel_path, orig_size, orig_size, "kept"


def optimize_avatar() -> None:
    avatar_png = ROOT / "public" / "assets" / "avatar.png"
    avatar_webp = ROOT / "public" / "assets" / "avatar.webp"
    if not avatar_png.exists():
        return
    orig = avatar_png.stat().st_size
    with Image.open(avatar_png) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGBA", "RGB"):
            img = img.convert("RGBA")
        # 轻量 WebP 供页面首屏 LCP 展示
        webp_img = img.copy()
        if max(webp_img.size) > 384:
            webp_img.thumbnail((384, 384), Image.Resampling.LANCZOS)
        webp_img.save(avatar_webp, format="WEBP", quality=86, method=6)
        # PNG 供 favicon 与兼容引用（仅当明显更大且超过 256px 时缩放）
        if max(img.size) > 256:
            png_img = img.copy()
            png_img.thumbnail((256, 256), Image.Resampling.LANCZOS)
            tmp_png = avatar_png.with_suffix(".png.tmp")
            png_img.save(tmp_png, format="PNG", optimize=True)
            if tmp_png.stat().st_size < orig:
                os.replace(tmp_png, avatar_png)
            else:
                tmp_png.unlink(missing_ok=True)
    print(
        f"avatar: PNG {fmt_size(orig)} -> {fmt_size(avatar_png.stat().st_size)}, "
        f"WebP {fmt_size(avatar_webp.stat().st_size)}"
    )


def main() -> None:
    data = json.loads(DONATIONS_PATH.read_text(encoding="utf-8"))
    records = data.get("records") or []
    mapping: dict[str, str] = {}
    total_before = 0
    total_after = 0
    stats = {"converted": 0, "recompressed": 0, "kept": 0, "skipped": 0}

    unique_paths = sorted({r["image"] for r in records if r.get("image")})
    for rel in unique_paths:
        new_rel, before, after, action = convert_certificate(rel)
        mapping[rel] = new_rel
        total_before += before
        total_after += after
        stats[action] += 1

    changed = False
    for r in records:
        old = r.get("image")
        if old in mapping and mapping[old] != old:
            r["image"] = mapping[old]
            changed = True

    if changed:
        DONATIONS_PATH.write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    optimize_avatar()

    ratio = (1 - total_after / total_before) * 100 if total_before else 0.0
    print(
        f"certificates: {len(unique_paths)} files | "
        f"{fmt_size(total_before)} -> {fmt_size(total_after)} (-{ratio:.1f}%) | "
        f"stats={stats}"
    )


if __name__ == "__main__":
    main()
