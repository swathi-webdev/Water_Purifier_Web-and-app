/**
 * Admin Sidebar & Responsive Layout Shell
 *
 * Renders the navigation sidebar (Dashboard, Products, Orders, Dealers,
 * Service Desk, Customers) and active admin header with Logout.
 */

import {
  Briefcase,
  Droplets,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Users,
  Wrench,
  X,
} from "lucide-react";
import React, { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { useAdminAuth } from "../context/AdminAuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/products", label: "Products & Categories", icon: Package },
  { to: "/orders", label: "Orders", icon: ShoppingCart },
  { to: "/dealers", label: "Dealer Approvals", icon: Briefcase },
  { to: "/services", label: "Service Desk", icon: Wrench },
  { to: "/customers", label: "Customers", icon: Users },
];

export function AdminLayout() {
  const { adminUser, logoutAdmin } = useAdminAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#F5F8FA] text-[#1F2937]">
      {/* Desktop & Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-secondary border-r border-gray-200 flex flex-col transition-transform duration-200 md:static md:translate-x-0 ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
              <Droplets size={20} />
            </div>
            <div>
              <h1 className="text-base font-bold text-primary leading-tight">
                AquaPure
              </h1>
              <p className="text-[11px] font-medium text-gray-500">
                Admin Control Panel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden text-gray-500 p-1">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const IconComponent = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setIsMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-gray-600 hover:bg-secondary-soft hover:text-secondary-foreground"
                  }`
                }>
                <IconComponent size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-200">
          <p className="text-xs font-semibold text-gray-800 truncate">
            {adminUser?.fullName}
          </p>
          <p className="text-[11px] text-gray-500 truncate mb-3">
            {adminUser?.email}
          </p>
          <button
            type="button"
            onClick={logoutAdmin}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-red-50 text-red-600 text-xs font-bold hover:bg-red-100 transition-colors">
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between md:hidden">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100">
            <Menu size={22} />
          </button>
          <span className="font-bold text-primary">AquaPure Admin</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
