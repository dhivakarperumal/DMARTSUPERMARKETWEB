import { useContext, useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { StoreContext } from "../../PrivateRouter/StoreContext";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import api, { getProductImageUrl } from "../../api";
import PageHeader from "../CommenComponents/PageHeader";
import toast from "react-hot-toast";
import { FiMapPin, FiPackage, FiCreditCard, FiShield, FiCheckCircle, FiClock, FiCheck, FiX } from "react-icons/fi";
import PageContainer from "../CommenComponents/PageContainer";

const Checkout = () => {
  const { cart, clearCart } = useContext(StoreContext);
  const { user } = useContext(AuthContext);
  const [paymentMethod, setPaymentMethod] = useState("online");
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [deliveryMethod, setDeliveryMethod] = useState("delivery");
  const navigate = useNavigate();
  const location = useLocation();

  const buyNowProduct = location.state?.product;
  const buyNowVariant = location.state?.variant;
  const buyNowSize = location.state?.size;
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [showSavedAddressModal, setShowSavedAddressModal] = useState(false);
  const distanceCalcIdRef = useRef(0);
  const [distanceInfo, setDistanceInfo] = useState({
    loading: false,
    loadingMessage: "",
    error: "",
    distanceKm: null,
  });
  const [deliveryCharges, setDeliveryCharges] = useState(null);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [storeSettings, setStoreSettings] = useState(null);
  const [taxSettings, setTaxSettings] = useState(null);

  const [pickupConfig] = useState(() => {
    const todayDate = new Date();
    const tomorrowDate = new Date(todayDate.getTime() + 24 * 60 * 60 * 1000);
    const formatDate = (date) => date.toISOString().slice(0, 10);
    return {
      allowedPickupDates: [formatDate(todayDate), formatDate(tomorrowDate)],
      allowedPickupTimes: Array.from({ length: 30 }, (_, index) => {
        const totalMinutes = 8 * 60 + index * 30;
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      }).filter((time) => time <= '22:30'),
    };
  });
  const { allowedPickupDates, allowedPickupTimes } = pickupConfig;
  const buyNowQuantity = location.state?.quantity || 1;
  const [locationData, setLocationData] = useState({
    address: "",
    latitude: "",
    longitude: "",
  });


  const fetchDeliveryCharges = async () => {
    try {
      const res = await api.get("/deliveryCharges");
      console.log("Delivery charges API response:", res.data);

      let chargesData = null;
      // API returns { success: true, data: settings }
      if (res.data?.data) {
        chargesData = res.data.data;
      } else if (res.data && !res.data.success) {
        // Fallback: handle both array and object responses
        if (Array.isArray(res.data)) {
          chargesData = res.data.length > 0 ? res.data[0] : null;
        } else if (typeof res.data === 'object') {
          chargesData = res.data;
        }
      }

      if (chargesData && typeof chargesData === "object") {
        setDeliveryCharges(chargesData);
        console.log("Delivery charges set to:", chargesData);
      } else {
        console.warn("No delivery charges data found");
      }
    } catch (error) {
      console.error("Error fetching delivery charges:", error);
    }
  };

  const fetchPaymentSettings = async () => {
    try {
      const response = await api.get("/settings/payment");
      if (response.data?.success && response.data?.data) {
        const dbData = response.data.data;
        const mappedSettings = {
          cashSupport: dbData.cash_support !== 0 && dbData.cash_support !== "0",
          onlinePaymentSupport: dbData.online_payment_support !== 0 && dbData.online_payment_support !== "0",
          upiSupport: dbData.upi_support !== 0 && dbData.upi_support !== "0",
          paymentType: dbData.payment_type || "upi",
          razorpayEnabled: dbData.razorpay_enabled !== 0 && dbData.razorpay_enabled !== "0",
          razorpayKey: dbData.razorpay_key || "",
          cardNumber: dbData.card_number || "",
          cardExpiry: dbData.card_expiry || "",
          cardCvv: dbData.card_cvv || "",
        };
        setPaymentSettings(mappedSettings);
        const availableMethods = [];
        if (mappedSettings.cashSupport) availableMethods.push("cash");
        if (mappedSettings.onlinePaymentSupport) availableMethods.push("online");
        if (availableMethods.length === 1) {
          setPaymentMethod(availableMethods[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching payment settings:", error);
    }
  };

  const fetchStoreSettings = async () => {
    try {
      const cached = localStorage.getItem('store_settings');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setStoreSettings(parsed);
          console.log("Store settings loaded from cache:", parsed);
          return parsed; // Return cached data
        } catch (e) {
          console.warn('Failed to parse cached store settings', e);
        }
      }

      const response = await api.get("/settings/store");
      if (response.data?.success && response.data?.data) {
        if (Object.keys(response.data.data).length > 0) {
          setStoreSettings(response.data.data);
          console.log("Store settings loaded from API:", response.data.data);
          try {
            localStorage.setItem('store_settings', JSON.stringify(response.data.data));
          } catch (e) {
            console.warn('Unable to persist store settings to localStorage', e);
          }
          return response.data.data; // Return API data
        }
      }
    } catch (error) {
      console.error("Error fetching store settings:", error);
      return null; // Return null on error
    }
  };

  const fetchTaxSettings = async () => {
    try {
      const response = await api.get("/settings/tax");
      if (response.data?.success && response.data?.data) {
        setTaxSettings(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching tax settings:", error);
    }
  };

  useEffect(() => {
    const initializeCheckout = async () => {
      await Promise.all([
        fetchDeliveryCharges(),
        fetchPaymentSettings(),
        fetchStoreSettings(),
        fetchTaxSettings(),
      ]);
    };

    initializeCheckout();
  }, []);

  // Recalculate delivery charge when distance or charges change
  useEffect(() => {
    if (distanceInfo.distanceKm && deliveryCharges) {
      console.log("Recalculating delivery charge with distance:", distanceInfo.distanceKm, "and charges:", deliveryCharges);
    }
  }, [distanceInfo.distanceKm, deliveryCharges]);

  // Check if user is a new customer and auto-apply coupon
  useEffect(() => {
    const checkAndApplyNewCustomerCoupon = async () => {
      try {
        // Check if user has any previous orders
        const userOrders = await api.get(`/orders/user/${user?.user_id}`);
        const isNewCustomer = !userOrders.data || userOrders.data.length === 0;

        if (isNewCustomer) {
          // Fetch coupons
          const couponsRes = await api.get("/coupons");
          const now = Date.now();
          const newCustomerCoupons = couponsRes.data?.coupons?.filter((c) => {
            if (c.coupon_scope !== "new_customers_only" || c.status !== "active") return false;
            if (!c.expiry_date) return true;
            const exp = new Date(c.expiry_date);
            if (Number.isNaN(exp.getTime())) return false;
            const endOfDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate(), 23, 59, 59, 999);
            return now <= endOfDay.getTime();
          });

          if (newCustomerCoupons && newCustomerCoupons.length > 0) {
            const coupon = newCustomerCoupons[0];
            setAppliedCoupon(coupon);
            setCouponCode(coupon.code);
            toast.success(`Welcome! Coupon "${coupon.code}" automatically applied`);
            console.log("Auto-applied new customer coupon:", coupon);
          }
        }
      } catch (error) {
        console.error("Error checking new customer status:", error);
      }
    };

    if (user?.user_id) {
      checkAndApplyNewCustomerCoupon();
    }
  }, [user?.user_id]);

  const checkoutItems = useMemo(() => {
    if (buyNowProduct) {
      return [
        {
          id: buyNowProduct.id,
          name: buyNowProduct.name,
          image: getProductImageUrl(buyNowProduct) || "/placeholder.png",
          price: buyNowProduct.offer_price || buyNowProduct.price,
          quantity: buyNowQuantity,
          size: buyNowSize,
          colorName: buyNowVariant?.color,
        },
      ];
    }
    return cart;
  }, [buyNowProduct, buyNowVariant, buyNowSize, buyNowQuantity, cart]);

  // Validate applied coupon when cart changes
  useEffect(() => {
    if (!appliedCoupon || checkoutItems.length === 0) return;

    const validateAppliedCoupon = () => {
      // For specific products coupons
      if (appliedCoupon.coupon_scope === "specific_products") {
        try {
          let applicableProductIds = [];
          if (typeof appliedCoupon.applicable_product_ids === "string") {
            applicableProductIds = JSON.parse(appliedCoupon.applicable_product_ids);
          } else if (Array.isArray(appliedCoupon.applicable_product_ids)) {
            applicableProductIds = appliedCoupon.applicable_product_ids;
          }

          const hasApplicableProduct = checkoutItems.some(item => {
            const itemProductId = item.product_id || item.id;
            return applicableProductIds.includes(parseInt(itemProductId));
          });

          if (!hasApplicableProduct) {
            setCouponError("Applied coupon is no longer valid for your cart");
            setAppliedCoupon(null);
            setCouponCode("");
          }
        } catch (err) {
          console.error("Error validating coupon on cart change:", err);
        }
      }

      // For specific categories coupons
      if (appliedCoupon.coupon_scope === "specific_categories") {
        try {
          let applicableCategoryIds = [];
          if (typeof appliedCoupon.applicable_category_ids === "string") {
            applicableCategoryIds = JSON.parse(appliedCoupon.applicable_category_ids);
          } else if (Array.isArray(appliedCoupon.applicable_category_ids)) {
            applicableCategoryIds = appliedCoupon.applicable_category_ids;
          }

          const hasApplicableCategory = checkoutItems.some(item => {
            const itemCategoryId = item.category_id || item.categoryId;
            return itemCategoryId && applicableCategoryIds.includes(parseInt(itemCategoryId));
          });

          if (!hasApplicableCategory) {
            setCouponError("Applied coupon is no longer valid for your cart");
            setAppliedCoupon(null);
            setCouponCode("");
          }
        } catch (err) {
          console.error("Error validating coupon on cart change:", err);
        }
      }
    };

    validateAppliedCoupon();
  }, [checkoutItems, appliedCoupon]);

  const floorAmount = (value) => Math.max(0, Math.floor(Number(value || 0)));
  const formatCurrency = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const subtotal = Math.round(
    checkoutItems.reduce((sum, item) => sum + parseFloat(item.price || 0) * item.quantity, 0) * 100
  ) / 100;

  // Step 1: Calculate Tax & GST on subtotal from /admin/settings
  const isGstEnabled = Boolean(
    taxSettings &&
    !(taxSettings.enable_gst === 0 || taxSettings.enable_gst === false || taxSettings.enable_gst === "0")
  );
  const gstPercent = isGstEnabled
    ? parseFloat(String(taxSettings.default_gst_percentage || "0%").replace("%", "")) || 0
    : 0;
  const isTaxInclusive = isGstEnabled && taxSettings.tax_mode === "Tax Inclusive";

  let calculatedTax = 0;
  let taxLabel = "";
  if (isGstEnabled) {
    if (isTaxInclusive) {
      calculatedTax = (subtotal * gstPercent) / (100 + gstPercent);
      taxLabel = `Includes GST (${gstPercent}%)`;
    } else {
      calculatedTax = (subtotal * gstPercent) / 100;
      taxLabel = `GST (${gstPercent}%)`;
    }
  }
  const taxAmountValue = Math.round(calculatedTax * 100) / 100;

  // Amount after tax (for Tax Exclusive: subtotal + GST; for Tax Inclusive: subtotal already includes GST)
  const amountAfterTax = isTaxInclusive
    ? subtotal
    : Math.round((subtotal + taxAmountValue) * 100) / 100;

  // Step 2: Apply coupon discount on the post-tax amount
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discount_type === "percentage") {
      discountAmount = (amountAfterTax * parseFloat(appliedCoupon.discount_value || 0)) / 100;
    } else {
      discountAmount = parseFloat(appliedCoupon.discount_value || 0);
    }
    discountAmount = Math.min(amountAfterTax, Math.max(0, Math.round(discountAmount * 100) / 100));
  }

  const amountAfterCoupon = Math.max(0, Math.round((amountAfterTax - discountAmount) * 100) / 100);

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError("Please enter a coupon code");
      return;
    }

    setCouponLoading(true);
    setCouponError("");

    try {
      const res = await api.get("/coupons");
      const coupons = res.data?.coupons || [];

      const coupon = coupons.find(
        (c) => c.code.toLowerCase() === couponCode.toLowerCase() && c.status === "active"
      );

      if (!coupon) {
        setCouponError("Invalid or inactive coupon code");
        setAppliedCoupon(null);
        setCouponLoading(false);
        return;
      }

      // Check expiry
      if (new Date(coupon.expiry_date) < new Date()) {
        setCouponError("This coupon has expired");
        setAppliedCoupon(null);
        setCouponLoading(false);
        return;
      }

      // Check minimum order value (against post-tax order amount)
      const minOrderValue = parseFloat(coupon.min_order_value) || 0;
      if (minOrderValue > 0 && amountAfterTax < minOrderValue) {
        setCouponError(`Minimum order value should be ₹${coupon.min_order_value}`);
        setAppliedCoupon(null);
        setCouponLoading(false);
        return;
      }

      // Check if new customer coupon
      if (coupon.coupon_scope === "new_customers_only") {
        try {
          const userOrders = await api.get(`/orders/user/${user?.user_id}`);
          if (userOrders.data && userOrders.data.length > 0) {
            setCouponError("This coupon is only for new customers");
            setAppliedCoupon(null);
            setCouponLoading(false);
            return;
          }
        } catch (err) {
          console.error("Error checking customer orders:", err);
        }
      }

      // Check if specific products coupon
      if (coupon.coupon_scope === "specific_products") {
        try {
          let applicableProductIds = [];

          // Parse applicable_product_ids - handle both JSON string and array formats
          if (typeof coupon.applicable_product_ids === "string") {
            applicableProductIds = JSON.parse(coupon.applicable_product_ids);
          } else if (Array.isArray(coupon.applicable_product_ids)) {
            applicableProductIds = coupon.applicable_product_ids;
          }

          if (applicableProductIds.length > 0) {
            // Check if any cart item matches the applicable products
            const hasApplicableProduct = checkoutItems.some(item => {
              const itemProductId = item.product_id || item.id;
              return applicableProductIds.includes(parseInt(itemProductId));
            });

            if (!hasApplicableProduct) {
              setCouponError(`This coupon is only applicable for specific products. Your cart doesn't contain eligible products.`);
              setAppliedCoupon(null);
              setCouponLoading(false);
              return;
            }
          }
        } catch (err) {
          console.error("Error parsing product IDs:", err);
        }
      }

      // Check if specific categories coupon
      if (coupon.coupon_scope === "specific_categories") {
        try {
          let applicableCategoryIds = [];

          // Parse applicable_category_ids - handle both JSON string and array formats
          if (typeof coupon.applicable_category_ids === "string") {
            applicableCategoryIds = JSON.parse(coupon.applicable_category_ids);
          } else if (Array.isArray(coupon.applicable_category_ids)) {
            applicableCategoryIds = coupon.applicable_category_ids;
          }

          if (applicableCategoryIds.length > 0) {
            // Check if any cart item matches the applicable categories
            const hasApplicableCategory = checkoutItems.some(item => {
              const itemCategoryId = item.category_id || item.categoryId;
              return itemCategoryId && applicableCategoryIds.includes(parseInt(itemCategoryId));
            });

            if (!hasApplicableCategory) {
              setCouponError(`This coupon is only applicable for specific categories. Your cart doesn't contain eligible products.`);
              setAppliedCoupon(null);
              setCouponLoading(false);
              return;
            }
          }
        } catch (err) {
          console.error("Error parsing category IDs:", err);
        }
      }

      setAppliedCoupon(coupon);
      toast.success("Coupon applied successfully!");
      setCouponError("");
    } catch (error) {
      console.error("Error applying coupon:", error);
      setCouponError("Error validating coupon");
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
    toast.success("Coupon removed");
  };

  const calculateDeliveryCharge = (distanceKm, orderSubtotal) => {
    if (!deliveryCharges) return { charge: 0, message: "Delivery charges not available" };

    // If delivery charges are disabled globally in admin, waive all fees
    if (deliveryCharges.is_enabled === 0 || deliveryCharges.is_enabled === false) {
      return { charge: 0, message: "Delivery charges are currently waived/disabled" };
    }

    if (distanceKm === null || distanceKm === undefined) return { charge: 0, message: "" };

    const baseCharge = parseFloat(deliveryCharges.base_delivery_charge) || 0;
    const perKmCharge = parseFloat(deliveryCharges.per_km_delivery_charge) || 0;
    const maxDistance = parseFloat(deliveryCharges.maximum_delivery_distance) || 100;
    const freeDeliveryThreshold = parseFloat(deliveryCharges.free_delivery_minimum_order_amount) || 0;
    const freeDeliveryKm = parseFloat(deliveryCharges.free_delivery_km) || 0;

    // Check if distance exceeds maximum delivery distance
    if (distanceKm > maxDistance) {
      return {
        charge: 0,
        message: `Delivery not available beyond ${maxDistance} km. Current distance: ${distanceKm} km`,
        isError: true,
      };
    }

    // Apply free delivery if order is above threshold
    if (freeDeliveryThreshold > 0 && orderSubtotal >= freeDeliveryThreshold) {
      return { charge: 0, message: `Free delivery on orders ₹${freeDeliveryThreshold} and above` };
    }

    // Apply free delivery if within free delivery distance
    if (freeDeliveryKm > 0 && distanceKm <= freeDeliveryKm) {
      return { charge: 0, message: `Free delivery for locations within ${freeDeliveryKm} km` };
    }

    // Calculate delivery charge
    const calculatedCharge = baseCharge + distanceKm * perKmCharge;
    return {
      charge: floorAmount(calculatedCharge),
      message: `Base ₹${baseCharge} + ${distanceKm}km × ₹${perKmCharge}/km`,
    };
  };

  const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (value) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
  };

  const populateLocationAddress = (reverseData, userLat, userLng) => {
    const address = reverseData?.address || {};
    const displayName = reverseData?.display_name || "";
    const displayParts = displayName
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    const generatedStreet = [
      address.house_number,
      address.road,
      address.suburb,
      address.neighbourhood,
      address.village,
      address.hamlet,
    ].filter(Boolean).join(" ") || displayParts.slice(0, 3).join(", ");

    const cityName =
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county ||
      displayParts[displayParts.length - 4] ||
      "";

    const districtName =
      address.district ||
      address.county ||
      address.state_district ||
      displayParts[displayParts.length - 3] ||
      "";

    const stateName = address.state || displayParts[displayParts.length - 2] || "";
    const countryName = address.country || "India";
    const zipCode = address.postcode || "";

    const fullAddress = displayName || [
      generatedStreet,
      cityName,
      districtName,
      stateName,
      countryName,
    ].filter(Boolean).join(", ");

    setLocationData({
      address: fullAddress,
      latitude: userLat,
      longitude: userLng,
      source: "gps",
    });

    setSelectedAddress(null);
    setForm((prev) => ({
      ...prev,
      street_address: generatedStreet || prev.street_address,
      city: cityName || prev.city,
      district: districtName || prev.district,
      state: stateName || prev.state,
      country: countryName || prev.country || "India",
      zip_code: zipCode || prev.zip_code,
    }));
  };

  const detectDistanceToShop = async () => {
    const calcId = ++distanceCalcIdRef.current;

    if (!navigator.geolocation) {
      setDistanceInfo({ loading: false, loadingMessage: "", error: "Location access is not supported by this browser.", distanceKm: null });
      return;
    }

    setDistanceInfo((prev) => ({
      ...prev,
      loading: true,
      loadingMessage: "Fetching your current location...",
      error: "",
    }));

    // Ensure store settings are loaded before proceeding
    let currentStoreSettings = storeSettings;
    if (!currentStoreSettings || !currentStoreSettings.latitude || !currentStoreSettings.longitude) {
      console.log("Store settings not available, fetching...");
      currentStoreSettings = await fetchStoreSettings();
      if (calcId !== distanceCalcIdRef.current) return;
      if (!currentStoreSettings || !currentStoreSettings.latitude || !currentStoreSettings.longitude) {
        setDistanceInfo({ loading: false, loadingMessage: "", error: 'Store location is not configured by admin.', distanceKm: null });
        return;
      }
    }

    // Fetch user's current position and compute distance to shop using admin-configured storeSettings.
    navigator.permissions && navigator.permissions.query
      ? navigator.permissions.query({ name: 'geolocation' }).then((perm) => {
        if (calcId !== distanceCalcIdRef.current) return;
        if (perm.state === 'denied') {
          setDistanceInfo({ loading: false, loadingMessage: "", error: 'Location permission is denied. Please enable location access in your browser.', distanceKm: null });
          return;
        }

        navigator.geolocation.getCurrentPosition(
          async (position) => {
            if (calcId !== distanceCalcIdRef.current) return;
            try {
              const userLat = position.coords.latitude;
              const userLng = position.coords.longitude;

              const shopLat = parseFloat(currentStoreSettings.latitude);
              const shopLng = parseFloat(currentStoreSettings.longitude);
              const distance = calculateDistanceKm(userLat, userLng, shopLat, shopLng);

              // attempt to refresh delivery charges
              await fetchDeliveryCharges();
              if (calcId !== distanceCalcIdRef.current) return;

              // Reverse geocode to fill form address fields (user's address only)
              try {
                const reverseResponse = await fetch(
                  `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${userLat}&lon=${userLng}&addressdetails=1`
                );

                if (reverseResponse.ok && calcId === distanceCalcIdRef.current) {
                  const reverseData = await reverseResponse.json();
                  populateLocationAddress(reverseData, userLat, userLng);
                }
              } catch (err) { console.warn('Reverse geocode failed', err); }

              if (calcId !== distanceCalcIdRef.current) return;
              setDistanceInfo({ loading: false, loadingMessage: "", error: '', distanceKm: Number(distance.toFixed(1)) });
            } catch (error) {
              if (calcId !== distanceCalcIdRef.current) return;
              console.error(error);
              setDistanceInfo({ loading: false, loadingMessage: "", error: 'We could not calculate the distance right now.', distanceKm: null });
            }
          },
          (error) => {
            if (calcId !== distanceCalcIdRef.current) return;
            let message = 'We could not access your location.';
            if (error.code === 1) message = 'Location permission was denied. Please allow location access to see the distance.';
            else if (error.code === 2) message = 'Your location is currently unavailable.';
            else if (error.code === 3) message = 'Location request timed out.';
            setDistanceInfo({ loading: false, loadingMessage: "", error: message, distanceKm: null });
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
      })
      : (() => {
        // Browser doesn't support permissions API; proceed to geolocation and hope for the best
        navigator.geolocation.getCurrentPosition(async (position) => {
          if (calcId !== distanceCalcIdRef.current) return;
          try {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;
            setLocationData({
              latitude: userLat,
              longitude: userLng,
              address: "",
              source: "gps",
            });

            try {
              const reverseResponse = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${userLat}&lon=${userLng}&addressdetails=1`
              );

              if (reverseResponse.ok && calcId === distanceCalcIdRef.current) {
                const reverseData = await reverseResponse.json();
                populateLocationAddress(reverseData, userLat, userLng);
              }
            } catch (err) {
              console.warn('Reverse geocode failed in fallback path', err);
            }

            if (calcId !== distanceCalcIdRef.current) return;
            const shopLat = parseFloat(currentStoreSettings.latitude);
            const shopLng = parseFloat(currentStoreSettings.longitude);
            const distance = calculateDistanceKm(userLat, userLng, shopLat, shopLng);
            setDistanceInfo({ loading: false, loadingMessage: "", error: '', distanceKm: Number(distance.toFixed(1)) });
          } catch (err) {
            if (calcId !== distanceCalcIdRef.current) return;
            console.error(err);
            setDistanceInfo({ loading: false, loadingMessage: "", error: 'We could not calculate the distance right now.', distanceKm: null });
          }
        }, (error) => {
          if (calcId !== distanceCalcIdRef.current) return;
          let message = 'We could not access your location.';
          if (error.code === 1) message = 'Location permission was denied. Please allow location access to see the distance.';
          else if (error.code === 2) message = 'Your location is currently unavailable.';
          else if (error.code === 3) message = 'Location request timed out.';
          setDistanceInfo({ loading: false, loadingMessage: "", error: message, distanceKm: null });
        }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
      })();
  };

  const indianStates = [
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
    "Delhi",
  ];



  const [form, setForm] = useState({
    user_id: user?.user_id || user?.id || "",
    customer_name: user?.username || user?.name || "",
    customer_email: user?.email || "",
    customer_phone: user?.phone || "",
    street_address: "",
    city: "",
    district: "",
    state: "",
    country: "India",
    zip_code: "",
    payment_method: "Online Payment",
    pickup_date: "",
    pickup_time: "",
    pickup_person_name: "",
    pickup_person_phone: "",
  });

  useEffect(() => {
    if (!user) return;

    setForm((prev) => ({
      ...prev,
      user_id: user?.user_id || user?.id || prev.user_id || "",
      customer_name: prev.customer_name || user?.username || user?.name || "",
      customer_email: prev.customer_email || user?.email || "",
      customer_phone: prev.customer_phone || user?.phone || "",
    }));
  }, [user]);

  const applySavedAddress = (address) => {
    setForm((prev) => ({
      ...prev,
      customer_name: address.customer_name || prev.customer_name || "",
      customer_email: address.customer_email || prev.customer_email || "",
      customer_phone: address.customer_phone || prev.customer_phone || "",
      street_address: address.street_address || "",
      city: address.city || "",
      district: address.district || "",
      state: address.state || "",
      country: address.country || "India",
      zip_code: address.zip_code || "",
    }));
  };

  const calculateDeliveryFromAddress = async (targetAddress = form, options = {}) => {
    const { notifyOnEmpty = false } = options;
    const street = String(targetAddress?.street_address || "").trim();
    const city = String(targetAddress?.city || "").trim();
    const district = String(targetAddress?.district || "").trim();
    const state = String(targetAddress?.state || "").trim();
    const zip = String(targetAddress?.zip_code || "").trim();
    const country = String(targetAddress?.country || "India").trim() || "India";

    if (!street && !city && !district && !state && !zip) {
      if (notifyOnEmpty) {
        toast.error("Please select or enter a shipping address first");
      }
      return;
    }

    const calcId = ++distanceCalcIdRef.current;

    setDistanceInfo((prev) => ({
      ...prev,
      loading: true,
      loadingMessage: "Calculating delivery charges for your address...",
      error: "",
    }));

    try {
      let currentStoreSettings = storeSettings;
      if (!currentStoreSettings || !currentStoreSettings.latitude || !currentStoreSettings.longitude) {
        currentStoreSettings = await fetchStoreSettings();
      }
      if (calcId !== distanceCalcIdRef.current) return;

      if (!currentStoreSettings || !currentStoreSettings.latitude || !currentStoreSettings.longitude) {
        setDistanceInfo({
          loading: false,
          loadingMessage: "",
          error: "Store location is not configured by admin.",
          distanceKm: null,
        });
        return;
      }

      if (!deliveryCharges) {
        await fetchDeliveryCharges();
        if (calcId !== distanceCalcIdRef.current) return;
      }

      const queries = [
        [street, city, district, state, zip, country],
        [city, district, state, zip, country],
        [zip, state, country],
        [city, state, country],
        [district, state, country],
      ]
        .map((parts) => parts.filter(Boolean).join(", "))
        .filter((q, idx, arr) => q && arr.indexOf(q) === idx);

      let geoHit = null;
      for (const query of queries) {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`
        );
        if (calcId !== distanceCalcIdRef.current) return;
        if (res.ok) {
          const results = await res.json();
          if (Array.isArray(results) && results.length > 0) {
            const lat = parseFloat(results[0].lat);
            const lon = parseFloat(results[0].lon);
            if (Number.isFinite(lat) && Number.isFinite(lon)) {
              geoHit = { lat, lon, displayName: results[0].display_name || query };
              break;
            }
          }
        }
      }

      if (calcId !== distanceCalcIdRef.current) return;

      if (!geoHit) {
        setDistanceInfo({
          loading: false,
          loadingMessage: "",
          error: "Could not calculate distance for this address. Please check your city/pin code or click Fetch location.",
          distanceKm: null,
        });
        return;
      }

      const shopLat = parseFloat(currentStoreSettings.latitude);
      const shopLng = parseFloat(currentStoreSettings.longitude);
      const distance = calculateDistanceKm(geoHit.lat, geoHit.lon, shopLat, shopLng);
      const summaryAddress = [street, city, district, state, zip, country].filter(Boolean).join(", ");

      setLocationData({
        address: summaryAddress || geoHit.displayName,
        latitude: Number(geoHit.lat.toFixed(6)),
        longitude: Number(geoHit.lon.toFixed(6)),
        source: "address",
      });

      setDistanceInfo({
        loading: false,
        loadingMessage: "",
        error: "",
        distanceKm: Number(distance.toFixed(1)),
      });
    } catch (error) {
      if (calcId !== distanceCalcIdRef.current) return;
      console.error("Error calculating delivery from address:", error);
      setDistanceInfo({
        loading: false,
        loadingMessage: "",
        error: "Unable to calculate delivery charges right now. Please try again or use Fetch location.",
        distanceKm: null,
      });
    }
  };

  const calculateDeliveryRef = useRef(null);
  useEffect(() => {
    calculateDeliveryRef.current = calculateDeliveryFromAddress;
  });

  const selectAddress = (address) => {
    setSelectedAddress(address.id);
    applySavedAddress(address);
    setShowSavedAddressModal(false);
    calculateDeliveryFromAddress(address);
  };

  useEffect(() => {
    const userId = user?.user_id || user?.id;
    if (!userId) return;

    let cancelled = false;

    const loadAddresses = async () => {
      try {
        const res = await api.get(`/addresses/user/${userId}`);
        if (cancelled) return;

        const userAddresses = Array.isArray(res.data) ? res.data : res.data?.addresses || [];
        setAddresses(userAddresses);

        const defaultAddr =
          userAddresses.find((a) => Number(a.is_default) === 1 || a.is_default === true) ||
          userAddresses[0];

        if (defaultAddr) {
          setSelectedAddress(defaultAddr.id);
          applySavedAddress(defaultAddr);
          calculateDeliveryRef.current?.(defaultAddr);
        }
      } catch (error) {
        console.error("Error fetching saved addresses:", error);
      }
    };

    loadAddresses();

    return () => {
      cancelled = true;
    };
  }, [user?.user_id, user?.id]);

  const visibleAddresses = (user?.user_id || user?.id) ? addresses : [];

  const formatDateString = (date) => date.toISOString().slice(0, 10);
  const todayDateString = formatDateString(new Date());
  const getTodayCutoffMinutes = () => {
    const cutoff = new Date();
    cutoff.setHours(cutoff.getHours() + 1);
    cutoff.setSeconds(0, 0);
    return cutoff.getHours() * 60 + cutoff.getMinutes();
  };

  const isPickupToday = form.pickup_date === todayDateString;
  const todayCutoffMinutes = getTodayCutoffMinutes();
  const isPickupTimeDisabled = (time) => {
    if (!isPickupToday) return false;
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes < todayCutoffMinutes;
  };

  const deliveryInfo = calculateDeliveryCharge(distanceInfo.distanceKm, subtotal);
  const shipping = deliveryMethod === "pickup" ? 0 : deliveryInfo.charge;

  const availablePaymentMethods = useMemo(() => [
    { value: "online", label: "Online Payment" },
  ], []);

  const total = Math.round((amountAfterCoupon + shipping) * 100) / 100;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (["street_address", "city", "district", "state", "zip_code"].includes(name)) {
      setSelectedAddress(null);
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const loadRazorpay = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";

      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);

      document.body.appendChild(script);
    });

  const saveOrder = async (paymentId = null) => {
    try {
      const orderItems = checkoutItems.map((item) => ({
        product_id: item.product_id || item.id,
        name: item.name,
        quantity: item.quantity,
        variant_color: item.variant_color || item.colorName || "",
        variant_size: item.variant_size || item.size || "",
        price: item.price,
        image: item.image,
        email: form.customer_email,
        user_id: user?.user_id,
        variant_info: item.variant_info || (item.variant ? {
          weight: item.variant.quantity,
          unit: item.variant.unit,
        } : null),
      }));

      const orderData = {
        ...form,
        user_id: user?.user_id,
        email: form.customer_email,
        payment_status: paymentMethod === "online" ? "paid" : "pending",
order_type: deliveryMethod === "pickup" ? "Pickup" : "Delivery",
      payment_method: paymentMethod === "online" ? "Online Payment" : "Cash",
      payment_id: paymentId,
      items: orderItems,
      total_amount: Math.round(total * 100) / 100,
      delivery_charge: floorAmount(shipping),
      delivery_method: deliveryMethod,
      distance_km: deliveryMethod === "pickup" ? 0 : distanceInfo.distanceKm,
      coupon_code: appliedCoupon?.code || null,
      coupon_discount: discountAmount || 0,
      subtotal_before_discount: subtotal,
      tax_amount: taxAmountValue,
      tax_percentage: gstPercent,
      tax_mode: isGstEnabled ? (taxSettings?.tax_mode || "Tax Exclusive") : null,
      pickup_date: form.pickup_date || null,
      pickup_time: form.pickup_time || null,
      pickup_person_name: form.pickup_person_name || null,
      pickup_person_phone: form.pickup_person_phone || null,
        created_at: new Date().toISOString(),
      };

      await api.post("/orders", orderData);
      await clearCart();

      setForm({
        user_id: user?.user_id || "",
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        street_address: "",
        city: "",
        district: "",
        state: "",
        country: "India",
        zip_code: "",
        payment_method: "Cash",
        pickup_date: "",
        pickup_time: "",
        pickup_person_name: "",
        pickup_person_phone: "",
      });

      toast.success("Order Placed Successfully!");
      navigate("/account?tab=orders");
    } catch (error) {
      console.error(error);
      alert("Order failed");
    }
  };

  const handleOrder = async () => {
    if (!form.customer_name.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (!form.customer_email.trim()) {
      toast.error("Please enter email");
      return;
    }
    if (!form.customer_phone.trim()) {
      toast.error("Please enter phone number");
      return;
    }
    if (deliveryMethod === "delivery") {
      if (!form.street_address.trim()) {
        toast.error("Please enter street address");
        return;
      }
      if (!form.city.trim()) {
        toast.error("Please enter city");
        return;
      }
      if (!form.district.trim()) {
        toast.error("Please enter district");
        return;
      }
      if (!form.state.trim()) {
        toast.error("Please select state");
        return;
      }
      if (!form.zip_code.trim()) {
        toast.error("Please enter zip code");
        return;
      }
      if (deliveryInfo.isError) {
        toast.error(deliveryInfo.message || "Delivery not available for this location");
        return;
      }
    }

    if (deliveryMethod === "pickup") {
      if (!form.pickup_date) {
        toast.error("Please select pickup date");
        return;
      }
      if (!allowedPickupDates.includes(form.pickup_date)) {
        toast.error("Pickup date must be today or tomorrow");
        return;
      }
      if (!form.pickup_time) {
        toast.error("Please select pickup time");
        return;
      }
      if (!allowedPickupTimes.includes(form.pickup_time)) {
        toast.error("Pickup time must be between 08:00 and 22:30");
        return;
      }
      if (isPickupToday) {
        const [hours, minutes] = form.pickup_time.split(":").map(Number);
        const selectedMinutes = hours * 60 + minutes;
        if (selectedMinutes < todayCutoffMinutes) {
          toast.error("Today’s pickup time must be at least 1 hour from now");
          return;
        }
      }
      if (!form.pickup_person_name.trim()) {
        toast.error("Please enter pickup person name");
        return;
      }
      if (!form.pickup_person_phone.trim()) {
        toast.error("Please enter pickup person phone");
        return;
      }
    }

    if (!checkoutItems.length) {
      alert("No product to checkout");
      return;
    }

    try {
      if (paymentMethod === "cash") {
        await saveOrder();
        return;
      }

      if (!paymentSettings?.razorpayEnabled || !paymentSettings?.razorpayKey?.trim()) {
        toast.error("Razorpay is not configured yet.");
        return;
      }

      const loaded = await loadRazorpay();
      if (!loaded) {
        alert("Razorpay SDK failed to load");
        return;
      }

      const options = {
        key: paymentSettings.razorpayKey,
        amount: Math.round(total * 100),
        currency: "INR",
        name: "D-Mart Supermarket",
        description: "Order Payment",
        handler: async function (response) {
          console.log("Payment Success:", response);
          await saveOrder(response.razorpay_payment_id);
        },
        prefill: {
          name: form.customer_name,
          email: form.customer_email,
          contact: form.customer_phone,
        },
        theme: {
          color: "#0e6827",
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();
    } catch (error) {
      console.error(error);
      alert("Payment failed");
    }
  };

  return (
    <>
      <PageHeader title="Checkout" />

      <div className="min-h-screen bg-[#f7f8f3] py-8 sm:py-10">
        <PageContainer>
          <div className="mx-auto ">
            <div className="grid gap-8 lg:grid-cols-[1.6fr_0.9fr]">
              <div className="space-y-6">

                {/* Delivery Method Toggle */}
                <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                  <div className="mb-4 flex items-center gap-2">
                    <FiPackage className="text-[#0e6827]" />
                    <h2 className="text-lg font-semibold text-slate-800">Order Type</h2>
                  </div>
                  <div className="flex gap-4">
                    <label className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border p-4 font-semibold transition ${deliveryMethod === "delivery" ? "border-[#0e6827] bg-green-50 text-[#0e6827]" : "border-gray-200 text-slate-500 hover:bg-gray-50"}`}>
                      <input type="radio" name="deliveryMethod" value="delivery" checked={deliveryMethod === "delivery"} onChange={() => setDeliveryMethod("delivery")} className="hidden" />
                      Home Delivery
                    </label>
                    <label className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border p-4 font-semibold transition ${deliveryMethod === "pickup" ? "border-[#0e6827] bg-green-50 text-[#0e6827]" : "border-gray-200 text-slate-500 hover:bg-gray-50"}`}>
                      <input type="radio" name="deliveryMethod" value="pickup" checked={deliveryMethod === "pickup"} onChange={() => setDeliveryMethod("pickup")} className="hidden" />
                      Store Pickup
                    </label>
                  </div>
                </div>

                {deliveryMethod === "delivery" && (
                  <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                    <div className="mb-4 flex items-center gap-2">
                      <FiMapPin className="text-[#0e6827]" />
                      <h2 className="text-lg font-semibold text-slate-800">Delivery Distance</h2>
                    </div>
                    <p className="text-sm text-slate-500">Click the button below to fetch your current location and estimate the distance to our shop.</p>


                    <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm">
                      <p className="text-slate-700">
                        <span className="font-semibold">Max Delivery Distance:</span> {deliveryCharges?.maximum_delivery_distance ?? "N/A"} km
                      </p>
                    </div>

                    <div className="mt-4 rounded-[1.25rem] border border-green-100 bg-green-50 p-4">
                      {/* Always show shop address if available */}
                      {storeSettings ? (
                        <div className="mb-3">
                          <p className="text-sm text-slate-500">Shop address</p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">{[storeSettings.address, storeSettings.city, storeSettings.state, storeSettings.zip_code].filter(Boolean).join(", ")}</p>
                          {storeSettings.latitude && storeSettings.longitude && (
                            <p className="text-xs text-slate-500">Coordinates: {storeSettings.latitude}, {storeSettings.longitude}</p>
                          )}
                        </div>
                      ) : (
                        <div className="mb-3">
                          <p className="text-sm text-slate-500">Shop address not configured</p>
                        </div>
                      )}

                      {distanceInfo.loading ? (
                        <p className="text-sm text-slate-600">{distanceInfo.loadingMessage || "Calculating delivery charges..."}</p>
                      ) : distanceInfo.distanceKm !== null ? (
                        <>
                          {/* <p className="text-sm text-slate-600">Shop address</p> */}
                          {/* <p className="mt-1 text-sm font-semibold text-slate-800">
                            {storeSettings ? (
                              [storeSettings.address, storeSettings.city, storeSettings.state, storeSettings.zip_code]
                                .filter(Boolean)
                                .join(", ")
                            ) : (
                              "Store address not available"
                            )}
                          </p> */}

                          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <p className="text-sm text-slate-500">Estimated distance</p>
                              <p className="text-2xl font-bold text-[#0e6827]">{distanceInfo.distanceKm} km</p>
                              {deliveryCharges && distanceInfo.distanceKm !== null && (
                                <p className="mt-2 text-xs text-slate-600">
                                  {deliveryInfo.isError ? (
                                    <span className="text-red-600">{deliveryInfo.message}</span>
                                  ) : (
                                    <span className="text-green-600">{deliveryInfo.message}</span>
                                  )}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => calculateDeliveryFromAddress(form, { notifyOnEmpty: true })}
                                className="rounded-full border border-[#0e6827] bg-[#0e6827] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#168637]"
                              >
                                Calculate Delivery Charges
                              </button>
                              <button
                                type="button"
                                onClick={detectDistanceToShop}
                                className="rounded-full border border-green-200 bg-white px-4 py-2 text-sm font-semibold text-[#0e6827] transition hover:border-green-300 hover:bg-green-100"
                              >
                                Fetch location
                              </button>
                            </div>
                          </div>
                          {locationData.address && (
                            <div className="mt-4 rounded-xl bg-white border border-green-200 p-4">
                              <p className="text-sm font-semibold text-slate-700">
                                {locationData.source === "address" ? "Selected Delivery Location" : "Your Current Location"}
                              </p>

                              <p className="mt-2 text-sm text-slate-600 break-words">
                                {locationData.address}
                              </p>

                              <div className="mt-3 grid grid-cols-2 gap-4">
                                <div>
                                  <p className="text-xs text-slate-500">Latitude</p>
                                  <p className="font-semibold text-[#0e6827]">
                                    {locationData.latitude}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-slate-500">Longitude</p>
                                  <p className="font-semibold text-[#0e6827]">
                                    {locationData.longitude}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-slate-600">{distanceInfo.error || "Fetch your location or enter/select a shipping address to calculate delivery charges."}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => calculateDeliveryFromAddress(form, { notifyOnEmpty: true })}
                              className="rounded-full border border-[#0e6827] bg-[#0e6827] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#168637]"
                            >
                              Calculate Delivery Charges
                            </button>
                            <button
                              type="button"
                              onClick={detectDistanceToShop}
                              className="rounded-full border border-green-200 bg-white px-4 py-2 text-sm font-semibold text-[#0e6827] transition hover:border-green-300 hover:bg-green-100"
                            >
                              Fetch location
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {deliveryMethod === "pickup" && (
                  <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                    <div className="mb-4 flex items-center gap-2">
                      <FiClock className="text-[#0e6827]" />
                      <h2 className="text-lg font-semibold text-slate-800">Pickup Schedule</h2>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-semibold text-slate-800">Pickup Date</span>
                        <select name="pickup_date" value={form.pickup_date} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100">
                          <option value="">Select Pickup Date</option>
                          {allowedPickupDates.map((date) => (
                            <option key={date} value={date}>{new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-semibold text-slate-800">Pickup Time</span>
                        <select name="pickup_time" value={form.pickup_time} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100">
                          <option value="">Select Pickup Time</option>
                          {allowedPickupTimes.map((time) => (
                            <option
                              key={time}
                              value={time}
                              disabled={isPickupTimeDisabled(time)}
                              style={isPickupTimeDisabled(time) ? { color: '#9ca3af', backgroundColor: '#f8fafc' } : undefined}
                            >
                              {time}{isPickupTimeDisabled(time) ? ' (unavailable)' : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 mt-4">
                      <input name="pickup_person_name" placeholder="Pickup Person Name" value={form.pickup_person_name} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                      <input name="pickup_person_phone" placeholder="Pickup Person Phone" value={form.pickup_person_phone} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                    </div>
                    <p className="mt-4 text-sm text-slate-500">Pickup is available only today or tomorrow between 08:00 and 22:30.</p>
                  </div>
                )}

                <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                  <div className="mb-4 flex items-center gap-2">
                    <FiPackage className="text-[#0e6827]" />
                    <h2 className="text-lg font-semibold text-slate-800">Customer Details</h2>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <input name="customer_name" placeholder="Full Name" value={form.customer_name} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                    <input name="customer_email" placeholder="Email" value={form.customer_email} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                    <input name="customer_phone" placeholder="Phone Number" value={form.customer_phone} onChange={handleChange} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                  </div>
                </div>
                {deliveryMethod === "delivery" && (
                  <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <FiMapPin className="text-[#0e6827]" />
                        <h2 className="text-lg font-semibold text-slate-800">Shipping Address</h2>
                      </div>
                      {visibleAddresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowSavedAddressModal(true)}
                          className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-2 text-xs font-semibold text-[#0e6827] transition hover:border-[#0e6827] hover:bg-green-100"
                        >
                          <FiMapPin size={14} />
                          Saved Addresses ({visibleAddresses.length})
                        </button>
                      )}
                    </div>
                    <textarea name="street_address" placeholder="Street Address" value={form.street_address} onChange={handleChange} rows={3} className="mb-4 w-full resize-none rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                    <div className="grid gap-4 md:grid-cols-3">
                      <input name="city" placeholder="City" value={form.city} onChange={handleChange} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                      <input name="district" placeholder="District" value={form.district} onChange={handleChange} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                      <select name="state" value={form.state} onChange={handleChange} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100">
                        <option value="">Select State</option>
                        {indianStates.map((state, i) => (
                          <option key={i} value={state}>{state}</option>
                        ))}
                      </select>
                    </div>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <input name="zip_code" placeholder="Zip Code" value={form.zip_code} onChange={handleChange} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5 text-sm outline-none transition focus:border-[#0e6827] focus:bg-white focus:ring-2 focus:ring-green-100" />
                      <input name="country" value="India" readOnly className="cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-4 py-3.5 text-sm text-slate-500 outline-none" />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-xs text-slate-500">
                        Update your address above and click to recalculate delivery distance &amp; fee.
                      </p>
                      <button
                        type="button"
                        disabled={distanceInfo.loading}
                        onClick={() => calculateDeliveryFromAddress(form, { notifyOnEmpty: true })}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0e6827] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#168637] disabled:opacity-60"
                      >
                        <FiMapPin size={14} />
                        {distanceInfo.loading ? "Calculating..." : "Calculate Delivery Charges"}
                      </button>
                    </div>
                  </div>
                )}

              </div>

              <aside className="lg:sticky lg:top-24 space-y-6">
                {/* Products */}
                <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-800">
                      Products ({checkoutItems.length})
                    </h2>
                  </div>

                  <div className="max-h-[22rem] space-y-3 overflow-y-auto pr-2">
                    {checkoutItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 rounded-xl border border-gray-100 p-3 hover:bg-gray-50"
                      >
                        <img
                          src={getProductImageUrl(item) || "/placeholder.png"}
                          alt={item.name}
                          className="h-16 w-16 rounded-lg object-cover"
                          onError={(e) => (e.target.src = "/placeholder.png")}
                        />

                        <div className="flex-1 min-w-0">
                          <h3 className="truncate text-sm font-semibold text-slate-800">
                            {item.name}
                          </h3>

                          <p className="mt-1 text-xs text-slate-500">
                            Qty: {item.quantity}
                            {item.size && ` • ${item.size}`}
                          </p>

                          {item.colorName && (
                            <div className="mt-1 flex items-center gap-2">
                              <span
                                className="h-3 w-3 rounded-full border"
                                style={{
                                  backgroundColor:
                                    item.colorHex || item.color || "#ccc",
                                }}
                              />
                              <span className="text-xs text-slate-500">
                                {item.colorName}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-bold text-[#0e6827]">
                            ₹{Number((Number(item.price || 0) * Number(item.quantity || 0))).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-[0_20px_50px_rgba(14,104,39,0.08)]">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <h2 className="text-lg font-semibold text-slate-800">Price Breakdown</h2>
                    {isGstEnabled && (
                      <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0e6827]">
                        {isTaxInclusive ? "GST Included" : "GST Exclusive"}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-3 text-sm text-slate-600">
                    <div className="flex justify-between">
                      <span>Items Subtotal</span>
                      <span className="font-medium text-slate-800">₹{formatCurrency(subtotal)}</span>
                    </div>

                    {isGstEnabled && (
                      <div className="space-y-0.5">
                        <div className="flex justify-between">
                          <span>{taxLabel}</span>
                          <span className="font-semibold text-slate-800">
                            {isTaxInclusive
                              ? `(₹${formatCurrency(taxAmountValue)})`
                              : `+₹${formatCurrency(taxAmountValue)}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {isTaxInclusive
                            ? `Includes ₹${formatCurrency(taxAmountValue)} GST within ₹${formatCurrency(subtotal)} subtotal`
                            : `${gstPercent}% GST on ₹${formatCurrency(subtotal)}`}
                        </p>
                      </div>
                    )}

                    {((isGstEnabled && !isTaxInclusive) || appliedCoupon) && (
                      <div className="flex justify-between border-t border-dashed border-gray-200 pt-2.5 text-slate-700">
                        <span className="font-medium">Amount After Tax</span>
                        <span className="font-semibold text-slate-900">₹{formatCurrency(amountAfterTax)}</span>
                      </div>
                    )}

                    {appliedCoupon && (
                      <div className="space-y-2 rounded-xl bg-green-50/70 p-3 border border-green-100">
                        <div className="flex justify-between">
                          <span className="font-medium text-slate-700">
                            Coupon Discount ({appliedCoupon.code})
                          </span>
                          <span className="font-semibold text-green-700">
                            -₹{formatCurrency(discountAmount)}
                          </span>
                        </div>
                        <p className="text-[11px] text-green-700">
                          {appliedCoupon.discount_type === "percentage"
                            ? `${appliedCoupon.discount_value}% off on ₹${formatCurrency(amountAfterTax)} (after tax)`
                            : `Flat ₹${formatCurrency(appliedCoupon.discount_value)} off on ₹${formatCurrency(amountAfterTax)} (after tax)`}
                        </p>
                        <div className="flex justify-between border-t border-green-200/70 pt-1.5 text-xs font-semibold text-slate-800">
                          <span>After Coupon Amount</span>
                          <span>₹{formatCurrency(amountAfterCoupon)}</span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-0.5">
                      <div className="flex justify-between">
                        <span>Delivery Charges</span>
                        <span className={shipping === 0 ? "font-semibold text-green-600" : "font-semibold text-slate-800"}>
                          {shipping === 0 ? "Free" : `+₹${formatCurrency(shipping)}`}
                        </span>
                      </div>
                      {deliveryMethod === "delivery" && deliveryInfo.message && (
                        <div className={`text-[11px] ${deliveryInfo.isError ? "text-red-600" : "text-green-600"}`}>
                          {deliveryInfo.message}
                        </div>
                      )}
                    </div>

                    <div className="border-t border-gray-200 pt-3">
                      <div className="flex justify-between text-base font-bold text-slate-900">
                        <span>Total Payable</span>
                        <span className="text-[#0e6827]">₹{formatCurrency(total)}</span>
                      </div>
                      <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                        ₹{formatCurrency(subtotal)}
                        {isGstEnabled && !isTaxInclusive ? ` + ₹${formatCurrency(taxAmountValue)} GST` : ""}
                        {appliedCoupon ? ` - ₹${formatCurrency(discountAmount)} coupon` : ""}
                        {shipping > 0 ? ` + ₹${formatCurrency(shipping)} delivery` : " + Free delivery"}
                        {` = ₹${formatCurrency(total)}`}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 rounded-[1.25rem] border border-green-100 bg-green-50 p-4">
                    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0e6827]">
                      🎟️
                      <span>Apply Coupon</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Enter coupon code"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        disabled={appliedCoupon !== null}
                        className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-[#0e6827] focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                      />
                      {appliedCoupon ? (
                        <button
                          onClick={removeCoupon}
                          className="rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          onClick={applyCoupon}
                          disabled={couponLoading}
                          className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:bg-gray-400"
                        >
                          {couponLoading ? "Applying..." : "Apply"}
                        </button>
                      )}
                    </div>
                    {couponError && <p className="mt-2 text-xs text-red-600">{couponError}</p>}
                    {appliedCoupon && (
                      <p className="mt-2 text-xs text-green-600">
                        ✓ Coupon applied:{" "}
                        {appliedCoupon.discount_type === "percentage"
                          ? `${appliedCoupon.discount_value}% off`
                          : `₹${formatCurrency(appliedCoupon.discount_value)} off`}{" "}
                        on ₹{formatCurrency(amountAfterTax)} (saved ₹{formatCurrency(discountAmount)})
                      </p>
                    )}
                  </div>

                  <div className="mt-6 rounded-[1.25rem] border border-green-100 bg-green-50 p-4">
                    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0e6827]">
                      <FiCreditCard />
                      <span>Payment Method</span>
                    </div>
                    <div className="space-y-3">
                      {availablePaymentMethods.map((option) => (
                        <label key={option.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-white bg-white px-3 py-3 text-sm text-slate-700 shadow-sm">
                          <input type="radio" name="payment" value={option.value} checked={paymentMethod === option.value} onChange={(e) => setPaymentMethod(e.target.value)} />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>

                    {paymentMethod === "online" && (
                      <div className="mt-3 rounded-xl border border-green-100 bg-white p-3">
                        <p className="text-sm text-slate-600">
                          You’ll be redirected to Razorpay for secure UPI payment.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-800">
                    <FiShield />
                    <span>Secure payments and trusted delivery support.</span>
                  </div>

                  <button onClick={handleOrder} className="mt-6 w-full rounded-full bg-[#0e6827] px-4 py-3 font-semibold text-white transition hover:bg-[#168637]">
                    Place Order
                  </button>
                  <div className="mt-3 flex items-center justify-center gap-2 text-sm text-slate-500">
                    <FiCheckCircle className="text-green-600" />
                    <span>Fast checkout with order confirmation.</span>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </PageContainer>
      </div>

      {showSavedAddressModal && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setShowSavedAddressModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-[1.75rem] border border-green-100 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-50 text-[#0e6827]">
                  <FiMapPin size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Select Saved Address</h3>
                  <p className="text-xs text-slate-500">Choose an address to auto-fill your shipping details</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSavedAddressModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-slate-500 transition hover:bg-gray-200 hover:text-slate-700"
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="grid flex-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {visibleAddresses.map((addr) => {
                const isSelected = selectedAddress === addr.id;
                const isDefault = Number(addr.is_default) === 1 || addr.is_default === true;
                return (
                  <button
                    type="button"
                    key={addr.id}
                    onClick={() => selectAddress(addr)}
                    className={`flex flex-col justify-between rounded-[1.25rem] border p-4 text-left transition ${
                      isSelected
                        ? "border-[#0e6827] bg-green-50/70 ring-2 ring-green-100"
                        : "border-gray-200 bg-white hover:border-green-300 hover:bg-green-50/30"
                    }`}
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">
                            {addr.customer_name}
                          </span>
                          {addr.address_type && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                              {addr.address_type}
                            </span>
                          )}
                          {isDefault && (
                            <span className="rounded-full bg-[#0e6827] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                              Default
                            </span>
                          )}
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-[#0e6827] bg-[#0e6827] text-white"
                              : "border-gray-300 bg-white text-transparent"
                          }`}
                        >
                          <FiCheck size={12} />
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-slate-600">
                        {addr.street_address}
                        <br />
                        {[addr.city, addr.district].filter(Boolean).join(", ")}
                        <br />
                        {[addr.state, addr.zip_code].filter(Boolean).join(" - ")}
                        {addr.country ? `, ${addr.country}` : ""}
                      </p>
                    </div>
                    {addr.customer_phone && (
                      <p className="mt-2 text-xs font-medium text-slate-500">
                        Phone: {addr.customer_phone}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowSavedAddressModal(false);
                  navigate("/account?tab=addresses");
                }}
                className="text-xs font-semibold text-[#0e6827] hover:underline"
              >
                Manage Saved Addresses
              </button>
              <button
                type="button"
                onClick={() => setShowSavedAddressModal(false)}
                className="rounded-full bg-gray-100 px-5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </>
  );
};

export default Checkout;
