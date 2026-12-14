import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Package, Truck, CheckCircle, XCircle, Search, X, Clock } from "lucide-react";
import api, { getProductImageUrl } from "../../api";

const DELIVERY_STEPS = [
  { key: "order placed", label: "Order Placed", desc: "We have received your order", icon: Package },
  { key: "packing", label: "Packing", desc: "Your order is being packed", icon: Package },
  { key: "shipping", label: "Shipping", desc: "Your order is on the way", icon: Truck },
  { key: "out for delivery", label: "Out for Delivery", desc: "Your order is out for delivery", icon: Truck },
  { key: "delivered", label: "Delivered", desc: "Order has been delivered", icon: CheckCircle },
];

const PICKUP_STEPS = [
  { key: "order placed", label: "Order Placed", desc: "We have received your order", icon: Package },
  { key: "packing", label: "Packing", desc: "Your order is being packed", icon: Package },
  { key: "ready to deliver", label: "Ready for Pickup", desc: "Ready at store for pickup", icon: Clock },
  { key: "delivered", label: "Picked Up", desc: "Order picked up successfully", icon: CheckCircle },
];

const getStatusStepIndex = (status, steps) => {
  const normalized = String(status || "").trim().toLowerCase();
  const idx = steps.findIndex((step) => step.key === normalized);
  return idx >= 0 ? idx : 0;
};

