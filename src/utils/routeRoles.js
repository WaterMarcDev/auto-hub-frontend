// Roles allowed on role-only pages (components/RoleRoute.jsx). Same lists as
// the menus in components/layout/Sidebar.jsx, so a page opened by its URL is
// allowed exactly when its menu item is shown. Pages every role uses (Home,
// Error Codes, Car Intake details) are not listed and stay open to all.
export const ADMIN_ROLES = ["admin"]; // Entry Fee Settings
export const ADMIN_MANAGER_ROLES = ["admin", "manager"]; // Dashboard, Requests, Master Data, Users, all guides
export const CAR_INTAKE_ROLES = ["admin", "manager", "staff"]; // Car Intake, Parts Inventory, Car Inventory
export const FRONT_DESK_ROLES = ["admin", "manager", "front_desk"]; // Customer, Check-In, Waiver Form
export const SCRAP_CAR_ROLES = ["admin", "manager", "staff", "scraper"]; // Scrap a Car menu
export const SCRAP_PURCHASE_ROLES = ["admin", "manager", "staff"]; // Scrap Material Purchase menu

// Role guides: Admin and Manager see all; each other role sees its own.
export const FRONT_DESK_GUIDE_ROLES = [...ADMIN_MANAGER_ROLES, "front_desk"];
export const STAFF_GUIDE_ROLES = [...ADMIN_MANAGER_ROLES, "staff"];
export const SCRAPER_GUIDE_ROLES = [...ADMIN_MANAGER_ROLES, "scraper"];
