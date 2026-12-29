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
 return <div className="mx-auto max-w-[1800px] space-y-6 p-5 md:p-7 lg:p-8">
  <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="mb-1 text-xs font-semibold uppercase tracking-[.18em] text-[#B47A68]">Financial management</p><h1 className="text-3xl font-semibold tracking-tight text-[#292929]">Accounts</h1><p className="mt-1 text-xs text-[#888]">{rows.length.toLocaleString("en-IN")} transactions · Separate proprietor ledgers and consolidated company view</p></div><button onClick={()=>void load()} disabled={busy} className="rounded-xl border border-[#E8E4DC] bg-white p-3 text-[#68645D] shadow-sm hover:bg-[#FFFEFC] disabled:opacity-50"><RefreshCw size={17} className={busy?"animate-spin":""}/></button></header>
  {error&&<p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
  <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
   {ledgerCards.map(card=>{
    const items=card.consolidated?rows:(card.holder?accountRows(card.holder.id):[]);
    const x=totals(items);
    return <article key={card.consolidated?"company":card.holder?.id} className={"rounded-2xl border bg-white p-6 shadow-[0_3px_16px_rgba(35,30,20,0.035)] transition-shadow hover:shadow-md "+(card.consolidated?"border-[#DCC9B8] bg-gradient-to-br from-[#FFFEFC] to-[#FAF4EC]":"border-[#ECE8E1]")}>
     <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><span className="rounded-xl bg-[#F8F2EB] p-2 text-[#A56B32]">{card.consolidated?<Building2 size={18}/>:<Wallet size={18}/>}</span><div><h2 className="text-lg font-semibold">{card.name}</h2><p className="text-[11px] text-[#999]">{card.consolidated?"Combined view · every transaction counted once":"Individual proprietor ledger"}</p></div></div><span className="text-xs text-[#999]">{card.consolidated?"Consolidated":"Separate ledger"}</span></div>
     <div className="grid grid-cols-2 gap-x-4 gap-y-5 text-sm"><div><p className="text-xs text-[#999]">Cash income</p><b>{money(x.cashIncome)}</b></div><div><p className="text-xs text-[#999]">Online income</p><b>{money(x.onlineIncome)}</b></div><div><p className="text-xs text-[#999]">Total income</p><b>{money(x.income)}</b></div><div><p className="text-xs text-[#999]">Cash expenses</p><b>{money(x.cashExpense)}</b></div><div><p className="text-xs text-[#999]">Online expenses</p><b>{money(x.onlineExpense)}</b></div><div><p className="text-xs text-[#999]">Total expenses</p><b>{money(x.expense)}</b></div></div>
     <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#EEEAE3] pt-4"><div><p className="text-[11px] text-[#999]">Cash balance</p><b className="text-sm">{money(x.cashBalance)}</b></div><div><p className="text-[11px] text-[#999]">Online balance</p><b className="text-sm">{money(x.onlineBalance)}</b></div><div><p className="text-[11px] text-[#999]">Net balance</p><b className="text-sm">{money(x.balance)}</b></div></div>
    </article>;
   })}
  </section>
 </div>;
}
