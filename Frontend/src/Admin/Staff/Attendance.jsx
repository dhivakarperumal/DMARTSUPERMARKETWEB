import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import toast from "react-hot-toast";
import {
  FiCalendar, FiUsers, FiCheckCircle, FiXCircle, FiClock,
  FiDownload, FiPrinter, FiRefreshCw, FiChevronLeft,
  FiChevronRight, FiSave, FiBarChart2, FiAlertTriangle,
  FiSearch, FiGrid, FiList
} from "react-icons/fi";
import SummaryStatCard from "../SummaryStatCard";
import DateFilter from "../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../dateFilterUtils";
import AdminPagination from "../AdminPagination";

/* ─── helpers ─── */
const fmt = (t) => t ? t.slice(0, 5) : "—";
const today = () => new Date().toISOString().slice(0, 10);
const monthStr = (d = new Date()) => d.toISOString().slice(0, 7);

const STATUS_OPTS = ["Present", "Absent", "Half Day", "Leave", "Weekly Off", "Holiday"];

const STATUS_COLOR = {
  Present:   "bg-emerald-100 text-emerald-700",
  Absent:    "bg-red-100 text-red-600",
  "Half Day":"bg-amber-100 text-amber-700",
  Leave:     "bg-blue-100 text-blue-600",
  "Weekly Off":"bg-purple-100 text-purple-600",
  Holiday:   "bg-indigo-100 text-indigo-700",
};

const Avatar = ({ name, photo }) => (
  photo
    ? <img src={photo} alt={name} className="w-9 h-9 rounded-full object-cover border-2 border-white shadow" />
    : <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-emerald-700 flex items-center justify-center text-white font-bold text-sm shadow">
        {(name || "?")[0].toUpperCase()}
      </div>
);

