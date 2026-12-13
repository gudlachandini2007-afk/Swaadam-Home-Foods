import { useState, useEffect, FormEvent, ChangeEvent } from "react";
import { Lock, FileSpreadsheet, UtensilsCrossed, Send, ShieldCheck, ToggleLeft, ToggleRight, Trash, Edit, RefreshCw, CheckCircle2, ChevronRight, DollarSign, Calendar, Cloud, Database, UploadCloud, Key, MessageSquare, PhoneCall, CheckCheck, Image as ImageIcon, Upload, X, AlertCircle } from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";
import { Product, Order } from "../types";
import {
  syncProductsToFirestore,
  saveOrderToFirestore,
  saveProductToFirestore,
  deleteProductFromFirestore,
  updateOrderInFirestore,
  signInWithGoogle,
  isAuthorizedManagerUser,
} from "../services/firebaseService";
import { compressImageFile, getProductImage, DEFAULT_FALLBACK_IMG } from "../utils/imageHelper";

interface ManagerSectionProps {
  products: Product[];
  orders: Order[];
  onRefreshOrders: () => void;
  onRefreshProducts: () => void;
  firebaseUser?: FirebaseUser | null;
}

export function ManagerSection({
  products,
  orders,
  onRefreshOrders,
  onRefreshProducts,
  firebaseUser = null,
}: ManagerSectionProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [cloudAuthWarning, setCloudAuthWarning] = useState<string | null>(null);
  
  // Workspace tabs
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<"ORDERS" | "MENU" | "NOTIFICATIONS" | "BACKUP">("ORDERS");
  const [isSyncingBackup, setIsSyncingBackup] = useState(false);
  const [backupStatusMessage, setBackupStatusMessage] = useState<string | null>(null);

  // Menu editor fields (editing existing item)
  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editCategory, setEditCategory] = useState<Product["category"]>("GARELU");
  const [editDescription, setEditDescription] = useState<string>("");
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editEstDays, setEditEstDays] = useState<number | "">("");
  const [editImageUrl, setEditImageUrl] = useState<string>("");
  const [isCompressingEditImg, setIsCompressingEditImg] = useState(false);
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [priceSuccessNotice, setPriceSuccessNotice] = useState<string | null>(null);
  const [menuErrorNotice, setMenuErrorNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // New recipe creation fields
  const [newProductName, setNewProductName] = useState("");
  const [newProductCategory, setNewProductCategory] = useState<Product["category"]>("GARELU");
  const [newProductPrice, setNewProductPrice] = useState("");
  const [newProductDesc, setNewProductDesc] = useState("");
  const [newProductImageUrl, setNewProductImageUrl] = useState("");
  const [isCompressingNewImg, setIsCompressingNewImg] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Broadcast Notification fields
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMsg, setNotifMsg] = useState("");
  const [notifType, setNotifType] = useState<"discount" | "new_item" | "info">("discount");
  const [notifSuccess, setNotifSuccess] = useState(false);

  const isCloudManagerReady = isAuthorizedManagerUser(firebaseUser);

  const handleConnectGoogleForCloudSync = async () => {
    setIsConnectingGoogle(true);
    setCloudAuthWarning(null);
    try {
      const user = await signInWithGoogle();
      if (user && !isAuthorizedManagerUser(user)) {
        setCloudAuthWarning(
          `Signed in as ${user.email}, which is not an owner account. Please sign in with gudla.chandini2007@gmail.com or thukuntlamanojrao@gmail.com so edits sync live to all customers.`
        );
      }
    } catch {
      setCloudAuthWarning("Google sign-in popup was closed or blocked. Please try again.");
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleNewImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingNewImg(true);
    setMenuErrorNotice(null);
    try {
      const compressed = await compressImageFile(file);
      setNewProductImageUrl(compressed);
    } catch (err) {
      setMenuErrorNotice(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setIsCompressingNewImg(false);
      e.target.value = "";
    }
  };

  const handleEditImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingEditImg(true);
    setMenuErrorNotice(null);
    try {
      const compressed = await compressImageFile(file);
      setEditImageUrl(compressed);
    } catch (err) {
      setMenuErrorNotice(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setIsCompressingEditImg(false);
      e.target.value = "";
    }
  };

  // Filter orders
  const [orderFilter, setOrderFilter] = useState<"ALL" | "Pending" | "Preparing" | "Dispatched" | "Completed" | "Cancelled">("ALL");
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState("");

  // Delivery OTP verification & customer confirmation fields
  const [otpInputs, setOtpInputs] = useState<{ [orderId: string]: string }>({});
  const [otpErrors, setOtpErrors] = useState<{ [orderId: string]: string }>({});
  const [deliveryActionNotice, setDeliveryActionNotice] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<string | null>(null);

  const getCleanPhone = (phoneStr: string) => {
    const digits = (phoneStr || "").replace(/\D/g, "");
    return digits.startsWith("91") && digits.length > 10 ? digits : "91" + digits;
  };

  const getSendOtpWhatsAppUrl = (order: Order) => {
    const waPhone = getCleanPhone(order.phone);
    const otp = order.deliveryOtp || "4829";
    const msg = `Namāste ${order.customerName}! 🙏\n\nYour order *${order.id}* from *Swaadam Home Foods* is OUT FOR DELIVERY! 🛵\nBill Total: ₹${order.total}/-\n\n🔑 *YOUR DELIVERY CONFIRMATION OTP IS:* *${otp}*\n\nPlease share this 4-digit OTP with our delivery partner once you receive your package to verify successful delivery.\n\nThank you for choosing Swaadam! 🍲`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const getDeliveredConfirmationWhatsAppUrl = (order: Order) => {
    const waPhone = getCleanPhone(order.phone);
    const msg = `Namāste ${order.customerName}! 🙏\n\nYour Swaadam Home Foods order *${order.id}* has been *SUCCESSFULLY DELIVERED*! 🎉📦\n\n*DELIVERED ITEMS:*\n${order.items.map(it => `• ${it.name} (${it.quantity} kg)`).join("\n")}\n\n*TOTAL BILL:* ₹${order.total}/- (Paid)\n*STATUS:* Verified & Delivered ✅\n\nWe hope you relish every bite of our handcrafted Telangana delicacies! 😋\nOrder fresh sweets & snacks anytime at:\n👉 https://swaadamhomefoods.com\n\nThank you for your trust! ❤️\n— Swaadam Home Foods, Jagtial`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleVerifyOtpAndCompleteOrder = async (order: Order, bypassOtp = false) => {
    const expectedOtp = (order.deliveryOtp || "").trim();
    const enteredOtp = (otpInputs[order.id] || "").trim();

    if (!bypassOtp && expectedOtp && enteredOtp !== expectedOtp) {
      setOtpErrors((prev) => ({
        ...prev,
        [order.id]: `Incorrect OTP (${enteredOtp || 'Empty'}). Expected ${expectedOtp}. Please verify with customer.`,
      }));
      return;
    }

    setIsVerifyingOtp(order.id);
    setOtpErrors((prev) => ({ ...prev, [order.id]: "" }));

    try {
      const deliveredTime = new Date().toISOString();
      const payload: Partial<Order> = {
        status: "Completed",
        isDeliveryConfirmed: true,
        deliveredAt: deliveredTime,
      };

      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        updateOrderInFirestore(order.id, payload).catch((err) => {
          console.warn("Firestore order mirror warning:", err);
        });

        setDeliveryActionNotice(`🎉 Order #${order.id} for ${order.customerName} successfully verified with OTP & marked Delivered!`);
        setTimeout(() => setDeliveryActionNotice(null), 6000);
        onRefreshOrders();
      }
    } catch (err) {
      console.error("Error verifying delivery:", err);
    } finally {
      setIsVerifyingOtp(null);
    }
  };

  const handleMarkDeliveredMsgSent = async (order: Order) => {
    try {
      const payload: Partial<Order> = { deliveredConfirmationSent: true };
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        updateOrderInFirestore(order.id, payload).catch(console.warn);
        setDeliveryActionNotice(`Delivered confirmation message marked as sent for Order #${order.id}!`);
        setTimeout(() => setDeliveryActionNotice(null), 4000);
        onRefreshOrders();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (response.ok) {
        setIsAuthenticated(true);
        localStorage.setItem("swaadam_admin_token", "secure_cookie_mock_123");
      } else {
        const text = await response.text();
        const data = text && !text.trim().startsWith("<") ? JSON.parse(text) : {};
        setLoginError(data.error || "Invalid username or passkey");
      }
    } catch (err) {
      setLoginError("Connection error during credential verification");
    }
  };

  useEffect(() => {
    const cachedToken = localStorage.getItem("swaadam_admin_token");
    if (cachedToken === "secure_cookie_mock_123") {
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("swaadam_admin_token");
    setIsAuthenticated(false);
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: "Pending" | "Preparing" | "Dispatched" | "Completed" | "Cancelled") => {
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (response.ok) {
        updateOrderInFirestore(orderId, { status: nextStatus }).catch(console.warn);
        onRefreshOrders();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelOrderManager = async (orderId: string, reason: string) => {
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Cancelled", cancelReason: reason }),
      });
      if (response.ok) {
        updateOrderInFirestore(orderId, { status: "Cancelled", cancelReason: reason }).catch(console.warn);
        setCancellingOrderId(null);
        setCancelReasonText("");
        onRefreshOrders();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTriggerCloudBackup = async () => {
    setIsSyncingBackup(true);
    setBackupStatusMessage(null);
    try {
      if (!isCloudManagerReady) {
        setBackupStatusMessage("Please connect your owner Google account at the top first so Firestore allows cloud sync.");
        return;
      }
      await syncProductsToFirestore(products);
      for (const order of orders) {
        await saveOrderToFirestore(order);
      }
      setBackupStatusMessage("All products and customer orders have been successfully mirrored to Google Cloud Firestore!");
    } catch (err) {
      console.error(err);
      setBackupStatusMessage("Cloud sync encountered an error. Make sure you are signed in with your owner Google account.");
    } finally {
      setIsSyncingBackup(false);
    }
  };

  const handleToggleProductAvailability = async (product: Product) => {
    setMenuErrorNotice(null);
    const updatedProduct: Product = {
      ...product,
      isAvailable: !product.isAvailable,
      updatedAt: new Date().toISOString(),
    };
    try {
      await fetch(`/api/menu/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedProduct),
      }).catch(console.warn);

      let syncedToCloud = false;
      if (isCloudManagerReady) {
        try {
          await saveProductToFirestore(updatedProduct);
          syncedToCloud = true;
        } catch (cloudErr) {
          console.warn("Firestore stock sync error:", cloudErr);
        }
      }

      setPriceSuccessNotice(
        syncedToCloud
          ? `"${product.name}" marked ${updatedProduct.isAvailable ? "IN STOCK" : "OUT OF STOCK"} and synced live for all customers!`
          : `"${product.name}" updated locally. Connect your owner Google account above to sync permanently across all devices.`
      );
      setTimeout(() => setPriceSuccessNotice(null), 5000);
      onRefreshProducts();
    } catch (err) {
      console.error(err);
      setMenuErrorNotice("Could not update item availability. Please try again.");
    }
  };

  const handleUpdateProductDetails = async (product: Product) => {
    const priceNum = Number(editPrice);
    if (!editName.trim() || isNaN(priceNum) || priceNum < 0) {
      setMenuErrorNotice("Please enter a valid item name and price.");
      return;
    }
    setIsSavingPrice(true);
    setMenuErrorNotice(null);
    try {
      const updatedProduct: Product = {
        ...product,
        name: editName.trim(),
        category: editCategory,
        description: editDescription.trim() || "Fresh homecooked delicacy",
        price: priceNum,
        updatedAt: new Date().toISOString(),
      };
      if (editEstDays !== "") {
        updatedProduct.estimatedDays = Number(editEstDays);
      } else {
        delete updatedProduct.estimatedDays;
      }
      if (editImageUrl.trim()) {
        updatedProduct.imageUrl = editImageUrl.trim();
      } else {
        delete updatedProduct.imageUrl;
      }

      await fetch(`/api/menu/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedProduct),
      }).catch(console.warn);

      let syncedToCloud = false;
      if (isCloudManagerReady) {
        try {
          await saveProductToFirestore(updatedProduct);
          syncedToCloud = true;
        } catch (cloudErr) {
          console.warn("Firestore product edit sync error:", cloudErr);
          setMenuErrorNotice("Saved on server, but Cloud Sync failed. Please reconnect your owner Google account.");
        }
      }

      setEditProductId(null);
      setPriceSuccessNotice(
        syncedToCloud
          ? `"${updatedProduct.name}" updated (₹${priceNum}/-) and synced live to every customer!`
          : `"${updatedProduct.name}" updated locally. Click "Connect Google Account" above to make it live for everyone permanently.`
      );
      setTimeout(() => setPriceSuccessNotice(null), 6000);
      onRefreshProducts();
    } catch (err) {
      console.error("Error updating product:", err);
      setMenuErrorNotice("Failed to save item changes. Please try again.");
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setMenuErrorNotice(null);
    try {
      await fetch(`/api/menu/${product.id}`, {
        method: "DELETE",
      }).catch(console.warn);

      let syncedToCloud = false;
      if (isCloudManagerReady) {
        try {
          await deleteProductFromFirestore(product);
          syncedToCloud = true;
        } catch (cloudErr) {
          console.warn("Firestore delete sync error:", cloudErr);
        }
      }

      setConfirmDeleteId(null);
      setPriceSuccessNotice(
        syncedToCloud
          ? `"${product.name}" removed from menu for all customers!`
          : `"${product.name}" removed locally. Connect your owner Google account above so deletion stays permanent.`
      );
      setTimeout(() => setPriceSuccessNotice(null), 5000);
      onRefreshProducts();
    } catch (err) {
      console.error("Error deleting product:", err);
      setMenuErrorNotice("Could not remove item. Please try again.");
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim() || !newProductPrice) return;
    setIsCreatingProduct(true);
    setMenuErrorNotice(null);

    const newProduct: Product = {
      id: "item_" + Date.now(),
      name: newProductName.trim(),
      category: newProductCategory,
      price: Number(newProductPrice),
      description: newProductDesc.trim() || "Fresh homecooked delicacy",
      isAvailable: true,
      ...(newProductImageUrl.trim() ? { imageUrl: newProductImageUrl.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };

    try {
      await fetch("/api/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProduct),
      }).catch(console.warn);

      let syncedToCloud = false;
      if (isCloudManagerReady) {
        try {
          await saveProductToFirestore(newProduct);
          syncedToCloud = true;
        } catch (cloudErr) {
          console.warn("Firestore create sync error:", cloudErr);
          setMenuErrorNotice("Saved on server, but Cloud Sync failed. Connect your owner Google account above to publish to all visitors.");
        }
      }

      setNewProductName("");
      setNewProductPrice("");
      setNewProductDesc("");
      setNewProductImageUrl("");
      setPriceSuccessNotice(
        syncedToCloud
          ? `"${newProduct.name}" published and now live for every customer!`
          : `"${newProduct.name}" added locally. Connect your owner Google account above so it stays live for all customers permanently.`
      );
      setTimeout(() => setPriceSuccessNotice(null), 6000);
      onRefreshProducts();
    } catch (err) {
      console.error(err);
      setMenuErrorNotice("Could not add new recipe. Please try again.");
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleSendBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!notifTitle || !notifMsg) return;

    try {
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: notifTitle,
          message: notifMsg,
          type: notifType
        }),
      });

      if (response.ok) {
        setNotifTitle("");
        setNotifMsg("");
        setNotifSuccess(true);
        setTimeout(() => setNotifSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === "ALL") return true;
    return o.status === orderFilter;
  });

  const pendingCount = orders.filter((o) => o.status === "Pending").length;

  // Not logged in view (styled with premium Saffron-gold matching theme)
  if (!isAuthenticated) {
    return (
      <div id="manager-authentication-pane" className="max-w-md mx-auto py-16 px-4">
        <div className="bg-white border border-[#FAD7A0] rounded-2xl p-6 shadow-xl shadow-orange-100 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-[#E67E22]/10 text-[#E67E22] rounded-full flex items-center justify-center border border-[#FAD7A0] mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-xl font-extrabold text-[#5D4037] font-sans">Swaadam Manager Console</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Only authorized personnel should enter here to manage prices, declare out-of-stock items, and organize order fulfillment.
            </p>
          </div>

          {loginError && (
            <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-red-600 text-xs font-bold text-center">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1 block">Username</label>
              <input
                type="text"
                required
                placeholder="Manager Email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-3 text-xs text-neutral-800 focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1 block">Secret Passkey</label>
              <input
                type="password"
                required
                placeholder="Manager Passkey"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-3 text-xs text-neutral-800 focus:outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#E67E22] hover:bg-[#D35400] font-bold text-white text-xs py-3.5 rounded-xl transition-all uppercase tracking-wider cursor-pointer shadow-md shadow-orange-100"
            >
              Verify & Access Portal
            </button>
          </form>
          
          <div className="text-center">
            <span className="text-[10px] text-gray-400 font-mono">Swaadam Authorized Personnel Only</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="manager-workspace-container" className="space-y-8 min-h-[600px] text-neutral-800 scroll-mt-20">
      
      {/* Header bar in Royal Saffron theme */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-[#FAD7A0]/60 pb-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider font-mono p-1 px-3 bg-emerald-50 border border-emerald-100 rounded-full">
              Manager Workspace Authenticated
            </span>
            {isCloudManagerReady && (
              <span className="text-[10px] font-bold text-emerald-800 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-full flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                Live Cloud Sync Active ({firebaseUser?.email})
              </span>
            )}
          </div>
          <h2 className="text-2xl font-black text-[#5D4037] font-sans mt-2">Swaadam Administrative Desk</h2>
          <p className="text-xs text-gray-600 mt-1">Add recipes with photos, edit prices, declare out-of-stock, and sync live to all customers.</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              onRefreshOrders();
              onRefreshProducts();
            }}
            className="bg-white border border-[#FAD7A0] hover:border-[#E67E22] text-[#5D4037] p-2.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 text-xs font-bold"
            title="Refresh Server Data"
          >
            <RefreshCw className="w-4 h-4 text-[#E67E22]" /> Refresh Data
          </button>
          <button
            onClick={handleLogout}
            className="bg-red-50 border border-red-200 hover:bg-red-600 hover:text-white text-red-600 text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition-all"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Live Cloud Sync Authorization Banner for Owner */}
      {!isCloudManagerReady && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <Cloud className="w-5 h-5 text-[#E67E22] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold text-[#5D4037]">
                Connect Owner Google Account for Permanent Live Sync
              </p>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                Sign in once with <span className="font-mono font-bold">gudla.chandini2007@gmail.com</span> or <span className="font-mono font-bold">thukuntlamanojrao@gmail.com</span> so every new item, uploaded photo, and price edit appears live to all customers and never resets.
              </p>
              {cloudAuthWarning && (
                <p className="text-[11px] text-red-700 font-bold pt-1">{cloudAuthWarning}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleConnectGoogleForCloudSync}
            disabled={isConnectingGoogle}
            className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl cursor-pointer transition-all shadow-sm shrink-0 disabled:opacity-50"
          >
            {isConnectingGoogle ? "Connecting..." : "Connect Google Account"}
          </button>
        </div>
      )}

      {/* Navigation tabs for workspace */}
      <div className="flex border-b border-[#FAD7A0]/60 overflow-x-auto scrollbar-none pb-1">
        <button
          onClick={() => setActiveWorkspaceTab("ORDERS")}
          className={`px-4 py-3 text-xs font-extrabold border-b-2 whitespace-nowrap cursor-pointer transition-all flex items-center gap-2 ${
            activeWorkspaceTab === "ORDERS"
              ? "border-[#E67E22] text-[#E67E22] font-black"
              : "border-transparent text-gray-500 hover:text-[#E67E22]"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" /> Customer Orders
          {pendingCount > 0 && (
            <span className="bg-red-500 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded-full animate-pulse ml-1">
              {pendingCount} NEW
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveWorkspaceTab("MENU")}
          className={`px-4 py-3 text-xs font-extrabold border-b-2 whitespace-nowrap cursor-pointer transition-all flex items-center gap-2 ${
            activeWorkspaceTab === "MENU"
              ? "border-[#E67E22] text-[#E67E22] font-black"
              : "border-transparent text-gray-500 hover:text-[#E67E22]"
          }`}
        >
          <UtensilsCrossed className="w-4 h-4" /> Traditional Menu Catalog
        </button>

        <button
          onClick={() => setActiveWorkspaceTab("NOTIFICATIONS")}
          className={`px-4 py-3 text-xs font-extrabold border-b-2 whitespace-nowrap cursor-pointer transition-all flex items-center gap-2 ${
            activeWorkspaceTab === "NOTIFICATIONS"
              ? "border-[#E67E22] text-[#E67E22] font-black"
              : "border-transparent text-gray-500 hover:text-[#E67E22]"
          }`}
        >
          <Send className="w-4 h-4" /> Broadcast push alerts
        </button>

        <button
          onClick={() => setActiveWorkspaceTab("BACKUP")}
          className={`px-4 py-3 text-xs font-extrabold border-b-2 whitespace-nowrap cursor-pointer transition-all flex items-center gap-2 ${
            activeWorkspaceTab === "BACKUP"
              ? "border-[#E67E22] text-[#E67E22] font-black"
              : "border-transparent text-gray-500 hover:text-[#E67E22]"
          }`}
        >
          <Cloud className="w-4 h-4" /> Cloud DB & Permanent Backup
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
        </button>
      </div>

      {/* WORKSPACE SUBVIEWS */}
      {activeWorkspaceTab === "ORDERS" && (
        <div id="orders-editor-subview" className="space-y-6 animate-fade-in">
          
          {/* Order Count Summary Stats Board */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 bg-orange-50/45 p-4 rounded-2xl border border-[#FAD7A0]/50 shadow-xs">
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#5D4037]/60 block">Total Orders</span>
              <span className="text-xl font-black text-[#5D4037]">{orders.length}</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-600 block">⏳ Pending</span>
              <span className="text-xl font-black text-amber-600">{orders.filter(o => o.status === "Pending").length}</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-cyan-600 block">🔥 Preparing</span>
              <span className="text-xl font-black text-cyan-600">{orders.filter(o => o.status === "Preparing").length}</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-orange-650 block">🚚 Dispatched</span>
              <span className="text-xl font-black text-orange-650">{orders.filter(o => o.status === "Dispatched").length}</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-650 block">✅ Completed</span>
              <span className="text-xl font-black text-emerald-650">{orders.filter(o => o.status === "Completed").length}</span>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#FAD7A0]/45 text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-red-500 block">❌ Cancelled</span>
              <span className="text-xl font-black text-red-650">{orders.filter(o => o.status === "Cancelled").length}</span>
            </div>
          </div>

          {/* Order filters bar */}
          <div className="flex flex-wrap gap-2 pb-1 border-b border-[#FAD7A0]/20">
            {["ALL", "Pending", "Preparing", "Dispatched", "Completed", "Cancelled"].map((state) => (
              <button
                key={state}
                onClick={() => setOrderFilter(state as any)}
                className={`text-[11px] px-3.5 py-1.5 rounded-lg border transition-all cursor-pointer font-extrabold ${
                  orderFilter === state
                    ? "bg-[#E67E22] border-[#E67E22] text-white"
                    : "bg-white hover:bg-orange-50 border-[#FAD7A0]/70 text-[#5D4037]"
                }`}
              >
                {state === "ALL" ? "All Orders" : state}
                {state === "Pending" && pendingCount > 0 && (
                  <span className="bg-red-500 text-white font-extrabold px-1.5 py-0.5 rounded-full ml-1.5 text-[9px]">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Filter notification notice */}
          {deliveryActionNotice && (
            <div className="p-3 bg-emerald-50 border-2 border-emerald-500 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
              <CheckCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{deliveryActionNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6">
            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#FAD7A0]/60 p-12 text-center rounded-2xl text-gray-600">
                <p className="text-sm font-bold">No customer orders matching status: <span className="text-[#E67E22]">{orderFilter}</span></p>
              </div>
            ) : (
              filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-[#FAD7A0] rounded-2xl p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-stretch gap-6 relative overflow-hidden"
                >
                  {/* Subtle status left stripe */}
                  <div
                    className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                      order.status === "Pending"
                        ? "bg-amber-500"
                        : order.status === "Preparing"
                        ? "bg-cyan-500"
                        : order.status === "Dispatched"
                        ? "bg-[#E67E22]"
                        : order.status === "Cancelled"
                        ? "bg-red-650"
                        : "bg-emerald-500"
                    }`}
                  />
                  
                  {/* Left block: details */}
                  <div className="space-y-4 flex-1 pl-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs font-black bg-orange-50 text-[#E67E22] px-2.5 py-1 rounded border border-[#FAD7A0]/50 shadow-xs">
                        {order.id}
                      </span>
                      <span className="text-gray-400 font-mono text-[10px]">
                        {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      
                      <span
                        className={`text-[9px] font-extrabold p-1 px-3.5 rounded-full uppercase tracking-wider ${
                          order.status === "Pending"
                            ? "bg-amber-50 text-amber-700 border border-amber-300"
                            : order.status === "Preparing"
                            ? "bg-cyan-50 text-cyan-700 border border-cyan-300"
                            : order.status === "Dispatched"
                            ? "bg-orange-50 text-orange-700 border border-[#FAD7A0]"
                            : order.status === "Cancelled"
                            ? "bg-red-50 text-red-700 border border-red-300"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-300"
                        }`}
                      >
                        ● {order.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Customer contact info */}
                      <div className="space-y-1">
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Customer Details</p>
                        <p className="text-sm font-black text-[#5D4037]">{order.customerName}</p>
                        <p className="text-xs font-bold text-gray-600">{order.phone}</p>
                        <p className="text-xs text-gray-600 whitespace-pre-wrap leading-tight pt-1">{order.address}</p>
                      </div>

                      {/* Food itemization */}
                      <div className="space-y-2">
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Culinary Basket items</p>
                        <div className="space-y-1 bg-orange-50/25 p-3 rounded-xl border border-[#FAD7A0]/40">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between text-xs font-semibold">
                              <span className="text-gray-700">{item.name}</span>
                              <span className="text-[#5D4037] font-bold font-mono">{item.quantity} kg</span>
                            </div>
                          ))}
                          <div className="pt-2 border-t border-[#FAD7A0]/30 flex justify-between font-black text-xs text-[#E67E22]">
                            <span>Gross Bill</span>
                            <span className="font-mono">₹{order.total}/-</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {order.notes && (
                      <div className="p-3 bg-amber-50 border border-amber-200/50 rounded-xl text-xs text-amber-800 leading-relaxed font-medium">
                        <strong>Chef Notes / Customizations:</strong> {order.notes}
                      </div>
                    )}

                    {order.cancelReason && (
                      <div className="p-3.5 bg-red-50/70 border border-red-200 rounded-xl text-xs text-red-700 leading-relaxed font-bold shadow-xs">
                        ⚠️ <strong>Cancellation Reason:</strong> {order.cancelReason}
                      </div>
                    )}
                  </div>

                  {/* Right block: Action control desk */}
                  <div className="flex md:flex-col justify-end items-end md:justify-center gap-3 shrink-0 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-[#FAD7A0]/30 md:pl-6 w-full md:w-auto">
                    {order.status === "Pending" && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, "Preparing")}
                        className="bg-[#E67E22] hover:bg-[#D35400] text-white font-extrabold text-xs px-5 py-2.5 rounded-xl cursor-pointer shadow-md shadow-orange-100 transition-all w-full md:w-44 text-center"
                      >
                        Accept & Start Preparing
                      </button>
                    )}

                    {order.status === "Preparing" && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, "Dispatched")}
                        className="bg-cyan-600 hover:bg-cyan-700 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl cursor-pointer shadow-md transition-all w-full md:w-44 text-center animate-pulse"
                      >
                        Mark as Out for Delivery
                      </button>
                    )}

                    {order.status === "Dispatched" && (
                      <div className="w-full md:w-52 space-y-2.5 bg-gradient-to-b from-cyan-50/50 to-orange-50/40 p-3 rounded-xl border border-cyan-200 shadow-xs">
                        {/* OTP Display Badge */}
                        <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#FAD7A0] shadow-2xs">
                          <span className="text-[10px] font-black text-gray-500 uppercase flex items-center gap-1 font-mono">
                            <Key className="w-3 h-3 text-[#E67E22]" /> Delivery OTP:
                          </span>
                          <span className="font-mono text-sm font-black text-[#E67E22] tracking-widest bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                            {order.deliveryOtp || "4829"}
                          </span>
                        </div>

                        {/* WhatsApp Send OTP Button */}
                        <a
                          href={getSendOtpWhatsAppUrl(order)}
                          target="_blank"
                          referrerPolicy="no-referrer"
                          className="bg-[#25D366] hover:bg-[#128C7E] text-white font-black text-[11px] py-2 px-3 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 w-full text-center"
                          title="Send OTP to customer phone via WhatsApp"
                        >
                          <Send className="w-3 h-3" /> 📲 Send OTP to Customer
                        </a>

                        {/* OTP Verification Input */}
                        <div className="space-y-1.5 pt-1 border-t border-cyan-100">
                          <label className="text-[9.5px] font-bold text-[#5D4037] block">
                            Enter Customer OTP to Confirm:
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              maxLength={6}
                              placeholder="4-digit OTP"
                              value={otpInputs[order.id] || ""}
                              onChange={(e) => {
                                const val = e.target.value.trim();
                                setOtpInputs((prev) => ({ ...prev, [order.id]: val }));
                                if (otpErrors[order.id]) {
                                  setOtpErrors((prev) => ({ ...prev, [order.id]: "" }));
                                }
                              }}
                              className="w-full text-center text-xs font-mono font-black p-1.5 bg-white border border-[#FAD7A0] rounded-lg text-[#5D4037] focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                            <button
                              onClick={() => handleVerifyOtpAndCompleteOrder(order)}
                              disabled={isVerifyingOtp === order.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg shadow-xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {isVerifyingOtp === order.id ? "Checking..." : "Verify & Deliver"}
                            </button>
                          </div>

                          {otpErrors[order.id] && (
                            <p className="text-[9px] text-red-600 font-bold bg-red-50 p-1 rounded border border-red-200">
                              ⚠️ {otpErrors[order.id]}
                            </p>
                          )}

                          <button
                            onClick={() => {
                              if (window.confirm(`Confirm delivery for Order #${order.id} without customer OTP?`)) {
                                handleVerifyOtpAndCompleteOrder(order, true);
                              }
                            }}
                            className="text-[9px] text-gray-400 hover:text-gray-600 underline block text-center w-full pt-0.5 cursor-pointer"
                          >
                            Manager Override (No OTP)
                          </button>
                        </div>
                      </div>
                    )}

                    {order.status === "Completed" && (
                      <div className="w-full md:w-52 space-y-2 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200 text-center">
                        <div className="flex items-center justify-center gap-1.5 text-emerald-700 font-black text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Successfully Delivered!
                        </div>
                        <p className="text-[9.5px] text-gray-500 font-mono">
                          Verified with OTP: <strong className="text-emerald-700">{order.deliveryOtp || "Confirmed"}</strong>
                        </p>
                        {order.deliveredAt && (
                          <p className="text-[9px] text-gray-400 font-mono">
                            Delivered at {new Date(order.deliveredAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        )}

                        {/* Send Delivered Confirmation Msg Button */}
                        <div className="pt-1.5 border-t border-emerald-200/60 space-y-1">
                          <a
                            href={getDeliveredConfirmationWhatsAppUrl(order)}
                            target="_blank"
                            referrerPolicy="no-referrer"
                            onClick={() => handleMarkDeliveredMsgSent(order)}
                            className="bg-[#25D366] hover:bg-[#128C7E] text-white font-extrabold text-[10.5px] py-2 px-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 w-full text-center cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> 💬 Send Delivered Msg
                          </a>
                          {order.deliveredConfirmationSent ? (
                            <span className="text-[8.5px] text-emerald-700 font-bold block flex items-center justify-center gap-1">
                              <CheckCheck className="w-3 h-3 text-emerald-600" /> Delivered Msg Sent to Customer
                            </span>
                          ) : (
                            <span className="text-[8.5px] text-gray-400 block">
                              Click to send delivery receipt on WhatsApp
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Inline Cancel Reason Drawer for Chef */}
                    {order.status !== "Completed" && order.status !== "Cancelled" && (
                      <div className="w-full md:w-44 border-t border-[#FAD7A0]/30 mt-2 pt-2">
                        {cancellingOrderId === order.id ? (
                          <div className="space-y-2 text-left">
                            <textarea
                              required
                              value={cancelReasonText}
                              onChange={(e) => setCancelReasonText(e.target.value)}
                              placeholder="Write reason (e.g. Out of stock Ghee / Distance limit)"
                              className="w-full text-[11px] p-2 bg-orange-50/15 border border-red-300 rounded-lg text-neutral-800 placeholder-neutral-400 focus:outline-none transition-all focus:bg-white"
                              rows={2}
                            />
                            <div className="flex gap-1.5 justify-between">
                              <button
                                onClick={() => {
                                  setCancellingOrderId(null);
                                  setCancelReasonText("");
                                }}
                                className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-black px-2.5 py-1 rounded-md transition-all"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleCancelOrderManager(order.id, cancelReasonText || "Kitchen ingredients out of stock")}
                                className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-black px-2.5 py-1 rounded-md shadow-xs transition-all"
                              >
                                Submit Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setCancellingOrderId(order.id);
                              setCancelReasonText("");
                            }}
                            className="bg-white border hover:bg-red-50 text-red-650 border-red-200 font-extrabold text-xs px-5 py-2 rounded-xl cursor-pointer transition-all w-full md:w-44 text-center"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    )}

                    {/* WhatsApp cancellation link when order is Cancelled */}
                    {order.status === "Cancelled" && (
                      <div className="w-full md:w-44 space-y-2 mt-1">
                        <div className="bg-red-50 text-red-700 font-bold text-center text-[10px] py-1 border border-red-100 rounded-lg">
                          🛑 Cancelled
                        </div>
                        {(() => {
                          const cleanPhone = order.phone.replace(/\D/g, "");
                          const waPhone = cleanPhone.startsWith("91") && cleanPhone.length > 10 ? cleanPhone : "91" + cleanPhone;
                          const cancelMsg = `Namāste ${order.customerName}! 🙏\n\nYour order *${order.id}* from Swaadam Home Foods has been cancelled by the kitchen supervisor.\n\n*REASON FOR CANCELLATION:*\n"${order.cancelReason || "Kitchen overhead / ingredients out of stock"}"\n\nWe deeply apologize for the inconvenience as we preserve fresh quality daily. We hope to prepare your Telangana favorites next time! ధన్యవాదాలు!`;
                          const encodedCancel = encodeURIComponent(cancelMsg);
                          const waUrl = `https://wa.me/${waPhone}?text=${encodedCancel}`;
                          return (
                            <a
                              href={waUrl}
                              target="_blank"
                              referrerPolicy="no-referrer"
                              className="bg-[#25D366] hover:bg-[#128C7E] text-white font-extrabold text-[11px] py-2 px-3 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 w-full text-center"
                            >
                              💬 Tell Customer
                            </a>
                          );
                        })()}
                      </div>
                    )}

                    {order.status !== "Completed" && order.status !== "Cancelled" && (
                      <p className="text-[9px] text-gray-400 font-mono text-center w-full">Updates notification logs instantly</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeWorkspaceTab === "MENU" && (
        <div id="catalog-control-subview" className="space-y-8 animate-fade-in">
          
          {/* Create new product recipe card with Photo Upload */}
          <div className="bg-white border border-[#FAD7A0] p-6 rounded-2xl relative shadow-md shadow-orange-100/35">
            <h3 className="text-base font-extrabold text-[#5D4037] mb-4 flex items-center gap-2">
              <span className="w-2.5 h-6 bg-[#E67E22] rounded-full inline-block" /> Introduce New Swaadam Product
            </h3>
            
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-gray-600 font-bold mb-1 block">Product Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Ghee Ariselu"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-2.5 text-xs text-neutral-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-600 font-bold mb-1 block">Category *</label>
                  <select
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value as Product["category"])}
                    className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-2.5 text-xs text-neutral-800 focus:outline-none"
                  >
                    <option value="GARELU">GARELU</option>
                    <option value="SAKINALU">SAKINALU</option>
                    <option value="SWEETS">SWEETS</option>
                    <option value="MURUKULU">MURUKULU</option>
                    <option value="SUNNUNDALU">SUNNUNDALU</option>
                    <option value="MIXTURES">MIXTURES</option>
                    <option value="PICKLES">PICKLES</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-gray-600 font-bold mb-1 block">Price per Kg (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="e.g., 340"
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(e.target.value)}
                    className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-2.5 text-xs text-neutral-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Recipe Photo Upload + Optional Image Link */}
              <div className="bg-orange-50/35 border border-[#FAD7A0]/70 rounded-xl p-4 space-y-3">
                <label className="text-xs text-[#5D4037] font-extrabold flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#E67E22]" /> Recipe Photo (Upload from Gallery / Camera or Paste Link)
                </label>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {/* Live thumbnail preview */}
                  <div className="w-20 h-20 rounded-xl border border-[#FAD7A0] bg-white overflow-hidden shrink-0 flex items-center justify-center relative">
                    {newProductImageUrl ? (
                      <>
                        <img
                          src={newProductImageUrl}
                          alt="New recipe preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setNewProductImageUrl("")}
                          title="Remove photo"
                          className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-0.5 cursor-pointer hover:bg-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <ImageIcon className="w-7 h-7 text-[#FAD7A0]" />
                    )}
                  </div>

                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 bg-[#5D4037] hover:bg-[#4A322B] text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-all">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isCompressingNewImg ? "Optimizing Photo..." : "Upload Photo"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleNewImageUpload}
                          disabled={isCompressingNewImg}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[10px] text-gray-500 font-medium">
                        Auto-optimized for fast mobile loading
                      </span>
                    </div>

                    <input
                      type="url"
                      placeholder="Or paste an image link (https://...)"
                      value={newProductImageUrl.startsWith("data:") ? "" : newProductImageUrl}
                      onChange={(e) => setNewProductImageUrl(e.target.value)}
                      className="w-full bg-white border border-[#FAD7A0] focus:border-[#E67E22] rounded-lg px-3 py-2 text-xs text-neutral-800 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div className="md:col-span-4">
                  <label className="text-xs text-gray-600 font-bold mb-1 block">Product Recipe Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Classic syrup soaked traditional sesame cake made with pure ghee"
                    value={newProductDesc}
                    onChange={(e) => setNewProductDesc(e.target.value)}
                    className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-2.5 text-xs text-neutral-800 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isCreatingProduct || isCompressingNewImg}
                  className="bg-[#E67E22] hover:bg-[#D35400] text-white font-bold text-xs py-3 px-4 rounded-xl cursor-pointer transition-all shadow-md w-full disabled:opacity-50"
                >
                  {isCreatingProduct ? "Publishing..." : "Publish Recipe"}
                </button>
              </div>
            </form>
          </div>

          {/* List of recipe items and operational toggles */}
          <div className="space-y-4">
            <h3 className="text-base font-extrabold text-[#5D4037] flex items-center gap-2">
              <span className="w-2.5 h-6 bg-[#E67E22] rounded-full inline-block" /> Active Menu Toggles, Photos & Price Manager
            </h3>

            {priceSuccessNotice && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 animate-fade-in shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{priceSuccessNotice}</span>
              </div>
            )}

            {menuErrorNotice && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 animate-fade-in shadow-xs">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{menuErrorNotice}</span>
              </div>
            )}

            <div className="bg-white border border-[#FAD7A0] rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs bg-white">
                  <thead className="bg-orange-50/60 text-[#5D4037] font-bold border-b border-[#FAD7A0]/50">
                    <tr>
                      <th className="p-4 uppercase tracking-wider font-bold">Photo</th>
                      <th className="p-4 uppercase tracking-wider font-bold">Product Name & Info</th>
                      <th className="p-4 uppercase tracking-wider font-bold">Category</th>
                      <th className="p-4 uppercase tracking-wider font-bold">Price (₹/Kg)</th>
                      <th className="p-4 uppercase tracking-wider font-bold">Dispatch Estimate</th>
                      <th className="p-4 uppercase tracking-wider font-bold">Available Stock</th>
                      <th className="p-4 uppercase tracking-wider font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FAD7A0]/25">
                    {products.map((p) => {
                      const isEditing = editProductId === p.id;
                      const isConfirmingDelete = confirmDeleteId === p.id;
                      return (
                        <tr key={p.id} className={isEditing ? "bg-orange-50/35" : "hover:bg-orange-50/10"}>
                          <td className="p-4 align-top">
                            <div className="space-y-1.5 w-16">
                              <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#FAD7A0] bg-orange-50/40 relative">
                                <img
                                  src={isEditing ? (editImageUrl || getProductImage({ ...p, imageUrl: "" })) : getProductImage(p)}
                                  alt={p.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.src = DEFAULT_FALLBACK_IMG;
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              {isEditing && (
                                <label className="inline-flex items-center justify-center gap-1 bg-[#5D4037] hover:bg-[#4A322B] text-white text-[9px] font-bold px-2 py-1 rounded-lg cursor-pointer w-14">
                                  <Upload className="w-2.5 h-2.5" />
                                  <span>{isCompressingEditImg ? "..." : "Photo"}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleEditImageUpload}
                                    disabled={isCompressingEditImg}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>
                          </td>
                          <td className="p-4 align-top min-w-[200px]">
                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  placeholder="Product name"
                                  className="w-full bg-white border border-[#FAD7A0] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#5D4037] focus:outline-none focus:border-[#E67E22]"
                                />
                                <textarea
                                  rows={2}
                                  value={editDescription}
                                  onChange={(e) => setEditDescription(e.target.value)}
                                  placeholder="Description"
                                  className="w-full bg-white border border-[#FAD7A0] rounded-lg px-2.5 py-1.5 text-[11px] text-gray-700 focus:outline-none focus:border-[#E67E22] resize-none"
                                />
                                <input
                                  type="url"
                                  value={editImageUrl.startsWith("data:") ? "" : editImageUrl}
                                  onChange={(e) => setEditImageUrl(e.target.value)}
                                  placeholder={editImageUrl.startsWith("data:") ? "Uploaded photo ready (or paste URL)" : "Optional custom image URL"}
                                  className="w-full bg-white border border-[#FAD7A0] rounded-lg px-2.5 py-1 text-[10px] text-gray-600 focus:outline-none focus:border-[#E67E22]"
                                />
                              </div>
                            ) : (
                              <>
                                <p className="font-extrabold text-[#5D4037] text-sm">{p.name}</p>
                                <p className="text-[10px] text-gray-600 line-clamp-2">{p.description}</p>
                              </>
                            )}
                          </td>
                          <td className="p-4 align-top">
                            {isEditing ? (
                              <select
                                value={editCategory}
                                onChange={(e) => setEditCategory(e.target.value as Product["category"])}
                                className="bg-white border border-[#FAD7A0] rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#5D4037] focus:outline-none"
                              >
                                <option value="GARELU">GARELU</option>
                                <option value="SAKINALU">SAKINALU</option>
                                <option value="SWEETS">SWEETS</option>
                                <option value="MURUKULU">MURUKULU</option>
                                <option value="SUNNUNDALU">SUNNUNDALU</option>
                                <option value="MIXTURES">MIXTURES</option>
                                <option value="PICKLES">PICKLES</option>
                              </select>
                            ) : (
                              <span className="bg-orange-100/30 border border-[#FAD7A0]/40 text-[#E67E22] font-black text-[9px] px-2 py-0.5 rounded uppercase">
                                {p.category}
                              </span>
                            )}
                          </td>
                          <td className="p-4 align-top">
                            {isEditing ? (
                              <div className="flex items-center gap-1 bg-white border border-[#FAD7A0] rounded-lg px-2 py-1 w-24">
                                <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                                <input
                                  type="number"
                                  min="0"
                                  value={editPrice === 0 ? "" : editPrice}
                                  onChange={(e) => setEditPrice(e.target.value === "" ? 0 : Number(e.target.value))}
                                  className="w-full text-xs font-bold text-[#5D4037] focus:outline-none"
                                />
                              </div>
                            ) : (
                              <span className="font-mono font-extrabold text-sm">₹{p.price}/-</span>
                            )}
                          </td>
                          <td className="p-4 align-top">
                            {isEditing ? (
                              <div className="flex items-center gap-1 bg-white border border-[#FAD7A0] rounded-lg px-2 py-1 w-24">
                                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="Days"
                                  value={editEstDays}
                                  onChange={(e) => setEditEstDays(e.target.value === "" ? "" : Number(e.target.value))}
                                  className="w-full text-xs font-bold text-[#5D4037] focus:outline-none"
                                />
                              </div>
                            ) : (
                              <span className="text-gray-600 font-mono text-[11px]">
                                {p.isAvailable ? (p.estimatedDays ? `${p.estimatedDays} Days prep` : "Ready Direct") : `${p.estimatedDays || 2} Days prep`}
                              </span>
                            )}
                          </td>
                          <td className="p-4 align-top">
                            <button
                              onClick={() => handleToggleProductAvailability(p)}
                              className="focus:outline-none cursor-pointer"
                              title={p.isAvailable ? "Set Out Of Stock" : "Set In Stock"}
                            >
                              {p.isAvailable ? (
                                <span className="flex items-center gap-1.5 text-emerald-600 font-extrabold text-[11px] bg-emerald-50 border border-emerald-100 p-1 px-2.5 rounded-full whitespace-nowrap">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> IN STOCK
                                </span>
                              ) : (
                                <span className="flex items-center gap-1.5 text-amber-600 font-extrabold text-[11px] bg-amber-50 border border-amber-200 p-1 px-2.5 rounded-full whitespace-nowrap">
                                  ⚠️ OUT OF STOCK
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="p-4 align-top text-right">
                            {isEditing ? (
                              <div className="flex flex-col sm:flex-row justify-end gap-1.5">
                                <button
                                  onClick={() => handleUpdateProductDetails(p)}
                                  disabled={isSavingPrice || isCompressingEditImg}
                                  className="bg-emerald-600 text-white font-bold py-1.5 px-3 rounded-lg hover:bg-emerald-700 text-[10px] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  {isSavingPrice ? "Saving..." : "Save Change"}
                                </button>
                                <button
                                  onClick={() => setEditProductId(null)}
                                  className="bg-gray-100 text-[#5D4037] font-bold py-1.5 px-2.5 rounded-lg hover:bg-gray-200 text-[10px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : isConfirmingDelete ? (
                              <div className="flex justify-end gap-1.5">
                                <button
                                  onClick={() => handleDeleteProduct(p)}
                                  className="bg-red-600 hover:bg-red-700 text-white font-bold py-1.5 px-2.5 rounded-lg text-[10px] cursor-pointer whitespace-nowrap"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="bg-gray-100 text-gray-700 font-bold py-1.5 px-2 rounded-lg text-[10px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-end items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setEditProductId(p.id);
                                    setEditName(p.name);
                                    setEditCategory(p.category);
                                    setEditDescription(p.description || "");
                                    setEditPrice(p.price);
                                    setEditEstDays(p.estimatedDays ?? "");
                                    setEditImageUrl(p.imageUrl || "");
                                  }}
                                  className="border border-[#FAD7A0]/70 text-[#E67E22] bg-white p-1.5 px-3 rounded-lg hover:bg-orange-50 font-bold tracking-tight text-[10px] cursor-pointer transition-colors inline-flex items-center gap-1"
                                >
                                  <Edit className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(p.id)}
                                  title="Remove item from menu"
                                  className="border border-red-200 text-red-600 bg-red-50/50 p-1.5 rounded-lg hover:bg-red-600 hover:text-white cursor-pointer transition-colors"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

        </div>
      )}

      {activeWorkspaceTab === "NOTIFICATIONS" && (
        <div id="broadcasts-subview" className="space-y-6 animate-fade-in max-w-xl">
          <div className="bg-white border border-[#FAD7A0] p-6 rounded-2xl relative shadow-md shadow-orange-100/35">
            <h3 className="text-base font-extrabold text-[#5D4037] mb-2 flex items-center gap-2">
              <Send className="w-4 h-4 text-[#E67E22]" /> Broadcasting Push Notification Bulletins
            </h3>
            <p className="text-xs text-gray-500 mb-6">
              When you post a bulletin here, it triggers a live floating gold toast message to all active users on the website, notifying them of fresh specials, kitchen offerings, and price specials!
            </p>
            
            {notifSuccess && (
              <div className="bg-emerald-50 border border-emerald-100 text-emerald-600 font-extrabold p-3 rounded-xl text-center text-xs mb-4">
                🚀 Message broadcasted successfully! All visitors notified in real-time.
              </div>
            )}

            <form onSubmit={handleSendBroadcast} className="space-y-4">
              <div>
                <label className="text-xs text-gray-600 font-bold mb-1 block">Notification Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., ✨ Fresh Ghee Sakinalu Out of Hearth!"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-3 text-xs text-neutral-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-gray-600 font-bold mb-1 block font-sans">Notification Body Message *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Get a taste of Swaadam specials. Prepared with high nutrition and double-filtered peanut oils. Check the Daily Menu now!"
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  className="w-full bg-orange-50/25 border border-[#FAD7A0] focus:border-[#E67E22] focus:bg-white rounded-xl px-4 py-3 text-xs text-neutral-800 focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="text-xs text-gray-600 font-bold mb-1 block">Branding Type</label>
                <div className="flex gap-4">
                  {(["discount", "new_item", "info"] as const).map((t) => (
                    <label key={t} className="flex items-center gap-1.5 text-xs text-gray-700 font-bold cursor-pointer">
                      <input
                        type="radio"
                        name="notifType"
                        value={t}
                        checked={notifType === t}
                        onChange={() => setNotifType(t)}
                        className="text-[#E67E22] focus:ring-[#E67E22]"
                      />
                      {t === "discount" ? "Deal/Offer %" : t === "new_item" ? "New Recipe Spec 🍽️" : "General Info 📢"}
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="bg-[#E67E22] hover:bg-[#D35400] text-white font-bold text-xs py-3 px-6 rounded-xl cursor-pointer transition-all shadow-md flex items-center gap-2"
              >
                Launch Live Broadcast <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {activeWorkspaceTab === "BACKUP" && (
        <div id="backup-editor-subview" className="space-y-6 animate-fade-in">
          {/* Cloud Database Status Card */}
          <div className="bg-white rounded-2xl border border-[#FAD7A0] p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200">
                  <Cloud className="w-6 h-6 text-[#E67E22]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Google Cloud Firestore Status</h3>
                  <p className="text-xs text-gray-500">Continuous cloud persistence & data durability for production</p>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-full w-fit">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-emerald-800">Connected & Synced</span>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 bg-orange-50/40 rounded-xl border border-[#FAD7A0]/60 space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-gray-500">Firebase Project ID</span>
                <p className="text-xs font-mono font-black text-[#5D4037]">poetic-sound-w07pf</p>
                <a
                  href="https://console.firebase.google.com/project/poetic-sound-w07pf/firestore"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] text-[#E67E22] hover:underline font-bold block pt-0.5"
                >
                  Open in Firebase Console ↗
                </a>
              </div>
              <div className="p-4 bg-orange-50/40 rounded-xl border border-[#FAD7A0]/60 space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-gray-500">Database Instance</span>
                <p className="text-[11px] font-mono font-bold text-gray-800 break-all leading-tight">ai-studio-swaadamhomefoods-9b56490b-ec99-4ba8-bc8c-8375a9e39441</p>
                <a
                  href="https://console.cloud.google.com/firestore/databases/ai-studio-swaadamhomefoods-9b56490b-ec99-4ba8-bc8c-8375a9e39441/data?project=poetic-sound-w07pf"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] text-[#E67E22] hover:underline font-bold block pt-0.5"
                >
                  Open in Google Cloud Console ↗
                </a>
              </div>
              <div className="p-4 bg-orange-50/40 rounded-xl border border-[#FAD7A0]/60 space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-gray-500">Products in Catalog</span>
                <p className="text-xl font-black text-[#5D4037]">{products.length} Items</p>
                <span className="text-[10px] text-emerald-600 font-bold block">✓ Backed up in cloud</span>
              </div>
              <div className="p-4 bg-orange-50/40 rounded-xl border border-[#FAD7A0]/60 space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-gray-500">Customer Orders</span>
                <p className="text-xl font-black text-[#E67E22]">{orders.length} Orders</p>
                <span className="text-[10px] text-emerald-600 font-bold block">✓ Real-time synced</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="bg-amber-50/60 rounded-xl p-4 border border-amber-200/60 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-0.5 text-center sm:text-left">
                <h4 className="text-xs font-bold text-gray-900">Replicate Local State to Firestore Cloud</h4>
                <p className="text-[11px] text-gray-600">Forces an immediate backup of all catalog items and recorded orders into Firestore.</p>
              </div>
              <button
                onClick={handleTriggerCloudBackup}
                disabled={isSyncingBackup}
                className="bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer transition-all shadow-md flex items-center gap-2 shrink-0 disabled:opacity-50"
              >
                <UploadCloud className={`w-4 h-4 ${isSyncingBackup ? "animate-bounce" : ""}`} />
                {isSyncingBackup ? "Syncing to Cloud..." : "Sync All to Firestore Now"}
              </button>
            </div>

            {backupStatusMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{backupStatusMessage}</span>
              </div>
            )}

            {/* Explanation for Client */}
            <div className="border-t border-gray-100 pt-4 space-y-2 text-xs text-gray-500">
              <p className="font-bold text-gray-700">Permanent Production Protection:</p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>Every order placed by customers is automatically replicated to Google Cloud Firestore in real time.</li>
                <li>Customer reviews and feedback are mirrored into the cloud.</li>
                <li>When deploying the app to any production host (like Render, Cloud Run, or VPS), your orders and menu will never be lost even if the server restarts.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
