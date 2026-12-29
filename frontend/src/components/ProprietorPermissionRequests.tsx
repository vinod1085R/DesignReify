import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck, Clock, CheckCircle2, XCircle, RefreshCw,
  UserRound, ChevronDown, ChevronRight, LockKeyhole, UnlockKeyhole, Trash2,
} from "lucide-react";
import {
  getUsers,
  getUserPermissions,
  updateUserPermission,
  getAllPermissionRequests,
  reviewPermissionRequest,
  deletePermissionRequest,
  type ManagedUser,
  type PermissionRequestItem,
} from "../services/api";

type WorkerPermissions = Record<string, boolean>;
type WorkerRecord = {
  user: ManagedUser;
  permissions: WorkerPermissions;
  requests: PermissionRequestItem[];
};

const MODULES = [
  { key: "projects.access", label: "Projects", description: "Create, view, edit and delete projects.", legacy: ["projects.view", "projects.create", "projects.edit", "projects.delete"] },
  { key: "accounts.access", label: "Accounts", description: "View account ledgers and financial summaries.", legacy: ["accounts.view"] },
  { key: "transactions.access", label: "Transactions", description: "Create, view, edit and delete income and expense entries.", legacy: ["accounts.create", "accounts.edit", "accounts.correct", "accounts.delete"] },
  { key: "billing.access", label: "Billing", description: "Create, view, edit and manage permitted billing documents.", legacy: ["billing.view", "billing.create", "billing.edit", "billing.delete"] },
];

