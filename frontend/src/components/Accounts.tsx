import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { createTransaction, deleteTransaction, getAccountHolders, getProjects, getTransactions, type AccountHolderRecord, type ProjectRecord, type TransactionPayload, type TransactionRecord } from "../services/api";

const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const field="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const methods=[{value:"bank_transfer",label:"Bank Transfer"},{value:"upi",label:"UPI"},{value:"neft",label:"NEFT"}] as const;

export default function Accounts(){
 const [holders,setHolders]=useState<AccountHolderRecord[]>([]);
 const [projects,setProjects]=useState<ProjectRecord[]>([]);
 const [rows,setRows]=useState<TransactionRecord[]>([]);
 const [kind,setKind]=useState<"income"|"expense">("income");
 const [holderId,setHolderId]=useState("");
 const [projectId,setProjectId]=useState("");
 const [date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [mode,setMode]=useState<"cash"|"online">("cash");
 const [method,setMethod]=useState<"cash"|"bank_transfer"|"upi"|"neft">("cash");
 const [category,setCategory]=useState("");
 const [amount,setAmount]=useState("");
 const [description,setDescription]=useState("");
 const [query,setQuery]=useState("");
 const [typeFilter,setTypeFilter]=useState("");
 const [modeFilter,setModeFilter]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);

 async function load(){setBusy(true);setError("");try{
   const [h,p,t]=await Promise.all([getAccountHolders(),getProjects(),getTransactions()]);
   setHolders(h.filter(x=>x.is_active&&x.ledger_type!=="LEGACY"));setProjects(p);setRows(t);
   if(!holderId&&h.length)setHolderId(h.find(x=>x.ledger_type==="PROPRIETOR")?.id||h.find(x=>x.ledger_type==="COMPANY")?.id||"");
 }catch(e){setError(e instanceof Error?e.message:"Unable to load accounts.");}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 const grouped=useMemo(()=>holders.map(h=>{
   const tx=rows.filter(t=>t.account_holder_id===h.id);
   const sum=(kind:"income"|"expense",mode?:"cash"|"online")=>tx.filter(t=>t.transaction_type===kind&&(!mode||t.payment_mode===mode)).reduce((s,t)=>s+Number(t.amount),0);
   return {holder:h,income:sum("income"),expense:sum("expense"),cashIn:sum("income","cash"),cashOut:sum("expense","cash"),onlineIn:sum("income","online"),onlineOut:sum("expense","online"),balance:sum("income")-sum("expense")};
 }),[holders,rows]);
 async function save(e:FormEvent){e.preventDefault();if(!holderId||!category.trim()||Number(amount)<=0){setError("Choose a ledger and enter a category and valid amount.");return;}
   const payload:TransactionPayload={transaction_type:kind,category:category.trim(),amount,transaction_date:date,project_id:projectId||null,account_holder_id:holderId,payment_mode:mode,payment_method:method,description:description.trim()||null,reference:null};
   setBusy(true);setError("");try{await createTransaction(payload);setCategory("");setAmount("");setDescription("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to save transaction.");setBusy(false);}}
 async function remove(t:TransactionRecord){if(!confirm("Delete this transaction permanently?"))return;try{await deleteTransaction(t.id);await load();}catch(e){setError(e instanceof Error?e.message:"Unable to delete transaction.");}}
 const filtered=rows.filter(t=>(!typeFilter||t.transaction_type===typeFilter)&&(!modeFilter||t.payment_mode===modeFilter)&&(!query||[t.category,t.description||"",t.amount,t.transaction_date,holders.find(h=>h.id===t.account_holder_id)?.name||"",projects.find(p=>p.id===t.project_id)?.name||""].join(" ").toLowerCase().includes(query.toLowerCase())));
 const onlineChanged=(v:"cash"|"online")=>{setMode(v);setMethod(v==="cash"?"cash":"upi");};
 return <main className="mx-auto max-w-[1600px] space-y-6 p-5 md:p-8">
  <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-500">Finance workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Accounts & Ledgers</h1><p className="mt-1 text-sm text-slate-500">Separate proprietor books and a dedicated Company ledger.</p></div><button onClick={()=>void load()} disabled={busy} className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50"><RefreshCw size={17}/></button></header>
  {error&&<p className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{grouped.map(x=><article key={x.holder.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{x.holder.ledger_type==="COMPANY"?"Business ledger":"Proprietor ledger"}</p><h2 className="mt-1 text-lg font-semibold">{x.holder.name}</h2></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Active</span></div><div className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-slate-500">Cash received</p><b className="text-emerald-700">{money(x.cashIn)}</b></div><div><p className="text-xs text-slate-500">Cash spent</p><b className="text-rose-600">{money(x.cashOut)}</b></div><div><p className="text-xs text-slate-500">Online received</p><b>{money(x.onlineIn)}</b></div><div><p className="text-xs text-slate-500">Online spent</p><b>{money(x.onlineOut)}</b></div><div><p className="text-xs text-slate-500">Total income</p><b>{money(x.income)}</b></div><div><p className="text-xs text-slate-500">Total expenses</p><b>{money(x.expense)}</b></div></div><div className="mt-4 border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Net ledger balance</p><p className="text-xl font-semibold">{money(x.balance)}</p></div></article>)}</section>
  <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Record transaction</h2><p className="mt-1 text-xs text-slate-500">Each entry belongs to exactly one ledger.</p></div><div className="flex rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>setKind("income")} className={`rounded-lg px-4 py-2 text-sm ${kind==="income"?"bg-white shadow":""}`}>Income</button><button type="button" onClick={()=>setKind("expense")} className={`rounded-lg px-4 py-2 text-sm ${kind==="expense"?"bg-white shadow":""}`}>Expense</button></div></div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><select required className={field} value={holderId} onChange={e=>setHolderId(e.target.value)}><option value="">Select ledger</option>{holders.map(h=><option key={h.id} value={h.id}>{h.name}{h.ledger_type==="COMPANY"?" · Company":""}</option>)}</select><select className={field} value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Company / non-project expense</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}{p.client_name?` — ${p.client_name}`:""}</option>)}</select><input required type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/><input required className={field} placeholder="Category (e.g. Client payment, Rent)" value={category} onChange={e=>setCategory(e.target.value)}/><input required type="number" min="0.01" step="0.01" className={field} placeholder="Amount (₹)" value={amount} onChange={e=>setAmount(e.target.value)}/><select className={field} value={mode} onChange={e=>onlineChanged(e.target.value as "cash"|"online")}><option value="cash">Cash</option><option value="online">Online</option></select>{mode==="online"&&<select className={field} value={method} onChange={e=>setMethod(e.target.value as typeof method)}>{methods.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select>}</div>
   <textarea rows={2} className={field} placeholder="Notes (optional)" value={description} onChange={e=>setDescription(e.target.value)}/><button disabled={busy} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"><Plus className="mr-2 inline" size={16}/>Save {kind}</button>
  </form>
  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center"><div><h2 className="font-semibold">Transactions</h2><p className="mt-1 text-xs text-slate-500">{filtered.length} matching entries</p></div><div className="flex flex-col gap-2 sm:flex-row"><div className="flex items-center gap-2 rounded-xl border px-3"><Search size={15} className="text-slate-400"/><input className="min-w-0 p-2 text-sm outline-none" placeholder="Search…" value={query} onChange={e=>setQuery(e.target.value)}/></div><select className={`${field} sm:w-36`} value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select><select className={`${field} sm:w-36`} value={modeFilter} onChange={e=>setModeFilter(e.target.value)}><option value="">All modes</option><option value="cash">Cash</option><option value="online">Online</option></select></div></div>
   <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr>{["Date","Type","Ledger","Category","Project","Payment","Amount",""].map((x,i)=><th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">{x}</th>)}</tr></thead><tbody>{filtered.slice(0,400).map(t=><tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="whitespace-nowrap px-4 py-3">{t.transaction_date}</td><td className="px-4 py-3 capitalize">{t.transaction_type}</td><td className="px-4 py-3">{holders.find(h=>h.id===t.account_holder_id)?.name||"—"}</td><td className="px-4 py-3">{t.category}</td><td className="px-4 py-3">{projects.find(p=>p.id===t.project_id)?.name||"—"}</td><td className="px-4 py-3">{t.payment_mode==="cash"?"Cash":t.payment_method.replace("_"," ").toUpperCase()}</td><td className="whitespace-nowrap px-4 py-3 font-semibold">{money(Number(t.amount))}</td><td className="px-4 py-3"><button title="Delete transaction" onClick={()=>void remove(t)} className="rounded-lg border p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={14}/></button></td></tr>)}{!filtered.length&&<tr><td colSpan={8} className="p-8 text-center text-sm text-slate-400">No transactions found.</td></tr>}</tbody></table></div>
  </section>
 </main>;
}
