import React, { useState, useEffect } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import {
    FiArrowLeft,
    FiPackage,
    FiTruck,
    FiCheckCircle,
    FiClock,
    FiUser,
    FiMail,
    FiPhone,
    FiMapPin,
    FiPrinter,
    FiDownload,
    FiMoreVertical,
    FiCreditCard,
    FiXCircle
} from "react-icons/fi";
const logo = "/logo.png";
import api, { getFileUrl } from "../../api";
import { toast, Toaster } from "react-hot-toast";

const normalizeShippingAddress = (address) => {
    if (address && typeof address === "object") return address;
    if (typeof address !== "string" || !address.trim()) return {};

    try {
        const parsed = JSON.parse(address);
        return parsed && typeof parsed === "object" ? parsed : { street_address: address };
    } catch {
        return { street_address: address };
    }
};

const OrderDetail = () => {
    const { id } = useParams();
    const [order, setOrder] = useState(null);
    const orderReference = order?.order_id || `ORD${String(order?.id ?? "").padStart(5, "0")}`;
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);

    // Status update states
    const [selectedStatus, setSelectedStatus] = useState("");
    const [trackingNumber, setTrackingNumber] = useState("");
    const [courierName, setCourierName] = useState("");
    const [shippedAt, setShippedAt] = useState("");
    const [cancellationReason, setCancellationReason] = useState("");
    const [cancelledAt, setCancelledAt] = useState("");

    const location = useLocation();

    useEffect(() => {
        fetchOrderDetail();
    }, [id]);

    useEffect(() => {
        if (!loading && order && location.state?.autoPrint) {
            handlePrint();
            // Clear state so it doesn't print again on refresh
            window.history.replaceState({}, document.title);
        }
    }, [loading, order, location.state]);

    const fetchOrderDetail = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/orders/${id}`);
            const orderData = res.data;
            const address = normalizeShippingAddress(orderData.shipping_address);
            const items = Array.isArray(orderData.items)
                ? orderData.items.map((item) => ({
                    ...item,
                    product_name: item?.product_name || item?.name || item?.product?.name || "Product",
                }))
                : [];
            const orderDetails = {
                ...orderData,
                customer_name: orderData.customer_name || address.customer_name || address.name || "",
                customer_phone: orderData.customer_phone || address.customer_phone || address.phone || "",
                customer_email: orderData.customer_email || address.customer_email || address.email || "",
                street_address: orderData.street_address || address.street_address || address.street || address.address_line_1 || address.address_line1 || address.address || "",
                city: orderData.city || address.city || "",
                district: orderData.district || address.district || "",
                state: orderData.state || address.state || "",
                zip_code: orderData.zip_code || address.zip_code || address.zip || address.postal_code || address.pincode || address.pin_code || "",
                country: orderData.country || address.country || "",
                items,
            };

            setOrder(orderDetails);
            setSelectedStatus(orderDetails.status);
            setTrackingNumber(orderDetails.tracking_number || "");
            setCourierName(orderDetails.courier_name || "");
            setShippedAt(orderDetails.shipped_at ? new Date(orderDetails.shipped_at).toISOString().slice(0, 16) : "");
            setCancellationReason(orderDetails.cancellation_reason || "");
            setCancelledAt(orderDetails.cancelled_at ? new Date(orderDetails.cancelled_at).toISOString().slice(0, 16) : "");
        } catch (error) {
            console.error("Fetch Order Detail Error:", error);
            toast.error("Failed to load order details");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        if (!order) return;

        const logoUrl = logo.startsWith('http') ? logo : window.location.origin + (logo.startsWith('/') ? logo : '/' + logo);
        const items = Array.isArray(order.items) ? order.items : [];
        const subtotal = Number(order.subtotal_before_discount ?? order.total_amount ?? 0);
        const couponDiscount = Number(order.coupon_discount || 0);
        const deliveryCharge = Number(order.delivery_charge || 0);
        const addressLines = [
            streetAddress,
            [city, district].filter(Boolean).join(", "),
            [state, zipCode].filter(Boolean).join(" "),
            country
        ].filter(Boolean);

        const itemsHTML = items
            .map((i, index) => {
                const productName = i.product_name || i.name || i.title || "Product";
                const sizeVal = i.variant_size || "";
                const colorVal = i.variant_color || "";
                const finalImgUrl = getProductImage(i);

                return `
          <tr>
            <td style="border:1px solid #ddd;padding:10px;text-align:center;">${index + 1}</td>
            <td style="border:1px solid #ddd;padding:10px;display:flex;align-items:center;gap:10px;">
              <img src="${finalImgUrl}" alt="${productName}" style="width:50px;height:50px;object-fit:cover;border-radius:5px;border:1px solid #ddd;" />
              <div style="display:flex;flex-direction:column;text-align:left;">
                <span style="font-weight:bold;">${productName}</span>
                <small style="color:#666;margin-top:4px;font-size:10px;">${sizeVal ? 'Size: ' + sizeVal : ''} ${colorVal ? '| Color: ' + colorVal : ''}</small>
              </div>
            </td>
            <td style="border:1px solid #ddd;padding:10px;text-align:center;">${i.quantity || 1}</td>
            <td style="border:1px solid #ddd;padding:10px;text-align:center;">₹${Number(i.price || 0).toLocaleString()}</td>
            <td style="border:1px solid #ddd;padding:10px;text-align:center;">₹${Number((i.quantity || 1) * (i.price || 0)).toLocaleString()}</td>
          </tr>`;
            })
            .join("");

        const html = `
        <div id="printableArea" style="font-family: 'Segoe UI', Arial, sans-serif; color: #333; padding: 40px; border: 1px solid #eee; max-width: 800px; margin: auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #3b82f6;padding-bottom:20px;margin-bottom:30px;">
            <img src="${logoUrl}" style="height:70px;" />
            <div style="text-align:right;">
                <div style="font-size:32px;color:#3b82f6;font-weight:900;text-transform:uppercase;letter-spacing:1px;">Invoice</div>
                <div style="font-size:14px;color:#94a3b8;font-weight:bold;margin-top:4px;">#${orderReference}</div>
            </div>
          </div>
    
          <div style="display:flex;justify-content:space-between;margin-top:20px;flex-wrap:wrap;gap:30px;">
            <div style="flex:1; min-width:240px; font-size:14px;">
              <h3 style="font-size:12px;text-transform:uppercase;color:#94a3b8;letter-spacing:1.5px;margin-bottom:15px;font-weight:900;">Customer Info</h3>
              <p style="margin:5px 0;"><strong>Name:</strong> ${customerName}</p>
              <p style="margin:5px 0;"><strong>Email:</strong> ${customerEmail}</p>
              <p style="margin:5px 0;"><strong>Phone:</strong> ${customerPhone}</p>
              <p style="margin:5px 0;"><strong>Address:</strong> ${addressLines.length ? addressLines.join(", ") : "N/A"}</p>
              ${order.pickup_date || order.pickup_time || order.pickup_person_name || order.pickup_person_phone ? `
                <p style="margin:5px 0;"><strong>Pickup Date:</strong> ${order.pickup_date || "N/A"}</p>
                <p style="margin:5px 0;"><strong>Pickup Time:</strong> ${order.pickup_time || "N/A"}</p>
                <p style="margin:5px 0;"><strong>Pickup Person:</strong> ${order.pickup_person_name || "N/A"}</p>
                <p style="margin:5px 0;"><strong>Pickup Phone:</strong> ${order.pickup_person_phone || "N/A"}</p>
              ` : ''}
            </div>
    
            <div style="flex:1; min-width:240px; font-size:14px;">
              <h3 style="font-size:12px;text-transform:uppercase;color:#94a3b8;letter-spacing:1.5px;margin-bottom:15px;font-weight:900;">Order Info</h3>
              <p style="margin:5px 0;"><strong>Shop:</strong> Sri Saravana Bangles</p>
              <p style="font-size:12px; color:#64748b; margin-bottom:10px; line-height:1.4;">
                78/3, Chetty Street Tirupattur,<br/>
                Near AVS Mahal and Jain Temple 635601<br/>
                Ph: +91 7010575375
              </p>
              <p style="margin:5px 0;"><strong>Order ID:</strong> ${orderReference}</p>
              <p style="margin:5px 0;"><strong>Order Type:</strong> ${order.order_type || "Shop"}</p>
              <p style="margin:5px 0;"><strong>Status:</strong> <span style="text-transform:uppercase; font-size:10px; background:#eff6ff; color:#1d4ed8; padding:2px 8px; border-radius:4px; font-weight:bold;">${order.status || "-"}</span></p>
              <p style="margin:5px 0;"><strong>Payment:</strong> ${order.payment_method || "Online"}</p>
              <p style="margin:5px 0;"><strong>Payment Status:</strong> ${order.payment_status || "N/A"}</p>
              <p style="margin:5px 0;"><strong>Date:</strong> ${new Date(order.created_at).toLocaleString()}</p>
            </div>
          </div>
    
          <h3 style="margin-top:40px;font-size:12px;text-transform:uppercase;color:#94a3b8;letter-spacing:1.5px;font-weight:900;">Item Manifest</h3>
          <table style="width:100%;border-collapse:collapse;margin-top:15px;font-size:13px;">
            <thead>
              <tr style="background:#f8fafc; color:#64748b;">
                <th style="border:1px solid #e2e8f0;padding:12px;text-align:center;width:40px;">#</th>
                <th style="border:1px solid #e2e8f0;padding:12px;text-align:left;">Product Details</th>
                <th style="border:1px solid #e2e8f0;padding:12px;text-align:center;width:60px;">Qty</th>
                <th style="border:1px solid #e2e8f0;padding:12px;text-align:center;width:100px;">Price</th>
                <th style="border:1px solid #e2e8f0;padding:12px;text-align:center;width:100px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHTML}
            </tbody>
          </table>
    
          <div style="margin-top:30px; border-top:2px solid #f1f5f9; padding-top:20px; display:flex; justify-content:flex-end;">
            <div style="width:250px; text-align:right; font-size:14px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <span style="color:#64748b;">Subtotal:</span>
                    <span style="font-weight:bold;">₹${subtotal.toLocaleString()}</span>
                </div>
                ${couponDiscount > 0 ? `<div style="display:flex; justify-content:space-between; margin-bottom:8px;"><span style="color:#64748b;">Coupon ${order.coupon_code ? `(${order.coupon_code})` : "Discount"}:</span><span style="font-weight:bold;">-₹${couponDiscount.toLocaleString()}</span></div>` : ""}
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <span style="color:#64748b;">Shipping:</span>
                    <span style="font-weight:bold;">${deliveryCharge > 0 ? `₹${deliveryCharge.toLocaleString()}` : "Free"}</span>
                </div>
                <div style="display:flex; justify-content:space-between; padding-top:10px; border-top:1px solid #f1f5f9; margin-top:10px;">
                    <span style="font-size:16px; font-weight:900; color:#1e293b;">Total Amount:</span>
                    <span style="font-size:20px; font-weight:900; color:#3b82f6;">₹${Number(order.total_amount).toLocaleString()}</span>
                </div>
            </div>
          </div>
    
          <div style="text-align:center;margin-top:60px;font-size:12px;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:20px;">
            <p style="margin:0; font-weight:bold; color:#64748b;">Thank you for shopping with Sri Saravana Bangles!</p>
            <p style="margin:5px 0 0 0;">For any support, please contact us at support@saravanashoppings.in</p>
          </div>
        </div>
      `;

        // Create hidden iframe
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        iframe.style.visibility = "hidden";
        document.body.appendChild(iframe);

        const doc = (iframe.contentWindow && iframe.contentWindow.document) || iframe.contentDocument;

        try {
            doc.open();
            doc.write(`<!doctype html><html><head><title>Invoice - ${orderReference}</title><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${html}</body></html>`);
            doc.close();
        } catch (err) {
            console.error("Error writing to print iframe:", err);
            document.body.removeChild(iframe);
            window.print();
            return;
        }

        const triggerPrint = () => {
            try {
                const win = iframe.contentWindow || iframe;
                win.focus && win.focus();
                win.print && win.print();
            } catch (e) {
                console.error("Print error:", e);
            } finally {
                setTimeout(() => {
                    try { document.body.removeChild(iframe); } catch { }
                }, 1000);
            }
        };

        const imgs = doc.getElementsByTagName("img") || [];
        if (imgs.length === 0) {
            setTimeout(triggerPrint, 500);
        } else {
            let loaded = 0;
            const checkDone = () => {
                loaded++;
                if (loaded >= imgs.length) triggerPrint();
            };
            for (let i = 0; i < imgs.length; i++) {
                const img = imgs[i];
                if (img.complete) checkDone();
                else {
                    img.addEventListener("load", checkDone);
                    img.addEventListener("error", checkDone);
                }
            }
            setTimeout(triggerPrint, 4000);
        }
    };

    const getProductImage = (item) => {
        let imgUrl = null;
        try {
            // Helper to clean and prefix URL
            // use getFileUrl to resolve image path

            // 1. Check direct image from order item
            if (item.image && typeof item.image === 'string' && !item.image.startsWith('[')) {
                imgUrl = item.image;
            } 
            // 2. Check if image is a JSON string
            else if (item.image && typeof item.image === 'string' && item.image.startsWith('[')) {
                try {
                    const parsed = JSON.parse(item.image);
                    if (Array.isArray(parsed) && parsed.length > 0) imgUrl = parsed[0];
                } catch (e) {}
            }

            // 3. Fallback to variants from product join
            if (!imgUrl && item.variants && Array.isArray(item.variants) && item.variants.length > 0) {
                const firstVariant = item.variants[0];
                if (firstVariant.images) {
                    const vImgs = typeof firstVariant.images === 'string' ? JSON.parse(firstVariant.images) : firstVariant.images;
                    if (Array.isArray(vImgs) && vImgs.length > 0) imgUrl = vImgs[0];
                }
            }

            // 4. Final attempt: item might have "images" directly
            if (!imgUrl && item.images) {
                const imgs = typeof item.images === 'string' ? JSON.parse(item.images) : item.images;
                if (Array.isArray(imgs) && imgs.length > 0) imgUrl = imgs[0];
            }

            const finalUrl = getFileUrl(imgUrl);
            if (finalUrl) return finalUrl;

        } catch (error) {
            console.error("Error getting product image:", error);
        }

        // Final Fallback: UI Avatars
        return `https://ui-avatars.com/api/?name=${encodeURIComponent(item.product_name || item.name || item.title || 'Product')}&background=random`;
    };


    const handleStatusUpdate = async () => {
        if (!selectedStatus) return toast.error("Please select a status");

        setUpdating(true);
        try {
            const updateData = { status: selectedStatus };

            if (selectedStatus === 'Shipping') {
                if (!trackingNumber || !courierName) {
                    toast.error("Docket Number and Courier Name are required for Shipping");
                    setUpdating(false);
                    return;
                }
                updateData.tracking_number = trackingNumber;
                updateData.courier_name = courierName;
                if (shippedAt) updateData.shipped_at = shippedAt;
            }

            if (selectedStatus === 'Cancelled') {
                if (!cancellationReason) {
                    toast.error("Cancellation reason is required");
                    setUpdating(false);
                    return;
                }
                updateData.cancellation_reason = cancellationReason;
                if (cancelledAt) updateData.cancelled_at = cancelledAt;
            }

            await api.put(`/orders/${id}/status`, updateData);
            toast.success(`Order updated to ${selectedStatus}`);
            fetchOrderDetail();
        } catch (error) {
            toast.error("Status update failed");
        } finally {
            setUpdating(false);
        }
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case "Order Placed": return "bg-blue-100 text-blue-700";
            case "Packing": return "bg-indigo-100 text-indigo-700";
            case "Shipping": return "bg-amber-100 text-amber-700";
            case "Out for Delivery": return "bg-cyan-100 text-cyan-700";
            case "Delivered": return "bg-emerald-100 text-emerald-700";
            case "Cancelled": return "bg-red-100 text-red-700";
            case "New": return "bg-gray-100 text-gray-700 border border-gray-200";
            case "Processing": return "bg-indigo-50 text-indigo-500 border border-indigo-100";
            case "Shipped": return "bg-amber-50 text-amber-500 border border-amber-100";
            default: return "bg-gray-100 text-gray-700";
        }
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-40 gap-4">
            <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="text-gray-400 font-black uppercase tracking-widest text-xs">Retrieving Order Artifacts...</p>
        </div>
    );

    if (!order) return <div className="p-20 text-center font-bold text-gray-400">Order not found</div>;

    const shippingAddress = normalizeShippingAddress(order.shipping_address);
    const legacyAddress = order.address && typeof order.address === "object" ? order.address : {};
    const customerName = shippingAddress.customer_name || order.customer_name || "Guest Customer";
    const customerPhone = shippingAddress.customer_phone || order.customer_phone;
    const customerEmail = shippingAddress.customer_email || order.customer_email;
    const streetAddress = shippingAddress.street_address || shippingAddress.street || shippingAddress.address || legacyAddress.street_address || legacyAddress.street || legacyAddress.address || order.street_address || (typeof order.address === "string" ? order.address : "");
    const city = shippingAddress.city || legacyAddress.city || order.city;
    const district = shippingAddress.district || legacyAddress.district || order.district;
    const state = shippingAddress.state || legacyAddress.state || order.state;
    const zipCode = shippingAddress.zip_code || shippingAddress.zip || legacyAddress.zip_code || legacyAddress.zip || order.zip_code;
    const country = shippingAddress.country || legacyAddress.country || order.country;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <Toaster position="top-right" />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
                <div className="flex items-center gap-4">
                    <Link to="/admin/orders/all" className="p-2 bg-white border border-gray-100 rounded-xl text-gray-400 hover:text-blue-600 transition-all shadow-sm">
                        <FiArrowLeft size={20} />
                    </Link>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Order #{orderReference}</h1>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusStyle(order.status)}`}>
                                {order.status}
                            </span>
                        </div>
                        <p className="text-sm text-gray-500 font-medium mt-1 uppercase tracking-widest text-[10px] italic">Placed on {new Date(order.created_at).toLocaleString()}</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button onClick={handlePrint} className="p-3 bg-white border border-gray-100 rounded-xl text-gray-400 hover:text-blue-600 transition-all shadow-sm">
                        <FiPrinter />
                    </button>
                    <button className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95">
                        <FiDownload size={14} /> Export Invoice
                    </button>
                </div>
            </div>

            {/* Print Only Header (Hidden in Browser) */}
            <div className="hidden print:block border-b-4 border-slate-900 pb-8 mb-8">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-4xl font-black text-slate-900 uppercase">Store Invoice</h1>
                        <p className="text-sm font-bold text-gray-500 mt-2 italic">Official Manifest Record</p>
                    </div>
                    <div className="text-right">
                        <h2 className="text-xl font-black text-slate-800">#{orderReference}</h2>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Date: {new Date(order.created_at).toLocaleDateString()}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 print-container print:block">
                <div className="lg:col-span-2 space-y-6 sm:space-y-8">
                    {/* Items */}
                    <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
                        <div className="p-8 border-b border-gray-50 flex items-center justify-between">
                            <h3 className="text-xl font-black text-slate-800 tracking-tight">Manifest Items</h3>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 px-3 py-1 rounded-lg">{order.items?.length || 0} Products</span>
                        </div>
                        <div className="divide-y divide-gray-50">
                            {order.items?.map((item) => {
                                const productName = item.product_name || item.name || item.title || "Product";
                                return (
                                <div key={item.id} className="p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6 group hover:bg-blue-50/20 transition-all">
                                    <div className="w-16 h-16 rounded-2xl bg-gray-50 overflow-hidden border border-gray-100 shrink-0 shadow-sm animate-in zoom-in-90 duration-300">
                                        <img
                                            src={getProductImage(item)}
                                            alt={productName}
                                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                            onError={(e) => {
                                                if (!e.target.src.includes('ui-avatars')) {
                                                    e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(productName)}&background=random`;
                                                }
                                            }}
                                        />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-black text-slate-800 text-md tracking-tight">{productName}</h4>

                                        <p className="text-xs font-bold text-gray-400 mt-2 italic uppercase tracking-wider">Unit Price: ₹{parseFloat(item.price).toLocaleString()}</p>
                                    </div>
                                    <div className="flex items-center gap-3 mt-1.5">
                                        {item.variant_color && (
                                            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-100 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-500">
                                                <div className="w-2 h-2 rounded-full border border-gray-200" style={{ backgroundColor: item.variant_color.startsWith('#') ? item.variant_color : 'transparent' }}></div>
                                                {item.variant_color}
                                            </span>
                                        )}
                                        {item.variant_size && (
                                            <span className="px-2.5 py-1 bg-blue-50 border border-blue-100 rounded-lg text-[10px] font-black uppercase tracking-widest text-blue-600">
                                                Size: {item.variant_size}
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Quantity: {item.quantity}</p>
                                        <p className="font-black text-blue-600 text-xl tracking-tight">₹{(item.price * item.quantity).toLocaleString()}</p>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                        <div className="bg-white p-8 sm:p-10 text-slate-800">
                            <div className="w-full max-w-sm ml-auto space-y-3">
                                <div className="flex justify-between gap-4 text-sm font-semibold text-slate-500">
                                    <span>Subtotal</span>
                                    <span>₹{Number(order.subtotal_before_discount ?? order.total_amount ?? 0).toLocaleString()}</span>
                                </div>
                                {Number(order.coupon_discount || 0) > 0 && (
                                    <div className="flex justify-between gap-4 text-sm font-semibold text-emerald-600">
                                        <span>Coupon {order.coupon_code ? `(${order.coupon_code})` : "Discount"}</span>
                                        <span>-₹{Number(order.coupon_discount).toLocaleString()}</span>
                                    </div>
                                )}
                                <div className="flex justify-between gap-4 text-sm font-semibold text-slate-500">
                                    <span>Delivery Charges</span>
                                    <span>{Number(order.delivery_charge || 0) > 0 ? `₹${Number(order.delivery_charge).toLocaleString()}` : "Free"}</span>
                                </div>
                                <div className="pt-4 border-t border-slate-100 flex justify-between items-end gap-4">
                                    <span className="font-bold text-slate-700">Total Settlement</span>
                                    <span className="text-xl font-black text-blue-600">₹{Number(order.total_amount || 0).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Payment */}
                    {/* <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col md:flex-row gap-8 items-center group">
                        <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center text-3xl shrink-0 group-hover:scale-110 transition-transform">
                            <FiCreditCard />
                        </div>
                        <div className="flex-1 text-center md:text-left">
                            <h3 className="text-lg font-black text-slate-800 tracking-tight">Payment Channel</h3>
                            <p className="text-sm text-gray-400 font-bold mt-1">Processed via <span className="text-blue-600 font-black uppercase tracking-widest">{order.payment_method}</span> System</p>
                            {order.payment_id && (
                                <p className="text-[9px] font-black text-gray-300 uppercase tracking-widest mt-2">Ref ID: <span className="text-slate-600">{order.payment_id}</span></p>
                            )}
                        </div>
                        <div className={`px-6 py-2 rounded-full font-black text-[10px] uppercase tracking-[0.2em] border ${order.payment_status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                            {order.payment_status || 'Verified Payment'}
                        </div>
                    </div> */}

                    {/* Logistics Detail Card */}
                    {/* {(order.tracking_number || order.cancellation_reason) && (
                        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-4 animate-in fade-in duration-500">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-400 italic">
                                {order.status === 'Cancelled' ? 'Incidence Report' : 'Logistics Intelligence'}
                            </h3>
                            {order.tracking_number && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-4 bg-gray-50 rounded-2xl">
                                        <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest mb-1">Carrier Entity</p>
                                        <p className="text-sm font-black text-slate-800 uppercase">{order.courier_name || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-2xl">
                                        <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest mb-1">Docket Ref</p>
                                        <p className="text-sm font-black text-blue-600 tracking-wider">{order.tracking_number}</p>
                                    </div>
                                    {order.shipped_at && (
                                        <div className="col-span-2 p-4 bg-blue-50/50 rounded-2xl border border-blue-100/30 flex justify-between items-center">
                                            <p className="text-[8px] font-black text-blue-400 uppercase tracking-widest">System Shipped At</p>
                                            <p className="text-xs font-black text-blue-600 italic">{new Date(order.shipped_at).toLocaleString()}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                            {order.cancellation_reason && (
                                <div className="space-y-4">
                                    <div className="p-6 bg-red-50 rounded-2xl border border-red-100">
                                        <p className="text-[8px] font-black text-red-400 uppercase tracking-widest mb-2">Primary Reason for Void</p>
                                        <p className="text-sm font-bold text-red-700 italic leading-relaxed">"{order.cancellation_reason}"</p>
                                    </div>
                                    {order.cancelled_at && (
                                        <div className="p-4 bg-gray-50 rounded-2xl flex justify-between items-center">
                                            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Termination Timestamp</p>
                                            <p className="text-xs font-black text-slate-600 italic">{new Date(order.cancelled_at).toLocaleString()}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )} */}
                </div>

                {/* Right Column */}
                <div className="space-y-8">
                    {/* Customer */}
                    <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-8">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-slate-800 uppercase tracking-widest text-[10px] italic">Manifest Destination</h3>
                        </div>
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-24 h-24 rounded-3xl bg-slate-900 border-4 border-white shadow-2xl flex items-center justify-center text-white text-3xl font-black">
                                {(order.customer_name || "C").charAt(0)}
                            </div>
                            <div>
                                <h4 className="text-2xl font-black text-slate-800 tracking-tight">{order.customer_name || "Guest Customer"}</h4>
                                <div className="flex flex-col items-center gap-1 mt-2 justify-center">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                                        <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest">{order.user_id ? 'Registered' : 'Guest'} Customer</p>
                                    </div>
                                    {order.user_id && (
                                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">ID: {order.user_id}</p>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="space-y-6 pt-8 border-t border-gray-50">
                            <div className="flex items-center gap-4 group">
                                <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm"><FiPhone size={18} /></div>
                                <div>
                                    <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em] mb-1">Contact Link</p>
                                    <p className="text-sm font-black text-slate-600">{order.customer_phone || "Not provided"}</p>
                                </div>
                            </div>
                            {customerEmail && (
                                <div className="flex items-center gap-4 group">
                                    <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm"><FiMail size={18} /></div>
                                    <div>
                                        <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em] mb-1">Email Feed</p>
                                        <p className="text-sm font-black text-slate-600 truncate">{customerEmail}</p>
                                    </div>
                                </div>
                            )}
                            <div className="flex items-start gap-4 group">
                                <div className="w-12 h-12 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm"><FiMapPin size={18} /></div>
                                <div>
                                    <p className="text-[9px] font-black text-gray-300 uppercase tracking-[0.2em] mb-1">Shipping Vault</p>
                                    <div className="text-sm font-black text-slate-600 leading-relaxed italic">
                                        {order.street_address && <p>{order.street_address}</p>}
                                        {(order.city || order.district) && (
                                            <p>{[order.city, order.district].filter(Boolean).join(', ')}</p>
                                        )}
                                        {(order.state || order.zip_code) && (
                                            <p>{[order.state, order.zip_code].filter(Boolean).join(' - ')}</p>
                                        )}
                                        {order.country && <p>{order.country}</p>}
                                        {!order.street_address && order.address && <p>{order.address}</p>}
                                        {!order.street_address && !order.address && !order.city && !order.district && !order.state && !order.zip_code && !order.country && <p>Address not provided</p>}
                                    </div>
                                </div>
                            </div>
                            {(order.pickup_date || order.pickup_time || order.pickup_person_name || order.pickup_person_phone) && (
                                <div className="mt-4 p-6 bg-green-50 rounded-3xl border border-green-100">
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-green-500 mb-3">Pickup Details</p>
                                    <div className="grid gap-3 text-sm text-slate-700">
                                        {order.pickup_date && <div><span className="font-black">Date:</span> {new Date(order.pickup_date).toLocaleDateString()}</div>}
                                        {order.pickup_time && <div><span className="font-black">Time:</span> {order.pickup_time}</div>}
                                        {order.pickup_person_name && <div><span className="font-black">Person:</span> {order.pickup_person_name}</div>}
                                        {order.pickup_person_phone && <div><span className="font-black">Phone:</span> {order.pickup_person_phone}</div>}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-5">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                <FiCreditCard size={18} />
                            </div>
                            <h3 className="font-black text-slate-800 uppercase tracking-widest text-[10px]">Payment Details</h3>
                        </div>
                        <div className="space-y-4 border-t border-gray-50 pt-5">
                            <div className="flex items-center justify-between gap-4">
                                <span className="text-xs font-bold text-gray-400">Payment Method</span>
                                <span className="text-sm font-black text-slate-700 capitalize">{order.payment_method || "Not provided"}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <span className="text-xs font-bold text-gray-400">Payment Status</span>
                                <span className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ${
                                    String(order.payment_status || "").toLowerCase() === "paid"
                                        ? "bg-emerald-50 text-emerald-600"
                                        : "bg-amber-50 text-amber-600"
                                }`}>
                                    {order.payment_status || "Pending"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <span className="text-xs font-bold text-gray-400">Order Type</span>
                                <span className="text-sm font-black text-slate-700 capitalize">{order.order_type || "Not specified"}</span>
                            </div>
                            {order.payment_id && (
                                <div className="flex items-center justify-between gap-4">
                                    <span className="text-xs font-bold text-gray-400">Payment Reference</span>
                                    <span className="max-w-[60%] truncate text-xs font-bold text-slate-600">{order.payment_id}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {(order.tracking_number || order.courier_name || order.shipped_at || order.cancellation_reason || order.cancelled_at) && (
                        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-5">
                            <h3 className="font-black text-slate-800 uppercase tracking-widest text-[10px]">
                                {order.cancellation_reason || order.cancelled_at ? "Cancellation Details" : "Delivery Details"}
                            </h3>
                            <div className="space-y-4 border-t border-gray-50 pt-5">
                                {order.courier_name && (
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-xs font-bold text-gray-400">Courier</span>
                                        <span className="text-sm font-black text-slate-700">{order.courier_name}</span>
                                    </div>
                                )}
                                {order.tracking_number && (
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-xs font-bold text-gray-400">Tracking Number</span>
                                        <span className="text-sm font-black text-blue-600">{order.tracking_number}</span>
                                    </div>
                                )}
                                {order.shipped_at && (
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-xs font-bold text-gray-400">Shipped At</span>
                                        <span className="text-xs font-bold text-slate-600">{new Date(order.shipped_at).toLocaleString()}</span>
                                    </div>
                                )}
                                {order.cancellation_reason && (
                                    <div>
                                        <p className="text-xs font-bold text-gray-400 mb-1">Cancellation Reason</p>
                                        <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{order.cancellation_reason}</p>
                                    </div>
                                )}
                                {order.cancelled_at && (
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-xs font-bold text-gray-400">Cancelled At</span>
                                        <span className="text-xs font-bold text-slate-600">{new Date(order.cancelled_at).toLocaleString()}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Status Update Control */}
                    {/* <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-2xl space-y-6 no-print">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black uppercase tracking-widest text-[10px] opacity-40">Pipeline Control</h3>
                            {order.status !== selectedStatus && (
                                <span className="text-[9px] font-black bg-blue-600 px-2 py-0.5 rounded-full animate-pulse">Pending Sync</span>
                            )}
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Update Order Progress</label>
                                <select
                                    value={selectedStatus}
                                    onChange={(e) => setSelectedStatus(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 font-black uppercase tracking-widest text-xs outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer"
                                >
                                    {(() => {
                                        const flow = ["Order Placed", "Packing", "Shipping", "Out for Delivery", "Delivered"];
                                        const currentIndex = flow.indexOf(order.status);
                                        const options = currentIndex === -1 
                                            ? [...flow, "Cancelled", order.status] 
                                            : [...flow.slice(currentIndex), ...(currentIndex < 2 ? ["Cancelled"] : [])];
                                        
                                        // Since selectedStatus could be one of the future statuses the user is switching to,
                                        // we should also make sure it's included just in case
                                        const finalOptions = Array.from(new Set([...options, selectedStatus])).filter(Boolean);

                                        return finalOptions.map(status => (
                                            <option key={status} value={status} className="bg-slate-900">{status}</option>
                                        ));
                                    })()}
                                </select>
            </div>


            {selectedStatus === 'Shipping' && (
                <div className="space-y-4 pt-2 animate-in slide-in-from-top-4 duration-300">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-blue-400 ml-1">Docket Number / Tracking ID</label>
                        <input
                            type="text"
                            value={trackingNumber}
                            onChange={(e) => setTrackingNumber(e.target.value)}
                            placeholder="Enter AWB or Docket Number"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3 font-bold text-sm outline-none focus:border-blue-500/50 transition-all text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-blue-400 ml-1">Courier Service Name</label>
                        <input
                            type="text"
                            value={courierName}
                            onChange={(e) => setCourierName(e.target.value)}
                            placeholder="e.g. BlueDart, DTDC, Delhivery"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3 font-bold text-sm outline-none focus:border-blue-500/50 transition-all text-white"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-blue-400 ml-1">Shipment Time</label>
                        <input
                            type="datetime-local"
                            value={shippedAt || new Date().toISOString().slice(0, 16)}
                            onChange={(e) => setShippedAt(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3 font-bold text-sm outline-none focus:border-blue-500/50 transition-all text-white"
                        />
                    </div>
                </div>
            )}


            {selectedStatus === 'Cancelled' && (
                <div className="space-y-4 pt-2 animate-in slide-in-from-top-4 duration-300">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-red-400 ml-1">Cancellation Reason</label>
                        <textarea
                            value={cancellationReason}
                            onChange={(e) => setCancellationReason(e.target.value)}
                            placeholder="Reason for cancellation..."
                            rows="3"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3 font-bold text-sm outline-none focus:border-red-500/50 transition-all resize-none"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-red-400 ml-1">Cancellation Time</label>
                        <input
                            type="datetime-local"
                            value={cancelledAt || new Date().toISOString().slice(0, 16)}
                            onChange={(e) => setCancelledAt(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-3 font-bold text-sm outline-none focus:border-red-500/50 transition-all text-white"
                        />
                    </div>
                </div>
            )}

            <button
                onClick={handleStatusUpdate}
                disabled={updating || order.status === selectedStatus && !(['Shipping', 'Cancelled'].includes(selectedStatus) && (trackingNumber !== order.tracking_number || courierName !== order.courier_name || cancellationReason !== order.cancellation_reason))}
                className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm transition-all active:scale-95 shadow-xl ${updating ? 'bg-white/10 text-white/30 cursor-wait' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20'}`}
            >
                {updating ? (
                    <div className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-t-white rounded-full animate-spin"></div>
                        <span>Syncing...</span>
                    </div>
                ) : 'Execute Status Update'}
            </button>
        </div>
                    </div > */}
                </div >
            </div >
        </div >
    );
};

export default OrderDetail;
