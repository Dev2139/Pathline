export type AdminScope = "super-admin" | "admin";

export type NavItem = { key: string; label: string; icon: string; badge?: number; perm?: string };
export type NavGroupDef = { label: string; items: NavItem[] };

export function buildSuperNav(counts?: {approvals?:number; complaints?:number; overdue?:number; pendingReports?:number; pendingSettlements?:number}): NavGroupDef[] {
  return [
    { label: "Overview", items: [
      { key: "super-admin/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
      { key: "super-admin/analytics", label: "Analytics", icon: "BarChart3" },
    ]},
    { label: "Operations", items: [
      { key: "super-admin/bookings", label: "Bookings", icon: "CalendarCheck", badge: counts?.overdue },
      { key: "super-admin/patients", label: "Patients", icon: "Users" },
      { key: "super-admin/reports", label: "Reports", icon: "FileText", badge: counts?.pendingReports },
      { key: "super-admin/complaints", label: "Complaints", icon: "MessageSquareWarning", badge: counts?.complaints },
    ]},
    { label: "Partners", items: [
      { key: "super-admin/labs", label: "Laboratories", icon: "Building2" },
      { key: "super-admin/agents", label: "Collection Agents", icon: "Truck" },
      { key: "super-admin/approvals", label: "Approvals", icon: "UserCheck", badge: counts?.approvals },
      { key: "super-admin/locations", label: "Service Locations", icon: "MapPin" },
      { key: "super-admin/admins", label: "Administrators", icon: "Shield" },
    ]},
    { label: "Catalogue", items: [
      { key: "super-admin/tests", label: "Tests & Packages", icon: "FlaskConical" },
      { key: "super-admin/offers", label: "Offers & Coupons", icon: "BadgePercent" },
    ]},
    { label: "Finance", items: [
      { key: "super-admin/payments", label: "Revenue & Payments", icon: "IndianRupee" },
      { key: "super-admin/settlements", label: "Settlements & Refunds", icon: "Wallet", badge: counts?.pendingSettlements },
    ]},
    { label: "Website Management", items: [
      { key: "super-admin/website-content", label: "Website Content", icon: "Globe" },
      { key: "super-admin/policies", label: "Legal & Policies", icon: "Scale" },
      { key: "super-admin/announcements", label: "Announcements", icon: "Megaphone" },
    ]},
    { label: "Settings", items: [
      { key: "super-admin/roles", label: "Roles & Permissions", icon: "KeyRound" },
      { key: "super-admin/settings", label: "Platform Settings", icon: "Settings" },
      { key: "super-admin/activity-logs", label: "Activity Logs", icon: "History" },
    ]},
  ];
}

export function buildAdminNav(): NavGroupDef[] {
  return [
    { label: "Overview", items: [
      { key: "dashboard", label: "Dashboard", icon: "LayoutDashboard" },
    ]},
    { label: "Operations", items: [
      { key: "bookings", label: "Bookings", icon: "CalendarCheck" },
      { key: "patients", label: "Patients", icon: "Users" },
      { key: "reports", label: "Reports", icon: "FileText" },
      { key: "complaints", label: "Complaints", icon: "MessageSquareWarning" },
    ]},
    { label: "Partners", items: [
      { key: "labs", label: "Laboratories", icon: "Building2" },
      { key: "agents", label: "Collection Agents", icon: "Truck" },
      { key: "approvals", label: "Approvals", icon: "UserCheck" },
      { key: "locations", label: "Service Locations", icon: "MapPin" },
    ]},
    { label: "Finance", items: [
      { key: "payments", label: "Payments", icon: "IndianRupee" },
      { key: "settlements", label: "Settlements", icon: "Wallet" },
    ]},
    { label: "Settings", items: [
      { key: "profile", label: "My Profile", icon: "UserRound" },
      { key: "activity-logs", label: "Activity Logs", icon: "History" },
    ]},
  ];
}
