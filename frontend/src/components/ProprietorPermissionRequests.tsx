import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Clock, CheckCircle2, XCircle, RefreshCw, UserRound } from "lucide-react";
import {
  getAllPermissionRequests,
  reviewPermissionRequest,
  type PermissionRequestItem,
} from "../services/api";

type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export default function ProprietorPermissionRequests() {
  const [status, setStatus] = useState<RequestStatus>("PENDING");
  const [requests, setRequests] = useState<PermissionRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setRequests(await getAllPermissionRequests(status));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load access requests.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { void loadRequests(); }, [loadRequests]);

  const review = async (request: PermissionRequestItem, decision: "APPROVE" | "REJECT") => {
    const action = decision === "APPROVE" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${action} ${request.full_name}'s request for ${request.permission_label}?`)) return;
    try {
      setActionId(request.id);
      setError("");
      setSuccess("");
      await reviewPermissionRequest(request.id, decision);
      setSuccess(`Request ${decision === "APPROVE" ? "approved" : "rejected"} successfully.`);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to review this request.");
    } finally {
      setActionId(null);
    }
  };

  const date = (value: string) => new Date(value).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-7 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#fff0ed] p-3 text-[#F77F73]"><ShieldCheck size={25} /></div>
          <div>
            <h1 className="text-2xl font-semibold text-[#292929]">Worker Access Requests</h1>
            <p className="mt-1 text-sm text-gray-500">Review and manage permission requests submitted by your team.</p>
          </div>
        </div>
        <button onClick={() => void loadRequests()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#E8E4DC] bg-white px-4 py-3 text-sm font-medium text-[#555] disabled:opacity-50">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </header>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{success}</div>}

      <div className="flex flex-wrap gap-2">
        {(["PENDING", "APPROVED", "REJECTED"] as RequestStatus[]).map(item => (
          <button key={item} onClick={() => setStatus(item)} className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${status === item ? "bg-[#292929] text-white" : "border border-[#E8E4DC] bg-white text-[#666] hover:bg-[#F7F6F3]"}`}>
            {item.charAt(0) + item.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E8E4DC] bg-white">
        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">Loading access requests…</div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF0ED] text-[#F77F73]"><ShieldCheck size={22} /></div>
            <p className="font-medium text-[#333]">No {status.toLowerCase()} requests</p>
            <p className="mt-1 text-sm text-gray-500">{status === "PENDING" ? "New worker permission requests will appear here." : "There are no requests in this category yet."}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EEEA]">
            {requests.map(request => (
              <article key={request.id} className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#292929]">{request.permission_label}</h2>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${request.status === "APPROVED" ? "bg-green-50 text-green-700" : request.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                      {request.status === "APPROVED" ? <CheckCircle2 size={13} /> : request.status === "REJECTED" ? <XCircle size={13} /> : <Clock size={13} />}
                      {request.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1.5"><UserRound size={13} />{request.full_name} · {request.email}</span>
                    <span>{date(request.created_at)}</span>
                  </div>
                  {request.reason?.trim() && <p className="mt-3 rounded-lg bg-[#FAF9F6] p-3 text-sm text-[#666]"><span className="font-medium text-[#444]">Reason: </span>{request.reason}</p>}
                  {request.review_note && <p className="mt-2 text-xs text-gray-500">Review note: {request.review_note}</p>}
                </div>
                {request.status === "PENDING" && (
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => void review(request, "APPROVE")} disabled={actionId !== null} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{actionId === request.id ? "Working…" : "Approve"}</button>
                    <button onClick={() => void review(request, "REJECT")} disabled={actionId !== null} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">Reject</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