/* ════════════════════════════════
   MAIN COMPONENT
════════════════════════════════ */
const Attendance = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState("mark"); // mark | history | summary
  const [date, setDate]   = useState(today());
  const [month, setMonth] = useState(monthStr());
  const [dateRange, setDateRange] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyViewMode, setHistoryViewMode] = useState("table");
  const [loading, setLoading]   = useState(false);
  const [saving, setSaving]     = useState(false);
  const [employees, setEmployees] = useState([]);    // for marking
  const [history, setHistory]    = useState([]);     // for history
  const [summary, setSummary]    = useState([]);     // monthly summary
  const [todayStats, setTodayStats] = useState({});
  const [edited, setEdited] = useState({});          // employee_id → {status,check_in,check_out}
  const [markPage, setMarkPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [summaryPage, setSummaryPage] = useState(1);
  const itemsPerPage = 10;

  const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
  const filteredHistory = history.filter(record =>
    isDateWithinRange(record.date, dateBounds) &&
    (historyStatus === "all" || record.status === historyStatus) &&
    (!historySearch.trim() ||
      record.employee_name?.toLowerCase().includes(historySearch.trim().toLowerCase()))
  );

  const markTotalPages = Math.max(1, Math.ceil(employees.length / itemsPerPage));
  const safeMarkPage = Math.min(markPage, markTotalPages);
  const paginatedEmployees = employees.slice((safeMarkPage - 1) * itemsPerPage, safeMarkPage * itemsPerPage);

  const historyTotalPages = Math.max(1, Math.ceil(filteredHistory.length / itemsPerPage));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const paginatedHistory = filteredHistory.slice((safeHistoryPage - 1) * itemsPerPage, safeHistoryPage * itemsPerPage);

  const summaryTotalPages = Math.max(1, Math.ceil(summary.length / itemsPerPage));
  const safeSummaryPage = Math.min(summaryPage, summaryTotalPages);
  const paginatedSummary = summary.slice((safeSummaryPage - 1) * itemsPerPage, safeSummaryPage * itemsPerPage);
  /* ── load today's stats ── */
  const loadTodayStats = useCallback(async () => {
    try {
      const r = await api.get("/attendance/today");
      setTodayStats(r.data.data || {});
    } catch { /* silent */ }
  }, []);

  /* ── load employees for date (mark tab) ── */
  const loadForDate = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get("/attendance/for-date", { params: { date } });
      const rows = r.data.data || [];
      setEmployees(rows);
      // initialise edited state from existing DB values
      const init = {};
      rows.forEach(e => {
        init[e.id] = {
          status:    e.status || "Present",
          check_in:  e.check_in  || (e.shift_start || "09:00"),
          check_out: e.check_out || (e.shift_end || "18:00"),
        };
      });
      setEdited(init);
    } catch { toast.error("Failed to load employees"); }
    finally { setLoading(false); }
  }, [date]);

  /* ── load history ── */
  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get("/attendance", { params: { month } });
      setHistory(r.data.data || []);
    } catch { toast.error("Failed to load history"); }
    finally { setLoading(false); }
  }, [month]);

  /* ── load monthly summary ── */
  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get("/attendance/monthly-summary", { params: { month } });
      setSummary(r.data.data || []);
    } catch { toast.error("Failed to load summary"); }
    finally { setLoading(false); }
  }, [month]);

  useEffect(() => { loadTodayStats(); }, [loadTodayStats]);
  useEffect(() => { if (tab === "mark")    loadForDate(); }, [tab, loadForDate]);
  useEffect(() => { if (tab === "history") loadHistory(); }, [tab, loadHistory]);
  useEffect(() => { if (tab === "summary") loadSummary(); }, [tab, loadSummary]);

  /* ── prev / next day ── */
  const shiftDate = (dir) => {
    const d = new Date(date);
    d.setDate(d.getDate() + dir);
    setDate(d.toISOString().slice(0, 10));
  };

  /* ── field change for mark tab ── */
  const onChange = (empId, field, val) => {
    setEdited(prev => ({
      ...prev,
      [empId]: { ...prev[empId], [field]: val }
    }));
  };

  /* ── bulk mark all as Present ── */
  const markAllPresent = () => {
    setEdited(prev => {
      const next = { ...prev };
      employees.forEach(e => { next[e.id] = { ...next[e.id], status: "Present" }; });
      return next;
    });
  };

  /* ── save attendance ── */
  const saveAttendance = async () => {
    setSaving(true);
    try {
      const records = employees.map(e => ({
        employee_id: e.id,
        status:    edited[e.id]?.status    || "Absent",
        check_in:  edited[e.id]?.check_in  || null,
        check_out: edited[e.id]?.check_out || null,
      }));
      await api.post("/attendance/bulk", { date, records });
      toast.success("Attendance saved!");
      loadTodayStats();
    } catch (err) {
      toast.error(err.response?.data?.message || "Save failed");
    } finally { setSaving(false); }
  };

  /* ── CSV export ── */
  const exportCSV = (rows) => {
    const headers = ["Employee","Department","Date","Status","Check In","Check Out","Working Hrs","Overtime Hrs","Late"];
    const lines = [headers.join(",")];
    rows.forEach(r => lines.push([
      r.employee_name, r.department, r.date || date,
      r.status || edited[r.id]?.status,
      r.check_in || edited[r.id]?.check_in,
      r.check_out || edited[r.id]?.check_out,
      r.working_hours, r.overtime_hours,
      r.late_entry ? "Yes" : "No"
    ].map(v => `"${v ?? ""}"`).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `attendance_${date || month}.csv`; a.click();
  };

  /* ─── render ─── */
  return (
    <div className="space-y-6 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800">Attendance Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">Track daily attendance, view history and monthly summaries</p>
        </div>
      </div>

      {/* Today Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-6">
        <SummaryStatCard label="Total" value={todayStats.total_employees ?? "—"} icon={<FiUsers size={22} />} gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)" shadow="0 10px 32px rgba(71,118,230,0.28)" badge="Total employees" />
        <SummaryStatCard label="Present" value={todayStats.present ?? "—"} icon={<FiCheckCircle size={22} />} gradient="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)" shadow="0 10px 32px rgba(17,153,142,0.28)" badge="Attendance recorded" />
        <SummaryStatCard label="Absent" value={todayStats.absent ?? "—"} icon={<FiXCircle size={22} />} gradient="linear-gradient(135deg, #f953c6 0%, #b91d73 100%)" shadow="0 10px 32px rgba(249,83,198,0.23)" badge="Marked absent today" />
        <SummaryStatCard label="On Leave" value={todayStats.on_leave ?? "—"} icon={<FiCalendar size={22} />} gradient="linear-gradient(135deg, #f7971e 0%, #ffd200 100%)" shadow="0 10px 32px rgba(240,150,30,0.25)" badge="On leave today" darkText />
        <SummaryStatCard label="Half Day" value={todayStats.half_day ?? "—"} icon={<FiClock size={22} />} gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)" shadow="0 10px 32px rgba(71,118,230,0.28)" badge="Partial day today" />
        <SummaryStatCard label="Late Entries" value={todayStats.late_entries ?? "—"} icon={<FiAlertTriangle size={22} />} gradient="linear-gradient(135deg, #e53935 0%, #b31217 100%)" shadow="0 10px 32px rgba(179,18,23,0.24)" badge="Late arrivals today" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl w-fit">
        {[["mark","Mark Attendance"],["history","Attendance History"],["summary","Monthly Summary"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${tab===id ? "bg-white text-slate-800 shadow-sm" : "text-gray-400 hover:text-slate-600"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ════ MARK ATTENDANCE TAB ════ */}
      {tab === "mark" && (
        <div className="space-y-4">
          {/* Date nav */}
          <div className="flex items-center gap-3 flex-wrap justify-between">
            <div className="flex items-center gap-2">
              <button onClick={() => shiftDate(-1)} className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-all">
                <FiChevronLeft />
              </button>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-500" />
              <button onClick={() => shiftDate(1)} className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-all">
                <FiChevronRight />
              </button>
            </div>
            <div className="flex gap-2">
              <button onClick={markAllPresent} className="px-4 py-2 bg-emerald-50 text-emerald-700 text-xs font-black rounded-xl border border-emerald-200 hover:bg-emerald-100 transition-all">
                ✓ Mark All Present
              </button>
              <button onClick={() => exportCSV(employees)} className="flex items-center gap-1.5 px-4 py-2 bg-white border border-gray-200 text-xs font-bold text-gray-600 rounded-xl hover:bg-gray-50 transition-all">
                <FiDownload size={12} /> Export
              </button>
              <button onClick={saveAttendance} disabled={saving}
                className="flex items-center gap-1.5 px-5 py-2 bg-green-600 text-white text-xs font-black rounded-xl hover:bg-green-700 transition-all shadow-sm disabled:opacity-60">
                {saving ? <FiRefreshCw className="animate-spin" size={12} /> : <FiSave size={12} />}
                Save
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center"><div className="w-8 h-8 border-4 border-green-600/20 border-t-green-600 rounded-full animate-spin" /></div>
            ) : employees.length === 0 ? (
              <div className="py-20 text-center text-gray-400 font-bold">No active employees found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="bg-[#1b7f29] border-b border-[#dce9df]">
                      {["#","Employee","Dept / Shift","Status","Check In","Check Out","Actions"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-white">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {paginatedEmployees.map((emp, i) => {
                      const ed = edited[emp.id] || {};
                      return (
                        <tr key={emp.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-4 py-3 text-gray-400 font-bold">{(safeMarkPage - 1) * itemsPerPage + i + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={emp.name} photo={emp.photo} />
                              <div>
                                <p className="font-black text-slate-800">{emp.name}</p>
                                <p className="text-[10px] text-gray-400">ID: {emp.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-600">{emp.department}</p>
                            <p className="text-[10px] text-gray-400">{fmt(emp.shift_start)}–{fmt(emp.shift_end)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <select value={ed.status || "Present"}
                              onChange={e => onChange(emp.id, "status", e.target.value)}
                              className={`text-[10px] font-black px-2 py-1 rounded-lg border-0 focus:outline-none focus:ring-2 focus:ring-green-400 cursor-pointer ${STATUS_COLOR[ed.status || "Present"]}`}>
                              {STATUS_OPTS.map(s => <option key={s}>{s}</option>)}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <input type="time" value={ed.check_in || ""}
                              onChange={e => onChange(emp.id, "check_in", e.target.value)}
                              className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-green-400" />
                          </td>
                          <td className="px-4 py-3">
                            <input type="time" value={ed.check_out || ""}
                              onChange={e => onChange(emp.id, "check_out", e.target.value)}
                              className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-green-400" />
                          </td>
                          <td className="px-4 py-3">
                            {emp.att_id && (
                              <span className="text-[10px] bg-emerald-50 text-emerald-600 font-black px-2 py-1 rounded-lg">Saved</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {!loading && (
            <AdminPagination
              currentPage={safeMarkPage}
              totalPages={markTotalPages}
              totalItems={employees.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setMarkPage}
              itemLabel="employees"
            />
          )}
        </div>
      )}

      {/* ════ HISTORY TAB ════ */}
      {tab === "history" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
              <div className="relative w-full xl:w-[30rem] xl:flex-none">
                <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  placeholder="Search employee..."
                  value={historySearch}
                  onChange={e => setHistorySearch(e.target.value)}
                  aria-label="Search attendance records by employee"
                  className="h-14 w-full rounded-xl border border-gray-100 bg-gray-50 pl-11 pr-4 text-sm outline-none transition focus:border-green-500 focus:bg-white focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div className="flex w-full flex-wrap items-center gap-3 xl:ml-auto xl:w-auto">
                <label className="flex h-14 items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-4 text-xs font-bold text-gray-500">
                  Month
                  <input
                    type="month"
                    value={month}
                    onChange={e => setMonth(e.target.value)}
                    aria-label="Filter attendance by month"
                    className="h-10 min-w-32 bg-transparent text-sm font-semibold text-slate-600 outline-none"
                  />
                </label>
                <select
                  value={historyStatus}
                  onChange={e => setHistoryStatus(e.target.value)}
                  aria-label="Filter attendance by status"
                  className="h-14 min-w-40 rounded-xl border border-gray-100 bg-gray-50 px-4 text-sm font-semibold text-slate-600 outline-none transition focus:border-green-400 focus:ring-4 focus:ring-green-50"
                >
                  <option value="all">All Status</option>
                  {STATUS_OPTS.map(status => (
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
                  size="large"
                />

                <div className="ml-auto flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => exportCSV(filteredHistory)}
                    className="flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-5 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <FiDownload size={15} /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/admin/addstaff")}
                    className="flex h-14 items-center justify-center whitespace-nowrap rounded-xl bg-[#1b7f29] px-5 text-sm font-bold text-white shadow-md transition hover:bg-[#166321]"
                  >
                    + Add Staff
                  </button>
                  <div className="flex h-14 items-center gap-1 rounded-xl border border-gray-100 bg-gray-50 p-1">
                    <button
                      type="button"
                      onClick={() => setHistoryViewMode("table")}
                      aria-label="Table view"
                      aria-pressed={historyViewMode === "table"}
                      className={`flex h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                        historyViewMode === "table" ? "bg-white text-green-700 shadow-sm" : "text-gray-500 hover:text-slate-700"
                      }`}
                    >
                      <FiList size={16} />
                      <span>Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryViewMode("card")}
                      aria-label="Card view"
                      aria-pressed={historyViewMode === "card"}
                      className={`flex h-12 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                        historyViewMode === "card" ? "bg-white text-green-700 shadow-sm" : "text-gray-500 hover:text-slate-700"
                      }`}
                    >
                      <FiGrid size={16} />
                      <span>Cards</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {historyViewMode === "table" && (
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center"><div className="w-8 h-8 border-4 border-green-600/20 border-t-green-600 rounded-full animate-spin" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {["Employee","Dept","Date","Status","Check In","Check Out","Hrs","OT Hrs","Late"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredHistory.length === 0 ? (
                      <tr><td colSpan={9} className="py-16 text-center text-gray-400 font-bold">No records for this month</td></tr>
                    ) : paginatedHistory.map((r, i) => (
                      <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar name={r.employee_name} photo={r.employee_photo} />
                            <span className="font-bold text-slate-700">{r.employee_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{r.department}</td>
                        <td className="px-4 py-3 font-bold text-slate-600">{r.date}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-black ${STATUS_COLOR[r.status]}`}>{r.status}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{fmt(r.check_in)}</td>
                        <td className="px-4 py-3 text-gray-600">{fmt(r.check_out)}</td>
                        <td className="px-4 py-3 font-bold text-slate-700">{r.working_hours}h</td>
                        <td className="px-4 py-3 font-bold text-amber-600">{r.overtime_hours}h</td>
                        <td className="px-4 py-3">
                          {r.late_entry ? <span className="text-[10px] bg-red-50 text-red-500 font-black px-2 py-1 rounded-lg">Late</span> : <span className="text-[10px] text-gray-300">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}

          {historyViewMode === "card" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {loading ? (
                <div className="col-span-full flex justify-center rounded-2xl bg-white py-20 shadow-sm">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-600/20 border-t-green-600" />
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-gray-100 bg-white py-16 text-center font-bold text-gray-400 shadow-sm">
                  No attendance records found
                </div>
              ) : paginatedHistory.map((record, index) => (
                <article key={`${record.employee_id || record.employee_name}-${record.date}-${index}`} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                  <div className="flex items-center justify-between bg-[#1b7f29] px-5 py-4 text-white">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={record.employee_name} photo={record.employee_photo} />
                      <div className="min-w-0">
                        <h3 className="truncate font-bold">{record.employee_name}</h3>
                        <p className="text-xs text-white/75">{record.department || "—"}</p>
                      </div>
                    </div>
                    <span className={`ml-3 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black ${STATUS_COLOR[record.status] || "bg-white/20 text-white"}`}>
                      {record.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 p-5 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-gray-400">Date</p>
                      <p className="mt-1 font-bold text-slate-700">{record.date}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-400">Working hours</p>
                      <p className="mt-1 font-bold text-slate-700">{record.working_hours}h</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-400">Check in / out</p>
                      <p className="mt-1 font-bold text-slate-700">{fmt(record.check_in)} – {fmt(record.check_out)}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-400">Overtime</p>
                      <p className="mt-1 font-bold text-amber-600">{record.overtime_hours}h</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs font-semibold text-gray-400">Late entry</p>
                      <p className={`mt-1 font-bold ${record.late_entry ? "text-red-500" : "text-slate-500"}`}>
                        {record.late_entry ? "Late" : "No"}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && (
            <AdminPagination
              currentPage={safeHistoryPage}
              totalPages={historyTotalPages}
              totalItems={filteredHistory.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setHistoryPage}
              itemLabel="records"
            />
          )}
        </div>
      )}

      {/* ════ SUMMARY TAB ════ */}
      {tab === "summary" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap justify-between">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-gray-500">Month:</label>
              <input type="month" value={month} onChange={e => setMonth(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-green-500" />
            </div>
            <button onClick={() => exportCSV(summary)} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-black rounded-xl hover:bg-emerald-700 transition-all">
              <FiDownload size={12} /> Export CSV
            </button>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center"><div className="w-8 h-8 border-4 border-green-600/20 border-t-green-600 rounded-full animate-spin" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {["Employee","Dept","Present","Absent","Half Day","Leave","W/Off","Total Hrs","OT Hrs","Late"].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-gray-400">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {summary.length === 0 ? (
                      <tr><td colSpan={10} className="py-16 text-center text-gray-400 font-bold">No data for this month</td></tr>
                    ) : paginatedSummary.map((r, i) => (
                      <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 font-black text-slate-700">{r.name}</td>
                        <td className="px-4 py-3 text-gray-500">{r.department}</td>
                        <td className="px-4 py-3 font-bold text-emerald-600">{r.present_days}</td>
                        <td className="px-4 py-3 font-bold text-red-500">{r.absent_days}</td>
                        <td className="px-4 py-3 font-bold text-amber-600">{r.half_days}</td>
                        <td className="px-4 py-3 font-bold text-blue-600">{r.leave_days}</td>
                        <td className="px-4 py-3 text-gray-400">{r.weekly_off}</td>
                        <td className="px-4 py-3 font-bold text-slate-700">{parseFloat(r.total_working_hours||0).toFixed(1)}h</td>
                        <td className="px-4 py-3 font-bold text-amber-600">{parseFloat(r.total_overtime||0).toFixed(1)}h</td>
                        <td className="px-4 py-3 text-gray-500">{r.late_entries}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {!loading && (
            <AdminPagination
              currentPage={safeSummaryPage}
              totalPages={summaryTotalPages}
              totalItems={summary.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setSummaryPage}
              itemLabel="employees"
            />
          )}
        </div>
      )}
    </div>
  );
};

export default Attendance;
