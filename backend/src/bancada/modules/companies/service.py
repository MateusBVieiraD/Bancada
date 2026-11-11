from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from bancada.core.passwords import password_hasher
from bancada.models import (
    Attachment,
    Budget,
    BudgetApproval,
    BudgetItem,
    BudgetVersion,
    Company,
    CompanyRole,
    Customer,
    Device,
    Diagnostic,
    Notification,
    ServiceOrder,
    ServiceOrderHistory,
    User,
)
from bancada.schemas.companies import CompanyCreate, CompanyUpdate


class AdminEmailAlreadyRegistered(Exception):
    pass


def list_active_companies(db: Session, *, limit: int, offset: int) -> list[Company]:
    statement = (
        select(Company)
        .where(Company.is_active.is_(True))
        .order_by(Company.name, Company.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(statement))


def update_company(db: Session, company_id: UUID, data: CompanyUpdate) -> Company | None:
    company = db.scalar(
        update(Company)
        .where(Company.id == company_id, Company.is_active.is_(True))
        .values(name=data.name, email=data.email)
        .returning(Company)
    )
    if company is not None:
        db.commit()
    return company


def delete_company(db: Session, company_id: UUID) -> bool:
    company_exists = db.scalar(
        select(Company.id).where(Company.id == company_id).with_for_update()
    )
    if company_exists is None:
        return False

    # Delete dependent records before the rows their foreign keys reference.
    dependent_models = (
        BudgetApproval,
        BudgetItem,
        BudgetVersion,
        Budget,
        Attachment,
        Diagnostic,
        Notification,
        ServiceOrderHistory,
        ServiceOrder,
        Device,
        Customer,
        User,
    )
    try:
        for model in dependent_models:
            db.execute(delete(model).where(model.company_id == company_id))
        db.execute(delete(Company).where(Company.id == company_id))
        db.commit()
    except Exception:
        db.rollback()
        raise
    return True


def register_company(db: Session, data: CompanyCreate) -> Company:
    password_hash = password_hasher.hash(data.admin.password.get_secret_value())
    company = Company(name=data.name, email=data.email)
    admin = User(
        company=company,
        name=data.admin.name,
        email=data.admin.email,
        password_hash=password_hash,
        role=CompanyRole.ADMIN,
    )

    try:
        with db.begin():
            db.add(admin)
    except IntegrityError as error:
        constraint = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
        if constraint == "uq_users_email_lower":
            raise AdminEmailAlreadyRegistered from error
        raise

    return company
