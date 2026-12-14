import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import {
  Star, Search, MessageSquare, CheckCircle, AlertCircle,
  Trash2, Send, Loader2, ShieldAlert, Package, ArrowUpRight,
  Reply, X, Plus, Camera, ThumbsUp, Sparkles, LayoutList, LayoutGrid, ChevronDown
} from "lucide-react";
import api from "../../api";
import toast from "react-hot-toast";
import { compressAndUpload } from "../../utils/uploadService";
import SummaryStatCard from "../SummaryStatCard";
import DateFilter from "../DateFilter";
import { getDateRangeBounds, isDateWithinRange } from "../dateFilterUtils";
import { useAdminDialog } from "../AdminDialogContext";
import AdminPagination from "../AdminPagination";

/* ── Helpers ── */
const Stars = ({ rating, size = "sm" }) => {
  const cls = size === "lg" ? "w-5 h-5" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-0.5">
      {[...Array(5)].map((_, i) => (
        <Star key={i} className={`${cls} ${i < rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`} />
      ))}
    </div>
  );
};

const StatusPill = ({ status }) => {
  const cfg = {
    Published: "bg-emerald-100 text-emerald-700 border-emerald-200",
    Pending:   "bg-amber-100  text-amber-700  border-amber-200",
    Flagged:   "bg-red-100    text-red-600    border-red-200",
  }[status] || "bg-slate-100 text-slate-500 border-slate-200";
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${cfg}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />
      {status}
    </span>
  );
};

const avatarColors = [
  "from-violet-500 to-purple-600",
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
];
const avatarGrad = (name) => avatarColors[(name?.charCodeAt(0) || 0) % avatarColors.length];

