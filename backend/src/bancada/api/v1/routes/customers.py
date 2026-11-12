from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from bancada.core.dependencies import get_authenticated_user, get_db
from bancada.models import User
from bancada.modules.customers.service import (
    CustomerHasDevices,
    create_customer,
    delete_customer,
    list_company_customers,
    update_customer,
)
from bancada.schemas.customers import CustomerRead, CustomerWrite

router = APIRouter(prefix="/customers", tags=["customers"])
DbSession = Annotated[Session, Depends(get_db)]
AuthenticatedUser = Annotated[User, Depends(get_authenticated_user)]


@router.get("", response_model=list[CustomerRead])
def list_customers(
    db: DbSession,
    user: AuthenticatedUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=2_147_483_647)] = 0,
) -> list[CustomerRead]:
    customers = list_company_customers(db, user.company_id, limit=limit, offset=offset)
    return [CustomerRead.model_validate(customer) for customer in customers]


@router.post("/register", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def register_customer(data: CustomerWrite, db: DbSession, user: AuthenticatedUser) -> CustomerRead:
    customer = create_customer(db, user.company_id, data)
    return CustomerRead.model_validate(customer)


@router.put("/edit/{customer_id}", response_model=CustomerRead)
def replace_customer(
    customer_id: UUID, data: CustomerWrite, db: DbSession, user: AuthenticatedUser
) -> CustomerRead:
    customer = update_customer(db, user.company_id, customer_id, data)
    if customer is None:
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")
    return CustomerRead.model_validate(customer)


@router.delete("/delete/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_customer(customer_id: UUID, db: DbSession, user: AuthenticatedUser) -> Response:
    try:
        deleted = delete_customer(db, user.company_id, customer_id)
    except CustomerHasDevices:
        raise HTTPException(status_code=409, detail="O cliente possui equipamentos vinculados.") from None
    if not deleted:
        raise HTTPException(status_code=404, detail="Cliente não encontrado.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
