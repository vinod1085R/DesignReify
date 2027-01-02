import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
import UserManagement from "./components/UserManagement";
import Clients from "./components/Clients";
import Projects from "./components/Projects";
import {
  login as apiLogin,
  logout as apiLogout,
  getStoredUser,
  initialSetup,
  applyForRegistration,
  verifyEmail,
} from "./services/api";

import {
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  Mail,
  ArrowLeft,
  LayoutDashboard,
  Users,
  FolderKanban,
  Wallet,
  ReceiptText,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  Clock3,
  CircleCheck,
  CircleAlert,
  LogOut,
} from "lucide-react";

type Page =
  | "login"
  | "forgot"
  | "dashboard"
  | "setup"
  | "register"
  | "verify";

type NavigationItem = {
  label: string;
  icon: React.ElementType;
};

const navigation: NavigationItem[] = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Clients", icon: Users },
  { label: "Projects", icon: FolderKanban },
  { label: "Accounts", icon: Wallet },
  { label: "Billing", icon: ReceiptText },
  { label: "Reports", icon: ChartNoAxesCombined },
];

const transactions = [
  {
    name: "Apartment Interior Design",
    category: "Client Payment",
    date: "21 Nov 2026",
    amount: "+ ₹85,000",
    type: "income",
    status: "Completed",
  },
  {
    name: "Office Expenses",
    category: "Operating Expense",
    date: "20 Nov 2026",
    amount: "- ₹12,500",
    type: "expense",
    status: "Completed",
  },
  {
    name: "Villa Project",
    category: "Client Payment",
    date: "19 Nov 2026",
    amount: "+ ₹1,20,000",
    type: "income",
    status: "Completed",
  },
  {
    name: "Staff Salary",
    category: "Salary",
    date: "18 Nov 2026",
    amount: "- ₹35,000",
    type: "expense",
    status: "Pending",
  },
];

const projects = [
  {
    name: "Luxury Apartment Interior",
    client: "Rahul Sharma",
    category: "Residential",
    progress: 75,
    status: "In Progress",
  },
  {
    name: "Modern Villa Design",
    client: "Priya Reddy",
    category: "Villa",
    progress: 45,
    status: "In Progress",
  },
  {
    name: "Corporate Office Interior",
    client: "ABC Technologies",
    category: "Commercial",
    progress: 100,
    status: "Completed",
  },
];

// =====================================================
// MAIN APP
// =====================================================