const formatOrderDate = (dateValue) => {
  if (!dateValue) return "-";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const parseShippingSummary = (shippingAddress) => {
  if (!shippingAddress) return "";
  try {
    const parsed = typeof shippingAddress === "string" ? JSON.parse(shippingAddress) : shippingAddress;
    return [parsed.street, parsed.city, parsed.district, parsed.state, parsed.zip]
      .filter(Boolean)
      .join(", ");
  } catch {
    return String(shippingAddress);
  }
};

export default function TrackOrderModal({ open, onClose, user }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const userId = user?.user_id || user?.id;
    if (!open || !userId) return;

    let cancelled = false;
    const loadRecentOrders = async () => {
      try {
        setLoadingRecent(true);
        const res = await api.get(`/orders/user/${userId}`);
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setRecentOrders(list.slice(0, 5));
      } catch (err) {
        console.error("Failed to fetch recent orders for tracking:", err);
      } finally {
        if (!cancelled) setLoadingRecent(false);
      }
    };

    loadRecentOrders();
    return () => {
      cancelled = true;
    };
  }, [open, user?.user_id, user?.id]);

  if (!open) return null;

  const lookupOrder = async (identifier) => {
    const trimmed = String(identifier || "").trim();
    if (!trimmed) {
      setError("Please enter an Order ID or tracking number.");
      setTrackedOrder(null);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await api.get(`/orders/${encodeURIComponent(trimmed)}`);
      setTrackedOrder(res.data);
    } catch (err) {
      setTrackedOrder(null);
      if (err?.response?.status === 404) {
        setError(`No order found for "${trimmed}". Please check your Order ID and try again.`);
      } else {
        setError("Unable to track order right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    lookupOrder(query);
  };

  const handleSelectRecent = (order) => {
    const idToUse = order.order_id || String(order.id);
    setQuery(idToUse);
    setTrackedOrder(order);
    setError("");
  };

  const isPickup =
    trackedOrder?.order_type === "Pickup" || trackedOrder?.delivery_method === "pickup";
  const steps = isPickup ? PICKUP_STEPS : DELIVERY_STEPS;
  const isCancelled = String(trackedOrder?.status || "").trim().toLowerCase() === "cancelled";
  const currentStepIndex = getStatusStepIndex(trackedOrder?.status, steps);
  const shippingSummary = parseShippingSummary(trackedOrder?.shipping_address);
  const visibleRecentOrders = user?.user_id || user?.id ? recentOrders : [];

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-green-100 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent */}
        <div className="h-1.5 bg-[#ffc107]" />

        {/* Header */}
        <div className="flex items-center justify-between bg-[#0e6827] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
              <Truck size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold">Track Your Order</h2>
              <p className="text-xs text-green-100">
                Enter your Order ID (e.g. ORD00001) or tracking number
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Search Input */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Order ID (e.g. ORD00001) or Tracking Number"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm font-medium outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#0e6827] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#168637] disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Tracking..." : "Track Order"}
            </button>
          </form>

          {/* Quick pick for logged-in user's recent orders */}
          {visibleRecentOrders.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Your Recent Orders
              </p>
              <div className="flex flex-wrap gap-2">
                {visibleRecentOrders.map((ord) => {
                  const label = ord.order_id || `#${ord.id}`;
                  const active =
                    trackedOrder &&
                    (trackedOrder.id === ord.id || trackedOrder.order_id === ord.order_id);
                  return (
                    <button
                      type="button"
                      key={ord.id}
                      onClick={() => handleSelectRecent(ord)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "border-[#0e6827] bg-[#0e6827] text-white"
                          : "border-green-200 bg-green-50 text-[#0e6827] hover:bg-green-100"
                      }`}
                    >
                      {label} • {ord.status || "Order Placed"}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {loadingRecent && visibleRecentOrders.length === 0 && !trackedOrder && (
            <p className="text-xs text-slate-400">Loading your recent orders...</p>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Tracked Order Result */}
          {trackedOrder && (
            <div className="space-y-5">
              {/* Summary Card */}
              <div className="grid grid-cols-2 gap-4 rounded-2xl border border-green-100 bg-green-50/60 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Order ID</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-800">
                    {trackedOrder.order_id || trackedOrder.id}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Date</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-700">
                    {formatOrderDate(trackedOrder.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Total</p>
                  <p className="mt-0.5 text-sm font-bold text-[#0e6827]">
                    ₹{Number(trackedOrder.total_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Status</p>
                  <span
                    className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isCancelled
                        ? "bg-red-100 text-red-700"
                        : "bg-[#0e6827] text-white"
                    }`}
                  >
                    {trackedOrder.status || "Order Placed"}
                  </span>
                </div>
              </div>

              {(trackedOrder.courier_name || trackedOrder.tracking_number || (isPickup && trackedOrder.pickup_date)) && (
                <div className="flex flex-wrap gap-4 rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3 text-xs text-slate-600">
                  {trackedOrder.courier_name && (
                    <span>
                      <strong className="text-slate-800">Courier:</strong> {trackedOrder.courier_name}
                    </span>
                  )}
                  {trackedOrder.tracking_number && (
                    <span>
                      <strong className="text-slate-800">Tracking No:</strong> {trackedOrder.tracking_number}
                    </span>
                  )}
                  {isPickup && trackedOrder.pickup_date && (
                    <span>
                      <strong className="text-slate-800">Pickup Schedule:</strong>{" "}
                      {formatOrderDate(trackedOrder.pickup_date)}{" "}
                      {trackedOrder.pickup_time ? `at ${trackedOrder.pickup_time}` : ""}
                    </span>
                  )}
                </div>
              )}

              {/* Timeline */}
              <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-700">
                  Order Progress ({isPickup ? "Store Pickup" : "Home Delivery"})
                </h3>

                {isCancelled ? (
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                      <XCircle size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-red-600">Order Cancelled</p>
                      <p className="text-xs text-red-500">
                        {trackedOrder.cancellation_reason || "This order was cancelled."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="relative space-y-5">
                    <div className="absolute bottom-5 left-5 top-5 w-0.5 bg-gray-200" />
                    {steps.map((step, index) => {
                      const StepIcon = step.icon;
                      const reached = index <= currentStepIndex;
                      return (
                        <div key={step.key} className="relative flex items-center gap-4">
                          <div
                            className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                              reached
                                ? "bg-[#0e6827] text-white shadow-sm"
                                : "bg-gray-100 text-gray-400"
                            }`}
                          >
                            <StepIcon size={18} />
                          </div>
                          <div className="flex-1">
                            <p className={`text-sm font-bold ${reached ? "text-slate-800" : "text-gray-400"}`}>
                              {step.label}
                            </p>
                            <p className="text-xs text-gray-500">{step.desc}</p>
                          </div>
                          {index === currentStepIndex && (
                            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0e6827]">
                              Current
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Address & Items */}
              {shippingSummary && !isPickup && (
                <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">Delivery Address</p>
                  <p className="mt-1">{shippingSummary}</p>
                </div>
              )}

              {Array.isArray(trackedOrder.items) && trackedOrder.items.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Items ({trackedOrder.items.length})
                  </h4>
                  <div className="space-y-2">
                    {trackedOrder.items.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={getProductImageUrl(item) || "/images/logo.png"}
                            alt={item.name}
                            className="h-11 w-11 rounded-lg border border-gray-100 object-cover"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = "/images/logo.png";
                            }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                          </div>
                        </div>
                        <p className="text-sm font-bold text-[#0e6827]">
                          ₹{Number(item.total || item.price * item.quantity || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-6 py-4">
          {user ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/account?tab=orders");
              }}
              className="text-xs font-semibold text-[#0e6827] hover:underline cursor-pointer"
            >
              View All Orders
            </button>
          ) : (
            <span className="text-xs text-slate-400">D-Mart Order Tracking</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-gray-200 px-5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-gray-300 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
