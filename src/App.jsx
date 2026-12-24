import {operatingStore} from './operatingStores.js';
import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { createKymonApi, loadKymonRole } from "./website/kymon.js";
import { supabase } from "./supabaseAuth.js";
import WebsiteApp from "./website/WebsiteApp.jsx";
import AuditApp, { AccessManager } from "./audit/AuditApp.jsx";
import { loadMyAccess } from "./audit/api.js";
import { BackupPanel, CompactOverview, ModuleSwitcher } from "./audit/Workspace.jsx";
import {
  loadFeedbacks, saveFeedback, deleteFeedback,
  loadAllowedEmails, saveAllowedEmail, deleteAllowedEmail,
  loadStores, addStore, toggleStoreActive,
  loadAuditLog,
  signInWithGoogle, signOut, getSession, onAuthChange, checkEmailAccess, writeLog,
} from "./supabase.js";

/* ═══════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════ */
const REGIONS = [
  {
    id: "cantho", name: "Cần Thơ", color: "#3b82f6",
    stores: [
      { id: "mauthan", name: "Mậu Thân" },
      { id: "nvcnd1", name: "NVC ND (138Z6)" },
      { id: "d32", name: "Đ.3/2" },
      { id: "cmt8", name: "CMT8" },
      { id: "xvnt", name: "XVNT" },
      { id: "nvcnd2", name: "NVC ND (263AA)" },
      { id: "nvl", name: "NVL" },
      { id: "phamhung", name: "Phạm Hùng" },
      { id: "thotnot", name: "Thốt Nốt" },
      { id: "omon", name: "Ô Môn" },
      { id: "ngabay", name: "Ngã Bảy" },
      { id: "socttrang", name: "Sóc Trăng" },
      { id: "codo", name: "Cờ Đỏ" },
      { id: "phongdien", name: "Phong Điền" },
      { id: "vithanh", name: "Vị Thanh" },
      { id: "caitac", name: "Cái Tắc" },
      { id: "nga5", name: "Ngã 5" },
    ],
  },
  {
    id: "angiang", name: "An Giang / Kiên Giang", color: "#10b981",
    stores: [
      { id: "thd1328", name: "THĐ (1328)" },
      { id: "phamculuong", name: "Phạm Cự Lượng" },
      { id: "thanhthai", name: "Thành Thái" },
      { id: "thd2243", name: "THĐ (2243)" },
      { id: "phuahoa", name: "Phú Hoà" },
      { id: "tanchau", name: "Tân Châu" },
      { id: "anchau", name: "An Châu" },
      { id: "rachgia1", name: "Rạch Giá 1" },
      { id: "rachgia2", name: "Rạch Giá 2" },
      { id: "minhluong", name: "Minh Lương" },
      { id: "giongrieng", name: "Giồng Riềng" },
      { id: "anbien", name: "An Biên" },
      { id: "chomoi", name: "Chợ Mới" },
      { id: "chaudoc", name: "Châu Đốc" },
      { id: "caidau", name: "Cái Dầu" },
      { id: "candang", name: "Cần Đăng" },
      { id: "myluong", name: "Mỹ Luông" },
    ],
  },
  {
    id: "vinhlong", name: "Vĩnh Long / Bến Tre / Trà Vinh", color: "#8b5cf6",
    stores: [
      { id: "binhminh", name: "Bình Minh" },
      { id: "binhtan", name: "Bình Tân" },
      { id: "tpvl", name: "TP Vĩnh Long" },
      { id: "bentre", name: "Bến Tre" },
      { id: "longho", name: "Long Hồ" },
      { id: "tambinh", name: "Tam Bình" },
      { id: "traon", name: "Trà Ôn" },
      { id: "travinh", name: "Trà Vinh" },
      { id: "tieucantv", name: "Tiểu Cần" },
      { id: "batri", name: "Ba Tri" },
      { id: "canglong", name: "Càng Long" },
      { id: "cauke", name: "Cầu Kè" },
    ],
  },
  {
    id: "dongthap", name: "Đồng Tháp / Tiền Giang", color: "#f59e0b",
    stores: [
      { id: "tranphusd", name: "Trần Phú - SĐ" },
      { id: "sadec2", name: "Sa Đéc 2" },
      { id: "caolanh1", name: "Cao Lãnh 1" },
      { id: "mytho1", name: "Mỹ Tho 1" },
      { id: "mytho2", name: "Mỹ Tho 2" },
      { id: "caolanh2", name: "Cao Lãnh 2" },
      { id: "thapmoi", name: "Tháp Mười" },
      { id: "thanhbinh", name: "Thanh Bình" },
      { id: "mylong", name: "Mỹ Long" },
      { id: "caitauha", name: "Cái Tàu Hạ" },
      { id: "tanhiepdt", name: "Tân Hiệp (ĐT)" },
      { id: "laivung", name: "Lai Vung" },
      { id: "lapvo", name: "Lấp Vò" },
      { id: "mytho3", name: "Mỹ Thọ" },
    ],
  },
  {
    id: "camau", name: "Cà Mau / Bạc Liêu", color: "#ef4444",
    stores: [
      { id: "giarai", name: "Giá Rai" },
      { id: "baclieu", name: "Bạc Liêu" },
      { id: "phuoclong", name: "Phước Long" },
      { id: "tpcamau", name: "TP Cà Mau" },
    ],
  },
  {
    id: "tayninh", name: "Long An / Tây Ninh", color: "#ec4899",
    stores: [
      { id: "tanan", name: "Tân An" },
      { id: "duchoa", name: "Đức Hoà" },
      { id: "canduoc", name: "Cần Đước" },
      { id: "duchoa2", name: "Đức Hoà 2" },
    ],
  },
  {
    id: "mientrung", name: "Miền Trung", color: "#06b6d4",
    stores: [
      { id: "dinhtienhoang", name: "Đinh Tiên Hoàng (Huế)" },
    ],
  },
];

const ERROR_TYPES = [
  "Sai/thiếu topping",
  "Sai món/thiếu món",
  "Thiếu dụng cụ ăn uống",
  "Sai ghi chú về để đá",
  "Chất lượng sản phẩm",
  "Vật thể lạ trong sản phẩm",
  "Tính tiền nhầm",
  "Tư vấn sai",
  "Thái độ/chất lượng phục vụ",
  "Sai định lượng",
];

// Loại lỗi nghiêm trọng — 1 lỗi/tuần là đã cảnh báo đỏ ngay
const CRITICAL_TYPES = [
  "Chất lượng sản phẩm",
  "Vật thể lạ trong sản phẩm",
  "Thái độ/chất lượng phục vụ",
];

// Flatten stores map
for (const region of REGIONS) region.stores=region.stores.filter(operatingStore);
const STORE_MAP = {};
const ALL_STORES = [];
REGIONS.forEach(r => {
  r.stores.forEach(s => {
    STORE_MAP[s.id] = { ...s, regionId: r.id, regionName: r.name, regionColor: r.color };
    ALL_STORES.push({ ...s, regionId: r.id, regionName: r.name, regionColor: r.color });
  });
});

// Enrich store từ DB với thông tin region
function enrichStore(s) {
  if (!s) return s;
  const reg = REGIONS.find(r => r.id === s.region_id) || { name: s.region_id, color: "#38bdf8" };
  return { ...s, regionName: reg.name, regionColor: reg.color };
}

/* ═══════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════ */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function vnTodayISO() {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }));
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}

function fmtDate(d) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

// Get ISO week start (Monday) for a date string
function getWeekStart(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(d.setDate(diff));
  return mon.getFullYear() + "-" + String(mon.getMonth() + 1).padStart(2, "0") + "-" + String(mon.getDate()).padStart(2, "0");
}

