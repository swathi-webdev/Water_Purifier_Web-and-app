/**
 * AquaPure Admin Dashboard Router
 *
 * Guards all dashboard pages so only verified admin accounts can access them.
 */

import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AdminLayout } from "./components/AdminLayout";
import { AdminAuthProvider, useAdminAuth } from "./context/AdminAuthContext";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { CustomersPage } from "./pages/CustomersPage";
import { DashboardOverviewPage } from "./pages/DashboardOverviewPage";
import { DealersManagementPage } from "./pages/DealersManagementPage";
import { OrdersManagementPage } from "./pages/OrdersManagementPage";
import { ProductsManagementPage } from "./pages/ProductsManagementPage";
import { ServiceDeskPage } from "./pages/ServiceDeskPage";

function ProtectedAdminRoute({ children }) {
  const { isAdminAuthenticated, isLoadingAuth } = useAdminAuth();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8FA] text-sm font-semibold text-[#087E8B]">
        Verifying AquaPure Admin session...
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <AdminAuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AdminLoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedAdminRoute>
                <AdminLayout />
              </ProtectedAdminRoute>
            }>
            <Route index element={<DashboardOverviewPage />} />
            <Route path="products" element={<ProductsManagementPage />} />
            <Route path="orders" element={<OrdersManagementPage />} />
            <Route path="dealers" element={<DealersManagementPage />} />
            <Route path="services" element={<ServiceDeskPage />} />
            <Route path="customers" element={<CustomersPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AdminAuthProvider>
  );
}
