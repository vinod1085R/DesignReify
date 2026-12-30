import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Clock, CheckCircle2, XCircle, Send, RefreshCw, LockKeyhole, Trash2 } from "lucide-react";
import { getMyPermissionRequests, submitPermissionRequest, deletePermissionRequest, type PermissionRequestItem } from "../services/api";

const MODULES = [
  { key: "projects.access", label: "Projects", description: "Create, view, edit and delete projects." },
  { key: "accounts.access", label: "Accounts", description: "View account ledgers and financial summaries." },
  { key: "transactions.access", label: "Transactions", description: "Create, view, edit and delete income and expense transactions." },
  { key: "billing.access", label: "Billing", description: "Create, view, edit and manage permitted billing documents after proprietor approval." },
];

export default function WorkerPermissions() {
  const [requests, setRequests] = useState<PermissionRequestItem[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try { setLoading(true); setError(""); setRequests(await getMyPermissionRequests()); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load requests."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submit = async () => {
    if (!selected) { setError("Select a module first."); return; }
    if (requests.some(r => r.permission_key === selected && r.status === "PENDING")) {
      setError("A request for this module is already pending."); return;
    }
    try {
      setSubmitting(true); setError(""); setSuccess("");
      await submitPermissionRequest(selected, "");
      setSelected(""); setSuccess("Module access request submitted.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to submit request."); }
    finally { setSubmitting(false); }
  };

  const removeRequest = async (request: PermissionRequestItem) => {
    if (!window.confirm(`Delete the ${request.permission_label} request from your history? This cannot be undone.`)) return;
    try {
      setError(""); setSuccess("");
      await deletePermissionRequest(request.id);
      setSuccess("Request removed from history.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to delete request."); }
  };

  const badge = (status: string) => status === "APPROVED" ? "bg-green-50 text-green-700" :
    status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700";

  return <div className="dr-page-enter mx-auto max-w-[1500px] space-y-6 p-5 md:p-7 lg:p-8">
    <header className="flex flex-col gap-4 rounded-2xl border border-[#E8E4DC] bg-white p-5 shadow-[0_3px_16px_rgba(35,30,20,0.035)] sm:flex-row sm:items-center sm:justify-between md:p-6">
      <div className="rounded-xl bg-[#FFF0EE] p-3 text-[#F77F73]"><ShieldCheck size={25}/></div>
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#292929]">My Access</h1>
        <p className="mt-1 text-sm text-gray-500">Request access by module. Approval grants the module's complete permitted access.</p></div>
      <button onClick={()=>{setError("");setSuccess("");document.getElementById("worker-module-request")?.scrollIntoView({behavior:"smooth",block:"center"});}} className="flex items-center justify-center gap-2 rounded-xl bg-[#292929] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#444444] hover:shadow-md"><LockKeyhole size={16}/> Request Access</button>
    </header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {success && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">{success}</div>}
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <section id="worker-module-request" className="dr-surface rounded-2xl border border-[#E8E4DC] bg-white p-6 shadow-[0_3px_16px_rgba(35,30,20,0.035)] transition-all duration-300 hover:shadow-[0_8px_24px_rgba(35,30,20,0.06)]">
        <div className="mb-5 flex items-center gap-2"><LockKeyhole className="text-[#F77F73]" size={20}/><h2 className="text-lg font-semibold">Request module access</h2></div>
        <div className="space-y-3">{MODULES.map(m => <label key={m.key} className={"flex cursor-pointer gap-3 rounded-xl border p-4 "+(selected===m.key?"border-[#F77F73] bg-[#FFF8F7]":"border-[#E8E4DC]")}>
          <input type="radio" name="module" value={m.key} checked={selected===m.key} onChange={e=>setSelected(e.target.value)} />
          <span><span className="block text-sm font-semibold">{m.label}</span><span className="mt-1 block text-xs text-gray-500">{m.description}</span></span>
        </label>)}</div>
        <button onClick={()=>void submit()} disabled={submitting} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#292929] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#444444] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"><Send size={16}/>{submitting?"Submitting…":"Submit request"}</button>
      </section>
      <section className="dr-surface rounded-2xl border border-[#E8E4DC] bg-white p-6 shadow-[0_3px_16px_rgba(35,30,20,0.035)] transition-all duration-300 hover:shadow-[0_8px_24px_rgba(35,30,20,0.06)]">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-semibold">Request history</h2><p className="mt-1 text-sm text-gray-500">Dashboard is automatically view-only. User Management and Security are restricted to proprietors.</p></div>
          <button onClick={()=>void load()} disabled={loading} className="rounded-lg border border-[#E8E4DC] p-2 text-gray-500 transition hover:bg-[#F9F8F5] hover:text-[#292929]"><RefreshCw size={17} className={loading?"animate-spin":""}/></button></div>
        {loading ? <p className="py-10 text-center text-sm text-gray-500">Loading…</p> : requests.length===0 ? <p className="py-10 text-center text-sm text-gray-500">No module requests yet.</p> :
          <div className="space-y-3">{requests.map(r=><div key={r.id} className="dr-table-row flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E4DC] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E7C5BE] hover:shadow-md">
            <div><p className="text-sm font-semibold">{r.permission_label}</p><p className="mt-1 text-xs text-gray-400">{new Date(r.created_at).toLocaleString()}</p></div>
            <div className="flex items-center gap-2"><span className={"flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium "+badge(r.status)}>{r.status==="APPROVED"?<CheckCircle2 size={14}/>:r.status==="REJECTED"?<XCircle size={14}/>:<Clock size={14}/>} {r.status}</span><button type="button" onClick={()=>void removeRequest(r)} title="Delete from history" className="rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50 hover:shadow-sm"><Trash2 size={15}/></button></div>
          </div>)}</div>}
      </section>
    </div>
    <section className="dr-surface rounded-2xl border border-[#E8E4DC] bg-white p-6 shadow-[0_3px_16px_rgba(35,30,20,0.035)] transition-all duration-300 hover:shadow-[0_8px_24px_rgba(35,30,20,0.06)]">
      <h2 className="text-lg font-semibold text-[#292929]">Other modules</h2>
      <p className="mt-1 text-sm text-gray-500">These modules are listed for clarity and cannot be requested by worker accounts.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E8E4DC] bg-[#F9F8F5] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-sm font-semibold">Dashboard</p>
          <p className="mt-1 text-xs leading-5 text-gray-600">Automatically available in view-only mode.</p>
          <span className="mt-3 inline-flex rounded-full bg-[#FFF0EE] px-2.5 py-1 text-[10px] font-semibold text-[#D66C62]">AUTOMATIC · VIEW ONLY</span>
        </div>
        {[
          { label: "User Management", detail: "Only proprietors can manage users and permissions." },
          { label: "Security & Audit", detail: "Only proprietors can view security and audit history." },
        ].map(item => <div key={item.label} className="rounded-xl border border-[#E8E4DC] bg-[#F9F8F5] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-sm font-semibold text-gray-700">{item.label}</p>
          <p className="mt-1 text-xs leading-5 text-gray-500">{item.detail}</p>
          <span className="mt-3 inline-flex rounded-full bg-gray-200 px-2.5 py-1 text-[10px] font-semibold text-gray-600">PROPRIETOR ONLY</span>
        </div>)}
      </div>
    </section>
  </div>;
}
