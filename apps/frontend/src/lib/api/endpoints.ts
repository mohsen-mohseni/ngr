/**
 * Typed browser-side API calls, grouped by module. Admin CRUD resources are driven
 * by generic helpers in components/admin and do not need wrappers here.
 */
import { api } from './client';
import type { QueryParams } from './query';
import type {
  Application,
  ApplicationCreateInput,
  ApplicationDetail,
  ApplicationUpdateInput,
  ChecklistItem,
  Country,
  CouponValidation,
  Currency,
  DocumentFile,
  Education,
  EducationInput,
  ID,
  LeadInput,
  LoginResponse,
  MentorDashboard,
  MentorStudentDetail,
  MentorStudentSummary,
  MentoringSession,
  Message,
  Notification,
  Order,
  OrderCreateInput,
  AdminReview,
  Paginated,
  Payment,
  PaymentInstructions,
  ResearchField,
  SavedItem,
  SavedType,
  ServiceRequest,
  SessionCreateInput,
  SessionUpdateInput,
  StudentProfile,
  StudentProfileInput,
  SupervisorContact,
  SupervisorContactInput,
  TestScore,
  TestScoreInput,
  User,
  Locale,
  DocumentKind,
} from './types';

export const authApi = {
  me: () => api.get<User>('/auth/me'),
  login: (email: string, password: string) => api.post<LoginResponse>('/auth/login', { email, password }),
  register: (body: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    locale: Locale;
    accept_terms: true;
  }) => api.post<User>('/auth/register', body),
  logout: () => api.post<void>('/auth/logout'),
  verifyEmail: (token: string) => api.post<User>('/auth/verify-email', { token }),
  resendVerification: () => api.post<void>('/auth/resend-verification'),
  forgotPassword: (email: string) => api.post<void>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => api.post<void>('/auth/reset-password', { token, password }),
  updateMe: (body: { full_name?: string; phone?: string | null; locale?: Locale }) => api.patch<User>('/auth/me', body),
  changePassword: (current_password: string, new_password: string) =>
    api.post<void>('/auth/change-password', { current_password, new_password }),
  requestDeletion: (reason?: string) => api.post<void>('/auth/request-deletion', { reason }),
};

export const publicApi = {
  countries: (all = false) => api.get<Country[]>('/countries', { all: all || undefined }),
  researchFields: () => api.get<ResearchField[]>('/research-fields'),
  createLead: (body: LeadInput) => api.post<{ id: ID }>('/leads', body),
  paymentInstructions: (currency: Currency) =>
    api.get<PaymentInstructions>('/public/payment-instructions', { currency }),
};

export const profileApi = {
  get: () => api.get<StudentProfile>('/me/profile'),
  update: (body: StudentProfileInput) => api.put<StudentProfile>('/me/profile', body),
  educations: () => api.get<Education[]>('/me/educations'),
  createEducation: (body: EducationInput) => api.post<Education>('/me/educations', body),
  updateEducation: (id: ID, body: EducationInput) => api.put<Education>(`/me/educations/${id}`, body),
  deleteEducation: (id: ID) => api.delete(`/me/educations/${id}`),
  testScores: () => api.get<TestScore[]>('/me/test-scores'),
  createTestScore: (body: TestScoreInput) => api.post<TestScore>('/me/test-scores', body),
  updateTestScore: (id: ID, body: TestScoreInput) => api.put<TestScore>(`/me/test-scores/${id}`, body),
  deleteTestScore: (id: ID) => api.delete(`/me/test-scores/${id}`),
};

export const savedApi = {
  list: (type?: SavedType) => api.get<SavedItem[]>('/me/saved', { type }),
  save: (body: { professor_id?: ID; position_id?: ID; program_id?: ID; note?: string }) =>
    api.post<SavedItem>('/me/saved', body),
  remove: (id: ID) => api.delete(`/me/saved/${id}`),
};

export const applicationsApi = {
  list: (status?: string) => api.get<Application[]>('/me/applications', { status }),
  get: (id: ID) => api.get<ApplicationDetail>(`/me/applications/${id}`),
  create: (body: ApplicationCreateInput) => api.post<ApplicationDetail>('/me/applications', body),
  update: (id: ID, body: ApplicationUpdateInput) => api.put<ApplicationDetail>(`/me/applications/${id}`, body),
  remove: (id: ID) => api.delete(`/me/applications/${id}`),
  addChecklist: (id: ID, body: { label: string; due_date?: string | null; document_id?: ID | null }) =>
    api.post<ChecklistItem>(`/me/applications/${id}/checklist`, body),
  updateChecklist: (id: ID, itemId: ID, body: Partial<Omit<ChecklistItem, 'id'>>) =>
    api.patch<ChecklistItem>(`/me/applications/${id}/checklist/${itemId}`, body),
  deleteChecklist: (id: ID, itemId: ID) => api.delete(`/me/applications/${id}/checklist/${itemId}`),
  addContact: (id: ID, body: SupervisorContactInput) =>
    api.post<SupervisorContact>(`/me/applications/${id}/contacts`, body),
  updateContact: (id: ID, contactId: ID, body: SupervisorContactInput) =>
    api.put<SupervisorContact>(`/me/applications/${id}/contacts/${contactId}`, body),
  deleteContact: (id: ID, contactId: ID) => api.delete(`/me/applications/${id}/contacts/${contactId}`),
};

