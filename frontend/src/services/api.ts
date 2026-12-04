const API_BASE_URL = "http://127.0.0.1:8000";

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

// LOGIN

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

// INITIAL PLATFORM SETUP

export async function initialSetup(
  details: InitialSetupData
): Promise<RegistrationResponse> {
  return request<RegistrationResponse>(
    "/api/registration/initial-setup",
    {
      method: "POST",
      body: JSON.stringify(details),
    }
  );
}

// APPLY FOR REGISTRATION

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

// VERIFY EMAIL

export async function verifyEmail(token: string): Promise<{
  message: string;
}> {
  return request("/api/registration/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

// AUTHENTICATED API REQUEST

export async function authenticatedRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  return request<T>(endpoint, options, true);
}

// GET STORED USER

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

// GET ACCESS TOKEN

export function getAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

// CHECK LOGIN STATUS

export function isLoggedIn(): boolean {
  return Boolean(
    sessionStorage.getItem(TOKEN_KEY) &&
    sessionStorage.getItem(USER_KEY)
  );
}

// LOGOUT

export function logout(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}