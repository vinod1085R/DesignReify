import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  FolderKanban,
  X,
  RefreshCw,
  MapPin,
  CalendarDays,
  IndianRupee,
  BriefcaseBusiness,
} from "lucide-react";

import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  getTransactions,
  getBillingDocuments,
  getAccountHolders,
  type ProjectRecord,
  type ProjectPayload,
  type ProjectType,
  type ProjectStatus,
  type TransactionRecord,
  type BillingDocumentRecord,
  type AccountHolderRecord,
} from "../services/api";

const projectTypes: ProjectType[] = [
  "Apartment",
  "Villa",
  "Independent House",
  "Plot",
  "Office",
  "Commercial",
];

const projectStatuses: ProjectStatus[] = [
  "Planning",
  "Quoted",
  "In Progress",
  "On Hold",
  "Completed",
  "Cancelled",
];

const emptyForm: ProjectPayload = {
  client_name: "",
  client_phone: "",
  client_email: "",
  client_address: "",
  name: "",
  project_type: "Apartment",
  location: "",
  budget: 0,
  start_date: null,
  deadline: null,
  status: "Planning",
  progress: 0,
  description: "",
};

const inputClass =
  "w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73] bg-white";

const statusStyles: Record<ProjectStatus, string> = {
  Planning: "bg-blue-50 text-blue-600",
  Quoted: "bg-purple-50 text-purple-600",
  "In Progress": "bg-orange-50 text-orange-600",
  "On Hold": "bg-yellow-50 text-yellow-700",
  Completed: "bg-green-50 text-green-600",
  Cancelled: "bg-red-50 text-red-600",
};

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export default function Projects() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectPayload>(emptyForm);
  const [detailProject, setDetailProject] = useState<ProjectRecord | null>(null);
  const [detailTransactions, setDetailTransactions] = useState<TransactionRecord[]>([]);
  const [detailInvoices, setDetailInvoices] = useState<BillingDocumentRecord[]>([]);
  const [detailHolders, setDetailHolders] = useState<AccountHolderRecord[]>([]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getProjects(search, statusFilter, typeFilter);
      setProjects(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load projects."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter]);


  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProjects();
    }, 300);

    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  async function openDetails(project: ProjectRecord) {
    setDetailProject(project);
    try {
      const [transactions, invoices, holders] = await Promise.all([getTransactions({ project_id: project.id }).catch(() => []), getBillingDocuments().catch(() => []), getAccountHolders().catch(() => [])]);
      setDetailTransactions(transactions);
      setDetailInvoices(invoices.filter((item) => item.project_id === project.id));
      setDetailHolders(holders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load project history.");
    }
  }

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(project: ProjectRecord) {
    setEditingId(project.id);

    setForm({
      client_name: project.client_name ?? "",
      client_phone: project.client_phone ?? "",
      client_email: project.client_email ?? "",
      client_address: project.client_address ?? "",
      name: project.name,
      project_type: project.project_type,
      location: project.location ?? "",
      budget: Number(project.budget),
      start_date: project.start_date,
      deadline: project.deadline,
      status: project.status,
      progress: project.progress,
      description: project.description ?? "",
    });

    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setError("");

    const payload: ProjectPayload = {
      ...form,
      name: form.name.trim(),
      location: form.location?.trim() || null,
      client_name: form.client_name?.trim() || null,
      client_phone: form.client_phone?.trim() || null,
      client_email: form.client_email?.trim() || null,
      client_address: form.client_address?.trim() || null,
      description: form.description?.trim() || null,
      budget: Number(form.budget),
      start_date: form.start_date || null,
      deadline: form.deadline || null,
    };

    try {
      if (editingId) {
        await updateProject(editingId, payload);
      } else {
        await createProject(payload);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadProjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save project."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(project: ProjectRecord) {
    if (!window.confirm(`Delete project "${project.name}"?`)) {
      return;
    }

    setError("");

    try {
      await deleteProject(project.id);
      await loadProjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete project."
      );
    }
  }

  const totalBudget = projects.reduce(
    (sum, project) => sum + Number(project.budget),
    0
  );

  const activeCount = projects.filter(
    (project) => project.status === "In Progress"
  ).length;

  const completedCount = projects.filter(
    (project) => project.status === "Completed"
  ).length;

  return (
    <div className="max-w-[1800px] mx-auto">

      {/* HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-[#292929]">
            Projects
          </h1>
          <p className="text-sm text-[#999999] mt-1">
            Manage your interior design projects and timelines.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 bg-[#F77F73] hover:bg-[#eb7166] text-white px-5 py-3 rounded-xl text-sm font-medium transition"
        >
          <Plus size={18} />
          Add Project
        </button>
      </div>

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">

        <div className="bg-white border border-[#E9E8E5] rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#FFF0ED] flex items-center justify-center">
              <FolderKanban className="text-[#F77F73]" size={21} />
            </div>
            <div>
              <p className="text-sm text-[#999999]">Total Projects</p>
              <p className="text-2xl font-semibold text-[#292929]">
                {projects.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E9E8E5] rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-orange-50 flex items-center justify-center">
              <BriefcaseBusiness className="text-orange-500" size={21} />
            </div>
            <div>
              <p className="text-sm text-[#999999]">In Progress</p>
              <p className="text-2xl font-semibold text-[#292929]">
                {activeCount}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E9E8E5] rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center">
              <IndianRupee className="text-green-600" size={21} />
            </div>
            <div>
              <p className="text-sm text-[#999999]">Total Project Budget</p>
              <p className="text-xl font-semibold text-[#292929]">
                {formatCurrency(totalBudget)}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#999999] mt-3">
            {completedCount} completed projects
          </p>
        </div>

      </div>

      {/* SEARCH AND FILTERS */}

      <div className="bg-white border border-[#E9E8E5] rounded-2xl p-4 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

          <div className="relative">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#999999]"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className={`${inputClass} pl-11`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputClass}
          >
            <option value="">All statuses</option>
            {projectStatuses.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={inputClass}
          >
            <option value="">All project types</option>
            {projectTypes.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>

        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="mb-5 p-4 rounded-xl bg-red-50 text-red-600 text-sm flex justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* PROJECT TABLE */}

      <div className="bg-white border border-[#E9E8E5] rounded-2xl overflow-hidden">

        <div className="flex items-center justify-between p-5 border-b border-[#E9E8E5]">
          <div>
            <h2 className="font-semibold text-[#292929]">
              Project Directory
            </h2>
            <p className="text-xs text-[#999999] mt-1">
              Your saved business projects
            </p>
          </div>

          <button
            onClick={() => void loadProjects()}
            className="text-[#777777] hover:text-[#F77F73]"
            title="Refresh"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#999999]">
            Loading projects...
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center">
            <FolderKanban size={35} className="mx-auto text-[#CCCCCC] mb-3" />
            <p className="font-medium text-[#555555]">
              No projects found
            </p>
            <p className="text-sm text-[#999999] mt-1">
              Add your first project to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">

              <thead className="bg-[#F7F6F3] text-xs text-[#888888]">
                <tr>
                  <th className="px-5 py-4 font-medium">PROJECT</th>
                  <th className="px-5 py-4 font-medium">CLIENT</th>
                  <th className="px-5 py-4 font-medium">CONTRACT</th>
                  <th className="px-5 py-4 font-medium">RECEIVED</th>
                  <th className="px-5 py-4 font-medium">SPENT</th>
                  <th className="px-5 py-4 font-medium">PENDING</th>
                  <th className="px-5 py-4 font-medium">TIMELINE</th>
                  <th className="px-5 py-4 font-medium">STATUS</th>
                  <th className="px-5 py-4 font-medium">PROGRESS</th>
                  <th className="px-5 py-4 font-medium text-right">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {projects.map((project) => (
                  <tr
                    key={project.id}
                    className="border-t border-[#F0EFEC] hover:bg-[#FAF9F7]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-sm text-[#292929]">
                        {project.name}
                      </p>
                      <p className="text-xs text-[#999999] mt-1">
                        {project.project_type}
                      </p>
                      {project.location && (
                        <p className="text-xs text-[#999999] mt-1 flex items-center gap-1">
                          <MapPin size={12} />
                          {project.location}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-sm text-[#666666]">
                      {project.client_name || "—"}
                    </td>

                    <td className="px-5 py-4 text-sm font-medium text-[#292929]">
                      {formatCurrency(project.budget)}
                    </td>

                    <td className="px-5 py-4 text-xs text-[#666666]">
                      <div className="flex items-center gap-1">
                        <CalendarDays size={13} />
                        {project.start_date || "Not set"}
                      </div>
                      <p className="mt-1 text-[#999999]">
                        Due: {project.deadline || "Not set"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs ${statusStyles[project.status]}`}>
                        {project.status}
                      </span>
                    </td>

                    <td className="px-5 py-4 min-w-[130px]">
                      <p className="text-xs text-[#666666] mb-2">
                        {project.progress}%
                      </p>
                      <div className="w-full h-2 bg-[#F0EFEC] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#F77F73] rounded-full"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-3">
                        <button
                          onClick={() => void openDetails(project)}
                          className="text-[#777777] hover:text-[#F77F73]"
                          title="View financial details"
                        >
                          <Eye size={17} />
                        </button>
                        <button
                          onClick={() => openEditForm(project)}
                          className="text-[#777777] hover:text-[#F77F73]"
                          title="Edit project"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => void handleDelete(project)}
                          className="text-[#999999] hover:text-red-500"
                          title="Delete project"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}
      </div>

      {detailProject && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl p-6">
            <div className="flex items-start justify-between mb-5"><div><h2 className="text-xl font-semibold">{detailProject.name}</h2><p className="text-sm text-[#999] mt-1">{detailProject.client_name || "No client"} · Project financial details</p></div><button onClick={()=>setDetailProject(null)}><X size={20}/></button></div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">{[["Contract",detailProject.budget],["Received",detailProject.total_received??0],["Expenditure",detailProject.total_expenditure??0],["Pending",detailProject.pending_from_client??detailProject.budget],["Project Cash",detailProject.project_cash_balance??0]].map(([label,value])=><div key={String(label)} className="rounded-xl bg-[#F7F6F3] p-4"><p className="text-xs text-[#888]">{label}</p><p className="mt-1 font-semibold">{formatCurrency(value as string|number)}</p></div>)}</div>
            <h3 className="font-semibold mb-3">Payment & expense history</h3><div className="overflow-x-auto mb-6"><table className="w-full text-sm text-left"><thead className="bg-[#F7F6F3] text-xs"><tr>{["Date","Type","Category","Amount","Account Holder"].map(x=><th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody>{detailTransactions.map(t=><tr key={t.id} className="border-t"><td className="p-3">{t.transaction_date}</td><td className="p-3 capitalize">{t.transaction_type}</td><td className="p-3">{t.category}</td><td className="p-3">{formatCurrency(t.amount)}</td><td className="p-3">{detailHolders.find((holder) => holder.id === t.account_holder_id)?.name || "—"}</td></tr>)}{!detailTransactions.length&&<tr><td colSpan={5} className="p-5 text-center text-[#999]">No linked financial entries.</td></tr>}</tbody></table></div>
            <h3 className="font-semibold mb-3">Related billing documents</h3><div className="space-y-2">{detailInvoices.map(d=><div key={d.id} className="flex justify-between rounded-xl border p-3 text-sm"><span>{d.document_number} · {d.document_type.replaceAll("_"," ")}</span><span className="font-medium">{formatCurrency(d.total_amount)}</span></div>)}{!detailInvoices.length&&<p className="text-sm text-[#999]">No related invoices or quotations.</p>}</div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">

            <div className="flex justify-between items-center p-6 border-b border-[#E9E8E5]">
              <div>
                <h2 className="text-lg font-semibold text-[#292929]">
                  {editingId ? "Edit Project" : "Create New Project"}
                </h2>
                <p className="text-xs text-[#999999] mt-1">
                  Enter project and client details.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                className="text-[#999999] hover:text-[#292929]"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Project Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={180}
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className={inputClass}
                  placeholder="e.g. 3 BHK Apartment Interior"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Client Name
                  </label>
                  <input value={form.client_name ?? ""} onChange={(e) => setForm({ ...form, client_name: e.target.value })} className={inputClass} placeholder="Client / company name" />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Project Type *
                  </label>
                  <select
                    value={form.project_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        project_type: e.target.value as ProjectType,
                      })
                    }
                    className={inputClass}
                  >
                    {projectTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input value={form.client_phone ?? ""} onChange={(e) => setForm({ ...form, client_phone: e.target.value })} className={inputClass} placeholder="Client phone" />
                <input type="email" value={form.client_email ?? ""} onChange={(e) => setForm({ ...form, client_email: e.target.value })} className={inputClass} placeholder="Client email" />
              </div>
              <textarea rows={2} value={form.client_address ?? ""} onChange={(e) => setForm({ ...form, client_address: e.target.value })} className={inputClass} placeholder="Client address (optional)" />

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Site Location
                </label>
                <textarea
                  rows={2}
                  maxLength={3000}
                  value={form.location ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Project site address"
                />
              </div>

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Estimated Budget (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={form.budget}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      budget: Number(e.target.value),
                    })
                  }
                  className={inputClass}
                  placeholder="Enter estimated budget"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.start_date ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, start_date: e.target.value || null })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={form.deadline ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, deadline: e.target.value || null })
                    }
                    className={inputClass}
                  />
                </div>

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Project Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className={inputClass}
                  >
                    {projectStatuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Progress ({form.progress}%)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={form.progress}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        progress: Number(e.target.value),
                      })
                    }
                    className="w-full mt-3 accent-[#F77F73]"
                  />
                </div>

              </div>

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Project Description / Scope
                </label>
                <textarea
                  rows={3}
                  maxLength={10000}
                  value={form.description ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className={inputClass}
                  placeholder="Describe the project requirements and scope..."
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-5 py-3 rounded-xl border border-[#E9E8E5] text-sm"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-xl bg-[#F77F73] hover:bg-[#eb7166] text-white text-sm disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Project"
                      : "Create Project"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
