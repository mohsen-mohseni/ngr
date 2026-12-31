"""Operational commands.

python -m app.cli seed                     # idempotent: admin user, settings, countries, taxonomy, pages, services
python -m app.cli create-admin EMAIL NAME  # prompts for a password
"""

import getpass
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.core.config import get_settings
from app.core.db import SessionLocal, utcnow
from app.core.enums import Role, ServiceCategory, ServiceKind
from app.core.security import hash_password
from app.modules.academic.models import Country, ResearchField
from app.modules.auth.models import User
from app.modules.catalog.models import PackageItem, Service
from app.modules.content.models import Page
from app.modules.settings import service as site_settings

COUNTRIES = [
    ("DE", "germany", "Germany", "آلمان"),
    ("NL", "netherlands", "Netherlands", "هلند"),
    ("SE", "sweden", "Sweden", "سوئد"),
    ("FI", "finland", "Finland", "فنلاند"),
    ("DK", "denmark", "Denmark", "دانمارک"),
    ("NO", "norway", "Norway", "نروژ"),
    ("IT", "italy", "Italy", "ایتالیا"),
    ("FR", "france", "France", "فرانسه"),
    ("ES", "spain", "Spain", "اسپانیا"),
    ("AT", "austria", "Austria", "اتریش"),
    ("CH", "switzerland", "Switzerland", "سوئیس"),
    ("BE", "belgium", "Belgium", "بلژیک"),
    ("IE", "ireland", "Ireland", "ایرلند"),
    ("GB", "united-kingdom", "United Kingdom", "انگلستان"),
    ("US", "united-states", "United States", "آمریکا"),
    ("CA", "canada", "Canada", "کانادا"),
    ("AU", "australia", "Australia", "استرالیا"),
    ("NZ", "new-zealand", "New Zealand", "نیوزیلند"),
    ("JP", "japan", "Japan", "ژاپن"),
    ("KR", "south-korea", "South Korea", "کره جنوبی"),
    ("HU", "hungary", "Hungary", "مجارستان"),
    ("PL", "poland", "Poland", "لهستان"),
    ("PT", "portugal", "Portugal", "پرتغال"),
    ("TR", "turkey", "Turkey", "ترکیه"),
]

RESEARCH_FIELDS: list[tuple[str, str, str, list[tuple[str, str, str]]]] = [
    (
        "computer-science",
        "Computer Science",
        "علوم کامپیوتر",
        [
            ("machine-learning", "Machine Learning", "یادگیری ماشین"),
            ("computer-vision", "Computer Vision", "بینایی ماشین"),
            ("natural-language-processing", "Natural Language Processing", "پردازش زبان طبیعی"),
            ("software-engineering", "Software Engineering", "مهندسی نرم‌افزار"),
            ("cybersecurity", "Cybersecurity", "امنیت سایبری"),
            ("distributed-systems", "Distributed Systems", "سیستم‌های توزیع‌شده"),
        ],
    ),
    (
        "electrical-engineering",
        "Electrical Engineering",
        "مهندسی برق",
        [
            ("power-systems", "Power Systems", "سیستم‌های قدرت"),
            ("telecommunications", "Telecommunications", "مخابرات"),
            ("control-systems", "Control Systems", "کنترل"),
            ("electronics", "Electronics", "الکترونیک"),
        ],
    ),
    (
        "mechanical-engineering",
        "Mechanical Engineering",
        "مهندسی مکانیک",
        [
            ("robotics", "Robotics", "رباتیک"),
            ("fluid-mechanics", "Fluid Mechanics", "مکانیک سیالات"),
            ("materials", "Materials Science", "علم مواد"),
        ],
    ),
    (
        "civil-engineering",
        "Civil Engineering",
        "مهندسی عمران",
        [
            ("structural-engineering", "Structural Engineering", "سازه"),
            ("environmental-engineering", "Environmental Engineering", "مهندسی محیط زیست"),
        ],
    ),
    (
        "life-sciences",
        "Life Sciences",
        "علوم زیستی",
        [
            ("molecular-biology", "Molecular Biology", "زیست‌شناسی مولکولی"),
            ("neuroscience", "Neuroscience", "علوم اعصاب"),
            ("bioinformatics", "Bioinformatics", "بیوانفورماتیک"),
        ],
    ),
    (
        "medicine-health",
        "Medicine & Health",
        "پزشکی و سلامت",
        [
            ("public-health", "Public Health", "سلامت عمومی"),
            ("pharmacology", "Pharmacology", "داروشناسی"),
        ],
    ),
    (
        "physics-chemistry",
        "Physics & Chemistry",
        "فیزیک و شیمی",
        [
            ("physics", "Physics", "فیزیک"),
            ("chemistry", "Chemistry", "شیمی"),
        ],
    ),
    (
        "mathematics-statistics",
        "Mathematics & Statistics",
        "ریاضی و آمار",
        [
            ("applied-mathematics", "Applied Mathematics", "ریاضی کاربردی"),
            ("statistics", "Statistics", "آمار"),
        ],
    ),
    (
        "economics-management",
        "Economics & Management",
        "اقتصاد و مدیریت",
        [
            ("economics", "Economics", "اقتصاد"),
            ("management", "Management", "مدیریت"),
            ("finance", "Finance", "مالی"),
        ],
    ),
    (
        "social-sciences-humanities",
        "Social Sciences & Humanities",
        "علوم انسانی و اجتماعی",
        [
            ("psychology", "Psychology", "روان‌شناسی"),
            ("linguistics", "Linguistics", "زبان‌شناسی"),
            ("education", "Education", "علوم تربیتی"),
        ],
    ),
]

