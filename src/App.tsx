/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  Check,
  CloudOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  Package,
  Pencil,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PasswordGate } from './components/PasswordGate';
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
  DEFAULT_ITEM_PROFIT_PCT,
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
  pullCatalogFromPublicSheet,
  pullCatalogFromSheet,
  pullFromBridge,
  pushToBridge,
  resolveExistingTab,
  SheetsAuthError,
  syncValuesOnlyToSheet,
} from './lib/googleSheets';
import {
  addShiftNote,
  bulkAddStockOnline,
  bulkDeleteProductsOnline,
  bulkUpdateProfitPctOnline,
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
  saveStoreConfig,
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
  const [bulkProfitDraft, setBulkProfitDraft] = useState<string>('40');

  // Quick Add Item Modal (triggered from Edit Mode or Add Product button)
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newCat, setNewCat] = useState<PosCategory>('Foods');
  const [newOrigPrice, setNewOrigPrice] = useState<string>('');
  const [newPrice, setNewPrice] = useState<string>('2000');
  const [newStock, setNewStock] = useState<string>('20');
  const [newProfitPct, setNewProfitPct] = useState<string>('40');
  const [newUnit, setNewUnit] = useState<string>('pc');
  const [newImageUrl, setNewImageUrl] = useState<string>('');
  const [isGeneratingNewArt, setIsGeneratingNewArt] = useState<boolean>(false);
  const [newArtError, setNewArtError] = useState<string | null>(null);
  const [generatingArtId, setGeneratingArtId] = useState<string | null>(null);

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
        const res = await pushToBridge(scriptUrl, currentProducts);
        lastPushedHashRef.current = computeCatalogSyncHash(
          currentProducts,
          currentConfig.exchangeRate,
          currentConfig.extraExpensesKHR
        );
        bridgeAutoInitializedRef.current = true;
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
          `Bridge active! Pushed ${res.written ?? currentProducts.length} items to "${res.tabName || 'Sheet1'}" — 2-way auto-sync is ON.`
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
      const created = await createGvaSpreadsheet(googleToken, currentProducts);
      lastPushedHashRef.current = computeCatalogSyncHash(
        currentProducts,
        currentConfig.exchangeRate,
        currentConfig.extraExpensesKHR
      );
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
        });
        lastPushedHashRef.current = computeCatalogSyncHash(
          currentProducts,
          currentConfig.exchangeRate,
          currentConfig.extraExpensesKHR
        );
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
        cfg.extraExpensesKHR
      );
      if (silentIfUnchanged && hash === lastPushedHashRef.current) return;

      syncBusyRef.current = true;
      setSheetSyncState('syncing');
      try {
        if (canBridge && cfg.googleAppsScriptUrl) {
          const res = await pushToBridge(cfg.googleAppsScriptUrl, items);
          lastPushedHashRef.current = hash;
          await patchStoreConfig({
            googleSheetTabName: res.tabName || cfg.googleSheetTabName || '',
            googleSheetLastSyncMs: Date.now(),
          });
          setSheetSyncState('synced');
          setSheetSyncMessage(
            `Pushed ${res.written ?? items.length} items to "${res.tabName || 'Google Sheet'}" (styling untouched).`
          );
        } else if (googleToken && cfg.googleSheetId) {
          const result = await syncValuesOnlyToSheet({
            accessToken: googleToken,
            spreadsheetId: cfg.googleSheetId,
            tabName: cfg.googleSheetTabName,
            products: items,
          });
          lastPushedHashRef.current = hash;
          await patchStoreConfig({
            googleSheetTabName: result.tabName,
            googleSheetUrl: result.spreadsheetUrl,
            googleSheetLastSyncMs: Date.now(),
          });
          setSheetSyncState('synced');
          setSheetSyncMessage(
            `Pushed ${items.length} items to "${result.tabName}" (styling untouched).`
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
      sourceLabel: string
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

        // Prevent immediate echo push back to Google Sheets
        lastPushedHashRef.current = computeCatalogSyncHash(
          mergedProducts,
          cfg.exchangeRate,
          cfg.extraExpensesKHR
        );

        await bulkUpsertProducts(changedProducts);
        await patchStoreConfig({ googleSheetLastSyncMs: Date.now() });
        setSheetSyncState('synced');
        setSheetSyncMessage(
          `Pulled ${changedProducts.length} update${
            changedProducts.length === 1 ? '' : 's'
          } from ${sourceLabel}.`
        );
      } else if (!quietIfNoChange) {
        setSheetSyncState('synced');
        setSheetSyncMessage(`POS is already up to date with ${sourceLabel}.`);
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
      if (!quietIfNoChange) {
        setSheetSyncState('syncing');
        setSheetSyncMessage('Reading changes from Google Sheets...');
      }
      try {
        if (canBridge && cfg.googleAppsScriptUrl) {
          const pulled = await pullFromBridge(cfg.googleAppsScriptUrl);
          await applyPulledRows(
            pulled.rows,
            quietIfNoChange,
            pulled.tabName || 'Google Sheet'
          );
        } else if (googleToken && cfg.googleSheetId) {
          const pulled = await pullCatalogFromSheet({
            accessToken: googleToken,
            spreadsheetId: cfg.googleSheetId,
            tabName: cfg.googleSheetTabName,
          });
          await applyPulledRows(pulled.rows, quietIfNoChange, pulled.tabName);
        }
      } catch (err) {
        handleSheetsError(err);
      } finally {
        syncBusyRef.current = false;
      }
    },
    [googleToken, handleSheetsError, applyPulledRows]
  );

  const handlePublicPull = useCallback(async () => {
    const cfg = configRef.current;
    if (!cfg.googleSheetId || syncBusyRef.current) return;
    syncBusyRef.current = true;
    setSheetSyncState('syncing');
    setSheetSyncMessage('Reading public Google Sheet...');
    try {
      const pulled = await pullCatalogFromPublicSheet(cfg.googleSheetId);
      await applyPulledRows(pulled.rows, false, 'public Google Sheet');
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

  // Auto-Sync: Push POS changes -> Google Sheets (debounced 1.5s)
  useEffect(() => {
    if (!autoSyncEnabled || !hasLiveSheetChannel || isLoading) {
      return;
    }
    const nextHash = computeCatalogSyncHash(
      products,
      config.exchangeRate,
      config.extraExpensesKHR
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

  const handleBulkSetProfit = useCallback(
    (pct: number) => {
      const ids = Array.from(selectedIds);
      if (ids.length === 0) return;
      runCloudWrite(() => bulkUpdateProfitPctOnline(ids, pct));
    },
    [selectedIds, runCloudWrite]
  );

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

  const requestAiArt = useCallback(
    async (name: string, category: PosCategory): Promise<string> => {
      const res = await fetch('/api/ai/generate-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), category }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        dataUrl?: string;
        error?: string;
      };
      if (!res.ok || !payload.dataUrl) {
        throw new Error(payload.error || 'Unable to generate illustration.');
      }
      return payload.dataUrl;
    },
    []
  );

  const handleGenerateNewArt = useCallback(async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setNewArtError('Type a product name first.');
      return;
    }
    setIsGeneratingNewArt(true);
    setNewArtError(null);
    try {
      const dataUrl = await requestAiArt(trimmed, newCat);
      setNewImageUrl(dataUrl);
    } catch (err) {
      setNewArtError(
        err instanceof Error ? err.message : 'Unable to generate illustration.'
      );
    } finally {
      setIsGeneratingNewArt(false);
    }
  }, [newName, newCat, requestAiArt]);

  const handleGenerateArtForProduct = useCallback(
    async (product: PosProduct) => {
      setGeneratingArtId(product.id);
      setSyncError(null);
      try {
        const dataUrl = await requestAiArt(product.name, product.category);
        await runCloudWrite(() =>
          upsertProduct({ ...product, imageUrl: dataUrl })
        );
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? `Art generation failed: ${err.message}`
            : 'Art generation failed.'
        );
      } finally {
        setGeneratingArtId(null);
      }
    },
    [requestAiArt, runCloudWrite]
  );

  const closeAddModal = useCallback(() => {
    setShowAddModal(false);
    setNewArtError(null);
    setIsGeneratingNewArt(false);
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName || isGeneratingNewArt) return;

    let imageUrl = newImageUrl;
    if (!imageUrl) {
      setIsGeneratingNewArt(true);
      setNewArtError(null);
      try {
        imageUrl = await requestAiArt(trimmedName, newCat);
        setNewImageUrl(imageUrl);
      } catch (err) {
        setNewArtError(
          err instanceof Error
            ? err.message
            : 'AI art failed — click Add again to retry or save without custom art.'
        );
        setIsGeneratingNewArt(false);
        return;
      }
      setIsGeneratingNewArt(false);
    }

    const priceKHR = Math.max(0, Math.round(parseFloat(newPrice) || 0));
    const parsedOrig = newOrigPrice.trim()
      ? Math.max(0, Math.round(parseFloat(newOrigPrice) || 0))
      : null;
    const totalStock = Math.max(0, Math.round(parseFloat(newStock) || 0));
    const profitPct =
      parsedOrig !== null && priceKHR > 0
        ? Math.max(
            0,
            Math.min(100, Math.round(((priceKHR - parsedOrig) / priceKHR) * 1000) / 10)
          )
        : Math.max(0, Math.min(100, parseFloat(newProfitPct) || DEFAULT_ITEM_PROFIT_PCT));
    runCloudWrite(() =>
      upsertProduct({
        id: `item-${Date.now()}`,
        name: trimmedName,
        khmerName: '',
        category: newCat,
        priceKHR,
        priceLabel: `${priceKHR.toLocaleString()}៛`,
        costKHR: parsedOrig,
        fixedProfitKHR: null,
        profitPct,
        imageUrl,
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
    setNewArtError(null);
    setShowAddModal(false);
  };

  return (
    <ErrorBoundary>
      <div className="flex min-h-dvh flex-col bg-[#0B1324] text-[#F1F5F9]">
        {/* CLEAN TOP BAR */}
        <header className="sticky top-0 z-30 border-b border-[#263B63] bg-[#0B1324]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
            <span className="text-base font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0">
              GVA Charity POS
            </span>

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

              {/* Online Sync Status */}
              <button
                type="button"
                onClick={() => runCloudWrite(() => saveStoreConfig(config))}
                aria-label="Sync online"
                className={`flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap ${
                  syncStatus === 'error' || syncStatus === 'offline'
                    ? 'bg-[#FB7185]/20 text-[#FB7185]'
                    : 'bg-[#34D399]/15 text-[#34D399]'
                }`}
              >
                {syncStatus === 'saving' || syncStatus === 'connecting' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : syncStatus === 'error' || syncStatus === 'offline' ? (
                  <CloudOff className="h-3.5 w-3.5" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {syncStatus === 'saving'
                    ? 'Saving'
                    : syncStatus === 'connecting'
                    ? 'Syncing'
                    : syncStatus === 'offline'
                    ? 'Offline'
                    : syncStatus === 'error'
                    ? 'Retry'
                    : 'Synced'}
                </span>
              </button>

              {/* Lowkey Google Sheets direct shortcut */}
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
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                  autoSyncEnabled && hasLiveSheetChannel
                    ? 'border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20'
                    : 'border-[#263B63] bg-[#13203A] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                {autoSyncEnabled && hasLiveSheetChannel && (
                  <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#34D399] ring-2 ring-[#0B1324]" />
                )}
              </a>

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
              generatingArtId={generatingArtId}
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
              onGenerateArt={handleGenerateArtForProduct}
              onAddProduct={() => {
                setNewImageUrl('');
                setNewArtError(null);
                setShowAddModal(true);
              }}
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
              generatingArtId={generatingArtId}
              onToggleSelect={handleToggleSelect}
              onSelectVisible={handleSelectVisible}
              onSoldDelta={(product, delta) =>
                runCloudWrite(() =>
                  incrementProductSold(product.id, delta, product.soldQty)
                )
              }
              onSaveProduct={(p) => runCloudWrite(() => upsertProduct(p))}
              onGenerateArt={handleGenerateArtForProduct}
              onAddProduct={() => {
                setNewImageUrl('');
                setNewArtError(null);
                setShowAddModal(true);
              }}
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
                {[30, 40, 45, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleBulkSetProfit(pct)}
                    className="rounded-lg bg-[#34D399]/18 px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-[#34D399] hover:bg-[#34D399] hover:text-[#0B1324]"
                  >
                    {pct}%
                  </button>
                ))}

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={bulkProfitDraft}
                    onChange={(e) => setBulkProfitDraft(e.target.value)}
                    aria-label="Custom bulk profit percent"
                    className="font-mono-tabular w-12 rounded-lg border border-[#263B63] bg-[#0B1324] px-1.5 py-1 text-center text-xs text-[#F1F5F9]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleBulkSetProfit(
                        Math.max(0, Math.min(100, parseFloat(bulkProfitDraft) || 40))
                      )
                    }
                    className="rounded-lg bg-[#38BDF8] px-2.5 py-1.5 text-xs font-semibold text-[#0B1324]"
                  >
                    Set %
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleBulkAddStock(10)}
                  className="rounded-lg bg-[#1B2C4D] px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-[#F1F5F9] hover:bg-[#263B63]"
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

        {/* FLOATING PENCIL EDIT MODE BUTTON (Bottom-Right Corner) */}
        <button
          type="button"
          onClick={handleToggleEditMode}
          aria-label={editMode ? 'Exit edit mode' : 'Enter edit mode'}
          title={editMode ? 'Done editing' : 'Edit mode'}
          className={`fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full shadow-xl transition-all active:scale-95 ${
            editMode && selectedIds.size > 0 ? 'bottom-36 sm:bottom-20' : 'bottom-20'
          } ${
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
                {/* Live AI Cozy Vector Art Preview */}
                <div className="flex items-center gap-3 rounded-xl border border-[#263B63] bg-[#0B1324] p-2.5">
                  <div className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg bg-[#0D172B]">
                    {newImageUrl ? (
                      <img
                        src={newImageUrl}
                        alt={newName || 'Generated art preview'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <CozyArtSvg
                        id={`preview-${newName}`}
                        name={newName || newCat}
                        category={newCat}
                      />
                    )}
                    {isGeneratingNewArt && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#0B1324]/75 backdrop-blur-[2px]">
                        <Loader2 className="h-5 w-5 animate-spin text-[#38BDF8]" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="truncate font-semibold text-[#F1F5F9]">
                      {newName.trim() || 'New Item Preview'}
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-[#34D399]">
                      Profit:{' '}
                      {formatKHR(
                        Math.round(
                          (parseFloat(newPrice) || 0) *
                            ((parseFloat(newProfitPct) || 0) / 100)
                        )
                      )}
                      /unit
                    </p>
                    <button
                      type="button"
                      disabled={isGeneratingNewArt || !newName.trim()}
                      onClick={handleGenerateNewArt}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8]/18 px-2.5 py-1.5 text-[11px] font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#0B1324] disabled:opacity-40"
                    >
                      {isGeneratingNewArt ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isGeneratingNewArt
                          ? 'Drawing...'
                          : newImageUrl
                          ? 'Redraw AI Art'
                          : 'Generate AI Art'}
                      </span>
                    </button>
                  </div>
                </div>

                {newArtError && (
                  <p className="rounded-lg border border-[#FB7185]/30 bg-[#FB7185]/12 px-3 py-1.5 text-[11px] text-[#FB7185]">
                    {newArtError}
                  </p>
                )}

                <label className="block">
                  <span className="text-xs text-[#94A3B8]">Item Name *</span>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      setNewImageUrl('');
                      setNewArtError(null);
                    }}
                    placeholder="e.g. Water, Yogurt, Lobster, Boba..."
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
                      placeholder="Optional"
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#FBBF24] placeholder:text-[#64748B]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#94A3B8]">
                      Sell Price (៛){' '}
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

                <div className="grid grid-cols-3 gap-2">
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
                    <span className="text-xs text-[#94A3B8]">Profit %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newProfitPct}
                      onChange={(e) => setNewProfitPct(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2 text-sm text-[#34D399]"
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
                  disabled={isGeneratingNewArt}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-5 py-2 text-sm font-semibold text-[#0B1324] hover:bg-[#7DD3FC] disabled:opacity-60"
                >
                  {isGeneratingNewArt && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>
                    {isGeneratingNewArt ? 'Generating Art...' : 'Add'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Blue-Navy Passcode Lock Gate */}
        {isLocked && <PasswordGate onUnlock={() => setIsLocked(false)} />}
      </div>
    </ErrorBoundary>
  );
}