export default function ProprietorPermissionRequests() {
  const [workers, setWorkers] = useState<WorkerRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [users, pending, approved, rejected] = await Promise.all([
        getUsers(),
        getAllPermissionRequests("PENDING"),
        getAllPermissionRequests("APPROVED"),
        getAllPermissionRequests("REJECTED"),
      ]);
      const workerUsers = users.filter(user => user.role === "DATA_ENTRY");
      const requestRows = [...pending, ...approved, ...rejected];
      const records = await Promise.all(workerUsers.map(async user => {
        const result = await getUserPermissions(user.id);
        return {
          user,
          permissions: result.permissions,
          requests: requestRows.filter(request => request.user_id === user.id),
        };
      }));
      setWorkers(records);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load worker access details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const review = async (request: PermissionRequestItem, decision: "APPROVE" | "REJECT") => {
    const action = decision === "APPROVE" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${action} ${request.full_name}'s ${request.permission_label} request?`)) return;
    try {
      setActionKey(request.id);
      setError("");
      setSuccess("");
      await reviewPermissionRequest(request.id, decision);
      setSuccess(`${request.full_name}: ${request.permission_label} request ${decision.toLowerCase()}d.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to review this request.");
    } finally {
      setActionKey(null);
    }
  };

  const deleteRequest = async (request: PermissionRequestItem) => {
    if (!window.confirm("Delete this request from " + request.full_name + "'s history? This cannot be undone.")) return;
    try {
      setActionKey(request.id); setError(""); setSuccess("");
      await deletePermissionRequest(request.id);
      setSuccess(request.full_name + "'s request was removed from history.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete this request.");
    } finally { setActionKey(null); }
  };

  const setModuleAccess = async (worker: WorkerRecord, module: typeof MODULES[number], enabled: boolean) => {
    const label = module.label;
    const action = enabled ? "grant" : "take back";
    if (!window.confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} ${label} access for ${worker.user.full_name}?`)) return;
    const key = `${worker.user.id}:${module.key}`;
    try {
      setActionKey(key);
      setError("");
      setSuccess("");
      // Clear legacy granular grants as well when revoking, so old approvals
      // cannot silently keep the module accessible.
      if (enabled) {
        await updateUserPermission(worker.user.id, module.key, true);
      } else {
        await updateUserPermission(worker.user.id, module.key, false);
        for (const legacyKey of module.legacy) {
          await updateUserPermission(worker.user.id, legacyKey, false);
        }
      }
      setSuccess(`${label} access ${enabled ? "granted to" : "revoked from"} ${worker.user.full_name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} module access.`);
    } finally {
      setActionKey(null);
    }
  };

  const pendingCount = workers.reduce(
    (total, worker) => total + worker.requests.filter(request => request.status === "PENDING").length,
    0,
  );

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-7 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#fff0ed] p-3 text-[#F77F73]"><ShieldCheck size={25} /></div>
          <div>
            <h1 className="text-2xl font-semibold text-[#292929]">Worker Access Management</h1>
            <p className="mt-1 text-sm text-gray-500">Select an individual worker to review requests, grant access or revoke existing access.</p>
          </div>
        </div>
        <button onClick={() => void load()} disabled={loading || actionKey !== null} className="inline-flex items-center gap-2 rounded-xl border border-[#E8E4DC] bg-white px-4 py-3 text-sm font-medium text-[#555] disabled:opacity-50">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E4DC] bg-white p-5">
          <p className="text-sm text-gray-500">Registered workers</p>
          <p className="mt-1 text-3xl font-semibold text-[#292929]">{workers.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E4DC] bg-white p-5">
          <p className="text-sm text-gray-500">Pending access requests</p>
          <p className="mt-1 text-3xl font-semibold text-amber-600">{pendingCount}</p>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{success}</div>}

      <section className="overflow-hidden rounded-2xl border border-[#E8E4DC] bg-white">
        <div className="border-b border-[#F0EEEA] px-5 py-4">
          <h2 className="font-semibold text-[#292929]">Your team</h2>
          <p className="mt-1 text-xs text-gray-500">Each worker has an independent set of module permissions.</p>
        </div>
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">Loading workers and permissions…</div>
        ) : workers.length === 0 ? (
          <div className="p-12 text-center">
            <UserRound className="mx-auto mb-3 text-gray-300" size={30} />
            <p className="font-medium text-[#333]">No worker accounts found</p>
            <p className="mt-1 text-sm text-gray-500">Approved worker accounts will appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EEEA]">
            {workers.map(worker => {
              const expanded = expandedId === worker.user.id;
              const pending = worker.requests.filter(request => request.status === "PENDING");
              const activeModules = MODULES.filter(module => worker.permissions[module.key]).length;
              return (
                <article key={worker.user.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : worker.user.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-4 p-5 text-left transition hover:bg-[#FAF9F6] md:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF0ED] text-[#E9786D]"><UserRound size={20} /></div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#292929]">{worker.user.full_name}</p>
                        <p className="truncate text-xs text-gray-500">{worker.user.email}</p>
                        <p className="mt-1 text-[11px] text-gray-400">{worker.user.is_active ? "Active account" : "Inactive account"} · {worker.user.is_verified ? "Verified" : "Not verified"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#F7F6F3] px-3 py-1.5 text-xs text-[#666]">{activeModules}/4 modules enabled</span>
                      {pending.length > 0 && <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">{pending.length} pending</span>}
                      {expanded ? <ChevronDown size={19} className="text-gray-400" /> : <ChevronRight size={19} className="text-gray-400" />}
                    </div>
                  </button>

                  {expanded && (
                    <div className="space-y-5 border-t border-[#F0EEEA] bg-[#FCFBF9] p-5 md:p-6">
                      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
                        {MODULES.map(module => {
                          const enabled = Boolean(worker.permissions[module.key]);
                          const busy = actionKey === `${worker.user.id}:${module.key}`;
                          const canChange = worker.user.is_active && worker.user.is_verified;
                          return (
                            <div key={module.key} className="rounded-xl border border-[#EAE7E1] bg-white p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-[#292929]">{module.label}</p>
                                  <p className="mt-1 text-xs leading-5 text-gray-500">{module.description}</p>
                                </div>
                                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${enabled ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>{enabled ? "GRANTED" : "NOT GRANTED"}</span>
                              </div>
                              <button
                                type="button"
                                disabled={!canChange || actionKey !== null}
                                onClick={() => void setModuleAccess(worker, module, !enabled)}
                                className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${enabled ? "border border-red-200 text-red-600 hover:bg-red-50" : "bg-[#292929] text-white hover:bg-[#444]"}`}
                              >
                                {enabled ? <LockKeyhole size={14} /> : <UnlockKeyhole size={14} />}
                                {busy ? "Updating…" : enabled ? "Take back access" : "Grant access"}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                          <p className="text-sm font-semibold text-[#292929]">Dashboard</p>
                          <p className="mt-1 text-xs leading-5 text-gray-600">Automatically available in view-only mode. No approval required.</p>
                          <span className="mt-3 inline-flex rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700">AUTOMATIC · VIEW ONLY</span>
                        </div>
                        {[
                          { label: "User Management", detail: "Proprietor-only · workers cannot manage users." },
                          { label: "Security & Audit", detail: "Proprietor-only · workers cannot view audit history." },
                        ].map(item => <div key={item.label} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                          <p className="text-sm font-semibold text-gray-700">{item.label}</p>
                          <p className="mt-1 text-xs leading-5 text-gray-500">{item.detail}</p>
                          <span className="mt-3 inline-flex rounded-full bg-gray-200 px-2.5 py-1 text-[10px] font-semibold text-gray-600">RESTRICTED</span>
                        </div>)}
                      </div>

                      <div className="rounded-xl border border-[#EAE7E1] bg-white">
                        <div className="flex items-center justify-between border-b border-[#F0EEEA] px-4 py-3">
                          <div>
                            <h3 className="text-sm font-semibold text-[#292929]">Access requests</h3>
                            <p className="mt-1 text-xs text-gray-500">Requests submitted by {worker.user.full_name}.</p>
                          </div>
                          <span className="text-xs text-gray-400">{worker.requests.length} total</span>
                        </div>
                        {worker.requests.length === 0 ? (
                          <p className="p-5 text-sm text-gray-500">No request history from this worker.</p>
                        ) : (
                          <div className="divide-y divide-[#F0EEEA]">
                            {worker.requests.map(request => (
                              <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                                <div>
                                  <p className="text-sm font-semibold text-[#292929]">{request.permission_label}</p>
                                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-400"><Clock size={12} />{new Date(request.created_at).toLocaleString("en-IN")}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + (request.status === "APPROVED" ? "bg-green-50 text-green-700" : request.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700")}>{request.status}</span>
                                  {request.status === "PENDING" && <>
                                    <button onClick={() => void review(request, "APPROVE")} disabled={actionKey !== null || !worker.user.is_active || !worker.user.is_verified} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"><CheckCircle2 size={14} />Approve</button>
                                    <button onClick={() => void review(request, "REJECT")} disabled={actionKey !== null} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"><XCircle size={14} />Reject</button>
                                  </>}
                                  <button onClick={() => void deleteRequest(request)} disabled={actionKey !== null} title="Delete from history" className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"><Trash2 size={14} /></button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
      <p className="text-xs text-gray-400">Dashboard is automatically view-only. User Management and Security & Audit remain proprietor-only. Request history can be deleted without changing granted permissions.</p>
    </div>
  );
}
