import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "../../../api";
import { FiUsers, FiPlus, FiSearch, FiEdit2, FiTrash2, FiX, FiCheck, FiBook, FiDownload, FiChevronDown } from "react-icons/fi";
import { toast } from "react-hot-toast";
import ReusableListing from "../../ReusableListing";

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

  const handleBulkDelete = async (ids) => {
    if (!window.confirm(`Delete ${ids.length} selected suppliers? This cannot be undone.`)) return;
    let deleted = 0;
    try {
      for (const id of ids) {
        await api.delete(`/purchases/suppliers/${id}`);
        deleted += 1;
      }
      toast.success(`${deleted} suppliers deleted`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Deleted ${deleted} suppliers; the remaining deletions failed.`);
    } finally {
      await fetchSuppliers();
    }
  };

  const handleBulkStatus = async (ids, status) => {
    let updated = 0;
    try {
      for (const id of ids) {
        const supplier = suppliers.find((item) => String(item.id) === id);
        if (!supplier) continue;
        await api.put(`/purchases/suppliers/${id}`, { ...supplier, status });
        updated += 1;
      }
      toast.success(`${updated} supplier statuses updated`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Updated ${updated} suppliers; the remaining updates failed.`);
    } finally {
      await fetchSuppliers();
    }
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

  return (
    <div className="p-4 md:p-8 min-h-screen bg-slate-50 pb-20">
      <ReusableListing
        title="Suppliers"
        description="Manage supplier details, contact information, and account status."
        breadcrumbs={["Admin", "Purchases"]}
        records={suppliers}
        loading={loading}
        columns={[
          { key: "supplier_name", label: "Supplier", render: (supplier) => <div><p className="font-medium text-slate-800">{supplier.supplier_name}</p><p className="text-xs text-slate-500">{supplier.supplier_code} · {supplier.company_name || "—"}</p></div>, exportValue: (supplier) => supplier.supplier_name },
          { key: "mobile", label: "Contact", render: (supplier) => <div><p>{supplier.mobile || "—"}</p><p className="text-xs text-slate-500">{supplier.email || "—"}</p></div>, sortable: false, exportValue: (supplier) => `${supplier.mobile || ""} ${supplier.email || ""}` },
          { key: "gst_number", label: "GST / PAN", render: (supplier) => <div><p>{supplier.gst_number || "—"}</p><p className="text-xs text-slate-500">{supplier.pan_number || "—"}</p></div>, sortable: false, exportValue: (supplier) => `${supplier.gst_number || ""} ${supplier.pan_number || ""}` },
          { key: "credit_limit", label: "Credit limit", render: (supplier) => <div><p>{fmt(supplier.credit_limit)}</p><p className="text-xs text-slate-500">{supplier.credit_days || 0} days</p></div>, sortValue: (supplier) => Number(supplier.credit_limit || 0), exportValue: (supplier) => supplier.credit_limit },
          { key: "outstanding_balance", label: "Outstanding", render: (supplier) => fmt(supplier.outstanding_balance), sortValue: (supplier) => Number(supplier.outstanding_balance || 0), exportValue: (supplier) => supplier.outstanding_balance },
          { key: "status", label: "Status", render: (supplier) => supplier.status || "—" },
          { key: "created_at", label: "Created", render: (supplier) => supplier.created_at ? new Date(supplier.created_at).toLocaleDateString() : "—" },
          { key: "updated_at", label: "Updated", render: (supplier) => supplier.updated_at ? new Date(supplier.updated_at).toLocaleDateString() : "—" },
        ]}
        searchFields={["supplier_name", "supplier_code", "company_name", "mobile", "email", "gst_number", "pan_number"]}
        statusField="status"
        dateField="created_at"
        idField="id"
        nameField="supplier_name"
        subtitleField="supplier_code"
        addLabel="Add Supplier"
        exportLabel="Export Excel"
        storageKey="suppliers"
        onAdd={openAdd}
        onRefresh={fetchSuppliers}
        onExport={handleExport}
        onView={openLedger}
        onEdit={openEdit}
        onDelete={(supplier) => setDeleteConfirm(supplier)}
        onBulkDelete={handleBulkDelete}
        onBulkStatus={handleBulkStatus}
      />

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
