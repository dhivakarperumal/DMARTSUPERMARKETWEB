import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api";
import SummaryStatCard from "../SummaryStatCard";
import DateFilter from "../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../dateFilterUtils";
import {
    FiDownload,
    FiSearch,
    FiEye,
    FiPrinter,
    FiCreditCard,
    FiFileText,
    FiTrendingUp,
    FiPlus,
    FiList,
    FiGrid,
    FiChevronLeft,
    FiChevronRight,
    FiShoppingBag,
    FiTruck
} from "react-icons/fi";

const Billing = () => {
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    // New states for requested features
    const [searchTerm, setSearchTerm] = useState("");
    const [dateRange, setDateRange] = useState("all");
    const [customStart, setCustomStart] = useState("");
    const [customEnd, setCustomEnd] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [viewMode, setViewMode] = useState("table");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                const res = await api.get("/orders");
                const orderData = Array.isArray(res.data) ? res.data : (res.data?.data || []);
                // Fetch ALL orders, don't filter just for shop here
                setOrders(orderData);
            } catch (error) {
                console.error("Failed to fetch orders:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchOrders();
    }, []);

    const getStatusStyle = (status) => {
        switch (status) {
            case "Paid": return "bg-emerald-100 text-emerald-700";
            case "Delivered": return "bg-blue-100 text-blue-700";
            case "Pending": return "bg-amber-100 text-amber-700";
            case "Overdue": return "bg-red-100 text-red-700";
            default: return "bg-gray-100 text-gray-700";
        }
    };

    // Calculate Amount - delivery amount only calculated for online
    const calculateAmount = (order) => {
        let baseAmount = parseFloat(order.total_amount) || 0;
        const type = (order.order_type || "Shop").toString().toLowerCase();
        
        if (type === "online") {
            const delivery = parseFloat(order.delivery_charge || order.delivery_fee || 0);
            baseAmount += delivery;
        }
        
        return baseAmount.toFixed(2);
    };

    // Filtering & Searching Logic
    const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
    const filteredOrders = orders.filter((order) => {
        const type = (order.order_type || "Shop").toString().toLowerCase();
        
        // Always enforce Shop only
        if (type !== "shop") {
            return false;
        }
        
        // 2. Search Filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const matchesId = order.order_id?.toString().toLowerCase().includes(term);
            const matchesName = order.customer_name?.toLowerCase().includes(term);
            if (!matchesId && !matchesName) return false;
        }

        const status = (order.status || "Paid").toString().toLowerCase();
        if (statusFilter && status !== statusFilter.toLowerCase()) {
            return false;
        }

        if (!isDateWithinRange(order.created_at, dateBounds)) return false;

        return true;
    });

    // Pagination Logic
    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);

    // Reset pagination to 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, dateRange, customStart, customEnd, statusFilter]);

    // Calculate Dynamic Stats for Shop Orders
    const shopOrders = orders.filter((o) => {
        const type = (o.order_type || "Shop").toString().toLowerCase();
        return type === "shop";
    });
    const statusOptions = [...new Set(shopOrders.map((order) => (order.status || "Paid").toString()))];

    const stats = shopOrders.reduce((acc, order) => {
        const amount = parseFloat(order.total_amount) || 0;
        const status = order.status || "Paid";
        
        if (status === "Paid" || status === "Delivered") {
            acc.revenue += amount;
        } else if (status === "Pending") {
            acc.pending += amount;
            acc.unpaidCount += 1;
        } else if (status === "Overdue") {
            acc.overdue += amount;
            acc.unpaidCount += 1;
        }
        return acc;
    }, { revenue: 0, pending: 0, overdue: 0, unpaidCount: 0 });

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Billing & Orders</h1>
                    <p className="text-sm text-gray-500 font-medium mt-1">Manage all your Shop and Online billing</p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all shadow-sm">
                        <FiFileText /> Generate Report
                    </button>
                    <button 
                        onClick={() => navigate("/admin/billing/create")}
                        className="admin-primary-button flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-100">
                        <FiPlus /> New Bill
                    </button>
                </div>
            </div>

            {/* Billing Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <SummaryStatCard
                    label="Total Revenue"
                    value={`₹${stats.revenue.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}`}
                    icon={<FiTrendingUp size={22} />}
                    gradient="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
                    shadow="0 10px 32px rgba(17,153,142,0.28)"
                    badge="Shop orders only"
                />
                <SummaryStatCard
                    label="Pending Payouts"
                    value={`₹${stats.pending.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}`}
                    icon={<FiCreditCard size={22} />}
                    gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)"
                    shadow="0 10px 32px rgba(71,118,230,0.28)"
                    badge="Available to collect"
                />
                <SummaryStatCard
                    label="Unpaid Invoices"
                    value={stats.unpaidCount}
                    icon={<FiFileText size={22} />}
                    gradient="linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
                    shadow="0 10px 32px rgba(240,150,30,0.25)"
                    badge={`₹${stats.overdue.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 })} overdue`}
                    darkText
                />
            </div>

            {/* Invoices Section */}
            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-3 md:p-4 flex flex-col gap-3 xl:flex-row xl:items-center">
                <div className="relative w-full sm:w-80 sm:flex-none">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                    <input
                        type="text"
                        placeholder="Search by ID or Name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:bg-white focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all text-sm"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter orders by status"
                        className="h-11 w-36 rounded-xl border border-gray-100 bg-gray-50 px-3 text-sm font-semibold text-slate-600 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
                    >
                        <option value="">All statuses</option>
                        {statusOptions.map((status) => (
                            <option key={status} value={status}>{status}</option>
                        ))}
                    </select>
                    <DateFilter
                        value={dateRange}
                        onChange={setDateRange}
                        startDate={customStart}
                        endDate={customEnd}
                        onStartDateChange={setCustomStart}
                        onEndDateChange={setCustomEnd}
                        onClear={() => {
                            setSearchTerm("");
                            setDateRange("all");
                            setCustomStart("");
                            setCustomEnd("");
                            setStatusFilter("");
                        }}
                    />
                    <div className="flex items-center bg-gray-100 p-1 rounded-xl shrink-0">
                        <button
                            onClick={() => setViewMode("table")}
                            className={`p-2 rounded-lg transition-all ${viewMode === "table" ? "bg-white text-blue-600 shadow-sm" : "text-gray-400 hover:text-slate-600"}`}
                            title="Table View"
                        >
                            <FiList size={18} />
                        </button>
                        <button
                            onClick={() => setViewMode("card")}
                            className={`p-2 rounded-lg transition-all ${viewMode === "card" ? "bg-white text-blue-600 shadow-sm" : "text-gray-400 hover:text-slate-600"}`}
                            title="Card View"
                        >
                            <FiGrid size={18} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white  rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">

                {/* Main Content Area */}
                <div className="flex-1">
                    {loading ? (
                        <div className="text-center py-20 font-bold text-gray-400 animate-pulse">Loading orders...</div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="text-center py-20 font-bold text-gray-400">No orders found matching criteria</div>
                    ) : viewMode === "table" ? (
                        /* TABLE MODE */
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-separate border-spacing-0">
                                <thead>
                                    <tr className="bg-[#1b7f29]">
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider first:rounded-l-2xl">Order</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Type</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Date</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Customer</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Payment</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Status</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider">Amount</th>
                                        <th className="px-8 py-4 text-xs font-bold text-white uppercase tracking-wider text-right last:rounded-r-2xl">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {currentItems.map((order) => {
                                        const type = (order.order_type || "Shop").toString();
                                        const isOnline = type.toLowerCase() === "online";
                                        
                                        return (
                                            <tr key={order.id} className="hover:bg-blue-50/20 transition-colors">
                                                <td className="px-8 py-6 font-bold text-slate-800">{order.order_id}</td>
                                                <td className="px-8 py-6">
                                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${isOnline ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                                                        {isOnline ? <FiTruck size={12} /> : <FiShoppingBag size={12} />}
                                                        {type}
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6 text-sm text-gray-500">{new Date(order.created_at).toLocaleDateString()}</td>
                                                <td className="px-8 py-6 font-bold text-slate-700">{order.customer_name || 'N/A'}</td>
                                                <td className="px-8 py-6">
                                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
                                                        <FiCreditCard /> {order.payment_method || 'Cash'}
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusStyle(order.status)}`}>
                                                        {order.status || 'Paid'}
                                                    </span>
                                                </td>
                                                <td className="px-8 py-6 font-bold text-slate-800">
                                                    ₹{calculateAmount(order)}
                                                </td>
                                                <td className="px-8 py-6">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button className="p-2 text-blue-500 hover:bg-blue-100 rounded-lg transition-all" title="Download">
                                                            <FiDownload size={16} />
                                                        </button>
                                                        <Link
                                                            to={`/admin/orders/${order.id}`}
                                                            state={{ autoPrint: true }}
                                                            className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all"
                                                            title="Print Invoice"
                                                            aria-label="Print invoice"
                                                        >
                                                            <FiPrinter size={16} />
                                                        </Link>
                                                        <Link
                                                            to={`/admin/orders/${order.id}`}
                                                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                                            title="View Details"
                                                            aria-label="View order details"
                                                        >
                                                            <FiEye size={16} />
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        /* CARD MODE */
                        <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 bg-gray-50/30">
                            {currentItems.map((order) => {
                                const type = (order.order_type || "Shop").toString();
                                const isOnline = type.toLowerCase() === "online";
                                
                                return (
                                    <div key={order.id} className="bg-white border border-gray-100 rounded-[1.5rem] p-6 shadow-sm hover:shadow-lg transition-shadow">
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-bold mb-3 ${isOnline ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                                                    {isOnline ? <FiTruck size={10} /> : <FiShoppingBag size={10} />}
                                                    {type}
                                                </span>
                                                <h4 className="text-lg font-black text-slate-800">{order.order_id}</h4>
                                                <p className="text-xs font-bold text-gray-400 mt-1">{new Date(order.created_at).toLocaleDateString()}</p>
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusStyle(order.status)}`}>
                                                {order.status || 'Paid'}
                                            </span>
                                        </div>
                                        
                                        <div className="space-y-3 mt-5">
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-gray-500">Customer</span>
                                                <span className="font-bold text-slate-700">{order.customer_name || 'N/A'}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-sm">
                                                <span className="text-gray-500">Payment</span>
                                                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                                                    <FiCreditCard className="text-gray-400" /> {order.payment_method || 'Cash'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-between">
                                            <div className="flex gap-2">
                                                <button className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition-colors">
                                                    <FiDownload size={16} />
                                                </button>
                                                <Link
                                                    to={`/admin/orders/${order.id}`}
                                                    state={{ autoPrint: true }}
                                                    className="p-2.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl transition-colors"
                                                    title="Print Invoice"
                                                    aria-label="Print invoice"
                                                >
                                                    <FiPrinter size={16} />
                                                </Link>
                                                <Link
                                                    to={`/admin/orders/${order.id}`}
                                                    className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition-colors"
                                                    title="View Details"
                                                    aria-label="View order details"
                                                >
                                                    <FiEye size={16} />
                                                </Link>
                                            </div>
                                            <span className="text-xl font-black text-slate-800">₹{calculateAmount(order)}</span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* Pagination Controls */}
                {totalPages > 0 && (
                    <div className="p-4 md:p-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white">
                        <span className="text-sm font-bold text-gray-400">
                            Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredOrders.length)} of {filteredOrders.length} orders
                        </span>
                        
                        <div className="flex items-center gap-1.5">
                            <button 
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="p-2 border border-gray-100 text-gray-500 rounded-xl hover:bg-gray-50 hover:text-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            >
                                <FiChevronLeft size={18} />
                            </button>
                            
                            <div className="flex items-center gap-1 px-2">
                                {Array.from({ length: totalPages }).map((_, idx) => {
                                    const pageNum = idx + 1;
                                    if (
                                        totalPages <= 7 ||
                                        pageNum === 1 || 
                                        pageNum === totalPages ||
                                        (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)
                                    ) {
                                        return (
                                            <button
                                                key={pageNum}
                                                onClick={() => setCurrentPage(pageNum)}
                                                className={`w-9 h-9 flex items-center justify-center rounded-xl text-sm font-bold transition-all ${
                                                    currentPage === pageNum 
                                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100' 
                                                    : 'text-gray-500 hover:bg-gray-50 hover:text-slate-800'
                                                }`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    } else if (
                                        (pageNum === 2 && currentPage > 3) ||
                                        (pageNum === totalPages - 1 && currentPage < totalPages - 2)
                                    ) {
                                        return <span key={pageNum} className="w-6 text-center text-gray-400">...</span>;
                                    }
                                    return null;
                                })}
                            </div>

                            <button 
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="p-2 border border-gray-100 text-gray-500 rounded-xl hover:bg-gray-50 hover:text-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                            >
                                <FiChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Billing;