export const documentsApi = {
  list: (orderId?: ID) => api.get<DocumentFile[]>('/documents', { order_id: orderId }),
  upload: (input: { file: File; title: string; kind: DocumentKind; order_id?: ID; order_item_id?: ID }) => {
    const form = new FormData();
    form.set('file', input.file);
    form.set('title', input.title);
    form.set('kind', input.kind);
    if (input.order_id) form.set('order_id', String(input.order_id));
    if (input.order_item_id) form.set('order_item_id', String(input.order_item_id));
    return api.upload<DocumentFile>('/documents', form);
  },
  remove: (id: ID) => api.delete(`/documents/${id}`),
};

export const ordersApi = {
  list: () => api.get<Order[]>('/orders'),
  get: (id: ID) => api.get<Order>(`/orders/${id}`),
  create: (body: OrderCreateInput) => api.post<Order>('/orders', body),
  cancel: (id: ID) => api.post<Order>(`/orders/${id}/cancel`),
  validateCoupon: (code: string, service_ids: ID[], currency: Currency) =>
    api.post<CouponValidation>('/coupons/validate', { code, service_ids, currency }),
  confirmItem: (itemId: ID) => api.post<Order>(`/order-items/${itemId}/confirm`),
  reviewItem: (itemId: ID, body: { rating: number; comment: string; display_name: string; allow_publish: boolean }) =>
    api.post<AdminReview>(`/order-items/${itemId}/review`, body),
  messages: (orderId: ID, params?: { before_id?: ID; limit?: number }) =>
    api.get<Message[]>(`/orders/${orderId}/messages`, params as QueryParams | undefined),
  sendMessage: (orderId: ID, body: string, document_ids: ID[]) =>
    api.post<Message>(`/orders/${orderId}/messages`, { body, document_ids }),
};

export const requestsApi = {
  list: () => api.get<ServiceRequest[]>('/service-requests'),
  create: (body: { service_id: ID; message: string; preferred_currency: Currency }) =>
    api.post<ServiceRequest>('/service-requests', body),
  cancel: (id: ID) => api.post<ServiceRequest>(`/service-requests/${id}/cancel`),
};

export const paymentsApi = {
  list: () => api.get<Payment[]>('/payments'),
  zarinpal: (orderId: ID) => api.post<{ redirect_url: string }>(`/orders/${orderId}/pay/zarinpal`),
  manual: (orderId: ID, input: { receipt: File; reference: string; paid_at: string; payer_note?: string }) => {
    const form = new FormData();
    form.set('receipt', input.receipt);
    form.set('reference', input.reference);
    form.set('paid_at', input.paid_at);
    if (input.payer_note) form.set('payer_note', input.payer_note);
    return api.upload<Payment>(`/orders/${orderId}/pay/manual`, form);
  },
};

export const sessionsApi = {
  list: (upcoming?: boolean) => api.get<MentoringSession[]>('/sessions', { upcoming }),
};

export const notificationsApi = {
  list: (page = 1, unreadOnly = false) =>
    api.get<Paginated<Notification>>('/notifications', { page, unread_only: unreadOnly || undefined }),
  unreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
  markRead: (id: ID) => api.post<void>(`/notifications/${id}/read`),
  markAllRead: () => api.post<void>('/notifications/read-all'),
};

export const mentorApi = {
  dashboard: () => api.get<MentorDashboard>('/mentor/dashboard'),
  orders: (params?: { status?: string; item_status?: string }) => api.get<Order[]>('/mentor/orders', params),
  students: () => api.get<MentorStudentSummary[]>('/mentor/students'),
  student: (id: ID) => api.get<MentorStudentDetail>(`/mentor/students/${id}`),
  updateItem: (id: ID, status: 'in_progress' | 'not_started') => api.patch<Order>(`/mentor/order-items/${id}`, { status }),
  deliverItem: (id: ID, body: { note?: string; document_ids?: ID[] }) =>
    api.post<Order>(`/mentor/order-items/${id}/deliver`, body),
  createSession: (body: SessionCreateInput) => api.post<MentoringSession>('/mentor/sessions', body),
  updateSession: (id: ID, body: SessionUpdateInput) => api.patch<MentoringSession>(`/mentor/sessions/${id}`, body),
};
