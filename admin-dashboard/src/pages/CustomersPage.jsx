/**
 * Customer Management Page
 *
 * Displays registered customers, saved delivery details, and each customer's
 * order history from Firestore.
 */

import React, { useEffect, useState } from "react";

import { subscribeCustomersForAdmin } from "../services/adminFirestoreService";

export function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeCustomersForAdmin(
      (list) => {
        setCustomers(list);
        if (list.length > 0) {
          setSelectedCustomer((prev) =>
            prev ? list.find((c) => c.uid === prev.uid) ?? list[0] : list[0]
          );
        } else {
          setSelectedCustomer(null);
        }
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load customers."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#1F2937]">
          Customer Management
        </h2>
        <p className="text-sm text-gray-500">
          View registered customers, contact details, and order history
        </p>
      </div>

      {errorMessage ? (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F8FA] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-gray-500">
                      Loading customers...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-gray-500">
                      No registered customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((customer) => (
                    <tr
                      key={customer.uid}
                      onClick={() => setSelectedCustomer(customer)}
                      className={`cursor-pointer hover:bg-secondary-soft/50 transition-colors ${
                        selectedCustomer?.uid === customer.uid
                          ? "bg-secondary-soft"
                          : ""
                      }`}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800">
                          {customer.fullName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {customer.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {customer.phone || "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-primary">
                        {customer.orderCount}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        ₹{customer.totalSpent.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Customer Details & Orders Side Panel */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          {!selectedCustomer ? (
            <p className="text-sm text-gray-500">
              Select a customer row to inspect their address and order history.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-[#1F2937]">
                  {selectedCustomer.fullName}
                </h3>
                <p className="text-xs text-gray-500">
                  {selectedCustomer.email}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  Phone: {selectedCustomer.phone || "Not set"}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  Address: {selectedCustomer.address || "No saved address yet"}
                </p>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <h4 className="text-xs font-bold uppercase text-gray-500 mb-2">
                  Customer Orders ({selectedCustomer.orders.length})
                </h4>
                {selectedCustomer.orders.length === 0 ? (
                  <p className="text-xs text-gray-400">No orders placed yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedCustomer.orders.map((order) => (
                      <li
                        key={order.id}
                        className="p-2.5 rounded-lg bg-[#F5F8FA] text-xs flex justify-between items-center">
                        <div>
                          <p className="font-bold text-primary">
                            {order.orderNumber}
                          </p>
                          <p className="text-gray-500">{order.createdAtLabel}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">
                            ₹{order.totalAmount.toLocaleString("en-IN")}
                          </p>
                          <p className="text-gray-600">{order.status}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
