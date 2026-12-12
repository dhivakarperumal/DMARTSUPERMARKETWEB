import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { Link } from "react-router-dom";
import {
    FiSearch,
    FiEye,
    FiTruck,
    FiCheckCircle,
    FiXCircle,
    FiClock,
    FiShoppingBag,
    FiPackage,
    FiGrid,
    FiList,
    FiPrinter,
    FiChevronDown,
    FiX
} from "react-icons/fi";
import api from "../../api";
import { toast, Toaster } from "react-hot-toast";
import SummaryStatCard from "../SummaryStatCard";
import DateFilter from "../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../dateFilterUtils";

const getOrderDisplayId = (order) =>
    order?.order_id || `ORD${String(order?.id ?? "").padStart(5, "0")}`;

const Orders = ({ statusFilter = "All", dateFilter = "All" }) => {
    const [searchTerm, setSearchTerm] = useState("");
    const [dateRange, setDateRange] = useState(
        String(dateFilter).toLowerCase() === "today" ? "today" : "all"
    );
    const [customStart, setCustomStart] = useState("");
    const [customEnd, setCustomEnd] = useState("");
    const { ordersCache, setOrdersCache } = useAdmin();
    const [orders, setOrders] = useState(ordersCache[statusFilter] || []);
    const [loading, setLoading] = useState(!ordersCache[statusFilter]);
    const [viewMode, setViewMode] = useState("table");

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [modalData, setModalData] = useState({
        orderId: null,
        orderReference: "",
        status: "",
        tracking: "",
        courier: "",
        reason: ""
    });

    const [activeStatus, setActiveStatus] = useState(statusFilter);
    const [deliveryTypeFilter, setDeliveryTypeFilter] = useState("All");

    const isPickupOrder = (order) => !!order && (order.delivery_method === 'pickup' || order.order_type === 'Pickup');

    function normalizeStatus(status) {
        const normalized = String(status || "").trim();
        if (!normalized) return normalized;

        const lower = normalized.toLowerCase();
        if (lower === "paid") return "Order Placed";
        if (lower === "ready to deliver" || lower === "ready_to_deliver" || lower === "ready for delivery") return "Ready to Deliver";
        if (lower === "out for delivery") return "Out for Delivery";
        if (lower === "order placed") return "Order Placed";
        if (lower === "orderplaced") return "Order Placed";
        return normalized;
    }

    function getOrderStatusFlow(order) {
        return isPickupOrder(order)
            ? ["Order Placed", "Packing", "Ready to Deliver", "Delivered"]
            : ["Order Placed", "Packing", "Shipping", "Out for Delivery", "Delivered"];
    }

    function getAllowedStatusTransitions(order) {
        const flow = getOrderStatusFlow(order);
        return flow.reduce((acc, status, index) => {
            const nextStatuses = [];
            if (index < flow.length - 1) nextStatuses.push(flow[index + 1]);
            if (status !== "Delivered") nextStatuses.push("Cancelled");
            acc[status] = nextStatuses;
            return acc;
        }, {});
    }

    function isStatusTransitionAllowed(order, next) {
        const normalizedCurrent = normalizeStatus(order.status);
        const normalizedNext = normalizeStatus(next);
        if (normalizedCurrent === normalizedNext) return true;
        const transitions = getAllowedStatusTransitions(order);
        return transitions[normalizedCurrent]?.includes(normalizedNext);
    }

    const fetchOrders = useCallback(async (statusToFetch = activeStatus) => {
        setLoading(true);
        try {
            const res = await api.get(`/orders?status=${statusToFetch}`);
            const data = res.data || [];
            setOrders(data);
            setOrdersCache(prev => ({ ...prev, [statusToFetch]: data }));
        } catch (error) {
            console.error("Fetch Orders Error:", error);
            toast.error("Failed to load orders");
        } finally {
            setLoading(false);
        }
    }, [activeStatus, setOrdersCache]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void fetchOrders();
    }, [fetchOrders]);

    const handleQuickStatusUpdate = async (order, newStatus) => {
        const normalizedCurrent = normalizeStatus(order.status);
        const normalizedNext = normalizeStatus(newStatus);

        if (!isStatusTransitionAllowed(order, normalizedNext)) {
            toast.error(`Invalid transition: ${normalizedCurrent} → ${normalizedNext}`);
            return;
        }

        if (isPickupOrder(order) && normalizedNext === "Delivered" && (!order.pickup_person_name || !order.pickup_person_phone)) {
            toast.error("Pickup orders require pickup person name and phone before marking Delivered.");
            return;
        }

        if (normalizedNext === "Shipping" || normalizedNext === "Cancelled") {
            setModalData({
                orderId: order.id,
                orderReference: getOrderDisplayId(order),
                status: normalizedNext,
                tracking: "",
                courier: "",
                reason: ""
            });
            setShowModal(true);
            return;
        }

        performStatusUpdate(order.id, { status: normalizedNext });
    };

    const performStatusUpdate = async (orderId, updateData) => {
        setLoading(true);
        try {
            await api.put(`/orders/${orderId}/status`, updateData);
            toast.success(`Pipeline synchronized to: ${updateData.status}`);
            fetchOrders();
        } catch (error) {
            console.error("Status Sync Error:", error);
            const message =
                error?.response?.data?.message ||
                error?.message ||
                "Failed to sync pipeline status";
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const handleModalSubmit = (e) => {
        e.preventDefault();
        const updateData = { status: modalData.status };

        if (modalData.status === "Shipping") {
            if (!modalData.tracking || !modalData.courier) {
                return toast.error("Logistics data incomplete");
            }
            updateData.tracking_number = modalData.tracking;
            updateData.courier_name = modalData.courier;
            updateData.shipped_at = new Date().toISOString();
        } else if (modalData.status === "Cancelled") {
            if (!modalData.reason) {
                return toast.error("Cancellation rationale required");
            }
            updateData.cancellation_reason = modalData.reason;
            updateData.cancelled_at = new Date().toISOString();
        }

        performStatusUpdate(modalData.orderId, updateData);
        setShowModal(false);
    };

    const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
    const filteredOrders = orders.filter(order => {
        const query = String(searchTerm || "").toLowerCase();
        const matchesSearch =
            String(order?.customer_name || "").toLowerCase().includes(query) ||
            String(order?.customer_email || "").toLowerCase().includes(query) ||
            String(order?.user_id || "").toLowerCase().includes(query) ||
            String(order?.id || "").includes(searchTerm);
            
        const matchesDate = isDateWithinRange(order.created_at, dateBounds);
        
        let matchesStatus = true;
        if (activeStatus !== "All") {
            matchesStatus = normalizeStatus(order.status) === activeStatus;
        }

        let matchesDeliveryType = true;
        if (deliveryTypeFilter !== "All") {
            if (deliveryTypeFilter === "Pickup") {
                matchesDeliveryType = order.delivery_method === "pickup" || order.order_type === "Pickup";
            } else {
                matchesDeliveryType = order.delivery_method !== "pickup" && order.order_type !== "Pickup";
            }
        }
            
        return matchesSearch && matchesDate && matchesStatus && matchesDeliveryType;
    });

    // Pagination Logic
    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);


    const formatPrice = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const getStatusOptions = (order) => {
        const normalized = normalizeStatus(order.status);
        const transitions = getAllowedStatusTransitions(order);
        if (!transitions[normalized]) {
            return [normalized];
        }
        return [normalized, ...transitions[normalized]];
    };

    const getStatusStyle = (status) => {
        const normalized = normalizeStatus(status);
        switch (normalized) {
            case "Order Placed": return "bg-blue-100 text-blue-700 border-blue-200";
            case "Packing": return "bg-indigo-100 text-indigo-700 border-indigo-200";
            case "Ready to Deliver": return "bg-amber-100 text-amber-700 border-amber-200";
            case "Shipping": return "bg-amber-100 text-amber-700 border-amber-200";
            case "Out for Delivery": return "bg-cyan-100 text-cyan-700 border-cyan-200";
            case "Delivered": return "bg-emerald-100 text-emerald-700 border-emerald-200";
            case "Cancelled": return "bg-red-100 text-red-700 border-red-200";
            case "New": return "bg-gray-100 text-gray-500 border-gray-200";
            case "Processing": return "bg-indigo-50 text-indigo-400 border-indigo-100";
            case "Shipped": return "bg-amber-50 text-amber-500 border-amber-100";
            default: return "bg-gray-50 text-gray-500 border-gray-100";
        }
    };

    const getStatusIcon = (status) => {
        const normalized = normalizeStatus(status);
        switch (normalized) {
            case "Order Placed": return <FiShoppingBag className="w-3.5 h-3.5" />;
            case "Packing": return <FiPackage className="w-3.5 h-3.5" />;
            case "Ready to Deliver": return <FiClock className="w-3.5 h-3.5" />;
            case "Shipping": return <FiTruck className="w-3.5 h-3.5" />;
            case "Out for Delivery": return <FiTruck className="w-3.5 h-3.5" />;
            case "Delivered": return <FiCheckCircle className="w-3.5 h-3.5" />;
            case "Cancelled": return <FiXCircle className="w-3.5 h-3.5" />;
            case "New": return <FiShoppingBag className="w-3.5 h-3.5" />;
            case "Processing": return <FiClock className="w-3.5 h-3.5" />;
            case "Shipped": return <FiTruck className="w-3.5 h-3.5" />;
            default: return null;
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
            <Toaster position="top-right" />
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "Total Orders", value: filteredOrders.length, icon: <FiPackage size={22} />, status: "All", gradient: "linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)", shadow: "0 10px 32px rgba(71,118,230,0.28)", bars: [35, 55, 42, 68, 51, 72, 90] },
                    { label: "Pending", value: orders.filter(o => ['Order Placed', 'Processing', 'New'].includes(normalizeStatus(o.status))).length, icon: <FiClock size={22} />, status: "Order Placed", gradient: "linear-gradient(135deg, #f7971e 0%, #ffd200 100%)", shadow: "0 10px 32px rgba(240,150,30,0.25)", bars: [45, 62, 38, 72, 55, 80, 66], darkText: true },
                    { label: "In Transit", value: orders.filter(o => ['Shipping', 'Out for Delivery', 'Shipped', 'Packing', 'Ready to Deliver'].includes(normalizeStatus(o.status))).length, icon: <FiTruck size={22} />, status: "Shipping", gradient: "linear-gradient(135deg, #f953c6 0%, #b91d73 100%)", shadow: "0 10px 32px rgba(249,83,198,0.23)", bars: [30, 48, 62, 44, 75, 58, 88] },
                    { label: "Delivered", value: orders.filter(o => normalizeStatus(o.status) === 'Delivered').length, icon: <FiCheckCircle size={22} />, status: "Delivered", gradient: "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)", shadow: "0 10px 32px rgba(17,153,142,0.28)", bars: [42, 34, 62, 55, 78, 64, 86] }
                ].map((stat) => (
                    <SummaryStatCard
                        key={stat.status}
                        {...stat}
                        value={loading ? "-" : stat.value}
                        badge="Click to filter"
                        active={activeStatus === stat.status}
                        onClick={() => setActiveStatus(stat.status)}
                    />
                ))}
            </div>

            {/* Search and Filters */}
            <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
                <div className="p-5 border-b border-gray-100 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                    <div className="order-2 flex w-full flex-wrap items-center justify-between gap-3 xl:order-2 xl:w-auto">
                        <div className="flex flex-wrap items-center gap-2">
                            <DateFilter
                                value={dateRange}
                                onChange={(value) => {
                                    setDateRange(value);
                                    setCurrentPage(1);
                                }}
                                startDate={customStart}
                                endDate={customEnd}
                                onStartDateChange={(value) => {
                                    setCustomStart(value);
                                    setCurrentPage(1);
                                }}
                                onEndDateChange={(value) => {
                                    setCustomEnd(value);
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setSearchTerm("");
                                    setDateRange("all");
                                    setCustomStart("");
                                    setCustomEnd("");
                                    setActiveStatus("All");
                                    setDeliveryTypeFilter("All");
                                    setCurrentPage(1);
                                }}
                            />
                            <select
                                value={activeStatus}
                                onChange={(e) => {
                                    setActiveStatus(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="min-w-[160px] h-11 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            >
                                {['All', 'Order Placed', 'Packing', 'Ready to Deliver', 'Shipping', 'Out for Delivery', 'Delivered', 'Cancelled'].map((status) => (
                                    <option key={status} value={status}>{status}</option>
                                ))}
                            </select>

                            <select
                                value={deliveryTypeFilter}
                                onChange={(e) => {
                                    setDeliveryTypeFilter(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="min-w-[150px] h-11 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                            >
                                {['All', 'Pickup', 'Door Delivery'].map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>

                        <div role="group" aria-label="Order display mode" className="flex h-11 items-center rounded-lg border border-gray-200 bg-gray-50 p-1">
                            <button
                                type="button"
                                onClick={() => setViewMode("table")}
                                aria-pressed={viewMode === "table"}
                                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${viewMode === "table" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                            >
                                <FiList className="h-4 w-4" /> Table
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode("cards")}
                                aria-pressed={viewMode === "cards"}
                                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${viewMode === "cards" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                            >
                                <FiGrid className="h-4 w-4" /> Cards
                            </button>
                        </div>
                    </div>

                    <div className="relative order-1 w-full xl:order-1 xl:max-w-xs">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search orders..."
                            className="w-full h-11 pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all text-sm"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* Orders Table Container */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden min-h-[400px]">
                {/* Table */}
                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-24 gap-4">
                            <div className="w-8 h-8 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                            <p className="text-gray-400 text-xs font-semibold">Loading orders...</p>
                        </div>
                    ) : viewMode === "table" ? (
                        <table className="w-full text-left border-collapse whitespace-nowrap">
                            <thead>
                                <tr className="bg-[#1b7f29] border-b border-gray-100">
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Order</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Customer</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Status</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Delivery Type</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Payment</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider">Total</th>
                                    <th className="px-5 py-4 text-xs font-semibold text-white uppercase tracking-wider text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm">
                                {currentItems.length > 0 ? (
                                    currentItems.map((order) => (
                                        <tr key={order.id} className={`transition-colors group ${order.delivery_method === 'pickup' || order.order_type === 'Pickup' ? 'bg-amber-50/30 hover:bg-amber-50/40' : 'hover:bg-blue-50/30'}`}>
                                            <td className="px-5 py-4 align-top">
                                                <div className="flex flex-col gap-0.5">
                                                    <p className="text-gray-900 font-bold">#{getOrderDisplayId(order)}</p>
                                                    <p className="text-xs text-gray-500">
                                                        {order.created_at ? new Date(order.created_at).toLocaleDateString() : 'Unknown'}
                                                    </p>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-600">
                                                        {order.customer_name?.charAt(0)?.toUpperCase() || 'C'}
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-900 font-semibold">{order.customer_name || 'Guest'}</p>
                                                        <p className="text-xs text-gray-500">{order.customer_phone || 'No phone'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <div className="flex flex-col gap-2">
                                                    <div className="relative inline-flex items-center">
                                                    <select
                                                        value={normalizeStatus(order.status)}
                                                        onChange={(e) => handleQuickStatusUpdate(order, e.target.value)}
                                                        disabled={['Delivered','Cancelled'].includes(normalizeStatus(order.status))}
                                                        className={`appearance-none cursor-pointer pl-8 pr-8 py-1.5 rounded-lg text-xs font-semibold border border-transparent outline-none transition-all hover:border-gray-300 focus:ring-2 focus:ring-blue-100 ${getStatusStyle(order.status)} ${['Delivered','Cancelled'].includes(normalizeStatus(order.status)) ? 'opacity-60 cursor-not-allowed' : ''}`}
                                                    >
                                                        {getStatusOptions(order).map(status => (
                                                            <option key={status} value={status}>{status}</option>
                                                        ))}
                                                    </select>
                                                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none opacity-60">
                                                        {getStatusIcon(order.status)}
                                                    </div>
                                                    <FiChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none opacity-60" />
                                                </div>

                                                    {/* Tracking Info */}
                                                    {order.status === 'Shipping' && order.tracking_number && (
                                                        <div className="hidden group-hover:flex flex-col gap-0.5 px-3 py-2 bg-amber-50 rounded-lg border border-amber-100/50 mt-1 max-w-[200px]">
                                                            <p className="text-xs font-semibold text-amber-700 truncate" title={`${order.courier_name}: ${order.tracking_number}`}>
                                                                {order.courier_name}: {order.tracking_number}
                                                            </p>
                                                            {order.shipped_at && (
                                                                <p className="text-[10px] text-amber-600">
                                                                    {new Date(order.shipped_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Cancellation Info */}
                                                    {order.status === 'Cancelled' && (
                                                        <div className="flex flex-col gap-0.5 px-3 py-2 bg-red-50 rounded-lg border border-red-100/50 mt-1 max-w-[200px]">
                                                            <p className="text-xs font-semibold text-red-700 truncate" title={order.cancellation_reason}>
                                                                {order.cancellation_reason || 'No reason'}
                                                            </p>
                                                            {order.cancelled_at && (
                                                                <p className="text-[10px] text-red-600">
                                                                    {new Date(order.cancelled_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${order.delivery_method === 'pickup' || order.order_type === 'Pickup' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-cyan-50 text-cyan-700 border-cyan-200'}`}>
                                                    {order.delivery_method === 'pickup' || order.order_type === 'Pickup' ? 'Pickup' : 'Door Delivery'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <span className="text-gray-600 text-xs font-medium px-2 py-1 rounded-md bg-gray-100 border border-gray-200">
                                                    {order.payment_method || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <span className="font-bold text-gray-900">{formatPrice(order.total_amount)}</span>
                                            </td>
                                            <td className="px-5 py-4 align-top text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Link
                                                        to={`/admin/orders/${order.id}`}
                                                        state={{ autoPrint: true }}
                                                        className="p-2 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg transition-all"
                                                        title="Print Invoice"
                                                    >
                                                        <FiPrinter className="w-4 h-4" />
                                                    </Link>
                                                    <Link
                                                        to={`/admin/orders/${order.id}`}
                                                        className="p-2 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg transition-all"
                                                        title="View Details"
                                                    >
                                                        <FiEye className="w-4 h-4" />
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="px-5 py-16 text-center">
                                            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-300">
                                                <FiPackage className="w-6 h-6" />
                                            </div>
                                            <p className="text-gray-500 font-medium text-sm">No orders found matching your criteria</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 2xl:grid-cols-3">
                            {currentItems.length > 0 ? currentItems.map((order) => {
                                const isPickup = order.delivery_method === "pickup" || order.order_type === "Pickup";
                                const isTerminalStatus = ["Delivered", "Cancelled"].includes(normalizeStatus(order.status));

                                return (
                                    <article key={order.id} className="flex flex-col gap-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-bold text-gray-900">#{getOrderDisplayId(order)}</p>
                                                <p className="mt-1 text-xs text-gray-500">
                                                    {order.created_at ? new Date(order.created_at).toLocaleDateString() : "Unknown"}
                                                </p>
                                            </div>
                                            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${isPickup ? "border-amber-200 bg-amber-50 text-amber-700" : "border-cyan-200 bg-cyan-50 text-cyan-700"}`}>
                                                {isPickup ? "Pickup" : "Door Delivery"}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-600">
                                                {order.customer_name?.charAt(0)?.toUpperCase() || "C"}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate font-semibold text-gray-900">{order.customer_name || "Guest"}</p>
                                                <p className="truncate text-xs text-gray-500">{order.customer_phone || "No phone"}</p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-gray-400">Status</p>
                                                <div className="relative inline-flex max-w-full items-center">
                                                    <select
                                                        value={normalizeStatus(order.status)}
                                                        onChange={(e) => handleQuickStatusUpdate(order, e.target.value)}
                                                        disabled={isTerminalStatus}
                                                        className={`max-w-full appearance-none rounded-lg border border-transparent py-1.5 pl-8 pr-7 text-xs font-semibold outline-none transition-all hover:border-gray-300 focus:ring-2 focus:ring-blue-100 ${getStatusStyle(order.status)} ${isTerminalStatus ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                                                    >
                                                        {getStatusOptions(order).map((status) => (
                                                            <option key={status} value={status}>{status}</option>
                                                        ))}
                                                    </select>
                                                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60">
                                                        {getStatusIcon(order.status)}
                                                    </span>
                                                    <FiChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
                                                </div>
                                            </div>
                                            <div>
                                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-gray-400">Payment</p>
                                                <span className="inline-block rounded-md border border-gray-200 bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
                                                    {order.payment_method || "N/A"}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-gray-400">Total</p>
                                                <p className="font-bold text-gray-900">{formatPrice(order.total_amount)}</p>
                                            </div>
                                        </div>

                                        {normalizeStatus(order.status) === "Shipping" && order.tracking_number && (
                                            <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                                                {order.courier_name || "Courier"} · {order.tracking_number}
                                            </p>
                                        )}
                                        {normalizeStatus(order.status) === "Cancelled" && (
                                            <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                                                {order.cancellation_reason || "No cancellation reason"}
                                            </p>
                                        )}

                                        <div className="mt-auto flex justify-end gap-2 border-t border-gray-100 pt-3">
                                            <Link
                                                to={`/admin/orders/${order.id}`}
                                                state={{ autoPrint: true }}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
                                            >
                                                <FiPrinter className="h-4 w-4" /> Print
                                            </Link>
                                            <Link
                                                to={`/admin/orders/${order.id}`}
                                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                                            >
                                                <FiEye className="h-4 w-4" /> Details
                                            </Link>
                                        </div>
                                    </article>
                                );
                            }) : (
                                <div className="col-span-full py-16 text-center">
                                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
                                        <FiPackage className="h-6 w-6" />
                                    </div>
                                    <p className="text-sm font-medium text-gray-500">No orders found matching your criteria</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="p-8 border-t border-gray-50 flex flex-col sm:flex-row items-center justify-between bg-gray-50/30 gap-4">

                    {totalPages > 1 && (
                        <div className="flex items-center gap-2">
                            <button
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-blue-600 disabled:opacity-50 transition-all border border-gray-200 rounded-lg bg-white"
                                >
                                    Previous
                                </button>
                                <div className="flex items-center gap-1 overflow-x-auto max-w-[120px] sm:max-w-none hide-scrollbar">
                                    {[...Array(totalPages)].map((_, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setCurrentPage(i + 1)}
                                            className={`min-w-[32px] h-8 rounded-lg text-xs font-semibold transition-all ${currentPage === i + 1 ? "bg-blue-600 text-white shadow-md shadow-blue-600/20" : "text-gray-600 hover:bg-gray-100 bg-white border border-gray-200"}`}
                                        >
                                            {i + 1}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-blue-600 disabled:opacity-50 transition-all border border-gray-200 rounded-lg bg-white"
                                >
                                    Next
                                </button>
                        </div>
                    )}
                </div>
            </div>
            {/* Logistics Pipeline Modal */}
            {showModal && createPortal(
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300"
                        onClick={() => setShowModal(false)}
                    />
                    <div className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className={`relative p-8 pr-16 ${modalData.status === 'Cancelled' ? 'bg-red-600' : 'bg-[#042f1a]'} text-white`}>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                aria-label="Close popup"
                                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                            >
                                <FiX size={20} />
                            </button>
                            <h3 className="text-xl font-black tracking-tight">{modalData.status} Pipeline Meta</h3>
                            <p className="text-[10px] font-bold opacity-60 uppercase tracking-widest mt-1 italic">Order Ref: #{modalData.orderReference}</p>
                        </div>

                        <form onSubmit={handleModalSubmit} className="p-8 space-y-6">
                            {modalData.status === 'Shipping' ? (
                                <>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Docket Number / AWB</label>
                                        <input
                                            required
                                            type="text"
                                            className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-blue-500/20 transition-all outline-none font-bold"
                                            placeholder="Enter Tracking ID..."
                                            value={modalData.tracking}
                                            onChange={(e) => setModalData(p => ({ ...p, tracking: e.target.value }))}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Courier Intelligence Unit</label>
                                        <input
                                            required
                                            type="text"
                                            className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-blue-500/20 transition-all outline-none font-bold"
                                            placeholder="e.g. BlueDart, Delhivery..."
                                            value={modalData.courier}
                                            onChange={(e) => setModalData(p => ({ ...p, courier: e.target.value }))}
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest ml-1">Cancellation Rationale</label>
                                    <textarea
                                        required
                                        rows="4"
                                        className="w-full px-5 py-4 bg-gray-50 border-2 border-transparent rounded-2xl focus:bg-white focus:border-red-500/20 transition-all outline-none font-bold resize-none"
                                        placeholder="Reason for order termination..."
                                        value={modalData.reason}
                                        onChange={(e) => setModalData(p => ({ ...p, reason: e.target.value }))}
                                    />
                                </div>
                            )}

                            <div className="flex gap-4 -mx-8 -mb-8 px-8 py-6 bg-[#042f1a]">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="flex-1 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] border-2 border-white/30 text-white hover:bg-white/10 transition-all"
                                >
                                    Abort
                                </button>
                                <button
                                    type="submit"
                                    className={`flex-1 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] text-white shadow-lg transition-all active:scale-95 ${modalData.status === 'Cancelled' ? 'bg-red-600 shadow-red-500/20 hover:bg-red-500' : 'bg-blue-600 shadow-blue-500/20 hover:bg-blue-500'}`}
                                >
                                    Sync Pipeline
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Orders;
