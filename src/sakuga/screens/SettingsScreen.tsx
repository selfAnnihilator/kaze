import { memo, useEffect, useState, type FormEvent } from "react";
import { Camera, Folder, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { RemoteAudioCacheStats } from "../../types";
import { dispatchCommand, executeQuery } from "../../services/api";
import { getAutostart, setAutostart } from "../../services/desktopStartup";
import { setEffectsEnabled, useEffectsEnabled } from "../effectsPreference";
import { SkButton } from "../parts";
import { Choice, formatBytes, SettingRow, SettingsSection, Toggle } from "./settingsParts";
import { TasteSettings } from "./TasteSettings";
import { useProfilePhoto as usePhoto } from "../../hooks/useProfilePhoto";

/** Settings (Figma "Settings"): look, motion, window, library and account. */
export const SettingsScreen = memo(function SettingsScreen({ c }: { c: AppViewsContext }) {
  return (
    <div className="sk-screen sk-settings">
      <header className="sk-screen-head">
        <h1>Settings <span className="sk-sfx sk-sfx--inline" lang="ja" aria-hidden="true">カチッ</span></h1>
      </header>
      <div className="sk-settings-columns">
        <div className="sk-settings-column">
          <SettingsSection title="Interface style" tag="画風">
            <div role="radiogroup" aria-label="Interface style" className="sk-choices">
              <Choice label="Sakuga" note="Light paper, ink lines, anime impact effects" selected />
            </div>
            <p className="sk-note">This experimental build has only the Sakuga interface.</p>
          </SettingsSection>
          <MotionSettings />
          <TasteSettings c={c} />
        </div>
        <div className="sk-settings-column">
          <WindowSettings c={c} />
          <LibrarySettings c={c} />
          <AccountSettings c={c} />
        </div>
      </div>
    </div>
  );
});

function MotionSettings() {
  const effects = useEffectsEnabled();
  return (
    <SettingsSection title="Motion" tag="動き">
      <SettingRow label="Impact effects" note="Bursts, smoke and sound-effect words when you use a control">
        <Toggle on={effects} label="Impact effects" onChange={setEffectsEnabled} />
      </SettingRow>
      <p className="sk-note">Effects also stay off while your system asks for reduced motion.</p>
    </SettingsSection>
  );
}

function WindowSettings({ c }: { c: AppViewsContext }) {
  const [closeToTray, setCloseToTray] = useState(c.settings.close_button_behavior !== "quit_app");
  const [login, setLogin] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setCloseToTray(c.settings.close_button_behavior !== "quit_app"), [c.settings.close_button_behavior]);
  useEffect(() => { getAutostart().then(setLogin).catch(() => setLogin(null)); }, []);
  const saveClose = async (next: boolean) => {
    setError(null);
    setCloseToTray(next);
    try {
      await dispatchCommand({ command: "SetCloseButtonBehavior", payload: { behavior: next ? "minimize_to_tray" : "quit_app" } });
      await c.fetchSettings();
    } catch {
      setCloseToTray(!next);
      setError("Couldn't save the close behavior. Try again.");
    }
  };
  const saveLogin = async (next: boolean) => {
    setError(null);
    try {
      setLogin(await setAutostart(next));
    } catch {
      setError("Couldn't change login startup. Try again.");
    }
  };
  return (
    <SettingsSection title="Window" tag="窓">
      <SettingRow label="Close button minimizes to tray" note="Keep music playing after closing the window">
        <Toggle on={closeToTray} label="Close button minimizes to tray" onChange={(v) => void saveClose(v)} />
      </SettingRow>
      <SettingRow label="Start in tray on login" note={login === null ? "Available in the desktop app" : "Open quietly when you sign in"}>
        <Toggle on={!!login} label="Start in tray on login" disabled={login === null} onChange={(v) => void saveLogin(v)} />
      </SettingRow>
      {error && <p className="sk-error" role="alert">{error}</p>}
    </SettingsSection>
  );
}

