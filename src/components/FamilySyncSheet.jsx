import React, { useState } from "react";
import { supabase, isSupabaseConfigured, getRedirectUrl } from "../lib/supabaseClient.js";
import { IconCloud, IconCopy, IconCheck, IconUsers } from "./Icons.jsx";

export function FamilySyncPanel({
  session,
  households,
  activeHousehold,
  members,
  pendingJoinCode,
  localItemsCount,
  onClearPendingJoinCode,
  onSwitchHousehold,
  onCreateHousehold,
  onJoinHousehold,
  onMigrateLocal,
  onSignOut,
}) {
  const [authMode, setAuthMode] = useState("signin"); // signin | signup | forgot
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [householdName, setHouseholdName] = useState("Our Household");
  const [joinCode, setJoinCode] = useState(pendingJoinCode || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <div className="family-panel">
        <div className="card-block">
          <h2>Local Mode Active</h2>
          <p className="muted-sm">
            Cloud sync isn&apos;t configured in this build, so all lists, stores, and scanned barcodes are saved on this device.
          </p>
        </div>
      </div>
    );
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (authMode === "signup") {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords don't match.");
        }
        const { data, error: signErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getRedirectUrl(),
            data: { display_name: displayName.trim() || "Shopper" },
          },
        });
        if (signErr) throw signErr;
        if (!data.session) {
          setMessage("Account created! Check your email to confirm your address, then sign in here.");
        } else {
          setMessage("Signed up and connected!");
        }
      } else if (authMode === "signin") {
        const { error: inErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (inErr) throw inErr;
      } else if (authMode === "forgot") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: getRedirectUrl(),
        });
        if (resetErr) throw resetErr;
        setMessage("Password reset link sent! Check your inbox.");
      }
    } catch (err) {
      setError(err?.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await onCreateHousehold(householdName.trim() || "Our Household", displayName.trim() || session.user.email.split("@")[0]);
      setMessage("Household created with Aldi, Standard Grocery, Costco, and Target layouts!");
    } catch (err) {
      setError(err?.message || "Could not create household.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await onJoinHousehold(joinCode.trim().toUpperCase(), displayName.trim() || session.user.email.split("@")[0]);
      if (onClearPendingJoinCode) onClearPendingJoinCode();
      setJoinCode("");
      setMessage("Joined household! Your lists now sync live.");
    } catch (err) {
      setError(err?.message || "Invalid invite code.");
    } finally {
      setBusy(false);
    }
  }

  function handleCopyCode() {
    if (!activeHousehold?.invite_code) return;
    navigator.clipboard?.writeText(activeHousehold.invite_code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  if (!session) {
    return (
      <div className="family-panel">
        <div className="card-block">
          <div className="card-hero-icon"><IconCloud size={24} /></div>
          <h2>Family Sync</h2>
          <p className="muted-sm">
            Share live grocery lists, custom store layouts, and scanned barcodes across everyone&apos;s phones.
            {pendingJoinCode ? ` Sign in to join household code ${pendingJoinCode}.` : ""}
          </p>

          <div className="segmented-tabs">
            <button
              type="button"
              className={authMode === "signin" ? "active" : ""}
              onClick={() => { setAuthMode("signin"); setError(""); setMessage(""); }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={authMode === "signup" ? "active" : ""}
              onClick={() => { setAuthMode("signup"); setError(""); setMessage(""); }}
            >
              Create Account
            </button>
          </div>

          <form className="sheet-form" onSubmit={handleAuthSubmit}>
            {authMode === "signup" && (
              <label className="field">
                <span>Your name</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="e.g. Steven"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                />
              </label>
            )}

            <label className="field">
              <span>Email</span>
              <input
                type="email"
                className="text-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </label>

            {authMode !== "forgot" && (
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  className="text-input"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                />
              </label>
            )}

            {authMode === "signup" && (
              <label className="field">
                <span>Confirm password</span>
                <input
                  type="password"
                  className="text-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                />
              </label>
            )}

            {error && <div className="notice-box warn">{error}</div>}
            {message && <div className="notice-box info">{message}</div>}

            <button type="submit" className="btn btn-primary full-width" disabled={busy}>
              {busy
                ? "Working…"
                : authMode === "signup"
                ? "Create Account"
                : authMode === "forgot"
                ? "Send Reset Link"
                : "Sign In"}
            </button>

            <div className="auth-footer-links">
              {authMode === "signin" ? (
                <button type="button" className="text-btn" onClick={() => setAuthMode("forgot")}>
                  Forgot password?
                </button>
              ) : authMode === "forgot" ? (
                <button type="button" className="text-btn" onClick={() => setAuthMode("signin")}>
                  Back to sign in
                </button>
              ) : null}
            </div>
          </form>
        </div>

        <div className="card-block subtle-card">
          <span className="eyebrow">No account needed to try</span>
          <p className="muted-sm">
            Local mode saves everything on this device immediately—even offline. Your items stay safe and can be copied into a Household anytime after signing in.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="family-panel">
      <div className="card-block">
        <div className="account-row">
          <div>
            <span className="eyebrow">Signed in</span>
            <div className="account-email">{session.user.email}</div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onSignOut}>
            Sign Out
          </button>
        </div>
      </div>

      {activeHousehold && (
        <div className="card-block">
          <div className="card-hero-row">
            <div>
              <span className="eyebrow">Active Household</span>
              <h2>{activeHousehold.name}</h2>
            </div>
            <span className="live-pill">
              <span className="sync-dot synced" /> Live
            </span>
          </div>

          <div className="invite-code-row" style={{ marginTop: 12 }}>
            <div>
              <span className="muted-sm">Invite code</span>
              <div className="invite-code">{activeHousehold.invite_code}</div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleCopyCode}>
              {copiedCode ? <IconCheck size={16} /> : <IconCopy size={16} />}
              <span>{copiedCode ? "Copied" : "Copy"}</span>
            </button>
          </div>

          {households.length > 1 && (
            <label className="field" style={{ marginTop: 12 }}>
              <span>Switch household</span>
              <select
                className="text-input"
                value={activeHousehold.id}
                onChange={(e) => onSwitchHousehold(e.target.value)}
              >
                {households.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </label>
          )}

          {localItemsCount > 0 && (
            <div className="notice-box info" style={{ marginTop: 14 }}>
              <p>You have {localItemsCount} item(s) saved in local mode on this phone.</p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 8 }}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    const res = await onMigrateLocal();
                    setMessage(`Moved ${res.migratedItems} item(s) and ${res.migratedBarcodes} barcode(s) into ${activeHousehold.name}!`);
                  } catch (err) {
                    setError(err?.message || "Migration failed.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Import Local Items
              </button>
            </div>
          )}

          <div className="members-list">
            <span className="eyebrow"><IconUsers size={13} /> Members ({members.length})</span>
            {members.map((m) => (
              <div key={m.user_id} className="member-row">
                <span>{m.display_name}</span>
                <span className="pill-tag">{m.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="notice-box warn">{error}</div>}
      {message && <div className="notice-box info">{message}</div>}

      <div className="card-block">
        <h3>Join a Household</h3>
        <p className="muted-sm">Enter a family member&apos;s 6-character invite code.</p>
        <form className="sheet-form" onSubmit={handleJoin}>
          <label className="field">
            <span>Display name</span>
            <input
              type="text"
              className="text-input"
              placeholder="e.g. Steven"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
            />
          </label>
          <div className="inline-input-btn">
            <input
              type="text"
              className="text-input code-input"
              placeholder="ABC123"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
              maxLength={6}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || joinCode.length !== 6}>
              Join
            </button>
          </div>
        </form>
      </div>

      <div className="card-block">
        <h3>Create a New Household</h3>
        <p className="muted-sm">Starts with Aldi, Standard Grocery, Costco, and Target walking paths.</p>
        <form className="sheet-form" onSubmit={handleCreate}>
          <div className="inline-input-btn">
            <input
              type="text"
              className="text-input"
              placeholder="Household name"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              maxLength={80}
            />
            <button type="submit" className="btn btn-secondary" disabled={busy || !householdName.trim()}>
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
