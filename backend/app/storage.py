"""Media storage for listing photos.

By default uploads are written to the local disk and served from /media. Setting
CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET switches the same endpoint to
Cloudinary (unsigned upload preset), so photos survive restarts and are served by a CDN.
"""
import os
import uuid
from urllib.parse import quote

import httpx

from . import config


class StorageError(RuntimeError):
    """Raised when the configured cloud provider rejects or cannot be reached."""


CONTENT_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


def store_image(data: bytes, ext: str) -> str:
    """Persist an already-validated image and return the URL clients should use."""
    if config.STORAGE_BACKEND == "cloudinary":
        return _store_cloudinary(data, ext)
    return _store_local(data, ext)


def _store_local(data: bytes, ext: str) -> str:
    os.makedirs(config.UPLOAD_DIR, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    with open(os.path.join(config.UPLOAD_DIR, name), "wb") as f:
        f.write(data)
    return f"{config.PUBLIC_BASE_URL}/media/{name}"


def _store_cloudinary(data: bytes, ext: str) -> str:
    cloud = quote(config.CLOUDINARY_CLOUD_NAME, safe="")
    fields = {"upload_preset": config.CLOUDINARY_UPLOAD_PRESET}
    if config.CLOUDINARY_FOLDER:
        fields["folder"] = config.CLOUDINARY_FOLDER
    try:
        res = httpx.post(
            f"https://api.cloudinary.com/v1_1/{cloud}/image/upload",
            data=fields,
            files={"file": (f"listing{ext}", data, CONTENT_TYPES.get(ext, "application/octet-stream"))},
            timeout=20.0,
        )
        res.raise_for_status()
        result = res.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise StorageError(f"Cloud upload failed: {exc}") from exc
    url = result.get("secure_url") or result.get("url")
    if not url:
        raise StorageError("Cloud upload did not return an image URL")
    return str(url)
