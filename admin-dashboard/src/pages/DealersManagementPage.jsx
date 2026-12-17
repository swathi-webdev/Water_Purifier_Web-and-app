/**
 * Dealer Applications & Approvals Page
 *
 * View dealer applications, inspect business info, and approve or reject dealers.
 */

import { CheckCircle, LocateFixed, MapPin, Plus, Search, X, XCircle } from "lucide-react";
import React, { useEffect, useState } from "react";

import AdminPopupModal from "../components/AdminPopupModal";
import { useAdminAuth } from "../context/AdminAuthContext";
import {
  approveDealerApplicationForAdmin,
  createDealerAccountForAdmin,
  rejectDealerApplicationForAdmin,
  subscribeDealerApplications,
} from "../services/adminFirestoreService";
import {
  detectCurrentAddressFromOpenStreetMap,
  searchOpenStreetMapAddresses,
} from "../services/openStreetMapService";

const EMPTY_DEALER_FORM = {
  dealerName: "",
  email: "",
  phone: "",
  businessName: "",
  businessAddress: "",
  password: "",
  dealerStatus: "approved",
};

export function DealersManagementPage() {
  const { adminUser } = useAdminAuth();

  const [applications, setApplications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [busyUid, setBusyUid] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isCreatingDealer, setIsCreatingDealer] = useState(false);
  const [dealerForm, setDealerForm] = useState(EMPTY_DEALER_FORM);
  const [popupModal, setPopupModal] = useState(null);
  const [osmQuery, setOsmQuery] = useState("");
  const [osmSuggestions, setOsmSuggestions] = useState([]);
  const [isSearchingOsm, setIsSearchingOsm] = useState(false);
  const [isDetectingOsm, setIsDetectingOsm] = useState(false);
  const [osmStatusText, setOsmStatusText] = useState("");

  useEffect(() => {
    const trimmed = osmQuery.trim();
    if (trimmed.length < 3) {
      setOsmSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsSearchingOsm(true);
        const results = await searchOpenStreetMapAddresses(trimmed);
        if (!cancelled) {
          setOsmSuggestions(results);
        }
      } catch (err) {
        if (!cancelled) {
          setOsmSuggestions([]);
          setOsmStatusText(
            err instanceof Error ? err.message : "OpenStreetMap search failed."
          );
        }
      } finally {
        if (!cancelled) setIsSearchingOsm(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [osmQuery]);

  async function handleDetectDealerLocation() {
    setOsmStatusText("");
    setIsDetectingOsm(true);
    try {
      const detected = await detectCurrentAddressFromOpenStreetMap();
      setDealerForm((prev) => ({
        ...prev,
        businessAddress: detected.formattedAddress,
      }));
      setOsmSuggestions([]);
      setOsmQuery("");
      setOsmStatusText(`Auto-filled from OpenStreetMap: ${detected.formattedAddress}`);
    } catch (err) {
      setOsmStatusText(
        err instanceof Error ? err.message : "Could not detect location."
      );
    } finally {
      setIsDetectingOsm(false);
    }
  }

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeDealerApplications(
      (records) => {
        setApplications(records);
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load applications."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  async function handleApprove(app) {
    setBusyUid(app.uid);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await approveDealerApplicationForAdmin(
        app.uid,
        app.businessName,
        adminUser?.email
      );
      const msg = `${app.businessName} has been approved for wholesale access.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Dealer Approved",
        message: msg,
        variant: "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Approval failed.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Approval Failed",
        message: errText,
        variant: "error",
      });
    } finally {
      setBusyUid(null);
    }
  }

  async function handleReject(app) {
    const reason = window.prompt(
      `Enter rejection reason for ${app.businessName}:`,
      "Incomplete business verification details"
    );
    if (reason === null) return;

    setBusyUid(app.uid);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await rejectDealerApplicationForAdmin(
        app.uid,
        app.businessName,
        reason,
        adminUser?.email
      );
      const msg = `${app.businessName} application was rejected.`;
      setSuccessMessage(msg);
      setPopupModal({
        visible: true,
        title: "Dealer Rejected",
        message: msg,
        variant: "info",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Rejection failed.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Rejection Failed",
        message: errText,
        variant: "error",
      });
    } finally {
      setBusyUid(null);
    }
  }

  async function handleCreateDealer(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!dealerForm.dealerName.trim() || /\d/.test(dealerForm.dealerName)) {
      const msg = "Dealer name is required and cannot contain numbers.";
      setErrorMessage(msg);
      setPopupModal({
        visible: true,
        title: "Invalid Dealer Name",
        message: msg,
        variant: "error",
      });
      return;
    }

    if (dealerForm.phone.replace(/\D/g, "").length !== 10) {
      const msg = "Enter a valid 10-digit dealer phone number.";
      setErrorMessage(msg);
      setPopupModal({
        visible: true,
        title: "Invalid Phone Number",
        message: msg,
        variant: "error",
      });
      return;
    }

    setIsCreatingDealer(true);

    try {
      const created = await createDealerAccountForAdmin({
        ...dealerForm,
        adminEmail: adminUser?.email,
      });
      const msg = `Dealer account created for ${created.email} (UID: ${created.uid}, Status: ${created.status}).`;
      setSuccessMessage(msg);
      setDealerForm(EMPTY_DEALER_FORM);
      setShowCreateForm(false);
      setPopupModal({
        visible: true,
        title: "Dealer Account Created",
        message: msg,
        variant: "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error
          ? error.message
          : "Failed to create dealer account.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Create Dealer Failed",
        message: errText,
        variant: "error",
      });
    } finally {
      setIsCreatingDealer(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#1F2937]">
            Dealer Applications & Approvals
          </h2>
          <p className="text-sm text-gray-500">
            Create dealer accounts or approve/reject applications to control wholesale
            bulk ordering access
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMessage("");
            setShowCreateForm((prev) => !prev);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] cursor-pointer">
          {showCreateForm ? <X size={16} /> : <Plus size={16} />}
          <span>{showCreateForm ? "Close Form" : "Create Dealer"}</span>
        </button>
      </div>

      {successMessage ? (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
          {successMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={handleCreateDealer}
          className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1F2937]">
              Create New Dealer Account
            </h3>
            <span className="text-xs text-gray-500">
              Creates Firebase Auth + Firestore profile (`role: dealer`)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Dealer Name
              </label>
              <input
                type="text"
                required
                value={dealerForm.dealerName}
                onChange={(e) =>
                  setDealerForm((prev) => ({
                    ...prev,
                    dealerName: e.target.value.replace(/[0-9]/g, ""),
                  }))
                }
                placeholder="Rajesh Verma"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Dealer Email
              </label>
              <input
                type="email"
                required
                value={dealerForm.email}
                onChange={(e) =>
                  setDealerForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="dealer@company.com"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={dealerForm.phone}
                onChange={(e) =>
                  setDealerForm((prev) => ({
                    ...prev,
                    phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  }))
                }
                placeholder="9876543210"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Business Name
              </label>
              <input
                type="text"
                required
                value={dealerForm.businessName}
                onChange={(e) =>
                  setDealerForm((prev) => ({ ...prev, businessName: e.target.value }))
                }
                placeholder="Aqua Solutions Enterprises"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={dealerForm.password}
                onChange={(e) =>
                  setDealerForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="Enter temporary password"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Initial Status
              </label>
              <select
                value={dealerForm.dealerStatus}
                onChange={(e) =>
                  setDealerForm((prev) => ({ ...prev, dealerStatus: e.target.value }))
                }
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]">
                <option value="approved">Approved (Immediate Portal Access)</option>
                <option value="pending">Pending Approval</option>
              </select>
            </div>

            <div className="md:col-span-2 space-y-2">
              <label className="block text-xs font-semibold text-gray-700">
                Business Address
              </label>

              <div className="rounded-xl border border-primary/25 bg-secondary-soft/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-dark">
                    <MapPin size={14} />
                    Auto-Fill Business Address (OpenStreetMap)
                  </span>
                  <button
                    type="button"
                    disabled={isDetectingOsm || isSearchingOsm}
                    onClick={handleDetectDealerLocation}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-secondary-border bg-secondary-soft px-3 py-1.5 text-xs font-bold text-secondary-foreground transition-all duration-150 hover:bg-secondary-hover disabled:opacity-60 cursor-pointer">
                    <LocateFixed size={13} />
                    <span>
                      {isDetectingOsm ? "Detecting..." : "Use Current Location"}
                    </span>
                  </button>
                </div>

                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={osmQuery}
                    onChange={(e) => {
                      setOsmQuery(e.target.value);
                      setOsmStatusText("");
                    }}
                    placeholder="Type area, road, city, or pincode to auto-fill..."
                    className="w-full border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs bg-secondary outline-none focus:border-primary"
                  />
                </div>

                {osmStatusText ? (
                  <p className="text-[11px] font-medium text-primary-dark">
                    {osmStatusText}
                  </p>
                ) : null}

                {osmSuggestions.length > 0 ? (
                  <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-secondary overflow-hidden">
                    {osmSuggestions.map((item) => (
                      <li key={item.placeId}>
                        <button
                          type="button"
                          onClick={() => {
                            setDealerForm((prev) => ({
                              ...prev,
                              businessAddress: item.formattedAddress,
                            }));
                            setOsmSuggestions([]);
                            setOsmQuery("");
                            setOsmStatusText(
                              `Auto-filled: ${item.formattedAddress}`
                            );
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-secondary-soft transition-colors">
                          <p className="text-xs font-semibold text-gray-800 line-clamp-1">
                            {item.displayName}
                          </p>
                          <p className="text-[11px] font-medium text-primary">
                            {item.formattedAddress}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <input
                type="text"
                required
                value={dealerForm.businessAddress}
                onChange={(e) =>
                  setDealerForm((prev) => ({
                    ...prev,
                    businessAddress: e.target.value,
                  }))
                }
                placeholder="Shop no, market road, city, state, pincode"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-[#F5F8FA] outline-none focus:border-[#087E8B]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setDealerForm(EMPTY_DEALER_FORM);
                setOsmQuery("");
                setOsmSuggestions([]);
                setOsmStatusText("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-secondary-border bg-secondary-soft px-4 py-2.5 text-sm font-bold text-secondary-foreground transition-all duration-150 hover:bg-secondary-hover cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingDealer}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover disabled:opacity-60 cursor-pointer">
              {isCreatingDealer ? "Creating Dealer..." : "Create Dealer Account"}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          Loading dealer applications...
        </div>
      ) : applications.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          No dealer applications submitted yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#1F2937]">
                      {app.businessName}
                    </h3>
                    <p className="text-sm font-medium text-[#087E8B]">
                      {app.dealerName}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                      app.status === "approved"
                        ? "bg-emerald-50 text-emerald-700"
                        : app.status === "rejected"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                    }`}>
                    {app.status}
                  </span>
                </div>

                <div className="mt-3 text-xs text-gray-600 space-y-1">
                  <p>
                    <strong>Email:</strong> {app.email}
                  </p>
                  <p>
                    <strong>Phone:</strong> {app.phone}
                  </p>
                  <p>
                    <strong>Address:</strong> {app.businessAddress}
                  </p>
                  <p>
                    <strong>Applied:</strong> {app.createdAtLabel}
                  </p>
                  {app.rejectionReason ? (
                    <p className="text-red-600">
                      <strong>Rejection Note:</strong> {app.rejectionReason}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={busyUid === app.uid || app.status === "approved"}
                  onClick={() => handleApprove(app)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
                  <CheckCircle size={15} />
                  <span>Approve Dealer</span>
                </button>
                <button
                  type="button"
                  disabled={busyUid === app.uid || app.status === "rejected"}
                  onClick={() => handleReject(app)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold disabled:opacity-50">
                  <XCircle size={15} />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPopupModal popup={popupModal} onClose={() => setPopupModal(null)} />
    </div>
  );
}
