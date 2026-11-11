from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from bancada.core.passwords import password_hasher
from bancada.models import Company, User
from bancada.modules.users.invitation_mail import require_invitation_mail_config, send_invitation
from bancada.schemas.users import UserCreate, UserInvitationAccept, UserUpdate


class UserEmailAlreadyRegistered(Exception):
    pass


class InvalidUserInvitation(Exception):
    pass


def list_company_users(db: Session, company_id: UUID, *, limit: int, offset: int) -> list[User]:
    statement = (
        select(User)
        .where(User.company_id == company_id)
        .order_by(User.name, User.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(statement))


def get_managed_user(db: Session, company_id: UUID, user_id: UUID) -> User | None:
    return db.scalar(
        select(User).where(
            User.id == user_id,
            User.company_id == company_id,
            User.is_platform_admin.is_(False),
        ).with_for_update()
    )


def create_user(db: Session, company_id: UUID, data: UserCreate) -> User:
    user = User(
        company_id=company_id,
        name=data.name,
        email=data.email,
        role=data.role,
        is_active=False,
    )
    issue_invitation(db, user)
    return user


def issue_invitation(db: Session, user: User) -> None:
    if user.password_hash is not None:
        raise InvalidUserInvitation
    require_invitation_mail_config()
    token = token_urlsafe(32)
    user.invitation_token_digest = sha256(token.encode()).hexdigest()
    user.invitation_expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
    email = user.email
    db.add(user)
    _commit_user(db)
    send_invitation(email, token)


def accept_invitation(db: Session, data: UserInvitationAccept) -> None:
    digest = sha256(data.token.get_secret_value().encode()).hexdigest()
    eligible = (
        User.invitation_token_digest == digest,
        User.is_active.is_(False),
        User.password_hash.is_(None),
        User.company.has(Company.is_active.is_(True)),
    )
    user_id = db.scalar(
        select(User.id).where(
            *eligible, User.invitation_expires_at > datetime.now(timezone.utc)
        )
    )
    if user_id is None:
        raise InvalidUserInvitation

    password_hash = password_hasher.hash(data.password.get_secret_value())
    accepted = db.scalar(
        update(User)
        .where(User.id == user_id, *eligible, User.invitation_expires_at > datetime.now(timezone.utc))
        .values(
            password_hash=password_hash,
            is_active=True,
            invitation_token_digest=None,
            invitation_expires_at=None,
        )
        .returning(User.id)
    )
    if accepted is None:
        raise InvalidUserInvitation
    db.commit()


def update_user(db: Session, user: User, data: UserUpdate) -> User:
    if user.email != data.email and user.password_hash is None:
        user.invitation_token_digest = None
        user.invitation_expires_at = None
    user.name = data.name
    user.email = data.email
    user.role = data.role
    _commit_user(db)
    return user


def deactivate_user(db: Session, user: User) -> None:
    user.is_active = False
    user.invitation_token_digest = None
    user.invitation_expires_at = None
    db.commit()


def _commit_user(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        constraint = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
        if constraint == "uq_users_email_lower":
            raise UserEmailAlreadyRegistered from error
        raise
