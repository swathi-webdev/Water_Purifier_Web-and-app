/**
 * AquaPure Admin Dashboard Router
 *
 * Guards all dashboard pages so only verified admin accounts can access them,
 * and wraps the app in an ErrorBoundary so runtime errors show diagnostics
 * instead of a blank white page.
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

class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : "Unexpected dashboard error.",
    };
  }

  componentDidCatch(error, info) {
    console.error("AquaPure Admin ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F8FA] p-6">
          <div className="max-w-md w-full bg-secondary rounded-2xl border border-red-200 p-6 shadow-sm space-y-3">
            <h1 className="text-lg font-bold text-red-700">
              AquaPure Admin Could Not Render
            </h1>
            <p className="text-sm text-gray-600">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-primary-hover">
              Reload Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedAdminRoute({ children }) {
  const { isAdminAuthenticated, isLoadingAuth } = useAdminAuth();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8FA] text-sm font-semibold text-primary">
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
    <AdminErrorBoundary>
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
    </AdminErrorBoundary>
  );
}
