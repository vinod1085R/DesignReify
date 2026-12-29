import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Eye, FolderKanban, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import {
  createProject, deleteProject, getProjectProprietors, getProjects, updateProject,
  type ProjectPayload, type ProjectProprietor, type ProjectRecord, type ProjectType,
} from "../services/api";

const types: ProjectType[] = ["Apartment","Villa","Independent House","Plot","Office","Commercial"];
const statuses = ["Planning","Quoted","In Progress","On Hold","Completed","Cancelled"] as const;
const field = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const money = (v: string | number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(v||0));
const blank: ProjectPayload = { name:"", project_type:"Apartment", client_name:"", client_phone:"", client_address:"", budget:0, status:"Planning", proprietor_ids:[] };

export default function Projects() {
  const [rows,setRows]=useState<ProjectRecord[]>([]);
  const [proprietors,setProprietors]=useState<ProjectProprietor[]>([]);
  const [search,setSearch]=useState("");
  const [manager,setManager]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [show,setShow]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [form,setForm]=useState<ProjectPayload>(blank);
  const [detail,setDetail]=useState<ProjectRecord|null>(null);

  const load=useCallback(async()=>{
    setLoading(true); setError("");
    try { const [p,u]=await Promise.all([getProjects(search,"","",manager),getProjectProprietors()]); setRows(p);setProprietors(u); }
    catch(e){setError(e instanceof Error?e.message:"Unable to load projects.");}
    finally{setLoading(false);}
  },[search,manager]);
  useEffect(()=>{const t=window.setTimeout(()=>void load(),250);return()=>window.clearTimeout(t);},[load]);

  function openNew(){setEditing(null);setForm({...blank,proprietor_ids:[]});setShow(true);setError("");}
  function openEdit(p:ProjectRecord){setEditing(p.id);setForm({
    name:p.name,project_type:p.project_type,client_name:p.client_name||"",client_phone:p.client_phone||"",
    client_address:p.client_address||"",budget:Number(p.budget),status:p.status,proprietor_ids:p.proprietor_ids||[]
  });setShow(true);setError("");}
  function toggleManager(id:string){setForm(f=>({...f,proprietor_ids:f.proprietor_ids.includes(id)?f.proprietor_ids.filter(x=>x!==id):[...f.proprietor_ids,id]}));}
  async function submit(e:FormEvent){e.preventDefault();if(!form.proprietor_ids.length){setError("Assign at least one proprietor to this project.");return;}
    setSaving(true);setError("");try{
      const payload={...form,name:form.name.trim(),client_name:form.client_name?.trim()||null,client_phone:form.client_phone?.trim()||null,client_address:form.client_address?.trim()||null,budget:Number(form.budget)};
      if(editing) await updateProject(editing,payload); else await createProject(payload);
      setShow(false);await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to save project.");}finally{setSaving(false);}
  }
  async function remove(p:ProjectRecord){if(!confirm(`Delete project "${p.name}"?`))return;try{await deleteProject(p.id);await load();}catch(e){setError(e instanceof Error?e.message:"Unable to delete project.");}}

  return <main className="mx-auto max-w-[1600px] space-y-6 p-5 md:p-8">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-500">DesignReify workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Projects</h1><p className="mt-1 text-sm text-slate-500">Manage projects, assigned proprietors and financial performance.</p></div>
      <button onClick={openNew} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-orange-600"><Plus size={17}/> New project</button>
    </header>
    {error&&<div className="flex items-center justify-between rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}<button onClick={()=>setError("")}><X size={16}/></button></div>}
    <section className="grid gap-4 sm:grid-cols-3">
      {[["Projects",rows.length],["Contract value",money(rows.reduce((s,p)=>s+Number(p.budget),0))],["Received",money(rows.reduce((s,p)=>s+Number(p.total_received||0),0))]].map(([label,value])=><article key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p></article>)}
    </section>
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row">
      <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input className={`${field} pl-10`} placeholder="Search project or client..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
      <select className={`${field} md:max-w-xs`} value={manager} onChange={e=>setManager(e.target.value)}><option value="">All Proprietors</option>{proprietors.map(p=><option key={p.id} value={p.id}>{p.full_name}</option>)}</select>
      <button onClick={()=>void load()} className="rounded-xl border border-slate-200 px-4 py-3 text-slate-600 hover:bg-slate-50"><RefreshCw size={17}/></button>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Project Directory</h2><p className="mt-1 text-xs text-slate-500">Contract and actual ledger totals</p></div><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">{rows.length} projects</span></div>
      {loading?<p className="p-10 text-center text-sm text-slate-500">Loading projects…</p>:!rows.length?<div className="p-12 text-center"><FolderKanban className="mx-auto mb-3 text-slate-300" size={32}/><p className="font-medium text-slate-700">No projects found</p><p className="mt-1 text-sm text-slate-500">Create a project and assign its proprietor managers.</p></div>:
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr>{["Project","Client Name","Contract","Received","Spent","Balance","Actions"].map(x=><th className="px-5 py-4 font-semibold" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(p=><tr key={p.id} className="border-t border-slate-100 transition hover:bg-orange-50/30">
        <td className="px-5 py-4"><p className="font-semibold text-slate-900">{p.name}</p><p className="mt-1 text-xs text-slate-500">{p.project_type}</p></td>
        <td className="px-5 py-4 text-slate-600">{p.client_name||"—"}</td><td className="px-5 py-4 font-medium">{money(p.budget)}</td><td className="px-5 py-4 text-emerald-700">{money(p.total_received)}</td><td className="px-5 py-4 text-rose-600">{money(p.total_expenditure)}</td><td className="px-5 py-4 font-semibold">{money(p.project_cash_balance)}</td>
        <td className="px-5 py-4"><div className="flex gap-2"><button title="View financial breakdown" onClick={()=>setDetail(p)} className="rounded-lg border p-2 hover:border-orange-300 hover:text-orange-600"><Eye size={15}/></button><button title="Edit" onClick={()=>openEdit(p)} className="rounded-lg border p-2 hover:border-orange-300 hover:text-orange-600"><Pencil size={15}/></button><button title="Delete" onClick={()=>void remove(p)} className="rounded-lg border p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={15}/></button></div></td>
      </tr>)}</tbody></table></div>}
    </section>
    {detail&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between"><div><h2 className="text-xl font-semibold">{detail.name}</h2><p className="text-sm text-slate-500">{detail.client_name||"No client"} · Financial breakdown</p></div><button onClick={()=>setDetail(null)}><X/></button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">{[["Contract",detail.budget],["Received",detail.total_received],["Spent",detail.total_expenditure],["Balance",detail.project_cash_balance],["Pending",detail.pending_from_client]].map(([k,v])=><div key={String(k)} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 font-semibold">{money(v||0)}</p></div>)}</div>
      <h3 className="mb-3 mt-6 font-semibold">Proprietor-wise project accounts</h3><div className="space-y-2">{(detail.proprietor_financials||[]).map(x=><div key={x.user_id} className="grid grid-cols-4 gap-2 rounded-xl border p-3 text-sm"><b className="col-span-4 sm:col-span-1">{x.name}</b><span>Received: {money(x.received)}</span><span>Spent: {money(x.spent)}</span><b>Balance: {money(x.balance)}</b></div>)}</div>
      <div className="mt-5"><p className="mb-2 text-sm font-semibold">Project managers</p><div className="flex flex-wrap gap-2">{detail.proprietors.map(p=><span key={p.id} className="rounded-full bg-orange-50 px-3 py-1 text-xs text-orange-700">{p.full_name}</span>)}</div></div>
    </div></div>}
    {show&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submit} className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold">{editing?"Edit project":"Create project"}</h2><p className="mt-1 text-sm text-slate-500">Assign one or more registered proprietors.</p></div><button type="button" onClick={()=>setShow(false)}><X/></button></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Project name *<input required minLength={2} className={`${field} mt-2`} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label className="text-sm font-medium">Project type *<select className={`${field} mt-2`} value={form.project_type} onChange={e=>setForm({...form,project_type:e.target.value as ProjectType})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
      <label className="text-sm font-medium">Client name<input className={`${field} mt-2`} value={form.client_name||""} onChange={e=>setForm({...form,client_name:e.target.value})}/></label><label className="text-sm font-medium">Client phone<input className={`${field} mt-2`} value={form.client_phone||""} onChange={e=>setForm({...form,client_phone:e.target.value})}/></label>
      <label className="text-sm font-medium">Contract amount (₹)<input type="number" min="0" step="0.01" className={`${field} mt-2`} value={form.budget} onChange={e=>setForm({...form,budget:Number(e.target.value)})}/></label><label className="text-sm font-medium">Project status<select className={`${field} mt-2`} value={form.status} onChange={e=>setForm({...form,status:e.target.value as ProjectPayload["status"]})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label></div>
      <label className="block text-sm font-medium">Client address (optional)<textarea rows={2} className={`${field} mt-2`} value={form.client_address||""} onChange={e=>setForm({...form,client_address:e.target.value})}/></label>
      <div className="rounded-xl border border-slate-200 p-4"><p className="mb-3 text-sm font-semibold">Project proprietors *</p><div className="grid gap-2 sm:grid-cols-2">{proprietors.map(p=><label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${form.proprietor_ids.includes(p.id)?"border-orange-400 bg-orange-50":"border-slate-200 hover:bg-slate-50"}`}><input type="checkbox" checked={form.proprietor_ids.includes(p.id)} onChange={()=>toggleManager(p.id)} className="accent-orange-500"/><span><b className="block">{p.full_name}</b><small className="text-slate-500">{p.email}</small></span></label>)}</div>{!proprietors.length&&<p className="text-sm text-amber-700">No active verified proprietors are available.</p>}</div>
      <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={()=>setShow(false)} className="rounded-xl border px-4 py-3 text-sm">Cancel</button><button disabled={saving} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50">{saving?"Saving…":editing?"Save changes":"Create project"}</button></div>
    </form></div>}
  </main>;
}
