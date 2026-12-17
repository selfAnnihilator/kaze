import { memo, useState, type ReactNode } from "react";
import { Folder, FolderOpen, LogIn, LogOut, RefreshCw, Trash2 } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { ensureMusicAccess, pickMusicFolder } from "../../presentation/mobile/androidBridge";
import { formatBytes, useAudioCache, useMetadataSettings, type MetadataKey } from "../../presentation/mobile/settings/useSettingsData";
import { UpdateCheck } from "../../presentation/mobile/settings/UpdateCheck";
import { setEffectsEnabled, useEffectsEnabled } from "../effectsPreference";
import { useInterfaceChoice } from "../interfaceChoice";
import { SkButton } from "../parts";
import { SettingRow, SettingsSection, Toggle } from "../screens/settingsParts";
import { TasteSettings } from "../screens/TasteSettings";
import type { SavedInterfaceStyle } from "../../presentation/interfaceShell";
import { BackBar } from "./PhoneChrome";

/** The phone's three looks. Spatial is a desktop interface, so it isn't offered here. */
const STYLES: readonly [SavedInterfaceStyle, string][] = [["brutalist", "Brutalist"], ["sakuga", "Sakuga"], ["sakuga-dark", "Sakuga Dark"]];

/** Settings (Figma F2): look, effects, online music, taste, folders, storage, account and updates. */
export const PhoneSettings = memo(function PhoneSettings({ c, onBack }: { c: AppViewsContext; onBack: () => void }) {
  return (
    <div className="skp-page">
      <BackBar title="Settings" onBack={onBack} />
      <div className="skp-scroll skp-stack skp-settings">
        <InterfaceStyle />
        <Effects />
        <OnlineMusic />
        <TasteSettings c={c} />
        <Folders c={c} />
        <Storage />
        <Account c={c} />
        <SettingsSection title="App updates" tag="更新"><UpdateCheck /></SettingsSection>
      </div>
    </div>
  );
});

function InterfaceStyle() {
  const { current, saving, error, select } = useInterfaceChoice();
  return (
    <SettingsSection title="Interface style" tag="画風">
      <div className="skp-styles" role="radiogroup" aria-label="Interface style" aria-busy={saving}>
        {STYLES.map(([style, label]) => (
          <button key={style} type="button" role="radio" aria-checked={current === style} className={`skp-style skp-style--${style}`}
            onClick={() => void select(style)}>
            <span className="skp-style-preview" aria-hidden="true"><span /><span /></span>
            <strong>{label}</strong>
          </button>
        ))}
      </div>
      <p className="sk-note" role={error ? "alert" : "status"}>{error || (saving ? "Saving…" : "Your song keeps playing when you switch.")}</p>
    </SettingsSection>
  );
}

function Effects() {
  const effects = useEffectsEnabled();
  return (
    <SettingsSection title="Effects" tag="動き">
      <SettingRow label="Impact effects" note="Bursts and sound-effect words when you tap a control">
        <Toggle on={effects} label="Impact effects" onChange={setEffectsEnabled} />
      </SettingRow>
      <p className="sk-note">Effects stay off while your phone asks for reduced motion.</p>
    </SettingsSection>
  );
}

function OnlineMusic() {
  const m = useMetadataSettings();
  const row = (key: MetadataKey, label: string, note: string) => (
    <SettingRow key={key} label={label} note={note}>
      <Toggle on={m.prefs?.[key] ?? true} label={label} disabled={m.busy || !m.prefs} onChange={() => m.toggle(key)} />
    </SettingRow>
  );
  return (
    <SettingsSection title="Online music" tag="配信">
      {row("enable_jiosaavn", "Enable online music", "Stream and download from JioSaavn")}
      {row("auto_fill_metadata", "Fill missing artwork & details", "Automatically, while you listen")}
      {row("enable_lastfm_similarity", "Find similar artists with Last.fm", "Improves Flow and For You")}
      {m.note && <p className={m.note.error ? "sk-error" : "sk-note"} role={m.note.error ? "alert" : "status"}>{m.note.text}</p>}
    </SettingsSection>
  );
}