function App() {
  useEffect(() => {
    const HEALTH_URL = `${API_BASE_URL}/health`;
    
        // Keep the backend warm only while someone is actively using this app.
        const HEARTBEAT_INTERVAL_MS = 8 * 60 * 1000;
        const INACTIVITY_LIMIT_MS = 10 * 60 * 1000;
        let lastActivityAt = Date.now();
        let wasActive = true;
    
        const sendKeepAlive = () => {
            if (document.visibilityState !== "visible") return;
            if (Date.now() - lastActivityAt > INACTIVITY_LIMIT_MS) return;
    
            fetch(HEALTH_URL, {
                method: "GET",
                mode: "no-cors",
                cache: "no-store",
                credentials: "omit",
                keepalive: true
            }).catch(() => {
                // A failed background ping must never interrupt normal app usage.
            });
        };
    
        const markActivity = () => {
            const now = Date.now();
            const resumedAfterIdle = !wasActive ||
                now - lastActivityAt > INACTIVITY_LIMIT_MS;
    
            lastActivityAt = now;
            wasActive = true;
    
            if (resumedAfterIdle) sendKeepAlive();
        };
    
        ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"].forEach(
            (eventName) => window.addEventListener(eventName, markActivity, { passive: true })
        );
    
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") {
                markActivity();
                sendKeepAlive();
            } else {
                wasActive = false;
            }
        });
    
        sendKeepAlive();
    
        const keepAliveTimer = window.setInterval(() => {
            const active = Date.now() - lastActivityAt <= INACTIVITY_LIMIT_MS;
            wasActive = active;
            if (active) sendKeepAlive();
        }, HEARTBEAT_INTERVAL_MS);
    
        window.addEventListener("pagehide", () => {
            window.clearInterval(keepAliveTimer);
        }, { once: true });
    
    return () => window.clearInterval(keepAliveTimer);
  }, []);

  const storedUser = getStoredUser();

  const verificationToken = new URLSearchParams(
    window.location.search
  ).get("token");

  const [page, setPage] = useState<Page>(
    storedUser
      ? "dashboard"
      : verificationToken
        ? "verify"
        : "login"
  );

  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [fullName, setFullName] = useState("");
  const [setupToken, setSetupToken] = useState("");

  const [requestedRole, setRequestedRole] = useState<
    "PROPRIETOR" | "WORKER"
  >("WORKER");

  const [reason, setReason] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =====================================================
  // EMAIL VERIFICATION
  // =====================================================

  useEffect(() => {
    if (page !== "verify" || !verificationToken) {
      return;
    }

    let cancelled = false;

    const verify = async () => {
      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const result = await verifyEmail(verificationToken);

        if (!cancelled) {
          setSuccess(result.message);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify your email."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void verify();

    return () => {
      cancelled = true;
    };
  }, [page, verificationToken]);

  // =====================================================
  // LOGIN
  // =====================================================

  const handleLogin = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      await apiLogin(email.trim(), password);

      setPassword("");
      setPage("dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // INITIAL PROPRIETOR SETUP
  // =====================================================

  const handleInitialSetup = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const result = await initialSetup({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        setup_token: setupToken,
      });

      setSuccess(result.message);

      setPassword("");
      setSetupToken("");

      setEmail(result.email);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create the workspace."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // REGISTRATION APPLICATION
  // =====================================================

  const handleRegistration = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const result = await applyForRegistration({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        requested_role: requestedRole,
        reason: reason.trim() || undefined,
      });

      setSuccess(result.message);

      setPassword("");
      setReason("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your application."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout = () => {
    apiLogout();

    setEmail("");
    setPassword("");
    setError("");
    setSuccess("");

    setPage("login");
  };

  // =====================================================
  // DASHBOARD
  // =====================================================

  if (page === "dashboard") {
    return <Dashboard onLogout={handleLogout} />;
  }

  // =====================================================
  // AUTHENTICATION PAGE LAYOUT
  // =====================================================

  return (
    <main className="min-h-screen bg-[#F7F6F3] flex flex-col">

      <div className="h-1 bg-[#F77F73]" />

      <div className="flex-1 flex items-center justify-center px-5 py-12">

        <div className="w-full max-w-[460px]">

          {/* BRANDING */}

          <div className="text-center mb-9">

            <img
              src="/designreify-logo.png"
              alt="DesignReify"
              className="w-[280px] max-w-full mx-auto object-contain"
            />

            <p className="text-xs tracking-[0.28em] text-[#858585] mt-5">
              BUSINESS MANAGEMENT SUITE
            </p>

          </div>

          {/* ================================================= */}
          {/* LOGIN */}
          {/* ================================================= */}

          {page === "login" && (

            <section className="bg-white rounded-2xl border border-[#EAE8E5] shadow-sm p-7 sm:p-10">

              <div className="mb-8">

                <div className="w-11 h-11 rounded-xl bg-[#FFF0EE] flex items-center justify-center mb-5">

                  <LockKeyhole
                    size={21}
                    className="text-[#F0786D]"
                  />

                </div>

                <h1 className="text-2xl font-semibold text-[#292929]">
                  Welcome back
                </h1>

                <p className="text-sm text-[#858585] mt-2">
                  Sign in to access your DesignReify workspace.
                </p>

              </div>

              <button
                type="button"
                onClick={() =>
                  alert("Google authentication will be connected later.")
                }
                className="w-full flex items-center justify-center gap-3 border border-[#E5E5E5] rounded-xl py-3.5 text-sm font-medium hover:bg-[#FAFAFA] transition"
              >

                <span className="text-lg font-bold text-[#4285F4]">
                  G
                </span>

                Continue with Google

              </button>

              <div className="flex items-center gap-4 my-7">

                <div className="h-px bg-[#EAEAEA] flex-1" />

                <span className="text-xs text-[#AAAAAA]">
                  OR
                </span>

                <div className="h-px bg-[#EAEAEA] flex-1" />

              </div>

              <form onSubmit={handleLogin}>

                <label className="block text-sm font-medium mb-2">
                  Email address
                </label>

                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                  disabled={loading}
                  className="w-full px-4 py-3.5 mb-5 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73] focus:ring-4 focus:ring-[#F77F73]/10 disabled:opacity-60"
                />

                <label className="block text-sm font-medium mb-2">
                  Password
                </label>

                <div className="relative">

                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    className="w-full px-4 py-3.5 pr-12 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73] focus:ring-4 focus:ring-[#F77F73]/10 disabled:opacity-60"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#999999]"
                    aria-label="Toggle password visibility"
                  >

                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}

                  </button>

                </div>

                {error && <ErrorMessage message={error} />}

                <div className="flex justify-end mt-3 mb-7">

                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setPage("forgot");
                    }}
                    className="text-sm font-medium text-[#E9786D] hover:underline"
                  >
                    Forgot password?
                  </button>

                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-[#292929] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-[#444444] transition disabled:opacity-60"
                >

                  {loading ? "Signing in..." : "Sign in"}

                  {!loading && <ArrowRight size={17} />}

                </button>

              </form>

              <div className="mt-7 pt-6 border-t border-[#F0F0F0] text-center space-y-3">

                <p className="text-sm text-[#858585]">
                  New to DesignReify?
                </p>

                <button
                  onClick={() => {
                    setError("");
                    setSuccess("");
                    setFullName("");
                    setPassword("");
                    setReason("");
                    setPage("register");
                  }}
                  className="text-sm font-semibold text-[#E9786D] hover:underline"
                >
                  Apply for an account
                </button>

                <div>
                  <button
                    onClick={() => {
                      setError("");
                      setSuccess("");
                      setFullName("");
                      setPassword("");
                      setPage("setup");
                    }}
                    className="text-xs text-[#999999] hover:text-[#E9786D]"
                  >
                    First-time platform setup
                  </button>
                </div>

              </div>

              <SecurityFooter />

            </section>

          )}

          {/* ================================================= */}
          {/* INITIAL SETUP */}
          {/* ================================================= */}

          {page === "setup" && (

            <section className="bg-white rounded-2xl border border-[#EAE8E5] shadow-sm p-7 sm:p-10">

              <button
                onClick={() => {
                  setPage("login");
                  setError("");
                  setSuccess("");
                }}
                className="flex items-center gap-2 text-sm text-[#777777] hover:text-[#F0786D] mb-7"
              >
                <ArrowLeft size={17} />
                Back to login
              </button>

              <div className="w-12 h-12 rounded-xl bg-[#FFF0EE] flex items-center justify-center mb-6">

                <ShieldCheck
                  size={23}
                  className="text-[#F0786D]"
                />

              </div>

              <h1 className="text-2xl font-semibold text-[#292929]">
                Set up your workspace
              </h1>

              <p className="text-sm text-[#858585] mt-3 leading-relaxed">
                Create the first DesignReify proprietor account.
                This account will manage the initial workspace.
              </p>

              <form onSubmit={handleInitialSetup} className="mt-7 space-y-5">

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Full name
                  </label>

                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    maxLength={150}
                    autoComplete="name"
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Email address
                  </label>

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>

                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Minimum 12 characters"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Initial setup token
                  </label>

                  <input
                    type="password"
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    required
                    minLength={32}
                    autoComplete="off"
                    placeholder="Enter your private setup token"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                  <p className="text-[11px] text-[#999999] mt-2 leading-relaxed">
                    This is the private INITIAL_SETUP_TOKEN configured
                    in your backend environment. Never share it.
                  </p>

                </div>

                {error && <ErrorMessage message={error} />}

                {success && <SuccessMessage message={success} />}

                <button
                  type="submit"
                  disabled={loading || Boolean(success)}
                  className="w-full bg-[#292929] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-[#444444] disabled:opacity-60"
                >
                  {loading ? "Creating workspace..." : "Create workspace"}
                </button>

              </form>

              <SecurityFooter />

            </section>

          )}

          {/* ================================================= */}
          {/* REGISTRATION */}
          {/* ================================================= */}

          {page === "register" && (

            <section className="bg-white rounded-2xl border border-[#EAE8E5] shadow-sm p-7 sm:p-10">

              <button
                onClick={() => {
                  setPage("login");
                  setError("");
                  setSuccess("");
                }}
                className="flex items-center gap-2 text-sm text-[#777777] hover:text-[#F0786D] mb-7"
              >
                <ArrowLeft size={17} />
                Back to login
              </button>

              <h1 className="text-2xl font-semibold text-[#292929]">
                Request an account
              </h1>

              <p className="text-sm text-[#858585] mt-3 leading-relaxed">
                Submit your details. A DesignReify proprietor will
                review your application.
              </p>

              <form onSubmit={handleRegistration} className="mt-7 space-y-5">

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Full name
                  </label>

                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    maxLength={150}
                    autoComplete="name"
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Email address
                  </label>

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>

                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Minimum 12 characters"
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73]"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Account type
                  </label>

                  <select
                    value={requestedRole}
                    onChange={(e) =>
                      setRequestedRole(
                        e.target.value as "PROPRIETOR" | "WORKER"
                      )
                    }
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] bg-white outline-none focus:border-[#F77F73]"
                  >

                    <option value="WORKER">
                      Worker
                    </option>

                    <option value="PROPRIETOR">
                      Proprietor
                    </option>

                  </select>

                  <p className="text-[11px] text-[#999999] mt-2">
                    Proprietor applications are subject to the five-account limit.
                  </p>

                </div>

                <div>

                  <label className="block text-sm font-medium mb-2">
                    Reason for requesting access
                  </label>

                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={1000}
                    rows={3}
                    placeholder="Briefly explain why you need access..."
                    className="w-full px-4 py-3 rounded-xl border border-[#E5E5E5] outline-none focus:border-[#F77F73] resize-none"
                  />

                </div>

                {error && <ErrorMessage message={error} />}

                {success && <SuccessMessage message={success} />}

                <button
                  type="submit"
                  disabled={loading || Boolean(success)}
                  className="w-full bg-[#292929] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-[#444444] disabled:opacity-60"
                >
                  {loading ? "Submitting application..." : "Submit application"}
                </button>

              </form>

              <SecurityFooter />

            </section>

          )}

          {/* ================================================= */}
          {/* EMAIL VERIFICATION */}
          {/* ================================================= */}

          {page === "verify" && (

            <section className="bg-white rounded-2xl border border-[#EAE8E5] shadow-sm p-7 sm:p-10 text-center">

              <div className="w-14 h-14 rounded-2xl bg-[#FFF0EE] flex items-center justify-center mx-auto mb-6">

                <Mail
                  size={25}
                  className="text-[#F0786D]"
                />

              </div>

              <h1 className="text-2xl font-semibold text-[#292929]">
                Email verification
              </h1>

              {loading && (

                <p className="text-sm text-[#858585] mt-4">
                  Verifying your email address...
                </p>

              )}

              {success && (

                <div className="mt-6">
                  <SuccessMessage message={success} />
                  <p className="text-sm text-[#858585] mt-4">
                    You can now return to the login page.
                  </p>
                </div>

              )}

              {error && (

                <div className="mt-6">
                  <ErrorMessage message={error} />
                </div>

              )}

              {!verificationToken && (

                <p className="text-sm text-red-600 mt-4">
                  No verification token was found in this link.
                </p>

              )}

              <button
                onClick={() => {
                  window.history.replaceState(
                    {},
                    document.title,
                    window.location.pathname
                  );

                  setError("");
                  setSuccess("");
                  setPage("login");
                }}
                disabled={loading}
                className="w-full bg-[#292929] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-[#444444] disabled:opacity-60 mt-8"
              >
                Go to login
              </button>

              <SecurityFooter />

            </section>

          )}

          {/* ================================================= */}
          {/* FORGOT PASSWORD */}
          {/* ================================================= */}

          {page === "forgot" && (

            <section className="bg-white rounded-2xl border border-[#EAE8E5] shadow-sm p-7 sm:p-10">

              <button
                onClick={() => setPage("login")}
                className="flex items-center gap-2 text-sm text-[#777777] hover:text-[#F0786D] mb-8"
              >
                <ArrowLeft size={17} />
                Back to login
              </button>

              <div className="w-12 h-12 rounded-xl bg-[#FFF0EE] flex items-center justify-center mb-6">

                <Mail
                  size={23}
                  className="text-[#F0786D]"
                />

              </div>

              <h1 className="text-2xl font-semibold text-[#292929]">
                Password recovery
              </h1>

              <p className="text-sm text-[#858585] mt-3 leading-relaxed">
                Password recovery is currently being developed.
                Please contact a DesignReify proprietor for assistance.
              </p>

              <button
                onClick={() => setPage("login")}
                className="w-full bg-[#292929] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-[#444444] transition mt-8"
              >
                Back to login
              </button>

              <SecurityFooter />

            </section>

          )}

          <footer className="text-center mt-8">

            <p className="text-xs text-[#A0A0A0]">
              © 2026 DesignReify. All rights reserved.
            </p>

          </footer>

        </div>

      </div>

    </main>
  );
}

