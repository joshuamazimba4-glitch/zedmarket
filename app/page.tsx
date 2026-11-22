"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  X,
  Search,
  Smartphone,
  Tractor,
  Briefcase,
  Shirt,
  Car,
  ClipboardList,
  ImagePlus,
  Phone,
  MessageCircle,
  Heart,
  User,
  LogOut,
  Pencil,
  Trash2,
  CheckCircle,
  RotateCcw,
  LayoutDashboard,
  ChevronLeft,
  ChevronRight,
  Store,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "./supabase";

const CATEGORIES = [
  { label: "Electronics", icon: Smartphone, color: "#2563eb" },
  { label: "Farming", icon: Tractor, color: "#16a34a" },
  { label: "Services", icon: Briefcase, color: "#9333ea" },
  { label: "Fashion", icon: Shirt, color: "#db2777" },
  { label: "Cars", icon: Car, color: "#ea580c" },
  { label: "Jobs", icon: ClipboardList, color: "#0891b2" },
 ];

const ZAMBIAN_TOWNS = [
  "Lusaka", "Kafue", "Chongwe", "Chilanga", "Kabwe", "Kapiri Mposhi",
  "Mkushi", "Serenje", "Ndola", "Kitwe", "Chingola", "Mufulira",
  "Luanshya", "Livingstone", "Choma", "Mazabuka", "Monze", "Chipata",
  "Katete", "Petauke", "Mansa", "Samfya", "Kasama", "Mpika",
  "Solwezi", "Kalumbila", "Mongu", "Sesheke", "Kaoma", "Zambezi",
];

// Converts a locally-typed number (e.g. 0971234567) into WhatsApp's
// required international format (e.g. 260971234567) for wa.me links.
const toWhatsAppNumber = (raw: string) => {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("260")) return digits;
  if (digits.startsWith("0")) return "260" + digits.slice(1);
  return digits;
};

const MAX_PHOTOS = 5;

// An ad can have several photos (images) or just the old single photo (image_url).
const getImages = (listing: any): string[] => {
  if (Array.isArray(listing?.images) && listing.images.length > 0) return listing.images;
  return listing?.image_url ? [listing.image_url] : [];
};