function getWeekEnd(weekStart) {
  const d = new Date(weekStart + "T00:00:00");
  d.setDate(d.getDate() + 6);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function weekLabel(weekStart) {
  const end = getWeekEnd(weekStart);
  return `${fmtDate(weekStart)} – ${fmtDate(end)}`;
}

// Alert thresholds
const ALERT_RED = 3;    // ≥3 lỗi/tuần → đỏ
const ALERT_YELLOW = 2; // 2 lỗi/tuần → vàng
const SUPER_ADMIN = "dangnhan.mrt@gmail.com"; // Quyền cao nhất — không ai xóa được

function alertLevel(count) {
  if (count >= ALERT_RED) return "red";
  if (count >= ALERT_YELLOW) return "yellow";
  return "green";
}

/* ═══════════════════════════════════════════════════
   STYLES
   ═══════════════════════════════════════════════════ */
const S = {
  app: {
    fontFamily: "'Lexend', sans-serif",
    minHeight: "100vh",
    background: "linear-gradient(160deg,#080e1a 0%,#0d1625 60%,#091320 100%)",
    color: "#dde6f0",
  },
  header: {
    background: "rgba(13,22,37,0.95)",
    backdropFilter: "blur(16px)",
    borderBottom: "1px solid rgba(255,255,255,0.07)",
    padding: "0 16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    minHeight: 60,
    position: "sticky",
    top: 0,
    zIndex: 50,
    gap: 8,
  },
  logo: {
    fontSize: 18, fontWeight: 700,
    background: "linear-gradient(135deg,#38bdf8,#818cf8)",
    WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
    letterSpacing: "-0.3px",
  },
  nav: { display: "flex", gap: 4, flexWrap: "wrap" },
  tabBtn: (active) => ({
    padding: "6px 16px",
    borderRadius: 8,
    border: "none",
    fontSize: 13,
    fontWeight: active ? 600 : 400,
    cursor: "pointer",
    fontFamily: "'Lexend',sans-serif",
    transition: "all 0.15s",
    background: active ? "rgba(56,189,248,0.15)" : "transparent",
    color: active ? "#38bdf8" : "#7a8fa5",
    borderBottom: active ? "2px solid #38bdf8" : "2px solid transparent",
  }),
  content: { maxWidth: 1400, margin: "0 auto", padding: "24px 20px" },
  card: {
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: 14,
    padding: "20px 24px",
    marginBottom: 20,
  },
  cardTitle: { fontSize: 15, fontWeight: 600, color: "#e0e7ef", marginBottom: 16, display: "flex", alignItems: "center", gap: 8 },
  inp: {
    width: "100%", padding: "9px 13px",
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 8, color: "#e0e7ef", fontSize: 13,
    outline: "none", boxSizing: "border-box",
    fontFamily: "'Lexend',sans-serif",
  },
  sel: {
    width: "100%", padding: "9px 13px",
    background: "#0f1c2e",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 8, color: "#e0e7ef", fontSize: 13,
    outline: "none", boxSizing: "border-box",
    fontFamily: "'Lexend',sans-serif",
    cursor: "pointer",
  },
  lbl: { fontSize: 11, fontWeight: 600, color: "#7a8fa5", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 5, display: "block" },
  btnPrimary: {
    padding: "9px 20px",
    background: "linear-gradient(135deg,#38bdf8,#6366f1)",
    border: "none", borderRadius: 8, color: "#fff",
    fontSize: 13, fontWeight: 600, cursor: "pointer",
    fontFamily: "'Lexend',sans-serif",
  },
  btnDanger: {
    padding: "6px 12px",
    background: "rgba(239,68,68,0.15)", color: "#f87171",
    border: "1px solid rgba(239,68,68,0.2)", borderRadius: 6,
    fontSize: 12, cursor: "pointer", fontFamily: "'Lexend',sans-serif",
  },
  btnGhost: {
    padding: "6px 12px",
    background: "rgba(255,255,255,0.05)", color: "#94a3b8",
    border: "1px solid rgba(255,255,255,0.09)", borderRadius: 6,
    fontSize: 12, cursor: "pointer", fontFamily: "'Lexend',sans-serif",
  },
};

/* ═══════════════════════════════════════════════════
   BADGE
   ═══════════════════════════════════════════════════ */
function AlertBadge({ count }) {
  const level = alertLevel(count);
  const cfg = {
    red: { bg: "rgba(239,68,68,0.18)", color: "#f87171", border: "rgba(239,68,68,0.35)", icon: "🔴" },
    yellow: { bg: "rgba(234,179,8,0.15)", color: "#facc15", border: "rgba(234,179,8,0.3)", icon: "🟡" },
    green: { bg: "rgba(34,197,94,0.1)", color: "#4ade80", border: "rgba(34,197,94,0.25)", icon: "🟢" },
  }[level];

  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 10px", borderRadius: 12,
      background: cfg.bg, color: cfg.color,
      border: `1px solid ${cfg.border}`,
      fontSize: 12, fontWeight: 700,
    }}>
      {cfg.icon} {count}
    </span>
  );
}

/* ═══════════════════════════════════════════════════
   LOGIN SCREEN
   ═══════════════════════════════════════════════════ */
