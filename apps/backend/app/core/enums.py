from enum import StrEnum


class Role(StrEnum):
    STUDENT = "student"
    MENTOR = "mentor"
    ADMIN = "admin"


class Locale(StrEnum):
    FA = "fa"
    EN = "en"


class DegreeLevel(StrEnum):
    BACHELOR = "bachelor"
    MASTER = "master"
    PHD = "phd"
    POSTDOC = "postdoc"


class ServiceKind(StrEnum):
    SERVICE = "service"
    PACKAGE = "package"


class ServiceCategory(StrEnum):
    APPLICATION_CONSULTING = "application_consulting"
    DOCUMENTS = "documents"
    PHD_ADMISSIONS = "phd_admissions"
    LANGUAGE = "language"
    INTERVIEW = "interview"
    ACADEMIC_EMAIL = "academic_email"
    OTHER = "other"


class Currency(StrEnum):
    IRR = "IRR"
    EUR = "EUR"


class OrderStatus(StrEnum):
    PENDING_PAYMENT = "pending_payment"
    AWAITING_VERIFICATION = "awaiting_verification"
    PAID = "paid"
    CANCELLED = "cancelled"
    REFUNDED = "refunded"


class OrderItemStatus(StrEnum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    DELIVERED = "delivered"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ServiceRequestStatus(StrEnum):
    SUBMITTED = "submitted"
    QUOTED = "quoted"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class PaymentMethod(StrEnum):
    ZARINPAL = "zarinpal"
    MANUAL_TRANSFER = "manual_transfer"


class PaymentStatus(StrEnum):
    INITIATED = "initiated"
    PENDING_VERIFICATION = "pending_verification"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    REJECTED = "rejected"
    REFUNDED = "refunded"


class SessionStatus(StrEnum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    NO_SHOW = "no_show"


class DocumentKind(StrEnum):
    CV = "cv"
    SOP = "sop"
    RESEARCH_PROPOSAL = "research_proposal"
    MOTIVATION_LETTER = "motivation_letter"
    PERSONAL_STATEMENT = "personal_statement"
    RECOMMENDATION_LETTER = "recommendation_letter"
    TRANSCRIPT = "transcript"
    LANGUAGE_CERTIFICATE = "language_certificate"
    EMAIL_DRAFT = "email_draft"
    DELIVERABLE = "deliverable"
    RECEIPT = "receipt"
    OTHER = "other"


class ApplicationStatus(StrEnum):
    RESEARCHING = "researching"
    PREPARING = "preparing"
    SUBMITTED = "submitted"
    INTERVIEW = "interview"
    OFFER = "offer"
    REJECTED = "rejected"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    WITHDRAWN = "withdrawn"


class ContactStatus(StrEnum):
    DRAFT = "draft"
    SENT = "sent"
    REPLIED = "replied"
    NO_REPLY = "no_reply"
    FOLLOW_UP = "follow_up"


class ContactChannel(StrEnum):
    EMAIL = "email"
    OTHER = "other"


class FundingStatus(StrEnum):
    FULLY_FUNDED = "fully_funded"
    PARTIALLY_FUNDED = "partially_funded"
    SELF_FUNDED = "self_funded"
    UNKNOWN = "unknown"


class FundingType(StrEnum):
    SALARIED = "salaried"
    SCHOLARSHIP = "scholarship"
    ASSISTANTSHIP = "assistantship"
    OTHER = "other"


class AcademicTitle(StrEnum):
    PROFESSOR = "professor"
    ASSOCIATE_PROFESSOR = "associate_professor"
    ASSISTANT_PROFESSOR = "assistant_professor"
    LECTURER = "lecturer"
    RESEARCHER = "researcher"
    OTHER = "other"


class AcceptingStudents(StrEnum):
    YES = "yes"
    NO = "no"
    UNKNOWN = "unknown"


class LanguageTest(StrEnum):
    IELTS = "ielts"
    TOEFL = "toefl"
    DUOLINGO = "duolingo"
    PTE = "pte"
    GRE = "gre"
    GMAT = "gmat"
    OTHER = "other"


class LeadKind(StrEnum):
    CONTACT = "contact"
    FREE_CONSULTATION = "free_consultation"


class LeadStatus(StrEnum):
    NEW = "new"
    IN_PROGRESS = "in_progress"
    CLOSED = "closed"


class ArticleStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class DiscountType(StrEnum):
    PERCENT = "percent"
    FIXED = "fixed"


class TokenPurpose(StrEnum):
    VERIFY_EMAIL = "verify_email"
    RESET_PASSWORD = "reset_password"  # noqa: S105


class DeletionRequestStatus(StrEnum):
    PENDING = "pending"
    COMPLETED = "completed"
    REJECTED = "rejected"
