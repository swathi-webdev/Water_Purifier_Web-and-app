/**
 * Service Desk Management Page
 *
 * View customer service bookings, assign technicians, update service status,
 * and record service remarks stored in Cloud Firestore `services`.
 */

import { CheckCircle, Lock, XCircle } from "lucide-react";
import React, { useEffect, useState } from "react";

import AdminPopupModal from "../components/AdminPopupModal";
import { useAdminAuth } from "../context/AdminAuthContext";
import {
  subscribeServiceRequests,
  updateServiceRequestForAdmin,
} from "../services/adminFirestoreService";

const SERVICE_STATUSES = [
  "Pending",
  "Approved",
  "Assigned",
  "In Progress",
  "Completed",
  "Rejected",
  "Cancelled",
];

const STATUS_BADGE_STYLES = {
  Pending: "bg-amber-50 text-amber-700",
  Approved: "bg-emerald-50 text-emerald-700",
  Assigned: "bg-blue-50 text-blue-700",
  "In Progress": "bg-secondary-soft text-primary",
  Completed: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-50 text-red-700",
  Cancelled: "bg-gray-100 text-gray-600",
};

export function ServiceDeskPage() {
  const { adminUser } = useAdminAuth();

  const [requests, setRequests] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [popupModal, setPopupModal] = useState(null);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeServiceRequests(
      (data) => {
        setRequests(data);
        setDrafts((prev) => {
          const nextDrafts = {};
          data.forEach((req) => {
            nextDrafts[req.id] = prev[req.id] ?? {
              status: req.status,
              assignedTechnician: req.assignedTechnician,
              adminRemarks: req.adminRemarks,
            };
          });
          return nextDrafts;
        });
        setErrorMessage("");
        setIsLoading(false);
      },
      (error) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load service desk."
        );
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  function updateDraft(id, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  }

  async function handleSaveServiceUpdate(req, overrideStatus) {
    const isAssignedLocked =
      req.status === "Assigned" ||
      Boolean(req.assignedTechnician && req.assignedTechnician.trim().length > 0);
    if (isAssignedLocked) {
      const lockedMsg = `${req.requestNumber} is already assigned and locked from further edits.`;
      setErrorMessage(lockedMsg);
      setPopupModal({
        visible: true,
        title: "Editing Locked",
        message: lockedMsg,
        variant: "info",
      });
      return;
    }

    const draft = drafts[req.id] ?? {
      status: req.status,
      assignedTechnician: req.assignedTechnician,
      adminRemarks: req.adminRemarks,
    };
    const nextStatus = overrideStatus ?? draft.status;

    setSavingId(req.id);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      await updateServiceRequestForAdmin({
        serviceId: req.id,
        requestNumber: req.requestNumber,
        customerUserId: req.userId,
        status: nextStatus,
        assignedTechnician: draft.assignedTechnician ?? "",
        adminRemarks: draft.adminRemarks ?? "",
        adminEmail: adminUser?.email,
      });
      const msg = `${req.requestNumber} updated to "${nextStatus}" and customer notified.`;
      setSuccessMessage(msg);
      setDrafts((prev) => ({
        ...prev,
        [req.id]: {
          ...prev[req.id],
          status: nextStatus,
        },
      }));
      setPopupModal({
        visible: true,
        title: "Service Request Updated",
        message: msg,
        variant: nextStatus === "Rejected" ? "info" : "success",
      });
    } catch (error) {
      const errText =
        error instanceof Error ? error.message : "Could not update service.";
      setErrorMessage(errText);
      setPopupModal({
        visible: true,
        title: "Service Update Failed",
        message: errText,
        variant: "error",
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#1F2937]">Service Desk</h2>
        <p className="text-sm text-gray-500">
          Assign field technicians, update visit statuses, and add service
          remarks
        </p>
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

      {isLoading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          Loading service requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-xl border border-gray-200">
          No service requests submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const draft = drafts[req.id] ?? {
              status: req.status,
              assignedTechnician: req.assignedTechnician,
              adminRemarks: req.adminRemarks,
            };
            const isAssignedLocked =
              req.status === "Assigned" ||
              Boolean(
                req.assignedTechnician &&
                  req.assignedTechnician.trim().length > 0
              );

            return (
              <div
                key={req.id}
                className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-primary">
                        {req.requestNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          STATUS_BADGE_STYLES[req.status] ??
                          "bg-gray-100 text-gray-700"
                        }`}>
                        {req.status}
                      </span>
                      {isAssignedLocked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-600">
                          <Lock size={11} />
                          <span>Locked (Assigned)</span>
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-base font-bold text-gray-800 mt-0.5">
                      {req.serviceType} — {req.purifierModel}
                    </h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {req.customerName} ({req.phone}) • Preferred:{" "}
                      {req.preferredDate}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Address: {req.address}
                    </p>
                    <p className="text-xs text-gray-700 mt-2 bg-[#F5F8FA] p-2.5 rounded-lg">
                      Issue: {req.problemDescription}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        isAssignedLocked ||
                        savingId === req.id ||
                        req.status === "Approved"
                      }
                      onClick={() => handleSaveServiceUpdate(req, "Approved")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                      <CheckCircle size={14} />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        isAssignedLocked ||
                        savingId === req.id ||
                        req.status === "Rejected"
                      }
                      onClick={() => handleSaveServiceUpdate(req, "Rejected")}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed">
                      <XCircle size={14} />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-gray-100 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Service Status
                    </label>
                    <select
                      value={draft.status}
                      disabled={isAssignedLocked}
                      onChange={(e) =>
                        updateDraft(req.id, "status", e.target.value)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed">
                      {SERVICE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Assign Technician
                    </label>
                    <input
                      type="text"
                      value={draft.assignedTechnician}
                      disabled={isAssignedLocked}
                      readOnly={isAssignedLocked}
                      onChange={(e) =>
                        updateDraft(
                          req.id,
                          "assignedTechnician",
                          e.target.value
                        )
                      }
                      placeholder="Technician name"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Service Remarks
                    </label>
                    <input
                      type="text"
                      value={draft.adminRemarks}
                      disabled={isAssignedLocked}
                      readOnly={isAssignedLocked}
                      onChange={(e) =>
                        updateDraft(req.id, "adminRemarks", e.target.value)
                      }
                      placeholder="Visit notes or resolution..."
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-[#F5F8FA] text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>

                  {isAssignedLocked ? (
                    <div className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-gray-100 px-3.5 py-2 text-xs font-bold text-gray-500">
                      <Lock size={13} />
                      <span>Assigned (Locked)</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={savingId === req.id}
                      onClick={() => handleSaveServiceUpdate(req)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover disabled:opacity-60 cursor-pointer">
                      {savingId === req.id ? "Saving..." : "Save & Notify"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <AdminPopupModal popup={popupModal} onClose={() => setPopupModal(null)} />
    </div>
  );
}
