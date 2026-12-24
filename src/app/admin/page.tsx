"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Store,
  CreditCard,
  Bell,
  Home,
  User,
  BarChart2,
  Check,
  X,
  Download,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { MahavirLogo } from "@/components/MahavirLogo";
import { GoldButton } from "@/components/GoldButton";

interface OutletItem {
  id: string;
  name: string;
  cards: string[];
  round: number;
  used: number;
  lat?: number;
  lng?: number;
}

interface ClaimItem {
  id: string;
  outlet: string;
  outletName: string;
  name: string;
  phone: string;
  prize: string;
  code: string;
  claimed: number;
  redeemedAt?: number;
  visitCount: number;
}

interface TodayStats {
  scratched: number;
  used: number;
  notUsed: number;
  cameAgain: number;
  returningList: {
    id: string;
    name: string;
    phone: string;
    prize: string;
    code: string;
    outletName: string;
    redeemedAt: number | null;
  }[];
}

interface CustomerItem {
  phone: string;
  name: string;
  lastOutlet: string;
  visits: number;
  lastVisitAt: number;
}

interface AdminData {
  outlets: OutletItem[];
  claims: ClaimItem[];
  today: TodayStats;
  customers: CustomerItem[];
}

interface ReportDay {
  date: string;
  label: string;
  count: number;
}

interface RedeemMatch {
  id: string;
  code: string;
  prize: string;
  outletName: string;
  name: string;
  phone: string;
  claimed: number;
  redeemedAt: number | null;
  billNumber: string;
  billAmount: number | null;
}

type Mode = "manage" | "ops";
type ManageTab = "shops" | "cards" | "winners";
type OpsTab = "winners" | "home" | "people" | "reports" | "check";

