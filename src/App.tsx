/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  Camera,
  Check,
  FileSpreadsheet,
  Lock,
  Package,
  Pencil,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { PasswordGate } from './components/PasswordGate';
import { CameraCaptureModal } from './components/pos/CameraCaptureModal';
import { ErrorBoundary } from './components/pos/ErrorBoundary';
import {
  GoogleSheetsPanel,
  SheetSyncState,
} from './components/pos/GoogleSheetsPanel';
import { InventoryTab } from './components/pos/InventoryTab';
import { CozyArtSvg } from './components/pos/ProductVisual';
import { ReportTab } from './components/pos/ReportTab';
import { SalesTab } from './components/pos/SalesTab';
import {
  DEFAULT_STORE_CONFIG,
  formatKHR,
  formatUSD,
  POS_CATEGORIES,
  USER_SHEET_URL,
} from './data/initialCatalog';
import { testFirestoreConnection } from './lib/firebase';
import {
  clearGoogleAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from './lib/googleAuth';
import {
  computeCatalogSyncHash,
  createGvaSpreadsheet,
  DEFAULT_TAB_NAME,
  diffSheetRowsIntoProducts,
  loadTabBaseline,
  mergeTwoTabRows,
  pullCatalogFromPublicSheet,
  pullCatalogFromSheet,
  pullFromBridge,
  pushToBridge,
  resolveExistingTab,
  saveTabBaseline,
  saveTabBaselineFromProducts,
  SheetsAuthError,
  syncValuesOnlyToSheet,
} from './lib/googleSheets';
import {
  addShiftNote,
  bulkAddStockOnline,
  bulkDeleteProductsOnline,
  bulkUpsertProducts,
  ensureStoreSeeded,
  incrementProductSold,
  incrementProductStock,
  incrementTipOnline,
  patchStoreConfig,
  removeProduct,
  removeShiftNote,
  resetAllSalesOnline,
  restoreDefaultCatalogOnline,
  setProductStockOnline,
  subscribeProducts,
  subscribeShiftNotes,
  subscribeStoreConfig,
  upsertProduct,
} from './lib/posStore';
import {
  PosCategory,
  PosProduct,
  PosTabId,
  ShiftNote,
  StoreConfig,
  SyncStatus,
} from './types/pos';

export default function App() {
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    return !sessionStorage.getItem('gva_pos_unlocked_v2');
  });

  const [activeTab, setActiveTab] = useState<PosTabId>('sales');
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [config, setConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [notes, setNotes] = useState<ShiftNote[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [syncError, setSyncError] = useState<string | null>(null);

  // Search toggle & global search query
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Floating Pencil Edit Mode + Multi-select
  const [editMode, setEditMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Quick Add Item Modal (triggered from Edit Mode or Add Product button)
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newCat, setNewCat] = useState<PosCategory>('Foods');
  const [newOrigPrice, setNewOrigPrice] = useState<string>('');
  const [newPrice, setNewPrice] = useState<string>('2000');
  const [newStock, setNewStock] = useState<string>('20');
  const [newUnit, setNewUnit] = useState<string>('pc');
  const [newImageUrl, setNewImageUrl] = useState<string>('');
  const [newCameraOpen, setNewCameraOpen] = useState<boolean>(false);

  // Google Sheets Two-Way Sync (in-memory OAuth token only)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState<boolean>(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(false);
  const [sheetSyncState, setSheetSyncState] = useState<SheetSyncState>('idle');
  const [sheetSyncMessage, setSheetSyncMessage] = useState<string | null>(null);

  const syncBusyRef = useRef(false);
  const lastPushedHashRef = useRef('');
  const pushTimerRef = useRef<number | null>(null);
  const bridgeAutoInitializedRef = useRef(false);
  const bridgeNeedsV2UpdateRef = useRef(false);
  const initialSheetPullDoneRef = useRef(false);
  const productsRef = useRef<PosProduct[]>(products);
  const configRef = useRef<StoreConfig>(config);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    if (config.googleAppsScriptUrl && !bridgeAutoInitializedRef.current) {
      bridgeAutoInitializedRef.current = true;
      setAutoSyncEnabled(true);
    } else if (!config.googleAppsScriptUrl) {
      bridgeAutoInitializedRef.current = false;
    }
  }, [config.googleAppsScriptUrl]);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        if (!configRef.current.googleAppsScriptUrl) {
          setAutoSyncEnabled(false);
        }
      }
    );
    return unsub;
  }, []);

  // Connect to Firebase Firestore & subscribe live across all devices/browsers
  useEffect(() => {
    let active = true;
    let unsubConfig: (() => void) | undefined;
    let unsubProducts: (() => void) | undefined;
    let unsubNotes: (() => void) | undefined;

    const handleSubError = (err: unknown) => {
      if (!active) return;
      setSyncStatus('error');
      setSyncError(
        err instanceof Error ? err.message : 'Unable to sync with cloud database.'
      );
      setIsLoading(false);
    };

    const boot = async () => {
      try {
        const connected = await testFirestoreConnection();
        if (!active) return;
        if (!connected) {
          setSyncStatus('offline');
          setIsLoading(false);
          return;
        }

        await ensureStoreSeeded();
        if (!active) return;

        unsubConfig = subscribeStoreConfig((nextCfg) => {
          if (!active) return;
          setConfig(nextCfg);
          setSyncStatus('synced');
          setSyncError(null);
        }, handleSubError);

        unsubProducts = subscribeProducts((nextProducts) => {
          if (!active) return;
          setProducts(nextProducts);
          setIsLoading(false);
          setSyncStatus('synced');
          setSyncError(null);
        }, handleSubError);

        unsubNotes = subscribeShiftNotes((nextNotes) => {
          if (!active) return;
          setNotes(nextNotes);
        }, handleSubError);
      } catch (err) {
        handleSubError(err);
      }
    };

    boot();

    return () => {
      active = false;
      unsubConfig?.();
      unsubProducts?.();
      unsubNotes?.();
    };
  }, []);

  const runCloudWrite = useCallback(async (fn: () => Promise<void>) => {
    setSyncStatus('saving');
    setSyncError(null);
    try {
      await fn();
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(
        err instanceof Error ? err.message : 'Cloud save failed.'
      );
    }
  }, []);

  const handleSheetsError = useCallback((err: unknown) => {
    if (err instanceof SheetsAuthError) {
      clearGoogleAccessToken();
      setGoogleToken(null);
      setAutoSyncEnabled(false);
      setSheetSyncState('auth_expired');
      setSheetSyncMessage(err.message);
      return;
    }
    setSheetSyncState('error');
    setSheetSyncMessage(
      err instanceof Error ? err.message : 'Google Sheets sync failed.'
    );
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningInGoogle(true);
    setGoogleAuthNotice(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
      setSheetSyncState('idle');
      setSheetSyncMessage(
        configRef.current.googleSheetId
          ? 'Connected to Google Sheets. Click Enable Auto-Sync or Push/Pull anytime.'
          : 'Signed in! Create or connect your "GVA Charity Stall" sheet below.'
      );
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setGoogleAuthNotice(
        'Google sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsSigningInGoogle(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    setAutoSyncEnabled(false);
    await googleSignOut();
    setGoogleUser(null);
    setGoogleToken(null);
    setSheetSyncState('idle');
    setSheetSyncMessage(null);
  }, []);

  const handleSaveManualSheetLink = useCallback(
    async (sheetUrl: string, spreadsheetId: string) => {
      await runCloudWrite(() =>
        patchStoreConfig({
          googleSheetUrl: sheetUrl,
          googleSheetId: spreadsheetId,
          googleSheetTabName: '',
        })
      );
      setSheetSyncState('synced');
      setSheetSyncMessage(
        'Saved your online Google Sheet link. Click "Open Online Google Sheet" or connect the bridge below.'
      );
    },
    [runCloudWrite]
  );

  const handleConnectBridge = useCallback(
    async (scriptUrl: string, sheetUrl: string, spreadsheetId: string) => {
      if (syncBusyRef.current) return;
      syncBusyRef.current = true;
      setSheetSyncState('syncing');
      setSheetSyncMessage('Connecting bridge & pushing POS data to your Google Sheet...');
      try {
        const currentProducts = productsRef.current;
        const currentConfig = configRef.current;
        const res = await pushToBridge(
          scriptUrl,
          currentProducts,
          currentConfig.tipKHR ?? 0
        );
        const isMultiTab = (res.scriptVersion ?? 1) >= 2;
        lastPushedHashRef.current = computeCatalogSyncHash(
          currentProducts,
          currentConfig.exchangeRate,
          currentConfig.extraExpensesKHR,
          currentConfig.tipKHR ?? 0
        );
        if (isMultiTab) {
          saveTabBaselineFromProducts(currentProducts, spreadsheetId);
        }
        bridgeAutoInitializedRef.current = true;
        bridgeNeedsV2UpdateRef.current = !isMultiTab;
        initialSheetPullDoneRef.current = true;
        await runCloudWrite(() =>
          patchStoreConfig({
            googleAppsScriptUrl: scriptUrl,
            googleSheetUrl: sheetUrl,
            googleSheetId: spreadsheetId,
            googleSheetTabName: res.tabName || currentConfig.googleSheetTabName || '',
            googleSheetLastSyncMs: Date.now(),
          })
        );
        setAutoSyncEnabled(true);
        setSheetSyncState('synced');
        setSheetSyncMessage(
          isMultiTab
            ? `Bridge active! Pushed ${res.written ?? currentProducts.length} items to both "Per Product" and "All" — 2-way auto-sync is ON.`
            : 'Bridge connected, but your Apps Script is v1 (updates only the first tab). Copy the updated script below and Deploy -> Manage deployments -> New version.'
        );
      } catch (err) {
        setSheetSyncState('error');
        setSheetSyncMessage(
          err instanceof Error
            ? err.message
            : 'Bridge test failed. Make sure "Who has access" is set to Anyone.'
        );
      } finally {
        syncBusyRef.current = false;
      }
    },
    [runCloudWrite]
  );

  const handleDisconnectBridge = useCallback(async () => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    bridgeAutoInitializedRef.current = false;
    initialSheetPullDoneRef.current = false;
    setAutoSyncEnabled(false);
    lastPushedHashRef.current = '';
    await runCloudWrite(() =>
      patchStoreConfig({
        googleAppsScriptUrl: '',
      })
    );
    setSheetSyncState('idle');
    setSheetSyncMessage('Apps Script bridge removed.');
  }, [runCloudWrite]);

  const handleCreateSpreadsheet = useCallback(async () => {
    if (!googleToken) return;
    setSheetSyncState('syncing');
    setSheetSyncMessage('Creating "GVA Charity Stall" spreadsheet...');
    syncBusyRef.current = true;
    try {
      const currentProducts = productsRef.current;
      const currentConfig = configRef.current;
      const created = await createGvaSpreadsheet(
        googleToken,
        currentProducts,
        currentConfig.tipKHR ?? 0
      );
      lastPushedHashRef.current = computeCatalogSyncHash(
        currentProducts,
        currentConfig.exchangeRate,
        currentConfig.extraExpensesKHR,
        currentConfig.tipKHR ?? 0
      );
      saveTabBaselineFromProducts(currentProducts, created.spreadsheetId);
      await runCloudWrite(() =>
        patchStoreConfig({
          googleSheetId: created.spreadsheetId,
          googleSheetUrl: created.spreadsheetUrl,
          googleSheetTabName: created.tabName,
          googleSheetLastSyncMs: Date.now(),
        })
      );
      setAutoSyncEnabled(true);
      setSheetSyncState('synced');
      setSheetSyncMessage('Created "GVA Charity Stall" with live 2-way sync ON.');
    } catch (err) {
      handleSheetsError(err);
    } finally {
      syncBusyRef.current = false;
    }
  }, [googleToken, runCloudWrite, handleSheetsError]);

  const handleConnectExistingSheet = useCallback(
    async (spreadsheetId: string) => {
      if (!googleToken) return;
      setSheetSyncState('syncing');
      setSheetSyncMessage('Connecting to your sheet (keeping all styling)...');
      syncBusyRef.current = true;
      try {
        const currentProducts = productsRef.current;
        const currentConfig = configRef.current;
        const tabInfo = await resolveExistingTab(spreadsheetId, googleToken);
        await syncValuesOnlyToSheet({
          accessToken: googleToken,
          spreadsheetId,
          tabName: tabInfo.tabName,
          products: currentProducts,
          tipKHR: currentConfig.tipKHR ?? 0,
        });
        lastPushedHashRef.current = computeCatalogSyncHash(
          currentProducts,
          currentConfig.exchangeRate,
          currentConfig.extraExpensesKHR,
          currentConfig.tipKHR ?? 0
        );
        saveTabBaselineFromProducts(currentProducts, spreadsheetId);
        await runCloudWrite(() =>
          patchStoreConfig({
            googleSheetId: spreadsheetId,
            googleSheetUrl: tabInfo.spreadsheetUrl,
            googleSheetTabName: tabInfo.tabName,
            googleSheetLastSyncMs: Date.now(),
          })
        );
        setAutoSyncEnabled(true);
        setSheetSyncState('synced');
        setSheetSyncMessage(
          `Connected to "${tabInfo.tabName}" (values only — your styling untouched!).`
        );
      } catch (err) {
        handleSheetsError(err);
      } finally {
        syncBusyRef.current = false;
      }
    },
    [googleToken, runCloudWrite, handleSheetsError]
  );

  const pushToSheetInternal = useCallback(
    async (silentIfUnchanged = false) => {
      const cfg = configRef.current;
      const items = productsRef.current;
      const canBridge = Boolean(cfg.googleAppsScriptUrl);
      const canOAuth = Boolean(googleToken && cfg.googleSheetId);
      if ((!canBridge && !canOAuth) || syncBusyRef.current) return;

      const hash = computeCatalogSyncHash(
        items,
        cfg.exchangeRate,
        cfg.extraExpensesKHR,
        cfg.tipKHR ?? 0
      );
      if (silentIfUnchanged && hash === lastPushedHashRef.current) return;
      if (silentIfUnchanged && canBridge && bridgeNeedsV2UpdateRef.current) return;

      syncBusyRef.current = true;
      setSheetSyncState('syncing');
      try {
        if (canBridge && cfg.googleAppsScriptUrl) {
          const res = await pushToBridge(
            cfg.googleAppsScriptUrl,
            items,
            cfg.tipKHR ?? 0
          );
          const isMultiTab = (res.scriptVersion ?? 1) >= 2;
          lastPushedHashRef.current = hash;
          bridgeNeedsV2UpdateRef.current = !isMultiTab;
          if (isMultiTab) {
            saveTabBaselineFromProducts(items, cfg.googleSheetId);
          }
          await patchStoreConfig({
            googleSheetTabName: res.tabName || cfg.googleSheetTabName || '',
            googleSheetLastSyncMs: Date.now(),
          });
          setSheetSyncState('synced');
          setSheetSyncMessage(
            isMultiTab
              ? `Pushed ${res.written ?? items.length} items & Tips to both tabs (styling untouched).`
              : 'Your Apps Script is outdated (v1 only writes Tab 1). Click "Copy Updated Script", paste into Apps Script, then Deploy -> Manage deployments -> Edit -> New version.'
          );
        } else if (googleToken && cfg.googleSheetId) {
          const result = await syncValuesOnlyToSheet({
            accessToken: googleToken,
            spreadsheetId: cfg.googleSheetId,
            tabName: cfg.googleSheetTabName,
            products: items,
            tipKHR: cfg.tipKHR ?? 0,
          });
          lastPushedHashRef.current = hash;
          saveTabBaselineFromProducts(items, cfg.googleSheetId);
          await patchStoreConfig({
            googleSheetTabName: result.tabName,
            googleSheetUrl: result.spreadsheetUrl,
            googleSheetLastSyncMs: Date.now(),
          });
          setSheetSyncState('synced');
          setSheetSyncMessage(
            `Pushed ${items.length} items & Tips to "${result.tabName}" & "Per Product" (styling untouched).`
          );
        }
      } catch (err) {
        handleSheetsError(err);
      } finally {
        syncBusyRef.current = false;
      }
    },
    [googleToken, handleSheetsError]
  );

  const applyPulledRows = useCallback(
    async (
      pulledRows: Awaited<ReturnType<typeof pullCatalogFromSheet>>['rows'],
      quietIfNoChange: boolean,
      sourceLabel: string,
      forceFollowUpPush = false
    ) => {
      const cfg = configRef.current;
      const items = productsRef.current;
      const { changedProducts, unchanged } = diffSheetRowsIntoProducts(
        items,
        pulledRows
      );

      if (!unchanged) {
        const nextById = new Map(items.map((p) => [p.id, p]));
        changedProducts.forEach((p) => nextById.set(p.id, p));
        const mergedProducts = Array.from(nextById.values());

        if (forceFollowUpPush) {
          lastPushedHashRef.current = '';
        } else {
          lastPushedHashRef.current = computeCatalogSyncHash(
            mergedProducts,
            cfg.exchangeRate,
            cfg.extraExpensesKHR,
            cfg.tipKHR ?? 0
          );
          saveTabBaseline(pulledRows, cfg.googleSheetId);
        }

        await bulkUpsertProducts(changedProducts);
        await patchStoreConfig({ googleSheetLastSyncMs: Date.now() });
        setSheetSyncState('synced');
        setSheetSyncMessage(
          `Pulled ${changedProducts.length} update${
            changedProducts.length === 1 ? '' : 's'
          } from ${sourceLabel}.`
        );
      } else {
        if (!forceFollowUpPush) {
          saveTabBaseline(pulledRows, cfg.googleSheetId);
          if (!lastPushedHashRef.current) {
            lastPushedHashRef.current = computeCatalogSyncHash(
              items,
              cfg.exchangeRate,
              cfg.extraExpensesKHR,
              cfg.tipKHR ?? 0
            );
          }
        } else {
          lastPushedHashRef.current = '';
        }
        if (!quietIfNoChange) {
          setSheetSyncState('synced');
          setSheetSyncMessage(`POS is already up to date with ${sourceLabel}.`);
        }
      }
    },
    []
  );

  const pullFromSheetInternal = useCallback(
    async (quietIfNoChange = false) => {
      const cfg = configRef.current;
      const canBridge = Boolean(cfg.googleAppsScriptUrl);
      const canOAuth = Boolean(googleToken && cfg.googleSheetId);
      if ((!canBridge && !canOAuth) || syncBusyRef.current) return;

      syncBusyRef.current = true;
      let shouldPushBack = false;
      if (!quietIfNoChange) {
        setSheetSyncState('syncing');
        setSheetSyncMessage('Reading changes from Google Sheets...');
      }
      try {
        if (canBridge && cfg.googleAppsScriptUrl) {
          const pulled = await pullFromBridge(cfg.googleAppsScriptUrl);
          const isMultiTab = (pulled.scriptVersion ?? 1) >= 2;
          bridgeNeedsV2UpdateRef.current = !isMultiTab;

          let allRows = pulled.rows;
          let perProductRows = pulled.perProductRows;
          const needPushSync = isMultiTab && Boolean(pulled.perProductEmpty);

          if (!isMultiTab && cfg.googleSheetId) {
            // Legacy v1 Apps Script targets sheets()[0] ("Per Product"): pull both tabs safely via public CSV
            try {
              const pub = await pullCatalogFromPublicSheet(cfg.googleSheetId);
              if (pub.rows.length > 0) {
                allRows = pub.rows;
                perProductRows = pub.perProductRows;
              }
            } catch {
              // Sheet is not public — keep existing data safely
            }
          } else if (
            allRows.length > 0 &&
            allRows.every((r) => r.category === null) &&
            cfg.googleSheetId
          ) {
            try {
              const pub = await pullCatalogFromPublicSheet(cfg.googleSheetId);
              const catByName = new Map<string, PosCategory>();
              pub.rows.forEach((pr) => {
                if (pr.category) {
                  catByName.set(pr.name.trim().toLowerCase(), pr.category);
                }
              });
              if (catByName.size > 0) {
                allRows = allRows.map((r, i) => ({
                  ...r,
                  category:
                    catByName.get(r.name.trim().toLowerCase()) ??
                    pub.rows[i]?.category ??
                    null,
                }));
              }
            } catch {
              // Sheet is not public — ignore silently
            }
          }

          if (allRows.length > 0) {
            const baseline = loadTabBaseline(cfg.googleSheetId);
            const { mergedRows, tabsDiffer } = mergeTwoTabRows(
              productsRef.current,
              allRows,
              perProductRows,
              baseline
            );
            shouldPushBack = isMultiTab && (needPushSync || tabsDiffer);
            await applyPulledRows(
              mergedRows,
              quietIfNoChange,
              pulled.tabName || 'Google Sheet',
              shouldPushBack
            );
          }

          if (!isMultiTab && !quietIfNoChange) {
            setSheetSyncState('error');
            setSheetSyncMessage(
              'Your Apps Script is outdated (v1 only syncs Tab 1). Click "Copy Updated Script", paste into Apps Script, then Deploy -> Manage deployments -> Edit -> New version.'
            );
          }
        } else if (googleToken && cfg.googleSheetId) {
          const pulled = await pullCatalogFromSheet({
            accessToken: googleToken,
            spreadsheetId: cfg.googleSheetId,
            tabName: cfg.googleSheetTabName,
          });
          const baseline = loadTabBaseline(cfg.googleSheetId);
          const { mergedRows, tabsDiffer } = mergeTwoTabRows(
            productsRef.current,
            pulled.rows,
            pulled.perProductRows,
            baseline
          );
          shouldPushBack = Boolean(pulled.perProductEmpty) || tabsDiffer;
          await applyPulledRows(
            mergedRows,
            quietIfNoChange,
            pulled.tabName,
            shouldPushBack
          );
        }
      } catch (err) {
        if (!quietIfNoChange) {
          handleSheetsError(err);
        }
      } finally {
        initialSheetPullDoneRef.current = true;
        syncBusyRef.current = false;
      }

      if (shouldPushBack) {
        await pushToSheetInternal(false);
      }
    },
    [googleToken, handleSheetsError, applyPulledRows, pushToSheetInternal]
  );

  const handlePublicPull = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg.googleSheetId || syncBusyRef.current) return;
    syncBusyRef.current = true;
    setSheetSyncState('syncing');
    setSheetSyncMessage('Reading public Google Sheet...');
    try {
      const pulled = await pullCatalogFromPublicSheet(cfg.googleSheetId);
      const baseline = loadTabBaseline(cfg.googleSheetId);
      const { mergedRows } = mergeTwoTabRows(
        productsRef.current,
        pulled.rows,
        pulled.perProductRows,
        baseline
      );
      await applyPulledRows(mergedRows, false, 'public Google Sheet');
    } catch (err) {
      setSheetSyncState('error');
      setSheetSyncMessage(
        err instanceof Error ? err.message : 'Unable to read public Google Sheet.'
      );
    } finally {
      syncBusyRef.current = false;
    }
  }, [applyPulledRows]);

  const handleDisconnectSheet = useCallback(async () => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    bridgeAutoInitializedRef.current = false;
    initialSheetPullDoneRef.current = false;
    setAutoSyncEnabled(false);
    lastPushedHashRef.current = '';
    await runCloudWrite(() =>
      patchStoreConfig({
        googleSheetId: '',
        googleSheetUrl: '',
        googleAppsScriptUrl: '',
        googleSheetTabName: DEFAULT_TAB_NAME,
        googleSheetLastSyncMs: 0,
      })
    );
    setSheetSyncState('idle');
    setSheetSyncMessage('Spreadsheet disconnected.');
  }, [runCloudWrite]);

  const hasLiveSheetChannel =
    Boolean(config.googleAppsScriptUrl) ||
    Boolean(googleToken && config.googleSheetId);

  // Pull from Google Sheets once on startup BEFORE any auto-push runs
  useEffect(() => {
    if (
      isLoading ||
      !autoSyncEnabled ||
      !hasLiveSheetChannel ||
      initialSheetPullDoneRef.current
    ) {
      return;
    }
    void pullFromSheetInternal(true);
  }, [isLoading, autoSyncEnabled, hasLiveSheetChannel, pullFromSheetInternal]);

  // Auto-Sync: Push POS changes -> Google Sheets (debounced 1.5s)
  useEffect(() => {
    if (
      !autoSyncEnabled ||
      !hasLiveSheetChannel ||
      isLoading ||
      !initialSheetPullDoneRef.current
    ) {
      return;
    }
    const nextHash = computeCatalogSyncHash(
      products,
      config.exchangeRate,
      config.extraExpensesKHR,
      config.tipKHR ?? 0
    );
    if (nextHash === lastPushedHashRef.current) return;

    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      void pushToSheetInternal(true);
    }, 1500);

    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
    };
  }, [
    autoSyncEnabled,
    hasLiveSheetChannel,
    config.exchangeRate,
    config.extraExpensesKHR,
    config.tipKHR,
    products,
    isLoading,
    pushToSheetInternal,
  ]);

  // Auto-Sync: Pull Google Sheets changes -> POS every 12s when tab is visible
  useEffect(() => {
    if (!autoSyncEnabled || !hasLiveSheetChannel) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (pushTimerRef.current !== null || syncBusyRef.current) return;
      void pullFromSheetInternal(true);
    }, 12000);
    return () => window.clearInterval(id);
  }, [autoSyncEnabled, hasLiveSheetChannel, pullFromSheetInternal]);

  const handleToggleEditMode = useCallback(() => {
    setEditMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  }, []);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectVisible = useCallback((ids: string[]) => {
    setSelectedIds(new Set(ids));
  }, []);

  const handleBulkAddStock = useCallback(
    (delta: number) => {
      const targets = products.filter((p) => selectedIds.has(p.id));
      if (targets.length === 0) return;
      runCloudWrite(() => bulkAddStockOnline(targets, delta));
    },
    [products, selectedIds, runCloudWrite]
  );

  const handleBulkDelete = useCallback(() => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setSelectedIds(new Set());
    runCloudWrite(() => bulkDeleteProductsOnline(ids));
  }, [selectedIds, runCloudWrite]);

  const closeAddModal = useCallback(() => {
    setShowAddModal(false);
    setNewImageUrl('');
    setNewCameraOpen(false);
  }, []);

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) return;

    const priceKHR = Math.max(0, Math.round(parseFloat(newPrice) || 0));
    const origKHR = Math.max(0, Math.round(parseFloat(newOrigPrice) || 0));
    const totalStock = Math.max(0, Math.round(parseFloat(newStock) || 0));
    const profitPct =
      priceKHR > 0
        ? Math.max(
            0,
            Math.min(100, Math.round(((priceKHR - origKHR) / priceKHR) * 1000) / 10)
          )
        : 0;
    runCloudWrite(() =>
      upsertProduct({
        id: `item-${Date.now()}`,
        name: trimmedName,
        khmerName: '',
        category: newCat,
        priceKHR,
        priceLabel: `${priceKHR.toLocaleString()}៛`,
        costKHR: origKHR,
        fixedProfitKHR: null,
        profitPct,
        imageUrl: newImageUrl,
        totalStock,
        soldQty: 0,
        unitLabel: newUnit.trim() || 'pc',
        note: '',
        sortOrder: products.length + 1,
      })
    );
    setNewName('');
    setNewOrigPrice('');
    setNewUnit('pc');
    setNewImageUrl('');
    setShowAddModal(false);
  };

  return (
    <ErrorBoundary>
      <div className="flex min-h-dvh flex-col bg-[#0B1324] text-[#F1F5F9]">
        {/* CLEAN TOP BAR */}
        <header className="sticky top-0 z-30 border-b border-[#263B63] bg-[#0B1324]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex shrink-0 items-center gap-2.5">
              <img
                src="/assets/aistudio/image_261c0eae.png"
                alt="GVA logo"
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#FBBF24]/40"
              />
              <span className="whitespace-nowrap text-base font-bold tracking-tight text-[#F1F5F9]">
                GVA Charity POS
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Search Toggle Button */}
              {activeTab !== 'report' && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((v) => !v);
                    if (searchOpen) setSearchQuery('');
                  }}
                  aria-label="Toggle search"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    searchOpen || searchQuery
                      ? 'bg-[#38BDF8] text-[#0B1324]'
                      : 'border border-[#263B63] bg-[#13203A] text-[#F1F5F9] hover:bg-[#1B2C4D]'
                  }`}
                >
                  <Search className="h-4 w-4" />
                </button>
              )}

              {/* Currency Toggle */}
              <button
                type="button"
                onClick={() =>
                  runCloudWrite(() =>
                    patchStoreConfig({
                      displayCurrency:
                        config.displayCurrency === 'KHR' ? 'USD' : 'KHR',
                    })
                  )
                }
                className="flex h-9 items-center justify-center rounded-xl border border-[#263B63] bg-[#13203A] px-2.5 font-mono-tabular text-xs font-semibold text-[#F1F5F9] whitespace-nowrap hover:bg-[#1B2C4D]"
              >
                {config.displayCurrency === 'KHR' ? '៛ KHR' : '$ USD'}
              </button>

              {/* Lock Button */}
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem('gva_pos_unlocked_v2');
                  setIsLocked(true);
                }}
                aria-label="Lock POS"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#263B63] bg-[#13203A] text-[#94A3B8] hover:text-[#F1F5F9] sm:flex"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Expandable Search Bar */}
          {searchOpen && activeTab !== 'report' && (
            <div className="border-t border-[#263B63] bg-[#13203A] px-3 py-2 sm:px-6">
              <div className="mx-auto flex max-w-6xl items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product name or category..."
                  className="flex-1 bg-transparent text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="text-[#94A3B8] hover:text-[#F1F5F9]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Subtle Edit Mode Indicator */}
          {editMode && (
            <div className="border-t border-[#38BDF8]/30 bg-[#38BDF8]/12 px-3 py-1.5 text-center text-xs font-medium text-[#38BDF8]">
              Edit Mode ON — Edit any item inline, upload photos, or select multiple items below
            </div>
          )}
        </header>

        {syncError && (
          <div className="mx-auto mt-3 w-full max-w-6xl px-3 sm:px-6">
            <div className="rounded-xl border border-[#FB7185]/30 bg-[#FB7185]/15 px-4 py-2 text-xs font-medium text-[#FB7185]">
              Cloud sync issue: {syncError}
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 px-3 pt-4 pb-36 sm:px-6 sm:pt-5">
          {isLoading ? (
            <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  className="h-56 rounded-2xl border border-[#263B63] bg-[#13203A] p-3"
                >
                  <div className="aspect-[4/3] w-full rounded-xl bg-[#1B2C4D]" />
                  <div className="mx-auto mt-3 h-4 w-24 rounded bg-[#1B2C4D]" />
                </div>
              ))}
            </div>
          ) : activeTab === 'inventory' ? (
            <InventoryTab
              products={products}
              exchangeRate={config.exchangeRate}
              displayCurrency={config.displayCurrency}
              searchQuery={searchQuery}
              editMode={editMode}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectVisible={handleSelectVisible}
              onQuickStockDelta={(product, delta) =>
                runCloudWrite(() =>
                  incrementProductStock(product.id, delta, product.totalStock)
                )
              }
              onSetStock={(productId, totalStock) =>
                runCloudWrite(() => setProductStockOnline(productId, totalStock))
              }
              onSaveProduct={(p) => runCloudWrite(() => upsertProduct(p))}
              onAddProduct={() => setShowAddModal(true)}
              onDeleteProduct={(id) => runCloudWrite(() => removeProduct(id))}
            />
          ) : activeTab === 'sales' ? (
            <SalesTab
              products={products}
              notes={notes}
              exchangeRate={config.exchangeRate}
              displayCurrency={config.displayCurrency}
              extraExpensesKHR={config.extraExpensesKHR}
              tipKHR={config.tipKHR ?? 0}
              searchQuery={searchQuery}
              editMode={editMode}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectVisible={handleSelectVisible}
              onSoldDelta={(product, delta) =>
                runCloudWrite(() =>
                  incrementProductSold(product.id, delta, product.soldQty)
                )
              }
              onSaveProduct={(p) => runCloudWrite(() => upsertProduct(p))}
              onAddProduct={() => setShowAddModal(true)}
              onDeleteProduct={(id) => runCloudWrite(() => removeProduct(id))}
              onUpdateExtraExpenses={(amountKHR) =>
                runCloudWrite(() =>
                  patchStoreConfig({ extraExpensesKHR: amountKHR })
                )
              }
              onTipDelta={(deltaKHR) =>
                runCloudWrite(() =>
                  incrementTipOnline(deltaKHR, config.tipKHR ?? 0)
                )
              }
              onSetTip={(amountKHR) =>
                runCloudWrite(() => patchStoreConfig({ tipKHR: amountKHR }))
              }
              onAddNote={(text) => runCloudWrite(() => addShiftNote(text))}
              onDeleteNote={(noteId) =>
                runCloudWrite(() => removeShiftNote(noteId))
              }
            />
          ) : (
            <ReportTab
              products={products}
              config={config}
              editMode={editMode}
              autoSyncActive={autoSyncEnabled && hasLiveSheetChannel}
              googleSheetsSlot={
                <GoogleSheetsPanel
                  googleUser={googleUser}
                  hasToken={Boolean(googleToken)}
                  isSigningIn={isSigningInGoogle}
                  authNotice={googleAuthNotice}
                  config={config}
                  productCount={products.length}
                  autoSyncEnabled={autoSyncEnabled}
                  syncState={sheetSyncState}
                  syncMessage={sheetSyncMessage}
                  onSignIn={handleGoogleSignIn}
                  onSignOut={handleGoogleSignOut}
                  onSaveManualSheetLink={handleSaveManualSheetLink}
                  onConnectBridge={handleConnectBridge}
                  onDisconnectBridge={handleDisconnectBridge}
                  onCreateSpreadsheet={handleCreateSpreadsheet}
                  onConnectExisting={handleConnectExistingSheet}
                  onPushToSheet={() => pushToSheetInternal(false)}
                  onPullFromSheet={() => pullFromSheetInternal(false)}
                  onPublicPull={handlePublicPull}
                  onToggleAutoSync={(enabled) => {
                    setAutoSyncEnabled(enabled);
                    if (enabled) {
                      setSheetSyncState('synced');
                      setSheetSyncMessage('Live 2-way auto-sync enabled.');
                      void pushToSheetInternal(true);
                    } else {
                      setSheetSyncState('idle');
                      setSheetSyncMessage('Auto-sync paused. Use Push/Pull anytime.');
                    }
                  }}
                  onDisconnectSheet={handleDisconnectSheet}
                />
              }
              onPatchConfig={(patch) =>
                runCloudWrite(() => patchStoreConfig(patch))
              }
              onResetSales={() =>
                runCloudWrite(() => resetAllSalesOnline(products))
              }
              onRestoreCatalog={() =>
                runCloudWrite(() => restoreDefaultCatalogOnline(products))
              }
            />
          )}
        </main>

        {/* Multi-Select Bulk Action Bar (appears when Edit Mode is ON and items selected) */}
        {editMode && selectedIds.size > 0 && (
          <div className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-2xl rounded-2xl border border-[#38BDF8]/40 bg-[#13203A]/95 p-3 shadow-2xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#38BDF8]">
                {selectedIds.size} selected
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkAddStock(10)}
                  className="rounded-lg bg-[#1B2C4D] px-3 py-1.5 font-mono-tabular text-xs font-semibold text-[#F1F5F9] hover:bg-[#263B63]"
                >
                  +10 Stock
                </button>

                <button
                  type="button"
                  onClick={handleBulkDelete}
                  aria-label="Delete selected items"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FB7185]/20 text-[#FB7185] hover:bg-[#FB7185] hover:text-[#0B1324]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FLOATING BOTTOM-RIGHT CONTROLS: Google Sheet Direct Icon + Pencil Edit Mode */}
        <div
          className={`fixed right-4 z-40 flex items-center gap-2.5 ${
            editMode && selectedIds.size > 0 ? 'bottom-36 sm:bottom-20' : 'bottom-20'
          }`}
        >
          <a
            href={
              config.googleSheetUrl ||
              (config.googleSheetId
                ? `https://docs.google.com/spreadsheets/d/${config.googleSheetId}/edit`
                : USER_SHEET_URL)
            }
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Online Google Sheet"
            title="Open Online Google Sheet"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#263B63] bg-[#13203A]/95 text-[#34D399] shadow-lg transition-colors hover:border-[#34D399]/60 hover:bg-[#1B2C4D] active:scale-95"
          >
            <FileSpreadsheet className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={handleToggleEditMode}
            aria-label={editMode ? 'Exit edit mode' : 'Enter edit mode'}
            title={editMode ? 'Done editing' : 'Edit mode'}
            className={`flex h-14 w-14 items-center justify-center rounded-full shadow-xl transition-all active:scale-95 ${
              editMode
                ? 'bg-[#34D399] text-[#0B1324] hover:bg-[#6EE7B7]'
                : 'border border-[#38BDF8]/50 bg-[#1B2C4D] text-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0B1324]'
            }`}
          >
            {editMode ? (
              <Check className="h-6 w-6 stroke-[2.5]" />
            ) : (
              <Pencil className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* CLEAN 3-TAB BOTTOM DOCK (Stock · Sales · Goal) */}
        <nav
          aria-label="Main navigation"
          className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#263B63] bg-[#0B1324]/95 backdrop-blur-sm"
        >
          <div className="mx-auto grid h-16 max-w-lg grid-cols-3 items-center gap-1.5 px-3">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                activeTab === 'inventory'
                  ? 'bg-[#1B2C4D] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Package className="h-4 w-4" />
              <span>Stock</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sales')}
              className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                activeTab === 'sales'
                  ? 'bg-[#1B2C4D] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Sales</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                activeTab === 'report'
                  ? 'bg-[#1B2C4D] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              <span>Goal</span>
            </button>
          </div>
        </nav>

        {/* Add New Item Modal */}
        {showAddModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C18]/75 p-4 backdrop-blur-sm"
            onClick={closeAddModal}
          >
            <form
              onSubmit={handleCreateProduct}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-[#263B63] bg-[#13203A] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#F1F5F9]">
                  Add New Item
                </h2>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2C4D]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {/* Live Cute Font Card Preview / Optional Captured Photo */}
                <div className="flex items-center gap-3 rounded-xl border border-[#263B63] bg-[#0B1324] p-2.5">
                  <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg bg-[#0D172B]">
                    {newImageUrl ? (
                      <img
                        src={newImageUrl}
                        alt={newName.trim() || 'Captured product'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <CozyArtSvg
                        id={`preview-${newName || 'bread'}`}
                        name={newName.trim() || 'Bread'}
                        category={newCat}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="truncate font-semibold text-[#F1F5F9]">
                      {newName.trim() || 'Card Preview'}
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-[#34D399]">
                      Auto Profit:{' '}
                      {formatKHR(
                        Math.round(parseFloat(newPrice) || 0) -
                          Math.round(parseFloat(newOrigPrice) || 0)
                      )}
                      /unit
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNewCameraOpen(true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-2.5 py-1 text-[11px] font-semibold text-[#0B1324] hover:bg-[#7DD3FC]"
                      >
                        <Camera className="h-3 w-3" />
                        <span>{newImageUrl ? 'Retake' : 'Take Photo'}</span>
                      </button>
                      {newImageUrl && (
                        <button
                          type="button"
                          onClick={() => setNewImageUrl('')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#263B63] bg-[#13203A] px-2 py-1 text-[11px] font-medium text-[#94A3B8] hover:text-[#FB7185]"
                        >
                          <X className="h-3 w-3" />
                          <span>Use Text</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs text-[#94A3B8]">Item Name *</span>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Bread, Water, Yogurt, Boba..."
                    className="mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs text-[#94A3B8]">Original Price (៛)</span>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={newOrigPrice}
                      onChange={(e) => setNewOrigPrice(e.target.value)}
                      placeholder="0"
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#FBBF24] placeholder:text-[#64748B]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#94A3B8]">
                      Selling Price (៛){' '}
                      <span className="font-mono-tabular text-[#38BDF8]">
                        {formatUSD((parseFloat(newPrice) || 0) / config.exchangeRate)}
                      </span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#38BDF8]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs text-[#94A3B8]">Category</span>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as PosCategory)}
                    className="mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9]"
                  >
                    {POS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs text-[#94A3B8]">Stock</span>
                    <input
                      type="number"
                      min={0}
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#94A3B8]">Unit</span>
                    <input
                      type="text"
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      placeholder="cup"
                      className="mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#F1F5F9]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="rounded-xl border border-[#263B63] bg-[#0B1324] px-4 py-2 text-sm font-semibold text-[#94A3B8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-5 py-2 text-sm font-semibold text-[#0B1324] hover:bg-[#7DD3FC]"
                >
                  <span>Add</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Optional Live Camera Modal for Add New Item */}
        {newCameraOpen && (
          <CameraCaptureModal
            title={`Take photo for ${newName.trim() || 'new item'}`}
            onCapture={(dataUrl) => setNewImageUrl(dataUrl)}
            onClose={() => setNewCameraOpen(false)}
          />
        )}

        {/* Blue-Navy Passcode Lock Gate */}
        {isLocked && <PasswordGate onUnlock={() => setIsLocked(false)} />}
      </div>
    </ErrorBoundary>
  );
}
