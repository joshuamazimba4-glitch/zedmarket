"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  X,
  Smartphone,
  Tractor,
  Briefcase,
  Shirt,
  Car,
  ClipboardList,
  ImagePlus,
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

export default function Home() {
  const [showPostForm, setShowPostForm] = useState(false);
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listings, setListings] = useState([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const fetchListings = async () => {
    const { data } = await supabase
      .from("listings")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setListings(data);
  };

  useEffect(() => {
    fetchListings();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
    }
  };

  const handleSubmit = async () => {
    if (!itemName.trim() || !price.trim()) {
      alert("Please fill in both fields.");
      return;
    }
    setLoading(true);

    let imageUrl: string | null = null;

    if (file) {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("listing-images")
        .upload(fileName, file);

      if (uploadError) {
        setLoading(false);
        alert("Error uploading image: " + uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("listing-images")
        .getPublicUrl(fileName);

      imageUrl = publicUrlData.publicUrl;
    }

    const { error } = await supabase
      .from("listings")
      .insert([{
        title: itemName,
        price: parseFloat(price),
        image_url: imageUrl,
        category: category || null,
        description: description || null,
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
      setFile(null);
      setPreviewUrl(null);
      setShowPostForm(false);
      fetchListings();
    }
  };

  const filteredListings = activeCategory
    ? listings.filter((l: any) => l.category === activeCategory)
    : listings;

  return (
    <div style={{ fontFamily: "Georgia, serif", minHeight: "100vh", background: "#f9f5f0" }}>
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
        <button
          onClick={() => setShowPostForm(true)}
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
      </header>

      <section style={{
        background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 60%, #0f3460 100%)",
        color: "#fff", textAlign: "center",
        padding: "64px 24px 80px",
      }}>
        <h1 style={{ fontSize: "clamp(28px, 5vw, 52px)", fontWeight: "900", margin: "0 0 12px" }}>
          Zambia&apos;s #1 <span style={{ color: "#f5c842" }}>Online Market</span>
        </h1>
        <p style={{ fontSize: "16px", color: "#a0c4ff", maxWidth: "520px", margin: "0 auto" }}>
          Find great deals on electronics, farms, vehicles, fashion &amp; more — right here in ZM.
        </p>
      </section>

      <main style={{ maxWidth: "900px", margin: "0 auto", padding: "48px 24px" }}>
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

        {/* LISTINGS SECTION */}
        <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#1a1a2e", marginBottom: "24px" }}>
          {activeCategory ? `${activeCategory} Listings` : "Latest Listings"}
        </h2>
        {filteredListings.length === 0 ? (
          <p style={{ color: "#94a3b8", textAlign: "center", padding: "40px" }}>
            {activeCategory
              ? `No listings yet in ${activeCategory}. Be the first to post one!`
              : "No listings yet. Be the first to post an ad!"}
          </p>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: "16px",
          }}>
            {filteredListings.map((listing: any) => (
              <div key={listing.id} style={{
                background: "#fff", borderRadius: "12px",
                padding: "20px", border: "1px solid #e2e8f0",
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}>
                <div style={{
                  width: "100%", height: "120px", background: "#f1f5f9",
                  borderRadius: "8px", marginBottom: "12px",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  overflow: "hidden",
                }}>
                  {listing.image_url ? (
                    <img
                      src={listing.image_url}
                      alt={listing.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <span style={{ fontSize: "40px" }}>🛍️</span>
                  )}
                </div>
                <h3 style={{ margin: "0 0 6px", fontSize: "15px", fontWeight: "700", color: "#1a1a2e" }}>
                  {listing.title}
                </h3>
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
                <p style={{ margin: 0, fontSize: "16px", fontWeight: "800", color: "#f5c842",
                  background: "#1a1a2e", display: "inline-block", padding: "4px 10px", borderRadius: "6px" }}>
                  K {listing.price}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>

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

            <label style={{ display: "block", marginBottom: "28px" }}>
              <span style={{ fontSize: "13px", fontWeight: "600", color: "#475569", display: "block", marginBottom: "6px" }}>
                Photo (optional)
              </span>
              <div style={{
                border: "1.5px dashed #cbd5e1", borderRadius: "8px",
                padding: previewUrl ? "0" : "20px",
                textAlign: "center", cursor: "pointer",
                position: "relative", overflow: "hidden",
              }}>
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    style={{ width: "100%", height: "160px", objectFit: "cover", display: "block" }}
                  />
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", color: "#94a3b8" }}>
                    <ImagePlus size={24} />
                    <span style={{ fontSize: "13px" }}>Click to select an image</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{
                    position: "absolute", top: 0, left: 0,
                    width: "100%", height: "100%",
                    opacity: 0, cursor: "pointer",
                  }}
                />
              </div>
            </label>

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
    </div>
  );
}