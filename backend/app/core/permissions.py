PERMISSION_GROUPS = {
    "dashboard": {
        "label": "Dashboard",
        "permissions": {
            "dashboard.view": "View dashboard",
        },
    },

    "clients": {
        "label": "Clients",
        "permissions": {
            "clients.view": "View clients",
            "clients.create": "Create clients",
            "clients.edit": "Edit clients",
            "clients.delete": "Delete clients",
        },
    },

    "projects": {
        "label": "Projects",
        "permissions": {
            "projects.view": "View projects",
            "projects.create": "Create projects",
            "projects.edit": "Edit projects",
            "projects.delete": "Delete projects",
        },
    },

    "accounts": {
        "label": "Accounts",
        "permissions": {
            "accounts.view": "View accounts",
            "accounts.create": "Create accounting entries",
            "accounts.edit": "Edit accounting entries",
            "accounts.correct": "Correct financial transactions",
            "accounts.delete": "Delete financial records",
        },
    },

    "billing": {
        "label": "Billing",
        "permissions": {
            "billing.view": "View bills",
            "billing.create": "Create bills",
            "billing.edit": "Edit bills",
            "billing.delete": "Delete bills",
        },
    },

    "reports": {
        "label": "Reports",
        "permissions": {
            "reports.view": "View reports",
            "reports.export": "Export reports",
        },
    },

    "users": {
        "label": "User Management",
        "permissions": {
            "users.view": "View users",
            "users.create": "Create users",
            "users.edit": "Edit users",
            "users.deactivate": "Deactivate users",
            "users.manage_permissions": "Manage permissions",
        },
    },

    "security": {
        "label": "Security",
        "permissions": {
            "security.view_audit_logs": "View audit history",
        },
    },
}


ALL_PERMISSIONS = {
    permission_key: permission_label
    for group in PERMISSION_GROUPS.values()
    for permission_key, permission_label in group["permissions"].items()
}
