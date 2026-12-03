import os
import sys
import tempfile
from pathlib import Path
from secrets import token_hex

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

TMP = Path(tempfile.mkdtemp(prefix="galini-test-"))
os.environ["DATABASE_URL"] = f"sqlite:///{TMP / 'test.db'}"
os.environ["UPLOAD_DIR"] = str(TMP / "uploads")
os.environ["SECRET_KEY"] = "test-secret-key-not-for-production"
os.environ["EVIDENCE_ENCRYPTION_KEY"] = Fernet.generate_key().decode("ascii")
os.environ["EVIDENCE_AUDIT_INTEGRITY_KEY"] = token_hex(32)
os.environ["EVIDENCE_CHECKPOINT_DIR"] = str(TMP / "checkpoints")
os.environ["COOKIE_SECURE"] = "false"
os.environ["ENVIRONMENT"] = "test"

from app.core.config import get_settings

get_settings.cache_clear()
Path(os.environ["UPLOAD_DIR"]).mkdir(parents=True, exist_ok=True)


@pytest.fixture(scope="session")
def client():
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
