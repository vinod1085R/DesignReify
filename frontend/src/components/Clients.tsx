import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Users,
  X,
  RefreshCw,
} from "lucide-react";

import {
  getClients,
  createClient,
  updateClient,
  deleteClient,
  type ClientRecord,
  type ClientPayload,
} from "../services/api";

const emptyForm: ClientPayload = {
  name: "",
  phone: "",
  email: "",
  address: "",
  client_type: "Individual",
  notes: "",
};

export default function Clients() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ClientPayload>(emptyForm);

  const loadClients = useCallback(async (query = "") => {
    setLoading(true);
    setError("");

    try {
      const data = await getClients(query);
      setClients(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load clients."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadClients(search);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search, loadClients]);

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEditForm(client: ClientRecord) {
    setEditingId(client.id);

    setForm({
      name: client.name,
      phone: client.phone ?? "",
      email: client.email ?? "",
      address: client.address ?? "",
      client_type: client.client_type,
      notes: client.notes ?? "",
    });

    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload: ClientPayload = {
      name: form.name.trim(),
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      address: form.address?.trim() || null,
      client_type: form.client_type,
      notes: form.notes?.trim() || null,
    };

    try {
      if (editingId) {
        await updateClient(editingId, payload);
      } else {
        await createClient(payload);
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      await loadClients(search);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save client."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(client: ClientRecord) {
    if (!window.confirm(`Delete client "${client.name}"?`)) {
      return;
    }

    setError("");

    try {
      await deleteClient(client.id);
      await loadClients(search);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete client."
      );
    }
  }

  return (
    <div className="max-w-[1800px] mx-auto">

      {/* HEADER */}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div>
          <h1 className="text-2xl font-semibold text-[#292929]">
            Clients
          </h1>
          <p className="text-sm text-[#999999] mt-1">
            Manage your client relationships and contact details.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="flex items-center justify-center gap-2 bg-[#F77F73] hover:bg-[#eb7166] text-white px-5 py-3 rounded-xl text-sm font-medium transition"
        >
          <Plus size={18} />
          Add Client
        </button>
      </div>

      {/* SUMMARY */}

      <div className="bg-white border border-[#E9E8E5] rounded-2xl p-5 mb-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-[#FFF0ED] flex items-center justify-center">
          <Users className="text-[#F77F73]" size={23} />
        </div>

        <div>
          <p className="text-sm text-[#999999]">Total clients</p>
          <p className="text-2xl font-semibold text-[#292929]">
            {clients.length}
          </p>
        </div>
      </div>

      {/* SEARCH */}

      <div className="bg-white border border-[#E9E8E5] rounded-2xl p-4 mb-5">
        <div className="relative">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#999999]"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client name, phone or email..."
            className="w-full bg-[#F7F6F3] border border-[#E9E8E5] rounded-xl pl-11 pr-4 py-3 text-sm outline-none focus:border-[#F77F73]"
          />
        </div>
      </div>

      {/* ERRORS */}

      {error && (
        <div className="mb-5 p-4 rounded-xl bg-red-50 text-red-600 text-sm flex justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError("")}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* CLIENT TABLE */}

      <div className="bg-white border border-[#E9E8E5] rounded-2xl overflow-hidden">

        <div className="flex items-center justify-between p-5 border-b border-[#E9E8E5]">
          <h2 className="font-semibold text-[#292929]">
            Client Directory
          </h2>

          <button
            onClick={() => void loadClients(search)}
            className="text-[#777777] hover:text-[#F77F73]"
            title="Refresh"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#999999]">
            Loading clients...
          </div>
        ) : clients.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={35} className="mx-auto text-[#CCCCCC] mb-3" />
            <p className="font-medium text-[#555555]">
              No clients found
            </p>
            <p className="text-sm text-[#999999] mt-1">
              Add your first client to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F7F6F3] text-xs text-[#888888]">
                <tr>
                  <th className="px-5 py-4 font-medium">CLIENT</th>
                  <th className="px-5 py-4 font-medium">PHONE</th>
                  <th className="px-5 py-4 font-medium">EMAIL</th>
                  <th className="px-5 py-4 font-medium">TYPE</th>
                  <th className="px-5 py-4 font-medium text-right">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {clients.map((client) => (
                  <tr
                    key={client.id}
                    className="border-t border-[#F0EFEC] hover:bg-[#FAF9F7]"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-sm text-[#292929]">
                        {client.name}
                      </p>
                      <p className="text-xs text-[#999999] mt-1">
                        {client.address || "No address"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#666666]">
                      {client.phone || "—"}
                    </td>

                    <td className="px-5 py-4 text-sm text-[#666666]">
                      {client.email || "—"}
                    </td>

                    <td className="px-5 py-4">
                      <span className="px-3 py-1 rounded-full bg-[#FFF0ED] text-[#D96F64] text-xs">
                        {client.client_type}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-3">
                        <button
                          onClick={() => openEditForm(client)}
                          className="text-[#777777] hover:text-[#F77F73]"
                          title="Edit client"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => void handleDelete(client)}
                          className="text-[#999999] hover:text-red-500"
                          title="Delete client"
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

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">

            <div className="flex justify-between items-center p-6 border-b border-[#E9E8E5]">
              <div>
                <h2 className="text-lg font-semibold text-[#292929]">
                  {editingId ? "Edit Client" : "Add New Client"}
                </h2>
                <p className="text-xs text-[#999999] mt-1">
                  Enter the client's information.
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
                  Client Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={180}
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                  placeholder="Enter client name"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Phone
                  </label>
                  <input
                    maxLength={30}
                    value={form.phone ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                    placeholder="Phone number"
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2 text-[#555555]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                    placeholder="Email address"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Client Type
                </label>
                <select
                  value={form.client_type}
                  onChange={(e) =>
                    setForm({ ...form, client_type: e.target.value })
                  }
                  className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                >
                  <option>Individual</option>
                  <option>Apartment</option>
                  <option>Villa</option>
                  <option>Commercial</option>
                  <option>Corporate</option>
                  <option>Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Address
                </label>
                <textarea
                  maxLength={2000}
                  rows={2}
                  value={form.address ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                  placeholder="Client address"
                />
              </div>

              <div>
                <label className="block text-sm mb-2 text-[#555555]">
                  Notes
                </label>
                <textarea
                  maxLength={5000}
                  rows={3}
                  value={form.notes ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  className="w-full border border-[#E9E8E5] rounded-xl p-3 text-sm outline-none focus:border-[#F77F73]"
                  placeholder="Additional information"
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
                      ? "Update Client"
                      : "Save Client"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
}
