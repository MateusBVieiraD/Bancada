from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from bancada.core.dependencies import get_authenticated_user, get_db
from bancada.models import Company, CompanyRole, User
from bancada.modules.users.invitation_mail import InvitationMailUnavailable
from bancada.modules.users.service import (
    InvalidUserInvitation,
    UserEmailAlreadyRegistered,
    accept_invitation,
    create_user,
    deactivate_user,
    get_managed_user,
    issue_invitation,
    list_company_users,
    update_user,
)
from bancada.schemas.users import UserCreate, UserInvitationAccept, UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])
DbSession = Annotated[Session, Depends(get_db)]


def require_company_admin(
    user: Annotated[User, Depends(get_authenticated_user)],
    db: DbSession,
) -> User:
    if user.role != CompanyRole.ADMIN or not db.scalar(
        select(Company.is_active).where(Company.id == user.company_id)
    ):
        raise HTTPException(status_code=403, detail="Apenas administradores de empresas ativas.")
    return user


CompanyAdmin = Annotated[User, Depends(require_company_admin)]


def require_company_admin_for_write(admin: CompanyAdmin, db: DbSession) -> User:
    # Serialize team changes so concurrent requests cannot remove both administrators.
    company_id = db.scalar(
        select(Company.id)
        .where(Company.id == admin.company_id, Company.is_active.is_(True))
        .with_for_update()
    )
    if company_id is None:
        raise HTTPException(status_code=403, detail="Apenas administradores de empresas ativas.")
    db.refresh(admin)
    if not admin.is_active or admin.role != CompanyRole.ADMIN:
        raise HTTPException(status_code=403, detail="Apenas administradores de empresas ativas.")
    return admin


CompanyAdminForWrite = Annotated[User, Depends(require_company_admin_for_write)]


def managed_user(db: Session, admin: User, user_id: UUID) -> User:
    user = get_managed_user(db, admin.company_id, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return user


@router.get("", response_model=list[UserRead])
def list_users(
    db: DbSession,
    admin: CompanyAdmin,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=2_147_483_647)] = 0,
) -> list[UserRead]:
    users = list_company_users(db, admin.company_id, limit=limit, offset=offset)
    return [UserRead.model_validate(user) for user in users]


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register_user(data: UserCreate, db: DbSession, admin: CompanyAdminForWrite) -> UserRead:
    try:
        user = create_user(db, admin.company_id, data)
    except UserEmailAlreadyRegistered:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from None
    except InvitationMailUnavailable as error:
        raise HTTPException(status_code=503, detail=str(error)) from None
    return UserRead.model_validate(user)


@router.post("/invitations/accept", status_code=status.HTTP_204_NO_CONTENT)
def activate_invited_user(data: UserInvitationAccept, db: DbSession) -> Response:
    try:
        accept_invitation(db, data)
    except InvalidUserInvitation:
        raise HTTPException(status_code=400, detail="Convite inválido ou expirado.") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{user_id}/invitations/resend", status_code=status.HTTP_204_NO_CONTENT)
def resend_invitation(user_id: UUID, db: DbSession, admin: CompanyAdminForWrite) -> Response:
    user = managed_user(db, admin, user_id)
    try:
        issue_invitation(db, user)
    except InvalidUserInvitation:
        raise HTTPException(status_code=409, detail="O usuário já definiu a senha.") from None
    except InvitationMailUnavailable as error:
        raise HTTPException(status_code=503, detail=str(error)) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/edit/{user_id}", response_model=UserRead)
def replace_user(user_id: UUID, data: UserUpdate, db: DbSession, admin: CompanyAdminForWrite) -> UserRead:
    user = managed_user(db, admin, user_id)
    if user.id == admin.id and data.role != CompanyRole.ADMIN:
        raise HTTPException(status_code=409, detail="Você não pode remover seu próprio papel de administrador.")
    try:
        updated = update_user(db, user, data)
    except UserEmailAlreadyRegistered:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado.") from None
    return UserRead.model_validate(updated)


@router.delete("/delete/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_user(user_id: UUID, db: DbSession, admin: CompanyAdminForWrite) -> Response:
    user = managed_user(db, admin, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=409, detail="Você não pode desativar sua própria conta.")
    deactivate_user(db, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
