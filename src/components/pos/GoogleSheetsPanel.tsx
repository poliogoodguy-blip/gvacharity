import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Unlink,
  Upload,
} from 'lucide-react';
import { USER_SHEET_URL } from '../../data/initialCatalog';
import {
  APPS_SCRIPT_CODE,
  DEFAULT_SHEET_TITLE,
  parseSpreadsheetId,
} from '../../lib/googleSheets';
import { StoreConfig } from '../../types/pos';

export type SheetSyncState = 'idle' | 'syncing' | 'synced' | 'error' | 'auth_expired';

interface GoogleSheetsPanelProps {
  googleUser: User | null;
  hasToken: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  config: StoreConfig;
  productCount: number;
  autoSyncEnabled: boolean;
  syncState: SheetSyncState;
  syncMessage: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveManualSheetLink: (sheetUrl: string, spreadsheetId: string) => Promise<void>;
  onConnectBridge: (scriptUrl: string, sheetUrl: string, spreadsheetId: string) => Promise<void>;
  onDisconnectBridge: () => Promise<void>;
  onCreateSpreadsheet: () => Promise<void>;
  onConnectExisting: (spreadsheetId: string) => Promise<void>;
  onPushToSheet: () => Promise<void>;
  onPullFromSheet: () => Promise<void>;
  onPublicPull: () => Promise<void>;
  onToggleAutoSync: (enabled: boolean) => void;
  onDisconnectSheet: () => Promise<void>;
}

type ConfirmKind =
  | { type: 'save_link'; sheetUrl: string; spreadsheetId: string }
  | { type: 'connect_bridge'; scriptUrl: string; sheetUrl: string; spreadsheetId: string }
  | { type: 'disconnect_bridge' }
  | { type: 'create' }
  | { type: 'connect'; spreadsheetId: string }
  | { type: 'push' }
  | { type: 'pull' }
  | { type: 'public_pull' }
  | { type: 'autosync_on' }
  | { type: 'disconnect' };

