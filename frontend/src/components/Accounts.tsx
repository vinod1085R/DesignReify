import { useEffect, useState } from "react";
import { RefreshCw, Building2, Wallet } from "lucide-react";
import { createAccountHolder, getAccountHolders, getTransactions, type AccountHolderRecord, type TransactionRecord } from "../services/api";

const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const displayHolderName=(value:string)=>value.replace(/\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b/gi,"").replace(/[)<>]\\s*$/,"").replace(/[|·—–(\\-]\\s*$/,"").trim()||value;
type LedgerCard={name:string;holder:AccountHolderRecord|null;consolidated:boolean};
type Totals={cashIncome:number;onlineIncome:number;cashExpense:number;onlineExpense:number;income:number;expense:number;cashBalance:number;onlineBalance:number;balance:number};
function totals(items:TransactionRecord[]):Totals{
 const sum=(kind:"income"|"expense",predicate:(t:TransactionRecord)=>boolean)=>items.filter(t=>t.transaction_type===kind&&predicate(t)).reduce((n,t)=>n+Number(t.amount||0),0);
 const cashIncome=sum("income",t=>t.payment_mode==="cash"),onlineIncome=sum("income",t=>t.payment_mode==="online");
 const cashExpense=sum("expense",t=>t.payment_mode==="cash"),onlineExpense=sum("expense",t=>t.payment_mode==="online");
 const income=cashIncome+onlineIncome,expense=cashExpense+onlineExpense;
 return {cashIncome,onlineIncome,cashExpense,onlineExpense,income,expense,cashBalance:cashIncome-cashExpense,onlineBalance:onlineIncome-onlineExpense,balance:income-expense};
}
export default function Accounts(){
 const [holders,setHolders]=useState<AccountHolderRecord[]>([]);
 const [rows,setRows]=useState<TransactionRecord[]>([]);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function load(){
  setBusy(true);setError("");
  try{
   const [h,t]=await Promise.all([getAccountHolders(),getTransactions()]);
   let available=h;
   if(!h.some(x=>x.name.trim().toLowerCase()==="company")){
    try{const company=await createAccountHolder("Company");available=[...h,company];}catch{/* Company ledger may be provisioned by an administrator. */}
   }
   setHolders(available);setRows(t);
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
 return <div className="mx-auto w-full max-w-[1800px] space-y-7 p-5 md:p-7 lg:p-8">
  <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ECE8E1] bg-white px-6 py-5 shadow-[0_3px_16px_rgba(35,30,20,0.025)]">
   <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#B47A68]">Financial management</p><h1 className="text-2xl font-semibold tracking-tight text-[#292929] md:text-3xl">Accounts</h1><p className="mt-1.5 text-xs text-[#888]">{rows.length.toLocaleString("en-IN")} transactions <span className="mx-1.5 text-[#D5CEC4]">·</span> Individual ledgers and consolidated company view</p></div>
   <button onClick={()=>void load()} disabled={busy} aria-label="Refresh accounts" className="flex items-center gap-2 rounded-xl border border-[#E9E4DC] bg-[#FFFEFC] px-4 py-3 text-sm font-medium text-[#68645D] transition hover:border-[#E8B9B2] hover:bg-[#FFF8F6] disabled:opacity-50"><RefreshCw size={16} className={busy?"animate-spin":""}/>Refresh</button>
  </header>
  {error&&<p className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">{error}</p>}
  {!error&&ledgerCards.length===0&&!busy&&<div className="rounded-2xl border border-dashed border-[#DDD6CC] bg-white px-6 py-14 text-center"><Wallet size={30} className="mx-auto text-[#C5BDB2]"/><h2 className="mt-3 font-semibold text-[#45413C]">No accounts available</h2><p className="mt-1 text-sm text-[#99938A]">Account ledgers will appear here when they are configured.</p></div>}
  <section className="grid items-stretch gap-5 lg:grid-cols-2 2xl:grid-cols-3">
   {ledgerCards.map(card=>{
    const items=card.consolidated?rows:(card.holder?accountRows(card.holder.id):[]);
    const x=totals(items);
    return <article key={card.consolidated?"company":card.holder?.id} className={"group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_5px_24px_rgba(35,30,20,0.045)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(35,30,20,0.09)] "+(card.consolidated?"border-[#E4D3C1]":"border-[#EAE6E0]")}>
     <div className={"h-1 w-full "+(card.consolidated?"bg-gradient-to-r from-[#B98A59] via-[#D6B58E] to-[#F0E3D2]":"bg-gradient-to-r from-[#F77F73] via-[#F4A39A] to-[#FCE5E1]")}/>
     <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
       <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl "+(card.consolidated?"bg-[#F5EBDD] text-[#A77945]":"bg-[#FFF0EE] text-[#E9786D]")}>{card.consolidated?<Building2 size={20}/>:<Wallet size={20}/>}</span>
       <div className="min-w-0"><h2 className="truncate text-base font-semibold text-[#292929]">{card.name}</h2><p className="mt-1 text-[11px] text-[#96918A]">{card.consolidated?"Combined company overview":"Individual proprietor ledger"}</p></div>
      </div>
      <span className={"shrink-0 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] "+(card.consolidated?"bg-[#F4EBDD] text-[#987044]":"bg-[#F7F5F1] text-[#8C867D]")}>{card.consolidated?"Company":"Ledger"}</span>
     </div>
     <div className="mx-5 rounded-xl bg-[#F8F7F4] px-4 py-3.5 sm:mx-6">
      <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#96918A]">Net account balance</p>
      <p className={"mt-1 text-2xl font-semibold tracking-tight "+(x.balance>=0?"text-[#367D5A]":"text-[#C65E55]")}>{money(x.balance)}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#8D887F]"><span>{items.length.toLocaleString("en-IN")} transactions</span><span>Cash {money(x.cashBalance)}</span><span>Online {money(x.onlineBalance)}</span></div>
     </div>
     <div className="grid flex-1 grid-cols-2 gap-3 px-5 py-5 sm:px-6">
      <div className="rounded-xl border border-[#E7F0E9] bg-[#F7FBF8] p-3.5"><p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6D927C]">Income</p><p className="mt-1.5 text-base font-semibold text-[#367D5A]">{money(x.income)}</p><div className="mt-2 space-y-1 border-t border-[#E4EEE6] pt-2 text-[10px] text-[#7D8D82]"><div className="flex justify-between gap-2"><span>Cash</span><span className="font-medium text-[#536D5B]">{money(x.cashIncome)}</span></div><div className="flex justify-between gap-2"><span>Online</span><span className="font-medium text-[#536D5B]">{money(x.onlineIncome)}</span></div></div></div>
      <div className="rounded-xl border border-[#F2E5E2] bg-[#FFFAF9] p-3.5"><p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#B47C73]">Expenses</p><p className="mt-1.5 text-base font-semibold text-[#C46B61]">{money(x.expense)}</p><div className="mt-2 space-y-1 border-t border-[#F1E5E2] pt-2 text-[10px] text-[#A18782]"><div className="flex justify-between gap-2"><span>Cash</span><span className="font-medium text-[#916A64]">{money(x.cashExpense)}</span></div><div className="flex justify-between gap-2"><span>Online</span><span className="font-medium text-[#916A64]">{money(x.onlineExpense)}</span></div></div></div>
     </div>
     <div className="mt-auto border-t border-[#F0EDE8] bg-[#FCFBF9] px-5 py-3.5 sm:px-6"><div className="flex items-center justify-between gap-3"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#96918A]">Cash position</span><span className={"text-xs font-semibold "+(x.cashBalance>=0?"text-[#367D5A]":"text-[#C65E55]")}>{money(x.cashBalance)}</span></div><div className="mt-2 flex items-center justify-between gap-3"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#96918A]">Online position</span><span className={"text-xs font-semibold "+(x.onlineBalance>=0?"text-[#367D5A]":"text-[#C65E55]")}>{money(x.onlineBalance)}</span></div></div>
    </article>;
   })}
  </section>
  {busy&&<div className="flex items-center justify-center gap-2 py-4 text-xs text-[#999]"><RefreshCw size={14} className="animate-spin"/>Loading account ledgers…</div>}
 </div>;
}
