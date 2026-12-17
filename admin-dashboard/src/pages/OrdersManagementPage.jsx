/**
 * Order Management Page (Customer & Dealer Bulk Orders)
 *
 * View, search, and filter all orders, inspect buyer details and line items,
 * view payment status, and update order status (`Pending` -> `Delivered`).
 */

import { Search } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import AdminPopupModal from "../components/AdminPopupModal";
import { useAdminAuth } from "../context/AdminAuthContext";
import {
  subscribeOrdersForAdmin,
  updateOrderStatusForAdmin,
} from "../services/adminFirestoreService";

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export function OrdersManagementPage() {
  const { adminUser } = useAdminAuth();

  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [popupModal, setPopupModal] = useState(null);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeOrdersForAdmin(
      (data) => {
        setOrders(data);
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load orders."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "All" || order.status === statusFilter;
      const matchesQuery =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.buyerName.toLowerCase().includes(q) ||
        order.location.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [orders, statusFilter, searchQuery]);

  async function handleStatusChange(order, nextStatus) {
    setErrorMessage("");
    try {
      await updateOrderStatusForAdmin({
        collectionName: order.collectionName,
        orderId: order.id,
        orderNumber: order.orderNumber,
        recipientUserId: order.recipientUserId,
        nextStatus,
        adminEmail: adminUser?.email,
      });
      setPopupModal({
        visible: true,
        title: "Order Status Updated",
        message: `${order.orderNumber} updated to "${nextStatus}" and buyer notified.`,
        variant: "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Could not update order.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Order Update Failed",
        message: errText,
        variant: "error",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#1F2937]">Order Management</h2>
        <p className="text-sm text-gray-500">
          Manage customer retail orders and approved dealer wholesale bulk orders
        </p>
      </div>

      {errorMessage ? (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["All", ...ORDER_STATUSES].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                statusFilter === status
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "border border-secondary-border/40 bg-secondary-soft text-secondary-foreground hover:bg-secondary-hover"
              }`}>
              {status}
            </button>
          ))}
        </div>

        <div className="flex items-center border border-gray-200 rounded-lg px-3 bg-[#F5F8FA] w-full sm:w-64">
          <Search size={15} className="text-gray-400 mr-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Order #, buyer, city..."
            className="w-full py-2 bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          Loading orders from Firestore...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          No orders match your filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={`${order.collectionName}-${order.id}`}
              className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-primary">
                      {order.orderNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-secondary-soft text-primary">
                      {order.orderKind}
                    </span>
                    <span className="text-xs text-gray-400">
                      {order.createdAtLabel}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-gray-800 mt-1">
                    {order.buyerName} • {order.buyerContact}
                  </p>
                  <p className="text-xs text-gray-500">{order.location}</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-lg font-bold text-[#1F2937]">
                      ₹{order.totalAmount.toLocaleString("en-IN")}
                    </p>
                    <p className="text-xs text-gray-500">
                      {order.paymentMethod} ({order.paymentStatus})
                    </p>
                  </div>

                  <select
                    value={order.status}
                    onChange={(e) => handleStatusChange(order, e.target.value)}
                    className="px-3 py-2 rounded-lg border border-secondary-border/30 bg-secondary-soft text-xs font-bold text-primary">
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-2.5 text-xs text-gray-600 space-y-1">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {item.quantity} × {item.productName}
                    </span>
                    <span className="font-semibold">
                      ₹
                      {Number(
                        item.lineTotal ??
                          (item.unitPrice ?? item.wholesalePrice ?? 0) *
                            item.quantity
                      ).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPopupModal popup={popupModal} onClose={() => setPopupModal(null)} />
    </div>
  );
}