export default function Home() {
  // ---- Listing form state ----
  const [showPostForm, setShowPostForm] = useState(false);
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // ---- Listings / browse state ----
  const [listings, setListings] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeLocation, setActiveLocation] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showMyAds, setShowMyAds] = useState(false);
  const [editingListing, setEditingListing] = useState<any>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editExistingImages, setEditExistingImages] = useState<string[]>([]);
  const [editNewFiles, setEditNewFiles] = useState<File[]>([]);
  const [editNewPreviews, setEditNewPreviews] = useState<string[]>([]);
  const [editLoading, setEditLoading] = useState(false);

  // ---- Ad detail page + seller profile state ----
  const [viewingListing, setViewingListing] = useState<any>(null);
  const [viewImageIndex, setViewImageIndex] = useState(0);
  const [sellerView, setSellerView] = useState<{ id: string; name: string } | null>(null);

  // ---- Auth state ----
  const [session, setSession] = useState<any>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authRole, setAuthRole] = useState<"business_owner" | "customer">("customer");
  const [authBusinessName, setAuthBusinessName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // ---- Favorites state ----
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const fetchListings = async () => {
    const { data } = await supabase
      .from("listings")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setListings(data);
  };

  const fetchFavorites = async (userId: string) => {
    const { data } = await supabase
      .from("favorites")
      .select("listing_id")
      .eq("user_id", userId);
    if (data) setFavoriteIds(data.map((f: any) => f.listing_id));
  };

  useEffect(() => {
    fetchListings();

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchFavorites(session.user.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchFavorites(session.user.id);
      } else {
        setFavoriteIds([]);
        setShowFavoritesOnly(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;
    const room = MAX_PHOTOS - files.length;
    if (picked.length > room) alert(`You can add up to ${MAX_PHOTOS} photos per ad.`);
    const accepted = picked.slice(0, Math.max(room, 0));
    setFiles([...files, ...accepted]);
    setPreviewUrls([...previewUrls, ...accepted.map(f => URL.createObjectURL(f))]);
  };

  const removeNewPhoto = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
    setPreviewUrls(previewUrls.filter((_, i) => i !== index));
  };

  // Uploads each file to Supabase Storage and returns the public URLs.
  const uploadPhotos = async (list: File[]): Promise<string[]> => {
    const urls: string[] = [];
    for (const f of list) {
      const fileExt = f.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("listing-images")
        .upload(fileName, f);
      if (uploadError) throw new Error(uploadError.message);
      const { data } = supabase.storage.from("listing-images").getPublicUrl(fileName);
      urls.push(data.publicUrl);
    }
    return urls;
  };

  const sellerNameFor = (user: any) =>
    user?.user_metadata?.business_name ||
    (user?.email ? String(user.email).split("@")[0] : "Seller");

  const openListing = (listing: any) => {
    setViewingListing(listing);
    setViewImageIndex(0);
  };

  const openSeller = (listing: any) => {
    if (!listing.user_id) return;
    setSellerView({ id: listing.user_id, name: listing.seller_name || "Seller" });
    setViewingListing(null);
    setShowMyAds(false);
    setShowFavoritesOnly(false);
    setActiveCategory(null);
    setActiveLocation("");
    setSearchTerm("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---- Auth actions ----
  const openAuth = (mode: "signup" | "login") => {
    setAuthMode(mode);
    setAuthError("");
    setShowAuthModal(true);
  };

  const handleAuthSubmit = async () => {
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError("Please fill in both email and password.");
      return;
    }
    if (authMode === "signup" && authRole === "business_owner" && !authBusinessName.trim()) {
      setAuthError("Please enter your business name.");
      return;
    }
    setAuthLoading(true);
    setAuthError("");

    if (authMode === "signup") {
      const { error } = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
        options: {
          data: {
            role: authRole,
            business_name: authRole === "business_owner" ? authBusinessName.trim() : null,
          },
        },
      });
      setAuthLoading(false);
      if (error) {
        setAuthError(error.message);
      } else {
        setShowAuthModal(false);
        setAuthEmail("");
        setAuthPassword("");
        setAuthBusinessName("");
        alert("✅ Account created! You're signed in.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      setAuthLoading(false);
      if (error) {
        setAuthError(error.message);
      } else {
        setShowAuthModal(false);
        setAuthEmail("");
        setAuthPassword("");
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // ---- Favorite toggle ----
  const toggleFavorite = async (listingId: string) => {
    if (!session) {
      openAuth("login");
      return;
    }
    const isFav = favoriteIds.includes(listingId);
    if (isFav) {
      await supabase
        .from("favorites")
        .delete()
        .eq("user_id", session.user.id)
        .eq("listing_id", listingId);
      setFavoriteIds(favoriteIds.filter(id => id !== listingId));
    } else {
      await supabase
        .from("favorites")
        .insert([{ user_id: session.user.id, listing_id: listingId }]);
      setFavoriteIds([...favoriteIds, listingId]);
    }
  };

  // ---- Advertisement management ----
  const openEditForm = (listing: any) => {
    if (!session || listing.user_id !== session.user.id) {
      alert("You can only edit your own advertisements.");
      return;
    }
    setEditingListing(listing);
    setEditTitle(listing.title || "");
    setEditPrice(String(listing.price ?? ""));
    setEditPhone(listing.phone || "");
    setEditLocation(listing.location || "");
    setEditCategory(listing.category || "");
    setEditDescription(listing.description || "");
    setEditExistingImages(getImages(listing));
    setEditNewFiles([]);
    setEditNewPreviews([]);
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;
    const room = MAX_PHOTOS - editExistingImages.length - editNewFiles.length;
    if (picked.length > room) alert(`You can have up to ${MAX_PHOTOS} photos per ad.`);
    const accepted = picked.slice(0, Math.max(room, 0));
    setEditNewFiles([...editNewFiles, ...accepted]);
    setEditNewPreviews([...editNewPreviews, ...accepted.map(f => URL.createObjectURL(f))]);
  };

  const handleUpdateListing = async () => {
    if (!session || !editingListing || editingListing.user_id !== session.user.id) return;
    if (!editTitle.trim() || !editPrice.trim() || !editPhone.trim()) {
      alert("Please fill in the title, price and phone number.");
      return;
    }
    const numericPrice = Number(editPrice);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      alert("Please enter a valid price.");
      return;
    }

    setEditLoading(true);
    let allImages = [...editExistingImages];

    if (editNewFiles.length > 0) {
      try {
        const newUrls = await uploadPhotos(editNewFiles);
        allImages = [...allImages, ...newUrls];
      } catch (err: any) {
        setEditLoading(false);
        alert("Image upload failed: " + err.message);
        return;
      }
    }

    const { error } = await supabase
      .from("listings")
      .update({
        title: editTitle.trim(),
        price: numericPrice,
        phone: editPhone.trim(),
        location: editLocation.trim(),
        category: editCategory || null,
        description: editDescription.trim() || null,
        image_url: allImages[0] || null,
        images: allImages,
      })
      .eq("id", editingListing.id)
      .eq("user_id", session.user.id);

    setEditLoading(false);
    if (error) {
      alert("Could not update advertisement: " + error.message);
      return;
    }
    setEditingListing(null);
    alert("Advertisement updated successfully.");
    await fetchListings();
  };

  const handleDeleteListing = async (listing: any) => {
    if (!session || listing.user_id !== session.user.id) {
      alert("You can only delete your own advertisements.");
      return;
    }
    if (!window.confirm(`Delete \"${listing.title}\" permanently? This cannot be undone.`)) return;
    const { error } = await supabase
      .from("listings")
      .delete()
      .eq("id", listing.id)
      .eq("user_id", session.user.id);
    if (error) {
      alert("Could not delete advertisement: " + error.message);
      return;
    }
    alert("Advertisement deleted.");
    await fetchListings();
  };

  const handleListingStatus = async (listing: any, nextStatus: "available" | "sold") => {
    if (!session || listing.user_id !== session.user.id) {
      alert("You can only manage your own advertisements.");
      return;
    }
    const { error } = await supabase
      .from("listings")
      .update({ status: nextStatus })
      .eq("id", listing.id)
      .eq("user_id", session.user.id);
    if (error) {
      alert("Could not update status: " + error.message);
      return;
    }
    await fetchListings();
  };

  // ---- Post ad ----
  const openPostForm = () => {
    if (!session) {
      openAuth("signup");
      return;
    }
    setShowPostForm(true);
  };

  const handleSubmit = async () => {
    if (!itemName.trim() || !price.trim() || !phone.trim() || !location.trim()) {
      alert("Please fill in item name, price, phone number, and town.");
      return;
    }
    setLoading(true);

    let imageUrls: string[] = [];

    if (files.length > 0) {
      try {
        imageUrls = await uploadPhotos(files);
      } catch (err: any) {
        setLoading(false);
        alert("Error uploading image: " + err.message);
        return;
      }
    }

    const { error } = await supabase
      .from("listings")
      .insert([{
        title: itemName,
        price: parseFloat(price),
        image_url: imageUrls[0] || null,
        images: imageUrls,
        seller_name: sellerNameFor(session.user),
        category: category || null,
        description: description || null,
        phone: phone.trim(),
        location: location.trim(),
        user_id: session.user.id,
        status: "available",
      }]);

    setLoading(false);

    if (error) {
      alert("Error posting listing: " + error.message);
    } else {
      alert("✅ Listing posted successfully!");
      setItemName("");
      setPrice("");
      setCategory("");
      setDescription("");
      setPhone("");
      setLocation("");
      setFiles([]);
      setPreviewUrls([]);
      setShowPostForm(false);
      fetchListings();
    }
  };

  const filteredListings = listings
    .filter((l: any) => showMyAds
      ? Boolean(session && l.user_id === session.user.id)
      : (l.status || "available") === "available")
    .filter((l: any) => (sellerView ? l.user_id === sellerView.id : true))
    .filter((l: any) => (activeCategory ? l.category === activeCategory : true))
    .filter((l: any) => (activeLocation ? (l.location || "").toLowerCase() === activeLocation.toLowerCase() : true))
    .filter((l: any) => {
      const term = searchTerm.trim().toLowerCase();
      return term
        ? [l.title, l.description, l.location, l.category].some(value =>
            String(value || "").toLowerCase().includes(term))
        : true;
    })
    .filter((l: any) => (showFavoritesOnly ? favoriteIds.includes(l.id) : true));

  return (
    <div style={{ fontFamily: "Georgia, serif", minHeight: "100vh", background: "#f9f5f0" }}>
      <style jsx global>{`
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; width: 100%; overflow-x: hidden; }
        button, input, select, textarea { max-width: 100%; }
        @media (max-width: 640px) {
          header {
            height: auto !important;
            min-height: 64px;
            padding: 12px 14px !important;
            align-items: stretch !important;
            flex-direction: column !important;
            gap: 12px !important;
          }
          header > div:first-child { text-align: center; }
          header > div:last-child {
            width: 100%;
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px !important;
          }
          header button {
            width: 100%;
            min-height: 42px;
            justify-content: center;
            padding: 9px 6px !important;
            font-size: 12px !important;
          }
          section { padding: 42px 16px 48px !important; }
          section h1 { font-size: clamp(27px, 8vw, 38px) !important; line-height: 1.15; }
          section p { font-size: 14px !important; }
          main { padding: 28px 14px !important; width: 100%; }
          main [style*="grid-template-columns"] {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 10px !important;
          }
          main [style*="padding: 24px 16px"] { padding: 16px 8px !important; }
          main input, main select, main textarea {
            width: 100% !important;
            min-width: 0 !important;
            font-size: 16px !important;
          }
          input, select, textarea { font-size: 16px !important; }
          img { max-width: 100%; }
          [role="dialog"] { width: calc(100vw - 24px) !important; max-width: 520px !important; max-height: 90vh !important; overflow-y: auto !important; }
        }
        @media (max-width: 380px) {
          header > div:last-child { grid-template-columns: 1fr 1fr; }
          main [style*="grid-template-columns"] { gap: 8px !important; }
        }
      `}</style>
      <header style={{
        position: "sticky", top: 0, zIndex: 50,
        background: "#1a1a2e", color: "#fff",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px", height: "64px",
        boxShadow: "0 2px 12px rgba(0,0,0,0.3)",
      }}>
        <div>
          <span style={{ fontSize: "22px", fontWeight: "800", letterSpacing: "2px", color: "#f5c842" }}>
            ZEDMARKET
          </span>
          <p style={{ fontSize: "11px", color: "#a0aec0", margin: 0, letterSpacing: "0.5px" }}>
            Buy &amp; Sell Everything in Zambia 🇿🇲
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {session && (
            <button
              onClick={() => { setShowMyAds(!showMyAds); setShowFavoritesOnly(false); setSellerView(null); setActiveCategory(null); setActiveLocation(""); }}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: showMyAds ? "#f5c842" : "transparent",
                color: showMyAds ? "#1a1a2e" : "#f5c842",
                border: "1.5px solid #f5c842", borderRadius: "8px",
                padding: "9px 14px", fontWeight: "700", fontSize: "13px", cursor: "pointer",
              }}
            >
              <LayoutDashboard size={14} /> My Ads
            </button>
          )}
          {session && (
            <button
              onClick={() => { setShowFavoritesOnly(!showFavoritesOnly); setShowMyAds(false); setSellerView(null); }}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: showFavoritesOnly ? "#f5c842" : "transparent",
                color: showFavoritesOnly ? "#1a1a2e" : "#f5c842",
                border: "1.5px solid #f5c842",
                borderRadius: "8px",
                padding: "9px 14px", fontWeight: "700",
                fontSize: "13px", cursor: "pointer",
              }}
            >
              <Heart size={14} fill={showFavoritesOnly ? "#1a1a2e" : "none"} />
              Favorites
            </button>
          )}

          <button
            onClick={openPostForm}
            style={{
              display: "flex", alignItems: "center", gap: "8px",
              background: "#f5c842", color: "#1a1a2e",
              border: "none", borderRadius: "8px",
              padding: "10px 18px", fontWeight: "700",
              fontSize: "14px", cursor: "pointer",
            }}
          >
            <Plus size={16} />
            Post Ad
          </button>

          {session ? (
            <button
              onClick={handleLogout}
              title={session.user.email}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: "transparent", color: "#a0aec0",
                border: "1.5px solid #3f3f5f", borderRadius: "8px",
                padding: "9px 12px", fontWeight: "600",
                fontSize: "13px", cursor: "pointer",
              }}
            >
              <LogOut size={14} />
              Sign Out
            </button>
          ) : (
            <button
              onClick={() => openAuth("login")}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: "transparent", color: "#fff",
                border: "1.5px solid #3f3f5f", borderRadius: "8px",
                padding: "9px 14px", fontWeight: "600",
                fontSize: "13px", cursor: "pointer",
              }}
            >
              <User size={14} />
              Sign In
            </button>
          )}
        </div>
      </header>

      <section style={{
        background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 60%, #0f3460 100%)",
        color: "#fff", textAlign: "center",
        padding: "64px 24px 80px",
      }}>
        <h1 style={{ fontSize: "clamp(28px, 5vw, 52px)", fontWeight: "900", margin: "0 0 12px" }}>
          Zambia&apos;s #1 <span style={{ color: "#f5c842" }}>Online Market</span>
        </h1>
        <p style={{ fontSize: "16px", color: "#a0c4ff", maxWidth: "520px", margin: "0 auto 32px" }}>
          Find great deals on electronics, farms, vehicles, fashion &amp; more — right here in ZM.
        </p>

        <div style={{
          maxWidth: "480px", margin: "0 auto",
          position: "relative",
        }}>
          <Search
            size={18}
            color="#94a3b8"
            style={{ position: "absolute", left: "16px", top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="text"
            placeholder="Search for anything…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{
              width: "100%", padding: "14px 16px 14px 44px",
              borderRadius: "10px", border: "none",
              fontSize: "15px", outline: "none",
              boxSizing: "border-box",
              fontFamily: "inherit",
              boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
            }}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              style={{
                position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)",
                background: "#e2e8f0", border: "none", borderRadius: "50%",
                width: "22px", height: "22px", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <X size={12} color="#475569" />
            </button>
          )}
        </div>
      </section>

      <main style={{ maxWidth: "900px", margin: "0 auto", padding: "48px 24px" }}>
        <datalist id="zambian-towns">
          {ZAMBIAN_TOWNS.map(town => <option key={town} value={town} />)}
        </datalist>
        <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#1a1a2e", marginBottom: "24px" }}>
          Browse by Category
        </h2>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}>
          {CATEGORIES.map(({ label, icon: Icon, color }) => {
            const isActive = activeCategory === label;
            return (
              <div
                key={label}
                onClick={() => setActiveCategory(isActive ? null : label)}
                style={{
                  background: isActive ? color + "18" : "#fff",
                  borderRadius: "12px",
                  padding: "24px 16px", textAlign: "center",
                  cursor: "pointer",
                  border: isActive ? `1.5px solid ${color}` : "1px solid #e2e8f0",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{
                  width: "48px", height: "48px", borderRadius: "12px",
                  background: color + "18", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  margin: "0 auto 12px",
                }}>
                  <Icon size={24} color={color} />
                </div>
                <span style={{ fontWeight: "600", fontSize: "14px", color: "#2d3748" }}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>

        {activeCategory && (
          <div style={{ marginBottom: "24px" }}>
            <button
              onClick={() => setActiveCategory(null)}
              style={{
                display: "inline-flex", alignItems: "center", gap: "6px",
                background: "#1a1a2e", color: "#f5c842",
                border: "none", borderRadius: "20px",
                padding: "6px 14px", fontSize: "13px",
                fontWeight: "600", cursor: "pointer",
              }}
            >
              {activeCategory} <X size={14} />
            </button>
          </div>
        )}

        {/* LOCATION FILTER */}
        {!showMyAds && !sellerView && (
          <div style={{ margin: "0 0 28px", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <label htmlFor="location-filter" style={{ color: "#334155", fontSize: "14px", fontWeight: "700" }}>
              📍 Find items in:
            </label>
            <select
              id="location-filter"
              value={activeLocation}
              onChange={e => setActiveLocation(e.target.value)}
              style={{ minWidth: "210px", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#fff", color: "#1a1a2e", fontSize: "14px" }}
            >
              <option value="">All Zambia</option>
              {Array.from(new Set([...ZAMBIAN_TOWNS, ...listings.map((l: any) => l.location).filter(Boolean)])).sort().map((town: string) => (
                <option key={town} value={town}>{town}</option>
              ))}
            </select>
            {activeLocation && (
              <button onClick={() => setActiveLocation("")} style={{ border: "none", background: "transparent", color: "#2563eb", cursor: "pointer", fontWeight: "700" }}>
                Clear location
              </button>
            )}
          </div>
        )}

        {/* LISTINGS SECTION */}
        {sellerView && (
          <div style={{ background: "#1a1a2e", color: "#fff", borderRadius: "12px", padding: "18px 20px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "#f5c842", color: "#1a1a2e", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Store size={22} />
            </div>
            <div style={{ flex: 1, minWidth: "160px" }}>
              <div style={{ fontSize: "18px", fontWeight: "800" }}>{sellerView.name}</div>
              <div style={{ fontSize: "12px", color: "#a0aec0" }}>{filteredListings.length} available {filteredListings.length === 1 ? "ad" : "ads"}</div>
            </div>
            <button onClick={() => setSellerView(null)} style={{ display: "flex", alignItems: "center", gap: "6px", background: "transparent", color: "#f5c842", border: "1.5px solid #f5c842", borderRadius: "8px", padding: "8px 12px", fontWeight: "700", fontSize: "13px", cursor: "pointer" }}>
              <ArrowLeft size={14} /> All ads
            </button>
          </div>
        )}
        <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#1a1a2e", marginBottom: "24px" }}>
          {sellerView
            ? `Ads by ${sellerView.name}`
            : showMyAds
            ? "Manage Your Advertisements"
            : showFavoritesOnly
            ? "Your Favorites"
            : searchTerm
            ? `Results for "${searchTerm}"`
            : activeCategory
            ? `${activeCategory} Listings`
            : activeLocation
            ? `Listings in ${activeLocation}`
            : "Latest Listings"}
        </h2>
        {filteredListings.length === 0 ? (
          <p style={{ color: "#94a3b8", textAlign: "center", padding: "40px" }}>
            {showMyAds
              ? "You haven't posted any advertisements yet. Select Post Ad to get started."
              : showFavoritesOnly
              ? "No favorites saved yet. Tap the heart on a listing to save it."
              : searchTerm
              ? `No listings match "${searchTerm}".`
              : activeCategory
              ? `No listings yet in ${activeCategory}. Be the first to post one!`
              : "No listings yet. Be the first to post an ad!"}
          </p>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: "16px",
          }}>
            {filteredListings.map((listing: any) => {
              const isFav = favoriteIds.includes(listing.id);
              return (
                <div key={listing.id} style={{
                  background: "#fff", borderRadius: "12px",
                  padding: "20px", border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                  position: "relative",
                }}>
                  {(listing.status || "available") === "sold" && (
                    <div style={{ position: "absolute", top: "14px", left: "14px", zIndex: 3, background: "#dc2626", color: "#fff", padding: "5px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "800", letterSpacing: "0.5px" }}>
                      SOLD
                    </div>
                  )}
                  <button
                    onClick={() => toggleFavorite(listing.id)}
                    style={{
                      position: "absolute", top: "14px", right: "14px",
                      background: "rgba(255,255,255,0.9)", border: "none",
                      borderRadius: "50%", width: "30px", height: "30px",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      cursor: "pointer", zIndex: 2,
                      boxShadow: "0 1px 4px rgba(0,0,0,0.15)",
                    }}
                  >
                    <Heart size={15} color={isFav ? "#e11d48" : "#94a3b8"} fill={isFav ? "#e11d48" : "none"} />
                  </button>

                  <div
                    onClick={() => openListing(listing)}
                    style={{
                      width: "100%", height: "120px", background: "#f1f5f9",
                      borderRadius: "8px", marginBottom: "12px",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      overflow: "hidden", cursor: "pointer", position: "relative",
                    }}
                  >
                    {getImages(listing).length > 0 ? (
                      <img
                        src={getImages(listing)[0]}
                        alt={listing.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <span style={{ fontSize: "40px" }}>🛍️</span>
                    )}
                    {getImages(listing).length > 1 && (
                      <span style={{ position: "absolute", bottom: "6px", right: "6px", background: "rgba(26,26,46,0.85)", color: "#f5c842", fontSize: "11px", fontWeight: "700", padding: "3px 8px", borderRadius: "10px" }}>
                        📷 {getImages(listing).length}
                      </span>
                    )}
                  </div>
                  <h3
                    onClick={() => openListing(listing)}
                    style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: "700", color: "#1a1a2e", cursor: "pointer" }}
                  >
                    {listing.title}
                  </h3>
                  {listing.location && (
                    <p style={{ margin: "0 0 9px", fontSize: "12px", color: "#64748b", fontWeight: "600" }}>
                      📍 {listing.location}
                    </p>
                  )}
                  {listing.seller_name && (
                    <p style={{ margin: "0 0 9px" }}>
                      <button
                        onClick={() => openSeller(listing)}
                        style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "transparent", border: "none", padding: 0, cursor: "pointer", color: "#2563eb", fontSize: "12px", fontWeight: "700", fontFamily: "inherit" }}
                      >
                        <Store size={12} /> {listing.seller_name}
                      </button>
                    </p>
                  )}
                  {listing.description && (
                    <p style={{
                      margin: "0 0 10px", fontSize: "13px", color: "#64748b",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      lineHeight: "1.4",
                    }}>
                      {listing.description}
                    </p>
                  )}
                  <p style={{ margin: "0 0 12px", fontSize: "16px", fontWeight: "800", color: "#f5c842",
                    background: "#1a1a2e", display: "inline-block", padding: "4px 10px", borderRadius: "6px" }}>
                    K {listing.price}
                  </p>

                  {listing.phone && (
                    <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
                      <a
                        href={`https://wa.me/${toWhatsAppNumber(listing.phone)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                          background: "#25D366", color: "#fff",
                          padding: "8px 10px", borderRadius: "8px",
                          fontSize: "12px", fontWeight: "700",
                          textDecoration: "none",
                        }}
                      >
                        <MessageCircle size={14} />
                        WhatsApp
                      </a>
                      <a
                        href={`tel:${listing.phone}`}
                        style={{
                          flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                          background: "#f1f5f9", color: "#1a1a2e",
                          padding: "8px 10px", borderRadius: "8px",
                          fontSize: "12px", fontWeight: "700",
                          textDecoration: "none",
                        }}
                      >
                        <Phone size={14} />
                        {listing.phone}
                      </a>
                    </div>
                  )}
                  {session && listing.user_id === session.user.id && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "7px", marginTop: "12px", paddingTop: "12px", borderTop: "1px solid #e2e8f0" }}>
                      <button onClick={() => openEditForm(listing)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px 9px", border: "1px solid #cbd5e1", borderRadius: "7px", background: "#fff", color: "#334155", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button onClick={() => handleDeleteListing(listing)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px 9px", border: "1px solid #fecaca", borderRadius: "7px", background: "#fff", color: "#dc2626", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                        <Trash2 size={13} /> Delete
                      </button>
                      {(listing.status || "available") === "sold" ? (
                        <button onClick={() => handleListingStatus(listing, "available")} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px 9px", border: "1px solid #bbf7d0", borderRadius: "7px", background: "#f0fdf4", color: "#15803d", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                          <RotateCcw size={13} /> Mark Available Again
                        </button>
                      ) : (
                        <button onClick={() => handleListingStatus(listing, "sold")} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px 9px", border: "1px solid #fde68a", borderRadius: "7px", background: "#fffbeb", color: "#92400e", cursor: "pointer", fontSize: "12px", fontWeight: "700" }}>
                          <CheckCircle size={13} /> Mark as Sold
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* AD DETAIL PAGE */}
      {viewingListing && (() => {
        const l = viewingListing;
        const imgs = getImages(l);
        const idx = Math.min(viewImageIndex, Math.max(imgs.length - 1, 0));
        const isSold = (l.status || "available") === "sold";
        const isFav = favoriteIds.includes(l.id);
        const arrowStyle: any = { position: "absolute", top: "50%", transform: "translateY(-50%)", width: "36px", height: "36px", borderRadius: "50%", border: "none", background: "rgba(26,26,46,0.75)", color: "#f5c842", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" };
        return (
          <div
            onClick={() => setViewingListing(null)}
            style={{ position: "fixed", inset: 0, zIndex: 105, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
          >
            <div
              role="dialog"
              onClick={e => e.stopPropagation()}
              style={{ background: "#fff", borderRadius: "16px", width: "100%", maxWidth: "560px", maxHeight: "92vh", overflowY: "auto", position: "relative", boxShadow: "0 24px 64px rgba(0,0,0,0.3)" }}
            >
              <button onClick={() => setViewingListing(null)} style={{ position: "absolute", top: "12px", right: "12px", zIndex: 5, border: "none", borderRadius: "50%", width: "34px", height: "34px", cursor: "pointer", background: "rgba(255,255,255,0.95)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 6px rgba(0,0,0,0.25)" }}>
                <X size={16} color="#1a1a2e" />
              </button>

              <div style={{ position: "relative", width: "100%", height: "300px", background: "#f1f5f9", borderRadius: "16px 16px 0 0", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {imgs.length > 0 ? (
                  <img src={imgs[idx]} alt={l.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <span style={{ fontSize: "64px" }}>🛍️</span>
                )}
                {isSold && (
                  <div style={{ position: "absolute", top: "14px", left: "14px", background: "#dc2626", color: "#fff", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: "800", letterSpacing: "0.5px" }}>SOLD</div>
                )}
                {imgs.length > 1 && (
                  <>
                    <button onClick={() => setViewImageIndex((idx - 1 + imgs.length) % imgs.length)} style={{ ...arrowStyle, left: "10px" }}><ChevronLeft size={20} /></button>
                    <button onClick={() => setViewImageIndex((idx + 1) % imgs.length)} style={{ ...arrowStyle, right: "10px" }}><ChevronRight size={20} /></button>
                    <span style={{ position: "absolute", bottom: "10px", right: "12px", background: "rgba(26,26,46,0.85)", color: "#f5c842", fontSize: "12px", fontWeight: "700", padding: "3px 10px", borderRadius: "10px" }}>{idx + 1} / {imgs.length}</span>
                  </>
                )}
              </div>

              {imgs.length > 1 && (
                <div style={{ display: "flex", gap: "8px", padding: "10px 20px 0", overflowX: "auto" }}>
                  {imgs.map((url: string, i: number) => (
                    <img
                      key={url + i}
                      src={url}
                      alt={`Photo ${i + 1}`}
                      onClick={() => setViewImageIndex(i)}
                      style={{ width: "58px", height: "58px", objectFit: "cover", borderRadius: "8px", cursor: "pointer", flexShrink: 0, border: i === idx ? "2.5px solid #f5c842" : "2.5px solid transparent", opacity: i === idx ? 1 : 0.7 }}
                    />
                  ))}
                </div>
              )}

              <div style={{ padding: "20px 24px 26px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                  <h2 style={{ margin: "0 0 10px", fontSize: "22px", fontWeight: "800", color: "#1a1a2e" }}>{l.title}</h2>
                  <button onClick={() => toggleFavorite(l.id)} style={{ flexShrink: 0, background: "#f1f5f9", border: "none", borderRadius: "50%", width: "36px", height: "36px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                    <Heart size={17} color={isFav ? "#e11d48" : "#94a3b8"} fill={isFav ? "#e11d48" : "none"} />
                  </button>
                </div>
                <p style={{ margin: "0 0 14px", fontSize: "20px", fontWeight: "800", color: "#f5c842", background: "#1a1a2e", display: "inline-block", padding: "5px 12px", borderRadius: "6px" }}>K {l.price}</p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px", fontSize: "13px", fontWeight: "600", color: "#64748b" }}>
                  {l.location && <span>📍 {l.location}</span>}
                  {l.category && <span>· {l.category}</span>}
                  <span>· {isSold ? "Sold" : "Available"}</span>
                  {l.created_at && <span>· Posted {new Date(l.created_at).toLocaleDateString()}</span>}
                </div>

                {l.description && (
                  <p style={{ margin: "0 0 18px", fontSize: "15px", color: "#334155", lineHeight: "1.55", whiteSpace: "pre-wrap" }}>{l.description}</p>
                )}

                {l.seller_name && (
                  <button onClick={() => openSeller(l)} style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", background: "#f9f5f0", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px 14px", cursor: "pointer", marginBottom: "16px", textAlign: "left", fontFamily: "inherit" }}>
                    <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#1a1a2e", color: "#f5c842", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Store size={17} /></span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: "block", fontSize: "11px", color: "#94a3b8", fontWeight: "700" }}>SOLD BY</span>
                      <span style={{ display: "block", fontSize: "15px", color: "#1a1a2e", fontWeight: "800" }}>{l.seller_name}</span>
                    </span>
                    <span style={{ fontSize: "12px", color: "#2563eb", fontWeight: "700" }}>View all ads</span>
                  </button>
                )}

                {l.phone && (
                  <div style={{ display: "flex", gap: "10px" }}>
                    <a href={`https://wa.me/${toWhatsAppNumber(l.phone)}`} target="_blank" rel="noopener noreferrer" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "7px", background: "#25D366", color: "#fff", padding: "12px", borderRadius: "10px", fontSize: "14px", fontWeight: "700", textDecoration: "none" }}>
                      <MessageCircle size={16} /> WhatsApp
                    </a>
                    <a href={`tel:${l.phone}`} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "7px", background: "#f1f5f9", color: "#1a1a2e", padding: "12px", borderRadius: "10px", fontSize: "14px", fontWeight: "700", textDecoration: "none" }}>
                      <Phone size={16} /> {l.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* EDIT ADVERTISEMENT MODAL */}
      {editingListing && (
        <div style={{ position: "fixed", inset: 0, zIndex: 110, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: "18px" }}>
          <div style={{ background: "#fff", borderRadius: "16px", width: "100%", maxWidth: "480px", padding: "26px", position: "relative", maxHeight: "92vh", overflowY: "auto", boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}>
            <button onClick={() => setEditingListing(null)} style={{ position: "absolute", top: "14px", right: "14px", border: "none", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", background: "#f1f5f9" }}><X size={16} /></button>
            <h2 style={{ margin: "0 0 20px", color: "#1a1a2e", fontSize: "21px" }}>Edit Advertisement</h2>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Item Name
              <input value={editTitle} onChange={e => setEditTitle(e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px" }} />
            </label>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Price (ZMW)
              <input type="number" min="0" value={editPrice} onChange={e => setEditPrice(e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px" }} />
            </label>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Phone Number
              <input type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px" }} />
            </label>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Town / City
              <input list="zambian-towns" value={editLocation} onChange={e => setEditLocation(e.target.value)} placeholder="e.g. Lusaka, Ndola, Kitwe" style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px" }} />
            </label>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Category
              <select value={editCategory} onChange={e => setEditCategory(e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px", background: "#fff" }}>
                <option value="">Select a category</option>
                {CATEGORIES.map(({ label }) => <option key={label} value={label}>{label}</option>)}
              </select>
            </label>
            <label style={{ display: "block", marginBottom: "13px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>Description
              <textarea rows={4} value={editDescription} onChange={e => setEditDescription(e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "6px", padding: "11px", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "15px", fontFamily: "inherit" }} />
            </label>
            <div style={{ marginBottom: "18px", fontSize: "13px", fontWeight: "700", color: "#475569" }}>
              Photos ({editExistingImages.length + editNewFiles.length}/{MAX_PHOTOS})
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
                {editExistingImages.map((url, i) => (
                  <div key={url + i} style={{ position: "relative", width: "78px", height: "78px" }}>
                    <img src={url} alt={`Photo ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px" }} />
                    <button type="button" onClick={() => setEditExistingImages(editExistingImages.filter((_, n) => n !== i))} style={{ position: "absolute", top: "-6px", right: "-6px", width: "22px", height: "22px", borderRadius: "50%", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={12} /></button>
                  </div>
                ))}
                {editNewPreviews.map((url, i) => (
                  <div key={url} style={{ position: "relative", width: "78px", height: "78px" }}>
                    <img src={url} alt={`New photo ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px", border: "2px solid #f5c842" }} />
                    <button type="button" onClick={() => { setEditNewFiles(editNewFiles.filter((_, n) => n !== i)); setEditNewPreviews(editNewPreviews.filter((_, n) => n !== i)); }} style={{ position: "absolute", top: "-6px", right: "-6px", width: "22px", height: "22px", borderRadius: "50%", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={12} /></button>
                  </div>
                ))}
                {editExistingImages.length + editNewFiles.length < MAX_PHOTOS && (
                  <label style={{ width: "78px", height: "78px", border: "1.5px dashed #cbd5e1", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#94a3b8", position: "relative" }}>
                    <ImagePlus size={22} />
                    <input type="file" accept="image/*" multiple onChange={handleEditFileChange} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%" }} />
                  </label>
                )}
              </div>
            </div>
            <button onClick={handleUpdateListing} disabled={editLoading} style={{ width: "100%", padding: "13px", border: "none", borderRadius: "9px", background: editLoading ? "#94a3b8" : "#1a1a2e", color: "#f5c842", fontWeight: "800", fontSize: "15px", cursor: editLoading ? "not-allowed" : "pointer" }}>
              {editLoading ? "Saving Changes…" : "Save Changes"}
            </button>
          </div>
        </div>
      )}

      {/* POST AD MODAL */}
      {showPostForm && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 100,
          background: "rgba(0,0,0,0.6)",
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: "24px",
        }}>
          <div style={{
            background: "#fff", borderRadius: "16px",
            width: "100%", maxWidth: "440px",
            padding: "32px", position: "relative",
            boxShadow: "0 24px 64px rgba(0,0,0,0.25)",
            maxHeight: "90vh", overflowY: "auto",
          }}>
            <button
              onClick={() => setShowPostForm(false)}
              style={{
                position: "absolute", top: "16px", right: "16px",
                background: "#f1f5f9", border: "none", borderRadius: "50%",
                width: "32px", height: "32px", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <X size={16} color="#64748b" />
            </button>
            <h2 style={{ margin: "0 0 24px", fontSize: "20px", fontWeight: "800", color: "#1a1a2e" }}>
              Post a New Ad
            </h2>
            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Item Name
              </span>
              <input
                type="text"
                placeholder="e.g. Samsung Galaxy A54"
                value={itemName}
                onChange={e => setItemName(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                }}
              />
            </label>
            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Price (ZMW)
              </span>
              <input
                type="number"
                placeholder="e.g. 2500"
                value={price}
                onChange={e => setPrice(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                }}
              />
            </label>

            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Phone Number (for WhatsApp &amp; calls)
              </span>
              <input
                type="tel"
                placeholder="e.g. 0971234567"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                }}
              />
            </label>

            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Town / City
              </span>
              <input
                type="text"
                list="zambian-towns"
                placeholder="e.g. Lusaka, Ndola, Kitwe"
                value={location}
                onChange={e => setLocation(e.target.value)}
                style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #e2e8f0", borderRadius: "8px", fontSize: "15px", outline: "none", boxSizing: "border-box" }}
              />
            </label>

            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Category
              </span>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                  background: "#fff", color: category ? "#1a1a2e" : "#94a3b8",
                }}
              >
                <option value="">Select a category</option>
                {CATEGORIES.map(({ label }) => (
                  <option key={label} value={label}>{label}</option>
                ))}
              </select>
            </label>

            <label style={{ display: "block", marginBottom: "16px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Description (optional)
              </span>
              <textarea
                placeholder="Mention condition, features, reason for selling, etc."
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={4}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                  fontFamily: "inherit", resize: "vertical",
                }}
              />
            </label>

            <div style={{ marginBottom: "28px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Photos (optional, up to {MAX_PHOTOS}) — the first one is the cover
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {previewUrls.map((url, i) => (
                  <div key={url} style={{ position: "relative", width: "78px", height: "78px" }}>
                    <img src={url} alt={`Preview ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px", border: i === 0 ? "2px solid #f5c842" : "none" }} />
                    <button type="button" onClick={() => removeNewPhoto(i)} style={{ position: "absolute", top: "-6px", right: "-6px", width: "22px", height: "22px", borderRadius: "50%", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={12} /></button>
                  </div>
                ))}
                {files.length < MAX_PHOTOS && (
                  <label style={{ width: "78px", height: "78px", border: "1.5px dashed #cbd5e1", borderRadius: "8px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", cursor: "pointer", color: "#94a3b8", position: "relative", fontSize: "11px" }}>
                    <ImagePlus size={22} />
                    Add
                    <input type="file" accept="image/*" multiple onChange={handleFileChange} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%", height: "100%" }} />
                  </label>
                )}
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                width: "100%", padding: "14px",
                background: loading ? "#94a3b8" : "#1a1a2e",
                color: "#f5c842", border: "none",
                borderRadius: "10px", fontSize: "15px",
                fontWeight: "700", cursor: loading ? "not-allowed" : "pointer",
              }}
            >
              {loading ? "Posting…" : "Submit Listing"}
            </button>
          </div>
        </div>
      )}

      {/* AUTH MODAL (Sign Up / Sign In) */}
      {showAuthModal && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 100,
          background: "rgba(0,0,0,0.6)",
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: "24px",
        }}>
          <div style={{
            background: "#fff", borderRadius: "16px",
            width: "100%", maxWidth: "400px",
            padding: "32px", position: "relative",
            boxShadow: "0 24px 64px rgba(0,0,0,0.25)",
            maxHeight: "90vh", overflowY: "auto",
          }}>
            <button
              onClick={() => setShowAuthModal(false)}
              style={{
                position: "absolute", top: "16px", right: "16px",
                background: "#f1f5f9", border: "none", borderRadius: "50%",
                width: "32px", height: "32px", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <X size={16} color="#64748b" />
            </button>

            <h2 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: "800", color: "#1a1a2e" }}>
              {authMode === "signup" ? "Create Your Account" : "Welcome Back"}
            </h2>
            <p style={{ margin: "0 0 24px", fontSize: "13px", color: "#64748b" }}>
              {authMode === "signup"
                ? "Join ZedMarket to post ads and save favorites."
                : "Sign in to continue."}
            </p>

            {authMode === "signup" && (
              <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
                <div
                  onClick={() => setAuthRole("customer")}
                  style={{
                    flex: 1, textAlign: "center", padding: "12px 8px",
                    borderRadius: "8px", cursor: "pointer",
                    border: authRole === "customer" ? "1.5px solid #1a1a2e" : "1.5px solid #e2e8f0",
                    background: authRole === "customer" ? "#1a1a2e08" : "#fff",
                    fontSize: "13px", fontWeight: "700", color: "#1a1a2e",
                  }}
                >
                  🛒 Customer
                </div>
                <div
                  onClick={() => setAuthRole("business_owner")}
                  style={{
                    flex: 1, textAlign: "center", padding: "12px 8px",
                    borderRadius: "8px", cursor: "pointer",
                    border: authRole === "business_owner" ? "1.5px solid #1a1a2e" : "1.5px solid #e2e8f0",
                    background: authRole === "business_owner" ? "#1a1a2e08" : "#fff",
                    fontSize: "13px", fontWeight: "700", color: "#1a1a2e",
                  }}
                >
                  🏪 Business Owner
                </div>
              </div>
            )}

            {authMode === "signup" && authRole === "business_owner" && (
              <label style={{ display: "block", marginBottom: "14px" }}>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                  Business Name
                </span>
                <input
                  type="text"
                  placeholder="e.g. Mazimba Electronics"
                  value={authBusinessName}
                  onChange={e => setAuthBusinessName(e.target.value)}
                  style={{
                    width: "100%", padding: "10px 14px",
                    border: "1.5px solid #e2e8f0", borderRadius: "8px",
                    fontSize: "15px", outline: "none", boxSizing: "border-box",
                  }}
                />
              </label>
            )}

            <label style={{ display: "block", marginBottom: "14px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Email
              </span>
              <input
                type="email"
                placeholder="you@example.com"
                value={authEmail}
                onChange={e => setAuthEmail(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                }}
              />
            </label>

            <label style={{ display: "block", marginBottom: "8px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Password
              </span>
              <input
                type="password"
                placeholder="At least 6 characters"
                value={authPassword}
                onChange={e => setAuthPassword(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px",
                  border: "1.5px solid #e2e8f0", borderRadius: "8px",
                  fontSize: "15px", outline: "none", boxSizing: "border-box",
                }}
              />
            </label>

            {authError && (
              <p style={{ color: "#dc2626", fontSize: "13px", margin: "8px 0 0" }}>
                {authError}
              </p>
            )}

            <button
              onClick={handleAuthSubmit}
              disabled={authLoading}
              style={{
                width: "100%", padding: "14px", marginTop: "20px",
                background: authLoading ? "#94a3b8" : "#1a1a2e",
                color: "#f5c842", border: "none",
                borderRadius: "10px", fontSize: "15px",
                fontWeight: "700", cursor: authLoading ? "not-allowed" : "pointer",
              }}
            >
              {authLoading ? "Please wait…" : authMode === "signup" ? "Create Account" : "Sign In"}
            </button>

            <p style={{ textAlign: "center", fontSize: "13px", color: "#64748b", marginTop: "16px" }}>
              {authMode === "signup" ? "Already have an account?" : "Don't have an account?"}{" "}
              <span
                onClick={() => {
                  setAuthMode(authMode === "signup" ? "login" : "signup");
                  setAuthError("");
                }}
                style={{ color: "#1a1a2e", fontWeight: "700", cursor: "pointer", textDecoration: "underline" }}
              >
                {authMode === "signup" ? "Sign In" : "Create one"}
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
