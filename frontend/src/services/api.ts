export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  full_name: string;
  email: string;
  role: "SUPER_ADMIN" | "DATA_ENTRY";
}

export interface StoredUser {
  user_id: string;
  full_name: string;
  email: string;
  role: "SUPER_ADMIN" | "DATA_ENTRY";
}

export interface InitialSetupData {
  full_name: string;
  email: string;
  password: string;
  setup_token: string;
}

export interface InitialSetupResponse {
  success: boolean;
  message: string;
  email: string;
  email_verification_required: boolean;
}

export interface RegistrationData {
  full_name: string;
  email: string;
  password: string;
  requested_role: "PROPRIETOR" | "WORKER";
  reason?: string;
}

export interface RegistrationResponse {
  request_id: string;
  status: string;
  message: string;
}

const TOKEN_KEY = "designreify_access_token";
const USER_KEY = "designreify_user";

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  authenticated = false
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");

  if (authenticated) {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      throw new Error("Your session has expired. Please log in again.");
    }

    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to connect to DesignReify server. Make sure the backend is running."
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detail = data?.detail;

    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((item: { msg?: string }) => item.msg).join(", ")
          : "Something went wrong. Please try again.";

    throw new Error(message);
  }

  return data as T;
}

export async function login(
  email: string,
  password: string
): Promise<LoginResponse> {
  const data = await request<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  sessionStorage.setItem(TOKEN_KEY, data.access_token);

  const user: StoredUser = {
    user_id: data.user_id,
    full_name: data.full_name,
    email: data.email,
    role: data.role,
  };

  sessionStorage.setItem(USER_KEY, JSON.stringify(user));

  return data;
}

export async function initialSetup(
  details: InitialSetupData
): Promise<InitialSetupResponse> {
  return request<InitialSetupResponse>(
    "/api/registration/initial-setup",
    {
      method: "POST",
      body: JSON.stringify(details),
    }
  );
}

export async function applyForRegistration(
  details: RegistrationData
): Promise<RegistrationResponse> {
  return request<RegistrationResponse>(
    "/api/registration/apply",
    {
      method: "POST",
      body: JSON.stringify(details),
    }
  );
}

