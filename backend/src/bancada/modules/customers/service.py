from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from bancada.models import Customer
from bancada.schemas.customers import CustomerWrite


class CustomerHasDevices(Exception):
    pass


def list_company_customers(db: Session, company_id: UUID, *, limit: int, offset: int) -> list[Customer]:
    statement = (
        select(Customer)
        .where(Customer.company_id == company_id)
        .order_by(Customer.name, Customer.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(statement))


def create_customer(db: Session, company_id: UUID, data: CustomerWrite) -> Customer:
    customer = Customer(company_id=company_id, **data.model_dump())
    db.add(customer)
    db.commit()
    return customer


def update_customer(
    db: Session, company_id: UUID, customer_id: UUID, data: CustomerWrite
) -> Customer | None:
    customer = db.scalar(
        update(Customer)
        .where(Customer.company_id == company_id, Customer.id == customer_id)
        .values(**data.model_dump())
        .returning(Customer)
    )
    if customer is not None:
        db.commit()
    return customer


def delete_customer(db: Session, company_id: UUID, customer_id: UUID) -> bool:
    try:
        deleted_id = db.scalar(
            delete(Customer)
            .where(Customer.company_id == company_id, Customer.id == customer_id)
            .returning(Customer.id)
        )
        if deleted_id is not None:
            db.commit()
    except IntegrityError as error:
        db.rollback()
        constraint = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
        if constraint == "fk_devices_company_customer":
            raise CustomerHasDevices from error
        raise
    return deleted_id is not None