PAGES = [
    ("about", "درباره من", "About me"),
    ("terms", "قوانین و مقررات", "Terms and conditions"),
    ("privacy", "حریم خصوصی", "Privacy policy"),
    ("refund-policy", "سیاست بازپرداخت", "Refund policy"),
]
PLACEHOLDER_FA = "این متن موقت است و باید پیش از انتشار سایت با متن نهایی جایگزین شود."
PLACEHOLDER_EN = "This is placeholder text and must be replaced with the final text before launch."

# (slug, category, name_fa, name_en, revisions) — created inactive and unpriced; the founder prices and activates them.
SERVICES = [
    (
        "strategy-consultation",
        ServiceCategory.APPLICATION_CONSULTING,
        "جلسهٔ مشاورهٔ استراتژی اپلای",
        "Application strategy consultation",
        0,
    ),
    (
        "university-selection",
        ServiceCategory.APPLICATION_CONSULTING,
        "انتخاب دانشگاه و برنامهٔ تحصیلی",
        "University and program selection",
        1,
    ),
    ("sop-writing", ServiceCategory.DOCUMENTS, "نگارش انگیزه‌نامه (SOP)", "Statement of purpose writing", 3),
    ("sop-review", ServiceCategory.DOCUMENTS, "بازبینی و ویرایش SOP", "SOP review and editing", 2),
    ("cv-improvement", ServiceCategory.DOCUMENTS, "بهبود رزومهٔ آکادمیک", "Academic CV improvement", 2),
    ("research-proposal-review", ServiceCategory.DOCUMENTS, "بازبینی پروپوزال پژوهشی", "Research proposal review", 2),
    (
        "supervisor-matching",
        ServiceCategory.PHD_ADMISSIONS,
        "یافتن استاد و موقعیت دکتری",
        "PhD supervisor and position matching",
        1,
    ),
    ("professor-emails", ServiceCategory.ACADEMIC_EMAIL, "نگارش ایمیل به استاد", "Professor email writing", 2),
    ("ielts-mentoring", ServiceCategory.LANGUAGE, "منتورینگ آیلتس", "IELTS mentoring session", 0),
    ("toefl-mentoring", ServiceCategory.LANGUAGE, "منتورینگ تافل", "TOEFL mentoring session", 0),
    ("mock-interview", ServiceCategory.INTERVIEW, "مصاحبهٔ آزمایشی", "Mock interview", 0),
]
PACKAGES = [
    (
        "full-phd-package",
        "پکیج کامل اپلای دکتری",
        "Full PhD application package",
        [
            ("strategy-consultation", 1),
            ("supervisor-matching", 1),
            ("sop-writing", 1),
            ("cv-improvement", 1),
            ("professor-emails", 5),
            ("mock-interview", 1),
        ],
    ),
    (
        "full-masters-package",
        "پکیج کامل اپلای ارشد",
        "Full Master's application package",
        [("strategy-consultation", 1), ("university-selection", 1), ("sop-writing", 1), ("cv-improvement", 1)],
    ),
]


