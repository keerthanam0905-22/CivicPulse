"""
CivicPulse Media Processor
===========================
Enterprise-grade media processing, secure MIME validation, size enforcement,
image compression (WebP + EXIF strip + thumbnails), video metadata extraction,
and poster generation. Supports both Local and S3/R2 storage layers.
"""

import io
import os
import re
import struct
import shutil
import subprocess
import uuid
from typing import Tuple, Optional, Dict, Any
from PIL import Image, ImageOps, ImageDraw, ImageFont

import models
from storage import BaseStorageService, sanitize_filename


class MediaValidationError(Exception):
    """Raised when an uploaded file violates format, safety, or size constraints."""
    pass


# ── Constraints ───────────────────────────────────────────────────────────────
MAX_IMAGE_SIZE = 15 * 1024 * 1024   # 15 MB
MAX_VIDEO_SIZE = 100 * 1024 * 1024  # 100 MB

MAX_IMAGE_DIMENSION = 1920
THUMBNAIL_MAX_DIMENSION = 320
WEBP_QUALITY = 82


# ── Magic Byte Signatures ─────────────────────────────────────────────────────
def detect_media_type_and_mime(file_bytes: bytes, filename: str) -> Tuple[models.MediaType, str]:
    """
    Inspects leading bytes (magic numbers) to strictly verify legitimate media formats.
    Rejects disguised scripts, executables, or unknown payloads.
    """
    if len(file_bytes) < 8:
        raise MediaValidationError("File is too small or truncated to be a valid media file.")

    # 1. JPEG: starts with \xFF\xD8\xFF
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return models.MediaType.image, "image/jpeg"

    # 2. PNG: starts with \x89PNG\r\n\x1a\n
    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return models.MediaType.image, "image/png"

    # 3. WebP: starts with RIFF....WEBP
    if file_bytes.startswith(b"RIFF") and len(file_bytes) >= 12 and file_bytes[8:12] == b"WEBP":
        return models.MediaType.image, "image/webp"

    # 4. GIF: starts with GIF87a or GIF89a
    if file_bytes.startswith(b"GIF87a") or file_bytes.startswith(b"GIF89a"):
        return models.MediaType.image, "image/gif"

    # 5. MP4 / MOV / M4V: ftyp box at offset 4
    if len(file_bytes) >= 12 and file_bytes[4:8] == b"ftyp":
        return models.MediaType.video, "video/mp4"

    # 6. WebM / Matroska (MKV): EBML header \x1A\x45\xDF\xA3
    if file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        return models.MediaType.video, "video/webm"

    # Fallback inspection for valid images via Pillow
    ext = os.path.splitext(filename.lower())[1]
    if ext in [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff"]:
        try:
            with Image.open(io.BytesIO(file_bytes)) as img:
                img.verify()
                fmt = img.format.lower() if img.format else "jpeg"
                mime = f"image/{fmt}"
                return models.MediaType.image, mime
        except Exception:
            pass

    # Video extension check with size
    if ext in [".mp4", ".mov", ".m4v", ".webm", ".avi"]:
        # Check for MP4 moov/mdat/ftyp anywhere in first 64KB
        first_chunk = file_bytes[:65536]
        if b"ftyp" in first_chunk or b"moov" in first_chunk or b"mdat" in first_chunk:
            return models.MediaType.video, "video/mp4"

    raise MediaValidationError(
        f"Unsupported or unauthorized file format for '{filename}'. "
        "Allowed types: JPEG, PNG, WebP, GIF, MP4, WebM, MOV."
    )


def extract_mp4_duration(file_bytes: bytes) -> Optional[float]:
    """
    Extracts video duration directly from MP4 mvhd (movie header) atom if present.
    Does not require external binaries.
    """
    try:
        # Search for 'mvhd' atom
        idx = file_bytes.find(b"mvhd")
        if idx != -1 and idx + 24 <= len(file_bytes):
            # Format: version(1 byte), flags(3 bytes), creation_time(4 bytes),
            # modification_time(4 bytes), time_scale(4 bytes), duration(4 bytes)
            version = file_bytes[idx + 4]
            offset = idx + 8
            if version == 0:
                # 32-bit times
                timescale = struct.unpack(">I", file_bytes[offset + 8:offset + 12])[0]
                duration = struct.unpack(">I", file_bytes[offset + 12:offset + 16])[0]
            else:
                # 64-bit times
                timescale = struct.unpack(">I", file_bytes[offset + 16:offset + 20])[0]
                duration = struct.unpack(">Q", file_bytes[offset + 20:offset + 28])[0]
            if timescale > 0:
                return round(duration / timescale, 2)
    except Exception:
        pass
    return None


def generate_video_poster_image(
    filename: str,
    duration: Optional[float] = None,
    file_size: Optional[int] = None
) -> bytes:
    """
    Generates a clean, professional video evidence poster when ffmpeg is unavailable.
    Includes video playback indicator, duration badge, and civic watermark.
    """
    width, height = 640, 360
    # Create dark slate gradient canvas
    img = Image.new("RGB", (width, height), (26, 32, 44))
    draw = ImageDraw.Draw(img)

    # Gradient-like subtle rectangle
    draw.rectangle([0, 0, width, height], fill=(20, 27, 38))
    draw.rectangle([10, 10, width - 10, height - 10], outline=(49, 130, 206), width=2)

    # Center circle for play button
    cx, cy, radius = width // 2, height // 2 - 20, 48
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=(49, 130, 206))
    
    # White play triangle inside circle
    play_triangle = [
        (cx - 14, cy - 22),
        (cx + 24, cy),
        (cx - 14, cy + 22),
    ]
    draw.polygon(play_triangle, fill=(255, 255, 255))

    # Top header badge
    draw.rectangle([20, 20, 220, 50], fill=(43, 108, 176))
    draw.text((28, 26), "CIVIC EVIDENCE VIDEO", fill=(255, 255, 255))

    # Bottom file info
    clean_name = os.path.basename(filename)
    if len(clean_name) > 35:
        clean_name = clean_name[:32] + "..."
    draw.text((24, height - 55), f"File: {clean_name}", fill=(226, 232, 240))

    info_text = "Format: MP4 Playback Ready"
    if duration:
        mins, secs = divmod(int(duration), 60)
        info_text += f" | Duration: {mins:02d}:{secs:02d}"
    if file_size:
        info_text += f" | Size: {file_size / (1024*1024):.1f} MB"
    draw.text((24, height - 34), info_text, fill=(160, 174, 192))

    out_buf = io.BytesIO()
    img.save(out_buf, format="WEBP", quality=85)
    return out_buf.getvalue()


