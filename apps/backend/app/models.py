"""Imports every model so SQLAlchemy metadata (and Alembic autogenerate) sees the full schema."""

from app.core.db import Base
from app.modules.academic.models import (
    Country,
    Department,
    Position,
    Professor,
    Program,
    ResearchField,
    University,
)
from app.modules.applications.models import Application, ChecklistItem, SupervisorContact
from app.modules.audit.models import AuditLog
from app.modules.auth.models import DeletionRequest, OneTimeToken, RefreshToken, User, UserRole
from app.modules.catalog.models import Coupon, PackageItem, Service
from app.modules.content.models import Article, Faq, Page
from app.modules.documents.models import Document
from app.modules.leads.models import Lead
from app.modules.messaging.models import Message, OrderReadState
from app.modules.notifications.models import Notification
from app.modules.orders.models import Order, OrderItem, Review, ServiceRequest
from app.modules.payments.models import Payment
from app.modules.profiles.models import Education, StudentProfile, TestScore
from app.modules.saved.models import SavedItem
from app.modules.sessions.models import MentoringSession
from app.modules.settings.models import SiteSetting

__all__ = [
    "Application",
    "Article",
    "AuditLog",
    "Base",
    "ChecklistItem",
    "Country",
    "Coupon",
    "DeletionRequest",
    "Department",
    "Document",
    "Education",
    "Faq",
    "Lead",
    "MentoringSession",
    "Message",
    "Notification",
    "OneTimeToken",
    "Order",
    "OrderItem",
    "OrderReadState",
    "PackageItem",
    "Page",
    "Payment",
    "Position",
    "Professor",
    "Program",
    "RefreshToken",
    "ResearchField",
    "Review",
    "SavedItem",
    "Service",
    "ServiceRequest",
    "SiteSetting",
    "StudentProfile",
    "SupervisorContact",
    "TestScore",
    "University",
    "User",
    "UserRole",
]