function timeAgo(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

function formatDisplayDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function AdminContent() {
  const searchParams = useSearchParams();

  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("manager@example.com");
  const [publicOutlets, setPublicOutlets] = useState<{ id: string; name: string }[]>([]);
  const [loginShopId, setLoginShopId] = useState("all");
  const [authed, setAuthed] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const initialMode = (searchParams.get("mode") as Mode) || "ops";
  const initialTab = searchParams.get("tab") || "";
  const initialShop = searchParams.get("shop") || "";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [manageTab, setManageTab] = useState<ManageTab>(
    initialMode === "manage" && ["shops", "cards", "winners"].includes(initialTab)
      ? (initialTab as ManageTab)
      : "shops"
  );
  const [opsTab, setOpsTab] = useState<OpsTab>(
    initialMode === "ops" &&
      ["winners", "home", "people", "reports", "check"].includes(initialTab)
      ? (initialTab as OpsTab)
      : "winners"
  );

  const [data, setData] = useState<AdminData | null>(null);
  const [toast, setToast] = useState("");

  // Shops modal states
  const [showAddShop, setShowAddShop] = useState(false);
  const [newShopName, setNewShopName] = useState("");
  const [newShopLat, setNewShopLat] = useState("");
  const [newShopLng, setNewShopLng] = useState("");
  const [locOutlet, setLocOutlet] = useState<OutletItem | null>(null);
  const [editLat, setEditLat] = useState("");
  const [editLng, setEditLng] = useState("");
  const [qrOutlet, setQrOutlet] = useState<OutletItem | null>(null);

  // Winners filter & verify state
  const [winnersOutletFilter, setWinnersOutletFilter] = useState("all");
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Cards editor state
  const [selectedOutletId, setSelectedOutletId] = useState("");
  const [cardInputs, setCardInputs] = useState<string[]>([]);
  const [savingCards, setSavingCards] = useState(false);

  // Customers search
  const [customerQuery, setCustomerQuery] = useState("");

  // Reports state
  const todayIso = useMemo(
    () =>
      new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    []
  );
  const weekAgoIso = useMemo(() => {
    const d = new Date(todayIso + "T00:00:00");
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  }, [todayIso]);

  const [fromDate, setFromDate] = useState(weekAgoIso);
  const [toDate, setToDate] = useState(todayIso);
  const [reportDays, setReportDays] = useState<ReportDay[]>([]);

  // Check bill state
  const [checkQuery, setCheckQuery] = useState("");
  const [checkMatch, setCheckMatch] = useState<RedeemMatch | null>(null);
  const [billNumber, setBillNumber] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [markingUsed, setMarkingUsed] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const fetchAdmin = useCallback(
    async (passOverride?: string, emailOverride?: string) => {
      const p = passOverride ?? password;
      const em = emailOverride ?? identifier;
      const res = await fetch("/api/admin", {
        headers: { "x-pass": p, "x-email": em },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json);
      if (!selectedOutletId && json.outlets?.length > 0) {
        const first = json.outlets[0];
        setSelectedOutletId(first.id);
        setCardInputs(first.cards.length ? first.cards : ["10% off"]);
      }
      return json as AdminData;
    },
    [password, identifier, selectedOutletId]
  );

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!password) {
      setLoginError("Enter password");
      return;
    }
    setLoginError("");
    setLoggingIn(true);
    try {
      await fetchAdmin(password, identifier);
      sessionStorage.setItem("mv_admin_pass", password);
      sessionStorage.setItem("mv_admin_email", identifier);
      sessionStorage.setItem("mv_admin_shop", loginShopId);
      setWinnersOutletFilter(loginShopId);
      setMode("ops");
      setOpsTab("winners");
      setAuthed(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Wrong password");
    } finally {
      setLoggingIn(false);
    }
  };

  useEffect(() => {
    fetch("/api/outlets")
      .then((r) => r.json())
      .then((j) => {
        if (Array.isArray(j.outlets)) {
          setPublicOutlets(j.outlets);
          if (!initialShop && j.outlets.length === 1) {
            setLoginShopId(j.outlets[0].id);
          }
        }
      })
      .catch(() => {});

    const saved = sessionStorage.getItem("mv_admin_pass");
    const savedEmail = sessionStorage.getItem("mv_admin_email") || "manager@example.com";
    const savedShop = initialShop || sessionStorage.getItem("mv_admin_shop") || "all";
    setWinnersOutletFilter(savedShop);
    setLoginShopId(savedShop);
    setIdentifier(savedEmail);
    if (saved) {
      setPassword(saved);
      fetchAdmin(saved, savedEmail)
        .then(() => setAuthed(true))
        .catch(() => sessionStorage.removeItem("mv_admin_pass"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL query params for clean line-wise redirection across admin & operations
  useEffect(() => {
    if (!authed || typeof window === "undefined") return;
    const activeTab = mode === "ops" ? opsTab : manageTab;
    const params = new URLSearchParams();
    params.set("mode", mode);
    params.set("tab", activeTab);
    if (winnersOutletFilter && winnersOutletFilter !== "all") {
      params.set("shop", winnersOutletFilter);
    }
    window.history.replaceState(null, "", `/admin?${params.toString()}`);
  }, [authed, mode, opsTab, manageTab, winnersOutletFilter]);

  // Poll admin data every 8s when logged in
  useEffect(() => {
    if (!authed) return;
    const id = setInterval(() => {
      fetchAdmin().catch(() => {});
    }, 8000);
    return () => clearInterval(id);
  }, [authed, fetchAdmin]);

  // Fetch reports when on reports tab
  useEffect(() => {
    if (!authed || opsTab !== "reports") return;
    fetch(`/api/reports?from=${fromDate}&to=${toDate}`, {
      headers: { "x-pass": password },
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.days) setReportDays(j.days);
      })
      .catch(() => {});
  }, [authed, opsTab, fromDate, toDate, password]);

  // Lookup code/phone in Check bill
  const lookupCode = useCallback(
    async (q: string) => {
      const clean = q.trim();
      if (!clean) {
        setCheckMatch(null);
        return;
      }
      const res = await fetch(
        `/api/redeem?q=${encodeURIComponent(clean)}`,
        { headers: { "x-pass": password } }
      );
      const j = await res.json();
      setCheckMatch(j.match || null);
      if (j.match) {
        setBillNumber(j.match.billNumber || "");
        setBillAmount(
          j.match.billAmount ? String(j.match.billAmount) : ""
        );
      }
    },
    [password]
  );

  useEffect(() => {
    if (!authed || opsTab !== "check") return;
    const t = setTimeout(() => {
      lookupCode(checkQuery).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [authed, opsTab, checkQuery, lookupCode]);

  const captureCurrentCoords = (
    setLat: (v: string) => void,
    setLng: (v: string) => void
  ) => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      showToast("GPS needs HTTPS or localhost — paste lat & lng manually");
      return;
    }
    if (!navigator.geolocation) {
      showToast("Location not supported on this device");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        showToast("Location captured");
      },
      (err) => {
        if (err.code === 1) {
          showToast("Location blocked — allow permission or paste lat/lng");
        } else if (err.code === 3) {
          showToast("Location timed out — try again or paste lat/lng");
        } else {
          showToast("Location unavailable — paste lat/lng manually");
        }
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    );
  };

  const handleAddShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim()) return;
    try {
      const res = await fetch("/api/outlets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-pass": password,
        },
        body: JSON.stringify({
          name: newShopName.trim(),
          lat: newShopLat.trim(),
          lng: newShopLng.trim(),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setNewShopName("");
      setNewShopLat("");
      setNewShopLng("");
      setShowAddShop(false);
      await fetchAdmin();
      showToast("Shop added");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add shop");
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locOutlet) return;
    try {
      const res = await fetch(`/api/outlets/${locOutlet.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-pass": password,
        },
        body: JSON.stringify({ lat: editLat.trim(), lng: editLng.trim() }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setLocOutlet(null);
      await fetchAdmin();
      showToast("Shop location saved (200m check active)");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Invalid coordinates");
    }
  };

  const handleVerifyWinner = async (playId: string) => {
    setVerifyingId(playId);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-pass": password,
        },
        body: JSON.stringify({ playId }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      await fetchAdmin();
      showToast("Coupon verified");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to verify");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleSelectOutlet = (id: string) => {
    setSelectedOutletId(id);
    const found = data?.outlets.find((o) => o.id === id);
    setCardInputs(found?.cards.length ? [...found.cards] : ["10% off"]);
  };

  const handleCardCountChange = (val: string) => {
    const n = Math.max(1, Math.min(50, Number(val) || 1));
    setCardInputs((prev) =>
      Array.from({ length: n }, (_, i) => prev[i] || "")
    );
  };

  const handleSaveCards = async () => {
    if (!selectedOutletId) return;
    setSavingCards(true);
    try {
      const res = await fetch(`/api/outlets/${selectedOutletId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-pass": password,
        },
        body: JSON.stringify({ cards: cardInputs }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      await fetchAdmin();
      showToast("Cards saved — new round started");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fill every card");
    } finally {
      setSavingCards(false);
    }
  };

  const handleMarkAsUsed = async () => {
    if (!checkMatch) return;
    setMarkingUsed(true);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-pass": password,
        },
        body: JSON.stringify({
          playId: checkMatch.id,
          billNumber,
          billAmount: Number(billAmount || 0),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      await lookupCode(checkQuery);
      await fetchAdmin();
      showToast("Marked as used");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to mark used");
    } finally {
      setMarkingUsed(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!data) return;
    const rows = [
      ["Name", "Phone", "Outlet", "Prize", "Code", "Claimed At", "Bill No", "Amount"],
      ...data.claims.map((c) => [
        c.name,
        c.phone,
        c.outletName,
        c.prize,
        c.code,
        new Date(c.claimed).toLocaleString("en-IN"),
        "",
        "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mahavir-report-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCustomers = useMemo(() => {
    if (!data) return [];
    const q = customerQuery.trim().toLowerCase();
    if (!q) return data.customers;
    return data.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [data, customerQuery]);

  const maxBar = useMemo(
    () => Math.max(1, ...reportDays.map((d) => d.count)),
    [reportDays]
  );

  const activeShopName = useMemo(() => {
    if (winnersOutletFilter === "all") return "All shops";
    return (
      data?.outlets.find((o) => o.id === winnersOutletFilter)?.name ||
      publicOutlets.find((o) => o.id === winnersOutletFilter)?.name ||
      "Shop"
    );
  }, [winnersOutletFilter, data?.outlets, publicOutlets]);

  // PAGE 5: LOG IN
  if (!authed) {
    return (
      <main className="flex-1 flex flex-col items-center px-6 pt-16 pb-10">
        <MahavirLogo />

        <h1 className="mt-5 text-[32px] font-medium tracking-tight text-[#231712]">
          Log in
        </h1>

        <form
          onSubmit={handleLogin}
          className="w-full mt-7 flex flex-col gap-5"
        >
          <div>
            <label className="block text-[14px] font-medium text-[#786759] mb-2 pl-1">
              Shop
            </label>
            <select
              value={loginShopId}
              onChange={(e) => setLoginShopId(e.target.value)}
              className="w-full h-[54px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] capitalize shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
            >
              <option value="all">All shops</option>
              {publicOutlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[14px] font-medium text-[#786759] mb-2 pl-1">
              Phone or email
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="manager@example.com"
              className="w-full h-[54px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
            />
          </div>

          <div>
            <label className="block text-[14px] font-medium text-[#786759] mb-2 pl-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-[54px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
            />
          </div>

          {loginError && (
            <p className="text-[14px] font-medium text-[#BD1F13] text-center">
              {loginError}
            </p>
          )}

          <div className="mt-2">
            <GoldButton
              type="button"
              loading={loggingIn}
              onClick={() => handleLogin()}
            >
              Enter
            </GoldButton>
          </div>
        </form>
      </main>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-dvh pb-[90px]">
      {/* Top bar: logged-in shop badge + Manage/Operations switcher */}
      <div className="flex items-center justify-between px-5 pt-3 gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E6DCC8] px-3 py-1 text-[12px] font-medium text-[#231712]">
          <span className="w-2 h-2 rounded-full bg-[#389E0D]" />
          <span className="text-[#786759]">Outlet:</span>
          <span className="capitalize">{activeShopName}</span>
        </div>
        <div className="inline-flex rounded-full bg-[#EFE7D6] p-0.5 text-[12px] font-medium">
          <button
            type="button"
            onClick={() => setMode("ops")}
            className={`px-3 py-1 rounded-full transition cursor-pointer ${
              mode === "ops"
                ? "bg-white text-[#231712] shadow-sm"
                : "text-[#786759]"
            }`}
          >
            Operations
          </button>
          <button
            type="button"
            onClick={() => setMode("manage")}
            className={`px-3 py-1 rounded-full transition cursor-pointer ${
              mode === "manage"
                ? "bg-white text-[#231712] shadow-sm"
                : "text-[#786759]"
            }`}
          >
            Manage
          </button>
        </div>
      </div>

      <main className="flex-1 px-6 pt-3 pb-6">
        <div className="flex justify-center">
          <MahavirLogo compact />
        </div>

        <AnimatePresence mode="wait">
          {/* PAGE 6: SHOPS */}
          {mode === "manage" && manageTab === "shops" && data && (
            <motion.div
              key="shops"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Shops
              </h1>

              <div className="mt-5 flex flex-col gap-3.5">
                {data.outlets.map((o) => (
                  <div
                    key={o.id}
                    className="card-surface rounded-[20px] px-5 py-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <h2 className="text-[19px] font-medium text-[#231712] capitalize">
                        {o.name}
                      </h2>
                      <p className="text-[14px] text-[#786759]">
                        {o.cards.length > 0
                          ? `${o.used} of ${o.cards.length} used`
                          : "No cards yet"}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setLocOutlet(o);
                          setEditLat(o.lat !== undefined ? String(o.lat) : "");
                          setEditLng(o.lng !== undefined ? String(o.lng) : "");
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {typeof o.lat === "number" && typeof o.lng === "number"
                          ? "200m location set"
                          : "Set location"}
                      </button>
                    </div>
                    {o.cards.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setQrOutlet(o)}
                        className="text-[15px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                      >
                        QR code
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectOutlet(o.id);
                          setManageTab("cards");
                        }}
                        className="text-[15px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                      >
                        Set up
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {locOutlet && (
                <form
                  onSubmit={handleSaveLocation}
                  className="mt-5 card-surface rounded-[20px] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[15px] font-medium text-[#231712] capitalize">
                      {locOutlet.name} location (200m radius)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        captureCurrentCoords(setEditLat, setEditLng)
                      }
                      className="text-[13px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                    >
                      Use current location
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Latitude"
                      value={editLat}
                      onChange={(e) => setEditLat(e.target.value)}
                      className="w-full h-[44px] rounded-[12px] bg-[#FBF7EC] border border-[#E6DCC8] px-3 text-[14px] font-medium focus:outline-none focus:border-[#D7B054]"
                    />
                    <input
                      type="text"
                      placeholder="Longitude"
                      value={editLng}
                      onChange={(e) => setEditLng(e.target.value)}
                      className="w-full h-[44px] rounded-[12px] bg-[#FBF7EC] border border-[#E6DCC8] px-3 text-[14px] font-medium focus:outline-none focus:border-[#D7B054]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLocOutlet(null)}
                      className="flex-1 h-[44px] rounded-[22px] border border-[#E6DCC8] font-medium text-[#786759] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-[44px] rounded-[22px] gold-gradient font-medium text-[#231712] cursor-pointer"
                    >
                      Save location
                    </button>
                  </div>
                </form>
              )}

              {showAddShop ? (
                <form
                  onSubmit={handleAddShop}
                  className="mt-5 card-surface rounded-[20px] p-4 flex flex-col gap-3"
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder="Enter shop name (e.g. Navrangpura)"
                    value={newShopName}
                    onChange={(e) => setNewShopName(e.target.value)}
                    className="w-full h-[48px] rounded-[14px] bg-[#FBF7EC] border border-[#E6DCC8] px-4 text-[15px] font-medium focus:outline-none focus:border-[#D7B054]"
                  />
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[12px] text-[#786759]">
                      Shop GPS (for 200m check)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        captureCurrentCoords(setNewShopLat, setNewShopLng)
                      }
                      className="text-[12px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                    >
                      Use current location
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Latitude (e.g. 22.3072)"
                      value={newShopLat}
                      onChange={(e) => setNewShopLat(e.target.value)}
                      className="w-full h-[44px] rounded-[12px] bg-[#FBF7EC] border border-[#E6DCC8] px-3 text-[14px] font-medium focus:outline-none focus:border-[#D7B054]"
                    />
                    <input
                      type="text"
                      placeholder="Longitude (e.g. 73.1812)"
                      value={newShopLng}
                      onChange={(e) => setNewShopLng(e.target.value)}
                      className="w-full h-[44px] rounded-[12px] bg-[#FBF7EC] border border-[#E6DCC8] px-3 text-[14px] font-medium focus:outline-none focus:border-[#D7B054]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddShop(false)}
                      className="flex-1 h-[46px] rounded-[23px] border border-[#E6DCC8] font-medium text-[#786759] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 h-[46px] rounded-[23px] gold-gradient font-medium text-[#231712] cursor-pointer"
                    >
                      Save shop
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-6">
                  <GoldButton onClick={() => setShowAddShop(true)}>
                    Add shop
                  </GoldButton>
                </div>
              )}
            </motion.div>
          )}

          {/* PAGE 7: CARDS */}
          {mode === "manage" && manageTab === "cards" && data && (
            <motion.div
              key="cards"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Cards
              </h1>

              <div className="mt-5 grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    Shop
                  </label>
                  <select
                    value={selectedOutletId}
                    onChange={(e) => handleSelectOutlet(e.target.value)}
                    className="w-full h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-3.5 text-[16px] font-medium text-[#231712] capitalize focus:outline-none focus:border-[#D7B054]"
                  >
                    {data.outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    Cards
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={cardInputs.length}
                    onChange={(e) => handleCardCountChange(e.target.value)}
                    className="w-full h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] focus:outline-none focus:border-[#D7B054]"
                  />
                </div>
              </div>

              <div className="mt-4 card-surface rounded-[22px] px-5 py-2 divide-y divide-[#EFE7D6]">
                {cardInputs.map((val, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 py-3.5"
                  >
                    <span className="w-6 text-[17px] font-medium text-[#8D6818]">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={val}
                      placeholder="e.g. 10% off"
                      onChange={(e) => {
                        const next = [...cardInputs];
                        next[idx] = e.target.value;
                        setCardInputs(next);
                      }}
                      className="flex-1 bg-transparent text-[16px] font-medium text-[#231712] placeholder:text-[#B9AD9E] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <GoldButton onClick={handleSaveCards} loading={savingCards}>
                  Save
                </GoldButton>
              </div>
            </motion.div>
          )}

          {/* PAGE 8: NEW WINNERS & VERIFY (DEFAULT IN OPERATIONS, ALSO IN MANAGE) */}
          {((mode === "ops" && opsTab === "winners") ||
            (mode === "manage" && manageTab === "winners")) &&
            data && (
            <motion.div
              key="winners"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                New winners
              </h1>

              <div className="mt-4">
                <select
                  value={winnersOutletFilter}
                  onChange={(e) => setWinnersOutletFilter(e.target.value)}
                  className="w-full h-[46px] rounded-[14px] bg-white border border-[#E6DCC8] px-3.5 text-[15px] font-medium text-[#231712] capitalize focus:outline-none focus:border-[#D7B054]"
                >
                  <option value="all">All shops</option>
                  {data.outlets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 card-surface rounded-[22px] px-5 py-1 divide-y divide-[#EFE7D6]">
                {data.claims.filter(
                  (c) =>
                    winnersOutletFilter === "all" ||
                    c.outlet === winnersOutletFilter
                ).length === 0 ? (
                  <p className="py-8 text-center text-[15px] text-[#786759]">
                    No winners yet
                  </p>
                ) : (
                  data.claims
                    .filter(
                      (c) =>
                        winnersOutletFilter === "all" ||
                        c.outlet === winnersOutletFilter
                    )
                    .slice(0, 30)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="py-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[16px] font-medium text-[#231712] truncate">
                            {c.name}
                          </p>
                          <p className="text-[13px] text-[#786759]">
                            {formatPhoneDisplay(c.phone)} ·{" "}
                            <span className="capitalize">{c.outletName}</span>
                          </p>
                          <p className="text-[13px] font-medium text-[#8D6818] mt-0.5">
                            {c.prize} · Code {c.code} · {timeAgo(c.claimed)}
                          </p>
                        </div>
                        {c.redeemedAt ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFE7D6] text-[#786759] text-[13px] font-medium">
                            <Check className="w-3.5 h-3.5" />
                            Verified
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={verifyingId === c.id}
                            onClick={() => handleVerifyWinner(c.id)}
                            className="shrink-0 px-4 py-2 rounded-full gold-gradient text-[#231712] text-[13px] font-medium cursor-pointer disabled:opacity-60"
                          >
                            {verifyingId === c.id ? "..." : "Verify"}
                          </button>
                        )}
                      </div>
                    ))
                )}
              </div>
            </motion.div>
          )}

          {/* PAGE 9: TODAY (HOME) */}
          {mode === "ops" && opsTab === "home" && data && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Today
              </h1>

              <div className="mt-5 grid grid-cols-2 gap-3.5">
                <div className="card-surface rounded-[20px] p-5">
                  <div className="text-[34px] font-medium text-[#231712] leading-none">
                    {data.today.scratched}
                  </div>
                  <div className="mt-2 text-[14px] text-[#786759]">
                    Cards scratched
                  </div>
                </div>
                <div className="card-surface rounded-[20px] p-5">
                  <div className="text-[34px] font-medium text-[#231712] leading-none">
                    {data.today.used}
                  </div>
                  <div className="mt-2 text-[14px] text-[#786759]">
                    Offers used
                  </div>
                </div>
                <div className="card-surface rounded-[20px] p-5">
                  <div className="text-[34px] font-medium text-[#231712] leading-none">
                    {data.today.notUsed}
                  </div>
                  <div className="mt-2 text-[14px] text-[#786759]">
                    Not used
                  </div>
                </div>
                <div className="card-surface rounded-[20px] p-5">
                  <div className="text-[34px] font-medium text-[#231712] leading-none">
                    {data.today.cameAgain}
                  </div>
                  <div className="mt-2 text-[14px] text-[#786759]">
                    Came again
                  </div>
                </div>
              </div>

              <div className="mt-4 card-surface rounded-[22px] px-5 py-1 divide-y divide-[#EFE7D6]">
                {data.today.returningList.length === 0 ? (
                  <p className="py-6 text-center text-[14px] text-[#786759]">
                    No returning customers today yet
                  </p>
                ) : (
                  data.today.returningList.map((item) => (
                    <div
                      key={item.id}
                      className="py-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-[16px] font-medium text-[#231712]">
                          {item.name}
                        </p>
                        <p className="text-[14px] text-[#786759]">
                          Came again, {item.prize}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckQuery(item.code);
                          setOpsTab("check");
                        }}
                        className="text-[14px] font-medium text-[#8D6818] hover:underline cursor-pointer"
                      >
                        Check
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* PAGE 10: CUSTOMERS (PEOPLE) */}
          {mode === "ops" && opsTab === "people" && data && (
            <motion.div
              key="people"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Customers
              </h1>

              <div className="mt-5">
                <label className="block text-[14px] font-medium text-[#786759] mb-1.5 pl-1">
                  Search
                </label>
                <input
                  type="text"
                  placeholder="Name or phone"
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                  className="w-full h-[52px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] placeholder:text-[#9A8B7C] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
                />
              </div>

              <div className="mt-4 card-surface rounded-[22px] px-5 py-1 divide-y divide-[#EFE7D6]">
                {filteredCustomers.length === 0 ? (
                  <p className="py-8 text-center text-[15px] text-[#786759]">
                    No customers found
                  </p>
                ) : (
                  filteredCustomers.map((c) => (
                    <div
                      key={c.phone}
                      className="py-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-[16px] font-medium text-[#231712]">
                          {c.name}
                        </p>
                        <p className="text-[14px] text-[#786759] capitalize">
                          {formatPhoneDisplay(c.phone)}, {c.lastOutlet}
                        </p>
                      </div>
                      <span className="text-[14px] font-medium text-[#8D6818] whitespace-nowrap">
                        {c.visits} {c.visits === 1 ? "visit" : "visits"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* PAGE 11: REPORTS */}
          {mode === "ops" && opsTab === "reports" && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Reports
              </h1>

              <div className="mt-5 grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    From
                  </label>
                  <div className="relative h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-3.5 flex items-center">
                    <span className="text-[15px] font-medium text-[#231712]">
                      {formatDisplayDate(fromDate)}
                    </span>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                    To
                  </label>
                  <div className="relative h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-3.5 flex items-center">
                    <span className="text-[15px] font-medium text-[#231712]">
                      {formatDisplayDate(toDate)}
                    </span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 card-surface rounded-[22px] p-5">
                <h2 className="text-[18px] font-medium text-[#231712]">
                  Cards each day
                </h2>

                <div className="mt-6 h-[190px] flex items-end justify-between gap-2.5 px-1">
                  {reportDays.map((d, i) => {
                    const pct = Math.max(
                      12,
                      Math.round((d.count / maxBar) * 100)
                    );
                    return (
                      <div
                        key={d.date}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-2"
                        title={`${d.date}: ${d.count}`}
                      >
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pct}%` }}
                          transition={{
                            duration: 0.45,
                            delay: i * 0.05,
                            ease: "easeOut",
                          }}
                          className="w-full max-w-[30px] gold-bar rounded-[8px]"
                        />
                        <span className="text-[13px] font-medium text-[#786759]">
                          {d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6">
                <GoldButton onClick={handleDownloadCsv}>Download</GoldButton>
              </div>
            </motion.div>
          )}

          {/* PAGE 12: CHECK BILL */}
          {mode === "ops" && opsTab === "check" && (
            <motion.div
              key="check"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-4"
            >
              <h1 className="text-[30px] font-medium tracking-tight text-center text-[#231712]">
                Check bill
              </h1>

              <div className="mt-5">
                <label className="block text-[14px] font-medium text-[#786759] mb-1.5 pl-1">
                  Code or phone
                </label>
                <input
                  type="text"
                  placeholder="MH4 7K2"
                  value={checkQuery}
                  onChange={(e) => setCheckQuery(e.target.value)}
                  className="w-full h-[52px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[17px] font-medium text-[#231712] placeholder:text-[#B9AD9E] shadow-[0_2px_10px_rgba(72,50,28,0.03)] focus:outline-none focus:border-[#D7B054]"
                />
              </div>

              {checkMatch ? (
                <>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 card-surface rounded-[22px] p-5"
                  >
                    <h2 className="text-[20px] font-medium text-[#231712]">
                      {checkMatch.name}
                    </h2>
                    <p className="mt-1 text-[15px] text-[#786759] capitalize">
                      {checkMatch.prize} at {checkMatch.outletName}
                    </p>
                    <p className="mt-2 text-[14px] font-medium text-[#8D6818]">
                      {checkMatch.redeemedAt
                        ? `Used (${new Date(checkMatch.redeemedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })})`
                        : "Not used"}
                    </p>
                  </motion.div>

                  <div className="mt-4 grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                        Bill number
                      </label>
                      <input
                        type="text"
                        placeholder="INV-1042"
                        value={billNumber}
                        onChange={(e) => setBillNumber(e.target.value)}
                        className="w-full h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-4 text-[16px] font-medium text-[#231712] focus:outline-none focus:border-[#D7B054]"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#786759] mb-1.5 pl-1">
                        Amount
                      </label>
                      <div className="flex items-center h-[50px] rounded-[16px] bg-white border border-[#E6DCC8] px-4">
                        <span className="text-[16px] font-medium text-[#231712] mr-1">
                          ₹
                        </span>
                        <input
                          type="number"
                          placeholder="480"
                          value={billAmount}
                          onChange={(e) => setBillAmount(e.target.value)}
                          className="w-full bg-transparent text-[16px] font-medium text-[#231712] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6">
                    <GoldButton
                      onClick={handleMarkAsUsed}
                      loading={markingUsed}
                      disabled={!!checkMatch.redeemedAt}
                    >
                      {checkMatch.redeemedAt ? "Already used" : "Mark as used"}
                    </GoldButton>
                  </div>
                </>
              ) : (
                checkQuery.trim().length > 0 && (
                  <div className="mt-4 card-surface rounded-[22px] p-5 text-center text-[15px] text-[#786759]">
                    No reward found for &ldquo;{checkQuery}&rdquo;
                  </div>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* QR Code Modal */}
      <AnimatePresence>
        {qrOutlet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center px-6"
            onClick={() => setQrOutlet(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] bg-white rounded-[26px] p-6 text-center shadow-2xl"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[20px] font-medium text-[#231712] capitalize">
                  {qrOutlet.name} QR
                </h3>
                <button
                  type="button"
                  onClick={() => setQrOutlet(null)}
                  className="p-1.5 rounded-full hover:bg-[#FBF7EC] cursor-pointer"
                >
                  <X className="w-5 h-5 text-[#786759]" />
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/qr/${qrOutlet.id}.png`}
                alt={`${qrOutlet.name} QR`}
                className="w-56 h-56 mx-auto rounded-[16px] border border-[#EAE1D0]"
              />
              <div className="mt-5 flex flex-col gap-2.5">
                <a
                  href={`/qr/${qrOutlet.id}.png`}
                  download={`${qrOutlet.name}-qr.png`}
                  className="w-full h-[48px] rounded-[24px] gold-gradient text-[#231712] font-medium text-[15px] flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download QR
                </a>
                <a
                  href={`/scan?o=${encodeURIComponent(qrOutlet.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full h-[46px] rounded-[23px] border border-[#E6DCC8] text-[#231712] font-medium text-[14px] flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" /> Open Scan Page
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#231712] text-white text-[14px] font-medium px-5 py-2.5 rounded-full shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Tab Bar matching Mockups */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white/95 backdrop-blur-md border-t border-[#EAE1D0] px-4 py-2.5 z-40">
        {mode === "manage" ? (
          <div className="grid grid-cols-3">
            {[
              { id: "shops" as const, label: "Shops", icon: Store },
              { id: "cards" as const, label: "Cards", icon: CreditCard },
              { id: "winners" as const, label: "Winners", icon: Bell },
            ].map((t) => {
              const Icon = t.icon;
              const active = manageTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setManageTab(t.id)}
                  className={`flex flex-col items-center gap-1 py-1 cursor-pointer transition ${
                    active ? "text-[#8D6818]" : "text-[#786759]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
                  <span
                    className={`text-[12px] ${
                      active ? "font-medium" : "font-medium"
                    }`}
                  >
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-5">
            {[
              { id: "winners" as const, label: "Verify", icon: Bell },
              { id: "home" as const, label: "Home", icon: Home },
              { id: "people" as const, label: "People", icon: User },
              { id: "reports" as const, label: "Reports", icon: BarChart2 },
              { id: "check" as const, label: "Check", icon: Check },
            ].map((t) => {
              const Icon = t.icon;
              const active = opsTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOpsTab(t.id)}
                  className={`flex flex-col items-center gap-1 py-1 cursor-pointer transition ${
                    active ? "text-[#8D6818]" : "text-[#786759]"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
                  <span
                    className={`text-[12px] ${
                      active ? "font-medium" : "font-medium"
                    }`}
                  >
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center min-h-dvh">
          <div className="w-8 h-8 border-[3px] border-[#D7B054]/30 border-t-[#D7B054] rounded-full animate-spin" />
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
