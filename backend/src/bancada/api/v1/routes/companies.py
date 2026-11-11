from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from bancada.core.dependencies import get_authenticated_user, get_db, require_platform_admin
from bancada.models import CompanyRole, User
from bancada.modules.companies.service import (
    AdminEmailAlreadyRegistered,
    delete_company,
    list_active_companies,
    register_company,
    update_company,
)
from bancada.schemas.companies import CompanyCreate, CompanyRead, CompanyUpdate

router = APIRouter(prefix="/companies", tags=["companies"])


@router.get(
    "",
    response_model=list[CompanyRead],
    dependencies=[Depends(require_platform_admin)],
)
def list_companies(
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=2_147_483_647)] = 0,
) -> list[CompanyRead]:
    companies = list_active_companies(db, limit=limit, offset=offset)
    return [CompanyRead.model_validate(company) for company in companies]


@router.post("/register", response_model=CompanyRead, status_code=status.HTTP_201_CREATED)
def create_company(data: CompanyCreate, db: Annotated[Session, Depends(get_db)]) -> CompanyRead:
    try:
        company = register_company(db, data)
    except AdminEmailAlreadyRegistered:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Não foi possível cadastrar com esse e-mail.",
        ) from None
    return CompanyRead.model_validate(company)


@router.delete("/delete/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_company(
    company_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_authenticated_user)],
) -> Response:
    if user.role != CompanyRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas administradores da assistência podem excluir a empresa.",
        )
    if company_id != user.company_id or not delete_company(db, user.company_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Empresa não encontrada.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/edit/{company_id}", response_model=CompanyRead)
def replace_company(
    company_id: UUID,
    data: CompanyUpdate,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_authenticated_user)],
) -> CompanyRead:
    if user.role != CompanyRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas administradores da assistência podem editar a empresa.",
        )
    if company_id != user.company_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Empresa não encontrada.")

    company = update_company(db, user.company_id, data)
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Empresa não encontrada.")
    return CompanyRead.model_validate(company)