function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = async (work: () => Promise<unknown>, failed: string) => {
    setBusy(true);
    setError(null);
    try { await work(); } catch { setError(failed); } finally { setBusy(false); }
  };
  return { busy, error, act };
}

function Folders({ c }: { c: AppViewsContext }) {
  const { busy, error, act } = useBusy();
  const folders = c.onboardingStatus?.configured_folders ?? [];
  const pick = () => void act(async () => { const picked = await pickMusicFolder(); if (picked) await c.handleAddFolder(picked); }, "Couldn’t add this folder.");
  const rescan = () => void act(async () => { await ensureMusicAccess(); await c.handleRescanLibrary(); }, "Couldn’t start the scan.");
  return (
    <SettingsSection title="Music folders" tag="書庫">
      {folders.length === 0 && <p className="sk-note">No music folders yet. Choose the folder that holds your songs.</p>}
      <ul className="sk-folders">
        {folders.map((f) => (
          <li key={f.id} className="sk-folder">
            <Folder size={19} aria-hidden="true" />
            <span className="sk-setting-text"><strong>{f.path}</strong><span>{f.track_count} songs</span></span>
            <button type="button" className="sk-icon-plain" aria-label={`Remove folder ${f.path}`} disabled={busy}
              onClick={() => void act(() => c.handleRemoveFolder(f.id), "Couldn’t remove this folder.")}><Trash2 size={17} /></button>
          </li>
        ))}
      </ul>
      <Buttons>
        <SkButton size="sm" tone="primary" disabled={busy} onClick={pick} fx="select"><FolderOpen size={16} /> Choose a folder</SkButton>
        <SkButton size="sm" disabled={busy || c.isScanning} onClick={rescan} fx="press"><RefreshCw size={16} /> {c.isScanning ? "Scanning…" : "Rescan"}</SkButton>
      </Buttons>
      {error && <p className="sk-error" role="alert">{error}</p>}
    </SettingsSection>
  );
}

function Storage() {
  const s = useAudioCache();
  const used = s.cache?.total_size_bytes ?? 0;
  return (
    <SettingsSection title="Storage" tag="容量">
      <SettingRow label="Temporary audio" note={s.cache ? `${formatBytes(used)} in ${s.cache.file_count} files. Clearing never touches your library or downloads.` : "Usage unavailable"}>
        <SkButton size="sm" disabled={s.busy || !used} onClick={() => void s.clear()} fx="press">{s.busy ? "Clearing…" : "Clear"}</SkButton>
      </SettingRow>
    </SettingsSection>
  );
}

function Account({ c }: { c: AppViewsContext }) {
  const { busy, error, act } = useBusy();
  const user = c.currentUser;
  if (!user) return (
    <SettingsSection title="Account" tag="帳">
      <SettingRow label="Listening as a guest" note="Sign in to sync likes and playlists">
        <SkButton size="sm" tone="primary" onClick={() => c.setIsAuthModalOpen(true)} fx="select"><LogIn size={16} /> Sign in</SkButton>
      </SettingRow>
    </SettingsSection>
  );
  return (
    <SettingsSection title="Account" tag="帳">
      <SettingRow label={user.display_name || user.username} note={`@${user.username} · synced across your devices`} />
      <Buttons>
        <SkButton size="sm" disabled={busy} onClick={() => void act(() => c.handleLogout("device"), "Couldn’t log out. Try again.")}><LogOut size={16} /> Log out</SkButton>
        <SkButton size="sm" tone="ghost" disabled={busy} onClick={() => void act(() => c.handleLogout("all"), "Couldn’t log out. Try again.")}>All devices</SkButton>
      </Buttons>
      {error && <p className="sk-error" role="alert">{error}</p>}
    </SettingsSection>
  );
}

const Buttons = ({ children }: { children: ReactNode }) => <div className="skp-list-actions">{children}</div>;
