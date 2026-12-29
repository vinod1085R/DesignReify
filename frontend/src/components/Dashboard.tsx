import { useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, BriefcaseBusiness, RefreshCw, Wallet, LayoutDashboard, FolderKanban, ReceiptText, Users, Settings, LogOut, Menu, X, ShieldCheck } from "lucide-react";
import { getDashboardOverview, getStoredUser, type DashboardOverview } from "../services/api";
import Accounts from "./Accounts";
import Billing from "./Billing";
import Projects from "./Projects";
import UserManagement from "./UserManagement";
import WorkerPermissions from "./WorkerPermissions";
const money=(v:number|string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(v||0));
const panel="rounded-2xl border border-[#EAE7E2] bg-white shadow-[0_5px_24px_rgba(40,35,25,.035)]";
function DashboardOverviewPage(){
 const [data,setData]=useState<DashboardOverview|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 async function load(){setLoading(true);try{setData(await getDashboardOverview());setError("");}catch(e){setError(e instanceof Error?e.message:"Unable to load dashboard.");}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 const s=data?.summary??{total_income:0,total_expense:0,net_balance:0},projects=data?.projects??[],rows=data?.recent_transactions??[],holders=data?.account_holders??[];
 const max=Math.max(1,...holders.map(h=>Math.max(Number(h.total_income),Number(h.total_expense))));
 const metrics=[["Total income",s.total_income,ArrowUpRight,"Cash received","text-emerald-700 bg-emerald-50"],["Total expenses",s.total_expense,ArrowDownRight,"Cash paid out","text-rose-700 bg-rose-50"],["Company cash balance",s.net_balance,Wallet,"Income less expenses","text-[#A56B32] bg-[#FBF2E8]"],["Client outstanding",data?.outstanding_total??0,Activity,"Against project contracts","text-indigo-700 bg-indigo-50"]] as const;
 return <main className="mx-auto max-w-[1800px] space-y-6 p-5 md:p-8">
 <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs font-semibold uppercase tracking-[.19em] text-[#B47A4B]">DESIGNREIFY · BUSINESS INTELLIGENCE</p><h1 className="text-3xl font-semibold tracking-tight text-[#292821]">Dashboard</h1><p className="mt-1 text-sm text-[#89877F]">A clear view of company finances and project performance.</p></div><button onClick={()=>void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#E6E1DA] bg-white px-4 py-2.5 text-sm font-medium text-[#514D45] shadow-sm hover:bg-[#FAF8F5] disabled:opacity-60"><RefreshCw size={15} className={loading?"animate-spin":""}/>Refresh data</button></header>
 {error&&<div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
 <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">{metrics.map(([label,value,Icon,note,tone])=><article key={label} className={panel+" p-5"}><div className="flex items-center justify-between"><p className="text-sm font-medium text-[#77746D]">{label}</p><span className={"rounded-xl p-2.5 "+tone}><Icon size={18}/></span></div><p className="mt-4 text-2xl font-semibold tracking-tight text-[#292821]">{money(value)}</p><p className="mt-1 text-xs text-[#A09D95]">{note}</p></article>)}</section>
 <section className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
 <article className={panel+" p-5 md:p-6"}><div className="flex items-center justify-between"><div><h2 className="font-semibold text-[#302E28]">Cash flow snapshot</h2><p className="mt-1 text-xs text-[#99958D]">Company-wide recorded transactions</p></div><Activity className="text-[#A56B32]" size={19}/></div>
 <div className="mt-7 space-y-5"><div><div className="mb-2 flex justify-between text-sm"><span className="text-[#77746D]">Income received</span><strong className="text-emerald-700">{money(s.total_income)}</strong></div><div className="h-3 overflow-hidden rounded-full bg-[#F1EFEA]"><div className="h-full rounded-full bg-[#3B9B78]" style={{width:Math.min(100,Number(s.total_income)/Math.max(1,Number(s.total_income),Number(s.total_expense))*100)+"%"}}/></div></div><div><div className="mb-2 flex justify-between text-sm"><span className="text-[#77746D]">Expenses paid</span><strong className="text-rose-600">{money(s.total_expense)}</strong></div><div className="h-3 overflow-hidden rounded-full bg-[#F1EFEA]"><div className="h-full rounded-full bg-[#D98278]" style={{width:Math.min(100,Number(s.total_expense)/Math.max(1,Number(s.total_income),Number(s.total_expense))*100)+"%"}}/></div></div></div>
 <div className="mt-7 grid grid-cols-2 gap-3"><div className="rounded-xl bg-[#F8F7F4] p-4"><p className="text-xs text-[#89867E]">Active projects</p><p className="mt-1 text-2xl font-semibold">{projects.filter(p=>!["Completed","Cancelled"].includes(p.status)).length}</p></div><div className="rounded-xl bg-[#F8F7F4] p-4"><p className="text-xs text-[#89867E]">Net project cash</p><p className="mt-1 text-xl font-semibold">{money(projects.reduce((n,p)=>n+Number(p.total_received||0)-Number(p.total_expenditure||0),0))}</p></div></div></article>
 <article className={panel+" p-5 md:p-6"}><h2 className="font-semibold text-[#302E28]">Account-wise performance</h2><p className="mt-1 text-xs text-[#99958D]">Dynamic proprietor / account holder summaries</p><div className="mt-5 space-y-4">{holders.map(h=><div key={h.id} className="border-b border-[#F0EEE9] pb-4 last:border-0 last:pb-0"><div className="mb-2 flex justify-between gap-2"><span className="text-sm font-semibold text-[#45423B]">{h.name}</span><strong className={"text-sm "+(Number(h.net_balance)>=0?"text-emerald-700":"text-rose-600")}>{money(h.net_balance)}</strong></div><div className="flex h-2 overflow-hidden rounded-full bg-[#F1EFEA]"><div className="bg-[#3B9B78]" style={{width:Number(h.total_income)/max*100+"%"}}/><div className="bg-[#D98278]" style={{width:Number(h.total_expense)/max*100+"%"}}/></div><div className="mt-2 flex justify-between text-[11px] text-[#96928A]"><span>In {money(h.total_income)}</span><span>Out {money(h.total_expense)}</span></div></div>)}{!holders.length&&<p className="rounded-xl bg-[#F8F7F4] p-5 text-center text-sm text-[#96928A]">Account holder summaries appear here as soon as holders and transactions are imported.</p>}</div></article>
 </section>
 <section className="grid gap-5 xl:grid-cols-2">
 <article className={panel+" overflow-hidden"}><div className="border-b border-[#F0EEE9] p-5"><h2 className="font-semibold text-[#302E28]">Recent transactions</h2><p className="mt-1 text-xs text-[#99958D]">Latest cash movements</p></div><div className="divide-y divide-[#F3F1ED]">{rows.map(t=><div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5"><div className="min-w-0"><p className="truncate text-sm font-medium text-[#45423B]">{t.category}</p><p className="mt-0.5 truncate text-xs text-[#99958D]">{t.transaction_date} · {t.description||t.transaction_type}</p></div><strong className={"shrink-0 text-sm "+(t.transaction_type==="income"?"text-emerald-700":"text-rose-600")}>{t.transaction_type==="income"?"+":"−"}{money(t.amount)}</strong></div>)}{!rows.length&&<p className="p-8 text-center text-sm text-[#99958D]">No cash transactions recorded yet. Imported verified records will appear here.</p>}</div></article>
 <article className={panel+" overflow-hidden"}><div className="flex items-center justify-between border-b border-[#F0EEE9] p-5"><div><h2 className="font-semibold text-[#302E28]">Project portfolio</h2><p className="mt-1 text-xs text-[#99958D]">Received, spent and client balance</p></div><BriefcaseBusiness size={18} className="text-[#A56B32]"/></div><div className="divide-y divide-[#F3F1ED]">{projects.map(p=><div key={p.id} className="px-5 py-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#45423B]">{p.name}</p><p className="mt-0.5 text-xs text-[#99958D]">{p.client_name||"Client not set"} · {p.status}</p></div><span className="shrink-0 text-sm font-semibold text-[#514D45]">{money(p.pending_from_client??0)} due</span></div><div className="mt-3 flex justify-between text-[11px] text-[#96928A]"><span>Received {money(p.total_received??0)}</span><span>Spent {money(p.total_expenditure??0)}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F0EEE9]"><div className="h-full rounded-full bg-[#B98557]" style={{width:Math.min(100,Number(p.budget)>0?Number(p.total_received??0)/Number(p.budget)*100:0)+"%"}}/></div></div>)}{!projects.length&&<p className="p-8 text-center text-sm text-[#99958D]">No projects have been imported or created yet.</p>}</div></article>
 </section></main>;
}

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
   {active==="dashboard"&&<DashboardOverviewPage/>}
   {active==="projects"&&<Projects/>}
   {active==="accounts"&&<Accounts/>}
   {active==="billing"&&<Billing/>}
   {active==="users"&&isAdmin&&<UserManagement/>}
   {active==="permissions"&&!isAdmin&&<WorkerPermissions/>}
   {active==="settings"&&<section className="mx-auto max-w-4xl space-y-5 p-5 md:p-8"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#B47A68]">Workspace preferences</p><h1 className="mt-2 text-3xl font-semibold">Settings</h1><p className="mt-1 text-sm text-[#89867E]">Account and session controls.</p></div><div className="rounded-2xl border border-[#ECE8E1] bg-white p-6"><h2 className="font-semibold">Signed-in account</h2><p className="mt-2 text-sm">{user?.full_name||"Workspace user"}</p><p className="text-sm text-[#89867E]">{user?.email||""}</p><p className="mt-1 text-xs text-[#A09B91]">{user?.role||""}</p></div><div className="rounded-2xl border border-[#F0DAD6] bg-white p-6"><h2 className="font-semibold">Sign out</h2><p className="mt-1 text-sm text-[#89867E]">End your current DesignReify session on this device.</p><button onClick={onLogout} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#B85D52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#A94F45]"><LogOut size={16}/>Log out</button></div></section>}
  </div>
 </div>;
}