/* ══════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════ */
const Reviews = () => {
  const { reviewsCache, setReviewsCache } = useAdmin();
  const { confirm } = useAdminDialog();

  /* View mode — "table" is default */
  const [viewMode, setViewMode] = useState("table");

  const [filter, setFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRating, setSelectedRating] = useState(null);
  const [dateRange, setDateRange] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const currentCacheKey = `${filter}-${selectedRating}-${searchQuery}`;
  const cachedData = reviewsCache[currentCacheKey];

  const [reviews, setReviews] = useState(cachedData?.reviews || []);
  const [stats, setStats]     = useState(cachedData?.stats   || null);
  const [loading, setLoading] = useState(!cachedData);

  const [replyText,     setReplyText]     = useState("");
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [replyModalItem, setReplyModalItem] = useState(null);

  /* Add Review */
  const [showAddModal, setShowAddModal] = useState(false);
  const [products,     setProducts]     = useState([]);
  const [submitting,   setSubmitting]   = useState(false);
  const [newReview, setNewReview] = useState({
    product_id: "", user_name: "", user_email: "", rating: 5, comment: "", review_image: null
  });

  /* ── Fetchers ── */
  const fetchReviews = async (forceRefresh = false) => {
    try {
      const cacheKey = `${filter}-${selectedRating}-${searchQuery}`;
      const cached = reviewsCache[cacheKey];
      if (!forceRefresh && cached) {
        setReviews(cached.reviews);
        setStats(cached.stats);
        setLoading(false);
        return;
      }
      setLoading(true);
      const params = {};
      if (filter !== "All") params.status = filter;
      if (selectedRating)   params.rating = selectedRating;
      if (searchQuery)      params.search = searchQuery;
      const res  = await api.get("/reviews/admin/all", { params });
      const data = { reviews: res.data.reviews || [], stats: res.data.stats || null };
      setReviews(data.reviews);
      setStats(data.stats);
      setReviewsCache(prev => ({ ...prev, [cacheKey]: data }));
    } catch { toast.error("Failed to load reviews"); }
    finally  { setLoading(false); }
  };

  const fetchProducts = async () => {
    try { const r = await api.get("/products"); setProducts(r.data || []); } catch {}
  };

  useEffect(() => { fetchReviews(); }, [filter, selectedRating]);
  useEffect(() => { if (showAddModal) fetchProducts(); }, [showAddModal]);
  useEffect(() => {
    const t = setTimeout(fetchReviews, 500);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const clearListFilters = () => {
    setFilter("All");
    setSelectedRating(null);
    setSearchQuery("");
    setDateRange("all");
    setCustomStart("");
    setCustomEnd("");
  };

  const dateBounds = getDateRangeBounds(dateRange, customStart, customEnd);
  const filteredReviews = reviews.filter(item =>
    isDateWithinRange(item.created_at, dateBounds)
  );
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentReviews = filteredReviews.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);
  const hasListFilters = filter !== "All" || selectedRating || searchQuery || dateRange !== "all" || customStart || customEnd;

  /* ── Actions ── */
  const handleStatusUpdate = async (id, status) => {
    try {
      await api.put(`/reviews/admin/${id}/status`, { status });
      toast.success(`Review ${status.toLowerCase()}`);
      fetchReviews(true);
    } catch { toast.error("Failed to update status"); }
  };

  const handleDelete = async (id) => {
    const confirmed = await confirm({
      title: "Delete Review",
      message: "Delete this review permanently?",
      confirmText: "Delete",
      variant: "danger",
    });
    if (!confirmed) return;
    try { await api.delete(`/reviews/admin/${id}`); toast.success("Deleted"); fetchReviews(true); }
    catch { toast.error("Failed to delete"); }
  };

  const handleReply = async (id) => {
    if (!replyText.trim()) return;
    try {
      await api.put(`/reviews/admin/${id}/reply`, { admin_reply: replyText });
      toast.success("Reply posted!");
      setReplyText(""); setActiveReplyId(null); setReplyModalItem(null);
      fetchReviews(true);
    } catch { toast.error("Failed to post reply"); }
  };

  const handleSubmitNewReview = async (e) => {
    e?.preventDefault();
    if (!newReview.product_id || !newReview.user_name || !newReview.comment) {
      toast.error("Please fill in all required fields"); return;
    }
    try {
      setSubmitting(true);
      await api.post("/reviews", newReview);
      toast.success("Review created!");
      setShowAddModal(false);
      setNewReview({ product_id: "", user_name: "", user_email: "", rating: 5, comment: "", review_image: null });
      fetchReviews(true);
    } catch (err) { toast.error(err.response?.data?.message || "Failed"); }
    finally      { setSubmitting(false); }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const urls = await compressAndUpload([file], "reviews", {
        maxSizeMB: 5,
        maxWidthOrHeight: 2000,
      });
      if (urls.length > 0) {
        setNewReview(p => ({ ...p, review_image: urls[0] }));
      }
    } catch (err) {
      console.error("Review image upload error:", err);
      toast.error("Image upload failed");
    }
  };

  const filterTabs = ["All", "Pending", "Published", "Flagged"];
  const tabCounts  = {
    All: stats?.total, Pending: stats?.pending,
    Published: stats?.published, Flagged: stats?.flagged,
  };

  /* ════════════════════════════════════
     RENDER
  ════════════════════════════════════ */
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">

      {/* ── HERO HEADER ── */}
      <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 rounded-[2rem] p-8 overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full -translate-y-1/2 translate-x-1/4 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-48 h-48 bg-purple-500/10 rounded-full translate-y-1/2 blur-2xl pointer-events-none" />
        <div className="absolute top-1/2 right-1/4 w-3 h-3 bg-amber-400 rounded-full opacity-60 animate-pulse" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-[9px] font-black text-white/40 uppercase tracking-[0.3em]">D-Mart Super Market</p>
                <h1 className="text-2xl font-black text-white leading-none">Customer Reviews</h1>
              </div>
            </div>
            <p className="text-sm text-white/50 font-medium">Moderate, respond, and analyze all customer feedback.</p>
          </div>
        </div>

      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryStatCard
          label="Total Reviews"
          value={stats?.total ?? "—"}
          icon={<MessageSquare size={22} />}
          gradient="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
          shadow="0 10px 32px rgba(17,153,142,0.28)"
          badge="All customer feedback"
        />
        <SummaryStatCard
          label="Average Rating"
          value={stats?.avg_rating ?? "—"}
          icon={<Star size={22} />}
          gradient="linear-gradient(135deg, #4776e6 0%, #8e54e9 100%)"
          shadow="0 10px 32px rgba(71,118,230,0.28)"
          badge="Customer satisfaction"
        />
        <SummaryStatCard
          label="Pending"
          value={stats?.pending ?? "—"}
          icon={<ShieldAlert size={22} />}
          gradient="linear-gradient(135deg, #f953c6 0%, #b91d73 100%)"
          shadow="0 10px 32px rgba(249,83,198,0.23)"
          badge="Awaiting moderation"
        />
        <SummaryStatCard
          label="Published"
          value={stats?.published ?? "—"}
          icon={<ThumbsUp size={22} />}
          gradient="linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
          shadow="0 10px 32px rgba(240,150,30,0.25)"
          badge="Visible to customers"
          darkText
        />
      </div>

      {/* ── TOOLBAR ── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          {/* Search stays separate from the filters and actions. */}
          <div className="group relative w-full xl:max-w-md xl:flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-slate-700 transition-colors" />
            <input
              type="text"
              placeholder="Search by customer, product or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-14 w-full bg-slate-50 border border-slate-100 rounded-xl pl-11 pr-10 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-300 focus:bg-white transition-all placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear review search"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center justify-end gap-3 xl:w-auto xl:ml-auto">
            <div className="relative shrink-0">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="h-14 appearance-none bg-slate-50 border border-slate-100 rounded-xl pl-4 pr-11 text-sm font-black text-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-300 transition-all cursor-pointer uppercase tracking-widest min-w-[160px]"
                aria-label="Filter reviews by status"
              >
                {filterTabs.map((tab) => (
                  <option key={tab} value={tab}>
                    {tab} {tabCounts[tab] != null ? `(${tabCounts[tab]})` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>

            <div className="relative shrink-0">
              <select
                value={selectedRating ?? ""}
                onChange={(e) => setSelectedRating(e.target.value ? Number(e.target.value) : null)}
                aria-label="Filter reviews by rating"
                className="h-14 min-w-[160px] appearance-none rounded-xl border border-slate-100 bg-slate-50 pl-4 pr-11 text-sm font-bold text-slate-700 outline-none transition-all focus:border-slate-300 focus:bg-white focus:ring-4 focus:ring-slate-900/5"
              >
                <option value="">All Ratings</option>
                {[5, 4, 3, 2, 1].map((rating) => (
                  <option key={rating} value={rating}>{rating} Stars</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            </div>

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
              onClick={() => setShowAddModal(true)}
              className="admin-primary-button flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-600"
            >
              <Plus className="w-4 h-4" /> Add Review
            </button>

            <div className="flex h-14 items-center bg-slate-50 border border-slate-100 rounded-xl p-1 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                title="Table View"
                aria-label="Table view"
                className={`flex h-12 items-center gap-2 rounded-lg px-3 text-xs font-black uppercase tracking-wider transition-all
                  ${viewMode === "table" ? "bg-slate-900 text-white shadow-sm" : "text-slate-400 hover:text-slate-700 hover:bg-white"}`}
              >
                <LayoutList className="w-4 h-4" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-pressed={viewMode === "card"}
                title="Card View"
                aria-label="Card view"
                className={`flex h-12 items-center gap-2 rounded-lg px-3 text-xs font-black uppercase tracking-wider transition-all
                  ${viewMode === "card" ? "bg-slate-900 text-white shadow-sm" : "text-slate-400 hover:text-slate-700 hover:bg-white"}`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── CONTENT AREA ── */}
      {loading ? (
        <div className="min-h-[420px] flex flex-col items-center justify-center gap-5 bg-white rounded-[2.5rem] border border-dashed border-slate-200">
          <div className="relative">
            <div className="w-14 h-14 rounded-full border-4 border-slate-100 border-t-slate-800 animate-spin" />
            <Star className="w-5 h-5 text-amber-400 fill-amber-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-slate-400 font-black text-xs uppercase tracking-widest animate-pulse">Loading Feedback...</p>
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="min-h-[420px] flex flex-col items-center justify-center gap-4 bg-white rounded-[2.5rem] border border-slate-100 border-dashed">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
            <MessageSquare className="w-10 h-10 text-slate-200" />
          </div>
          <p className="text-slate-800 font-black text-xl">No reviews found</p>
          <p className="text-slate-400 text-sm font-medium">Try adjusting your filters or search query</p>
          <button
            onClick={clearListFilters}
            className="mt-2 px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      ) : viewMode === "table" ? (

        /* ══ TABLE VIEW ══ */
        <div className="bg-white  rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {/* Table header row */}
          {hasListFilters && (
            <div className="flex justify-end px-6 py-3 border-b border-slate-100 bg-slate-50/60">
              <button
                onClick={clearListFilters}
                className="text-xs text-indigo-500 hover:text-indigo-700 font-bold flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Clear filters
              </button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead>
                <tr className="border-b border-slate-100 bg-[#1b7f29]">
                  {["S No", "Customer", "Product", "Rating", "Comment", "Status", "Date", "Actions"].map(h => (
                    <th key={h} className="px-5 py-3.5 text-left text-[10px] font-black text-white uppercase tracking-widest whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {currentReviews.map((item, index) => (
                  <TableRow
                    key={item.id}
                    item={item}
                    index={(safePage - 1) * itemsPerPage + index}
                    onApprove={() => handleStatusUpdate(item.id, "Published")}
                    onFlag={()    => handleStatusUpdate(item.id, "Flagged")}
                    onDelete={()  => handleDelete(item.id)}
                    onReply={()   => { setReplyModalItem(item); setReplyText(""); }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>

      ) : (

        /* ══ CARD VIEW ══ */
        <>
          {hasListFilters && (
            <div className="flex justify-end">
              <button
                onClick={clearListFilters}
                className="text-xs font-bold text-indigo-500 hover:text-indigo-700 flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Clear filters
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {currentReviews.map((item) => (
              <ReviewCard
                key={item.id}
                item={item}
                activeReplyId={activeReplyId}
                replyText={replyText}
                setReplyText={setReplyText}
                setActiveReplyId={setActiveReplyId}
                onApprove={() => handleStatusUpdate(item.id, "Published")}
                onFlag={()    => handleStatusUpdate(item.id, "Flagged")}
                onDelete={()  => handleDelete(item.id)}
                onReply={()   => handleReply(item.id)}
              />
            ))}
          </div>
        </>
      )}

      {!loading && (
        <AdminPagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredReviews.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          itemLabel="reviews"
        />
      )}

      {/* ── REPLY MODAL (for table row) ── */}
      {replyModalItem && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300"
          onClick={(e) => e.target === e.currentTarget && setReplyModalItem(null)}
        >
          <div className="w-full max-w-lg bg-white rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="relative bg-[#042f1a] px-7 py-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Reply className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-[9px] font-black text-white/70 uppercase tracking-widest">Official Reply</p>
                  <p className="text-sm font-black text-white">Replying to {replyModalItem.user_name}</p>
                </div>
              </div>
              <button onClick={() => setReplyModalItem(null)} aria-label="Close reply dialog" className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Original review snippet */}
            <div className="px-7 pt-5 pb-3">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Stars rating={replyModalItem.rating} />
                  <span className="text-[10px] text-slate-400 font-bold ml-1">{replyModalItem.product_name}</span>
                </div>
                <p className="text-xs text-slate-600 italic leading-relaxed line-clamp-2">"{replyModalItem.comment}"</p>
              </div>
              <textarea
                rows={4}
                placeholder="Write your official response..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 text-sm font-semibold text-slate-700 resize-none transition-all"
                autoFocus
              />
            </div>
            <div className="px-7 py-5 border-t border-white/10 bg-[#042f1a] flex items-center justify-end gap-3">
              <button onClick={() => setReplyModalItem(null)} className="px-5 py-2.5 text-white/80 text-xs font-black uppercase tracking-widest hover:text-white hover:bg-white/10 rounded-xl transition-all">
                Cancel
              </button>
              <button
                onClick={() => handleReply(replyModalItem.id)}
                disabled={!replyText.trim()}
                className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-40 shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
              >
                <Send className="w-3.5 h-3.5" /> Post Reply
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── ADD REVIEW MODAL ── */}
      {showAddModal && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-6 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-300"
          onClick={(e) => e.target === e.currentTarget && setShowAddModal(false)}
        >
          <div className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[92vh]">
            <div className="relative bg-[#042f1a] px-8 py-6 flex items-center justify-between overflow-hidden">
              <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full translate-x-1/2 -translate-y-1/2" />
              <div>
                <p className="text-[9px] font-black text-white/70 uppercase tracking-[0.25em] mb-1">Admin Panel</p>
                <h2 className="text-xl font-black text-white">Create Manual Review</h2>
              </div>
              <button onClick={() => setShowAddModal(false)} aria-label="Close create review" className="w-10 h-10 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white border border-white/10 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewReview} className="flex-1 overflow-y-auto p-8 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Target Product *</label>
                  <select required value={newReview.product_id} onChange={(e) => setNewReview(p => ({ ...p, product_id: e.target.value }))}
                    className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-semibold transition-all">
                    <option value="">Select a Product</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Customer Name *</label>
                  <input required type="text" placeholder="e.g. Rahul Sharma" value={newReview.user_name}
                    onChange={(e) => setNewReview(p => ({ ...p, user_name: e.target.value }))}
                    className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-semibold transition-all" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Customer Email</label>
                  <input type="email" placeholder="email@example.com" value={newReview.user_email}
                    onChange={(e) => setNewReview(p => ({ ...p, user_email: e.target.value }))}
                    className="w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-semibold transition-all" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Rating</label>
                  <div className="flex items-center gap-2 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    {[1,2,3,4,5].map(star => (
                      <button key={star} type="button" onClick={() => setNewReview(p => ({ ...p, rating: star }))} className="hover:scale-125 transition-transform">
                        <Star className={`w-6 h-6 ${star <= newReview.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`} />
                      </button>
                    ))}
                    <span className="ml-auto text-xs font-black text-slate-500">{newReview.rating}/5</span>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Review Comment *</label>
                <textarea required rows={4} placeholder="Write the customer's feedback here..." value={newReview.comment}
                  onChange={(e) => setNewReview(p => ({ ...p, comment: e.target.value }))}
                  className="w-full p-5 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-semibold transition-all resize-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Review Image (Optional)</label>
                <div className="relative group">
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                  <div className="w-full p-7 border-2 border-dashed border-slate-200 rounded-[1.5rem] flex flex-col items-center justify-center gap-3 bg-slate-50 group-hover:bg-indigo-50/30 group-hover:border-indigo-300 transition-all">
                    {newReview.review_image ? (
                      <div className="relative">
                        <img src={newReview.review_image} className="w-28 h-28 rounded-2xl object-cover shadow-xl" alt="Preview" />
                        <button type="button" onClick={(e) => { e.stopPropagation(); setNewReview(p => ({ ...p, review_image: null })); }}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg z-20">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-slate-300 shadow-sm border border-slate-100">
                          <Camera className="w-6 h-6" />
                        </div>
                        <div className="text-center">
                          <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Click to upload photo</p>
                          <p className="text-[10px] text-slate-400 font-medium mt-1">PNG, JPG or WEBP · Max 5MB</p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </form>

            <div className="p-6 border-t border-white/10 bg-[#042f1a] flex items-center justify-end gap-3">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-6 py-3 text-white/80 text-xs font-black uppercase tracking-widest hover:text-white hover:bg-white/10 rounded-xl transition-all">
                Cancel
              </button>
              <button onClick={handleSubmitNewReview} disabled={submitting}
                className="admin-primary-button flex items-center gap-2 px-7 py-3 bg-white text-[#042f1a] rounded-xl text-xs font-black uppercase tracking-widest hover:bg-gray-100 shadow-xl shadow-black/10 transition-all active:scale-95 disabled:opacity-50">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {submitting ? "Creating..." : "Create Review"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

/* ══════════════════════════════════════════
   TABLE ROW
══════════════════════════════════════════ */
const TableRow = ({ item, index, onApprove, onFlag, onDelete, onReply }) => {
  const grad = avatarGrad(item.user_name);
  return (
    <tr className="group hover:bg-slate-50/70 transition-colors">
      {/* S No */}
      <td className="px-5 py-4 text-xs font-black text-slate-400">
        #{String(index + 1).padStart(2, '0')}
      </td>

      {/* Customer */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center text-white text-xs font-black shadow shrink-0`}>
            {item.user_name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-black text-slate-800 whitespace-nowrap">{item.user_name}</p>
            {item.user_email && <p className="text-[10px] text-slate-400 font-medium">{item.user_email}</p>}
          </div>
        </div>
      </td>

      {/* Product */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-2 max-w-[160px]">
          <Package className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="text-xs font-bold text-slate-600 truncate">{item.product_name || "—"}</span>
        </div>
      </td>

      {/* Rating */}
      <td className="px-5 py-4 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <Stars rating={item.rating} />
          <span className="text-xs font-black text-slate-500">{item.rating}.0</span>
        </div>
      </td>

      {/* Comment */}
      <td className="px-5 py-4 max-w-[260px]">
        <p className="text-xs text-slate-500 italic leading-relaxed line-clamp-2">"{item.comment}"</p>
        {item.admin_reply && (
          <div className="mt-1.5 flex items-center gap-1.5">
            <Reply className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
            <p className="text-[10px] text-indigo-500 font-bold line-clamp-1 italic">{item.admin_reply}</p>
          </div>
        )}
      </td>

      {/* Status */}
      <td className="px-5 py-4 whitespace-nowrap">
        <StatusPill status={item.status} />
      </td>

      {/* Date */}
      <td className="px-5 py-4 whitespace-nowrap">
        <p className="text-xs font-bold text-slate-500">
          {new Date(item.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
        </p>
      </td>

      {/* Actions */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {item.status !== "Published" && (
            <button onClick={onApprove} title="Approve"
              className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center border border-emerald-100">
              <CheckCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {item.status !== "Flagged" && (
            <button onClick={onFlag} title="Flag"
              className="w-8 h-8 rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center border border-red-100">
              <AlertCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button onClick={onReply} title="Reply"
            className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-500 hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center border border-indigo-100">
            <Reply className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} title="Delete"
            className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center border border-slate-100">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
};

/* ══════════════════════════════════════════
   REVIEW CARD
══════════════════════════════════════════ */
const ReviewCard = ({ item, activeReplyId, replyText, setReplyText, setActiveReplyId, onApprove, onFlag, onDelete, onReply }) => {
  const isReplyOpen = activeReplyId === item.id;
  const grad = avatarGrad(item.user_name);

  return (
    <div className={`group relative bg-white rounded-[2rem] border flex flex-col overflow-hidden transition-all duration-500 hover:shadow-2xl hover:shadow-slate-900/10 hover:-translate-y-1
      ${item.status === "Pending"   ? "border-amber-200 shadow-md shadow-amber-500/5"  : ""}
      ${item.status === "Flagged"   ? "border-red-200   shadow-md shadow-red-500/5"    : ""}
      ${item.status === "Published" ? "border-slate-100 shadow-sm"                     : ""}
      ${!["Pending","Flagged","Published"].includes(item.status) ? "border-slate-100 shadow-sm" : ""}
    `}>
      {/* Color accent bar */}
      <div className={`h-1 w-full
        ${item.status === "Published" ? "bg-gradient-to-r from-emerald-400 to-teal-500"  : ""}
        ${item.status === "Pending"   ? "bg-gradient-to-r from-amber-400  to-orange-500" : ""}
        ${item.status === "Flagged"   ? "bg-gradient-to-r from-red-400    to-rose-500"   : ""}
        ${!["Pending","Flagged","Published"].includes(item.status) ? "bg-slate-100" : ""}
      `} />

      <div className="p-5 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center text-white text-sm font-black shadow-lg shrink-0`}>
            {item.user_name?.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h4 className="font-black text-slate-800 text-sm truncate">{item.user_name}</h4>
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
              {new Date(item.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
            </p>
          </div>
        </div>
        <StatusPill status={item.status} />
      </div>

      <div className="px-5 pb-3"><Stars rating={item.rating} /></div>

      <div className="flex-1 px-5 space-y-3">
        <div className="relative">
          <span className="absolute -top-1 -left-1 text-4xl text-slate-100 font-black leading-none select-none">"</span>
          <p className="text-sm text-slate-600 italic leading-relaxed line-clamp-4 min-h-[5rem] pl-3">{item.comment}</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
          <Package className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <p className="text-[10px] font-black text-slate-600 truncate">{item.product_name || "Deleted Product"}</p>
          {item.product_id && (
            <span className="ml-auto text-[8px] font-black bg-slate-200 text-slate-400 px-1.5 py-0.5 rounded shrink-0">#{item.product_id}</span>
          )}
        </div>
        {item.review_image && (
          <div className="relative h-32 rounded-2xl overflow-hidden border border-slate-100 group/img">
            <img src={item.review_image} alt="Review" className="w-full h-full object-cover group-hover/img:scale-110 transition-transform duration-700" />
            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
              <ArrowUpRight className="text-white w-6 h-6" />
            </div>
          </div>
        )}
        {item.admin_reply && (
          <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-100">
            <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-1 flex items-center gap-1">
              <Reply className="w-2.5 h-2.5" /> Official Reply
            </p>
            <p className="text-[11px] font-medium text-slate-500 italic leading-snug line-clamp-2">{item.admin_reply}</p>
          </div>
        )}
      </div>

      <div className="p-4 mt-4 border-t border-slate-50 flex items-center justify-between bg-slate-50/40">
        <div className="flex items-center gap-1">
          {item.status !== "Published" && (
            <button onClick={onApprove} title="Approve" className="p-2.5 bg-white text-emerald-500 border border-emerald-100 rounded-xl hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all shadow-sm">
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
          {item.status !== "Flagged" && (
            <button onClick={onFlag} title="Flag" className="p-2.5 bg-white text-red-400 border border-red-100 rounded-xl hover:bg-red-500 hover:text-white hover:border-red-500 transition-all shadow-sm">
              <AlertCircle className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setActiveReplyId(isReplyOpen ? null : item.id)}
            className={`p-2.5 rounded-xl border transition-all shadow-sm
              ${isReplyOpen ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-indigo-500 border-indigo-100 hover:bg-indigo-600 hover:text-white hover:border-indigo-600"}`}
          >
            <Reply className="w-4 h-4" />
          </button>
        </div>
        <button onClick={onDelete} className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Reply slide-up */}
      {isReplyOpen && (
        <div className="absolute inset-0 z-20 bg-white/95 backdrop-blur-sm p-5 flex flex-col animate-in slide-in-from-bottom-full duration-300 rounded-[2rem]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-indigo-100 flex items-center justify-center">
                <Reply className="w-3.5 h-3.5 text-indigo-600" />
              </div>
              <span className="text-xs font-black text-slate-800 uppercase tracking-widest">Official Reply</span>
            </div>
            <button onClick={() => setActiveReplyId(null)} className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 transition-all">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mb-2 text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">
            Replying to <span className="text-slate-700">{item.user_name}</span>
          </div>
          <textarea
            placeholder="Write your official response..."
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            className="flex-1 w-full p-4 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 text-xs font-semibold text-slate-700 resize-none mb-4 transition-all"
          />
          <button
            onClick={onReply}
            disabled={!replyText.trim()}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-40 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
          >
            <Send className="w-3 h-3" /> Send Reply
          </button>
        </div>
      )}
    </div>
  );
};

export default Reviews;