function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function handleLogin() {
    setLoading(true); setErr("");
    const { error } = await signInWithGoogle();
    if (error) { setErr("Đăng nhập thất bại: " + (error.message || error)); setLoading(false); }
  }

  return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <div style={{
        background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 20, padding: "48px 40px", textAlign: "center",
        maxWidth: 380, width: "90%", boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
      }}>
        <div style={{ fontSize: 52, marginBottom: 8 }}>📋</div>
        <h1 style={{
          fontSize: 22, fontWeight: 700, margin: "8px 0 4px",
          background: "linear-gradient(135deg,#38bdf8,#818cf8)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>SanThai Feedback</h1>
        <p style={{ fontSize: 13, color: "#7a8fa5", marginBottom: 28 }}>
          Hệ thống quản lý phản hồi khách hàng
        </p>
        <button onClick={handleLogin} disabled={loading} style={{
          ...S.btnPrimary, width: "100%", padding: "13px",
          fontSize: 14, opacity: loading ? 0.7 : 1,
        }}>
          {loading ? "Đang chuyển hướng..." : "🔑 Đăng nhập bằng Google"}
        </button>
        {err && <div style={{ color: "#f87171", fontSize: 12, marginTop: 12 }}>{err}</div>}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   ACCESS DENIED SCREEN
   ═══════════════════════════════════════════════════ */
function AccessDenied({ user, authError, onSignOut }) {
  async function hardReset() {
    if (await onSignOut()) window.location.replace(window.location.origin);
  }
  async function switchAccount() {
    if (await onSignOut()) await signInWithGoogle();
  }

  return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <div style={{
        background: "rgba(255,255,255,0.03)", border: "1px solid rgba(239,68,68,0.2)",
        borderRadius: 20, padding: "40px", textAlign: "center", maxWidth: 420,
      }}>
        <div style={{ fontSize: 48 }}>🚫</div>
        <h2 style={{ color: "#f87171", marginBottom: 8 }}>Không có quyền truy cập</h2>
        <p style={{ color: "#7a8fa5", fontSize: 13, marginBottom: 24 }}>
          Email <strong style={{ color: "#dde6f0" }}>{user?.email}</strong> chưa được cấp quyền.<br />
          Vui lòng liên hệ Admin.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={hardReset}
            style={{ ...S.btnGhost, padding: "10px 20px", fontSize: 13 }}>
            🚪 Đăng xuất
          </button>
          <button onClick={switchAccount}
            style={{ ...S.btnPrimary, padding: "10px 20px", fontSize: 13 }}>
            🔄 Đổi tài khoản Google
          </button>
        </div>
        {authError && (
          <div style={{ color: "#f87171", fontSize: 11, marginTop: 14, padding: "8px 12px",
            background: "rgba(239,68,68,0.08)", borderRadius: 8, textAlign: "left" }}>
            Lỗi: {authError}
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   DASHBOARD TAB
   ═══════════════════════════════════════════════════ */
function Dashboard({ feedbacks, stores }) {
  const todayWeekStart = getWeekStart(vnTodayISO());
  const [selectedWeek, setSelectedWeek] = useState(todayWeekStart);
  const [chartWeeks, setChartWeeks] = useState(6);

  // Tạo danh sách tuần có data để chọn (12 tuần gần nhất)
  const availableWeeks = useMemo(() => {
    const weeks = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(todayWeekStart + "T00:00:00");
      d.setDate(d.getDate() - i * 7);
      const ws = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      weeks.push(ws);
    }
    return weeks;
  }, [todayWeekStart]);

  const dynamicStoreMap = useMemo(() => {
    const m = {};
    stores.forEach(s => { m[s.id] = enrichStore(s); });
    return m;
  }, [stores]);

  // Stats cho tuần đang chọn
  const stats = useMemo(() => {
    const selWeek = feedbacks.filter(f => getWeekStart(f.date) === selectedWeek);
    // Tuần trước tuần đang chọn
    const d = new Date(selectedWeek + "T00:00:00");
    d.setDate(d.getDate() - 7);
    const prevWs = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const prevWeek = feedbacks.filter(f => getWeekStart(f.date) === prevWs);

    const storeCounts = {};
    selWeek.forEach(f => { storeCounts[f.storeId] = (storeCounts[f.storeId] || 0) + 1; });
    const redStores = Object.entries(storeCounts).filter(([, c]) => c >= ALERT_RED).map(([id, c]) => ({ store: dynamicStoreMap[id], count: c }));
    const yellowStores = Object.entries(storeCounts).filter(([, c]) => c === ALERT_YELLOW).map(([id, c]) => ({ store: dynamicStoreMap[id], count: c }));

    const errCounts = {};
    selWeek.forEach(f => { errCounts[f.errorType] = (errCounts[f.errorType] || 0) + 1; });
    const topErrors = Object.entries(errCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const criticalAlerts = [];
    selWeek.forEach(f => {
      if (CRITICAL_TYPES.includes(f.errorType)) {
        const store = dynamicStoreMap[f.storeId];
        criticalAlerts.push({ store, errorType: f.errorType, date: f.date, id: f.id });
      }
    });

    return { selWeek, prevWeek, redStores, yellowStores, storeCounts, topErrors, criticalAlerts };
  }, [feedbacks, selectedWeek, dynamicStoreMap]);

  // Dữ liệu biểu đồ xu hướng theo số tuần được chọn
  const chartData = useMemo(() => {
    const result = [];
    for (let i = chartWeeks - 1; i >= 0; i--) {
      const d = new Date(todayWeekStart + "T00:00:00");
      d.setDate(d.getDate() - i * 7);
      const ws = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      const wFbs = feedbacks.filter(f => getWeekStart(f.date) === ws);
      const critical = wFbs.filter(f => CRITICAL_TYPES.includes(f.errorType)).length;
      const label = "T" + (d.getDate()) + "/" + (d.getMonth() + 1);
      result.push({ ws, label, total: wFbs.length, critical });
    }
    return result;
  }, [feedbacks, chartWeeks, todayWeekStart]);

  const chartMax = useMemo(() => Math.max(...chartData.map(d => d.total), 1), [chartData]);

  const StatCard = ({ icon, label, value, sub, color }) => (
    <div style={{ ...S.card, flex: 1, minWidth: 140 }}>
      <div style={{ fontSize: 24, marginBottom: 6 }}>{icon}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: color || "#e0e7ef" }}>{value}</div>
      <div style={{ fontSize: 13, color: "#7a8fa5", fontWeight: 500 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: "#556677", marginTop: 3 }}>{sub}</div>}
    </div>
  );

  const isCurrentWeek = selectedWeek === todayWeekStart;

  return (
    <div>
      {/* Header + bộ chọn tuần */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#e0e7ef", marginBottom: 2 }}>📊 Tổng quan</div>
          <div style={{ fontSize: 13, color: "#7a8fa5" }}>{weekLabel(selectedWeek)}{isCurrentWeek ? " (tuần hiện tại)" : ""}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => {
              const idx = availableWeeks.indexOf(selectedWeek);
              if (idx < availableWeeks.length - 1) setSelectedWeek(availableWeeks[idx + 1]);
            }}
            disabled={availableWeeks.indexOf(selectedWeek) >= availableWeeks.length - 1}
            style={{ ...S.btnGhost, padding: "5px 10px", fontSize: 16, opacity: availableWeeks.indexOf(selectedWeek) >= availableWeeks.length - 1 ? 0.3 : 1 }}
          >‹</button>
          <select
            value={selectedWeek}
            onChange={e => setSelectedWeek(e.target.value)}
            style={{ ...S.sel, fontSize: 13, minWidth: 180 }}
          >
            {availableWeeks.map(ws => (
              <option key={ws} value={ws}>
                {weekLabel(ws)}{ws === todayWeekStart ? " (hiện tại)" : ""}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              const idx = availableWeeks.indexOf(selectedWeek);
              if (idx > 0) setSelectedWeek(availableWeeks[idx - 1]);
            }}
            disabled={availableWeeks.indexOf(selectedWeek) <= 0}
            style={{ ...S.btnGhost, padding: "5px 10px", fontSize: 16, opacity: availableWeeks.indexOf(selectedWeek) <= 0 ? 0.3 : 1 }}
          >›</button>
          {!isCurrentWeek && (
            <button onClick={() => setSelectedWeek(todayWeekStart)} style={{ ...S.btnPrimary, fontSize: 12, padding: "5px 12px" }}>
              Tuần này
            </button>
          )}
        </div>
      </div>

      {/* CRITICAL ALERT BANNER */}
      {stats.criticalAlerts.length > 0 && (
        <div style={{
          background: "rgba(239,68,68,0.08)",
          border: "2px solid rgba(239,68,68,0.4)",
          borderRadius: 14, padding: "16px 20px", marginBottom: 16,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 22 }}>💀</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#f87171" }}>
                CẢNH BÁO NGHIÊM TRỌNG — {stats.criticalAlerts.length} lỗi{isCurrentWeek ? " tuần này" : " tuần " + weekLabel(selectedWeek)}
              </div>
              <div style={{ fontSize: 12, color: "#fca5a5" }}>Chất lượng SP · Vật thể lạ · Thái độ phục vụ</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {stats.criticalAlerts.map((a, i) => (
              <div key={a.id || i} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                background: "rgba(239,68,68,0.08)", borderRadius: 8, padding: "8px 12px",
                flexWrap: "wrap", gap: 6,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span>💀</span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: "#fde8e8" }}>{a.store?.name || a.store?.id}</span>
                  <span style={{ fontSize: 11, color: "#7a8fa5" }}>{a.store?.regionName}</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 6, background: "rgba(239,68,68,0.2)", color: "#fca5a5" }}>{a.errorType}</span>
                  <span style={{ fontSize: 11, color: "#7a8fa5" }}>{fmtDate(a.date)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 16 }}>
        <StatCard icon="📝" label="Tổng feedback" value={stats.selWeek.length}
          sub={`Tuần trước: ${stats.prevWeek.length}${stats.prevWeek.length > 0 ? (stats.selWeek.length > stats.prevWeek.length ? " ▲" : stats.selWeek.length < stats.prevWeek.length ? " ▼" : " =") : ""}`} />
        <StatCard icon="💀" label="Lỗi nghiêm trọng" value={stats.criticalAlerts.length}
          color={stats.criticalAlerts.length > 0 ? "#f87171" : "#4ade80"} sub="≥1 là cảnh báo" />
        <StatCard icon="🔴" label="CH cảnh báo đỏ" value={stats.redStores.length}
          color={stats.redStores.length > 0 ? "#f87171" : "#4ade80"} sub="≥3 lỗi/tuần" />
        <StatCard icon="🟡" label="CH cảnh báo vàng" value={stats.yellowStores.length}
          color={stats.yellowStores.length > 0 ? "#facc15" : "#4ade80"} sub="2 lỗi/tuần" />
      </div>

      {/* Biểu đồ xu hướng */}
      <div style={{ ...S.card, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
          <div style={S.cardTitle}>📈 Xu hướng lỗi theo tuần</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[4, 6, 8, 12].map(n => (
              <button key={n} onClick={() => setChartWeeks(n)} style={{
                padding: "3px 10px", borderRadius: 6, fontSize: 12, cursor: "pointer",
                border: "none", fontFamily: "inherit",
                background: chartWeeks === n ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.05)",
                color: chartWeeks === n ? "#38bdf8" : "#7a8fa5",
              }}>{n} tuần</button>
            ))}
          </div>
        </div>

        {/* Chart bars */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 140, padding: "0 4px" }}>
          {chartData.map((d, i) => {
            const isSelected = d.ws === selectedWeek;
            const totalH = chartMax > 0 ? Math.round((d.total / chartMax) * 120) : 0;
            const critH = d.total > 0 ? Math.round((d.critical / d.total) * totalH) : 0;
            return (
              <div
                key={d.ws}
                onClick={() => setSelectedWeek(d.ws)}
                title={`${weekLabel(d.ws)}: ${d.total} lỗi (${d.critical} nghiêm trọng)`}
                style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", gap: 4 }}
              >
                {d.total > 0 && (
                  <div style={{ fontSize: 10, color: isSelected ? "#38bdf8" : "#556677", fontWeight: isSelected ? 700 : 400 }}>{d.total}</div>
                )}
                <div style={{ width: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: 120 }}>
                  <div style={{ width: "100%", borderRadius: "3px 3px 0 0", overflow: "hidden", minHeight: d.total > 0 ? 4 : 0 }}>
                    {/* Critical part (red, top) */}
                    {critH > 0 && <div style={{ height: critH, background: "#ef4444", width: "100%" }} />}
                    {/* Normal part (blue, bottom) */}
                    {(totalH - critH) > 0 && <div style={{
                      height: totalH - critH, width: "100%",
                      background: isSelected ? "#38bdf8" : "rgba(56,189,248,0.4)",
                    }} />}
                    {d.total === 0 && <div style={{ height: 2, background: "rgba(255,255,255,0.06)", width: "100%" }} />}
                  </div>
                </div>
                <div style={{
                  fontSize: 9, color: isSelected ? "#38bdf8" : "#3a4d60",
                  fontWeight: isSelected ? 700 : 400, textAlign: "center", lineHeight: 1.2,
                  borderTop: isSelected ? "2px solid #38bdf8" : "2px solid transparent",
                  paddingTop: 2, width: "100%",
                }}>{d.label}</div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div style={{ display: "flex", gap: 16, marginTop: 10, fontSize: 11, color: "#556677" }}>
          <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "rgba(56,189,248,0.5)", marginRight: 4, verticalAlign: "middle" }} />Lỗi thông thường</span>
          <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "#ef4444", marginRight: 4, verticalAlign: "middle" }} />Lỗi nghiêm trọng</span>
          <span style={{ color: "#38bdf8" }}>• Click cột để xem chi tiết tuần đó</span>
        </div>
      </div>

      {/* 2 cột: red alert + top errors */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <div style={S.card}>
          <div style={S.cardTitle}>🚨 Cửa hàng cảnh báo đỏ</div>
          {stats.redStores.length === 0 ? (
            <div style={{ color: "#4ade80", fontSize: 13 }}>✅ Không có cửa hàng nào bị cảnh báo đỏ</div>
          ) : (
            stats.redStores.sort((a, b) => b.count - a.count).map(({ store, count }) => (
              <div key={store?.id} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "10px 14px", marginBottom: 8,
                background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)",
                borderRadius: 10, borderLeft: "4px solid #ef4444",
              }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{store?.name || store?.id}</div>
                  <div style={{ fontSize: 11, color: "#7a8fa5" }}>{store?.regionName}</div>
                </div>
                <AlertBadge count={count} />
              </div>
            ))
          )}
        </div>

        <div style={S.card}>
          <div style={S.cardTitle}>📋 Lỗi phổ biến nhất</div>
          {stats.topErrors.length === 0 ? (
            <div style={{ color: "#7a8fa5", fontSize: 13 }}>Chưa có dữ liệu</div>
          ) : (
            stats.topErrors.map(([type, count], i) => {
              const max = stats.topErrors[0][1];
              const isCritical = CRITICAL_TYPES.includes(type);
              return (
                <div key={type} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4, alignItems: "center" }}>
                    <span style={{ color: isCritical ? "#fca5a5" : "#c0ccd8", display: "flex", alignItems: "center", gap: 4 }}>
                      {isCritical && <span>💀</span>}{i + 1}. {type}
                    </span>
                    <span style={{ fontWeight: 700, color: isCritical ? "#f87171" : "#38bdf8" }}>{count}</span>
                  </div>
                  <div style={{ height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${(count / max) * 100}%`, background: isCritical ? "linear-gradient(90deg,#ef4444,#dc2626)" : "linear-gradient(90deg,#38bdf8,#6366f1)", borderRadius: 4 }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {stats.yellowStores.length > 0 && (
        <div style={{ ...S.card, marginTop: 16 }}>
          <div style={S.cardTitle}>⚠️ Cửa hàng cảnh báo vàng</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {stats.yellowStores.map(({ store, count }) => (
              <div key={store?.id} style={{
                padding: "8px 14px",
                background: "rgba(234,179,8,0.1)", border: "1px solid rgba(234,179,8,0.25)",
                borderRadius: 8, display: "flex", alignItems: "center", gap: 8,
              }}>
                <span style={{ fontSize: 13, color: "#fde68a" }}>{store?.name}</span>
                <AlertBadge count={count} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bảng chi tiết cửa hàng mắc lỗi trong tuần */}
      <StoreErrorList feedbacks={stats.selWeek} storeMap={dynamicStoreMap} weekLabel={weekLabel(selectedWeek)} />
    </div>
  );
}

/* ───────────────────────────────────────────────────
   STORE ERROR LIST — collapsible per store
   ─────────────────────────────────────────────────── */
function StoreErrorList({ feedbacks, storeMap, weekLabel }) {
  const [openStore, setOpenStore] = useState(null);

  const byStore = useMemo(() => {
    const map = {};
    feedbacks.forEach(f => {
      if (!map[f.storeId]) map[f.storeId] = { fbs: [] };
      map[f.storeId].fbs.push(f);
    });
    return Object.entries(map)
      .map(([id, { fbs }]) => ({
        id,
        store: storeMap[id] || { name: id, regionName: "", regionColor: "#38bdf8" },
        fbs: fbs.sort((a, b) => b.date.localeCompare(a.date)),
        count: fbs.length,
        hasCritical: fbs.some(f => CRITICAL_TYPES.includes(f.errorType)),
      }))
      .sort((a, b) => b.count - a.count);
  }, [feedbacks, storeMap]);

  if (byStore.length === 0) return null;

  return (
    <div style={{ ...S.card, marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
        <div style={S.cardTitle}>🏪 Danh sách cửa hàng mắc lỗi — {weekLabel}</div>
        <div style={{ fontSize: 12, color: "#556677" }}>{byStore.length} cửa hàng · {feedbacks.length} lỗi</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {byStore.map(({ id, store, fbs, count, hasCritical }) => {
          const isOpen = openStore === id;
          const alertLvl = alertLevel(count);
          const borderColor = hasCritical ? "#ef4444" : alertLvl === "red" ? "#ef4444" : alertLvl === "yellow" ? "#eab308" : "#38bdf8";
          return (
            <div key={id} style={{
              border: `1px solid ${hasCritical ? "rgba(239,68,68,0.3)" : "rgba(255,255,255,0.07)"}`,
              borderRadius: 10, overflow: "hidden",
              borderLeft: `4px solid ${borderColor}`,
            }}>
              {/* Header — click to toggle */}
              <div
                onClick={() => setOpenStore(isOpen ? null : id)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "10px 14px", cursor: "pointer",
                  background: isOpen ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.02)",
                  userSelect: "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  {hasCritical && <span style={{ fontSize: 14 }}>💀</span>}
                  <div>
                    <span style={{ fontWeight: 600, fontSize: 14, color: "#dde6f0" }}>{store.name}</span>
                    {store.regionName && (
                      <span style={{
                        marginLeft: 8, fontSize: 11, padding: "1px 7px", borderRadius: 8,
                        background: `${store.regionColor || "#38bdf8"}20`,
                        color: store.regionColor || "#38bdf8",
                      }}>{store.regionName}</span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <AlertBadge count={count} />
                  <span style={{ fontSize: 12, color: "#556677", transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}>▼</span>
                </div>
              </div>

              {/* Detail rows */}
              {isOpen && (
                <div style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                  {fbs.map((f, i) => {
                    const isCrit = CRITICAL_TYPES.includes(f.errorType);
                    return (
                      <div key={f.id || i} style={{
                        display: "grid",
                        gridTemplateColumns: "1fr auto auto",
                        gap: 8, alignItems: "center",
                        padding: "9px 14px 9px 20px",
                        borderBottom: i < fbs.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                        background: isCrit ? "rgba(239,68,68,0.04)" : "transparent",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {isCrit && <span style={{ fontSize: 12 }}>💀</span>}
                          <span style={{ fontSize: 13, color: isCrit ? "#fca5a5" : "#c0ccd8" }}>{f.errorType}</span>
                          {f.note && <span style={{ fontSize: 11, color: "#556677" }}>— {f.note}</span>}
                        </div>
                        <span style={{ fontSize: 11, color: "#556677", whiteSpace: "nowrap" }}>📅 {fmtDate(f.date)}</span>
                        <span style={{ fontSize: 11, color: "#3a4d60", whiteSpace: "nowrap" }}>👤 {f.submittedBy?.split("@")[0]}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   TIMELINE TAB — Matrix hàng=CH, cột=tuần
   ═══════════════════════════════════════════════════ */
function Timeline({ feedbacks, stores }) {
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [numWeeks, setNumWeeks] = useState(6);

  const weeks = useMemo(() => {
    const todayStart = getWeekStart(vnTodayISO());
    const result = [];
    for (let i = numWeeks - 1; i >= 0; i--) {
      const d = new Date(todayStart + "T00:00:00");
      d.setDate(d.getDate() - i * 7);
      const ws = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      result.push(ws);
    }
    return result;
  }, [numWeeks]);

  // Build count matrix: storeId -> weekStart -> count
  const matrix = useMemo(() => {
    const m = {};
    feedbacks.forEach(f => {
      if (!m[f.storeId]) m[f.storeId] = {};
      const ws = getWeekStart(f.date);
      m[f.storeId][ws] = (m[f.storeId][ws] || 0) + 1;
    });
    return m;
  }, [feedbacks]);

  // Nếu stores từ DB chưa load → dùng REGIONS hardcode làm fallback
  const useDbStores = stores.length > 0;
  const activeStores = useDbStores ? stores.filter(s => s.active !== false) : ALL_STORES;
  const dynRegions = useDbStores
    ? REGIONS.map(r => ({ ...r, stores: activeStores.filter(s => s.region_id === r.id) })).filter(r => r.stores.length > 0)
    : REGIONS;
  const displayRegions = selectedRegion === "all" ? dynRegions : dynRegions.filter(r => r.id === selectedRegion);

  const cellStyle = (count) => {
    const level = alertLevel(count);
    return {
      red: { bg: "rgba(239,68,68,0.25)", color: "#f87171", border: "rgba(239,68,68,0.4)", fw: 700 },
      yellow: { bg: "rgba(234,179,8,0.18)", color: "#facc15", border: "rgba(234,179,8,0.3)", fw: 600 },
      green: { bg: "rgba(34,197,94,0.08)", color: "#4ade80", border: "rgba(34,197,94,0.15)", fw: 400 },
    }[level];
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#e0e7ef" }}>📅 Timeline theo tuần</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <select style={{ ...S.sel, width: "auto" }} value={selectedRegion} onChange={e => setSelectedRegion(e.target.value)}>
            <option value="all">Tất cả khu vực</option>
            {dynRegions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select style={{ ...S.sel, width: "auto" }} value={numWeeks} onChange={e => setNumWeeks(Number(e.target.value))}>
            <option value={4}>4 tuần</option>
            <option value={6}>6 tuần</option>
            <option value={8}>8 tuần</option>
            <option value={12}>12 tuần</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
        {[
          { color: "#4ade80", label: "0–1 lỗi" },
          { color: "#facc15", label: "2 lỗi ⚠️" },
          { color: "#f87171", label: "≥3 lỗi 🚨" },
        ].map(({ color, label }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: color, opacity: 0.6 }} />
            {label}
          </div>
        ))}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", minWidth: "100%", fontSize: 12 }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "8px 14px", color: "#7a8fa5", fontWeight: 600, width: 180, background: "rgba(13,22,37,0.9)", position: "sticky", left: 0, zIndex: 2 }}>
                Cửa hàng
              </th>
              {weeks.map(ws => (
                <th key={ws} style={{
                  padding: "8px 10px", color: ws === getWeekStart(vnTodayISO()) ? "#38bdf8" : "#7a8fa5",
                  fontWeight: ws === getWeekStart(vnTodayISO()) ? 700 : 500,
                  whiteSpace: "nowrap", textAlign: "center", minWidth: 100,
                  borderBottom: ws === getWeekStart(vnTodayISO()) ? "2px solid #38bdf8" : "1px solid rgba(255,255,255,0.06)",
                }}>
                  <div>{fmtDate(ws)}</div>
                  <div style={{ fontSize: 10, opacity: 0.6 }}>–{fmtDate(getWeekEnd(ws))}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRegions.map(region => (
              <>
                <tr key={"region-" + region.id}>
                  <td colSpan={weeks.length + 1} style={{
                    padding: "10px 14px", fontWeight: 700, fontSize: 12,
                    color: region.color, letterSpacing: "0.5px",
                    background: `${region.color}15`, borderTop: `2px solid ${region.color}30`,
                    position: "sticky", left: 0,
                  }}>
                    ▸ {region.name}
                  </td>
                </tr>
                {region.stores.map(store => {
                  const storeData = matrix[store.id] || {};
                  const hasAnyData = weeks.some(ws => storeData[ws] > 0);
                  return (
                    <tr key={store.id} style={{
                      borderBottom: "1px solid rgba(255,255,255,0.03)",
                      background: hasAnyData ? "rgba(255,255,255,0.01)" : "transparent",
                    }}>
                      <td style={{
                        padding: "7px 14px", color: "#c0ccd8", fontWeight: 500,
                        background: "rgba(8,14,26,0.95)", position: "sticky", left: 0, zIndex: 1,
                        borderLeft: `3px solid ${region.color}40`,
                      }}>
                        {store.name}
                      </td>
                      {weeks.map(ws => {
                        const count = storeData[ws] || 0;
                        const cfg = cellStyle(count);
                        return (
                          <td key={ws} style={{ padding: "5px 8px", textAlign: "center" }}>
                            {count > 0 ? (
                              <div style={{
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                width: 32, height: 26, borderRadius: 6,
                                background: cfg.bg, color: cfg.color,
                                border: `1px solid ${cfg.border}`,
                                fontWeight: cfg.fw, fontSize: 13,
                              }}>
                                {count}
                              </div>
                            ) : (
                              <div style={{ width: 32, height: 26, margin: "auto", borderRadius: 6, background: "rgba(255,255,255,0.02)" }} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   INPUT TAB
   ═══════════════════════════════════════════════════ */
function InputFeedback({ feedbacks, stores, onSave, onDelete, user, userRole }) {
  const emptyForm = { storeId: "", errorType: "", date: vnTodayISO(), note: "" };
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [original,setOriginal]=useState(null);
  const editId=original?.id;
  const pendingId=useRef(null);
  const [saving, setSaving] = useState(false);
  const [filterStore, setFilterStore] = useState("");
  const [filterWeek, setFilterWeek] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [confirmDelete, setConfirmDelete] = useState(null);

  const storeIndex=useMemo(()=>new Map(stores.map(row=>[row.id,row])),[stores]);
  const weekTotals=useMemo(()=>{
    const totals=new Map();
    for(const row of feedbacks){
      const key=row.storeId+'|'+getWeekStart(row.date);
      totals.set(key,(totals.get(key)||0)+1);
    }
    return totals;
  },[feedbacks]);
  // Weeks for filter
  const availableWeeks = useMemo(() => {
    const ws = new Set(feedbacks.map(f => getWeekStart(f.date)));
    return Array.from(ws).sort().reverse();
  }, [feedbacks]);

  // Filtered list
  const filtered = useMemo(() => {
    let list = [...feedbacks];
    if (filterStore) list = list.filter(f => f.storeId === filterStore);
    if (filterWeek !== "all") list = list.filter(f => getWeekStart(f.date) === filterWeek);
    list.sort((a, b) => {
      if (sortBy === "date") return b.date.localeCompare(a.date);
      if (sortBy === "store") { const nameA = storeIndex.get(a.storeId)?.name || STORE_MAP[a.storeId]?.name || a.storeId; const nameB = storeIndex.get(b.storeId)?.name || STORE_MAP[b.storeId]?.name || b.storeId; return nameA.localeCompare(nameB); }
      return a.errorType.localeCompare(b.errorType);
    });
    return list;
  }, [feedbacks, filterStore, filterWeek, sortBy, storeIndex]);

  function validate() {
    const e = {};
    if (!form.storeId) e.storeId = "Chọn cửa hàng";
    if (!form.errorType) e.errorType = "Chọn loại lỗi";
    if (!form.date) e.date = "Chọn ngày";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (saving || userRole !== 'admin' || !validate()) return;
    setSaving(true);
    try {
      const fb = {
        id: editId || (pendingId.current ??= uid()),
        storeId: form.storeId,
        errorType: form.errorType,
        date: form.date,
        note: form.note,
        submittedBy: user?.email || "unknown",
      };
      await onSave(fb, original);
      pendingId.current=null;
      setForm(emptyForm);
      setOriginal(null);
      setErrors({});
    } catch (err) {
      alert("Lỗi khi lưu: " + (err?.message || "Không xác định. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(fb) {
    setForm({ storeId: fb.storeId, errorType: fb.errorType, date: fb.date, note: fb.note });
    setOriginal(fb);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() { setForm(emptyForm); setOriginal(null); setErrors({}); }

  const thisWeekStart = getWeekStart(vnTodayISO());

  return (
    <div>
      {/* Form */}
      {userRole==='admin' && <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}><div style={S.card}>
        <div style={S.cardTitle}>{editId ? "✏️ Chỉnh sửa feedback" : "➕ Nhập feedback mới"}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 14 }}>
          {/* Region + Store selector */}
          <div>
            <label style={S.lbl}>Cửa hàng *</label>
            <select style={S.sel} value={form.storeId} onChange={e => setForm({ ...form, storeId: e.target.value })}>
              <option value="">-- Chọn cửa hàng --</option>
              {REGIONS.map(r => {
                const rs = stores.length > 0
                  ? stores.filter(s => s.region_id === r.id && s.active !== false)
                  : r.stores;
                if (!rs.length) return null;
                return (
                  <optgroup key={r.id} label={r.name}>
                    {rs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </optgroup>
                );
              })}
            </select>
            {errors.storeId && <div style={{ color: "#f87171", fontSize: 11, marginTop: 3 }}>{errors.storeId}</div>}
          </div>

          <div>
            <label style={S.lbl}>Loại lỗi *</label>
            <select style={S.sel} value={form.errorType} onChange={e => setForm({ ...form, errorType: e.target.value })}>
              <option value="">-- Chọn loại lỗi --</option>
              {ERROR_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            {errors.errorType && <div style={{ color: "#f87171", fontSize: 11, marginTop: 3 }}>{errors.errorType}</div>}
          </div>

          <div>
            <label style={S.lbl}>Ngày bị feedback *</label>
            <input type="date" style={S.inp} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
            {errors.date && <div style={{ color: "#f87171", fontSize: 11, marginTop: 3 }}>{errors.date}</div>}
          </div>

          <div>
            <label style={S.lbl}>Ghi chú</label>
            <input style={S.inp} value={form.note} placeholder="Mô tả chi tiết (tuỳ chọn)" onChange={e => setForm({ ...form, note: e.target.value })} />
          </div>
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
          <button style={{ ...S.btnPrimary, opacity: saving ? 0.7 : 1 }} onClick={handleSubmit} disabled={saving}>
            {saving ? "Đang lưu..." : editId ? "💾 Cập nhật" : "➕ Thêm feedback"}
          </button>
          {editId && <button style={S.btnGhost} onClick={cancelEdit}>Hủy</button>}
        </div>
      </div>

      </fieldset>}
      {/* Filters */}
      <div style={{ ...S.card, padding: "12px 20px", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <select style={{ ...S.sel, width: "auto" }} value={filterStore} onChange={e => setFilterStore(e.target.value)}>
          <option value="">Tất cả cửa hàng</option>
          {REGIONS.map(r => {
            const rs = stores.length > 0
              ? stores.filter(s => s.region_id === r.id && s.active !== false)
              : r.stores;
            if (!rs.length) return null;
            return (
              <optgroup key={r.id} label={r.name}>
                {rs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            );
          })}
        </select>
        <select style={{ ...S.sel, width: "auto" }} value={filterWeek} onChange={e => setFilterWeek(e.target.value)}>
          <option value="all">Tất cả tuần</option>
          {availableWeeks.map(ws => (
            <option key={ws} value={ws}>
              {ws === thisWeekStart ? "⭐ " : ""}{weekLabel(ws)}
            </option>
          ))}
        </select>
        <select style={{ ...S.sel, width: "auto" }} value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="date">Mới nhất</option>
          <option value="store">Cửa hàng</option>
          <option value="error">Loại lỗi</option>
        </select>
        <span style={{ fontSize: 12, color: "#556677", marginLeft: "auto" }}>{filtered.length} phản hồi</span>
      </div>

      {/* List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "#556677", fontSize: 14 }}>
            Chưa có feedback phù hợp với bộ lọc.
          </div>
        ) : (
          filtered.map(fb => {
            // Tra từ DB stores trước, fallback về STORE_MAP hardcode
            const dbStore = storeIndex.get(fb.storeId);
            const reg = dbStore ? REGIONS.find(r => r.id === dbStore.region_id) : null;
            const store = dbStore
              ? { name: dbStore.name, regionName: reg?.name || dbStore.region_id, regionColor: reg?.color || "#38bdf8" }
              : STORE_MAP[fb.storeId];
            const ws = getWeekStart(fb.date);
            const weekCount = weekTotals.get(fb.storeId+'|'+ws)||0;
            return (
              <div key={fb.id} style={{
                background: "rgba(255,255,255,0.025)",
                border: `1px solid ${alertLevel(weekCount) === "red" ? "rgba(239,68,68,0.25)" : alertLevel(weekCount) === "yellow" ? "rgba(234,179,8,0.2)" : "rgba(255,255,255,0.06)"}`,
                borderRadius: 10, padding: "12px 18px",
                borderLeft: `4px solid ${store?.regionColor || "#38bdf8"}`,
                display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 5 }}>
                    <span style={{
                      padding: "2px 8px", borderRadius: 10,
                      background: `${store?.regionColor || "#38bdf8"}20`,
                      color: store?.regionColor || "#38bdf8",
                      fontSize: 11, fontWeight: 600,
                    }}>{store?.regionName}</span>
                    <span style={{ fontWeight: 600, fontSize: 14, color: "#e0e7ef" }}>{store?.name || fb.storeId}</span>
                    <AlertBadge count={weekCount} />
                  </div>
                  <div style={{ display: "flex", gap: 14, fontSize: 12, color: "#7a8fa5", flexWrap: "wrap" }}>
                    <span>⚠️ {fb.errorType}</span>
                    <span>📅 {fmtDate(fb.date)}</span>
                    {fb.note && <span>📝 {fb.note}</span>}
                    <span>👤 {fb.submittedBy}</span>
                  </div>
                </div>
                {userRole === "admin" && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button disabled={saving} style={S.btnGhost} onClick={() => startEdit(fb)}>Sửa</button>
                    <button disabled={saving} style={S.btnDanger} onClick={() => setConfirmDelete(fb)}>Xóa</button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Confirm delete */}
      {confirmDelete && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 1000,
          background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={() => setConfirmDelete(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            background: "#0f1c2e", border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 16, padding: "28px 32px", maxWidth: 380, width: "90%",
          }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#f87171", marginBottom: 10 }}>Xóa feedback?</div>
            <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 6 }}>
              {stores.find(s=>s.id===confirmDelete.storeId)?.name || STORE_MAP[confirmDelete.storeId]?.name || confirmDelete.storeId} — {confirmDelete.errorType}
            </div>
            <div style={{ fontSize: 12, color: "#556677", marginBottom: 20 }}>📅 {fmtDate(confirmDelete.date)}</div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button style={S.btnGhost} onClick={() => setConfirmDelete(null)}>Hủy</button>
              <button disabled={saving} style={S.btnDanger} onClick={async () => {
                if(saving)return;
                setSaving(true);
                try { await onDelete(confirmDelete); if(editId===confirmDelete.id)cancelEdit(); setConfirmDelete(null); }
                catch(e){window.alert(e.message);}
                finally {setSaving(false);}
              }}>
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   ADMIN TAB
   ═══════════════════════════════════════════════════ */
function AdminPanel({ user, stores, onStoresChanged }) {
  return <><div className="audit-app" style={{ maxWidth: "none", margin: 0, padding: 0 }}><AccessManager user={user} module="feedback" /></div><StoreManager onStoresChanged={onStoresChanged} user={user} /></>;
}

/* ═══════════════════════════════════════════════════
   AUDIT LOG
   ═══════════════════════════════════════════════════ */
function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(30);

  const [ledgerFor,setLedgerFor]=useState('');
  const [loadError,setLoadError]=useState('');
  const seq=useRef(0);
  async function refresh() {
    const run=++seq.current;
    setLoading(true);setLoadError('');
    try {
      const data=await loadAuditLog(limit);
      if(seq.current===run)setLogs(data);
    } catch(e) { if(seq.current===run)setLoadError(e.message); }
    finally {if(seq.current===run)setLoading(false);}
  }

  useEffect(() => { refresh(); }, [limit]);

  const actionLabel = (action) => ({
    create: { label: "Thêm", color: "#4ade80" },
    update: { label: "Sửa", color: "#38bdf8" },
    delete: { label: "Xóa", color: "#f87171" },
    hide:   { label: "Ẩn",  color: "#facc15" },
    show:   { label: "Hiện", color: "#a78bfa" },
  }[action] || { label: action, color: "#7a8fa5" });

  function fmtTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  }

  return (
    <div style={S.card}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
        <div style={S.cardTitle}>📋 Lịch sử thao tác</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select style={{ ...S.sel, width: "auto", fontSize: 12 }} value={limit} onChange={e => setLimit(Number(e.target.value))}>
            <option value={30}>30 gần nhất</option>
            <option value={50}>50 gần nhất</option>
            <option value={100}>100 gần nhất</option>
          </select>
          <button onClick={refresh} disabled={loading} style={{ ...S.btnGhost, fontSize: 11, padding: "4px 10px" }}>
            🔄 Tải lại
          </button>
        </div>
      </div>

      {loading && <div style={{ color: "#7a8fa5", fontSize: 13 }}>Đang tải...</div>}
      {loadError&&<div role="alert" style={{color:'#fca5a5'}}>{loadError}</div>}
      {!loadError && !loading && logs.length === 0 && <div style={{ color: "#556677", fontSize: 13 }}>Chưa có lịch sử thao tác.</div>}

      {!loadError && !loading && logs.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 360, overflowY: "auto" }}>
          {logs.map(log => {
            const act = actionLabel(log.action);
            return (
              <div key={log.id} style={{
                display: "grid",
                gridTemplateColumns: "60px 1fr 1fr 90px",
                gap: 8, alignItems: "center",
                padding: "8px 12px", borderRadius: 8,
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.05)",
                fontSize: 12,
              }}>
                <span style={{
                  padding: "2px 8px", borderRadius: 6, textAlign: "center",
                  background: `${act.color}20`, color: act.color, fontWeight: 600, fontSize: 11,
                }}>
                  {act.label}
                </span>
                <div style={{ overflow: "hidden" }}>
                  <div style={{ color: "#dde6f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {log.target_name || "—"}
                  </div>
                  <div style={{ color: "#556677", fontSize: 10 }}>{log.detail || ""}</div>
                </div>
                <div style={{ color: "#7a8fa5", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {log.user_email}
                </div>
                <div style={{ color: "#3a4d60", textAlign: "right" }}>{fmtTime(log.created_at)}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   STORE MANAGER
   ═══════════════════════════════════════════════════ */
function StoreManager({ onStoresChanged, user }) {
  const [localStores, setLocalStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newRegion, setNewRegion] = useState(REGIONS[0].id);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("all");

  async function refresh() {
    setLoading(true);
    try {
      const data = await loadStores();
      setLocalStores(data.filter(operatingStore));
      onStoresChanged(data);
    } catch (e) { window.alert(e.message); }
    setLoading(false);

  }

  useEffect(() => { refresh(); }, []);

  const filtered = localStores.filter(s => {
    if (filter === "active") return s.active !== false;
    if (filter === "hidden") return s.active === false;
    return true;
  });

  async function handleAdd() {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const base = newName.trim().toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[\u0111]/g, "d").replace(/[^a-z0-9]+/g, "_");
      const id = base + "_" + Date.now().toString(36);
      await addStore(id, newName.trim(), newRegion);
      await writeLog(user?.email, user?.email, "create", "store", newName.trim(), `region:${newRegion}`);
      setNewName("");
      await refresh();
    } catch (err) { alert("Lỗi: " + err.message); }
    finally { setSaving(false); }
  }

  async function handleToggle(s) {
    if(saving)return;
    setSaving(true);
    try {
    await toggleStoreActive(s.id, s.active === false);
    await writeLog(user?.email, user?.email, s.active===false?"show":"hide", "store", s.name, "");
    await refresh();
    } catch(e){window.alert(e.message);} finally{setSaving(false);}
  }

  return (
    <div style={S.card}>
      <div style={S.cardTitle}>🏪 Quản lý cửa hàng ({localStores.length})</div>

      {/* Reload */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 4 }}>
        <button onClick={refresh} disabled={loading} style={{ ...S.btnGhost, fontSize: 11, padding: "4px 10px" }}>
          🔄 Tải lại
        </button>
      </div>

      {/* Thêm mới */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: "#7a8fa5", marginBottom: 8 }}>Thêm cửa hàng mới</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input style={{ ...S.inp, flex: 2, minWidth: 180 }} placeholder="Tên cửa hàng..."
            value={newName} onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleAdd()} />
          <select style={{ ...S.sel, flex: 1, minWidth: 160 }} value={newRegion} onChange={e => setNewRegion(e.target.value)}>
            {REGIONS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button style={{ ...S.btnPrimary, opacity: saving ? 0.7 : 1 }} onClick={handleAdd} disabled={saving || loading}>Thêm</button>
        </div>
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[["all","Tất cả"],["active","Đang hoạt động"],["hidden","Đã ẩn"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} style={{
            padding: "4px 12px", borderRadius: 8, fontSize: 12, cursor: "pointer",
            border: "none", fontFamily: "inherit",
            background: filter === v ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.05)",
            color: filter === v ? "#38bdf8" : "#7a8fa5",
          }}>
            {l} ({localStores.filter(s => v==="all"?true:v==="active"?s.active!==false:s.active===false).length})
          </button>
        ))}
      </div>

      {/* Danh sách */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 400, overflowY: "auto" }}>
        {loading && <div style={{ color: "#7a8fa5", fontSize: 13 }}>Đang tải danh sách cửa hàng...</div>}
        {!loading && filtered.length === 0 && <div style={{ color: "#556677", fontSize: 13 }}>Không có cửa hàng nào.</div>}
        {filtered.map(s => {
          const reg = REGIONS.find(r => r.id === s.region_id);
          const isHidden = s.active === false;
          return (
            <div key={s.id} style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "8px 12px", borderRadius: 8, flexWrap: "wrap", gap: 6,
              background: isHidden ? "rgba(255,255,255,0.01)" : "rgba(255,255,255,0.04)",
              border: isHidden ? "1px solid rgba(255,255,255,0.04)" : "1px solid rgba(255,255,255,0.08)",
              opacity: isHidden ? 0.6 : 1,
            }}>
              <div>
                <span style={{ fontSize: 13, color: isHidden ? "#556677" : "#dde6f0" }}>{s.name}</span>
                <span style={{ fontSize: 11, color: "#3a4d60", marginLeft: 8 }}>{reg?.name || s.region_id}</span>
                {isHidden && <span style={{ fontSize: 10, color: "#ef4444", marginLeft: 6 }}>● Ẩn</span>}
              </div>
              <button disabled={saving||loading} onClick={() => handleToggle(s)} style={{
                padding: "4px 12px", borderRadius: 6, fontSize: 11, cursor: "pointer",
                border: "none", fontFamily: "inherit",
                background: isHidden ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                color: isHidden ? "#4ade80" : "#f87171",
              }}>
                {isHidden ? "Hiện lại" : "Ẩn"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}



/* ═══════════════════════════════════════════════════
   MAIN APP
   ═══════════════════════════════════════════════════ */
export default function App() {
  const [user, setUser] = useState(undefined); // undefined=loading, null=not logged in
  const [userRole, setUserRole] = useState(null);
  const [access, setAccess] = useState({});
  const kymonApi = useMemo(() => createKymonApi(supabase), []);
  const [workspace, setWorkspace] = useState(() => ["feedback","audit","website","kymon","overview","backup"].includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : "feedback");
  const [allFeedbacks, setFeedbacks] = useState([]);
  const [sourceStores, setStores] = useState([]);
  const stores = useMemo(()=>sourceStores.filter(s=>s.active!==false&&operatingStore(s)),[sourceStores]);
  const feedbacks = useMemo(()=>{
    const ids=new Set(stores.map(s=>s.id));
    return allFeedbacks.filter(f=>ids.has(f.storeId));
  },[allFeedbacks,stores]);
  const [tab, setTab] = useState("dashboard");
  const [dbStatus, setDbStatus] = useState("loading");
  const [loadError,setLoadError]=useState('');
  const [retry,setRetry]=useState(0);
  const [brandError,setBrandError]=useState('');
  const [authAttempt,setAuthAttempt]=useState(0);
  const ownerId=useRef(null);


  const [authError, setAuthError] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authDelayed,setAuthDelayed]=useState(false);
  useEffect(()=>{
    if(!authChecking)return;
    setAuthDelayed(false);
    const timeout=setTimeout(()=>setAuthDelayed(true),15000);
    return ()=>clearTimeout(timeout);
  },[authChecking,authAttempt]);

  // Auth: chỉ render UI khi đã check XONG cả session + role
  useEffect(() => {
    let mounted = true;

    let generation = 0;
    let timer;
    function resetAccount(){
      ownerId.current=null;
      setAccess({});setStores([]);setFeedbacks([]);setDbStatus('loading');
      setLoadError('');setBrandError('');setTab('dashboard');setLedgerFor('');
      setUser(null);setUserRole(null);setAuthError(null);setAuthChecking(false);
    }
    async function checkAuth() {
      const check = ++generation;
      try {
        const session = await getSession();
        if (!mounted || check !== generation) return;

        const u = session?.user || null;

        if (!u) {resetAccount();return;}
        if(ownerId.current && ownerId.current!==u.id) resetAccount();
        const permissions=await loadMyAccess(u.id);
        if(!mounted || check!==generation)return;
        
        ownerId.current=u.id;
        setAuthError(null);setBrandError('');
        const brandRole=loadKymonRole(supabase).then(role=>({role}),error=>({error:error.message}));
        if(window.location.hash==='#kymon'||!(permissions.feedback||permissions.audit||permissions.website)){
          const result=await brandRole;
          if(!mounted || check!==generation)return;
          if(result.error)setBrandError(result.error);
          if(result.role)permissions.kymon=result.role;
        }else{
          brandRole.then(({role,error})=>{
            if(!mounted||check!==generation||ownerId.current!==u.id)return;
            if(error)setBrandError(error);
            else if(role)setAccess(prev=>({...prev,kymon:role}));
          });
        }
        const role = permissions.feedback || (permissions.audit ? "audit_only" : permissions.website ? "website_only" : permissions.kymon ? "kymon_only" : null);
        if (!mounted) return;

        // Set CẢ HAI cùng lúc để không flash màn AccessDenied
        setUser(u);
        setUserRole(role);
        setAccess(permissions);
        setWorkspace(current => (current==="kymon" && !permissions.kymon && window.location.hash==="#kymon") || current === "overview" || (current === "backup" && u.email === SUPER_ADMIN) || permissions[current] ? current : permissions.feedback ? "feedback" : permissions.audit ? "audit" : permissions.website ? "website" : "kymon");
        if (permissions.feedback!=='admin')setTab(prev=>['history','admin'].includes(prev)?'dashboard':prev);
        if (role === null) setAuthError(`Email ${u.email} không có trong danh sách cho phép.`);
        setAuthChecking(false);
      } catch (err) {
        console.error("[checkAuth]", err);
        if (mounted && check === generation) {
          resetAccount();setAuthError("Chưa xác minh được phiên đăng nhập. Kiểm tra kết nối rồi thử lại.");
          setUser(null); setUserRole(null); setAuthChecking(false);
        }
      }
    }

    function schedule(){
      clearTimeout(timer);
      timer=setTimeout(checkAuth,0);
    }
    schedule();
    const {data:{subscription}}=onAuthChange((event,session)=>{
      if(!mounted)return;
      if(event==='SIGNED_OUT'){
        ++generation;clearTimeout(timer);resetAccount();return;
      }
      if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'||event==='USER_UPDATED'){
        if(ownerId.current && ownerId.current!==session?.user?.id){
          ++generation;resetAccount();setAuthChecking(true);
        }
        schedule();
      }
    });
    return ()=>{mounted=false;++generation;clearTimeout(timer);subscription.unsubscribe();};
  }, [authAttempt]);

  useEffect(() => {
    if (!authChecking && userRole) window.history.replaceState(null, "", window.location.pathname + window.location.search + "#" + workspace);
  }, [workspace, authChecking, userRole]);

  // Load the feedback ledger only when a visible module needs it.
  const needsLedger=!!access.feedback && (workspace==='feedback'||workspace==='overview');
  const dataKey=[user?.id,access.feedback,access.audit,retry].join('|');
  const needsStores=!!(access.feedback||access.audit);
  const request=useRef(0);
  useEffect(()=>{
    const seq=++request.current;
    if(!user?.id||!userRole)return;
    if(!needsStores){setStores([]);setFeedbacks([]);setDbStatus('supabase');return;}
    if(!access.feedback){setFeedbacks([]);setLedgerFor('');}
    if(ledgerFor===dataKey && dbStatus==='supabase')return;
    let alive=true;
    setDbStatus('loading');setLoadError('');
    Promise.all([needsLedger?loadFeedbacks():null, loadStores()]).then(([fbs,sts])=>{
      if(!alive||request.current!==seq)return;
      if(fbs!==null){
        if(!sts.some(s=>s.active!==false&&operatingStore(s)))throw new Error('Chưa tải được danh sách cửa hàng hoạt động.');
        setFeedbacks(fbs);setLedgerFor(dataKey);
      }
      setStores(sts);setDbStatus('supabase');
    }).catch(e=>{
      if(alive&&request.current===seq){setDbStatus('error');setLoadError(e.message);}
    });
    return ()=>{alive=false;};
  }, [dataKey,needsLedger,needsStores,userRole]);

  const handleSave=useCallback(async(fb,original)=>{
    if(access.feedback!=='admin'||ownerId.current!==user.id)throw new Error('Phiên làm việc đã thay đổi.');
    const saved=await saveFeedback(fb,original);
    fb={...fb,createdAt:original?.createdAt??saved?.created_at};
    if(ownerId.current!==user.id)return;
    setFeedbacks(prev=>[fb,...prev.filter(r=>r.id!==fb.id)].sort((a,b)=>b.date.localeCompare(a.date)||String(a.id).localeCompare(String(b.id))));
    await writeLog(user.email,user.displayName||user.email,original?'update':'create','feedback',
      stores.find(s=>s.id===fb.storeId)?.name||fb.storeId,fb.errorType+' | '+fb.date);
  },[user,access.feedback,stores]);

  const handleDelete=useCallback(async fb=>{
    if(access.feedback!=='admin'||ownerId.current!==user.id)throw new Error('Phiên làm việc đã thay đổi.');
    await deleteFeedback(fb);
    if(ownerId.current!==user.id)return;
    setFeedbacks(prev=>prev.filter(r=>r.id!==fb.id));
    await writeLog(user.email,user.displayName||user.email,'delete','feedback',
      stores.find(s=>s.id===fb.storeId)?.name||fb.storeId,fb.errorType+' | '+fb.date);
  },[user,access.feedback,stores]);

  // Đang check auth — chờ xong mới render
  if (authChecking) {
    return (
      <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <div style={{ color: "#7a8fa5", fontSize: 14 }} role="status">{authDelayed?<><p>Kết nối đăng nhập chậm.</p><button className="audit-btn" onClick={()=>setAuthAttempt(n=>n+1)}>Thử lại</button></>:'Đang tải...'}</div>
      </div>
    );
  }

  // Chưa đăng nhập
  const retryAuth=()=>{setAuthChecking(true);setAuthAttempt(n=>n+1);};
  const problem=(message,action)=> <div className="audit-message error" role="alert" style={{margin:16}}>
    {message} <button className="audit-btn" onClick={action}>Thử lại</button></div>;
  if (!user && authError)return <div style={S.app}>{problem(authError,retryAuth)}</div>;
  if (!user) return <LoginScreen />;
  if (!userRole && brandError)return <div style={S.app}>{problem(brandError,retryAuth)}<button className="audit-btn" onClick={signOut}>Đăng xuất</button></div>;

  // Đã đăng nhập nhưng không có quyền
  if (!userRole) return <AccessDenied user={user} authError={authError} onSignOut={signOut} />;

  const switcher = <><ModuleSwitcher access={access} user={user} selected={workspace} onSelect={setWorkspace} />
    {brandError&&problem(brandError,()=>setAuthAttempt(n=>n+1))}
    {loadError&&problem(loadError,()=>setRetry(n=>n+1))}</>;
  if(workspace==='kymon'&&!access.kymon)return <div style={S.app}>{switcher}{!brandError&&<div className="audit-message">Tài khoản chưa có quyền Website Kỳ Môn.</div>}</div>;
  const ledgerReady=ledgerFor===dataKey&&dbStatus==='supabase';
  if(workspace==='feedback' && needsLedger && !ledgerReady)return <div style={S.app}>{switcher}{!loadError&&<div className="audit-empty" role="status">Đang tải dữ liệu feedback…</div>}</div>;
  if (workspace === "kymon" && access.kymon) return <div style={S.app}>{switcher}<WebsiteApp key={"kymon-" + user.id} user={user} role={access.kymon} onSignOut={signOut} api={kymonApi} /></div>;
  if (workspace === "website" && access.website) return <div style={S.app}>{switcher}<WebsiteApp user={user} role={access.website} onSignOut={signOut} internalStores={stores} /></div>;
  if (workspace === "audit" && access.audit) return <div style={S.app}>{switcher}<AuditApp stores={stores.map(enrichStore)} user={user} role={access.audit} onSignOut={signOut} /></div>;
  if (workspace === "overview") return <div style={S.app}>{switcher}<CompactOverview ledgerReady={ledgerReady} loadError={loadError} access={access} stores={stores.map(enrichStore)} feedbacks={feedbacks} onSelect={setWorkspace}/></div>;
  if (workspace === "backup" && user.email === SUPER_ADMIN) return <div style={S.app}>{switcher}<BackupPanel /></div>;

  if (!access.feedback) return <div style={S.app}>{switcher}<CompactOverview ledgerReady={ledgerReady} loadError={loadError} access={access} stores={stores.map(enrichStore)} feedbacks={feedbacks} onSelect={setWorkspace}/></div>;

  const TABS = [
    { id: "dashboard", label: "📊 Dashboard" },
    { id: "timeline", label: "📅 Timeline" },
    { id: "input", label: userRole==="admin"?"➕ Nhập feedback":"Danh sách feedback" },
    ...(userRole === "admin" ? [{ id: "history", label: "📋 Lịch sử" }] : []),
    ...(userRole === "admin" ? [{ id: "admin", label: "⚙️ Quản lý" }] : []),
  ];

  return (
    <div style={S.app}>
      <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      {switcher}
      <header style={S.header}>
        <div style={S.logo}>📋 SanThai Feedback</div>
        {tab==='dashboard'&&<button style={S.btnGhost} onClick={()=>setRetry(n=>n+1)}>Tải lại dữ liệu</button>}
        <nav style={S.nav}>
          {TABS.map(t => (
            <button key={t.id} style={S.tabBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 12, color: "#556677", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ color: "#7a8fa5" }}>{user.email}</span>
            <span style={{
              fontSize: 10, padding: "1px 6px", borderRadius: 6,
              background: userRole === "admin" ? "rgba(99,102,241,0.2)" : "rgba(56,189,248,0.1)",
              color: userRole === "admin" ? "#a5b4fc" : "#7dd3fc",
            }}>{userRole === "admin" ? "Admin" : "Viewer"}</span>
          </div>
          <button onClick={signOut} style={{ ...S.btnGhost, fontSize: 11 }}>Đăng xuất</button>
        </div>
      </header>

      <div style={S.content}>
        {tab === "dashboard" && <Dashboard feedbacks={feedbacks} stores={stores} />}
        {tab === "timeline" && <Timeline feedbacks={feedbacks} stores={stores} />}
        {tab === "input" && (
          <InputFeedback
            feedbacks={feedbacks}
            stores={stores}
            onSave={handleSave}
            onDelete={handleDelete}
            user={user}
            userRole={userRole}
          />
        )}
        {tab === "history" && userRole === "admin" && <AuditLog />}
        {tab === "admin" && userRole === "admin" && <AdminPanel user={user} userRole={userRole} stores={stores} onStoresChanged={setStores} />}

        <div style={{
          textAlign: "center", marginTop: 40, paddingTop: 16,
          borderTop: "1px solid rgba(255,255,255,0.05)",
          fontSize: 11, color: "#3a4d60",
        }}>
          © 2026 SanThai Feedback Manager
          <span style={{ marginLeft: 8, color: dbStatus === "supabase" ? "#22c55e" : "#f59e0b" }}>
            ● {dbStatus === "supabase" ? "Cloud" : "Local"}
          </span>
        </div>
      </div>
    </div>
  );
}

