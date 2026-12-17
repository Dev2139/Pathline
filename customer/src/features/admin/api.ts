import { customerApiClient } from "../../services/marketplaceService";

export type Scope = "super-admin" | "admin";
const q = (params: Record<string, string | number | undefined | null>) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "" && v !== "ALL") sp.set(k, String(v)); });
  const s = sp.toString(); return s ? `?${s}` : "";
};

export const adminApi = {
  // dashboards / data via existing endpoints
  superDashboard: (p: any = {}) => customerApiClient.get<any>(`/super-admin/command-center/overview${q(p)}`),
  superDashboardBasic: () => customerApiClient.get<any>("/super-admin/dashboard"),
  adminDashboard: () => customerApiClient.get<any>("/admin/dashboard"),
  analytics: (p: any = {}) => customerApiClient.get<any>(`/super-admin/analytics${q(p)}`),
  bookings: (scope: Scope, p: any = {}) => customerApiClient.get<any[]>(scope==="super-admin" ? `/super-admin/bookings/paginated${q({limit:20,page:1,...p})}` : `/admin/bookings${q(p)}`),
  superBookingDetail: (id: string) => customerApiClient.get<any>(`/super-admin/bookings/${encodeURIComponent(id)}/detail`),
  transitionBooking: (id: string, nextStatus: string, reason?: string) => customerApiClient.post(`/admin/bookings/${id}/transition`, { nextStatus, reason }),
  assignAgent: (id: string, agentId: string) => customerApiClient.post(`/admin/bookings/${id}/assign`, { agentId }),
  labs: (scope: Scope) => customerApiClient.get<any[]>(scope==="super-admin" ? "/super-admin/labs" : `/admin/laboratories`),
  labDetail: (id: string) => customerApiClient.get<any>(`/admin/laboratories/${id}`),
  updateLab: (id: string, payload: any) => customerApiClient.patch(`/admin/laboratories/${id}`, payload),
  approveLab: (id: string, decision: string, reason?: string) => customerApiClient.post(`/super-admin/laboratories/${id}/approve`, { decision, reason }),
  agents: (scope: Scope) => customerApiClient.get<any[]>(scope==="super-admin" ? "/super-admin/agents/analytics" : `/admin/agents`),
  approveAgent: (id: string, decision: string) => customerApiClient.post(`/super-admin/agents/${id}/approve`, { decision }),
  admins: () => customerApiClient.get<any[]>("/super-admin/admins"),
  createAdmin: (payload: any) => customerApiClient.post("/super-admin/admins", payload),
  updateAdminStatus: (id: string, status: string, reason?: string) => customerApiClient.patch(`/super-admin/admins/${id}/status`, { status, reason }),
  resendInvite: (payload: any) => customerApiClient.post("/super-admin/admins", { ...payload, sendInvite: true }),
  locations: () => customerApiClient.get<any[]>("/super-admin/states"),
  upsertState: (payload: any) => customerApiClient.post("/super-admin/states", payload),
  updateState: (code: string, payload: any) => customerApiClient.patch(`/super-admin/states/${encodeURIComponent(code)}`, payload),
  grievances: (p:any={}) => customerApiClient.get<any>(`/super-admin/grievances${q(p)}`),
  updateGrievance: (id: string, payload: any) => customerApiClient.patch(`/super-admin/grievances/${encodeURIComponent(id)}`, payload),
  reports: () => customerApiClient.get<any[]>("/admin/reports"),
  patients: (p:any={}) => customerApiClient.get<any[]>(`/super-admin/customers${q(p)}`), // may not exist; fallback handled
  finance: () => customerApiClient.get<any>("/super-admin/finance/summary"),
  transactions: (p:any={}) => customerApiClient.get<any>(`/super-admin/finance/reconciliation`),
  settlements: () => customerApiClient.get<any[]>("/super-admin/settlements"),
  approveSettlement: (id: string) => customerApiClient.post(`/super-admin/settlements/${id}/approve`),
  markSettlementPaid: (id: string, payoutReference: string) => customerApiClient.post(`/super-admin/settlements/${id}/mark-paid`, { payoutReference }),
  auditLogs: (p:any={}) => customerApiClient.get<any[]>(`/super-admin/audit-logs/search${q(p)}`),
  settings: () => customerApiClient.get<any[]>("/super-admin/settings"),
  updateSettings: (settings: any[]) => customerApiClient.patch("/super-admin/settings", { settings }),
  roles: () => customerApiClient.get<any[]>("/super-admin/roles"),
  coupons: () => customerApiClient.get<any[]>("/super-admin/coupons"),
  tests: () => customerApiClient.get<any[]>("/admin/catalogue/tests"),
  packages: () => customerApiClient.get<any[]>("/admin/catalogue/packages"),
  approvePackage: (id: string) => customerApiClient.post(`/admin/packages/${id}/approve`),
  publishPackage: (id: string) => customerApiClient.post(`/admin/packages/${id}/publish`),
  // CMS
  cmsList: (type?: string) => customerApiClient.get<any[]>(`/super-admin/cms/content${q({type})}`),
  cmsGet: (id: string) => customerApiClient.get<any>(`/super-admin/cms/content/${id}`),
  cmsCreate: (payload: any) => customerApiClient.post<any>("/super-admin/cms/content", payload),
  cmsUpdate: (id: string, payload: any) => customerApiClient.patch<any>(`/super-admin/cms/content/${id}`, payload),
  cmsPublish: (id: string, versionId?: string) => customerApiClient.post<any>(`/super-admin/cms/content/${id}/publish`, { versionId }),
  cmsVersions: (id: string) => customerApiClient.get<any[]>(`/super-admin/cms/content/${id}/versions`),
  cmsRestore: (id: string, versionId: string) => customerApiClient.post<any>(`/super-admin/cms/content/${id}/restore`, { versionId }),
  cmsAnnouncements: () => customerApiClient.get<any[]>("/super-admin/cms/announcements"),
  cmsCreateAnnouncement: (payload: any) => customerApiClient.post<any>("/super-admin/cms/announcements", payload),
  cmsUpdateAnnouncement: (id: string, payload: any) => customerApiClient.patch<any>(`/super-admin/cms/announcements/${id}`, payload),
  // public content
  publicPolicy: (slug: string) => customerApiClient.get<any>(`/content/policies/${encodeURIComponent(slug)}`),
  publicAnnouncements: (audience="CUSTOMER") => customerApiClient.get<any[]>(`/content/announcements${q({audience})}`),
};
