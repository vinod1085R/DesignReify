import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Pencil, Trash2, Search, ArrowLeftRight } from "lucide-react";
import { createAccountHolder, createTransaction, deleteTransaction, getAccountHolders, getProjects, getTransactions, updateTransaction, type AccountHolderRecord, type ProjectRecord, type TransactionRecord } from "../services/api";

const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const displayHolderName=(value:string)=>value.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"").replace(/[)<>]\s*$/,"").replace(/[|·—–(\-]\s*$/,"").trim()||value;
const formatDate=(value:string)=>{const parts=value.slice(0,10).split("-");return parts.length===3?parts[2]+"-"+parts[1]+"-"+parts[0]:value;};
const input="w-full rounded-xl border border-[#E9E8E5] bg-white p-3 text-sm outline-none focus:border-[#F77F73]";
const modes=[{value:"cash",label:"Cash"},{value:"bank_transfer",label:"Bank Transfer"},{value:"neft",label:"NEFT"},{value:"upi",label:"UPI"}] as const;
type Mode=typeof modes[number]["value"];
function expensePurpose(description:string|null,category:string){
 const text=description||"";
 return text.match(/Purpose:\s*([^|]+)/i)?.[1]?.trim()||category||"—";
}
function expenseReceivedBy(description:string|null){
 const text=description||"";
 return text.match(/Paid to:\s*([^|]+)/i)?.[1]?.trim()||"—";
}
export default function Transactions(){
 const [holders,setHolders]=useState<AccountHolderRecord[]>([]);
 const [projects,setProjects]=useState<ProjectRecord[]>([]);
 const [rows,setRows]=useState<TransactionRecord[]>([]);
 const [kind,setKind]=useState<"income"|"expense">("income");
 const [holderId,setHolderId]=useState("");
 const [projectId,setProjectId]=useState("");
 const [counterparty,setCounterparty]=useState("");
 const [date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [mode,setMode]=useState<Mode>("bank_transfer");
 const [purpose,setPurpose]=useState("");
 const [amount,setAmount]=useState("");
 const [comments,setComments]=useState("");
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState("");
 const [projectFilter,setProjectFilter]=useState("");
 const [dateFilterType,setDateFilterType]=useState<"all"|"day"|"month"|"year">("all");
 const [dateFilterValue,setDateFilterValue]=useState(new Date().toISOString().slice(0,10));
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<TransactionRecord|null>(null);
 const [editDate,setEditDate]=useState("");
 const [editHolder,setEditHolder]=useState("");
 const [editProject,setEditProject]=useState("");
 const [editAmount,setEditAmount]=useState("");
 const [editMode,setEditMode]=useState<Mode>("bank_transfer");
 const [editPurpose,setEditPurpose]=useState("");
 const [editCounterparty,setEditCounterparty]=useState("");
 const [editNotes,setEditNotes]=useState("");

 useEffect(()=>{setMode(kind==="income"?"bank_transfer":"upi");},[kind]);

 async function load(){
  setBusy(true);setError("");
  try{
   const [h,p,t]=await Promise.all([getAccountHolders(),getProjects().catch(()=>[]),getTransactions()]);
   let available=h;
   if(!h.some(x=>x.name.trim().toLowerCase()==="company")){
    try{const company=await createAccountHolder("Company");available=[...h,company];}catch{/* Company ledger may be provisioned by an administrator. */}
   }
   setHolders(available);setProjects(p);setRows(t);
   if(!holderId||!available.some(x=>x.id===holderId&&x.is_active)){
    setHolderId(available.find(x=>x.is_active&&x.name.trim().toLowerCase()!=="company")?.id||available.find(x=>x.is_active)?.id||"");
   }
  }catch(e){setError(e instanceof Error?e.message:"Unable to load accounts.");}
  finally{setBusy(false);}
 }
 useEffect(()=>{void load();},[]);

 const filtered=useMemo(()=>rows.filter(t=>(!filter||t.transaction_type===filter)&&(!projectFilter||(projectFilter==="__office__"?!t.project_id:t.project_id===projectFilter))&&(dateFilterType==="all"||(dateFilterType==="day"?t.transaction_date.slice(0,10)===dateFilterValue:dateFilterType==="month"?t.transaction_date.slice(0,7)===dateFilterValue:t.transaction_date.slice(0,4)===dateFilterValue))&&(!query||[t.category,t.description||"",t.amount,t.transaction_date,t.payment_method||"",projects.find(p=>p.id===t.project_id)?.name||"",holders.find(h=>h.id===t.account_holder_id)?.name||""].join(" ").toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>Date.parse(b.created_at||b.transaction_date)-Date.parse(a.created_at||a.transaction_date)),[rows,filter,projectFilter,dateFilterType,dateFilterValue,query,projects,holders]);

 async function save(e:FormEvent){
  e.preventDefault();
  if(!holderId||(kind==="expense"&&(!purpose.trim()||!counterparty.trim()))||Number(amount)<=0){setError("Complete the account, purpose, received-by name and amount.");return;}
  try{
   setError("");
   await createTransaction({transaction_type:kind,category:kind==="income"?"Project receipt":purpose.trim(),amount,transaction_date:date,project_id:projectId||null,account_holder_id:holderId,description:kind==="income"?(comments.trim()||null):"Paid to: "+counterparty.trim()+" | Purpose: "+purpose.trim()+(comments.trim()?" | Notes: "+comments.trim():""),payment_mode:mode==="cash"?"cash":"online",payment_method:mode,reference:null});
   setCounterparty("");setPurpose("");setAmount("");setComments("");setDate(new Date().toISOString().slice(0,10));setMode(kind==="income"?"bank_transfer":"upi");await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to save transaction.");}
 }
 async function edit(t:TransactionRecord){
  setError("");
  setEditing(t);
  setEditDate(t.transaction_date.slice(0,10));
  setEditHolder(t.account_holder_id||"");
  setEditProject(t.project_id||"");
  setEditAmount(String(t.amount));
  setEditMode((t.payment_method||"bank_transfer") as Mode);
  setEditPurpose(t.transaction_type==="expense"?expensePurpose(t.description,t.category):t.category);
  setEditCounterparty(t.transaction_type==="expense"?expenseReceivedBy(t.description):"");
  setEditNotes(t.transaction_type==="expense"?(t.description?.match(/Notes:\\s*([\\s\\S]*)$/i)?.[1]||""):(t.description||""));
 }
 async function saveEdit(e:FormEvent){
  e.preventDefault();
  if(!editing)return;
  const value=Number(editAmount);
  if(!editHolder||!editDate||!Number.isFinite(value)||value<=0||(editing.transaction_type==="expense"&&(!editPurpose.trim()||!editCounterparty.trim()))){
   setError("Complete all required fields and enter a valid amount.");
   return;
  }
  const description=editing.transaction_type==="expense"
   ?"Paid to: "+editCounterparty.trim()+" | Purpose: "+editPurpose.trim()+(editNotes.trim()?" | Notes: "+editNotes.trim():"")
   :(editNotes.trim()||null);
  try{
   setBusy(true);
   setError("");
   await updateTransaction(editing.id,{
    amount:String(value),
    transaction_date:editDate,
    account_holder_id:editHolder,
    project_id:editProject||null,
    payment_mode:editMode==="cash"?"cash":"online",
    payment_method:editMode,
    category:editing.transaction_type==="income"?(editPurpose.trim()||"Project receipt"):editPurpose.trim(),
    description
   });
   setEditing(null);
   await load();
  }catch(e){
   setError(e instanceof Error?e.message:"Unable to edit. Check edit permission.");
  }finally{
   setBusy(false);
  }
 }
 async function remove(t:TransactionRecord){
  if(!window.confirm("Delete "+t.transaction_type+" of "+money(Number(t.amount))+"? This cannot be undone."))return;
  try{await deleteTransaction(t.id);await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to delete. Check delete permission.");}
 }
 const modeLabel=(value:string|null)=>modes.find(m=>m.value===value)?.label||"Bank Transfer";

 return <div className="dr-page-enter mx-auto max-w-[1800px] space-y-6 p-5 md:p-7 lg:p-8">
  <header className="flex flex-col gap-4 rounded-2xl border border-[#ECE8E1] bg-white p-5 shadow-[0_8px_30px_rgba(35,30,20,0.045)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_38px_rgba(35,30,20,0.075)] sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-center gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0EE] text-[#E9786D]"><ArrowLeftRight size={22}/></span><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#B47A68]">Financial management</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Transactions</h1><p className="mt-1 text-xs text-[#888]">Record income and expenses, then review and filter transaction records.</p></div></div><div className="flex items-center gap-3"><span className="rounded-xl bg-[#F7F6F3] px-4 py-3 text-xs font-medium text-[#777]">{rows.length.toLocaleString("en-IN")} records</span><button onClick={()=>void load()} disabled={busy} aria-label="Refresh transactions" className="rounded-xl border border-[#E9E8E5] bg-white p-3 text-[#666] transition hover:bg-[#F7F6F3] disabled:opacity-50"><RefreshCw size={17} className={busy?"animate-spin":""}/></button></div></header>
  {error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
  <form onSubmit={save} className={"dr-surface space-y-4 rounded-2xl border bg-white p-5 transition-all duration-300 "+(kind==="income"?"border-[#BBF7D0] shadow-[0_8px_30px_rgba(22,163,74,0.08)]":"border-[#FECACA] shadow-[0_8px_30px_rgba(220,38,38,0.07)]")}>
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Record transaction</h2><div className="flex rounded-xl bg-[#F5F4F1] p-1"><button type="button" onClick={()=>{setKind("income");setMode("bank_transfer");}} className={"rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 "+(kind==="income"?"bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white shadow-md shadow-green-600/25":"text-[#77736C] hover:bg-white hover:text-[#16A34A]")}>Income</button><button type="button" onClick={()=>{setKind("expense");setMode("upi");}} className={"rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 "+(kind==="expense"?"bg-gradient-to-r from-[#EF4444] to-[#B91C1C] text-white shadow-md shadow-red-600/25":"text-[#77736C] hover:bg-white hover:text-[#DC2626]")}>Expense</button></div></div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="text-xs font-medium text-[#777168]">Proprietor / Ledger<select className={input+" mt-1.5"} required value={holderId} onChange={e=>setHolderId(e.target.value)}><option value="">Select proprietor / ledger</option>{holders.filter(h=>h.is_active).map(h=><option key={h.id} value={h.id}>{displayHolderName(h.name)}</option>)}</select></label>
    <label className="text-xs font-medium text-[#777168]">Project<select className={input+" mt-1.5"} value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">{kind==="income"?"Select project / client":"Office expense (no project)"}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}{p.client_name?" — "+p.client_name:""}</option>)}</select></label>
    {kind==="expense"&&<label className="text-xs font-medium text-[#777168]">Purpose<input className={input+" mt-1.5"} required placeholder="Purpose of expense" value={purpose} onChange={e=>setPurpose(e.target.value)}/></label>}
    <label className="text-xs font-medium text-[#777168]">Date<input className={input+" mt-1.5"} required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    {kind==="expense"&&<label className="text-xs font-medium text-[#777168]">Received By<input className={input+" mt-1.5"} required placeholder="Person / vendor paid" value={counterparty} onChange={e=>setCounterparty(e.target.value)}/></label>}
    <label className="text-xs font-medium text-[#777168]">Mode of payment<select className={input+" mt-1.5"} value={mode} onChange={e=>setMode(e.target.value as Mode)}>{modes.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
    <label className="text-xs font-medium text-[#777168]">Amount (₹)<input className={input+" mt-1.5"} required type="number" min="0.01" step="0.01" placeholder="Enter amount" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   </div>
   <textarea className={input} rows={2} placeholder="Optional notes" value={comments} onChange={e=>setComments(e.target.value)}/>
   <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-[#888]">{kind==="income"?"Default mode: Bank Transfer":"Default mode: UPI"}. Transaction will be assigned to the selected ledger only.</p><button className={"rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 "+(kind==="income"?"bg-gradient-to-r from-[#22C55E] to-[#15803D] shadow-green-600/20 hover:shadow-green-600/30":"bg-gradient-to-r from-[#EF4444] to-[#B91C1C] shadow-red-600/20 hover:shadow-red-600/30")}><Plus className="mr-2 inline" size={16}/>Save {kind}</button></div>
  </form>
  {editing&&<div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"><form onSubmit={saveEdit} className="my-auto w-full max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-2xl sm:p-6"><div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">Edit {editing.transaction_type} transaction</h2><p className="mt-1 text-xs text-[#888]">Update the transaction details below.</p></div><button type="button" onClick={()=>setEditing(null)} className="rounded-lg px-3 py-2 text-sm text-[#777] hover:bg-[#F5F4F1]">Cancel</button></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-[#777168]">Proprietor / Ledger<select className={input+" mt-1.5"} value={editHolder} onChange={e=>setEditHolder(e.target.value)} required>{holders.filter(h=>h.is_active).map(h=><option key={h.id} value={h.id}>{displayHolderName(h.name)}</option>)}</select></label><label className="text-xs font-medium text-[#777168]">Project<select className={input+" mt-1.5"} value={editProject} onChange={e=>setEditProject(e.target.value)}><option value="">Office / No project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}{p.client_name?" — "+p.client_name:""}</option>)}</select></label><label className="text-xs font-medium text-[#777168]">Date<input className={input+" mt-1.5"} type="date" value={editDate} onChange={e=>setEditDate(e.target.value)} required/></label>{editing.transaction_type==="expense"&&<label className="text-xs font-medium text-[#777168]">Received By<input className={input+" mt-1.5"} value={editCounterparty} onChange={e=>setEditCounterparty(e.target.value)} required/></label>}<label className="text-xs font-medium text-[#777168]">{editing.transaction_type==="expense"?"Purpose":"Category"}<input className={input+" mt-1.5"} value={editPurpose} onChange={e=>setEditPurpose(e.target.value)} required/></label><label className="text-xs font-medium text-[#777168]">Payment mode<select className={input+" mt-1.5"} value={editMode} onChange={e=>setEditMode(e.target.value as Mode)}>{modes.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></label><label className="text-xs font-medium text-[#777168]">Amount (₹)<input className={input+" mt-1.5"} type="number" min="0.01" step="0.01" value={editAmount} onChange={e=>setEditAmount(e.target.value)} required/></label></div><label className="block text-xs font-medium text-[#777168]">Notes<textarea className={input+" mt-1.5"} rows={3} value={editNotes} onChange={e=>setEditNotes(e.target.value)} placeholder="Optional notes"/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setEditing(null)} className="rounded-xl border px-4 py-2.5 text-sm">Cancel</button><button disabled={busy} className="rounded-xl bg-[#292929] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">Save changes</button></div></form></div>}
  <section className="dr-surface overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white shadow-[0_6px_26px_rgba(35,30,20,0.04)] transition-all duration-300 hover:shadow-[0_12px_34px_rgba(35,30,20,0.07)]"><div className="flex flex-col gap-4 border-b border-[#ECE8E1] bg-gradient-to-r from-white to-[#FFFEFC] p-5 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="font-semibold">Transaction records</h2><p className="mt-1 text-xs text-[#888]">{filtered.length.toLocaleString("en-IN")} records</p></div><div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:flex xl:flex-wrap"><div className="flex items-center gap-2 rounded-xl border px-3"><Search size={15}/><input className="min-w-0 p-2 text-sm outline-none" placeholder="Search transactions…" value={query} onChange={e=>setQuery(e.target.value)}/></div><select className={input+" sm:w-36"} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select><select className={input+" sm:w-48"} value={projectFilter} onChange={e=>setProjectFilter(e.target.value)}><option value="">All offices &amp; projects</option><option value="__office__">Office</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select className={input+" sm:w-32"} value={dateFilterType} onChange={e=>setDateFilterType(e.target.value as "all"|"day"|"month"|"year")}><option value="all">All dates</option><option value="day">Day</option><option value="month">Month</option><option value="year">Year</option></select>{dateFilterType!=="all"&&<input aria-label={"Filter by "+dateFilterType} className={input+" sm:w-40"} type={dateFilterType==="day"?"date":dateFilterType==="month"?"month":"number"} min={dateFilterType==="year"? "2000":undefined} max={dateFilterType==="year"? "2100":undefined} placeholder={dateFilterType==="year"?"YYYY":undefined} value={dateFilterValue} onChange={e=>setDateFilterValue(e.target.value)}/>}</div></div>
   <div className="max-h-[70vh] overflow-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="sticky top-0 z-10 bg-[#F7F6F3] text-xs font-semibold uppercase tracking-wide text-[#77736c]"><tr>{["Date","Type","Proprietor","Amount","Received by","Purpose","Payment mode","Project","Actions"].map(x=><th className="whitespace-nowrap px-4 py-3.5" key={x}>{x}</th>)}</tr></thead><tbody>{filtered.slice(0,500).map(t=><tr key={t.id} className="dr-table-row border-t border-[#F0EEE9] odd:bg-white even:bg-[#FCFBF9] hover:bg-[#FFF9F8]"><td className="whitespace-nowrap px-4 py-3.5">{formatDate(t.transaction_date)}</td><td className="px-4 py-3.5"><span className={"inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[.08em] "+(t.transaction_type==="income"?"border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]":"border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]")}>{t.transaction_type}</span></td><td className="px-4 py-3.5">{displayHolderName(holders.find(h=>h.id===t.account_holder_id)?.name||"Unassigned")}</td><td className={"whitespace-nowrap px-4 py-3.5 font-semibold "+(t.transaction_type==="income"?"text-[#15803D]":"text-[#DC2626]")}>{money(Number(t.amount))}</td><td className="p-4">{t.transaction_type==="expense"?expenseReceivedBy(t.description):"—"}</td><td className="p-4">{t.transaction_type==="expense"?expensePurpose(t.description,t.category):(t.description||t.category||"—")}</td><td className="p-4">{modeLabel(t.payment_method)}</td><td className="p-4">{projects.find(p=>p.id===t.project_id)?.name||(t.transaction_type==="expense"?"Office":"—")}</td><td className="px-4 py-3.5"><div className="flex gap-1"><button aria-label="Edit transaction" title="Edit transaction" onClick={()=>void edit(t)} className="rounded-lg border border-transparent p-2 text-[#77736C] transition-all hover:-translate-y-0.5 hover:border-[#F0D5D0] hover:bg-[#FFF0EE] hover:text-[#D56E63] hover:shadow-sm"><Pencil size={15}/></button><button aria-label="Delete transaction" title="Delete" onClick={()=>void remove(t)} className="rounded-lg border border-transparent p-2 text-[#B96A60] transition-all hover:-translate-y-0.5 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 hover:shadow-sm"><Trash2 size={15}/></button></div></td></tr>)}{!filtered.length&&<tr><td colSpan={9} className="p-10 text-center text-sm text-[#999]">No matching transactions.</td></tr>}</tbody></table></div>
  </section>
 </div>;
}