export const GoogleSheetsPanel: React.FC<GoogleSheetsPanelProps> = ({
  googleUser,
  hasToken,
  isSigningIn,
  authNotice,
  config,
  productCount,
  autoSyncEnabled,
  syncState,
  syncMessage,
  onSignIn,
  onSignOut,
  onSaveManualSheetLink,
  onConnectBridge,
  onDisconnectBridge,
  onCreateSpreadsheet,
  onConnectExisting,
  onPushToSheet,
  onPullFromSheet,
  onPublicPull,
  onToggleAutoSync,
  onDisconnectSheet,
}) => {
  const [sheetUrlDraft, setSheetUrlDraft] = useState(
    config.googleSheetUrl || USER_SHEET_URL
  );
  const [bridgeUrlDraft, setBridgeUrlDraft] = useState(
    config.googleAppsScriptUrl || ''
  );
  const [copiedScript, setCopiedScript] = useState(false);
  const [showOAuthAlt, setShowOAuthAlt] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSheetUrlDraft(config.googleSheetUrl || USER_SHEET_URL);
  }, [config.googleSheetUrl]);

  useEffect(() => {
    setBridgeUrlDraft(config.googleAppsScriptUrl || '');
  }, [config.googleAppsScriptUrl]);

  const hasBridge = Boolean(config.googleAppsScriptUrl);
  const isLinked = Boolean(config.googleSheetId);
  const activeSheetUrl =
    config.googleSheetUrl ||
    (config.googleSheetId
      ? `https://docs.google.com/spreadsheets/d/${config.googleSheetId}/edit`
      : USER_SHEET_URL);

  const lastSyncLabel =
    config.googleSheetLastSyncMs && config.googleSheetLastSyncMs > 0
      ? new Date(config.googleSheetLastSyncMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : null;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      setInputError('Clipboard blocked — please select and copy the script text manually.');
    }
  };

  const handleConfirm = async () => {
    if (!confirm || busy) return;
    setBusy(true);
    try {
      if (confirm.type === 'save_link') {
        await onSaveManualSheetLink(confirm.sheetUrl, confirm.spreadsheetId);
      } else if (confirm.type === 'connect_bridge') {
        await onConnectBridge(
          confirm.scriptUrl,
          confirm.sheetUrl,
          confirm.spreadsheetId
        );
      } else if (confirm.type === 'disconnect_bridge') {
        await onDisconnectBridge();
      } else if (confirm.type === 'create') {
        await onCreateSpreadsheet();
      } else if (confirm.type === 'connect') {
        await onConnectExisting(confirm.spreadsheetId);
      } else if (confirm.type === 'push') {
        await onPushToSheet();
      } else if (confirm.type === 'pull') {
        await onPullFromSheet();
      } else if (confirm.type === 'public_pull') {
        await onPublicPull();
      } else if (confirm.type === 'autosync_on') {
        onToggleAutoSync(true);
      } else if (confirm.type === 'disconnect') {
        await onDisconnectSheet();
      }
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const renderGoogleSignInButton = (label = 'Sign in with Google') => (
    <button
      type="button"
      disabled={isSigningIn}
      onClick={onSignIn}
      className="inline-flex h-10 items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F8FAFC] active:scale-[0.99] disabled:opacity-60"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{isSigningIn ? 'Signing in...' : label}</span>
    </button>
  );

  return (
    <div className="rounded-2xl border border-[#263B63] bg-[#13203A] p-4 sm:p-5">
      {/* Header + Always-Visible Direct Link to Online Google Spreadsheet */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#34D399]">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F1F5F9] sm:text-base">
              Online Google Spreadsheet Sync
            </h3>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Values-only 2-way sync (keeps your font, colors &amp; layout · no images).
            </p>
          </div>
        </div>

        <a
          href={activeSheetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#34D399] px-3.5 py-2 text-xs font-bold text-[#0B1324] hover:bg-[#6EE7B7]"
        >
          <span>Open Online Google Sheet</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Inline status / error notice */}
      {(authNotice || syncMessage || inputError) && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            inputError || syncState === 'error' || syncState === 'auth_expired' || authNotice
              ? 'border-[#FB7185]/35 bg-[#FB7185]/12 text-[#FB7185]'
              : syncState === 'syncing'
              ? 'border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]'
              : 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
          }`}
        >
          {syncState === 'syncing' ? (
            <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : inputError || syncState === 'error' || syncState === 'auth_expired' || authNotice ? (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{inputError || authNotice || syncMessage}</span>
        </div>
      )}

      {/* Manual Sheet Link Bar (always editable inside the website!) */}
      <div className="mt-4 rounded-xl border border-[#263B63] bg-[#0B1324] p-3.5">
        <label className="block text-xs font-semibold text-[#F1F5F9]">
          Your Online Google Sheet Link
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={sheetUrlDraft}
            onChange={(e) => {
              setSheetUrlDraft(e.target.value);
              setInputError(null);
            }}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            className="flex-1 rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const id = parseSpreadsheetId(sheetUrlDraft);
              if (!id || id.length < 15) {
                setInputError('Please enter a valid Google Sheets URL or Spreadsheet ID.');
                return;
              }
              const normalizedUrl = `https://docs.google.com/spreadsheets/d/${id}/edit`;
              setConfirm({ type: 'save_link', sheetUrl: normalizedUrl, spreadsheetId: id });
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/50 bg-[#1B2C4D] px-3.5 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0B1324]"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Save Sheet Link</span>
          </button>
        </div>
      </div>

      {/* SECTION A: Direct Auto-Sync Bridge (No Login Popup / Never Blocked!) */}
      <div className="mt-3 rounded-xl border border-[#34D399]/35 bg-[#0B1324] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  hasBridge && autoSyncEnabled
                    ? 'bg-[#34D399]'
                    : hasBridge
                    ? 'bg-[#FBBF24]'
                    : 'bg-[#64748B]'
                }`}
              />
              <h4 className="text-sm font-semibold text-[#F1F5F9]">
                Direct Auto-Sync Bridge (No Google Login Needed)
              </h4>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {hasBridge
                ? autoSyncEnabled
                  ? `Connected & auto-syncing both ways every 12s${
                      lastSyncLabel ? ` · Last synced ${lastSyncLabel}` : ''
                    }`
                  : 'Connected (paused) — toggle Auto-Sync or Push/Pull below.'
                : 'Works even when Google Sign-In says "blocked". Set up once (30 seconds) and your whole team syncs automatically.'}
            </p>
          </div>

          {hasBridge && (
            <button
              type="button"
              onClick={() => setConfirm({ type: 'disconnect_bridge' })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#263B63] bg-[#13203A] px-2.5 py-1.5 text-[11px] font-semibold text-[#94A3B8] hover:border-[#FB7185] hover:text-[#FB7185]"
            >
              <Unlink className="h-3 w-3" />
              <span>Remove Bridge</span>
            </button>
          )}
        </div>

        {!hasBridge ? (
          <div className="mt-3 space-y-2.5 border-t border-[#263B63]/70 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#13203A] px-3 py-2 text-xs text-[#CBD5E1]">
              <span>
                <strong>1.</strong> Open your Google Sheet → <strong>Extensions</strong> →{' '}
                <strong>Apps Script</strong>, paste this script, click{' '}
                <strong>Deploy → New deployment → Web app</strong> (Who has access:{' '}
                <strong className="text-[#34D399]">Anyone</strong>).
              </span>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-bold text-[#0B1324] hover:bg-[#7DD3FC]"
              >
                {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedScript ? 'Copied Script!' : 'Copy Sync Script'}</span>
              </button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={bridgeUrlDraft}
                onChange={(e) => {
                  setBridgeUrlDraft(e.target.value);
                  setInputError(null);
                }}
                placeholder="2. Paste Web app URL: https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#34D399] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const cleanBridge = bridgeUrlDraft.trim();
                  if (
                    !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(
                      cleanBridge
                    )
                  ) {
                    setInputError(
                      'Paste the Web app URL ending in /exec (starts with https://script.google.com/macros/s/...).'
                    );
                    return;
                  }
                  const sheetId =
                    parseSpreadsheetId(sheetUrlDraft) || config.googleSheetId || '';
                  const normalizedUrl = sheetId
                    ? `https://docs.google.com/spreadsheets/d/${sheetId}/edit`
                    : sheetUrlDraft.trim();
                  setConfirm({
                    type: 'connect_bridge',
                    scriptUrl: cleanBridge,
                    sheetUrl: normalizedUrl,
                    spreadsheetId: sheetId,
                  });
                }}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#34D399] px-4 py-2 text-xs font-bold text-[#0B1324] hover:bg-[#6EE7B7]"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Connect &amp; Auto-Sync</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#263B63]/70 pt-3">
            <button
              type="button"
              onClick={() => {
                if (autoSyncEnabled) {
                  onToggleAutoSync(false);
                } else {
                  setConfirm({ type: 'autosync_on' });
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                autoSyncEnabled
                  ? 'bg-[#34D399] text-[#0B1324] hover:bg-[#6EE7B7]'
                  : 'border border-[#34D399]/50 bg-[#34D399]/12 text-[#34D399] hover:bg-[#34D399] hover:text-[#0B1324]'
              }`}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  syncState === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>{autoSyncEnabled ? 'Auto-Sync ON' : 'Enable Auto-Sync'}</span>
            </button>

            <button
              type="button"
              disabled={syncState === 'syncing'}
              onClick={() => setConfirm({ type: 'push' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#1B2C4D] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-[#263B63] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Push to Sheet Now</span>
            </button>

            <button
              type="button"
              disabled={syncState === 'syncing'}
              onClick={() => setConfirm({ type: 'pull' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#1B2C4D] px-3 py-2 text-xs font-semibold text-[#F1F5F9] hover:bg-[#263B63] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Pull from Sheet Now</span>
            </button>

            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-2 text-xs font-semibold text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
            >
              {copiedScript ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedScript ? 'Copied Updated Script!' : 'Copy Updated Script'}</span>
            </button>
            <p className="w-full text-[11px] text-[#94A3B8]">
              When updating the script: paste into <strong>Apps Script</strong>, then click{' '}
              <strong>Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy</strong>{' '}
              so both <strong>Per Product</strong> &amp; <strong>All</strong> tabs sync live.
            </p>
          </div>
        )}
      </div>

      {/* SECTION B: Quick Public Read-Only Pull + Optional Google Sign-In */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263B63] bg-[#0B1324] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {isLinked && (
            <button
              type="button"
              disabled={syncState === 'syncing'}
              onClick={() => setConfirm({ type: 'public_pull' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 px-3 py-1.5 text-xs font-semibold text-[#34D399] hover:bg-[#34D399] hover:text-[#0B1324] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pull Public Sheet (No Login)</span>
            </button>
          )}

          {!hasToken ? (
            renderGoogleSignInButton('Google Account Sync')
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#34D399]">
                Signed in: {googleUser?.email}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 rounded-lg border border-[#263B63] bg-[#13203A] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>

        {hasToken && (
          <button
            type="button"
            onClick={() => setShowOAuthAlt((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8]"
          >
            <span>Google Account Actions</span>
            {showOAuthAlt ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {hasToken && showOAuthAlt && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#263B63] bg-[#0B1324] p-3">
          {!hasBridge && isLinked && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (autoSyncEnabled) onToggleAutoSync(false);
                  else setConfirm({ type: 'autosync_on' });
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  autoSyncEnabled
                    ? 'bg-[#34D399] text-[#0B1324]'
                    : 'border border-[#34D399]/50 text-[#34D399]'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{autoSyncEnabled ? 'Auto-Sync ON' : 'Enable Auto-Sync'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirm({ type: 'push' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#1B2C4D] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9]"
              >
                <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Push via Google Login</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirm({ type: 'pull' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#1B2C4D] px-3 py-1.5 text-xs font-semibold text-[#F1F5F9]"
              >
                <Download className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Pull via Google Login</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setConfirm({ type: 'create' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#13203A] px-3 py-1.5 text-xs font-semibold text-[#38BDF8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Brand New Sheet</span>
          </button>
          {isLinked && (
            <button
              type="button"
              onClick={() => {
                const parsedId = parseSpreadsheetId(sheetUrlDraft);
                if (parsedId.length >= 15) {
                  setConfirm({ type: 'connect', spreadsheetId: parsedId });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#263B63] bg-[#13203A] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1]"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Sync to Saved Link</span>
            </button>
          )}
          {isLinked && (
            <button
              type="button"
              onClick={() => setConfirm({ type: 'disconnect' })}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#FB7185]"
            >
              <Unlink className="h-3.5 w-3.5" />
              <span>Clear Sheet Link</span>
            </button>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/75 p-4 backdrop-blur-sm"
          onClick={() => !busy && setConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#263B63] bg-[#13203A] p-5 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#F1F5F9]">
              {confirm.type === 'save_link'
                ? 'Save this Google Sheet link?'
                : confirm.type === 'connect_bridge'
                ? 'Connect & push POS data to Google Sheet?'
                : confirm.type === 'disconnect_bridge'
                ? 'Remove Direct Auto-Sync Bridge?'
                : confirm.type === 'create'
                ? `Create new "${DEFAULT_SHEET_TITLE}" spreadsheet?`
                : confirm.type === 'connect'
                ? 'Connect and push to this Google Sheet?'
                : confirm.type === 'push'
                ? 'Push POS data to Google Sheet?'
                : confirm.type === 'pull' || confirm.type === 'public_pull'
                ? 'Pull edits from Google Sheet?'
                : confirm.type === 'autosync_on'
                ? 'Enable live 2-way auto-sync?'
                : 'Clear linked Google Sheet?'}
            </h3>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              {confirm.type === 'save_link'
                ? 'Saves this online Google Sheet link for the whole team so clicking "Open Online Google Sheet" opens it directly.'
                : confirm.type === 'connect_bridge'
                ? `Connects your sheet bridge, writes ${productCount} items into both "Per Product" and "All" tabs (Category, Product Name, Original Price, Selling Price, Total Stock, Order(s) — no images, styling untouched), and enables 2-way auto-sync for all devices.`
                : confirm.type === 'disconnect_bridge'
                ? 'Stops automatic bridge sync. Your Google Sheet data and file stay untouched.'
                : confirm.type === 'create'
                ? `Creates a brand new two-tab spreadsheet "${DEFAULT_SHEET_TITLE}" ("Per Product" & "All") with ${productCount} items (no images).`
                : confirm.type === 'connect'
                ? `Writes ${productCount} items to both tabs in your spreadsheet while keeping all your styling intact.`
                : confirm.type === 'push'
                ? `Writes ${productCount} items into "Per Product" and "All" tabs without changing your font, colors, dropdowns, or existing formulas, and without adding images.`
                : confirm.type === 'public_pull'
                ? 'Reads your public spreadsheet and updates matching items in the POS while keeping all product images.'
                : confirm.type === 'pull'
                ? 'Reads changes from your Google Sheet and updates matching items in the POS while keeping all product images.'
                : confirm.type === 'autosync_on'
                ? 'Website changes automatically push to Google Sheets, and Google Sheet edits automatically pull back every 12 seconds.'
                : 'Clears the saved spreadsheet link from this POS. Your Google Sheet file stays safe.'}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="rounded-xl border border-[#263B63] bg-[#0B1324] px-4 py-2 text-sm font-semibold text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-[#0B1324] disabled:opacity-60 ${
                  confirm.type === 'disconnect' || confirm.type === 'disconnect_bridge'
                    ? 'bg-[#FB7185]'
                    : 'bg-[#34D399] hover:bg-[#6EE7B7]'
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {busy
                    ? 'Working...'
                    : confirm.type === 'disconnect' || confirm.type === 'disconnect_bridge'
                    ? 'Remove'
                    : 'Confirm'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
