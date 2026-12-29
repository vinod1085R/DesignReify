import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import {
  createTransaction, deleteTransaction, getAccountHolders, getProjects, getTransactions, updateTransaction,
  type AccountHolderRecord, type ProjectRecord, type TransactionPayload, type TransactionRecord,
} from "../services/api";

const money = (v: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v || 0);
const field = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const paymentOptions = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "neft", label: "NEFT" },
  { value: "upi", label: "UPI" },
] as const;
type Kind = "income" | "expense";
const displayDate = (value: string) => { const d = new Date(`${value}T00:00:00`); return Number.isNaN(d.getTime()) ? value : `${String(d.getDate()).padStart(2,"0")}-${String(d.getMonth()+1).padStart(2,"0")}-${d.getFullYear()}`; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };

export default function Accounts() {
  const [holders, setHolders] = useState<AccountHolderRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [rows, setRows] = useState<TransactionRecord[]>([]);
  const [kind, setKind] = useState<Kind>("income");
  const [holderId, setHolderId] = useState("");
  const [projectChoice, setProjectChoice] = useState("");
  const [date, setDate] = useState(today());
  const [receivedBy, setReceivedBy] = useState("");
  const [purpose, setPurpose] = useState("");
  const [amount, setAmount] = useState("");
  const [payment, setPayment] = useState<(typeof paymentOptions)[number]["value"]>("bank_transfer");
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true); setError("");
    try {
      const [h, p, t] = await Promise.all([getAccountHolders(), getProjects(), getTransactions()]);
      const proprietors = h.filter(x => x.is_active && x.ledger_type === "PROPRIETOR");
      setHolders(proprietors); setProjects(p); setRows(t);
      if (!holderId && proprietors.length) setHolderId(proprietors[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load accounts."); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);

  const grouped = useMemo(() => holders.map(h => {
    const tx = rows.filter(t => t.account_holder_id === h.id);
    const sum = (k: Kind, mode?: "cash" | "online") => tx.filter(t => t.transaction_type === k && (!mode || t.payment_mode === mode)).reduce((s,t) => s + Number(t.amount), 0);
    return { holder:h, income:sum("income"), expense:sum("expense"), cashIn:sum("income","cash"), cashOut:sum("expense","cash"), onlineIn:sum("income","online"), onlineOut:sum("expense","online"), balance:sum("income")-sum("expense") };
  }), [holders, rows]);

  function resetForm() {
    setEditing(null); setProjectChoice(""); setDate(today()); setReceivedBy(""); setPurpose(""); setAmount(""); setPayment(kind === "income" ? "bank_transfer" : "upi"); setNotes("");
  }
  function beginEdit(t: TransactionRecord) {
    setKind(t.transaction_type); setHolderId(t.account_holder_id); setProjectChoice(t.project_id || (t.transaction_type === "expense" ? "office" : ""));
    setDate(t.transaction_date); setReceivedBy(t.reference || ""); setPurpose(t.category === "Income" ? "" : t.category);
    setAmount(String(t.amount)); setPayment(t.payment_method); setNotes(t.description || ""); setEditing(t.id);
    setError(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!holderId || Number(amount) <= 0 || (kind === "expense" && !purpose.trim()) || (kind === "expense" && !receivedBy.trim())) {
      setError("Select a proprietor and enter all required details, including expense purpose and received by."); return;
    }
    const isOffice = kind === "expense" && projectChoice === "office";
    const payload: TransactionPayload = {
      transaction_type: kind, category: kind === "income" ? "Income" : purpose.trim(),
      amount, transaction_date: date, project_id: projectChoice && !isOffice ? projectChoice : null,
      account_holder_id: holderId, payment_mode: payment === "cash" ? "cash" : "online",
      payment_method: payment, description: notes.trim() || null,
      reference: kind === "expense" ? receivedBy.trim() : null,
    };
    setBusy(true); setError("");
    try {
      if (editing) await updateTransaction(editing, payload);
      else await createTransaction(payload);
      resetForm(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save transaction."); setBusy(false); }
  }
  async function remove(t: TransactionRecord) {
    if (!confirm("Delete this transaction permanently?")) return;
    setBusy(true);
    try { await deleteTransaction(t.id); if (editing === t.id) resetForm(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to delete transaction."); setBusy(false); }
  }
  const filtered = rows.filter(t =>
    (!typeFilter || t.transaction_type === typeFilter) &&
    (!modeFilter || t.payment_method === modeFilter) &&
    (!query || [t.category,t.description || "",t.reference || "",t.amount,t.transaction_date,
      holders.find(h=>h.id===t.account_holder_id)?.name || "",
      projects.find(p=>p.id===t.project_id)?.name || ""].join(" ").toLowerCase().includes(query.toLowerCase()))
  );

  return <main className="mx-auto max-w-[1600px] space-y-6 p-5 md:p-8">
    <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-500">Finance workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Accounts & Transactions</h1><p className="mt-1 text-sm text-slate-500">Record proprietor income and project or office expenses.</p></div>
      <button onClick={()=>void load()} disabled={busy} className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50"><RefreshCw size={17}/></button>
    </header>
    {error && <p className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {grouped.map(x=><article key={x.holder.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Proprietor ledger</p><h2 className="mt-1 text-lg font-semibold">{x.holder.name}</h2>
        <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs text-slate-500">Cash received</p><b className="text-emerald-700">{money(x.cashIn)}</b></div><div><p className="text-xs text-slate-500">Cash spent</p><b className="text-rose-600">{money(x.cashOut)}</b></div>
          <div><p className="text-xs text-slate-500">Online received</p><b>{money(x.onlineIn)}</b></div><div><p className="text-xs text-slate-500">Online spent</p><b>{money(x.onlineOut)}</b></div>
          <div><p className="text-xs text-slate-500">Total income</p><b>{money(x.income)}</b></div><div><p className="text-xs text-slate-500">Total expenses</p><b>{money(x.expense)}</b></div>
        </div><div className="mt-4 border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Net ledger balance</p><p className="text-xl font-semibold">{money(x.balance)}</p></div>
      </article>)}
    </section>

    <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold">{editing ? "Edit transaction" : "Record transaction"}</h2><p className="mt-1 text-xs text-slate-500">Every transaction is assigned to one proprietor ledger.</p></div>
        <div className="flex rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>{setKind("income");resetForm();setPayment("bank_transfer");setKind("income");}} className={`rounded-lg px-4 py-2 text-sm ${kind==="income"?"bg-white shadow":""}`}>Income</button><button type="button" onClick={()=>{setKind("expense");resetForm();setPayment("upi");setKind("expense");}} className={`rounded-lg px-4 py-2 text-sm ${kind==="expense"?"bg-white shadow":""}`}>Expense</button></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="space-y-1 text-xs font-medium text-slate-600"><span>Proprietor *</span><select required className={field} value={holderId} onChange={e=>setHolderId(e.target.value)}><option value="">Select proprietor</option>{holders.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
        {kind === "income" ? <>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Project</span><select className={field} value={projectChoice} onChange={e=>setProjectChoice(e.target.value)}><option value="">Select project (optional)</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Date *</span><input required type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
        </> : <>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Expense for *</span><select required className={field} value={projectChoice} onChange={e=>setProjectChoice(e.target.value)}><option value="">Select office expense or project</option><option value="office">Office Expense</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Date *</span><input required type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Purpose *</span><input required className={field} placeholder="e.g. Cement, transport, electricity" value={purpose} onChange={e=>setPurpose(e.target.value)}/></label>
          <label className="space-y-1 text-xs font-medium text-slate-600"><span>Received By *</span><input required className={field} placeholder="Person who received the payment" value={receivedBy} onChange={e=>setReceivedBy(e.target.value)}/></label>
        </>}
        <label className="space-y-1 text-xs font-medium text-slate-600"><span>Mode of Payment *</span><select className={field} value={payment} onChange={e=>setPayment(e.target.value as typeof payment)}>{paymentOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
        <label className="space-y-1 text-xs font-medium text-slate-600"><span>Amount (₹) *</span><input required type="number" min="0.01" step="0.01" className={field} placeholder="Enter amount" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      </div>
      <label className="block space-y-1 text-xs font-medium text-slate-600"><span>Notes (optional)</span><textarea rows={2} className={field} placeholder="Additional details…" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      <div className="flex flex-wrap gap-2"><button disabled={busy} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"><Plus className="mr-2 inline" size={16}/>{editing?"Update transaction":`Save ${kind}`}</button>{editing&&<button type="button" onClick={resetForm} className="rounded-xl border px-5 py-3 text-sm"><X className="mr-2 inline" size={15}/>Cancel edit</button>}</div>
    </form>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
        <div><h2 className="font-semibold">Transaction history</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} entries · income and expenses</p></div>
        <div className="flex flex-col gap-2 sm:flex-row"><div className="flex items-center gap-2 rounded-xl border px-3"><Search size={15} className="text-slate-400"/><input className="min-w-0 p-2 text-sm outline-none" placeholder="Search transactions…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
          <select className={`${field} sm:w-32`} value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select>
          <select className={`${field} sm:w-40`} value={modeFilter} onChange={e=>setModeFilter(e.target.value)}><option value="">All payments</option>{paymentOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select>
        </div>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr>{["Date","Type","Proprietor","Project / Expense","Purpose","Received By","Payment","Amount","Actions"].map(x=><th key={x} className="whitespace-nowrap px-4 py-3 font-semibold">{x}</th>)}</tr></thead>
        <tbody>{filtered.map(t=><tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
          <td className="whitespace-nowrap px-4 py-3">{displayDate(t.transaction_date)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${t.transaction_type==="income"?"bg-emerald-50 text-emerald-700":"bg-rose-50 text-rose-700"}`}>{t.transaction_type}</span></td>
          <td className="px-4 py-3">{holders.find(h=>h.id===t.account_holder_id)?.name||"—"}</td><td className="px-4 py-3">{t.project_id?projects.find(p=>p.id===t.project_id)?.name||"Project":t.transaction_type==="expense"?"Office Expense":"—"}</td>
          <td className="px-4 py-3">{t.transaction_type==="expense"?t.category:"Project payment"}</td><td className="px-4 py-3">{t.reference||"—"}</td>
          <td className="whitespace-nowrap px-4 py-3">{paymentOptions.find(x=>x.value===t.payment_method)?.label||t.payment_method}</td><td className="whitespace-nowrap px-4 py-3 font-semibold">{money(Number(t.amount))}</td>
          <td className="whitespace-nowrap px-4 py-3"><button title="Edit transaction" onClick={()=>beginEdit(t)} className="mr-2 rounded-lg border p-2 text-slate-600 hover:bg-slate-100"><Pencil size={14}/></button><button title="Delete transaction" onClick={()=>void remove(t)} className="rounded-lg border p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={14}/></button></td>
        </tr>)}{!filtered.length&&<tr><td colSpan={9} className="p-8 text-center text-sm text-slate-400">No transactions found.</td></tr>}</tbody>
      </table></div>
    </section>
  </main>;
}