function LibrarySettings({ c }: { c: AppViewsContext }) {
  const folders = c.onboardingStatus?.configured_folders ?? [];
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cache, setCache] = useState<RemoteAudioCacheStats | null>(null);
  useEffect(() => {
    executeQuery({ query: "GetRemoteAudioCacheStats" })
      .then((r) => { const v = ((r as { data?: RemoteAudioCacheStats })?.data ?? r) as RemoteAudioCacheStats; if (typeof v?.total_size_bytes === "number") setCache(v); })
      .catch(() => setCache(null));
  }, []);
  const run = async (action: () => Promise<void>, message: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await action(); } catch { setError(message); } finally { setBusy(false); }
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (path.trim()) void run(async () => { await c.handleAddFolder(path.trim()); setPath(""); }, "Couldn't add this folder. Check the path.");
  };
  const clear = () => run(async () => { await dispatchCommand({ command: "ClearRemoteAudioCache" }); setCache((v) => v && { ...v, total_size_bytes: 0, file_count: 0 }); }, "Couldn't clear temporary audio.");
  return (
    <SettingsSection title="Library & storage" tag="書庫">
      <ul className="sk-folders">
        {folders.map((f) => (
          <li key={f.id} className="sk-folder">
            <Folder size={20} aria-hidden="true" />
            <span className="sk-setting-text"><strong title={f.path}>{f.path}</strong><span>{f.track_count} songs</span></span>
            <button type="button" className="sk-icon-plain" aria-label={`Remove folder ${f.path}`} disabled={busy}
              onClick={() => void run(() => c.handleRemoveFolder(f.id), "Couldn't remove this folder.")}><Trash2 size={17} /></button>
          </li>
        ))}
      </ul>
      <form className="sk-inline-form" onSubmit={add}>
        <input className="sk-input" aria-label="Folder path" placeholder="/path/to/music" value={path} onChange={(e) => setPath(e.target.value)} />
        <SkButton type="submit" size="sm" disabled={busy || !path.trim()} fx="select"><Plus size={16} /> Add folder</SkButton>
        <SkButton size="sm" disabled={busy || c.isScanning} onClick={() => void run(c.handleRescanLibrary, "Couldn't start a rescan.")} fx="press">
          <RefreshCw size={16} /> {c.isScanning ? "Scanning…" : "Rescan"}
        </SkButton>
      </form>
      <SettingRow label="Temporary audio" note={cache ? `${formatBytes(cache.total_size_bytes)} used` : "Usage unavailable"}>
        <SkButton size="sm" disabled={busy || !cache?.total_size_bytes} onClick={() => void clear()} fx="press">Clear</SkButton>
      </SettingRow>
      {error && <p className="sk-error" role="alert">{error}</p>}
    </SettingsSection>
  );
}

function AccountSettings({ c }: { c: AppViewsContext }) {
  const user = c.currentUser;
  const [error, setError] = useState<string | null>(null);
  const logOut = async (scope: "device" | "all") => {
    setError(null);
    try { await c.handleLogout(scope); } catch { setError("Couldn't log out. Try again."); }
  };
  return (
    <SettingsSection title="Account" tag="帳">
      {user && <PhotoRow c={c} />}
      {user ? (
        <SettingRow label={`Signed in as ${user.display_name || user.username}`} note="Synced across your devices">
          <div className="sk-row-actions">
            <SkButton size="sm" tone="ghost" className="sk-danger" onClick={() => void logOut("device")}><LogOut size={16} /> Log out</SkButton>
            <SkButton size="sm" tone="ghost" onClick={() => void logOut("all")}>All devices</SkButton>
          </div>
        </SettingRow>
      ) : (
        <SettingRow label="Not signed in" note="Sign in to sync likes and playlists">
          <SkButton size="sm" tone="primary" onClick={() => c.setIsAuthModalOpen(true)} fx="select">Sign in</SkButton>
        </SettingRow>
      )}
      {error && <p className="sk-error" role="alert">{error}</p>}
    </SettingsSection>
  );
}

/** Your profile photo: change it from a file, or remove it. */
function PhotoRow({ c }: { c: AppViewsContext }) {
  const photo = usePhoto(c);
  const url = c.currentUser?.avatar_data_url;
  const name = c.currentUser?.display_name || c.currentUser?.username || "K";
  return (
    <div className="sk-photo-row">
      <span className="sk-avatar sk-avatar--lg">{url ? <img src={url} alt="" /> : name.slice(0, 1).toUpperCase()}</span>
      <span className="sk-setting-text"><strong>Profile photo</strong><span>{photo.error || "Shown on your profile and the top bar"}</span></span>
      <div className="sk-row-actions">
        <SkButton size="sm" disabled={photo.busy} onClick={photo.choose} fx="press"><Camera size={16} /> {url ? "Change photo" : "Add photo"}</SkButton>
        {url && <SkButton size="sm" disabled={photo.busy} onClick={photo.remove}>Remove</SkButton>}
      </div>
      <input ref={photo.input} type="file" accept="image/*" hidden onChange={photo.picked} />
    </div>
  );
}
