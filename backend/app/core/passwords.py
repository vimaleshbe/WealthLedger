"""Password hashing and validation for database-backed logins.

Passwords are stored as ``scrypt`` hashes with a per-user random salt. The
format is ``scrypt$n$r$p$salt_b64$hash_b64`` so parameters can be raised later
without invalidating existing hashes.
"""

import base64
import binascii
import hashlib
import hmac
import secrets

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 64
_SCRYPT_MAXMEM = 64 * 1024 * 1024

_WEAK_PASSWORDS = frozenset(
    {
        "12345678",
        "changeme",
        "change-me",
        "change-me-to-a-long-random-password",
        "password",
        "password123",
        "portfolio",
    }
)


class PasswordValidationError(ValueError):
    pass


def validate_password(password: str) -> None:
    """Reject passwords that are too short, too long, or obviously weak."""
    if len(password) < 8:
        raise PasswordValidationError("Password must be at least 8 characters long.")
    if len(password) > 512:
        raise PasswordValidationError("Password must be at most 512 characters long.")
    if password.lower() in _WEAK_PASSWORDS:
        raise PasswordValidationError(
            "Password is too common. Choose a stronger password."
        )


def _b64encode(value: bytes) -> str:
    return base64.b64encode(value).decode("ascii")


def _b64decode(value: str) -> bytes:
    return base64.b64decode(value.encode("ascii"), validate=True)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
        maxmem=_SCRYPT_MAXMEM,
    )
    return (
        f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}"
        f"${_b64encode(salt)}${_b64encode(derived)}"
    )


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt_b64, hash_b64 = stored.split("$")
        if scheme != "scrypt":
            return False
        salt = _b64decode(salt_b64)
        expected = _b64decode(hash_b64)
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(expected),
            maxmem=_SCRYPT_MAXMEM,
        )
    except (ValueError, TypeError, binascii.Error, MemoryError):
        return False
    return hmac.compare_digest(derived, expected)


_dummy_hash: str | None = None


def dummy_hash() -> str:
    """A valid hash used to equalize timing when a username does not exist."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_password(secrets.token_urlsafe(32))
    return _dummy_hash
