import os
import uuid
import re
from abc import ABC, abstractmethod
from typing import Optional, Tuple, Dict, Any

# Base Storage Interface
class BaseStorageService(ABC):
    @abstractmethod
    def save_file(
        self,
        file_bytes: bytes,
        filename: str,
        content_type: str,
        subfolder: str = "complaints"
    ) -> Tuple[str, str]:
        """
        Saves file directly to storage.
        Returns (access_url, storage_key).
        """
        pass

    @abstractmethod
    def generate_presigned_upload(
        self,
        filename: str,
        content_type: str,
        file_size: int,
        subfolder: str = "complaints",
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generates a direct upload ticket/url with ownership tracking and size enforcement.
        Returns dictionary with upload_url, public_url, storage_key, method, headers.
        """
        pass

    @abstractmethod
    def get_access_url(self, storage_key: str, expires_in: int = 3600) -> str:
        """
        Generates an authorized/signed download URL or local access path.
        """
        pass

    @abstractmethod
    def verify_upload(self, storage_key: str, expected_size: Optional[int] = None) -> Dict[str, Any]:
        """
        Verifies that uploaded file exists in storage and matches size before database attachment.
        Returns metadata: { exists: bool, size: int, content_type: str }
        """
        pass

    @abstractmethod
    def delete_file(self, storage_key: str) -> bool:
        """
        Deletes a file from storage.
        """
        pass


def sanitize_filename(filename: str) -> str:
    """Strip dangerous path traversal characters and normalize filename."""
    base = os.path.basename(filename)
    clean = re.sub(r'[^a-zA-Z0-9_.-]', '_', base)
    return clean or "upload"


class LocalStorageService(BaseStorageService):
    def __init__(self, base_dir: str = "uploads", base_url: str = "/uploads"):
        self.base_dir = base_dir
        self.base_url = base_url
        os.makedirs(self.base_dir, exist_ok=True)

    def _get_secure_key(self, filename: str, subfolder: str, user_id: Optional[str] = None) -> str:
        clean_name = sanitize_filename(filename)
        unique_id = uuid.uuid4().hex
        ext = os.path.splitext(clean_name)[1]
        owner_prefix = f"u_{user_id[:8]}" if user_id else "gen"
        key = f"{subfolder}/{owner_prefix}_{unique_id}{ext}"
        return key

    def save_file(
        self,
        file_bytes: bytes,
        filename: str,
        content_type: str,
        subfolder: str = "complaints"
    ) -> Tuple[str, str]:
        storage_key = self._get_secure_key(filename, subfolder)
        filepath = os.path.join(self.base_dir, storage_key)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)

        with open(filepath, "wb") as f:
            f.write(file_bytes)

        access_url = f"{self.base_url}/{storage_key.replace(os.sep, '/')}"
        return access_url, storage_key

    def generate_presigned_upload(
        self,
        filename: str,
        content_type: str,
        file_size: int,
        subfolder: str = "complaints",
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        storage_key = self._get_secure_key(filename, subfolder, user_id=user_id)
        # For local mode, direct upload endpoint on API server
        upload_url = f"/complaints/media/upload-direct?storage_key={storage_key}"
        access_url = f"{self.base_url}/{storage_key.replace(os.sep, '/')}"

        return {
            "upload_url": upload_url,
            "access_url": access_url,
            "storage_key": storage_key,
            "method": "POST",
            "headers": {"Content-Type": content_type},
            "max_file_size": file_size,
        }

    def get_access_url(self, storage_key: str, expires_in: int = 3600) -> str:
        norm_key = storage_key.replace("\\", "/").lstrip("/")
        return f"{self.base_url}/{norm_key}"

    def verify_upload(self, storage_key: str, expected_size: Optional[int] = None) -> Dict[str, Any]:
        filepath = os.path.join(self.base_dir, storage_key)
        if not os.path.exists(filepath):
            return {"exists": False, "size": 0, "content_type": ""}
        actual_size = os.path.getsize(filepath)
        size_matches = True
        if expected_size is not None and abs(actual_size - expected_size) > 1024:
            size_matches = False
        return {
            "exists": True,
            "size": actual_size,
            "size_matches": size_matches,
            "storage_key": storage_key,
        }

    def delete_file(self, storage_key: str) -> bool:
        filepath = os.path.join(self.base_dir, storage_key)
        try:
            if os.path.exists(filepath):
                os.remove(filepath)
                return True
        except Exception:
            return False
        return False


class S3StorageService(BaseStorageService):
    def __init__(self):
        self.bucket = os.getenv("S3_BUCKET_NAME", "civicpulse-media")
        self.region = os.getenv("S3_REGION", "auto")
        self.endpoint_url = os.getenv("S3_ENDPOINT_URL")  # e.g., Cloudflare R2 endpoint
        self.access_key = os.getenv("S3_ACCESS_KEY_ID")
        self.secret_key = os.getenv("S3_SECRET_ACCESS_KEY")
        self.public_cdn_url = os.getenv("CDN_BASE_URL", "").rstrip("/")

    def _get_client(self):
        try:
            import boto3
            from botocore.config import Config
        except ImportError:
            raise RuntimeError("boto3 is required for S3StorageService. Install boto3 or set STORAGE_DRIVER=local.")

        return boto3.client(
            "s3",
            endpoint_url=self.endpoint_url,
            aws_access_key_id=self.access_key,
            aws_secret_access_key=self.secret_key,
            region_name=self.region,
            config=Config(signature_version="s3v4")
        )

    def _get_secure_key(self, filename: str, subfolder: str, user_id: Optional[str] = None) -> str:
        clean_name = sanitize_filename(filename)
        unique_id = uuid.uuid4().hex
        ext = os.path.splitext(clean_name)[1]
        owner_prefix = f"u_{user_id[:8]}" if user_id else "gen"
        return f"{subfolder}/{owner_prefix}_{unique_id}{ext}"

    def save_file(
        self,
        file_bytes: bytes,
        filename: str,
        content_type: str,
        subfolder: str = "complaints"
    ) -> Tuple[str, str]:
        s3 = self._get_client()
        storage_key = self._get_secure_key(filename, subfolder)

        s3.put_object(
            Bucket=self.bucket,
            Key=storage_key,
            Body=file_bytes,
            ContentType=content_type,
        )

        access_url = self.get_access_url(storage_key)
        return access_url, storage_key

    def generate_presigned_upload(
        self,
        filename: str,
        content_type: str,
        file_size: int,
        subfolder: str = "complaints",
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        s3 = self._get_client()
        storage_key = self._get_secure_key(filename, subfolder, user_id=user_id)

        # Generate presigned PUT URL with content-type restriction
        presigned_url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.bucket,
                "Key": storage_key,
                "ContentType": content_type,
            },
            ExpiresIn=900,  # 15 minutes
        )

        access_url = self.get_access_url(storage_key)
        return {
            "upload_url": presigned_url,
            "access_url": access_url,
            "storage_key": storage_key,
            "method": "PUT",
            "headers": {"Content-Type": content_type},
            "max_file_size": file_size,
        }

    def get_access_url(self, storage_key: str, expires_in: int = 3600) -> str:
        if self.public_cdn_url:
            return f"{self.public_cdn_url}/{storage_key}"

        # Otherwise generate secure signed GET URL
        s3 = self._get_client()
        return s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": storage_key},
            ExpiresIn=expires_in,
        )

    def verify_upload(self, storage_key: str, expected_size: Optional[int] = None) -> Dict[str, Any]:
        s3 = self._get_client()
        try:
            head = s3.head_object(Bucket=self.bucket, Key=storage_key)
            actual_size = head.get("ContentLength", 0)
            content_type = head.get("ContentType", "")
            size_matches = True
            if expected_size is not None and abs(actual_size - expected_size) > 2048:
                size_matches = False

            return {
                "exists": True,
                "size": actual_size,
                "size_matches": size_matches,
                "content_type": content_type,
                "storage_key": storage_key,
            }
        except Exception:
            return {"exists": False, "size": 0, "content_type": ""}

    def delete_file(self, storage_key: str) -> bool:
        s3 = self._get_client()
        try:
            s3.delete_object(Bucket=self.bucket, Key=storage_key)
            return True
        except Exception:
            return False


def get_storage_service() -> BaseStorageService:
    driver = os.getenv("STORAGE_DRIVER", "local").lower()
    if driver == "s3":
        return S3StorageService()
    return LocalStorageService()
