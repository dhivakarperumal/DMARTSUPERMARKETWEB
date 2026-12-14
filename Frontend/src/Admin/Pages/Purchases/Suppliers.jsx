import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "../../../api";
import DateFilter from "../../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../../dateFilterUtils";
import AdminPagination from "../../AdminPagination";
import SummaryStatCard from "../../SummaryStatCard";
import { FiUsers, FiPlus, FiSearch, FiEdit2, FiTrash2, FiX, FiCheck, FiBook, FiDownload, FiCheckCircle, FiCreditCard, FiAlertCircle } from "react-icons/fi";
import { toast } from "react-hot-toast";

const EMPTY_FORM = {
  supplier_name: "", company_name: "", contact_person: "", mobile: "", alt_mobile: "",
  email: "", gst_number: "", pan_number: "", address: "", city: "", state: "",
  country: "India", pincode: "", bank_name: "", account_number: "", ifsc_code: "",
  upi_id: "", payment_terms: "", credit_days: "", credit_limit: "", opening_balance: "", status: "Active"
};

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const Suppliers = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [ledgerSupplier, setLedgerSupplier] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("purchases");
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const res = await api.get("/purchases/suppliers");
      if (res.data.success) setSuppliers(res.data.suppliers);
    } catch { toast.error("Failed to load suppliers"); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchSuppliers(); }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const openAdd = () => { setEditId(null); setFormData(EMPTY_FORM); setIsModalOpen(true); };
  const openEdit = (s) => { setEditId(s.id); setFormData({ ...EMPTY_FORM, ...s }); setIsModalOpen(true); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.supplier_name) return toast.error("Supplier name is required");
    try {
      if (editId) {
        await api.put(`/purchases/suppliers/${editId}`, formData);
        toast.success("Supplier updated!");
      } else {
        await api.post("/purchases/suppliers", formData);
        toast.success("Supplier added!");
      }
      setIsModalOpen(false);
      fetchSuppliers();
    } catch (err) { toast.error(err.response?.data?.message || "Error saving supplier"); }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/purchases/suppliers/${id}`);
      toast.success("Supplier deleted");
      setDeleteConfirm(null);
      fetchSuppliers();
    } catch (err) { toast.error(err.response?.data?.message || "Cannot delete supplier"); }
  };

  const openLedger = async (supplier) => {
    setLedgerSupplier(supplier);
    setIsLedgerOpen(true);
    setLedgerLoading(true);
    setActiveTab("purchases");
    try {
      const res = await api.get(`/purchases/suppliers/${supplier.id}`);
      if (res.data.success) setLedgerData(res.data.ledger);
    } catch { toast.error("Failed to load ledger"); }
    finally { setLedgerLoading(false); }
  };

  const handleExport = async () => {
    try {
      const res = await api.get("/purchases/suppliers/export/excel", { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'suppliers.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch { toast.error("Export failed"); }
  };

  const InputField = ({ label, name, type = "text", required, placeholder }) => (
    <div className="space-y-1">
      <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input type={type} name={name} value={formData[name] || ""} onChange={handleChange} required={required} placeholder={placeholder}
        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none transition-all" />
    </div>
  );

  const SelectField = ({ label, name, options }) => (
    <div className="space-y-1">
      <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest">{label}</label>
      <select name={name} value={formData[name] || ""} onChange={handleChange}
        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-400 outline-none transition-all">
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
  const filteredSuppliers = suppliers.filter((supplier) => {
    const matchSearch = [supplier.supplier_name, supplier.supplier_code, supplier.company_name, supplier.mobile, supplier.email, supplier.gst_number, supplier.pan_number]
      .some((value) => String(value || "").toLowerCase().includes(search.trim().toLowerCase()));
    return matchSearch && isDateWithinRange(supplier.created_at, dateBounds);
  });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSuppliers = filteredSuppliers.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);
  const hasSupplierFilters = search.trim() || dateRange !== "all";
  const activeSuppliersCount = suppliers.filter((s) => s.status === "Active").length;
  const activeSuppliersPct = suppliers.length > 0 ? Math.round((activeSuppliersCount / suppliers.length) * 100) : 0;
  const totalCreditLimit = suppliers.reduce((sum, s) => sum + parseFloat(s.credit_limit || 0), 0);
  const totalOutstanding = suppliers.reduce((sum, s) => sum + parseFloat(s.outstanding_balance || 0), 0);
  const suppliersWithDue = suppliers.filter((s) => parseFloat(s.outstanding_balance || 0) > 0).length;

  return (
    <div className="p-2 md:p-2 min-h-screen pb-20">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <SummaryStatCard
          label="Total Suppliers"
          value={suppliers.length}
          badge="Registered suppliers"
          icon={<FiUsers size={22} />}
          gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)"
          shadow="0 10px 32px rgba(71,118,230,0.28)"
        />
        <SummaryStatCard
          label="Active Suppliers"
          value={activeSuppliersCount}
          badge={`${activeSuppliersPct}% of suppliers`}
          icon={<FiCheckCircle size={22} />}
          gradient="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
          shadow="0 10px 32px rgba(17,153,142,0.28)"
        />
        <SummaryStatCard
          label="Total Credit Limit"
          value={fmt(totalCreditLimit)}
          badge="Combined credit"
          icon={<FiCreditCard size={22} />}
          gradient="linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
          shadow="0 10px 32px rgba(240,150,30,0.25)"
          darkText
        />
        <SummaryStatCard
          label="Outstanding"
          value={fmt(totalOutstanding)}
          badge={`${suppliersWithDue} suppliers due`}
          icon={<FiAlertCircle size={22} />}
          gradient="linear-gradient(135deg, #e53935 0%, #b31217 100%)"
          shadow="0 10px 32px rgba(179,18,23,0.24)"
        />
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Suppliers</h1>
            <p className="mt-1 text-sm text-slate-500">Manage supplier details, contacts, and account status.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={fetchSuppliers} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              Refresh
            </button>
            <button type="button" onClick={handleExport} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              <FiDownload /> Export Excel
            </button>
            <button type="button" onClick={openAdd} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
              <FiPlus /> Add Supplier
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <label className="relative block w-full max-w-md">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search supplier, contact, GST/PAN..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </label>
          <DateFilter
            value={dateRange}
            onChange={setDateRange}
            startDate={customStart}
            endDate={customEnd}
            onStartDateChange={setCustomStart}
            onEndDateChange={setCustomEnd}
            onClear={() => {
              setSearch("");
              setDateRange("all");
              setCustomStart("");
              setCustomEnd("");
            }}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Supplier</th>
                <th className="px-5 py-3 font-semibold">Contact</th>
                <th className="px-5 py-3 font-semibold">GST / PAN</th>
                <th className="px-5 py-3 font-semibold">Credit limit</th>
                <th className="px-5 py-3 font-semibold">Outstanding</th>
                <th className="px-5 py-3 font-semibold">Created</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="8" className="px-5 py-10 text-center text-slate-500">Loading suppliers...</td></tr>
              ) : filteredSuppliers.length === 0 ? (
                <tr><td colSpan="8" className="px-5 py-10 text-center text-slate-500">{hasSupplierFilters ? "No matching suppliers found." : "No suppliers yet."}</td></tr>
              ) : paginatedSuppliers.map((supplier) => (
                <tr key={supplier.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-800">{supplier.supplier_name}</p>
                    <p className="text-xs text-slate-500">{supplier.supplier_code} · {supplier.company_name || "—"}</p>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700">{supplier.mobile || "—"}</p>
                    <p className="text-xs text-slate-500">{supplier.email || "—"}</p>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700">{supplier.gst_number || "—"}</p>
                    <p className="text-xs text-slate-500">{supplier.pan_number || "—"}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{fmt(supplier.credit_limit)}</td>
                  <td className="px-5 py-3 text-slate-700">{fmt(supplier.outstanding_balance)}</td>
                  <td className="px-5 py-3 text-slate-500">{supplier.created_at ? new Date(supplier.created_at).toLocaleDateString('en-IN') : "—"}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${supplier.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {supplier.status || "—"}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <button type="button" title="View ledger" onClick={() => openLedger(supplier)} className="rounded-md p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"><FiBook /></button>
                      <button type="button" title="Edit supplier" onClick={() => openEdit(supplier)} className="rounded-md p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><FiEdit2 /></button>
                      <button type="button" title="Delete supplier" onClick={() => setDeleteConfirm(supplier)} className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><FiTrash2 /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {!loading && (
        <AdminPagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredSuppliers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          itemLabel="suppliers"
        />
      )}

      {/* ─── Add/Edit Modal ─── */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl h-[90vh] flex flex-col">
            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-[#042f1a] text-white rounded-t-3xl flex-shrink-0">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <FiUsers className="text-white/80" /> {editId ? "Edit Supplier" : "Add New Supplier"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Close supplier form" className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors">
                <FiX size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <form id="supplier-form" onSubmit={handleSubmit} className="space-y-8">

                {/* Basic Info */}
                <div>
                  <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-4 pb-2 border-b border-gray-100">Basic Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <InputField label="Supplier Name" name="supplier_name" placeholder="Enter supplier name" required />
                    <InputField label="Company Name" name="company_name" placeholder="Enter company name" />
                    <InputField label="Contact Person" name="contact_person" placeholder="Enter contact person" />
                    <InputField label="Mobile" name="mobile" type="tel" placeholder="Enter mobile number" />
                    <InputField label="Alt Mobile" name="alt_mobile" type="tel" placeholder="Enter alternate number" />
                    <InputField label="Email" name="email" type="email" placeholder="name@example.com" />
                  </div>
                </div>

                {/* Tax & Legal */}
                <div>
                  <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-4 pb-2 border-b border-gray-100">Tax & Legal</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <InputField label="GST Number" name="gst_number" placeholder="Enter GST number" />
                    <InputField label="PAN Number" name="pan_number" placeholder="Enter PAN number" />
                    <SelectField label="Status" name="status" options={["Active","Inactive"]} />
                  </div>
                </div>

                {/* Address */}
                <div>
                  <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-4 pb-2 border-b border-gray-100">Address</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="col-span-full space-y-1">
                      <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest">Address</label>
                      <textarea name="address" rows={2} value={formData.address || ""} onChange={handleChange} placeholder="Enter street address"
                        className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-400 outline-none resize-none transition-all" />
                    </div>
                    <InputField label="City" name="city" placeholder="Enter city" />
                    <InputField label="State" name="state" placeholder="Enter state" />
                    <InputField label="Country" name="country" placeholder="Enter country" />
                    <InputField label="Pincode" name="pincode" placeholder="Enter PIN code" />
                  </div>
                </div>

                {/* Bank Details */}
                <div>
                  <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-4 pb-2 border-b border-gray-100">Bank Details</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <InputField label="Bank Name" name="bank_name" placeholder="Enter bank name" />
                    <InputField label="Account Number" name="account_number" placeholder="Enter account number" />
                    <InputField label="IFSC Code" name="ifsc_code" placeholder="Enter IFSC code" />
                    <InputField label="UPI ID" name="upi_id" placeholder="name@bank" />
                  </div>
                </div>

                {/* Credit Terms */}
                <div>
                  <h3 className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-4 pb-2 border-b border-gray-100">Credit & Payment Terms</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <InputField label="Payment Terms" name="payment_terms" placeholder="e.g. Net 30" />
                    <InputField label="Credit Days" name="credit_days" type="number" placeholder="e.g. 30" />
                    <InputField label="Credit Limit (₹)" name="credit_limit" type="number" placeholder="e.g. 50000" />
                    <InputField label="Opening Balance (₹)" name="opening_balance" type="number" placeholder="e.g. 0" />
                  </div>
                </div>

              </form>
            </div>
            <div className="p-5 border-t border-white/10 bg-[#042f1a] rounded-b-3xl flex justify-end gap-3 flex-shrink-0">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-white/80 hover:bg-white/10 rounded-xl transition-colors">Cancel</button>
              <button type="submit" form="supplier-form" className="admin-primary-button px-7 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-200 flex items-center gap-2 transition-all">
                <FiCheck size={16} /> {editId ? "Save Changes" : "Add Supplier"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ─── Ledger Modal ─── */}
      {isLedgerOpen && ledgerSupplier && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col">
            <div className="p-6 border-b border-white/10 bg-[#042f1a] text-white rounded-t-3xl flex justify-between items-start flex-shrink-0">
              <div>
                <h2 className="text-lg font-black text-white">{ledgerSupplier.supplier_name}</h2>
                <p className="text-xs text-white/70 font-bold mt-0.5">{ledgerSupplier.supplier_code} • Outstanding: <span className="text-red-300">{fmt(ledgerSupplier.outstanding_balance)}</span></p>
              </div>
              <button onClick={() => { setIsLedgerOpen(false); setLedgerData(null); }} aria-label="Close supplier ledger" className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors">
                <FiX size={20} />
              </button>
            </div>
            <div className="flex gap-1 px-6 pt-4 flex-shrink-0">
              {["purchases","payments","returns"].map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-xs font-black uppercase tracking-widest rounded-lg transition-all ${activeTab===tab ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
                  {tab}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {ledgerLoading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="w-8 h-8 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin" />
                </div>
              ) : !ledgerData ? (
                <p className="text-sm text-gray-400 text-center py-10">No data found.</p>
              ) : (
                <table className="w-full text-left">
                  <thead className="text-[10px] text-gray-400 uppercase tracking-widest bg-gray-50">
                    <tr>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Type</th>
                      {activeTab==='purchases' && <th className="py-3 px-4">Status</th>}
                      <th className="py-3 px-4 text-right">{activeTab==='purchases' ? 'Amount (Dr)' : 'Amount (Cr)'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ledgerData[activeTab] || []).length === 0 ? (
                      <tr><td colSpan="5" className="py-10 text-center text-sm text-gray-400">No {activeTab} found</td></tr>
                    ) : (ledgerData[activeTab] || []).map((row, i) => (
                      <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
                        <td className="py-3 px-4 text-xs font-bold text-slate-700">{row.ref || '—'}</td>
                        <td className="py-3 px-4 text-xs text-gray-500">{row.date ? new Date(row.date).toLocaleDateString('en-IN') : '—'}</td>
                        <td className="py-3 px-4"><span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-black uppercase">{row.type}</span></td>
                        {activeTab==='purchases' && <td className="py-3 px-4 text-[10px] font-black text-gray-500 uppercase">{row.status}</td>}
                        <td className="py-3 px-4 text-right text-sm font-black text-slate-800">{fmt(row.debit || row.credit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ─── Delete Confirm ─── */}
      {deleteConfirm && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-sm w-full text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiTrash2 size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-black text-slate-800 mb-2">Delete Supplier?</h3>
            <p className="text-sm text-gray-500 mb-6">
              Are you sure you want to delete <strong>{deleteConfirm.supplier_name}</strong>? This cannot be undone.
            </p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-100 transition-colors">Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm.id)} className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-colors">Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};

export default Suppliers;
