from datetime import datetime, timezone
from decimal import Decimal
from unittest import TestCase

from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from bancada.database.base import Base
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
    User,
)


class ServiceOrderModelsTest(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        with self.engine.begin() as connection:
            connection.exec_driver_sql("PRAGMA foreign_keys=ON")
            Base.metadata.create_all(connection)

        self.db = Session(self.engine)
        self.addCleanup(self.db.close)
        self.company_id, self.user_id, self.order_id = self.create_order("local")
        self.other_company_id, self.other_user_id, self.other_order_id = self.create_order("other")

    def create_order(self, name):
        company = Company(name=name)
        self.db.add(company)
        self.db.flush()
        customer = Customer(company_id=company.id, name=name)
        user = User(
            company_id=company.id, name=name, email=f"{name}@example.com",
            role=CompanyRole.TECHNICIAN, password_hash="unused-test-hash",
        )
        self.db.add_all([customer, user])
        self.db.flush()
        device = Device(company_id=company.id, customer_id=customer.id, category="notebook")
        self.db.add(device)
        self.db.flush()
        order = ServiceOrder(
            company_id=company.id, customer_id=customer.id, device_id=device.id,
            number=1, reported_problem="Não liga",
        )
        self.db.add(order)
        self.db.flush()
        return company.id, user.id, order.id

    def assert_constraint_rejects(self, model):
        with self.assertRaises(IntegrityError):
            with self.db.begin_nested():
                self.db.add(model)
                self.db.flush()

    def test_budget_versions_keep_their_own_items_and_approval(self):
        budget = Budget(company_id=self.company_id, service_order_id=self.order_id)
        self.db.add(budget)
        self.db.flush()
        first = BudgetVersion(
            company_id=self.company_id, budget_id=budget.id, author_id=self.user_id, number=1
        )
        second = BudgetVersion(
            company_id=self.company_id, budget_id=budget.id, author_id=self.user_id, number=2
        )
        self.db.add_all([first, second])
        self.db.flush()
        original_item = BudgetItem(
            company_id=self.company_id, budget_version_id=first.id, position=1,
            description="Mão de obra", quantity=1, unit_price=Decimal("99.90"),
        )
        revised_item = BudgetItem(
            company_id=self.company_id, budget_version_id=second.id, position=1,
            description="Mão de obra", quantity=1, unit_price=Decimal("120.00"),
        )
        approval = BudgetApproval(
            company_id=self.company_id, budget_version_id=first.id, token_digest="a" * 64,
            decision="approved", decided_at=datetime.now(timezone.utc),
        )
        self.db.add_all([original_item, revised_item, approval])
        self.db.flush()
        self.db.refresh(original_item)
        self.assertEqual(original_item.unit_price, Decimal("99.90"))
        self.assertEqual(approval.budget_version_id, first.id)
        self.assert_constraint_rejects(BudgetApproval(
            company_id=self.company_id, budget_version_id=first.id, token_digest="b" * 64,
            decision="rejected", decided_at=datetime.now(timezone.utc),
        ))
        self.assert_constraint_rejects(BudgetApproval(
            company_id=self.company_id, budget_version_id=second.id, token_digest="a" * 64,
        ))
        self.assert_constraint_rejects(BudgetItem(
            company_id=self.other_company_id, budget_version_id=first.id, position=2,
            description="Peça", quantity=1, unit_price=Decimal("10.00"),
        ))

    def test_operational_records_require_matching_companies(self):
        self.db.add_all([
            Diagnostic(
                company_id=self.company_id, service_order_id=self.order_id,
                author_id=self.user_id, description="Falha na alimentação",
            ),
            Attachment(
                company_id=self.company_id, service_order_id=self.order_id,
                uploaded_by_id=self.user_id, storage_key="orders/photo.jpg",
                filename="photo.jpg", content_type="image/jpeg", size_bytes=1024,
            ),
            Notification(
                company_id=self.company_id, service_order_id=self.order_id,
                user_id=self.user_id, title="Diagnóstico concluído", body="Consulte a OS.",
            ),
        ])
        self.db.flush()
        self.assert_constraint_rejects(Diagnostic(
            company_id=self.company_id, service_order_id=self.order_id,
            author_id=self.other_user_id, description="Falha na alimentação",
        ))
        self.assert_constraint_rejects(Attachment(
            company_id=self.company_id, service_order_id=self.other_order_id,
            uploaded_by_id=self.user_id, storage_key="orders/other.jpg",
            filename="other.jpg", content_type="image/jpeg", size_bytes=1024,
        ))
        self.assert_constraint_rejects(Notification(
            company_id=self.company_id, user_id=self.other_user_id,
            title="Diagnóstico concluído", body="Consulte a OS.",
        ))