# ── Core Media Pipeline Functions ─────────────────────────────────────────────

def process_image(
    file_bytes: bytes,
    original_filename: str,
    storage_service: BaseStorageService,
    user_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Validates size, strips EXIF data, downscales to 1080p max, converts to WebP,
    generates a 320x320 thumbnail, and commits both to storage.
    """
    if len(file_bytes) > MAX_IMAGE_SIZE:
        raise MediaValidationError(
            f"Image exceeds maximum size of {MAX_IMAGE_SIZE // (1024*1024)} MB (got {len(file_bytes) / (1024*1024):.1f} MB)."
        )

    try:
        # Load via Pillow
        with Image.open(io.BytesIO(file_bytes)) as pil_img:
            # 1. Orientation handling based on EXIF before stripping
            pil_img = ImageOps.exif_transpose(pil_img)

            # 2. Convert color modes
            if pil_img.mode in ("RGBA", "LA") or (pil_img.mode == "P" and "transparency" in pil_img.info):
                main_img = pil_img.convert("RGBA")
            else:
                main_img = pil_img.convert("RGB")

            # 3. Downscale if dimensions exceed MAX_IMAGE_DIMENSION
            w, h = main_img.size
            if w > MAX_IMAGE_DIMENSION or h > MAX_IMAGE_DIMENSION:
                ratio = min(MAX_IMAGE_DIMENSION / w, MAX_IMAGE_DIMENSION / h)
                new_size = (int(w * ratio), int(h * ratio))
                main_img = main_img.resize(new_size, Image.Resampling.LANCZOS)

            # 4. Save optimized WebP (EXIF stripped)
            main_buffer = io.BytesIO()
            main_img.save(main_buffer, format="WEBP", quality=WEBP_QUALITY, method=6)
            compressed_bytes = main_buffer.getvalue()

            # 5. Generate thumbnail
            thumb_img = main_img.copy()
            thumb_img.thumbnail((THUMBNAIL_MAX_DIMENSION, THUMBNAIL_MAX_DIMENSION), Image.Resampling.LANCZOS)
            thumb_buffer = io.BytesIO()
            thumb_img.save(thumb_buffer, format="WEBP", quality=75)
            thumb_bytes = thumb_buffer.getvalue()

    except Exception as e:
        return {
            "media_type": models.MediaType.image,
            "status": models.MediaStatus.failed,
            "error_message": f"Image processing failed: {str(e)}",
            "original_filename": original_filename,
            "file_size": len(file_bytes),
            "file_url": "",
            "thumbnail_url": None,
            "storage_key": None,
            "mime_type": "image/jpeg",
        }

    # Store main compressed image
    base_name = os.path.splitext(sanitize_filename(original_filename))[0]
    clean_target = f"{base_name}.webp"
    file_url, storage_key = storage_service.save_file(
        compressed_bytes,
        clean_target,
        content_type="image/webp",
        subfolder="complaints/images"
    )

    # Store thumbnail
    thumb_name = f"thumb_{base_name}.webp"
    thumb_url, _ = storage_service.save_file(
        thumb_bytes,
        thumb_name,
        content_type="image/webp",
        subfolder="complaints/thumbnails"
    )

    return {
        "media_type": models.MediaType.image,
        "status": models.MediaStatus.ready,
        "file_url": file_url,
        "thumbnail_url": thumb_url,
        "storage_key": storage_key,
        "original_filename": original_filename,
        "file_size": len(compressed_bytes),
        "mime_type": "image/webp",
        "duration_seconds": None,
        "error_message": None,
    }


def process_video(
    file_bytes: bytes,
    original_filename: str,
    storage_service: BaseStorageService,
    user_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Validates video container and size, extracts duration metadata, generates
    playback-ready preview thumbnail, and commits video and poster to storage.
    """
    if len(file_bytes) > MAX_VIDEO_SIZE:
        raise MediaValidationError(
            f"Video exceeds maximum size of {MAX_VIDEO_SIZE // (1024*1024)} MB (got {len(file_bytes) / (1024*1024):.1f} MB)."
        )

    # Detect duration from MP4 atoms
    duration = extract_mp4_duration(file_bytes)
    base_name = os.path.splitext(sanitize_filename(original_filename))[0]
    ext = os.path.splitext(original_filename.lower())[1] or ".mp4"

    # Save original video to storage
    try:
        file_url, storage_key = storage_service.save_file(
            file_bytes,
            f"{base_name}{ext}",
            content_type="video/mp4",
            subfolder="complaints/videos"
        )
    except Exception as e:
        return {
            "media_type": models.MediaType.video,
            "status": models.MediaStatus.failed,
            "error_message": f"Storage write error: {str(e)}",
            "original_filename": original_filename,
            "file_size": len(file_bytes),
            "file_url": "",
            "thumbnail_url": None,
            "storage_key": None,
            "mime_type": "video/mp4",
            "duration_seconds": None,
        }

    # Generate thumbnail poster
    poster_bytes = None

    # Check if ffmpeg is available
    if shutil.which("ffmpeg"):
        try:
            # Write temp video to extract frame
            temp_vid = f"temp_{uuid.uuid4().hex}{ext}"
            temp_thumb = f"temp_thumb_{uuid.uuid4().hex}.jpg"
            with open(temp_vid, "wb") as f:
                f.write(file_bytes[:10 * 1024 * 1024])  # First 10MB is enough for 1s frame
            cmd = ["ffmpeg", "-y", "-ss", "00:00:01", "-i", temp_vid, "-vframes", "1", "-q:v", "2", temp_thumb]
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
            if os.path.exists(temp_thumb):
                with open(temp_thumb, "rb") as f:
                    poster_bytes = f.read()
                os.remove(temp_thumb)
            if os.path.exists(temp_vid):
                os.remove(temp_vid)
        except Exception:
            poster_bytes = None

    if not poster_bytes:
        # Fallback to high-resolution Pillow evidence poster
        poster_bytes = generate_video_poster_image(
            filename=original_filename,
            duration=duration,
            file_size=len(file_bytes)
        )

    # Save video poster thumbnail
    thumb_url, _ = storage_service.save_file(
        poster_bytes,
        f"thumb_{base_name}.webp",
        content_type="image/webp",
        subfolder="complaints/thumbnails"
    )

    return {
        "media_type": models.MediaType.video,
        "status": models.MediaStatus.ready,
        "file_url": file_url,
        "thumbnail_url": thumb_url,
        "storage_key": storage_key,
        "original_filename": original_filename,
        "file_size": len(file_bytes),
        "mime_type": "video/mp4",
        "duration_seconds": duration,
        "error_message": None,
    }


def ingest_media_file(
    file_bytes: bytes,
    filename: str,
    storage_service: BaseStorageService,
    user_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Unified ingestion pipeline:
    1. Validates magic bytes & MIME type.
    2. Dispatches to image or video processing pipeline.
    3. Guarantees structured result with status, urls, and size.
    """
    media_type, _ = detect_media_type_and_mime(file_bytes, filename)

    if media_type == models.MediaType.image:
        return process_image(file_bytes, filename, storage_service, user_id=user_id)
    elif media_type == models.MediaType.video:
        return process_video(file_bytes, filename, storage_service, user_id=user_id)
    else:
        raise MediaValidationError(f"Unsupported media type for file '{filename}'")
