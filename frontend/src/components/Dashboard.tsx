import { useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, BriefcaseBusiness, RefreshCw, Wallet, LayoutDashboard, FolderKanban, ReceiptText, Users, Settings, LogOut, Menu, X, ShieldCheck } from "lucide-react";
import { getDashboardOverview, getStoredUser, type DashboardOverview } from "../services/api";
import Accounts from "./Accounts";
import Billing from "./Billing";
import Projects from "./Projects";
import UserManagement from "./UserManagement";
import WorkerPermissions from "./WorkerPermissions";
const money=(v:number|string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(v||0));
function DashboardOverviewPage({onNavigate}:{onNavigate:(tab:WorkspaceTab)=>void}){
 const [data,setData]=useState<DashboardOverview|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 async function load(){setLoading(true);try{setData(await getDashboardOverview());setError("");}catch(e){setError(e instanceof Error?e.message:"Unable to load dashboard.");}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 const s=data?.summary??{total_income:0,total_expense:0,net_balance:0};
 const projects=data?.projects??[],rows=data?.recent_transactions??[],holders=data?.account_holders??[];
 const monthly=data?.monthly_financials??[];
 const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 const maxMonthly=Math.max(1,...monthly.flatMap(m=>[Number(m.income),Number(m.expense)]));
 const active=projects.filter(p=>!["Completed","Cancelled"].includes(p.status));
 const completed=projects.filter(p=>p.status==="Completed").length;
 const upcoming=projects.filter(p=>p.status==="Planning"||p.status==="Quoted").length;
 const today=new Date();const dateLabel=[String(today.getDate()).padStart(2,"0"),String(today.getMonth()+1).padStart(2,"0"),String(today.getFullYear())].join("-");
 const greeting=new Date().getHours()<12?"Good morning":new Date().getHours()<17?"Good afternoon":"Good evening";
 const card=(title:string,value:number|string,note:string,icon:typeof Wallet,tone:string)=>({title,value,note,icon,tone});
 const cards=[
  card("Total Income",s.total_income,"Recorded receipts",ArrowDownRight,"bg-[#EAF6EF] text-[#43966A]"),
  card("Total Expenses",s.total_expense,"Recorded payments",ArrowUpRight,"bg-[#FFF0EE] text-[#E9786D]"),
  card("Available Balance",s.net_balance,"Income less expenses",Wallet,"bg-[#FFF0EE] text-[#F0786D]"),
  card("Outstanding Payments",data?.outstanding_total??0,"Remaining against project budgets",Activity,"bg-[#FFF6E7] text-[#B98535]")
 ];
 return <main className="mx-auto max-w-[1800px] space-y-6 p-5 md:p-8">
  <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-sm text-[#999999]">Welcome to your workspace</p><h1 className="text-3xl font-semibold tracking-tight">{greeting}</h1><p className="mt-2 text-sm text-[#888888]">Here's what's happening with your business today.</p></div><div className="flex flex-wrap gap-3"><div className="flex items-center gap-2 rounded-xl border border-[#E8E6E2] bg-white px-4 py-3 text-sm"><span className="text-[#888]">{dateLabel}</span></div><button onClick={()=>void load()} disabled={loading} className="flex items-center gap-2 rounded-xl border border-[#E8E6E2] bg-white px-4 py-3 text-sm font-medium text-[#555] disabled:opacity-50"><RefreshCw size={15} className={loading?"animate-spin":""}/>Refresh</button><button onClick={()=>onNavigate("accounts")} className="flex items-center gap-2 rounded-xl bg-[#292929] px-5 py-3 text-sm font-medium text-white hover:bg-[#444]"><Wallet size={16}/>New Entry</button></div></header>
  {error&&<div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
  <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{cards.map(item=>{const Icon=item.icon;return <article key={item.title} className="rounded-2xl border border-[#ECEAE7] bg-white p-5 shadow-sm"><div className="mb-5 flex items-center justify-between"><p className="text-xs font-medium text-[#888]">{item.title}</p><span className={"flex h-10 w-10 items-center justify-center rounded-xl "+item.tone}><Icon size={19}/></span></div><p className="text-2xl font-semibold tracking-tight">{money(item.value)}</p><p className="mt-2 text-[10px] text-[#999]">{item.note}</p></article>;})}</div>
  <div className="grid gap-5 xl:grid-cols-3">
   <section className="rounded-2xl border border-[#ECEAE7] bg-white p-6 xl:col-span-2"><div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Financial Overview</h2><p className="mt-1 text-xs text-[#999]">Monthly income and expenses · {new Date().getFullYear()}</p></div><span className="rounded-lg border border-[#EAE8E5] px-3 py-2 text-xs text-[#777]">This year</span></div><div className="mb-5 flex gap-5 text-xs"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#F77F73]"/>Income</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#DAD8D3]"/>Expenses</span></div><div className="flex h-56 items-end justify-between gap-2 border-b border-[#EEE] pb-2">{monthNames.map((month,index)=>{const m=monthly.find(x=>x.month===index+1);const income=Number(m?.income||0),expense=Number(m?.expense||0);return <div key={month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end justify-center gap-1"><div title={"Income "+money(income)} style={{height:Math.max(income?2:0,income/maxMonthly*100)+"%"}} className="w-[40%] max-w-5 rounded-t-md bg-[#F77F73]"/><div title={"Expenses "+money(expense)} style={{height:Math.max(expense?2:0,expense/maxMonthly*100)+"%"}} className="w-[40%] max-w-5 rounded-t-md bg-[#DAD8D3]"/></div><span className="text-[9px] text-[#999]">{month}</span></div>;})}</div>{!monthly.some(m=>Number(m.income)>0||Number(m.expense)>0)&&<p className="mt-3 text-center text-xs text-[#999]">Monthly bars will appear as transactions are recorded.</p>}</section>
   <section className="rounded-2xl border border-[#ECEAE7] bg-white p-6"><div className="mb-6"><h2 className="font-semibold">Project Summary</h2><p className="mt-1 text-xs text-[#999]">Current project status</p></div><div className="space-y-6">{[{label:"In Progress",value:projects.filter(p=>p.status==="In Progress").length,color:"bg-[#F77F73]"},{label:"Completed",value:completed,color:"bg-[#65A987]"},{label:"Upcoming",value:upcoming,color:"bg-[#D5B16A]"}].map(item=><div key={item.label}><div className="mb-2 flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-[#777]"><i className={"h-2 w-2 rounded-full "+item.color}/>{item.label}</span><b>{item.value}</b></div><div className="h-1.5 overflow-hidden rounded-full bg-[#EEE]"><div className={"h-full rounded-full "+item.color} style={{width:(projects.length?item.value/projects.length*100:0)+"%"}}/></div></div>)}</div><div className="mt-8 flex items-center justify-between border-t border-[#EEE] pt-5"><div><p className="text-xs text-[#999]">Total Projects</p><p className="mt-1 text-2xl font-semibold">{projects.length}</p></div><BriefcaseBusiness size={22} className="text-[#F0786D]"/></div></section>
  </div>
  <div className="grid gap-5 xl:grid-cols-3">
   <section className="overflow-hidden rounded-2xl border border-[#ECEAE7] bg-white xl:col-span-2"><div className="flex items-center justify-between border-b border-[#EEE] p-6"><div><h2 className="font-semibold">Recent Transactions</h2><p className="mt-1 text-xs text-[#999]">Latest financial activities</p></div><button onClick={()=>onNavigate("accounts")} className="text-xs font-semibold text-[#E9786D] hover:underline">View all</button></div><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead className="bg-[#FAFAF9] text-[10px] text-[#999]"><tr><th className="px-6 py-4">TRANSACTION</th><th className="px-4 py-4">DATE</th><th className="px-4 py-4">AMOUNT</th><th className="px-6 py-4">TYPE</th></tr></thead><tbody>{rows.map(t=><tr key={t.id} className="border-t border-[#F0F0F0] hover:bg-[#FAFAFA]"><td className="px-6 py-4"><p className="text-xs font-semibold">{t.category}</p><p className="mt-1 text-[10px] text-[#999]">{t.description||"—"}</p></td><td className="px-4 py-4 text-xs text-[#888]">{formatDate(t.transaction_date)}</td><td className={"px-4 py-4 text-xs font-semibold "+(t.transaction_type==="income"?"text-[#41966A]":"text-[#E9786D]")}>{t.transaction_type==="income"?"+":"−"}{money(t.amount)}</td><td className="px-6 py-4 text-xs capitalize">{t.transaction_type}</td></tr>)}{!rows.length&&<tr><td colSpan={4} className="p-8 text-center text-sm text-[#999]">No transactions recorded yet.</td></tr>}</tbody></table></div></section>
   <section className="overflow-hidden rounded-2xl border border-[#ECEAE7] bg-white"><div className="flex items-center justify-between border-b border-[#EEE] p-6"><div><h2 className="font-semibold">Active Projects</h2><p className="mt-1 text-xs text-[#999]">Recently created projects</p></div><button onClick={()=>onNavigate("projects")} className="text-xs font-semibold text-[#E9786D] hover:underline">View all</button></div><div className="space-y-5 p-5">{active.slice(0,5).map(p=><div key={p.id}><div className="mb-2 flex justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-semibold">{p.name}</p><p className="mt-1 truncate text-[10px] text-[#999]">{p.client_name||"Client not set"} · {p.project_type}</p></div><span className="shrink-0 text-[10px] text-[#888]">{p.status}</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEE]"><div style={{width:Math.max(0,Math.min(100,Number(p.progress||0)))+"%"}} className="h-full rounded-full bg-[#F77F73]"/></div></div>)}{!active.length&&<p className="text-center text-sm text-[#999]">No active projects.</p>}</div><div className="px-5 pb-5"><button onClick={()=>onNavigate("projects")} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#E5C2BD] py-3 text-xs font-medium text-[#E9786D] hover:bg-[#FFF8F7]">Open Projects</button></div></section>
  </div>
  <section className="rounded-2xl border border-[#ECEAE7] bg-white p-5"><h2 className="font-semibold">Account Performance</h2><p className="mt-1 text-xs text-[#999]">Live proprietor and company ledger totals</p><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{holders.map(h=><div key={h.id} className="rounded-xl bg-[#FAF9F6] p-4"><p className="text-sm font-semibold">{h.name}</p><p className="mt-2 text-xs text-[#777]">Income {money(h.total_income)} · Expenses {money(h.total_expense)}</p><p className={"mt-1 text-sm font-semibold "+(Number(h.net_balance)>=0?"text-emerald-700":"text-rose-600")}>Net {money(h.net_balance)}</p></div>)}{!holders.length&&<p className="text-sm text-[#999]">Account totals appear after transactions are recorded.</p>}</div></section>
  {loading&&<p className="text-center text-xs text-[#999]">Refreshing live financial data…</p>}
 </main>;
}
function formatDate(value:string){const parts=value.slice(0,10).split("-");return parts.length===3?parts[2]+"-"+parts[1]+"-"+parts[0]:value;}

type WorkspaceTab = "dashboard" | "projects" | "accounts" | "billing" | "users" | "permissions" | "settings";

export default function Dashboard({onLogout}:{onLogout:()=>void}){
 const [active,setActive]=useState<WorkspaceTab>("dashboard");
 const [mobileOpen,setMobileOpen]=useState(false);
 const user=getStoredUser();
 const isAdmin=user?.role==="SUPER_ADMIN";
 const items=[
  {id:"dashboard" as const,label:"Dashboard",icon:LayoutDashboard},
  {id:"projects" as const,label:"Projects",icon:FolderKanban},
  {id:"accounts" as const,label:"Accounts",icon:Wallet},
  {id:"billing" as const,label:"Billing",icon:ReceiptText},
  ...(isAdmin?[{id:"users" as const,label:"User Management",icon:Users}]:[{id:"permissions" as const,label:"My Permissions",icon:ShieldCheck}]),
  {id:"settings" as const,label:"Settings",icon:Settings},
 ];
 const current=items.find(x=>x.id===active)?.label||"Dashboard";
 const select=(id:WorkspaceTab)=>{setActive(id);setMobileOpen(false);};
 return <div className="min-h-screen bg-[#F7F6F3] text-[#292724]">
  {mobileOpen&&<button aria-label="Close navigation overlay" onClick={()=>setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/30 lg:hidden"/>}
  <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#ECE8E1] bg-white shadow-sm transition-transform lg:translate-x-0 ${mobileOpen?"translate-x-0":"-translate-x-full"}`}>
   <div className="flex h-20 shrink-0 items-center border-b border-[#F0EDE8] px-6"><div><p className="text-xl font-bold tracking-tight">DesignReify</p><p className="mt-0.5 text-[9px] font-semibold tracking-[.22em] text-[#B47A68]">BUSINESS WORKSPACE</p></div><button onClick={()=>setMobileOpen(false)} className="ml-auto rounded-lg p-2 text-[#777] lg:hidden" aria-label="Close menu"><X size={18}/></button></div>
   <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-5">{items.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>select(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${active===item.id?"bg-[#FFF0EE] text-[#D96F63]":"text-[#6E6A63] hover:bg-[#F8F7F4]"}`}><Icon size={18}/>{item.label}</button>;})}</nav>
   <div className="shrink-0 border-t border-[#F0EDE8] p-4"><div className="mb-3 truncate"><p className="truncate text-sm font-semibold">{user?.full_name||"Workspace user"}</p><p className="truncate text-[11px] text-[#99948B]">{user?.email||""}</p></div><button onClick={onLogout} className="flex w-full items-center gap-2 rounded-xl border border-[#F0DAD6] px-4 py-2.5 text-sm font-medium text-[#B85D52] hover:bg-[#FFF7F5]"><LogOut size={16}/>Log out</button></div>
  </aside>
  <div className="min-h-screen lg:ml-64">
   <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#ECE8E1] bg-white/95 px-4 backdrop-blur md:px-7"><div className="flex items-center gap-3"><button onClick={()=>setMobileOpen(true)} className="rounded-lg border border-[#E8E5DF] p-2 lg:hidden" aria-label="Open navigation"><Menu size={18}/></button><div><p className="text-sm font-semibold">{current}</p><p className="hidden text-[10px] text-[#99948B] sm:block">DesignReify business management suite</p></div></div><span className="rounded-full bg-[#F8F6F2] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#817A70]">{user?.role==="SUPER_ADMIN"?"Proprietor":"Team member"}</span></header>
   {active==="dashboard"&&<DashboardOverviewPage onNavigate={select}/>}
   {active==="projects"&&<Projects/>}
   {active==="accounts"&&<Accounts/>}
   {active==="billing"&&<Billing/>}
   {active==="users"&&isAdmin&&<UserManagement/>}
   {active==="permissions"&&!isAdmin&&<WorkerPermissions/>}
   {active==="settings"&&<section className="mx-auto max-w-4xl space-y-5 p-5 md:p-8"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#B47A68]">Workspace preferences</p><h1 className="mt-2 text-3xl font-semibold">Settings</h1><p className="mt-1 text-sm text-[#89867E]">Account and session controls.</p></div><div className="rounded-2xl border border-[#ECE8E1] bg-white p-6"><h2 className="font-semibold">Signed-in account</h2><p className="mt-2 text-sm">{user?.full_name||"Workspace user"}</p><p className="text-sm text-[#89867E]">{user?.email||""}</p><p className="mt-1 text-xs text-[#A09B91]">{user?.role||""}</p></div><div className="rounded-2xl border border-[#F0DAD6] bg-white p-6"><h2 className="font-semibold">Sign out</h2><p className="mt-1 text-sm text-[#89867E]">End your current DesignReify session on this device.</p><button onClick={onLogout} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#B85D52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#A94F45]"><LogOut size={16}/>Log out</button></div></section>}
  </div>
 </div>;
}
