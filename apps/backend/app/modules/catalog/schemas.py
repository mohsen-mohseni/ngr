from pydantic import BaseModel, Field, model_validator

from app.core.enums import Currency, DiscountType, ServiceCategory, ServiceKind
from app.core.schemas import Money, ORMModel, TrimmedStr, UTCDateTime


class ServiceSummary(ORMModel):
    id: int
    slug: str
    kind: str
    category: str
    name_fa: str
    name_en: str
    summary_fa: str | None
    summary_en: str | None
    price_irr: int | None
    price_eur: int | None
    requires_request: bool
    duration_note_fa: str | None
    duration_note_en: str | None
    revisions_included: int
    validity_days: int | None
    is_featured: bool
    sort_order: int


class PackageItemOut(ORMModel):
    service: ServiceSummary
    quantity: int


class ServiceDetail(ServiceSummary):
    description_fa: str | None
    description_en: str | None
    deliverables_fa: str | None
    deliverables_en: str | None
    seo_title_fa: str | None
    seo_title_en: str | None
    seo_description_fa: str | None
    seo_description_en: str | None
    package_items: list[PackageItemOut]


class AdminServiceOut(ServiceDetail):
    is_active: bool
    created_at: UTCDateTime
    updated_at: UTCDateTime


class PackageItemIn(BaseModel):
    service_id: int
    quantity: int = Field(1, ge=1, le=100)


class ServiceIn(BaseModel):
    slug: str | None = Field(None, max_length=160)
    kind: ServiceKind = ServiceKind.SERVICE
    category: ServiceCategory
    name_fa: TrimmedStr = Field(min_length=2, max_length=200)
    name_en: TrimmedStr = Field(min_length=2, max_length=200)
    summary_fa: str | None = Field(None, max_length=500)
    summary_en: str | None = Field(None, max_length=500)
    description_fa: str | None = None
    description_en: str | None = None
    deliverables_fa: str | None = None
    deliverables_en: str | None = None
    duration_note_fa: str | None = Field(None, max_length=200)
    duration_note_en: str | None = Field(None, max_length=200)
    price_irr: int | None = Field(None, ge=0)
    price_eur: int | None = Field(None, ge=0)
    requires_request: bool = False
    revisions_included: int = Field(0, ge=0, le=50)
    validity_days: int | None = Field(None, ge=1, le=1095)
    is_active: bool = True
    is_featured: bool = False
    sort_order: int = 0
    seo_title_fa: str | None = Field(None, max_length=255)
    seo_title_en: str | None = Field(None, max_length=255)
    seo_description_fa: str | None = Field(None, max_length=500)
    seo_description_en: str | None = Field(None, max_length=500)
    package_items: list[PackageItemIn] = []

    @model_validator(mode="after")
    def _package_rules(self) -> "ServiceIn":
        if self.kind == ServiceKind.PACKAGE:
            # Packages are always sold through a request + quote (decision Q3).
            self.requires_request = True
            if not self.package_items:
                raise ValueError("package_items_required")
        elif self.package_items:
            raise ValueError("package_items_only_for_packages")
        return self


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=50, pattern="^[A-Za-z0-9_-]+$")
    discount_type: DiscountType
    value: int = Field(ge=1)
    currency: Currency | None = None
    max_uses: int | None = Field(None, ge=1)
    expires_at: UTCDateTime | None = None
    is_active: bool = True
    service_ids: list[int] = []

    @model_validator(mode="after")
    def _rules(self) -> "CouponIn":
        self.code = self.code.upper()
        if self.discount_type == DiscountType.PERCENT and self.value > 100:
            raise ValueError("percent_over_100")
        if self.discount_type == DiscountType.FIXED and self.currency is None:
            raise ValueError("currency_required_for_fixed")
        return self


class CouponOut(ORMModel):
    id: int
    code: str
    discount_type: str
    value: int
    currency: str | None
    max_uses: int | None
    used_count: int
    expires_at: UTCDateTime | None
    is_active: bool
    service_ids: list[int]
    created_at: UTCDateTime


class CouponValidateIn(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    service_ids: list[int] = Field(min_length=1)
    currency: Currency


class CouponValidateOut(BaseModel):
    valid: bool
    discount: Money
    message: str | None = None