def _ensure_admin(db: Session, email: str, password: str, name: str = "Administrator") -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user is None:
        user = User(
            email=email.lower(), full_name=name, password_hash=hash_password(password), email_verified_at=utcnow()
        )
        db.add(user)
        print(f"created admin {email}")
    user.set_roles(sorted({*user.roles, Role.ADMIN.value, Role.MENTOR.value}))
    db.flush()
    return user


def seed(db: Session) -> None:
    settings = get_settings()
    if settings.first_admin_email and settings.first_admin_password:
        admin = _ensure_admin(db, settings.first_admin_email, settings.first_admin_password)
        if not site_settings.get_value(db, "default_mentor_id"):
            site_settings.update(db, {"default_mentor_id": admin.id})

    for code, slug, en, fa in COUNTRIES:
        if db.scalar(select(Country).where(Country.code == code)) is None:
            db.add(Country(code=code, slug=slug, name_en=en, name_fa=fa))

    for order, (slug, en, fa, children) in enumerate(RESEARCH_FIELDS):
        parent = db.scalar(select(ResearchField).where(ResearchField.slug == slug))
        if parent is None:
            parent = ResearchField(slug=slug, name_en=en, name_fa=fa, sort_order=order)
            db.add(parent)
            db.flush()
        for child_order, (child_slug, child_en, child_fa) in enumerate(children):
            if db.scalar(select(ResearchField).where(ResearchField.slug == child_slug)) is None:
                db.add(
                    ResearchField(
                        slug=child_slug, name_en=child_en, name_fa=child_fa, parent_id=parent.id, sort_order=child_order
                    )
                )

    for slug, title_fa, title_en in PAGES:
        if db.scalar(select(Page).where(Page.slug == slug)) is None:
            db.add(
                Page(slug=slug, title_fa=title_fa, title_en=title_en, body_fa=PLACEHOLDER_FA, body_en=PLACEHOLDER_EN)
            )

    by_slug: dict[str, Service] = {}
    for index, (slug, category, name_fa, name_en, revisions) in enumerate(SERVICES):
        service = db.scalar(select(Service).where(Service.slug == slug))
        if service is None:
            service = Service(
                slug=slug,
                kind=ServiceKind.SERVICE,
                category=category,
                name_fa=name_fa,
                name_en=name_en,
                revisions_included=revisions,
                is_active=False,
                sort_order=index * 10,
            )
            db.add(service)
            db.flush()
        by_slug[slug] = service
    for index, (slug, name_fa, name_en, components) in enumerate(PACKAGES):
        if db.scalar(select(Service).where(Service.slug == slug)) is None:
            package = Service(
                slug=slug,
                kind=ServiceKind.PACKAGE,
                category=ServiceCategory.PHD_ADMISSIONS if "phd" in slug else ServiceCategory.APPLICATION_CONSULTING,
                name_fa=name_fa,
                name_en=name_en,
                requires_request=True,
                validity_days=180,
                is_active=False,
                sort_order=1000 + index,
                package_items=[PackageItem(service_id=by_slug[s].id, quantity=q) for s, q in components],
            )
            db.add(package)

    db.commit()
    print("seed complete")


def create_admin(db: Session, email: str, name: str) -> None:
    password = getpass.getpass("Password (12+ characters): ")
    if len(password) < 12:
        print("Password too short", file=sys.stderr)
        raise SystemExit(1)
    _ensure_admin(db, email, password, name)
    db.commit()


def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] not in {"seed", "create-admin"}:
        print(__doc__, file=sys.stderr)
        return 2
    with SessionLocal() as db:
        if argv[1] == "seed":
            seed(db)
        else:
            if len(argv) < 4:
                print("usage: python -m app.cli create-admin EMAIL 'Full Name'", file=sys.stderr)
                return 2
            create_admin(db, argv[2], argv[3])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
