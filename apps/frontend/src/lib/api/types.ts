/* Types mirroring docs/API_SPECIFICATION.md. Keep in sync with the backend contract. */

export type Locale = 'fa' | 'en';
export type ID = number;
export type ISODateTime = string;
export type ISODate = string;

// ---------- Enums ----------
export const ROLES = ['student', 'mentor', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const DEGREE_LEVELS = ['bachelor', 'master', 'phd', 'postdoc'] as const;
export type DegreeLevel = (typeof DEGREE_LEVELS)[number];

export const SERVICE_KINDS = ['service', 'package'] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

export const SERVICE_CATEGORIES = [
  'application_consulting',
  'documents',
  'phd_admissions',
  'language',
  'interview',
  'academic_email',
  'other',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const CURRENCIES = ['IRR', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const ORDER_STATUSES = ['pending_payment', 'awaiting_verification', 'paid', 'cancelled', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_ITEM_STATUSES = ['not_started', 'in_progress', 'delivered', 'completed', 'cancelled'] as const;
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

export const SERVICE_REQUEST_STATUSES = ['submitted', 'quoted', 'rejected', 'cancelled'] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const PAYMENT_METHODS = ['zarinpal', 'manual_transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'initiated',
  'pending_verification',
  'succeeded',
  'failed',
  'rejected',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SESSION_STATUSES = ['scheduled', 'completed', 'cancelled', 'no_show'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const DOCUMENT_KINDS = [
  'cv',
  'sop',
  'research_proposal',
  'motivation_letter',
  'personal_statement',
  'recommendation_letter',
  'transcript',
  'language_certificate',
  'email_draft',
  'deliverable',
  'receipt',
  'other',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const APPLICATION_STATUSES = [
  'researching',
  'preparing',
  'submitted',
  'interview',
  'offer',
  'rejected',
  'accepted',
  'declined',
  'withdrawn',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const CONTACT_STATUSES = ['draft', 'sent', 'replied', 'no_reply', 'follow_up'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const FUNDING_STATUSES = ['fully_funded', 'partially_funded', 'self_funded', 'unknown'] as const;
export type FundingStatus = (typeof FUNDING_STATUSES)[number];

export const FUNDING_TYPES = ['salaried', 'scholarship', 'assistantship', 'other'] as const;
export type FundingType = (typeof FUNDING_TYPES)[number];

export const ACADEMIC_TITLES = [
  'professor',
  'associate_professor',
  'assistant_professor',
  'lecturer',
  'researcher',
  'other',
] as const;
export type AcademicTitle = (typeof ACADEMIC_TITLES)[number];

export const ACCEPTING_STUDENTS = ['yes', 'no', 'unknown'] as const;
export type AcceptingStudents = (typeof ACCEPTING_STUDENTS)[number];

export const LANGUAGE_TESTS = ['ielts', 'toefl', 'duolingo', 'pte', 'gre', 'gmat', 'other'] as const;
export type LanguageTest = (typeof LANGUAGE_TESTS)[number];

export const LEAD_KINDS = ['contact', 'free_consultation'] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

export const LEAD_STATUSES = ['new', 'in_progress', 'closed'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const ARTICLE_STATUSES = ['draft', 'published'] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

// ---------- Envelopes ----------
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApiErrorDetail {
  field?: string;
  code?: string;
  message: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: ApiErrorDetail[] };
}

export interface Money {
  amount: number;
  currency: Currency;
}

// ---------- Shared ----------
export interface User {
  id: ID;
  email: string;
  full_name: string;
  phone: string | null;
  locale: Locale;
  roles: Role[];
  email_verified: boolean;
  is_active: boolean;
  created_at: ISODateTime;
}

export interface Country {
  id: ID;
  code: string;
  slug: string;
  name_en: string;
  name_fa: string;
}

export interface ResearchField {
  id: ID;
  slug: string;
  name_en: string;
  name_fa: string;
  parent_id: ID | null;
  children?: ResearchField[];
}

export interface UniversityRef {
  id: ID;
  slug: string;
  name: string;
  name_fa: string | null;
  city: string | null;
  country: Country;
}

export interface DepartmentRef {
  id: ID;
  name: string;
}

export interface ProfessorRef {
  id: ID;
  slug: string;
  full_name: string;
  title: AcademicTitle;
}

export interface UserRef {
  id: ID;
  full_name: string;
}

// ---------- Auth ----------
export interface LoginResponse {
  user: User;
  access_token: string;
  token_type: 'bearer';
}

// ---------- Public site ----------
export interface PublicSettings {
  brand_name_fa: string;
  brand_name_en: string;
  contact_email: string | null;
  contact_phone: string | null;
  telegram_url: string | null;
  whatsapp_url: string | null;
  instagram_url: string | null;
  linkedin_url: string | null;
  address_fa: string | null;
  address_en: string | null;
}

export interface SitemapEntry {
  slug: string;
  updated_at: ISODateTime;
}

export interface SitemapResponse {
  articles: (SitemapEntry & { locale: Locale })[];
  pages: SitemapEntry[];
  services: SitemapEntry[];
  universities: SitemapEntry[];
  professors: SitemapEntry[];
  positions: SitemapEntry[];
  programs: SitemapEntry[];
}

export interface LeadInput {
  kind: LeadKind;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  target_degree?: DegreeLevel;
  field_of_study?: string;
  preferred_contact?: string;
  locale: Locale;
  /** Honeypot: hidden input that humans leave empty; the backend silently drops leads that fill it. */
  website?: string;
}

export interface PaymentInstructions {
  instructions_fa: string | null;
  instructions_en: string | null;
}

// ---------- Catalog ----------
export interface ServiceSummary {
  id: ID;
  slug: string;
  kind: ServiceKind;
  category: ServiceCategory;
  name_fa: string;
  name_en: string;
  summary_fa: string | null;
  summary_en: string | null;
  price_irr: number | null;
  price_eur: number | null;
  requires_request: boolean;
  duration_note_fa: string | null;
  duration_note_en: string | null;
  revisions_included: number;
  validity_days: number | null;
  is_featured: boolean;
  sort_order: number;
}

export interface PackageItem {
  service: ServiceSummary;
  quantity: number;
}

export interface ServiceDetail extends ServiceSummary {
  description_fa: string | null;
  description_en: string | null;
  deliverables_fa: string | null;
  deliverables_en: string | null;
  seo_title_fa: string | null;
  seo_title_en: string | null;
  seo_description_fa: string | null;
  seo_description_en: string | null;
  package_items: PackageItem[];
}

// ---------- Content ----------
export interface ArticleSummary {
  id: ID;
  locale: Locale;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image_url: string | null;
  published_at: ISODateTime | null;
  author_name: string | null;
  reading_minutes: number;
}

export interface ArticleDetail extends ArticleSummary {
  body_markdown: string;
  seo_title: string | null;
  seo_description: string | null;
  translations: { locale: Locale; slug: string }[];
}

export interface CmsPage {
  slug: string;
  title_fa: string;
  title_en: string;
  body_fa: string;
  body_en: string;
  seo_description_fa: string | null;
  seo_description_en: string | null;
  updated_at: ISODateTime;
}

export interface Faq {
  id: ID;
  category: string | null;
  question_fa: string;
  question_en: string;
  answer_fa: string;
  answer_en: string;
}

export interface Testimonial {
  id: ID;
  display_name: string;
  rating: number;
  comment: string;
  locale: Locale;
  service_name_fa: string | null;
  service_name_en: string | null;
  created_at: ISODateTime;
}

// ---------- Academic ----------
export interface University {
  id: ID;
  slug: string;
  name: string;
  name_fa: string | null;
  country: Country;
  city: string | null;
  website_url: string | null;
  description: string | null;
  note_fa: string | null;
  logo_url: string | null;
  ranking_note: string | null;
  professor_count: number;
  open_position_count: number;
  program_count: number;
  source_url: string | null;
  last_verified_at: ISODateTime | null;
  /** Only on the detail response (UniversityDetail). */
  departments?: { id: ID; name: string; website_url: string | null }[];
}

export interface Professor {
  id: ID;
  slug: string;
  full_name: string;
  title: AcademicTitle;
  university: UniversityRef;
  department: DepartmentRef | null;
  research_fields: ResearchField[];
  bio?: string | null;
  note_fa: string | null;
  accepting_students: AcceptingStudents;
  profile_url: string | null;
  lab_url: string | null;
  scholar_url: string | null;
  personal_website_url: string | null;
  email: string | null;
  email_hidden: boolean;
  source_url: string | null;
  last_verified_at: ISODateTime | null;
}

export interface Position {
  id: ID;
  slug: string;
  title: string;
  degree_level: DegreeLevel;
  university: UniversityRef;
  department: DepartmentRef | null;
  professor: ProfessorRef | null;
  research_fields: ResearchField[];
  description?: string | null;
  requirements?: string | null;
  note_fa: string | null;
  funding_status: FundingStatus;
  funding_type: FundingType | null;
  funding_note: string | null;
  start_date: ISODate | null;
  deadline: ISODate | null;
  is_open: boolean;
  apply_url: string | null;
  source_url: string | null;
  last_verified_at: ISODateTime | null;
  created_at: ISODateTime;
}

export interface Program {
  id: ID;
  slug: string;
  name: string;
  degree_level: DegreeLevel;
  university: UniversityRef;
  department: DepartmentRef | null;
  research_fields: ResearchField[];
  description?: string | null;
  note_fa: string | null;
  language_of_instruction: string | null;
  duration_months: number | null;
  tuition_note: string | null;
  tuition_amount: number | null;
  tuition_currency: string | null;
  scholarship_available: boolean;
  intake_note: string | null;
  next_deadline: ISODate | null;
  min_gpa_note: string | null;
  /** Pydantic serializes Decimal as a JSON string (e.g. "6.5"). */
  ielts_min: number | null;
  toefl_min: number | null;
  gre_required: boolean | null;
  requirements?: string | null;
  apply_url: string | null;
  source_url: string | null;
  last_verified_at: ISODateTime | null;
}

// ---------- Student ----------
export interface StudentProfile {
  country_of_residence: string | null;
  city: string | null;
  date_of_birth: ISODate | null;
  target_degree: DegreeLevel | null;
  target_countries: string[];
  target_intake: string | null;
  research_interests: string | null;
  career_goals: string | null;
  linkedin_url: string | null;
  website_url: string | null;
  cv_document_id: ID | null;
  is_complete: boolean;
}

export type StudentProfileInput = Omit<StudentProfile, 'is_complete'>;

export interface Education {
  id: ID;
  degree_level: DegreeLevel;
  institution: string;
  country_code: string | null;
  field_of_study: string;
  gpa: string | null;
  gpa_scale: string | null;
  start_year: number | null;
  end_year: number | null;
  is_current: boolean;
  thesis_title: string | null;
}
export type EducationInput = Omit<Education, 'id'>;

export interface TestScore {
  id: ID;
  test: LanguageTest;
  overall: string;
  sub_scores: Record<string, string> | null;
  test_date: ISODate | null;
  is_planned: boolean;
}
export type TestScoreInput = Omit<TestScore, 'id'>;

export interface SavedItem {
  id: ID;
  created_at: ISODateTime;
  note: string | null;
  professor: Professor | null;
  position: Position | null;
  program: Program | null;
}

export type SavedType = 'professor' | 'position' | 'program';

export interface ChecklistItem {
  id: ID;
  label: string;
  is_done: boolean;
  due_date: ISODate | null;
  document_id: ID | null;
  sort_order: number;
}

export interface SupervisorContact {
  id: ID;
  professor: ProfessorRef | null;
  contact_name: string | null;
  contact_email: string | null;
  channel: 'email' | 'other';
  subject: string | null;
  body: string | null;
  sent_at: ISODateTime | null;
  status: ContactStatus;
  follow_up_at: ISODate | null;
  reply_summary: string | null;
}

export type SupervisorContactInput = Omit<SupervisorContact, 'id' | 'professor'> & { professor_id?: ID | null };

export interface Application {
  id: ID;
  title: string;
  degree_level: DegreeLevel;
  status: ApplicationStatus;
  university_name: string | null;
  country_code: string | null;
  university: UniversityRef | null;
  program: { id: ID; slug: string; name: string } | null;
  position: { id: ID; slug: string; title: string } | null;
  professor: ProfessorRef | null;
  deadline: ISODate | null;
  submitted_at: ISODate | null;
  interview_at: ISODateTime | null;
  decision_at: ISODate | null;
  funding_status: FundingStatus | null;
  funding_note: string | null;
  portal_url: string | null;
  notes: string | null;
  priority: number;
  checklist_done: number;
  checklist_total: number;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface ApplicationDetail extends Application {
  checklist: ChecklistItem[];
  contacts: SupervisorContact[];
}

export interface ApplicationCreateInput {
  title: string;
  degree_level: DegreeLevel;
  university_name?: string;
  university_id?: ID;
  program_id?: ID;
  position_id?: ID;
  professor_id?: ID;
  country_code?: string;
  deadline?: ISODate;
  priority?: number;
  notes?: string;
  with_default_checklist?: boolean;
}

export interface ApplicationUpdateInput {
  title: string;
  degree_level: DegreeLevel;
  status: ApplicationStatus;
  university_name: string;
  country_code: string | null;
  deadline: ISODate | null;
  submitted_at: ISODate | null;
  interview_at: ISODateTime | null;
  decision_at: ISODate | null;
  funding_status: FundingStatus | null;
  funding_note: string | null;
  portal_url: string | null;
  notes: string | null;
  priority: number;
}

// ---------- Documents ----------
export interface DocumentFile {
  id: ID;
  title: string;
  kind: DocumentKind;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  owner_id: ID;
  uploaded_by: UserRef;
  order_id: ID | null;
  order_item_id: ID | null;
  created_at: ISODateTime;
}

// ---------- Orders ----------
export interface OrderItem {
  id: ID;
  service: ServiceSummary;
  title_fa: string;
  title_en: string;
  quantity: number;
  unit_price: Money;
  status: OrderItemStatus;
  revisions_allowed: number;
  revisions_used: number;
  delivered_at: ISODateTime | null;
  completed_at: ISODateTime | null;
  /** Set when this item was expanded from a package. */
  package_service_id: ID | null;
  review: { rating: number; comment: string } | null;
}

export interface Order {
  id: ID;
  number: string;
  status: OrderStatus;
  currency: Currency;
  subtotal: Money;
  discount: Money;
  total: Money;
  coupon_code: string | null;
  mentor: UserRef | null;
  student: UserRef & { email: string };
  items: OrderItem[];
  expires_at: ISODateTime | null;
  paid_at: ISODateTime | null;
  created_at: ISODateTime;
  unread_messages: number;
  service_request_id: ID | null;
  /** Only on /admin/orders responses (AdminOrderOut). */
  admin_note?: string | null;
}

export interface OrderCreateInput {
  items: { service_id: ID; quantity: number }[];
  currency: Currency;
  coupon_code?: string;
}

export interface CouponValidation {
  valid: boolean;
  discount: Money;
  message: string | null;
}

export interface ServiceRequest {
  id: ID;
  service: ServiceSummary;
  status: ServiceRequestStatus;
  message: string;
  preferred_currency: Currency;
  quoted_amount: Money | null;
  admin_note: string | null;
  order_id: ID | null;
  created_at: ISODateTime;
  student: UserRef & { email: string };
}

export interface Payment {
  id: ID;
  order_id: ID;
  order_number: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: Money;
  reference: string | null;
  gateway_ref: string | null;
  receipt_document_id: ID | null;
  payer_note: string | null;
  admin_note: string | null;
  paid_at: ISODateTime | null;
  verified_at: ISODateTime | null;
  created_at: ISODateTime;
}

export interface Message {
  id: ID;
  order_id: ID;
  sender: UserRef & { role_hint: 'student' | 'mentor' | 'admin' };
  body: string;
  attachments: DocumentFile[];
  created_at: ISODateTime;
  is_read: boolean;
}

export interface MentoringSession {
  id: ID;
  order_id: ID;
  order_item_id: ID | null;
  title: string;
  scheduled_at: ISODateTime;
  duration_minutes: number;
  meeting_url: string | null;
  status: SessionStatus;
  summary: string | null;
  private_notes: string | null;
  student: UserRef;
  mentor: UserRef;
}

export interface SessionCreateInput {
  order_id: ID;
  order_item_id?: ID | null;
  title: string;
  scheduled_at: ISODateTime;
  duration_minutes: number;
  meeting_url?: string | null;
}

export interface SessionUpdateInput {
  title?: string;
  scheduled_at?: ISODateTime;
  duration_minutes?: number;
  meeting_url?: string | null;
  status?: SessionStatus;
  summary?: string | null;
  private_notes?: string | null;
}

export interface Notification {
  id: ID;
  type: string;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  created_at: ISODateTime;
}

// ---------- Mentor ----------
export interface MentorDashboard {
  active_orders: number;
  items_in_progress: number;
  items_delivered_awaiting_confirmation: number;
  upcoming_sessions: MentoringSession[];
  unread_messages: number;
}

export interface MentorStudentSummary {
  id: ID;
  full_name: string;
  email: string;
  active_orders: number;
}

export interface MentorStudentDetail {
  user: User;
  profile: StudentProfile;
  educations: Education[];
  test_scores: TestScore[];
  applications: Application[];
}

// ---------- Admin ----------
// ----------------------------------------------------------------- admin (shapes from apps/backend routers)

export interface TopEntry {
  id: ID;
  name: string;
  count: number;
}

export interface AdminStats {
  users_total: number;
  students_total: number;
  new_users: number;
  orders_paid: number;
  revenue: Money[];
  leads_new: number;
  requests_open: number;
  payments_pending: number;
  conversion_rate: number;
  top_professors: TopEntry[];
  top_positions: TopEntry[];
  top_programs: TopEntry[];
  top_services: TopEntry[];
}

export interface AdminUser extends User {
  last_login_at: ISODateTime | null;
  anonymized_at: ISODateTime | null;
}

export interface ImportResult {
  created: number;
  updated: number;
  errors: { row: number; field: string; message: string }[];
  dry_run: boolean;
}

export const IMPORT_ENTITIES = ['universities', 'professors', 'positions', 'programs'] as const;
export type ImportEntity = (typeof IMPORT_ENTITIES)[number];

export interface AdminSettings {
  brand_name_fa: string;
  brand_name_en: string;
  contact_email: string | null;
  contact_phone: string | null;
  telegram_url: string | null;
  whatsapp_url: string | null;
  instagram_url: string | null;
  linkedin_url: string | null;
  address_fa: string | null;
  address_en: string | null;
  default_mentor_id: ID | null;
  payment_instructions_irr_fa: string | null;
  payment_instructions_irr_en: string | null;
  payment_instructions_eur_fa: string | null;
  payment_instructions_eur_en: string | null;
  order_expiry_hours: number;
  auto_confirm_days: number;
  terms_version: string;
}

export interface Lead {
  id: ID;
  kind: LeadKind;
  status: LeadStatus;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  target_degree: DegreeLevel | null;
  field_of_study: string | null;
  preferred_contact: string | null;
  locale: Locale;
  admin_note: string | null;
  user_id: ID | null;
  created_at: ISODateTime;
}

/** AdminReviewOut — includes the order, service and student for moderation context. */
export interface AdminReview {
  id: ID;
  order_item_id: ID;
  order_id: ID;
  service_title_fa: string;
  service_title_en: string;
  student_id: ID;
  student_name: string;
  student_email: string;
  rating: number;
  comment: string;
  display_name: string;
  locale: Locale;
  allow_publish: boolean;
  is_published: boolean;
  created_at: ISODateTime;
}

export interface DeletionRequest {
  id: ID;
  user_id: ID;
  user_email: string;
  user_full_name: string;
  reason: string | null;
  status: string;
  created_at: ISODateTime;
  completed_at: ISODateTime | null;
}

export interface AuditLog {
  id: ID;
  actor_id: ID | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  data: Record<string, unknown> | null;
  ip: string | null;
  created_at: ISODateTime;
}

export interface AdminFields {
  is_published: boolean;
  view_count: number;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface Department {
  id: ID;
  name: string;
  website_url: string | null;
}

export type AdminUniversity = University & AdminFields & { source_url: string | null };
export type AdminProfessor = Professor & AdminFields;
export type AdminPosition = Position & AdminFields;
export type AdminProgram = Program & AdminFields;

export interface AdminService extends ServiceDetail {
  is_active: boolean;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export const DISCOUNT_TYPES = ['percent', 'fixed'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export interface Coupon {
  id: ID;
  code: string;
  discount_type: DiscountType;
  value: number;
  currency: Currency | null;
  max_uses: number | null;
  used_count: number;
  expires_at: ISODateTime | null;
  is_active: boolean;
  service_ids: ID[];
  created_at: ISODateTime;
}

export interface AdminArticle extends ArticleDetail {
  status: ArticleStatus;
  translation_group: string | null;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface AdminPage extends CmsPage {
  id: ID;
  is_published: boolean;
}

export interface AdminFaq extends Faq {
  sort_order: number;
  is_published: boolean;
}
