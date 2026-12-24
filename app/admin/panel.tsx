"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Row = Record<string, any>;
type Data = {
  stats: Record<string, number>;
  profiles: Row[];
  photos: Row[];
  ratings: Row[];
  competitions: Row[];
  reports: Row[];
  settings: Row[];
  logs: Row[];
  errors?: Record<string, string | undefined>;
};

const tabs = [
  ["overview", "Overview"],
  ["users", "Users"],
  ["photos", "Photos"],
  ["competitions", "Competitions"],
  ["ratings", "Ratings"],
  ["reports", "Reports"],
  ["admins", "Administrators"],
  ["settings", "Settings"],
  ["logs", "Activity logs"],
];

function date(value: string) {
  return value ? new Date(value).toLocaleString() : "—";
}

export default function AdminPanel({ adminName }: { adminName: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [newAdmin, setNewAdmin] = useState({
    display_name: "",
    email: "",
    password: "",
  });

  const [settings, setSettings] = useState<Record<string, any>>({
    platform: { platform_name: "Rate My Pic", maintenance_mode: false },
    moderation: { photo_review_required: false },
    competitions: { voting_duration_hours: 24 },
  });

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/admin", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load dashboard.");
      setData(result);

      const next: Record<string, any> = {
        platform: { platform_name: "Rate My Pic", maintenance_mode: false },
        moderation: { photo_review_required: false },
        competitions: { voting_duration_hours: 24 },
      };

      for (const item of result.settings ?? []) {
        next[item.id] = item.value;
      }

      setSettings(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dashboard loading failed.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(
    method: "POST" | "PATCH",
    body: Record<string, any>,
    successMessage: string
  ) {
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Action failed.");

      setMessage(successMessage);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const filteredProfiles = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.profiles ?? []).filter((p) =>
      [p.display_name, p.username, p.email, p.role, p.account_status]
        .join(" ").toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredPhotos = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.photos ?? []).filter((p) =>
      [p.caption, p.owner_name, p.slug, p.moderation_status]
        .join(" ").toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredReports = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.reports ?? []).filter((r) =>
      [r.category, r.description, r.status, r.reporter_name]
        .join(" ").toLowerCase().includes(q)
    );
  }, [data, search]);

  async function createAdmin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ok = await send("POST", {
      action: "create_admin",
      ...newAdmin,
    }, "Administrator account created.");

    if (ok) setNewAdmin({ display_name: "", email: "", password: "" });
  }

  function metric(label: string, value: number | undefined) {
    return (
      <div className="card" key={label}>
        <p className="muted">{label}</p>
        <div className="score">{value ?? 0}</div>
      </div>
    );
  }

  function sectionTitle(title: string, subtitle: string) {
    return (
      <div style={{ marginBottom: 22 }}>
        <h2 style={{ fontSize: 27, margin: "0 0 7px" }}>{title}</h2>
        <p className="muted" style={{ margin: 0 }}>{subtitle}</p>
      </div>
    );
  }

  function searchBox(placeholder = "Search records...") {
    return (
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={placeholder}
        style={inputStyle}
      />
    );
  }

  function actionButton(
    label: string,
    action: () => void,
    secondary = false
  ) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={action}
        className={secondary ? "btn btn-soft" : "btn btn-primary"}
        style={{ padding: "8px 12px", fontSize: 12, margin: 3 }}
      >
        {label}
      </button>
    );
  }

  return (
    <main className="shell" style={{ minHeight: "100vh" }}>
      <div className="container" style={{ maxWidth: 1400 }}>
        <nav className="nav" style={{ gap: 12 }}>
          <Link className="logo" href="/">RATE<span>MY</span>PIC.</Link>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="pill">SUPER ADMIN</span>
            <span className="muted" style={{ fontSize: 13 }}>{adminName}</span>
            <Link className="btn btn-soft" href="/dashboard" style={{ padding: "9px 12px" }}>Exit</Link>
          </div>
        </nav>

        <section className="section" style={{ paddingTop: 30 }}>
          <span className="eyebrow">CONTROL CENTER</span>
          <h1 style={{ fontSize: "clamp(32px,5vw,48px)", margin: "18px 0 8px" }}>
            Platform administration
          </h1>
          <p className="muted">Manage members, content, competitions, reports and platform settings.</p>

          {message && <div className="notice">{message}</div>}
          {error && <div className="notice" style={{ background: "#ff45451a", color: "#ffb4b4" }}>{error}</div>}

          <div style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            margin: "24px 0",
            borderBottom: "1px solid #ffffff18",
            paddingBottom: 15,
          }}>
            {tabs.map(([id, label]) => (
              <button
                key={id}
                onClick={() => { setTab(id); setSearch(""); setMessage(""); setError(""); }}
                className={tab === id ? "btn btn-primary" : "btn btn-soft"}
                style={{ padding: "9px 13px", fontSize: 13 }}
              >
                {label}
              </button>
            ))}
            <button onClick={() => void load()} className="btn btn-soft" style={{ marginLeft: "auto" }}>
              Refresh
            </button>
          </div>

          {!data && !error && <div className="card">Loading administrator data...</div>}

          {data && tab === "overview" && (
            <>
              {sectionTitle("Platform overview", "Live totals from your Rate My Pic database.")}
              <div className="cards">
                {metric("Total accounts", data.stats.accounts)}
                {metric("Regular members", data.stats.users)}
                {metric("Administrators", data.stats.admins)}
                {metric("Uploaded photos", data.stats.photos)}
                {metric("Ratings submitted", data.stats.ratings)}
                {metric("Competitions", data.stats.competitions)}
                {metric("Reports received", data.stats.reports)}
              </div>
              <div className="grid2" style={{ marginTop: 20 }}>
                <div className="card">
                  <h3>Recent members</h3>
                  {(data.profiles ?? []).slice(0, 5).map((p) => (
                    <p className="muted" key={p.id}>
                      {p.display_name} · {p.role} · {date(p.created_at)}
                    </p>
                  ))}
                  {data.profiles.length === 0 && <p className="muted">No accounts found.</p>}
                </div>
                <div className="card">
                  <h3>Recent activity</h3>
                  {(data.logs ?? []).slice(0, 5).map((l) => (
                    <p className="muted" key={l.id}>
                      {l.action} · {date(l.created_at)}
                    </p>
                  ))}
                  {data.logs.length === 0 && <p className="muted">No admin actions recorded yet.</p>}
                </div>
              </div>
            </>
          )}

          {data && tab === "users" && (
            <>
              {sectionTitle("User management", "Search member accounts and control account status.")}
              {searchBox("Search name, username, email or status...")}
              <div className="card" style={{ overflowX: "auto", marginTop: 16 }}>
                <table className="table">
                  <thead><tr><th>Member</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredProfiles.filter((p) => p.role === "user").map((p) => (
                      <tr key={p.id}>
                        <td>{p.display_name}<br /><span className="muted">@{p.username}</span></td>
                        <td>{p.email}</td>
                        <td>{p.role}</td>
                        <td>{p.account_status}</td>
                        <td>{date(p.created_at)}</td>
                        <td>
                          {p.account_status !== "suspended" && actionButton("Suspend", () => {
                            const reason = window.prompt("Reason for suspension:") ?? "";
                            void send("PATCH", { action: "user_status", user_id: p.id, status: "suspended", reason }, "Account suspended.");
                          }, true)}
                          {p.account_status !== "banned" && actionButton("Ban", () => {
                            const reason = window.prompt("Reason for ban:") ?? "";
                            if (window.confirm("Ban this account?")) void send("PATCH", { action: "user_status", user_id: p.id, status: "banned", reason }, "Account banned.");
                          }, true)}
                          {p.account_status !== "active" && actionButton("Reactivate", () => {
                            void send("PATCH", { action: "user_status", user_id: p.id, status: "active" }, "Account reactivated.");
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredProfiles.filter((p) => p.role === "user").length === 0 && <p className="muted">No matching members.</p>}
              </div>
            </>
          )}

          {data && tab === "photos" && (
            <>
              {sectionTitle("Photo moderation", "Review uploaded pictures and change their moderation status.")}
              {searchBox("Search caption, owner or status...")}
              <div className="grid2" style={{ marginTop: 18 }}>
                {filteredPhotos.map((p) => (
                  <div className="card" key={p.id}>
                    <img src={p.image_url} alt={p.caption || "Member photo"} className="photo" style={{ maxHeight: 320 }} />
                    <h3>{p.caption || "Untitled photo"}</h3>
                    <p className="muted">By {p.owner_name} · {p.moderation_status}</p>
                    <p className="muted">{date(p.created_at)}</p>
                    <div>
                      {["approved", "pending", "rejected", "removed"].map((status) =>
                        actionButton(status, () => {
                          void send("PATCH", { action: "photo_status", photo_id: p.id, status }, `Photo marked ${status}.`);
                        }, status !== "approved")
                      )}
                    </div>
                    <a href={p.image_url} target="_blank" rel="noreferrer" className="muted">Open original image ↗</a>
                  </div>
                ))}
                {filteredPhotos.length === 0 && <p className="muted">No matching photos.</p>}
              </div>
            </>
          )}

          {data && tab === "competitions" && (
            <>
              {sectionTitle("Competition management", "Inspect competition records and voting status.")}
              <div className="card" style={{ overflowX: "auto" }}>
                <table className="table">
                  <thead><tr><th>Competition</th><th>Creator</th><th>Opponent</th><th>Status</th><th>Start</th><th>End</th><th>Winner</th></tr></thead>
                  <tbody>
                    {data.competitions.map((c) => (
                      <tr key={c.id}>
                        <td>{c.slug}</td><td>{c.creator_id}</td><td>{c.opponent_id}</td>
                        <td>{c.status}</td><td>{date(c.starts_at)}</td><td>{date(c.ends_at)}</td><td>{c.winner_id || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.competitions.length === 0 && <p className="muted">No competitions created yet.</p>}
              </div>
              <p className="muted">Competition records are currently read-only here. The existing 24-hour competition rules remain unchanged.</p>
            </>
          )}

          {data && tab === "ratings" && (
            <>
              {sectionTitle("Ratings monitoring", "Recent individual ratings recorded by the platform.")}
              <div className="card" style={{ overflowX: "auto" }}>
                <table className="table">
                  <thead><tr><th>Rating ID</th><th>Photo ID</th><th>Rater</th><th>Score</th><th>Date</th></tr></thead>
                  <tbody>
                    {data.ratings.map((r) => (
                      <tr key={r.id}>
                        <td>{r.id.slice(0, 8)}…</td><td>{r.photo_id.slice(0, 8)}…</td>
                        <td>{r.rater_name}</td><td>{r.score}/10</td><td>{date(r.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.ratings.length === 0 && <p className="muted">No ratings submitted yet.</p>}
              </div>
            </>
          )}

          {data && tab === "reports" && (
            <>
              {sectionTitle("Reports and complaints", "Review reports submitted by community members.")}
              {searchBox("Search report category, description or status...")}
              <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
                {filteredReports.map((r) => (
                  <div className="card" key={r.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0 }}>{r.category}</h3>
                      <span className="pill">{r.status}</span>
                    </div>
                    <p className="muted">{r.description}</p>
                    <p className="muted">Reported by {r.reporter_name} · {date(r.created_at)}</p>
                    <p className="muted">Report ID: {r.id}</p>
                    {["open", "reviewing", "resolved", "dismissed"].map((status) =>
                      actionButton(status, () => {
                        const notes = window.prompt("Optional admin notes:", r.admin_notes || "") ?? "";
                        void send("PATCH", { action: "report_update", report_id: r.id, status, notes }, `Report marked ${status}.`);
                      }, status !== "resolved")
                    )}
                  </div>
                ))}
                {filteredReports.length === 0 && <p className="muted">No reports found.</p>}
              </div>
            </>
          )}

          {data && tab === "admins" && (
            <>
              {sectionTitle("Administrator management", "Create trusted administrator accounts and manage existing roles.")}
              <div className="card" style={{ maxWidth: 650, marginBottom: 22 }}>
                <h3>Create administrator</h3>
                <form onSubmit={createAdmin}>
                  <label className="field">Display name
                    <input required value={newAdmin.display_name} onChange={(e) => setNewAdmin({ ...newAdmin, display_name: e.target.value })} />
                  </label>
                  <label className="field">Email
                    <input required type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} />
                  </label>
                  <label className="field">Temporary password (minimum 12 characters)
                    <input required minLength={12} type="password" autoComplete="new-password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} />
                  </label>
                  <button disabled={busy} className="btn btn-primary">Create administrator</button>
                  <p className="muted">Use a unique password. Share credentials securely and ask the new administrator to change their password after signing in.</p>
                </form>
              </div>
              <div className="card" style={{ overflowX: "auto" }}>
                <h3>Current administrators</h3>
                <table className="table">
                  <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Joined</th><th>Action</th></tr></thead>
                  <tbody>
                    {data.profiles.filter((p) => p.role === "admin").map((p) => (
                      <tr key={p.id}>
                        <td>{p.display_name}</td><td>{p.email}</td><td>{p.account_status}</td><td>{date(p.created_at)}</td>
                        <td>
                          {p.id !== data.profiles.find((x) => x.email === adminName)?.id &&
                            actionButton("Remove admin role", () => {
                              if (window.confirm("Change this administrator into a regular member?")) {
                                void send("PATCH", { action: "admin_role", user_id: p.id, role: "user" }, "Administrator role removed.");
                              }
                            }, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {data && tab === "settings" && (
            <>
              {sectionTitle("Platform settings", "Update the settings stored in your database.")}
              <div className="grid2">
                <div className="card">
                  <h3>Platform</h3>
                  <label className="field">Platform name
                    <input style={inputStyle} value={settings.platform?.platform_name ?? ""} onChange={(e) => setSettings({ ...settings, platform: { ...settings.platform, platform_name: e.target.value } })} />
                  </label>
                  <label style={checkStyle}>
                    <input type="checkbox" checked={!!settings.platform?.maintenance_mode} onChange={(e) => setSettings({ ...settings, platform: { ...settings.platform, maintenance_mode: e.target.checked } })} />
                    Maintenance mode setting
                  </label>
                  <button className="btn btn-primary" disabled={busy} onClick={() => void send("PATCH", { action: "setting_update", id: "platform", value: settings.platform }, "Platform settings saved.")}>Save platform settings</button>
                </div>
                <div className="card">
                  <h3>Photo moderation</h3>
                  <label style={checkStyle}>
                    <input type="checkbox" checked={!!settings.moderation?.photo_review_required} onChange={(e) => setSettings({ ...settings, moderation: { ...settings.moderation, photo_review_required: e.target.checked } })} />
                    Require photo review setting
                  </label>
                  <button className="btn btn-primary" disabled={busy} onClick={() => void send("PATCH", { action: "setting_update", id: "moderation", value: settings.moderation }, "Moderation settings saved.")}>Save moderation settings</button>
                </div>
                <div className="card">
                  <h3>Competitions</h3>
                  <label className="field">Voting duration (hours)
                    <input style={inputStyle} type="number" min="1" max="168" value={settings.competitions?.voting_duration_hours ?? 24} onChange={(e) => setSettings({ ...settings, competitions: { ...settings.competitions, voting_duration_hours: Number(e.target.value) } })} />
                  </label>
                  <button className="btn btn-primary" disabled={busy} onClick={() => void send("PATCH", { action: "setting_update", id: "competitions", value: settings.competitions }, "Competition settings saved.")}>Save competition settings</button>
                  <p className="muted">This stores the configured duration. It does not change the existing competition RPC functions automatically.</p>
                </div>
              </div>
            </>
          )}

          {data && tab === "logs" && (
            <>
              {sectionTitle("Administrator activity logs", "A record of administrative changes made through this dashboard.")}
              <div className="card" style={{ overflowX: "auto" }}>
                <table className="table">
                  <thead><tr><th>Action</th><th>Target type</th><th>Target ID</th><th>Date</th></tr></thead>
                  <tbody>
                    {data.logs.map((l) => (
                      <tr key={l.id}>
                        <td>{l.action}</td><td>{l.target_type || "—"}</td>
                        <td>{l.target_id || "—"}</td><td>{date(l.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.logs.length === 0 && <p className="muted">No administrator actions recorded.</p>}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px 14px",
  borderRadius: 12,
  border: "1px solid #ffffff25",
  background: "#ffffff0b",
  color: "white",
  outline: "none",
  margin: "8px 0",
};

const checkStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  margin: "18px 0",
  color: "#d7d2e5",
};
