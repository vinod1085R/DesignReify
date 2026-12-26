import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  RefreshCw,
  LockKeyhole,
} from "lucide-react";

import {
  getMyPermissionRequests,
  submitPermissionRequest,
  type PermissionRequestItem,
} from "../services/api";

const AVAILABLE_PERMISSIONS = [
  {
    module: "Dashboard",
    permissions: [
      { key: "dashboard.view", label: "View Dashboard" },
    ],
  },
  {
    module: "Clients",
    permissions: [
      { key: "clients.view", label: "View Clients" },
      { key: "clients.create", label: "Create Clients" },
      { key: "clients.edit", label: "Edit Clients" },
      { key: "clients.delete", label: "Delete Clients" },
    ],
  },
  {
    module: "Projects",
    permissions: [
      { key: "projects.view", label: "View Projects" },
      { key: "projects.create", label: "Create Projects" },
      { key: "projects.edit", label: "Edit Projects" },
      { key: "projects.delete", label: "Delete Projects" },
    ],
  },
  {
    module: "Accounts",
    permissions: [
      { key: "accounts.view", label: "View Accounts" },
      { key: "accounts.create", label: "Create Accounts" },
      { key: "accounts.correct", label: "Correct Accounts" },
      { key: "accounts.delete", label: "Delete Accounts" },
    ],
  },
  {
    module: "Billing",
    permissions: [
      { key: "billing.view", label: "View Billing" },
      { key: "billing.create", label: "Create Bills" },
      { key: "billing.edit", label: "Edit Bills" },
      { key: "billing.delete", label: "Delete Bills" },
    ],
  },
  {
    module: "Reports",
    permissions: [
      { key: "reports.view", label: "View Reports" },
      { key: "reports.export", label: "Export Reports" },
    ],
  },
  {
    module: "User Management",
    permissions: [
      { key: "users.view", label: "View Users" },
      { key: "users.create", label: "Create Users" },
      { key: "users.edit", label: "Edit Users" },
      { key: "users.deactivate", label: "Deactivate Users" },
      { key: "users.manage_permissions", label: "Manage Permissions" },
    ],
  },
  {
    module: "Security",
    permissions: [
      { key: "security.view_audit_logs", label: "View Audit Logs" },
    ],
  },
];

export default function WorkerPermissions() {
  const [requests, setRequests] = useState<PermissionRequestItem[]>([]);
  const [selectedPermission, setSelectedPermission] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getMyPermissionRequests();
      setRequests(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load permission requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const submitRequest = async () => {
    if (!selectedPermission) {
      setError("Please select a permission.");
      return;
    }

    if (reason.trim().length < 10) {
      setError("Please provide a reason of at least 10 characters.");
      return;
    }

    const existing = requests.find(
      (request) =>
        request.permission_key === selectedPermission &&
        request.status === "PENDING"
    );

    if (existing) {
      setError("You already have a pending request for this permission.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await submitPermissionRequest(selectedPermission, reason.trim());

      setSelectedPermission("");
      setReason("");
      setSuccess("Permission request submitted successfully.");

      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit your request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "APPROVED":
        return "bg-green-50 text-green-700";
      case "REJECTED":
        return "bg-red-50 text-red-700";
      default:
        return "bg-amber-50 text-amber-700";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "APPROVED":
        return <CheckCircle2 size={15} />;
      case "REJECTED":
        return <XCircle size={15} />;
      default:
        return <Clock size={15} />;
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-7 lg:p-8">
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#fff0ed] p-3 text-[#F77F73]">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-semibold text-[#292929]">
              Access Requests
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Request access to the modules and features you need.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="rounded-2xl border border-[#E9E8E5] bg-white p-6">
          <div className="mb-5 flex items-center gap-2">
            <LockKeyhole className="text-[#F77F73]" size={20} />
            <h2 className="text-lg font-semibold text-[#292929]">
              Request New Access
            </h2>
          </div>

          <label className="mb-2 block text-sm font-medium text-gray-700">
            Select Permission
          </label>

          <select
            value={selectedPermission}
            onChange={(e) => setSelectedPermission(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#F77F73]"
          >
            <option value="">Choose a permission</option>

            {AVAILABLE_PERMISSIONS.map((group) => (
              <optgroup key={group.module} label={group.module}>
                {group.permissions.map((permission) => (
                  <option key={permission.key} value={permission.key}>
                    {permission.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <label className="mb-2 mt-5 block text-sm font-medium text-gray-700">
            Reason for requesting access
          </label>

          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={5}
            maxLength={1000}
            placeholder="Explain why you need this permission..."
            className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#F77F73]"
          />

          <div className="mt-1 text-right text-xs text-gray-400">
            {reason.length}/1000
          </div>

          <button
            onClick={submitRequest}
            disabled={submitting}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F77F73] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#ed7065] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send size={16} />
            {submitting ? "Submitting..." : "Submit Access Request"}
          </button>
        </section>

        <section className="rounded-2xl border border-[#E9E8E5] bg-white p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#292929]">
                My Requests
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Track your permission request status.
              </p>
            </div>

            <button
              onClick={() => void loadRequests()}
              disabled={loading}
              className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50"
              title="Refresh requests"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-gray-500">
              Loading requests...
            </p>
          ) : requests.length === 0 ? (
            <div className="py-12 text-center">
              <ShieldCheck
                size={35}
                className="mx-auto mb-3 text-gray-300"
              />
              <p className="text-sm font-medium text-gray-600">
                No permission requests yet.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Your submitted requests will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => (
                <div
                  key={request.id}
                  className="rounded-xl border border-gray-100 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#292929]">
                        {request.permission_label}
                      </p>
                      <p className="mt-1 text-xs text-gray-400">
                        {new Date(request.created_at).toLocaleString()}
                      </p>
                    </div>

                    <span
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${getStatusStyle(request.status)}`}
                    >
                      {getStatusIcon(request.status)}
                      {request.status}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-gray-600">
                    {request.reason}
                  </p>

                  {request.review_note && (
                    <p className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
                      Reviewer note: {request.review_note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}