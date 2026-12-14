import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiRefreshCw, FiTag, FiCheckCircle, FiXCircle, FiList, FiGrid } from "react-icons/fi";
import { toast } from "react-hot-toast";
import Select from "react-select";
import api from "../../api";
import Loader from "../../Components/CommenComponents/Loader";
import SummaryStatCard from "../SummaryStatCard";
import DateFilter from "../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../dateFilterUtils";
import { useAdminDialog } from "../AdminDialogContext";
import AdminPagination from "../AdminPagination";

const Coupons = () => {
  const { confirm } = useAdminDialog();
  const [coupons, setCoupons] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentCoupon, setCurrentCoupon] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [dateRange, setDateRange] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    discount_type: "percentage",
    discount_value: "",
    min_order_value: "0",
    start_date: "",
    expiry_date: "",
    usage_limit_global: "",
    usage_limit_per_customer: "1",
    status: "active",
    coupon_scope: "all",
    applicable_product_ids: [],
    applicable_category_ids: [],
    applicable_subcategory_ids: []
  });

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/coupons');
      if (data.success) {
        setCoupons(data.coupons);
      }
    } catch (err) {
      toast.error('Failed to fetch coupons');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products').catch(() => ({ data: [] })),
        api.get('/categories').catch(() => ({ data: [] }))
      ]);

      const allFoods = Array.isArray(prodRes.data) ? prodRes.data : [];
      const prodList = allFoods.map(p => ({ 
        value: p.id, 
        label: p.name || 'Product' 
      }));
      setProducts(prodList);

      const allCategories = Array.isArray(catRes.data) ? catRes.data : [];
      const catList = allCategories.map(c => ({ value: c.id, label: c.name || `Category ${c.id}` }));
      setCategories(catList);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCoupons();
    fetchOptions();
  }, []);

  const handleOpenModal = (coupon = null) => {
    if (coupon) {
      setCurrentCoupon(coupon);
      setFormData({
        ...coupon,
        start_date: new Date(coupon.start_date).toISOString().slice(0, 16),
        expiry_date: new Date(coupon.expiry_date).toISOString().slice(0, 16),
      });
    } else {
      setCurrentCoupon(null);
      setFormData({
        code: "",
        name: "",
        description: "",
        discount_type: "percentage",
        discount_value: "",
        min_order_value: "0",
        start_date: "",
        expiry_date: "",
        usage_limit_global: "",
        usage_limit_per_customer: "1",
        status: "active",
        coupon_scope: "all",
        applicable_product_ids: [],
        applicable_category_ids: [],
        applicable_subcategory_ids: []
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCurrentCoupon(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (selectedOptions, field) => {
    setFormData(prev => ({
      ...prev,
      [field]: selectedOptions ? selectedOptions.map(opt => opt.value) : []
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        start_date: formData.start_date.replace('T', ' ') + ':00',
        expiry_date: formData.expiry_date.replace('T', ' ') + ':00',
      };

      if (currentCoupon) {
        const { data } = await api.put(`/coupons/${currentCoupon.id}`, payload);
        if (data.success) toast.success('Coupon updated successfully');
      } else {
        const { data } = await api.post('/coupons', payload);
        if (data.success) toast.success('Coupon created successfully');
      }
      fetchCoupons();
      handleCloseModal();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleDelete = async (id) => {
    const confirmed = await confirm({
      title: "Delete Coupon",
      message: "Are you sure you want to delete this coupon?",
      confirmText: "Delete",
      variant: "danger",
    });
    if (confirmed) {
      try {
        const { data } = await api.delete(`/coupons/${id}`);
        if (data.success) {
          toast.success("Coupon deleted successfully");
          fetchCoupons();
        }
      } catch (err) {
        toast.error("Failed to delete coupon");
      }
    }
  };

  const [nowMs] = useState(() => Date.now());

  const isCouponExpired = (coupon) => {
    if (!coupon?.expiry_date) return false;
    const exp = new Date(coupon.expiry_date);
    if (Number.isNaN(exp.getTime())) return false;
    const endOfDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate(), 23, 59, 59, 999);
    return nowMs > endOfDay.getTime();
  };

  const getCouponDisplayStatus = (coupon) => {
    if (isCouponExpired(coupon)) return "expired";
    return coupon?.status || "inactive";
  };

  const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
  const filteredCoupons = coupons.filter(c => {
    const q = String(searchTerm || "").toLowerCase();
    const code = String(c?.code || "").toLowerCase();
    const name = String(c?.name || "").toLowerCase();
    return (code.includes(q) || name.includes(q)) &&
      isDateWithinRange(c.expiry_date, dateBounds);
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredCoupons.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentCoupons = filteredCoupons.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const clearListFilters = () => {
    setSearchTerm("");
    setDateRange("all");
    setCustomStart("");
    setCustomEnd("");
  };

  if (loading) return <Loader />;

  const totalCount = coupons.length;
  const activeCount = coupons.filter(c => c.status === 'active' && !isCouponExpired(c)).length;
  const inactiveCount = coupons.filter(c => c.status !== 'active' || isCouponExpired(c)).length;
  const totalUsage = coupons.reduce((total, coupon) => total + (Number(coupon.usage_count) || 0), 0);

  return (
    <div className="space-y-6 pb-10 font-sans text-gray-900">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-8">
        <div className="flex items-center gap-5">
          <div>
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">Coupons Management</h1>
            <p className="max-w-2xl text-sm text-gray-500 mt-0.5">Premium dashboard for managing discount codes, validity, and usage limits.</p>
          </div>
        </div>

      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryStatCard
          label="Total Coupons"
          value={totalCount}
          icon={<FiTag size={22} />}
          gradient="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
          shadow="0 10px 32px rgba(17,153,142,0.28)"
          badge="All discount codes"
        />
        <SummaryStatCard
          label="Active Coupons"
          value={activeCount}
          icon={<FiCheckCircle size={22} />}
          gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)"
          shadow="0 10px 32px rgba(71,118,230,0.28)"
          badge="Currently enabled"
        />
        <SummaryStatCard
          label="Inactive Coupons"
          value={inactiveCount}
          icon={<FiXCircle size={22} />}
          gradient="linear-gradient(135deg, #f953c6 0%, #b91d73 100%)"
          shadow="0 10px 32px rgba(249,83,198,0.23)"
          badge="Currently disabled"
        />
        <SummaryStatCard
          label="Total Redemptions"
          value={totalUsage}
          icon={<FiRefreshCw size={22} />}
          gradient="linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
          shadow="0 10px 32px rgba(240,150,30,0.25)"
          badge="Coupon uses"
          darkText
        />
      </div>

      {/* Toolbar: Search, filters, and actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-gray-200 p-4 rounded-2xl shadow-sm mb-6">
        <div className="relative flex-1 max-w-xl w-full">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search coupons by code or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-14 w-full pl-11 pr-4 bg-gray-50 border border-gray-200 rounded-xl outline-none font-medium text-gray-900 text-sm focus:bg-white focus:border-[#3a8b28] focus:ring-2 focus:ring-[#3a8b28]/20 transition-all placeholder:text-gray-400"
          />
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-3 xl:ml-auto xl:w-auto">
          <DateFilter
            value={dateRange}
            onChange={setDateRange}
            startDate={customStart}
            endDate={customEnd}
            onStartDateChange={setCustomStart}
            onEndDateChange={setCustomEnd}
            onClear={clearListFilters}
          />
          <button
            type="button"
            onClick={() => handleOpenModal()}
            className="admin-primary-button inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#3a8b28] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#317a22] active:scale-95"
          >
            <FiPlus className="w-4 h-4" /> Add New Coupon
          </button>
          <div className="flex h-14 bg-gray-100 border border-gray-200 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={`p-2.5 rounded-lg transition ${viewMode === "table" ? "bg-white text-[#3a8b28] shadow-sm font-bold" : "text-gray-500 hover:text-gray-700"}`}
              title="Table View"
              aria-label="Table view"
            >
              <FiList className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-pressed={viewMode === "card"}
              className={`p-2.5 rounded-lg transition ${viewMode === "card" ? "bg-white text-[#3a8b28] shadow-sm font-bold" : "text-gray-500 hover:text-gray-700"}`}
              title="Card View"
              aria-label="Card view"
            >
              <FiGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content View */}
      {viewMode === "table" ? (
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm animate-in fade-in duration-200">
        <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-[#1b7f29]">
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Code</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Name</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Discount</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Validity</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Usage</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider">Scope</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider text-center">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-white uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-slate-500 font-semibold">
                    No coupons found. Create one to get started.
                  </td>
                </tr>
              ) : (
                currentCoupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="inline-flex px-3 py-1 bg-gray-100 text-gray-800 font-bold text-xs rounded-lg border border-gray-200">
                        {coupon.code}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{coupon.name}</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1 max-w-[200px] truncate">{coupon.description}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-black text-blue-600 text-sm">
                        {coupon.discount_type === 'percentage' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-semibold text-slate-600">Start: {new Date(coupon.start_date).toLocaleDateString()}</div>
                      <div className="text-xs font-semibold text-slate-600 mt-1">End: {new Date(coupon.expiry_date).toLocaleDateString()}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold text-slate-700">{coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : 'used'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold text-slate-700 capitalize">
                        {coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {(() => {
                        const displayStatus = getCouponDisplayStatus(coupon);
                        return (
                          <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg border ${displayStatus === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                            {displayStatus}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleOpenModal(coupon)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition mr-2">
                        <FiEdit className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(coupon.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition">
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-in fade-in duration-200">
          {filteredCoupons.length === 0 ? (
            <div className="col-span-full p-8 bg-white rounded-2xl text-center text-slate-500 font-semibold shadow-sm border border-slate-100">
              No coupons found. Create one to get started.
            </div>
          ) : (
            currentCoupons.map((coupon) => (
              <div key={coupon.id} className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-md transition border border-slate-100 flex flex-col gap-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <span className="inline-flex px-3 py-1 bg-gray-100 text-gray-800 font-bold text-xs rounded-lg border border-gray-200 mb-3">
                      {coupon.code}
                    </span>
                    <h3 className="font-black text-slate-800 text-lg leading-tight">{coupon.name}</h3>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1 line-clamp-2">{coupon.description}</p>
                  </div>
                  {(() => {
                    const displayStatus = getCouponDisplayStatus(coupon);
                    return (
                      <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg border flex-shrink-0 ${displayStatus === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                        {displayStatus}
                      </span>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100 mt-2">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Discount</p>
                    <div className="font-black text-blue-600">
                      {coupon.discount_type === 'percentage' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Scope</p>
                    <div className="font-bold text-slate-700 text-sm capitalize">{coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}</div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Usage</p>
                    <div className="font-bold text-slate-700 text-sm">{coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : ''}</div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Valid Until</p>
                    <div className="font-bold text-slate-700 text-sm">{new Date(coupon.expiry_date).toLocaleDateString()}</div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-auto pt-2">
                  <button onClick={() => handleOpenModal(coupon)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition">
                    <FiEdit className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(coupon.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition">
                    <FiTrash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <AdminPagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredCoupons.length}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        itemLabel="coupons"
      />

      {isModalOpen && createPortal(
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[10000] p-4">
          <div className="bg-white rounded-[3rem] w-full max-w-3xl max-h-[95vh] overflow-hidden flex flex-col shadow-2xl relative z-[10000] animate-in zoom-in-95 slide-in-from-bottom-8 duration-500">
            <div className="bg-[#042f1a] p-8 text-white relative flex-shrink-0">
              <div className="absolute right-0 top-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
              <div className="relative flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-[900] tracking-tight uppercase">{currentCoupon ? 'Edit Coupon' : 'Create New Coupon'}</h3>
                  <p className="text-[10px] font-black opacity-80 uppercase tracking-widest mt-1">Manage discount settings and limits</p>
                </div>
                <button type="button" onClick={handleCloseModal} aria-label="Close coupon form" className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all text-xl font-bold">
                  &times;
                </button>
              </div>
            </div>
            
            <div className="p-8 overflow-y-auto flex-1 bg-white">
              <form id="couponForm" onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Coupon Code *</label>
                    <input required type="text" name="code" value={formData.code} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" placeholder="e.g. SUMMER50" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Coupon Name *</label>
                    <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" placeholder="e.g. Summer Special Sale" />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Description</label>
                    <textarea name="description" value={formData.description} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 transition-all font-black text-black text-sm resize-none" rows="2" placeholder="Brief description of the coupon..."></textarea>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Discount Type *</label>
                    <select required name="discount_type" value={formData.discount_type} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Discount Value *</label>
                    <input required type="number" step="0.01" name="discount_value" value={formData.discount_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" placeholder="e.g. 50" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Min Order Value (₹)</label>
                    <input type="number" step="0.01" name="min_order_value" value={formData.min_order_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Start Date & Time *</label>
                    <input required type="datetime-local" name="start_date" value={formData.start_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Expiry Date & Time *</label>
                    <input required type="datetime-local" name="expiry_date" value={formData.expiry_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Total Usage Limit (Global)</label>
                    <input type="number" name="usage_limit_global" value={formData.usage_limit_global} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" placeholder="Leave blank for unlimited" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Usage Limit Per Customer</label>
                    <input type="number" name="usage_limit_per_customer" value={formData.usage_limit_per_customer} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm" min="1" />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Status</label>
                    <select name="status" value={formData.status} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 p-6 border-2 border-dashed border-blue-100 rounded-[2rem] bg-blue-50/30 shadow-sm">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Coupon Applies To *</label>
                    <select name="coupon_scope" value={formData.coupon_scope} onChange={handleChange} className="w-full bg-white border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/5 transition-all font-black text-black text-sm mb-4 shadow-sm">
                      <option value="all">All Products (Global)</option>
                      <option value="first_order_only">First Order Only</option>
                      <option value="new_customers_only">New Customers Only</option>
                      <option value="specific_products">Specific Product(s)</option>
                      <option value="specific_categories">Specific Category(s)</option>
                    </select>

                    {formData.coupon_scope === 'specific_products' && (
                      <div className="mb-4 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Select Products</label>
                        <Select 
                          isMulti 
                          options={products} 
                          value={products.filter(p => formData.applicable_product_ids.includes(p.value))}
                          onChange={(opts) => handleSelectChange(opts, 'applicable_product_ids')}
                          className="react-select-container text-black"
                          classNamePrefix="react-select"
                          placeholder="Search and select products..."
                          styles={{
                            option: (provided) => ({ ...provided, color: '#000' }),
                            singleValue: (provided) => ({ ...provided, color: '#000' }),
                            multiValueLabel: (provided) => ({ ...provided, color: '#000' })
                          }}
                        />
                      </div>
                    )}

                    {formData.coupon_scope === 'specific_categories' && (
                      <div className="mb-4 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Select Categories</label>
                        <Select 
                          isMulti 
                          options={categories} 
                          value={categories.filter(c => formData.applicable_category_ids.includes(c.value))}
                          onChange={(opts) => handleSelectChange(opts, 'applicable_category_ids')}
                          className="react-select-container text-black"
                          classNamePrefix="react-select"
                          placeholder="Search and select categories..."
                          styles={{
                            option: (provided) => ({ ...provided, color: '#000' }),
                            singleValue: (provided) => ({ ...provided, color: '#000' }),
                            multiValueLabel: (provided) => ({ ...provided, color: '#000' })
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-8 flex justify-end gap-3 bg-[#042f1a]">
              <button type="button" onClick={handleCloseModal} className="px-8 py-3.5 rounded-2xl font-[900] text-white/80 bg-white/10 hover:bg-white/20 transition-all uppercase tracking-widest text-xs">Cancel</button>
              <button form="couponForm" type="submit" className="admin-primary-button px-8 py-3.5 rounded-2xl font-[900] text-white bg-[#1b7f29] hover:bg-[#166321] shadow-xl shadow-green-900/20 transition-all uppercase tracking-widest text-xs flex items-center gap-2">Save Coupon</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Coupons;