// =====================================================
// AUTHENTICATION MESSAGES
// =====================================================

function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="mt-5 rounded-xl bg-red-50 border border-red-100 px-4 py-3">
      <p className="text-sm text-red-600">{message}</p>
    </div>
  );
}

function SuccessMessage({ message }: { message: string }) {
  return (
    <div className="mt-5 rounded-xl bg-green-50 border border-green-100 px-4 py-3">
      <p className="text-sm text-green-700">{message}</p>
    </div>
  );
}

// =====================================================
// SIDEBAR BRAND
// =====================================================

function SidebarBrand() {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/designreify-mark.png"
        alt="DesignReify Logo"
        className="w-10 h-10 ml-3 rounded-full object-cover shrink-0 relative left-2"
      />

      <div className="text-[23px] tracking-tight font-medium whitespace-nowrap">
        <span className="text-[#F77F73]">
          <b>Design</b>
        </span>

        <span className="text-white">
          <b>Reify</b>
        </span>
      </div>
    </div>
  );
}

// =====================================================
// DASHBOARD
// =====================================================

function Dashboard({
  onLogout,
}: {
  onLogout: () => void;
}) {
  const storedUser = getStoredUser();

  const isProprietor = storedUser?.role === "SUPER_ADMIN";

const [activeTab, setActiveTab] = useState("Dashboard");
const visibleNavigation = navigation;
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentDate = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="min-h-screen bg-[#F7F6F3] flex text-[#292929]">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-[260px] bg-[#292929] text-white flex flex-col transition-transform duration-300 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-[76px] flex items-center justify-between px-5 border-b border-white/10">

          <SidebarBrand />

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-white/70"
          >
            <X size={21} />
          </button>

        </div>

        <div className="px-5 pt-8 pb-3">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-white/40 uppercase">
            Workspace
          </p>
        </div>

        <nav className="px-3 space-y-1">
          {visibleNavigation.map((item) => {
            const Icon = item.icon;
            const selected = activeTab === item.label;

            return (
              <button
                key={item.label}
                onClick={() => {
                  setActiveTab(item.label);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
                  selected
                    ? "bg-[#F77F73] text-white shadow-lg shadow-[#F77F73]/10"
                    : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={19} />

                <span className="font-medium">
                  {item.label}
                </span>

                {selected && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 pt-9 pb-3">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-white/40 uppercase">
            Administration
          </p>
        </div>

        <nav className="px-3 space-y-1">

          <button
            onClick={() => {
              setActiveTab("User Management");
              setSidebarOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
              activeTab === "User Management"
                ? "bg-[#F77F73] text-white"
                : "text-white/65 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Users size={19} />
            User Management
          </button>

          <button
            onClick={() => {
              setActiveTab("Settings");
              setSidebarOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition ${
              activeTab === "Settings"
                ? "bg-[#F77F73] text-white"
                : "text-white/65 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Settings size={19} />
            Settings
          </button>

        </nav>

        {/* SIDEBAR FOOTER */}

        <div className="mt-auto p-4">

          <div className="bg-white/5 rounded-xl p-4 border border-white/10">

            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck
                size={17}
                className="text-[#F77F73]"
              />

              <span className="text-xs font-semibold">
                Secure Workspace
              </span>
            </div>

            <p className="text-[11px] text-white/45 leading-relaxed">
              Authorised access for DesignReify team members.
            </p>

          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-3 w-full px-4 py-4 text-sm text-white/60 hover:text-white transition"
          >
            <LogOut size={18} />
            Sign out
          </button>

        </div>
      </aside>

      {/* MAIN AREA */}

      <main className="flex-1 min-w-0">

        {/* TOP BAR */}

        <header className="h-[76px] bg-white border-b border-[#ECEAE7] flex items-center justify-between px-5 md:px-7 lg:px-8 sticky top-0 z-30">

          <div className="flex items-center gap-4">

            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#F7F6F3]"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-xs text-[#999999]">
                Workspace
              </p>

              <h2 className="text-lg font-semibold">
                {activeTab}
              </h2>
            </div>

          </div>

          <div className="flex items-center gap-3 md:gap-5">

            <div className="hidden md:flex items-center gap-2 bg-[#F7F6F3] px-4 py-2.5 rounded-xl w-[230px]">
              <Search
                size={17}
                className="text-[#999999]"
              />

              <input
                placeholder="Search anything..."
                className="bg-transparent outline-none text-sm w-full"
              />
            </div>

            <button className="relative p-2.5 rounded-xl hover:bg-[#F7F6F3]">
              <Bell
                size={20}
                className="text-[#777777]"
              />

              <span className="absolute top-2 right-2 w-2 h-2 bg-[#F77F73] rounded-full border-2 border-white" />
            </button>

            <div className="h-9 w-px bg-[#EAE8E5] hidden sm:block" />

            {/* LOGGED-IN USER */}

            <div className="flex items-center gap-3">

              <img
                src="/designreify-mark.png"
                alt="DesignReify Logo"
                className="w-10 h-10 rounded-full object-cover shrink-0 relative left-1"
              />

              <div className="hidden sm:block">

                <p className="text-sm font-semibold text-[#292929]">
                  {storedUser?.full_name || "DesignReify User"}
                </p>

                <p className="text-[11px] text-[#999999]">
                  {storedUser?.role === "SUPER_ADMIN"
                    ? "Proprietor"
                    : "Worker"}
                </p>

              </div>

              <ChevronDown
                size={15}
                className="text-[#999999] hidden sm:block"
              />

            </div>

          </div>
        </header>

       {/* DASHBOARD CONTENT */}

{isProprietor && activeTab === "User Management" && (
  <div className="p-5 md:p-7 lg:p-8 max-w-[1800px] mx-auto">
    <UserManagement />
    
  </div>
  )}
{activeTab === "Clients" && <Clients />}
{activeTab === "Projects" && <Projects />}

<div
  className={`${
    isProprietor && activeTab === "User Management"
      ? "hidden"
      : ""
  } p-5 md:p-7 lg:p-8 max-w-[1800px] mx-auto`}
>
  </div>
        <div className={`${activeTab === "User Management" ||
                            activeTab === "Clients" ||
                            activeTab === "Projects" ? "hidden" : ""} p-5 md:p-7 lg:p-8 max-w-[1800px] mx-auto`}>

          {/* WELCOME */}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">

            <div>
              <p className="text-sm text-[#999999] mb-2">
                Welcome to your workspace
              </p>

              <h1 className="text-2xl md:text-[30px] font-semibold tracking-tight">
                Good evening
              </h1>

              <p className="text-sm text-[#888888] mt-2">
                Here's what's happening with your business today.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">

              <button className="flex items-center gap-2 bg-white border border-[#E8E6E2] px-4 py-3 rounded-xl text-sm font-medium hover:bg-[#FAFAFA] transition">
                <CalendarDays
                  size={17}
                  className="text-[#888888]"
                />

                {currentDate}

                <ChevronDown size={15} />
              </button>

              <button className="flex items-center gap-2 bg-[#292929] text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-[#444444] transition">
                <Plus size={17} />
                New Entry
              </button>

            </div>
          </div>

          {/* SAMPLE DATA NOTICE */}

          <div className="mb-6 bg-[#FFF8ED] border border-[#F2E2C6] rounded-xl px-4 py-3 flex items-center gap-3">

            <CircleAlert
              size={18}
              className="text-[#B98535] shrink-0"
            />

            <p className="text-xs text-[#806333]">
              Preview mode — figures below are sample data, not your actual accounts.
            </p>

          </div>

          {/* FINANCIAL CARDS */}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">

            <StatCard
              title="Total Income"
              amount="₹12,85,000"
              change="+12.8%"
              description="Compared to last month"
              icon={TrendingUp}
              positive
            />

            <StatCard
              title="Total Expenses"
              amount="₹4,25,000"
              change="+4.2%"
              description="Compared to last month"
              icon={TrendingDown}
              positive={false}
            />

            <StatCard
              title="Available Balance"
              amount="₹8,60,000"
              change="+8.6%"
              description="Current account balance"
              icon={Wallet}
              positive
            />

            <StatCard
              title="Outstanding Payments"
              amount="₹2,45,000"
              change="6 pending"
              description="Payments to be collected"
              icon={IndianRupee}
              positive={false}
            />

          </div>

          {/* CHART + SUMMARY */}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-8">

            {/* FINANCIAL OVERVIEW */}

            <section className="xl:col-span-2 bg-white border border-[#ECEAE7] rounded-2xl p-6">

              <div className="flex flex-wrap items-center justify-between gap-4 mb-8">

                <div>
                  <h3 className="font-semibold text-base">
                    Financial Overview
                  </h3>

                  <p className="text-xs text-[#999999] mt-1">
                    Income and expenses throughout the year
                  </p>
                </div>

                <button className="flex items-center gap-2 text-xs border border-[#EAE8E5] rounded-lg px-3 py-2">
                  This year
                  <ChevronDown size={14} />
                </button>

              </div>

              <div className="flex flex-wrap gap-5 mb-6">

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F77F73]" />
                  <span className="text-xs text-[#777777]">
                    Income
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#DAD8D3]" />
                  <span className="text-xs text-[#777777]">
                    Expenses
                  </span>
                </div>

              </div>

              <div className="h-[230px] flex items-end justify-between gap-3 border-b border-[#EEEEEE] pb-2">

                {[
                  [45, 25],
                  [65, 32],
                  [52, 28],
                  [80, 40],
                  [60, 35],
                  [90, 45],
                  [70, 38],
                  [85, 42],
                  [58, 30],
                  [95, 48],
                  [76, 35],
                  [100, 52],
                ].map(([income, expense], index) => (

                  <div
                    key={index}
                    className="flex-1 flex items-end justify-center gap-1 h-full"
                  >

                    <div
                      style={{ height: `${income}%` }}
                      className="w-[40%] max-w-[18px] bg-[#F77F73] rounded-t-md"
                    />

                    <div
                      style={{ height: `${expense}%` }}
                      className="w-[40%] max-w-[18px] bg-[#DAD8D3] rounded-t-md"
                    />

                  </div>

                ))}

              </div>

              <div className="flex justify-between mt-3 text-[10px] text-[#999999]">

                {[
                  "Jan",
                  "Feb",
                  "Mar",
                  "Apr",
                  "May",
                  "Jun",
                  "Jul",
                  "Aug",
                  "Sep",
                  "Oct",
                  "Nov",
                  "Dec",
                ].map((month) => (
                  <span key={month}>{month}</span>
                ))}

              </div>
            </section>

            {/* PROJECT SUMMARY */}

            <section className="bg-white border border-[#ECEAE7] rounded-2xl p-6">

              <div className="flex items-center justify-between mb-6">

                <div>
                  <h3 className="font-semibold text-base">
                    Project Summary
                  </h3>

                  <p className="text-xs text-[#999999] mt-1">
                    Current project status
                  </p>
                </div>

                <button className="p-2 hover:bg-[#F7F6F3] rounded-lg">
                  <MoreHorizontal size={19} />
                </button>

              </div>

              <div className="space-y-6">

                <ProjectSummary
                  label="In Progress"
                  value="12"
                  percentage={65}
                  color="bg-[#F77F73]"
                />

                <ProjectSummary
                  label="Completed"
                  value="28"
                  percentage={85}
                  color="bg-[#65A987]"
                />

                <ProjectSummary
                  label="Upcoming"
                  value="05"
                  percentage={30}
                  color="bg-[#D5B16A]"
                />

              </div>

              <div className="mt-8 pt-5 border-t border-[#EEEEEE] flex justify-between items-center">

                <div>
                  <p className="text-xs text-[#999999]">
                    Total Projects
                  </p>

                  <p className="text-2xl font-semibold mt-1">
                    45
                  </p>
                </div>

                <div className="w-11 h-11 rounded-xl bg-[#FFF0EE] flex items-center justify-center">
                  <FolderKanban
                    size={21}
                    className="text-[#F0786D]"
                  />
                </div>

              </div>
            </section>
          </div>

          {/* TABLES */}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

            {/* TRANSACTIONS */}

            <section className="xl:col-span-2 bg-white border border-[#ECEAE7] rounded-2xl overflow-hidden">

              <div className="p-6 flex items-center justify-between border-b border-[#EEEEEE]">

                <div>
                  <h3 className="font-semibold text-base">
                    Recent Transactions
                  </h3>

                  <p className="text-xs text-[#999999] mt-1">
                    Latest financial activities
                  </p>
                </div>

                <button className="text-xs font-semibold text-[#E9786D] hover:underline">
                  View all
                </button>

              </div>

              <div className="overflow-x-auto">

                <table className="w-full min-w-[600px] text-left">

                  <thead className="bg-[#FAFAF9]">

                    <tr className="text-[11px] text-[#999999]">

                      <th className="px-6 py-4 font-medium">
                        TRANSACTION
                      </th>

                      <th className="px-4 py-4 font-medium">
                        DATE
                      </th>

                      <th className="px-4 py-4 font-medium">
                        AMOUNT
                      </th>

                      <th className="px-6 py-4 font-medium">
                        STATUS
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {transactions.map((transaction, index) => (

                      <tr
                        key={index}
                        className="border-t border-[#F0F0F0] hover:bg-[#FAFAFA]"
                      >

                        <td className="px-6 py-4">

                          <div className="flex items-center gap-3">

                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                                transaction.type === "income"
                                  ? "bg-[#EAF6EF] text-[#43966A]"
                                  : "bg-[#FFF0EE] text-[#E9786D]"
                              }`}
                            >

                              {transaction.type === "income" ? (
                                <ArrowDownRight size={18} />
                              ) : (
                                <ArrowUpRight size={18} />
                              )}

                            </div>

                            <div>

                              <p className="text-xs font-semibold">
                                {transaction.name}
                              </p>

                              <p className="text-[10px] text-[#999999] mt-1">
                                {transaction.category}
                              </p>

                            </div>

                          </div>

                        </td>

                        <td className="px-4 py-4 text-xs text-[#888888]">
                          {transaction.date}
                        </td>

                        <td
                          className={`px-4 py-4 text-xs font-semibold ${
                            transaction.type === "income"
                              ? "text-[#41966A]"
                              : "text-[#E9786D]"
                          }`}
                        >
                          {transaction.amount}
                        </td>

                        <td className="px-6 py-4">

                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2.5 py-1.5 rounded-full ${
                              transaction.status === "Completed"
                                ? "bg-[#EAF6EF] text-[#41966A]"
                                : "bg-[#FFF6E7] text-[#B98535]"
                            }`}
                          >

                            {transaction.status === "Completed" ? (
                              <CircleCheck size={12} />
                            ) : (
                              <Clock3 size={12} />
                            )}

                            {transaction.status}

                          </span>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>
            </section>

            {/* ACTIVE PROJECTS */}

            <section className="bg-white border border-[#ECEAE7] rounded-2xl overflow-hidden">

              <div className="p-6 flex items-center justify-between border-b border-[#EEEEEE]">

                <div>
                  <h3 className="font-semibold text-base">
                    Active Projects
                  </h3>

                  <p className="text-xs text-[#999999] mt-1">
                    Recently updated projects
                  </p>
                </div>

                <button className="text-xs font-semibold text-[#E9786D] hover:underline">
                  View all
                </button>

              </div>

              <div className="p-5 space-y-6">

                {projects.map((project, index) => (

                  <div key={index}>

                    <div className="flex justify-between gap-3 mb-2">

                      <div>

                        <p className="text-xs font-semibold">
                          {project.name}
                        </p>

                        <p className="text-[10px] text-[#999999] mt-1">
                          {project.client} · {project.category}
                        </p>

                      </div>

                      <MoreHorizontal
                        size={17}
                        className="text-[#AAAAAA] shrink-0"
                      />

                    </div>

                    <div className="h-1.5 rounded-full bg-[#EEEEEE] overflow-hidden mt-3">

                      <div
                        style={{ width: `${project.progress}%` }}
                        className={`h-full rounded-full ${
                          project.status === "Completed"
                            ? "bg-[#65A987]"
                            : "bg-[#F77F73]"
                        }`}
                      />

                    </div>

                    <div className="flex justify-between mt-2">

                      <span className="text-[10px] text-[#999999]">
                        {project.status}
                      </span>

                      <span className="text-[10px] font-semibold">
                        {project.progress}%
                      </span>

                    </div>

                  </div>

                ))}

              </div>

              <div className="px-5 pb-5">

                <button className="w-full border border-dashed border-[#E5C2BD] text-[#E9786D] rounded-xl py-3 text-xs font-medium hover:bg-[#FFF8F7] transition flex items-center justify-center gap-2">
                  <Plus size={15} />
                  Add New Project
                </button>

              </div>
            </section>
          </div>

          {/* FOOTER */}

          <footer className="mt-10 pt-6 border-t border-[#EAE8E5] flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-[#AAAAAA]">

            <p>© 2026 DesignReify. All rights reserved.</p>

            <p>Business Management Suite · Preview</p>

          </footer>

        </div>
      </main>
    </div>
  );
}

// =====================================================
// REUSABLE COMPONENTS
// =====================================================

function StatCard({
  title,
  amount,
  change,
  description,
  icon: Icon,
  positive,
}: {
  title: string;
  amount: string;
  change: string;
  description: string;
  icon: React.ElementType;
  positive: boolean;
}) {
  return (
    <div className="bg-white border border-[#ECEAE7] rounded-2xl p-5 hover:shadow-md transition">

      <div className="flex items-center justify-between mb-5">

        <p className="text-xs text-[#888888] font-medium">
          {title}
        </p>

        <div className="w-10 h-10 rounded-xl bg-[#FFF0EE] flex items-center justify-center">

          <Icon
            size={19}
            className="text-[#F0786D]"
          />

        </div>

      </div>

      <h3 className="text-[23px] font-semibold tracking-tight">
        {amount}
      </h3>

      <div className="flex flex-wrap items-center gap-2 mt-3">

        <span
          className={`flex items-center gap-1 text-[10px] font-semibold ${
            positive
              ? "text-[#41966A]"
              : "text-[#D18A54]"
          }`}
        >

          {positive ? (
            <TrendingUp size={13} />
          ) : (
            <TrendingDown size={13} />
          )}

          {change}

        </span>

        <span className="text-[10px] text-[#AAAAAA]">
          {description}
        </span>

      </div>
    </div>
  );
}

// =====================================================
// PROJECT SUMMARY
// =====================================================

function ProjectSummary({
  label,
  value,
  percentage,
  color,
}: {
  label: string;
  value: string;
  percentage: number;
  color: string;
}) {
  return (
    <div>

      <div className="flex justify-between items-center mb-3">

        <div className="flex items-center gap-2">

          <span className={`w-2 h-2 rounded-full ${color}`} />

          <span className="text-xs text-[#777777]">
            {label}
          </span>

        </div>

        <span className="text-sm font-semibold">
          {value}
        </span>

      </div>

      <div className="h-1.5 bg-[#EEEEEE] rounded-full overflow-hidden">

        <div
          style={{ width: `${percentage}%` }}
          className={`h-full rounded-full ${color}`}
        />

      </div>

    </div>
  );
}

// =====================================================
// SECURITY FOOTER
// =====================================================

function SecurityFooter() {
  return (
    <div className="flex items-center justify-center gap-2 mt-8 pt-6 border-t border-[#F0F0F0]">

      <ShieldCheck
        size={16}
        className="text-[#F0786D]"
      />

      <span className="text-xs text-[#999999]">
        Secure access for authorised members
      </span>

    </div>
  );
}

export default App;