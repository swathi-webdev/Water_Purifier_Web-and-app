/**
 * Admin Dashboard Overview Page
 *
 * Displays live KPI cards (Total Products, Customers, Approved Dealers,
 * Pending & Completed Orders, Pending Services) and recent `adminLogs` activity.
 */

import {
  Briefcase,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
  Wrench,
} from "lucide-react";
import React, { useEffect, useState } from "react";

import {
  fetchDashboardOverview,
  subscribeDashboardOverview,
} from "../services/adminFirestoreService";

export function DashboardOverviewPage() {
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  async function loadMetrics() {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchDashboardOverview();
      setOverview(data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to load metrics."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeDashboardOverview(
      (data) => {
        setOverview(data);
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load metrics."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const statCards = overview
    ? [
        {
          label: "Total Products",
          value: overview.totalProducts,
          icon: Package,
          color: "bg-secondary-soft text-primary",
        },
        {
          label: "Total Customers",
          value: overview.totalCustomers,
          icon: Users,
          color: "bg-blue-50 text-blue-700",
        },
        {
          label: "Approved Dealers",
          value: `${overview.totalDealers} (${overview.pendingApplications} pending)`,
          icon: Briefcase,
          color: "bg-teal-50 text-teal-700",
        },
        {
          label: "Pending Orders",
          value: overview.pendingOrders,
          icon: Clock,
          color: "bg-amber-50 text-amber-700",
        },
        {
          label: "Completed Orders",
          value: overview.completedOrders,
          icon: CheckCircle2,
          color: "bg-emerald-50 text-emerald-700",
        },
        {
          label: "Pending Services",
          value: overview.pendingServiceRequests,
          icon: Wrench,
          color: "bg-purple-50 text-purple-700",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1F2937]">
            Dashboard Overview
          </h2>
          <p className="text-sm text-gray-500">
            Real-time AquaPure store, dealer, and service activity from Firestore
          </p>
        </div>
        <button
          type="button"
          onClick={loadMetrics}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-secondary-border bg-secondary-soft px-4 py-2.5 text-sm font-bold text-secondary-foreground transition-all duration-150 hover:bg-secondary-hover active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer">
          <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {errorMessage ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      {isLoading && !overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 bg-white rounded-xl border border-gray-200 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {statCards.map((card) => {
            const IconComponent = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold text-[#1F2937] mt-1">
                    {card.value}
                  </p>
                </div>
                <div className={`p-3 rounded-xl ${card.color}`}>
                  <IconComponent size={22} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Admin Activity Logs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center gap-2">
          <ShoppingCart size={18} className="text-primary" />
          <h3 className="text-base font-bold text-[#1F2937]">
            Recent Admin Activities
          </h3>
        </div>

        {!overview || overview.recentActivities.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            No administrative actions logged yet. Updates to products, orders,
            dealers, or services will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {overview.recentActivities.map((activity) => (
              <li
                key={activity.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold text-primary">
                    {activity.action}
                  </span>
                  <span className="text-gray-500 mx-2">•</span>
                  <span className="text-gray-700">{activity.details}</span>
                </div>
                <span className="text-xs text-gray-400">
                  {activity.createdAtLabel}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
