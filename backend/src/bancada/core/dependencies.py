
from base64 import b64decode
from binascii import Error as Base64Error
from collections.abc import Generator
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from bancada.core.passwords import password_hasher
from bancada.database.session import SessionLocal
from bancada.models import User

BASIC_CHALLENGE = 'Basic realm="Bancada", charset="UTF-8"'


class BancadaHTTPBasic(HTTPBasic):
    async def __call__(self, request: Request) -> HTTPBasicCredentials:
        scheme, _, encoded = request.headers.get("Authorization", "").partition(" ")
        if scheme.lower() == "basic":
            try:
                username, separator, password = b64decode(
                    encoded, validate=True
                ).decode("utf-8").partition(":")
                if separator:
                    return HTTPBasicCredentials(username=username, password=password)
            except (Base64Error, ValueError):
                pass
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas.",
            headers={"WWW-Authenticate": BASIC_CHALLENGE},
        )


basic_credentials = BancadaHTTPBasic(realm="Bancada")


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


def get_authenticated_user(
    credentials: Annotated[HTTPBasicCredentials, Depends(basic_credentials)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    user = db.scalar(
        select(User).where(
            func.lower(User.email) == func.lower(credentials.username.strip()),
            User.is_active.is_(True),
        )
    )
    if (
        user is None
        or user.password_hash is None
        or not password_hasher.verify(credentials.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas.",
            headers={"WWW-Authenticate": BASIC_CHALLENGE},
        )
    return user


def require_platform_admin(
    user: Annotated[User, Depends(get_authenticated_user)],
) -> None:
    if not user.is_platform_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas administradores da plataforma podem listar empresas.",
        )
