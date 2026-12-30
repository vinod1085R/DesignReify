import { useCallback, useEffect, useState } from "react";

import {
  Users,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";

import {
  getUsers,
  updateUserStatus,
  getRegistrationRequests,
  reviewRegistrationRequest,
  type ManagedUser,
  type RegistrationRequestItem,
} from "../services/api";

export default function UserManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; label: string; danger: boolean; run: () => Promise<void> } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleStatusChange(user: ManagedUser) {
    const action = user.is_active ? "deactivate" : "activate";

    setConfirmAction({
      title: action === "activate" ? "Activate account" : "Deactivate account",
      message: `Are you sure you want to ${action} ${user.full_name}'s account?`,
      label: action === "activate" ? "Activate account" : "Deactivate account",
      danger: user.is_active,
      run: async () => {
        setUpdating(user.id);
    setError("");
    setSuccess("");

    try {
      const updatedUser = await updateUserStatus(
        user.id,
        !user.is_active
      );

      setUsers((previous) =>
        previous.map((item) =>
          item.id === updatedUser.id ? updatedUser : item
        )
      );

      setSuccess(
        `${updatedUser.full_name}'s account has been ${
          updatedUser.is_active ? "activated" : "deactivated"
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update account."
      );
        setUpdating(null);
        setConfirmAction(null);
      }
    });
  }

  const filteredUsers = users.filter((user) => {
    const query = search.toLowerCase();

    return (
      user.full_name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      user.role.toLowerCase().includes(query)
    );
  });

  const proprietors = users.filter(
    (user) => user.role === "SUPER_ADMIN"
  ).length;

  const workers = users.filter(
    (user) => user.role === "DATA_ENTRY"
  ).length;

  const activeUsers = users.filter(
    (user) => user.is_active
  ).length;

  return (
    <div className="dr-page-enter mx-auto w-full max-w-[1600px] space-y-6 p-5 md:p-7 lg:p-8">

      {/* PAGE HEADER */}

      <div className="mb-1 flex flex-col gap-4 rounded-2xl border border-[#ECE8E1] bg-white p-5 shadow-[0_3px_16px_rgba(35,30,20,0.035)] sm:flex-row sm:items-center sm:justify-between md:p-6">
        <div>
          <p className="text-sm text-[#999999] mb-2">
            Administration
          </p>

          <h1 className="text-2xl md:text-[30px] font-semibold tracking-tight">
            User Management
          </h1>

          <p className="text-sm text-[#888888] mt-2">
            Manage proprietor and worker accounts.
          </p>
        </div>

        <button
          onClick={() => void loadUsers()}
          disabled={loading}
          className="flex items-center justify-center gap-2 bg-[#292929] text-white px-5 py-3 rounded-xl text-sm font-medium hover:bg-[#444444] disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh Users
        </button>
      </div>

      {/* NOTIFICATIONS */}

      {error && (
        <div className="mb-5 flex items-center gap-3 bg-[#FFF0EE] border border-[#F4C7C1] text-[#B94E43] rounded-xl p-4 text-sm">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 flex items-center gap-3 bg-[#EAF6EF] border border-[#C6E7D2] text-[#347A52] rounded-xl p-4 text-sm">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Users"
          value={users.length}
          icon={Users}
        />

        <SummaryCard
          title="Proprietors"
          value={`${proprietors} / 5`}
          icon={ShieldCheck}
        />

        <SummaryCard
          title="Workers"
          value={workers}
          icon={UserRound}
        />

        <SummaryCard
          title="Active Accounts"
          value={activeUsers}
          icon={CheckCircle2}
        />
      </div>

      {/* REGISTRATION REQUESTS */}

<RegistrationRequests />


      {/* USER TABLE */}

      <section className="bg-white border border-[#E8E4DC] rounded-2xl bg-white shadow-[0_3px_16px_rgba(35,30,20,0.035)] overflow-hidden">
        <div className="p-5 md:p-6 border-b border-[#EEEEEE] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-base">
              Registered Accounts
            </h2>

            <p className="text-xs text-[#999999] mt-1">
              Accounts retrieved from your DesignReify database.
            </p>
          </div>

          <div className="relative w-full md:w-[280px]">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#999999]"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users..."
              className="w-full border border-[#EAE8E5] rounded-xl pl-10 pr-4 py-3 text-sm outline-none focus:border-[#F0786D] focus:ring-4 focus:ring-[#F0786D]/10"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#999999]">
            <RefreshCw
              size={22}
              className="animate-spin mx-auto mb-3"
            />
            Loading user accounts...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <Users
              size={30}
              className="mx-auto mb-3 text-[#BBBBBB]"
            />

            <p className="font-medium text-sm">
              No users found
            </p>

            <p className="text-xs text-[#999999] mt-2">
              Try another search term.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-[#F9F8F5]">
                <tr className="text-[10px] tracking-wider text-[#999999]">
                  <th className="px-6 py-4 font-semibold">
                    USER
                  </th>

                  <th className="px-4 py-4 font-semibold">
                    ROLE
                  </th>

                  <th className="px-4 py-4 font-semibold">
                    ACCOUNT STATUS
                  </th>

                  <th className="px-4 py-4 font-semibold">
                    EMAIL VERIFICATION
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    ACTION
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="dr-table-row border-t border-[#F0F0F0] hover:bg-[#FFF8F6]"
                  >
                    <td className="px-6 py-5">
                      <p className="text-sm font-semibold">
                        {user.full_name}
                      </p>

                      <p className="text-xs text-[#999999] mt-1">
                        {user.email}
                      </p>
                    </td>

                    <td className="px-4 py-5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-semibold ${
                          user.role === "SUPER_ADMIN"
                            ? "bg-[#FFF0EE] text-[#D66C62]"
                            : "bg-[#F0F0F0] text-[#666666]"
                        }`}
                      >
                        {user.role === "SUPER_ADMIN"
                          ? "Proprietor"
                          : "Worker"}
                      </span>
                    </td>

                    <td className="px-4 py-5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                          user.is_active
                            ? "text-[#41966A]"
                            : "text-[#D66C62]"
                        }`}
                      >
                        {user.is_active ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <XCircle size={14} />
                        )}

                        {user.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-4 py-5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] ${
                          user.is_verified
                            ? "text-[#41966A]"
                            : "text-[#B98535]"
                        }`}
                      >
                        {user.is_verified ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <Clock size={14} />
                        )}

                        {user.is_verified ? "Verified" : "Unverified"}
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <button
                        onClick={() => void handleStatusChange(user)}
                        disabled={
                          updating === user.id ||
                          !user.is_verified
                        }
                        className={`px-3 py-2 rounded-lg text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                          user.is_active
                            ? "bg-[#FFF0EE] text-[#D66C62] hover:bg-[#FCE2DE]"
                            : "bg-[#EAF6EF] text-[#41966A] hover:bg-[#DDF0E4]"
                        }`}
                      >
                        {updating === user.id
                          ? "Updating..."
                          : user.is_active
                            ? "Deactivate"
                            : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-6 py-4 border-t border-[#EEEEEE] text-xs text-[#999999]">
          Showing {filteredUsers.length} of {users.length} accounts
        </div>
      </section>

      <p className="mt-5 text-xs text-[#999999]">
        Account changes are enforced by the backend and recorded in the audit log.
      </p>
      {confirmAction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171717]/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmAction(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="user-confirm-title" className="w-full max-w-md rounded-2xl border border-[#E8E4DC] bg-white p-6 shadow-2xl">
            <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${confirmAction.danger ? "bg-[#FFF0EE] text-[#D66C62]" : "bg-[#EAF6EF] text-[#41966A]"}`}><AlertTriangle size={22} /></div>
            <h2 id="user-confirm-title" className="text-lg font-semibold text-[#292929]">{confirmAction.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#777777]">{confirmAction.message}</p>
            <div className="mt-7 flex justify-end gap-3">
              <button onClick={() => setConfirmAction(null)} className="rounded-xl border border-[#E8E4DC] px-4 py-2.5 text-sm font-medium text-[#666666] hover:bg-[#F9F8F5]">Cancel</button>
              <button onClick={() => void confirmAction.run()} disabled={!!updating || !!reviewing} className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${confirmAction.danger ? "bg-[#D66C62] hover:bg-[#BE5B52]" : "bg-[#292929] hover:bg-[#444444]"}`}>{confirmAction.label}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-[#E8E4DC] bg-white p-5 shadow-[0_3px_16px_rgba(35,30,20,0.035)] transition-shadow hover:shadow-[0_8px_24px_rgba(35,30,20,0.06)]">
      <div className="flex items-center justify-between mb-4">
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

      <p className="text-2xl font-semibold">
        {value}
      </p>
    </div>
  );
}

function RegistrationRequests() {
  const [requests, setRequests] = useState<RegistrationRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Expanded by default; users can collapse it whenever needed.
  const [expanded, setExpanded] = useState(true);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getRegistrationRequests();
      setRequests(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load registration requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function handleReview(
    request: RegistrationRequestItem,
    decision: "APPROVE" | "REJECT"
  ) {
    if (decision === "APPROVE" && !request.email_verified) {
      setError("The applicant must verify their email before approval.");
      return;
    }

    const action = decision === "APPROVE" ? "approve" : "reject";

    setConfirmAction({
      title: decision === "APPROVE" ? "Approve application" : "Reject application",
      message: `Are you sure you want to ${action} ${request.full_name}'s ${request.requested_role.toLowerCase()} application?`,
      label: decision === "APPROVE" ? "Approve application" : "Reject application",
      danger: decision === "REJECT",
      run: async () => {
        setReviewing(request.id);
    setError("");
    setSuccess("");

    try {
      const result = await reviewRegistrationRequest(
        request.id,
        decision
      );

      setSuccess(result.message);

setRequests((previous) =>
  previous.filter((item) => item.id !== request.id)
);

// Synchronize the pending list with the backend.
await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to review this application."
      );
        setReviewing(null);
        setConfirmAction(null);
      }
    });
  }

  return (
    <section className="bg-white border border-[#E8E4DC] rounded-2xl bg-white shadow-[0_3px_16px_rgba(35,30,20,0.035)] overflow-hidden mb-7">

      {/* REQUESTS HEADER */}

      <div className="p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-base">
              Registration Requests
            </h2>

            <span className="bg-[#FFF0EE] text-[#D66C62] rounded-full px-2.5 py-1 text-[10px] font-semibold">
              {requests.length} Pending
            </span>
          </div>

          <p className="text-xs text-[#999999] mt-1">
            Review applications for proprietor and worker accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          {/* VIEW / HIDE BUTTON */}

          <button
            onClick={() => setExpanded((previous) => !previous)}
            aria-expanded={expanded}
            className="flex items-center justify-center gap-2 border border-[#EAE8E5] px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-[#F9F8F5] transition"
          >
            {expanded ? (
              <>
                <ChevronUp size={16} />
                Hide Requests
              </>
            ) : (
              <>
                <ChevronDown size={16} />
                View Requests
              </>
            )}
          </button>

          {/* REFRESH BUTTON */}

          <button
            onClick={() => void loadRequests()}
            disabled={loading}
            className="flex items-center justify-center gap-2 bg-[#292929] text-white px-4 py-2.5 rounded-xl text-sm hover:bg-[#444444] disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE REQUEST CONTENT */}

      {expanded && (
        <div className="border-t border-[#EEEEEE]">

          {error && (
            <div className="m-5 flex items-center gap-2 bg-[#FFF0EE] text-[#B94E43] rounded-xl p-3 text-sm">
              <AlertCircle size={17} />
              {error}
            </div>
          )}

          {success && (
            <div className="m-5 flex items-center gap-2 bg-[#EAF6EF] text-[#347A52] rounded-xl p-3 text-sm">
              <CheckCircle2 size={17} />
              {success}
            </div>
          )}

          {loading ? (
            <div className="p-12 text-center text-sm text-[#999999]">
              <RefreshCw
                size={22}
                className="animate-spin mx-auto mb-3"
              />
              Loading registration requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="p-12 text-center">
              <CheckCircle2
                size={30}
                className="mx-auto mb-3 text-[#41966A]"
              />

              <p className="font-medium text-sm">
                No pending applications
              </p>

              <p className="text-xs text-[#999999] mt-2">
                New registration applications will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F0F0F0]">

              {requests.map((request) => (
                <div
                  key={request.id}
                  className="p-5 md:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5"
                >
                  <div className="min-w-0 flex-1">

                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <h3 className="font-semibold text-sm">
                        {request.full_name}
                      </h3>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                          request.requested_role === "PROPRIETOR"
                            ? "bg-[#FFF0EE] text-[#D66C62]"
                            : "bg-[#F0F0F0] text-[#666666]"
                        }`}
                      >
                        {request.requested_role === "PROPRIETOR"
                          ? "Proprietor"
                          : "Worker"}
                      </span>
                    </div>

                    <p className="text-xs text-[#888888]">
                      {request.email}
                    </p>

                    <div className="mt-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] ${
                          request.email_verified
                            ? "text-[#41966A]"
                            : "text-[#B98535]"
                        }`}
                      >
                        {request.email_verified ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <Clock size={14} />
                        )}

                        {request.email_verified
                          ? "Email verified"
                          : "Email verification pending"}
                      </span>
                    </div>

                    {request.reason && (
                      <div className="mt-3 bg-[#F9F8F5] rounded-xl p-3">
                        <p className="text-[10px] font-semibold text-[#999999] mb-1">
                          APPLICATION REASON
                        </p>

                        <p className="text-xs text-[#666666] leading-relaxed">
                          {request.reason}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">

                    <button
                      onClick={() => void handleReview(request, "REJECT")}
                      disabled={reviewing === request.id}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFF0EE] text-[#D66C62] text-xs font-semibold hover:bg-[#FCE2DE] disabled:opacity-50"
                    >
                      <XCircle size={15} />
                      Reject
                    </button>

                    <button
                      onClick={() => void handleReview(request, "APPROVE")}
                      disabled={
                        reviewing === request.id ||
                        !request.email_verified
                      }
                      title={
                        !request.email_verified
                          ? "Applicant must verify their email first."
                          : "Approve application"
                      }
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#292929] text-white text-xs font-semibold hover:bg-[#444444] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 size={15} />
                      {reviewing === request.id
                        ? "Processing..."
                        : "Approve"}
                    </button>
                  </div>
                </div>
              ))}

            </div>
          )}

          <div className="px-6 py-4 border-t border-[#EEEEEE] text-xs text-[#999999]">
            Applicants must verify their email before approval.
          </div>

        </div>
      )}
    </section>
  );
}
