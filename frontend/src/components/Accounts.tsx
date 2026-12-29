import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Pencil, Trash2, Search, Building2, Wallet } from "lucide-react";
import { createAccountHolder, createTransaction, deleteTransaction, getAccountHolders, getProjects, getTransactions, updateTransaction, type AccountHolderRecord, type ProjectRecord, type TransactionRecord } from "../services/api";

const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const displayHolderName=(value:string)=>value.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"").replace(/[)<>]\s*$/,"").replace(/[|·—–(\-]\s*$/,"").trim()||value;
const formatDate=(value:string)=>{const parts=value.slice(0,10).split("-");return parts.length===3?parts[2]+"-"+parts[1]+"-"+parts[0]:value;};
const input="w-full rounded-xl border border-[#E9E8E5] bg-white p-3 text-sm outline-none focus:border-[#F77F73]";
const modes=[{value:"cash",label:"Cash"},{value:"bank_transfer",label:"Bank Transfer"},{value:"neft",label:"NEFT"},{value:"upi",label:"UPI"}] as const;
type Mode=typeof modes[number]["value"];
type LedgerCard={name:string;holder:AccountHolderRecord|null;consolidated:boolean};
type Totals={cashIncome:number;onlineIncome:number;cashExpense:number;onlineExpense:number;income:number;expense:number;cashBalance:number;onlineBalance:number;balance:number};
function totals(items:TransactionRecord[]):Totals{
 const sum=(kind:"income"|"expense",predicate:(t:TransactionRecord)=>boolean)=>items.filter(t=>t.transaction_type===kind&&predicate(t)).reduce((n,t)=>n+Number(t.amount||0),0);
 const cashIncome=sum("income",t=>t.payment_mode==="cash"),onlineIncome=sum("income",t=>t.payment_mode==="online");
 const cashExpense=sum("expense",t=>t.payment_mode==="cash"),onlineExpense=sum("expense",t=>t.payment_mode==="online");
 const income=cashIncome+onlineIncome,expense=cashExpense+onlineExpense;
 return {cashIncome,onlineIncome,cashExpense,onlineExpense,income,expense,cashBalance:cashIncome-cashExpense,onlineBalance:onlineIncome-onlineExpense,balance:income-expense};
}
function expensePurpose(description:string|null,category:string){
 const text=description||"";
 return text.match(/Purpose:\s*([^|]+)/i)?.[1]?.trim()||category||"—";
}
function expenseReceivedBy(description:string|null){
 const text=description||"";
 return text.match(/Paid to:\s*([^|]+)/i)?.[1]?.trim()||"—";
}
export default function Accounts(){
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
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);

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

 const companyHolder=holders.find(h=>h.name.trim().toLowerCase()==="company")||null;
 const ledgerCards:LedgerCard[]=[
  ...holders.filter(h=>h.is_active&&h.name.trim().toLowerCase()!=="company").map(h=>({name:displayHolderName(h.name),holder:h,consolidated:false})),
  {name:"Company ledger",holder:companyHolder,consolidated:true}
 ];
 const accountRows=(id:string)=>rows.filter(t=>t.account_holder_id===id);
 const filtered=useMemo(()=>rows.filter(t=>(!filter||t.transaction_type===filter)&&(!projectFilter||(projectFilter==="__office__"?!t.project_id:t.project_id===projectFilter))&&(!query||[t.category,t.description||"",t.amount,t.transaction_date,t.payment_method||"",projects.find(p=>p.id===t.project_id)?.name||"",holders.find(h=>h.id===t.account_holder_id)?.name||""].join(" ").toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>Date.parse(b.created_at||b.transaction_date)-Date.parse(a.created_at||a.transaction_date)),[rows,filter,projectFilter,query,projects,holders]);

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
  const next=window.prompt("Edit amount (₹)",String(t.amount));if(next===null)return;
  const value=Number(next);if(!Number.isFinite(value)||value<=0){setError("Enter a valid amount.");return;}
  try{await updateTransaction(t.id,{amount:String(value)});await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to edit. Check edit permission.");}
 }
 async function remove(t:TransactionRecord){
  if(!window.confirm("Delete "+t.transaction_type+" of "+money(Number(t.amount))+"? This cannot be undone."))return;
  try{await deleteTransaction(t.id);await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to delete. Check delete permission.");}
 }
 const modeLabel=(value:string|null)=>modes.find(m=>m.value===value)?.label||"Bank Transfer";

 return <div className="mx-auto max-w-[1800px] space-y-6 p-5 md:p-7 lg:p-8">
  <header className="flex items-center justify-between"><div><p className="text-sm text-[#999]">Financial management</p><h1 className="text-2xl font-semibold">Accounts</h1><p className="mt-1 text-xs text-[#888]">{rows.length.toLocaleString("en-IN")} transactions · Separate proprietor ledgers and consolidated company view</p></div><button onClick={()=>void load()} disabled={busy} className="rounded-xl border bg-white p-3 disabled:opacity-50"><RefreshCw size={17} className={busy?"animate-spin":""}/></button></header>
  {error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
  <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
   {ledgerCards.map(card=>{
    const items=card.consolidated?rows:(card.holder?accountRows(card.holder.id):[]);
    const x=totals(items);
    return <article key={card.consolidated?"company":card.holder?.id} className={"rounded-2xl border bg-white p-5 "+(card.consolidated?"border-[#DCC9B8] bg-[#FFFEFC]":"border-[#ECE8E1]")}>
     <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><span className="rounded-xl bg-[#F8F2EB] p-2 text-[#A56B32]">{card.consolidated?<Building2 size={18}/>:<Wallet size={18}/>}</span><div><h2 className="text-lg font-semibold">{card.name}</h2><p className="text-[11px] text-[#999]">{card.consolidated?"Combined view · every transaction counted once":"Individual proprietor ledger"}</p></div></div><span className="text-xs text-[#999]">{card.consolidated?"Consolidated":"Separate ledger"}</span></div>
     <div className="grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-[#999]">Cash income</p><b>{money(x.cashIncome)}</b></div><div><p className="text-xs text-[#999]">Online income</p><b>{money(x.onlineIncome)}</b></div><div><p className="text-xs text-[#999]">Total income</p><b>{money(x.income)}</b></div><div><p className="text-xs text-[#999]">Cash expenses</p><b>{money(x.cashExpense)}</b></div><div><p className="text-xs text-[#999]">Online expenses</p><b>{money(x.onlineExpense)}</b></div><div><p className="text-xs text-[#999]">Total expenses</p><b>{money(x.expense)}</b></div></div>
     <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3"><div><p className="text-[11px] text-[#999]">Cash balance</p><b className="text-sm">{money(x.cashBalance)}</b></div><div><p className="text-[11px] text-[#999]">Online balance</p><b className="text-sm">{money(x.onlineBalance)}</b></div><div><p className="text-[11px] text-[#999]">Net balance</p><b className="text-sm">{money(x.balance)}</b></div></div>
    </article>;
   })}
  </section>
  <form onSubmit={save} className="space-y-4 rounded-2xl border border-[#ECE8E1] bg-white p-5">
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Record transaction</h2><div className="flex rounded-xl bg-[#F5F4F1] p-1"><button type="button" onClick={()=>{setKind("income");setMode("bank_transfer");}} className={"rounded-lg px-4 py-2 text-sm "+(kind==="income"?"bg-white shadow":"")}>Income</button><button type="button" onClick={()=>{setKind("expense");setMode("upi");}} className={"rounded-lg px-4 py-2 text-sm "+(kind==="expense"?"bg-white shadow":"")}>Expense</button></div></div>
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
   <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-[#888]">{kind==="income"?"Default mode: Bank Transfer":"Default mode: UPI"}. Transaction will be assigned to the selected ledger only.</p><button className="rounded-xl bg-[#292929] px-5 py-3 text-sm font-medium text-white"><Plus className="mr-2 inline" size={16}/>Save {kind}</button></div>
  </form>
  <section className="overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white"><div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold">Transaction records</h2><p className="mt-1 text-xs text-[#888]">{filtered.length.toLocaleString("en-IN")} records</p></div><div className="flex flex-col gap-2 sm:flex-row"><div className="flex items-center gap-2 rounded-xl border px-3"><Search size={15}/><input className="min-w-0 p-2 text-sm outline-none" placeholder="Search transactions…" value={query} onChange={e=>setQuery(e.target.value)}/></div><select className={input+" sm:w-36"} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select><select className={input+" sm:w-48"} value={projectFilter} onChange={e=>setProjectFilter(e.target.value)}><option value="">All offices &amp; projects</option><option value="__office__">Office</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div></div>
   <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[#F7F6F3] text-xs text-[#888]"><tr>{["Date","Type","Proprietor","Amount","Received by","Purpose","Payment mode","Project","Actions"].map(x=><th className="whitespace-nowrap p-4" key={x}>{x}</th>)}</tr></thead><tbody>{filtered.slice(0,500).map(t=><tr key={t.id} className="border-t hover:bg-[#FAFAF9]"><td className="whitespace-nowrap p-4">{formatDate(t.transaction_date)}</td><td className="p-4 capitalize">{t.transaction_type}</td><td className="p-4">{displayHolderName(holders.find(h=>h.id===t.account_holder_id)?.name||"Unassigned")}</td><td className="whitespace-nowrap p-4 font-medium">{money(Number(t.amount))}</td><td className="p-4">{t.transaction_type==="expense"?expenseReceivedBy(t.description):"—"}</td><td className="p-4">{t.transaction_type==="expense"?expensePurpose(t.description,t.category):(t.description||t.category||"—")}</td><td className="p-4">{modeLabel(t.payment_method)}</td><td className="p-4">{projects.find(p=>p.id===t.project_id)?.name||(t.transaction_type==="expense"?"Office":"—")}</td><td className="p-4"><div className="flex gap-1"><button aria-label="Edit transaction amount" title="Edit amount" onClick={()=>void edit(t)} className="rounded-lg p-2 hover:bg-[#F1EEE9]"><Pencil size={15}/></button><button aria-label="Delete transaction" title="Delete" onClick={()=>void remove(t)} className="rounded-lg p-2 text-red-500 hover:bg-red-50"><Trash2 size={15}/></button></div></td></tr>)}{!filtered.length&&<tr><td colSpan={9} className="p-10 text-center text-sm text-[#999]">No matching transactions.</td></tr>}</tbody></table></div>
  </section>
 </div>;
}