export async function resendVerificationEmail(
  email: string
): Promise<{ success: boolean; message: string }> {
  return request("/api/registration/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
}

export async function verifyEmail(
  token: string
): Promise<{ success: boolean; message: string }> {
  return request("/api/registration/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export async function authenticatedRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  return request<T>(endpoint, options, true);
}

export function getStoredUser(): StoredUser | null {
  const userData = sessionStorage.getItem(USER_KEY);

  if (!userData) {
    return null;
  }

  try {
    return JSON.parse(userData) as StoredUser;
  } catch {
    logout();
    return null;
  }
}

export function getAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function isLoggedIn(): boolean {
  return Boolean(
    sessionStorage.getItem(TOKEN_KEY) &&
    sessionStorage.getItem(USER_KEY)
  );
}

export function logout(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export interface ManagedUser {
  id: string;
  full_name: string;
  email: string;
  role: "SUPER_ADMIN" | "DATA_ENTRY";
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export async function getUsers(): Promise<ManagedUser[]> {
  return authenticatedRequest<ManagedUser[]>("/api/users");
}

export async function updateUserStatus(
  userId: string,
  isActive: boolean
): Promise<ManagedUser> {
  return authenticatedRequest<ManagedUser>(
    `/api/users/${userId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({
        is_active: isActive,
      }),
    }
  );
}
export interface RegistrationRequestItem {
  id: string;
  full_name: string;
  email: string;
  requested_role: "PROPRIETOR" | "WORKER";
  reason: string | null;
  status: string;
  email_verified: boolean;
}

export async function getRegistrationRequests(): Promise<RegistrationRequestItem[]> {
  return authenticatedRequest<RegistrationRequestItem[]>(
    "/api/registration/requests"
  );
}

export async function reviewRegistrationRequest(
  requestId: string,
  decision: "APPROVE" | "REJECT",
  reviewNote?: string
): Promise<{ success: boolean; message: string }> {
  return authenticatedRequest<{ success: boolean; message: string }>(
    `/api/registration/requests/${requestId}/review`,
    {
      method: "POST",
      body: JSON.stringify({
        decision,
        review_note: reviewNote || null,
      }),
    }
  );
}
// ==========================================================
// PERMISSION MANAGEMENT
// ==========================================================

export interface PermissionItem {
  key: string;
  label: string;
}

export interface UserPermissions {
  user_id: string;
  permissions: Record<string, boolean>;
}

export interface PermissionRequestItem {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  permission_key: string;
  permission_label: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export async function getMyPermissionRequests(): Promise<PermissionRequestItem[]> {
  return authenticatedRequest<PermissionRequestItem[]>(
    "/api/permission-requests/mine"
  );
}

export async function submitPermissionRequest(
  permissionKey: string,
  reason = ""
): Promise<PermissionRequestItem> {
  return authenticatedRequest<PermissionRequestItem>(
    "/api/permission-requests",
    {
      method: "POST",
      body: JSON.stringify({
        permission_key: permissionKey,
        reason,
      }),
    }
  );
}

export async function getAllPermissionRequests(
  requestStatus: "PENDING" | "APPROVED" | "REJECTED" = "PENDING"
): Promise<PermissionRequestItem[]> {
  return authenticatedRequest<PermissionRequestItem[]>(
    `/api/permission-requests?status=${requestStatus}`
  );
}

export async function reviewPermissionRequest(
  requestId: string,
  decision: "APPROVE" | "REJECT",
  reviewNote?: string
): Promise<PermissionRequestItem> {
  return authenticatedRequest<PermissionRequestItem>(
    `/api/permission-requests/${requestId}/review`,
    {
      method: "POST",
      body: JSON.stringify({
        decision,
        review_note: reviewNote || null,
      }),
    }
  );
}

export async function deletePermissionRequest(requestId: string): Promise<void> {
  await authenticatedRequest<void>(`/api/permission-requests/${requestId}`, {
    method: "DELETE",
  });
}

export async function getMyPermissions(): Promise<UserPermissions> {
  return authenticatedRequest<UserPermissions>("/api/permissions/me");
}

export async function getUserPermissions(
  userId: string
): Promise<UserPermissions> {
  return authenticatedRequest<UserPermissions>(
    `/api/permissions/${userId}`
  );
}

export async function updateUserPermission(
  userId: string,
  permissionKey: string,
  isEnabled: boolean
): Promise<UserPermissions> {
  return authenticatedRequest<UserPermissions>(
    `/api/permissions/${userId}`,
    {
      method: "PUT",
      body: JSON.stringify({
        permission_key: permissionKey,
        is_enabled: isEnabled,
      }),
    }
  );
}
// ================= PROJECTS API =================

export type ProjectType =
  | "Apartment"
  | "Villa"
  | "Independent House"
  | "Plot"
  | "Office"
  | "Commercial";

export type ProjectStatus =
  | "Planning"
  | "Quoted"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Cancelled";

export interface ProjectRecord {
  id: string;
  client_name: string | null;
  client_phone: string | null;
  client_email: string | null;
  client_address: string | null;
  name: string;
  project_type: ProjectType;
  location: string | null;
  budget: string;
  total_received?: string;
  total_expenditure?: string;
  pending_from_client?: string;
  project_cash_balance?: string;
  manager_ids: string[];
  start_date: string | null;
  deadline: string | null;
  status: ProjectStatus;
  progress: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectPayload {
  client_name: string | null;
  client_phone: string | null;
  client_email: string | null;
  client_address: string | null;
  name: string;
  project_type: ProjectType;
  location: string | null;
  budget: number;
  start_date: string | null;
  deadline: string | null;
  status: ProjectStatus;
  progress: number;
  description: string | null;
  manager_ids: string[];
}

export interface EligibleProprietor { id: string; full_name: string; email: string; }
export const getEligibleProprietors = () => authenticatedRequest<EligibleProprietor[]>("/api/projects/eligible-proprietors");

export async function getProjects(
  query = "",
  status = "",
  projectType = "",
  proprietorId = ""
): Promise<ProjectRecord[]> {
  const params = new URLSearchParams();

  if (query.trim()) params.set("q", query.trim());
  if (status) params.set("status", status);
  if (projectType) params.set("project_type", projectType);
  if (proprietorId) params.set("proprietor_id", proprietorId);

  const suffix = params.toString()
    ? `?${params.toString()}`
    : "";

  return authenticatedRequest<ProjectRecord[]>(
    `/api/projects${suffix}`
  );
}

export async function createProject(
  data: ProjectPayload
): Promise<ProjectRecord> {
  return authenticatedRequest<ProjectRecord>(
    "/api/projects",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}

export async function updateProject(
  id: string,
  data: ProjectPayload
): Promise<ProjectRecord> {
  return authenticatedRequest<ProjectRecord>(
    `/api/projects/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    }
  );
}

export async function deleteProject(id: string): Promise<void> {
  await authenticatedRequest<void>(
    `/api/projects/${id}`,
    { method: "DELETE" }
  );
}

export interface AccountHolderRecord { id: string; name: string; notes: string | null; is_active: boolean; created_at: string; }
export interface TransactionRecord { id: string; project_id: string | null; account_holder_id: string | null; transaction_type: "income" | "expense"; category: string; amount: string; transaction_date: string; payment_mode: "cash" | "online"; payment_method: "cash" | "bank_transfer" | "upi" | "neft"; description: string | null; reference: string | null; created_at?: string; }
export interface AccountingSummary { total_income: number; total_expense: number; net_balance: number; }
export type TransactionPayload = Omit<TransactionRecord, "id">;
export const getAccountHolders = () => authenticatedRequest<AccountHolderRecord[]>("/api/account-holders");
export const createAccountHolder = (name: string) => authenticatedRequest<AccountHolderRecord>("/api/account-holders", { method: "POST", body: JSON.stringify({ name }) });
export const updateAccountHolder = (id: string, data: Partial<Pick<AccountHolderRecord, "name" | "is_active" | "notes">>) => authenticatedRequest<AccountHolderRecord>(`/api/account-holders/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const getTransactions = async (filters: { project_id?: string; account_holder_id?: string; transaction_type?: string; start_date?: string; end_date?: string } = {}): Promise<TransactionRecord[]> => {
  const pageSize = 2000;
  const all: TransactionRecord[] = [];
  let skip = 0;
  while (true) {
    const q = new URLSearchParams({ limit: String(pageSize), skip: String(skip) });
    Object.entries(filters).forEach(([key, value]) => { if (value) q.set(key, value); });
    const page = await authenticatedRequest<TransactionRecord[]>(`/api/transactions?${q.toString()}`);
    all.push(...page);
    if (page.length < pageSize) break;
    skip += pageSize;
  }
  return all;
};
export const createTransaction = (data: Omit<TransactionPayload, "id">) => authenticatedRequest<TransactionRecord>("/api/transactions", { method: "POST", body: JSON.stringify(data) });
export const updateTransaction = (id: string, data: Partial<Omit<TransactionPayload, "id">>) => authenticatedRequest<TransactionRecord>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteTransaction = (id: string) => authenticatedRequest<void>(`/api/transactions/${id}`, { method: "DELETE" });
export const getAccountingSummary = (filters: { project_id?: string; account_holder_id?: string; start_date?: string; end_date?: string } = {}) => { const q = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if(v) q.set(k,v); }); return authenticatedRequest<AccountingSummary>(`/api/accounting/summary${q.size ? `?${q.toString()}` : ""}`); };

export type BillingDocumentType = "GST_INVOICE" | "PERFORMANCE_INVOICE" | "QUOTATION" | "IGST_INVOICE" | "PURCHASE_BILL";
export interface BillingLineItem { description: string; details: string | null; amount: string; }
export interface BillingDocumentRecord {
  id:string; document_type:BillingDocumentType; document_number:string; client_name:string;
  client_email:string|null; client_phone:string|null; client_gstin:string|null; client_address:string|null;
  line_items:BillingLineItem[]; project_id:string|null; issue_date:string; due_date:string|null;
  subtotal:string; tax_rate:string; tax_amount:string; cgst_amount:string; sgst_amount:string;
  igst_amount:string; total_amount:string; status:string; notes:string|null; created_at:string;
}
export const getBillingDocuments = () => authenticatedRequest<BillingDocumentRecord[]>("/api/billing/documents");
export const createBillingDocument = (data: {
  document_type:BillingDocumentType; client_name:string; client_email:string|null; client_phone:string|null;
  client_gstin:string|null; client_address:string|null; project_id:string|null; issue_date:string; due_date:string|null;
  line_items:{description:string;details:string|null;amount:number}[];
  status:"Draft"|"Issued"|"Paid"|"Partially Paid"|"Cancelled"; notes:string|null;
}) => authenticatedRequest<BillingDocumentRecord>("/api/billing/documents",{method:"POST",body:JSON.stringify(data)});
export const updateBillingDocument = (id:string, data: Parameters<typeof createBillingDocument>[0]) => authenticatedRequest<BillingDocumentRecord>(`/api/billing/documents/${id}`,{method:"PATCH",body:JSON.stringify(data)});
export const deleteBillingDocument = (id:string) => authenticatedRequest<void>(`/api/billing/documents/${id}`,{method:"DELETE"});

export interface DashboardHolderSummary { id: string; name: string; total_income: string; total_expense: string; net_balance: string; }
export interface DashboardOverview { summary: AccountingSummary; account_holders: DashboardHolderSummary[]; outstanding_total: string; monthly_financials?: {month:number;income:number|string;expense:number|string}[]; projects: (ProjectRecord & {total_received:string;total_expenditure:string;pending_from_client:string;project_cash_balance:string})[]; recent_transactions: {id:string;category:string;transaction_type:"income"|"expense";amount:string;transaction_date:string;description:string|null}[]; }
export const getDashboardOverview = () => authenticatedRequest<DashboardOverview>("/api/dashboard/overview");
