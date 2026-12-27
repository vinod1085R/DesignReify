import { useEffect, useState } from "react";
import { Plus, RefreshCw, Pencil } from "lucide-react";
import { createAccountHolder, createTransaction, getAccountHolders, getProjects, getTransactions, getAccountingSummary, updateAccountHolder, type AccountHolderRecord, type ProjectRecord, type TransactionRecord, type AccountingSummary } from "../services/api";

const money = (v: number | string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(v || 0));
const input = "rounded-xl border border-[#E9E8E5] bg-white p-3 text-sm outline-none focus:border-[#F77F73]";

export default function Accounts() {
  const [holders,setHolders]=useState<AccountHolderRecord[]>([]);
  const [projects,setProjects]=useState<ProjectRecord[]>([]);
  const [rows,setRows]=useState<TransactionRecord[]>([]);
  const [summary,setSummary]=useState<AccountingSummary>({total_income:0,total_expense:0,net_balance:0});
  const [holderName,setHolderName]=useState("");
  const [kind,setKind]=useState<"income"|"expense">("income");
  const [category,setCategory]=useState("");
  const [amount,setAmount]=useState("");
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  const [projectId,setProjectId]=useState("");
  const [holderId,setHolderId]=useState("");
  const [description,setDescription]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function load(){ setBusy(true); setError(""); try { const [h,p,t,s]=await Promise.all([getAccountHolders(),getProjects().catch(()=>[]),getTransactions(),getAccountingSummary()]); setHolders(h);setProjects(p);setRows(t);setSummary(s); } catch(e){setError(e instanceof Error?e.message:"Unable to load accounts.");} finally{setBusy(false);} }
  useEffect(()=>{void load();},[]);
  async function addHolder(){ if(!holderName.trim())return; try{await createAccountHolder(holderName.trim());setHolderName("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to add account holder.");} }
  async function save(e:React.FormEvent){e.preventDefault(); if(!category.trim()||Number(amount)<=0)return; try{await createTransaction({transaction_type:kind,category:category.trim(),amount,transaction_date:date,project_id:projectId||null,account_holder_id:holderId||null,description:description||null,reference:null});setCategory("");setAmount("");setDescription("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to save entry.");} }
  return <div className="p-5 md:p-7 lg:p-8 max-w-[1800px] mx-auto space-y-6">
    <div className="flex items-center justify-between"><div><p className="text-sm text-[#999]">Financial management</p><h1 className="text-2xl font-semibold">Accounts</h1></div><button onClick={()=>void load()} className="rounded-xl border p-3"><RefreshCw size={17}/></button></div>
    {error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-3">{[["Total Income",summary.total_income],["Total Expenses",summary.total_expense],["Net Balance",summary.net_balance]].map(([label,value])=><div className="rounded-2xl border border-[#ECEAE7] bg-white p-5" key={String(label)}><p className="text-sm text-[#888]">{label}</p><p className="mt-2 text-2xl font-semibold">{money(value as number)}</p></div>)}</div>
    <div className="grid gap-5 xl:grid-cols-3">
      <form onSubmit={save} className="xl:col-span-2 rounded-2xl border bg-white p-5 space-y-3"><h2 className="font-semibold">New transaction</h2><div className="grid gap-3 sm:grid-cols-2"><select className={input} value={kind} onChange={e=>setKind(e.target.value as "income"|"expense")}><option value="income">Income / Receipt</option><option value="expense">Expense</option></select><input className={input} required placeholder="Category" value={category} onChange={e=>setCategory(e.target.value)}/><input className={input} required type="number" min="0.01" step="0.01" placeholder="Amount (₹)" value={amount} onChange={e=>setAmount(e.target.value)}/><input className={input} type="date" value={date} onChange={e=>setDate(e.target.value)}/><select className={input} value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">No project linked</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select className={input} value={holderId} onChange={e=>setHolderId(e.target.value)}><option value="">Unassigned account holder</option>{holders.filter(h=>h.is_active).map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></div><input className={input+" w-full"} placeholder="Description / notes (optional)" value={description} onChange={e=>setDescription(e.target.value)}/><button className="rounded-xl bg-[#292929] px-5 py-3 text-sm font-medium text-white"><Plus className="mr-2 inline" size={16}/>Save transaction</button></form>
      <section className="rounded-2xl border bg-white p-5"><h2 className="font-semibold mb-3">Account holders</h2><div className="flex gap-2"><input className={input+" min-w-0 flex-1"} placeholder="Add holder name" value={holderName} onChange={e=>setHolderName(e.target.value)}/><button onClick={()=>void addHolder()} className="rounded-xl bg-[#292929] px-3 text-white"><Plus size={17}/></button></div><div className="mt-4 space-y-2">{holders.map(h=><div key={h.id} className="flex items-center justify-between rounded-xl bg-[#F7F6F3] p-3 text-sm"><span>{h.name}</span><div className="flex items-center gap-3"><button title="Rename" onClick={async()=>{const next=window.prompt("Rename account holder",h.name);if(next?.trim()){await updateAccountHolder(h.id,{name:next.trim()});await load();}}} className="text-[#777]"><Pencil size={14}/></button><button onClick={async()=>{await updateAccountHolder(h.id,{is_active:!h.is_active});await load();}} className="text-xs text-[#F77F73]">{h.is_active?"Deactivate":"Activate"}</button></div></div>)}</div></section>
    </div>
    <section className="overflow-hidden rounded-2xl border bg-white"><div className="border-b p-5"><h2 className="font-semibold">Transaction history</h2></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[#F7F6F3] text-xs text-[#888]"><tr>{["Date","Type","Category","Amount","Project","Account holder"].map(x=><th className="p-4" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(t=><tr key={t.id} className="border-t"><td className="p-4">{t.transaction_date}</td><td className="p-4 capitalize">{t.transaction_type}</td><td className="p-4">{t.category}</td><td className="p-4 font-medium">{money(t.amount)}</td><td className="p-4">{projects.find(p=>p.id===t.project_id)?.name||"—"}</td><td className="p-4">{holders.find(h=>h.id===t.account_holder_id)?.name||"—"}</td></tr>)}{!rows.length&&<tr><td colSpan={6} className="p-8 text-center text-[#999]">{busy?"Loading…":"No transactions recorded yet."}</td></tr>}</tbody></table></div></section>
  </div>;
}