import { useEffect, useState } from "react";
import Dashboard from "./components/Dashboard";
import {
  login as apiLogin,
  logout as apiLogout,
  getStoredUser,
  initialSetup,
  applyForRegistration,
  verifyEmail,
  resendVerificationEmail,
  API_BASE_URL,
} from "./services/api";

import {
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  Mail,
  ArrowLeft,
} from "lucide-react";

type Page =
  | "login"
  | "forgot"
  | "dashboard"
  | "setup"
  | "register"
  | "verify";

// MAIN APP
// =====================================================

function App() {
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

  // Keep the Render API warm while the app is actively being used.
  useEffect(() => {
    const HEARTBEAT_INTERVAL_MS = 8 * 60 * 1000;
    const INACTIVITY_LIMIT_MS = 10 * 60 * 1000;
    let lastActivityAt = Date.now();

    const ping = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityAt > INACTIVITY_LIMIT_MS) return;
      void fetch(`${API_BASE_URL}/health`, {
        method: "GET",
        cache: "no-store",
        credentials: "omit",
      }).catch(() => {
        // Keep-alive failures must not interrupt app usage.
      });
    };

    const markActivity = () => {
      lastActivityAt = Date.now();
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"] as const;
    events.forEach((name) => window.addEventListener(name, markActivity, { passive: true }));
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        markActivity();
        ping();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    ping();
    const timer = window.setInterval(ping, HEARTBEAT_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, markActivity));
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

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

            <section className="bg-white rounded-2xl border border-[#E8E4DC] shadow-[0_12px_40px_rgba(35,30,20,0.06)] p-7 sm:p-10">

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
                  className="w-full px-4 py-3.5 mb-5 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10 disabled:opacity-60"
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
                    className="w-full px-4 py-3.5 pr-12 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10 disabled:opacity-60"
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

                <div className="flex justify-start mt-3">
                  <button
                    type="button"
                    disabled={loading || !email.trim()}
                    onClick={async () => {
                      setError("");
                      setSuccess("");
                      setLoading(true);
                      try {
                        const result = await resendVerificationEmail(email);
                        setSuccess(result.message);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Unable to request a verification email.");
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="text-xs font-medium text-[#E9786D] hover:underline disabled:opacity-50"
                  >
                    Resend verification email
                  </button>
                </div>
                {success && <SuccessMessage message={success} />}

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

            <section className="bg-white rounded-2xl border border-[#E8E4DC] shadow-[0_12px_40px_rgba(35,30,20,0.06)] p-7 sm:p-10">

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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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

            <section className="bg-white rounded-2xl border border-[#E8E4DC] shadow-[0_12px_40px_rgba(35,30,20,0.06)] p-7 sm:p-10">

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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] bg-white outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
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
                    className="w-full px-4 py-3 rounded-xl border border-[#E8E4DC] outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10 resize-none"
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

            <section className="bg-white rounded-2xl border border-[#E8E4DC] shadow-[0_12px_40px_rgba(35,30,20,0.06)] p-7 sm:p-10 text-center">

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

            <section className="bg-white rounded-2xl border border-[#E8E4DC] shadow-[0_12px_40px_rgba(35,30,20,0.06)] p-7 sm:p-10">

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