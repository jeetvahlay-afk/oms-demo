import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, CheckCircle2, Download, Edit3, LayoutGrid, Plus, Printer, QrCode, Receipt, RotateCcw, Search, Trash2, Upload, UtensilsCrossed, X, } from 'lucide-react';
import { getAuthToken } from '../auth/useAuthStore';
import { getDishImage, handleDishImageError } from '../data/dishImages';
import { BRAND_INFO, MENU_CATEGORIES, TABLE_ZONES } from '../data/seedData';
import { apiUrl } from '../lib/apiConfig';

function compressImageToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Invalid image file.'));
            img.onload = () => {
                const maxW = 640;
                const maxH = 480;
                const scale = Math.min(1, maxW / img.width, maxH / img.height);
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) return reject(new Error('Canvas unavailable.'));
                ctx.drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
                resolve(dataUrl.replace(/^data:image\/jpeg;base64,/, ''));
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
    });
}
function getTableQrUrl(code) {
    const url = new URL(window.location.origin);
    url.searchParams.set('table', code);
    return url.toString();
}
export const AdminPortal = ({ tables, tableZones = TABLE_ZONES, menu, orders, onAddTable, onAddTableZone, onDeleteTableZone, onUpdateTable, onDeleteTable, onSettleTable, onAddMenuItem, onUpdateMenuItem, onDeleteMenuItem, onToggleMenuStock, onAdvanceOrder, onResetDemoData, onFeedback, }) => {
    const [tab, setTab] = useState('tables');
    const [selectedTableCode, setSelectedTableCode] = useState(tables[0]?.code);
    // Table Category (Zone) Form
    const resolvedZones = tableZones && tableZones.length > 0 ? tableZones : TABLE_ZONES;
    const [newZoneName, setNewZoneName] = useState('');
    const [zoneFormMsg, setZoneFormMsg] = useState(null);
    // Add Table Form
    const [newCode, setNewCode] = useState('');
    const [newZone, setNewZone] = useState(resolvedZones[0]);
    const effectiveNewZone = resolvedZones.includes(newZone) ? newZone : resolvedZones[0];
    const [newSeats, setNewSeats] = useState(4);
    const [tableFormError, setTableFormError] = useState(null);
    // Edit Table Modal
    const [editingTable, setEditingTable] = useState(null);
    const [editCode, setEditCode] = useState('');
    const [editZone, setEditZone] = useState('');
    const [editSeats, setEditSeats] = useState(4);
    const [editStatus, setEditStatus] = useState('available');
    const [editTableError, setEditTableError] = useState(null);
    // Delete Warning Modal
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    // QR Tent Card Modal & Data URLs
    const [qrMap, setQrMap] = useState({});
    const [qrPreviewTable, setQrPreviewTable] = useState(null);
    // Menu CRUD state
    const [menuSearch, setMenuSearch] = useState('');
    const [menuCatFilter, setMenuCatFilter] = useState('All');
    const [menuModalOpen, setMenuModalOpen] = useState(false);
    const [editingMenu, setEditingMenu] = useState(null);
    const [dishName, setDishName] = useState('');
    const [dishCategory, setDishCategory] = useState('Paneer Sabji');
    const [dishPrice, setDishPrice] = useState(150);
    const [dishPrep, setDishPrep] = useState(15);
    const [dishDesc, setDishDesc] = useState('');
    const [dishDietary, setDishDietary] = useState(['veg']);
    const [dishImageUrl, setDishImageUrl] = useState('');
    const [dishUploadBase64, setDishUploadBase64] = useState(null);
    const [dishImageSaving, setDishImageSaving] = useState(false);
    const [dishImageError, setDishImageError] = useState(null);
    // Orders Oversight filters
    const [orderSearch, setOrderSearch] = useState('');
    const [orderTableFilter, setOrderTableFilter] = useState('ALL');
    const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
    const [kotOrder, setKotOrder] = useState(null);
    // Generate QR codes automatically whenever tables list changes
    useEffect(() => {
        let cancelled = false;
        const generateAll = async () => {
            const next = {};
            for (const tbl of tables) {
                try {
                    const dataUrl = await QRCode.toDataURL(getTableQrUrl(tbl.code), {
                        width: 320,
                        margin: 2,
                        color: {
                            dark: '#380810',
                            light: '#FFFFFF',
                        },
                    });
                    next[tbl.code] = dataUrl;
                }
                catch {
                    // ignore single QR error
                }
            }
            if (!cancelled)
                setQrMap(next);
        };
        generateAll();
        return () => {
            cancelled = true;
        };
    }, [tables]);
    const handleAddZoneSubmit = (e) => {
        e.preventDefault();
        const res = onAddTableZone?.(newZoneName);
        if (!res?.ok) {
            setZoneFormMsg({ type: 'error', text: res?.error || 'Unable to add category.' });
            return;
        }
        setZoneFormMsg({ type: 'ok', text: `Added category "${res.zone}".` });
        setNewZone(res.zone);
        setNewZoneName('');
    };
    const handleAddTableSubmit = (e) => {
        e.preventDefault();
        setTableFormError(null);
        const res = onAddTable({
            code: newCode,
            zone: effectiveNewZone,
            seats: newSeats,
            status: 'available',
        });
        if (!res.ok) {
            setTableFormError(res.error ?? 'Could not add table.');
            return;
        }
        const addedCode = newCode.trim();
        setSelectedTableCode(addedCode);
        setNewCode('');
        onFeedback('table-updated', addedCode);
    };
    const openEditTable = (tbl) => {
        setEditingTable(tbl);
        setEditCode(tbl.code);
        setEditZone(tbl.zone);
        setEditSeats(tbl.seats);
        setEditStatus(tbl.status);
        setEditTableError(null);
    };
    const handleSaveEditTable = (e) => {
        e.preventDefault();
        if (!editingTable)
            return;
        const res = onUpdateTable(editingTable.id, {
            code: editCode,
            zone: editZone,
            seats: editSeats,
            status: editStatus,
        });
        if (!res.ok) {
            setEditTableError(res.error ?? 'Update failed.');
            return;
        }
        onFeedback('table-updated', editCode.trim());
        setEditingTable(null);
    };
    const handleDeleteAttempt = (tbl) => {
        const res = onDeleteTable(tbl.id, false);
        if (!res.ok && res.hasActiveOrders) {
            setDeleteConfirm({ table: tbl, activeCount: res.activeCount ?? 1 });
            return;
        }
        if (res.ok) {
            onFeedback('table-updated', tbl.code);
        }
    };
    const openMenuModal = (item) => {
        setDishImageError(null);
        setDishUploadBase64(null);
        if (item) {
            setEditingMenu(item);
            setDishName(item.name);
            setDishCategory(item.category);
            setDishPrice(item.price);
            setDishPrep(item.prepMinutes);
            setDishDesc(item.description);
            setDishDietary(item.dietary);
            setDishImageUrl(item.image || '');
        }
        else {
            setEditingMenu(null);
            setDishName('');
            setDishCategory('Paneer Sabji');
            setDishPrice(160);
            setDishPrep(15);
            setDishDesc('');
            setDishDietary(['veg']);
            setDishImageUrl('');
        }
        setMenuModalOpen(true);
    };
    const handleDishFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setDishImageError(null);
        try {
            const b64 = await compressImageToBase64(file);
            setDishUploadBase64(b64);
        } catch (err) {
            setDishImageError(err?.message || 'Could not process image.');
        }
    };
    const handleSaveMenu = async (e) => {
        e.preventDefault();
        if (!dishName.trim() || dishImageSaving)
            return;
        setDishImageError(null);
        setDishImageSaving(true);
        try {
            let created = null;
            let targetId = editingMenu?.id;
            const customUrl = dishImageUrl.trim();
            if (editingMenu) {
                onUpdateMenuItem(editingMenu.id, {
                    name: dishName.trim(),
                    category: dishCategory,
                    price: Number(dishPrice) || 0,
                    prepMinutes: Math.max(1, Number(dishPrep) || 10),
                    description: dishDesc.trim() || 'Freshly prepared at Rudra Inn.',
                    dietary: dishDietary.length > 0 ? dishDietary : ['veg'],
                    ...(customUrl && !dishUploadBase64 ? { image: customUrl } : {}),
                });
            }
            else {
                created = onAddMenuItem({
                    name: dishName.trim(),
                    category: dishCategory,
                    price: Number(dishPrice) || 0,
                    prepMinutes: Math.max(1, Number(dishPrep) || 10),
                    description: dishDesc.trim() || 'Freshly prepared at Rudra Inn.',
                    dietary: dishDietary.length > 0 ? dishDietary : ['veg'],
                    available: true,
                    ...(customUrl && !dishUploadBase64 ? { image: customUrl } : {}),
                });
                targetId = created?.id;
            }

            if (dishUploadBase64 && targetId) {
                const token = getAuthToken();
                const res = await fetch(apiUrl(`/api/dishes/${encodeURIComponent(targetId)}`), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({ imageBase64: dishUploadBase64 }),
                });
                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    if (!editingMenu && created) {
                        setEditingMenu(created);
                    }
                    setDishImageError(
                        errData.error ||
                        `Image upload failed (HTTP ${res.status}). Restart npm run dev if running locally.`
                    );
                    setDishImageSaving(false);
                    return;
                }
                onUpdateMenuItem(targetId, {
                    image: apiUrl(`/api/dishes/${targetId}.jpg?v=${Date.now()}`),
                });
            }
            setMenuModalOpen(false);
        } finally {
            setDishImageSaving(false);
        }
    };
    const toggleDietaryTag = (tag) => {
        setDishDietary((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]);
    };
    const downloadQrCardPng = (tbl) => {
        const qrSrc = qrMap[tbl.code];
        if (!qrSrc)
            return;
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 840;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        ctx.fillStyle = '#4A0D16';
        ctx.fillRect(0, 0, 640, 840);
        ctx.strokeStyle = '#C89B3C';
        ctx.lineWidth = 10;
        ctx.strokeRect(20, 20, 600, 800);
        ctx.fillStyle = '#F7E396';
        ctx.font = 'bold 42px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RUDRA INN', 320, 96);
        ctx.fillStyle = '#E5C158';
        ctx.font = '600 18px sans-serif';
        ctx.fillText('HOTEL · ROOFTOP RESTAURANT · CAFE · PURE VEG', 320, 134);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(130, 180, 380, 380, 20);
        ctx.fill();
        const img = new Image();
        img.onload = () => {
            ctx.drawImage(img, 150, 200, 340, 340);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 54px sans-serif';
            ctx.fillText(tbl.code, 320, 640);
            ctx.fillStyle = '#E5C158';
            ctx.font = '600 24px sans-serif';
            ctx.fillText(`${tbl.zone} · ${tbl.seats} Seats`, 320, 685);
            ctx.fillStyle = '#F7F1E8';
            ctx.font = '500 20px sans-serif';
            ctx.fillText('Scan to browse menu & order from your table', 320, 748);
            const link = document.createElement('a');
            link.download = `RudraInn-${tbl.code}-QR.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        };
        img.src = qrSrc;
    };
    const filteredMenu = useMemo(() => {
        const q = menuSearch.trim().toLowerCase();
        return menu.filter((m) => {
            if (menuCatFilter !== 'All' && m.category !== menuCatFilter)
                return false;
            if (!q)
                return true;
            return (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q));
        });
    }, [menu, menuSearch, menuCatFilter]);
    const filteredOrders = useMemo(() => {
        const q = orderSearch.trim().toLowerCase();
        return orders
            .filter((o) => {
            if (orderTableFilter !== 'ALL' && o.tableCode !== orderTableFilter)
                return false;
            if (orderStatusFilter === 'SETTLED') {
                if (!o.settled) return false;
            } else if (orderStatusFilter !== 'ALL') {
                if (o.settled || o.status !== orderStatusFilter) return false;
            }
            if (!q) return true;
            return (
                o.id.toLowerCase().includes(q) ||
                o.tableCode.toLowerCase().includes(q) ||
                (o.customerName || '').toLowerCase().includes(q) ||
                (o.customerPhone || '').toLowerCase().includes(q) ||
                o.items.some((it) => it.name.toLowerCase().includes(q))
            );
        })
            .sort((a, b) => b.createdAt - a.createdAt);
    }, [orders, orderSearch, orderTableFilter, orderStatusFilter]);
    const stats = useMemo(() => {
        const activeOrders = orders.filter((o) => !o.settled);
        const revenue = orders.reduce((s, o) => s + o.total, 0);
        const billRequests = tables.filter((t) => t.status === 'bill-requested').length;
        return {
            totalTables: tables.length,
            activeOrders: activeOrders.length,
            billRequests,
            revenue,
        };
    }, [tables, orders]);
    return (<div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 no-print">
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Tables &amp; Rooms
          </p>
          <p className="font-display font-extrabold text-2xl tabular-nums mt-1">
            {stats.totalTables}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Active Orders
          </p>
          <p className="font-display font-extrabold text-2xl tabular-nums mt-1 text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
            {stats.activeOrders}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Bill Requests
          </p>
          <p className="font-display font-extrabold text-2xl tabular-nums mt-1 text-rose-600 dark:text-rose-400">
            {stats.billRequests}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Session Revenue
          </p>
          <p className="font-display font-extrabold text-2xl tabular-nums mt-1">
            ₹{stats.revenue}
          </p>
        </div>
      </div>

      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--surface-border)] pb-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'tables', label: 'Tables & Floor CRUD', icon: LayoutGrid },
            { id: 'qr', label: 'Table QR Generator', icon: QrCode },
            { id: 'menu', label: 'Menu CRUD', icon: UtensilsCrossed },
            { id: 'orders', label: `Orders & History (${orders.length})`, icon: Receipt },
        ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (<button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${active
                    ? 'bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210]'
                    : 'bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-secondary)] hover:border-[var(--brand-gold)]/60'}`}>
                <Icon className="w-3.5 h-3.5"/>
                {t.label}
              </button>);
        })}
        </div>

        <button type="button" onClick={onResetDemoData} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5"/>
          Reset Seed Data
        </button>
      </div>

      {/* TAB 1: TABLES & FLOOR CRUD */}
      {tab === 'tables' && (<div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start no-print">
          <div className="lg:col-span-4 space-y-4">
            {/* Table Categories (Zones) Manager */}
            <form onSubmit={handleAddZoneSubmit} className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm">Table Categories (Zones)</h3>
                <span className="text-[11px] text-[var(--ink-muted)]">{tableZones.length} categories</span>
              </div>

              {zoneFormMsg && (
                <div className={`p-2 rounded-lg border text-xs font-medium ${zoneFormMsg.type === 'error'
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'}`}>
                  {zoneFormMsg.text}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => {
                    setNewZoneName(e.target.value);
                    if (zoneFormMsg) setZoneFormMsg(null);
                  }}
                  placeholder="e.g. Poolside, Garden Lawn"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg font-display font-bold text-xs bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] transition cursor-pointer inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {resolvedZones.map((z) => (
                  <span key={z} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-[var(--surface-border)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]">
                    <span>{z}</span>
                    {onDeleteTableZone && (
                      <button
                        type="button"
                        title={`Remove ${z}`}
                        onClick={() => {
                          const res = onDeleteTableZone(z);
                          if (!res?.ok) {
                            setZoneFormMsg({ type: 'error', text: res?.error });
                          } else {
                            setZoneFormMsg(null);
                            if (newZone === z) setNewZone(tableZones.find((x) => x !== z) || '');
                          }
                        }}
                        className="text-[var(--ink-muted)] hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </form>

            {/* Add Table Form */}
            <form onSubmit={handleAddTableSubmit} className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-3">
            <h3 className="font-display font-bold text-sm">Add Custom Table or Room</h3>

            {tableFormError && (<div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {tableFormError}
              </div>)}

            <div className="space-y-1">
              <label className="text-xs font-semibold">Table / Room Code</label>
              <input type="text" required value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="e.g. T-09, VIP-2, Suite-201" className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold tabular-nums"/>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Category</label>
                <select value={effectiveNewZone} onChange={(e) => setNewZone(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs text-[var(--ink-primary)]">
                  {resolvedZones.map((z) => (<option key={z} value={z}>
                      {z}
                    </option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Seats</label>
                <input type="number" min={1} max={20} value={newSeats} onChange={(e) => setNewSeats(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs tabular-nums"/>
              </div>
            </div>

            <button type="submit" className="w-full py-2.5 rounded-lg font-display font-bold text-xs bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] transition cursor-pointer inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4"/>
              Add Table &amp; Generate QR
            </button>
            </form>
          </div>

          {/* Tables List */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tables.map((tbl) => {
                const activeOrds = orders.filter((o) => o.tableCode === tbl.code && !o.settled);
                const tableDue = activeOrds.reduce((s, o) => s + o.total, 0);
                const isSelected = tbl.code === selectedTableCode;
                return (<div key={tbl.id} onClick={() => setSelectedTableCode(tbl.code)} className={`rounded-xl border p-3.5 space-y-2.5 transition cursor-pointer ${isSelected
                        ? 'border-[var(--brand-gold)] bg-[var(--surface-card)] ring-2 ring-[var(--brand-gold)]/25'
                        : 'border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-gold)]/60'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-base tabular-nums">
                          {tbl.code}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
                          {tbl.zone}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] tabular-nums mt-0.5">
                        {tbl.seats} seats · {activeOrds.length} active order(s)
                        {tableDue > 0 ? ` · ₹${tableDue}` : ''}
                      </p>
                    </div>

                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full capitalize ${tbl.status === 'bill-requested'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : tbl.status === 'ready'
                            ? 'bg-[var(--brand-gold)]/20 text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]'
                            : tbl.status === 'preparing'
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                : tbl.status === 'ordering'
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'}`}>
                      {tbl.status.replace('-', ' ')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--surface-border)]" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => {
                        setQrPreviewTable(tbl);
                        onFeedback('qr-generated', tbl.code);
                    }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] cursor-pointer">
                      <QrCode className="w-3 h-3"/>
                      QR Card
                    </button>
                    <button type="button" onClick={() => openEditTable(tbl)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] cursor-pointer">
                      <Edit3 className="w-3 h-3"/>
                      Edit
                    </button>
                    {(activeOrds.length > 0 || tbl.status !== 'available') && (<button type="button" onClick={() => {
                            onSettleTable(tbl.code);
                            onFeedback('table-updated', tbl.code);
                        }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--brand-gold)] text-[#2A050A] hover:bg-[var(--brand-gold-bright)] cursor-pointer">
                        <CheckCircle2 className="w-3 h-3"/>
                        Settle &amp; Reset
                      </button>)}
                    <button type="button" onClick={() => handleDeleteAttempt(tbl)} className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer">
                      <Trash2 className="w-3 h-3"/>
                      Delete
                    </button>
                  </div>
                </div>);
            })}
          </div>
        </div>)}

      {/* TAB 2: QR CODE GENERATOR */}
      {tab === 'qr' && (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
          {tables.map((tbl) => (<div key={tbl.id} className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 flex flex-col items-center text-center gap-3">
              <div className="w-full flex items-center justify-between">
                <span className="font-display font-bold text-sm tabular-nums">
                  {tbl.code}
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">{tbl.zone}</span>
              </div>

              {qrMap[tbl.code] ? (<img src={qrMap[tbl.code]} alt={`QR Code for ${tbl.code}`} className="w-40 h-40 rounded-lg border border-[var(--brand-gold)]/40 bg-white p-1"/>) : (<div className="w-40 h-40 rounded-lg bg-[var(--surface-elevated)] animate-pulse"/>)}

              <p className="text-[11px] font-mono text-[var(--ink-muted)] truncate w-full">
                ?table={tbl.code}
              </p>

              <div className="w-full grid grid-cols-2 gap-2">
                <button type="button" onClick={() => {
                    setQrPreviewTable(tbl);
                    onFeedback('qr-generated', tbl.code);
                }} className="py-1.5 rounded-lg text-xs font-semibold bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] cursor-pointer inline-flex items-center justify-center gap-1">
                  <Printer className="w-3.5 h-3.5"/>
                  Tent Card
                </button>
                <button type="button" onClick={() => {
                    downloadQrCardPng(tbl);
                    onFeedback('qr-generated', tbl.code);
                }} className="py-1.5 rounded-lg text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] cursor-pointer inline-flex items-center justify-center gap-1">
                  <Download className="w-3.5 h-3.5"/>
                  PNG
                </button>
              </div>
            </div>))}
        </div>)}

      {/* TAB 3: MENU CRUD */}
      {tab === 'menu' && (<div className="space-y-4 no-print">
          <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"/>
                <input type="text" value={menuSearch} onChange={(e) => setMenuSearch(e.target.value)} placeholder="Search menu items..." className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"/>
              </div>
              <select value={menuCatFilter} onChange={(e) => setMenuCatFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs">
                <option value="All">All Categories</option>
                {MENU_CATEGORIES.map((c) => (<option key={c} value={c}>
                    {c}
                  </option>))}
              </select>
            </div>

            <button type="button" onClick={() => openMenuModal()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] cursor-pointer">
              <Plus className="w-4 h-4"/>
              Add New Dish
            </button>
          </div>

          <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--surface-border)] bg-[var(--surface-elevated)]/60 text-[var(--ink-muted)] uppercase text-[11px]">
                <tr>
                  <th className="py-2.5 px-3.5">Dish</th>
                  <th className="py-2.5 px-3.5">Category</th>
                  <th className="py-2.5 px-3.5">Price</th>
                  <th className="py-2.5 px-3.5">Prep</th>
                  <th className="py-2.5 px-3.5">Stock</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-border)]">
                {filteredMenu.map((m) => (<tr key={m.id} className="hover:bg-[var(--surface-elevated)]/30">
                    <td className="py-2.5 px-3.5">
                      <div className="flex items-center gap-2.5">
                        <img src={getDishImage(m)} alt={m.name} onError={handleDishImageError} loading="lazy" className="w-9 h-9 rounded-lg object-cover border border-[var(--surface-border)] shrink-0"/>
                        <div className="font-semibold">{m.name}</div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3.5 text-[var(--ink-secondary)]">
                      {m.category}
                    </td>
                    <td className="py-2.5 px-3.5 font-bold tabular-nums">₹{m.price}</td>
                    <td className="py-2.5 px-3.5 tabular-nums">{m.prepMinutes}m</td>
                    <td className="py-2.5 px-3.5">
                      <button type="button" onClick={() => onToggleMenuStock(m.id)} className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${m.available
                    ? 'bg-[var(--brand-gold)]/15 text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'}`}>
                        {m.available ? 'In Stock' : "86'd"}
                      </button>
                    </td>
                    <td className="py-2.5 px-3.5 text-right space-x-2">
                      <button type="button" onClick={() => openMenuModal(m)} className="text-[var(--ink-secondary)] hover:text-[var(--brand-gold-dark)] cursor-pointer font-semibold">
                        Edit
                      </button>
                      <button type="button" onClick={() => onDeleteMenuItem(m.id)} className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer font-semibold">
                        Delete
                      </button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </div>)}

      {/* TAB 4: ORDERS & HISTORY */}
      {tab === 'orders' && (<div className="space-y-4 no-print">
          <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"/>
                <input type="text" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search order ID, guest, phone, dish..." className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"/>
              </div>

              <select value={orderTableFilter} onChange={(e) => setOrderTableFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold">
                <option value="ALL">All Tables / Rooms</option>
                {tables.map((t) => (<option key={t.id} value={t.code}>
                    {t.code}
                  </option>))}
              </select>

              <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold">
                <option value="ALL">All Orders ({orders.length})</option>
                <option value="placed">Placed</option>
                <option value="accepted">Accepted</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="served">Served (Unsettled)</option>
                <option value="SETTLED">Settled History</option>
              </select>

              {(orderSearch || orderTableFilter !== 'ALL' || orderStatusFilter !== 'ALL') && (
                <button type="button" onClick={() => { setOrderSearch(''); setOrderTableFilter('ALL'); setOrderStatusFilter('ALL'); }} className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer">
                  Clear
                </button>
              )}
            </div>

            <div className="text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
              Showing {filteredOrders.length} of {orders.length} · ₹{filteredOrders.reduce((s, o) => s + o.total, 0).toLocaleString('en-IN')}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-8 text-center text-xs text-[var(--ink-muted)]">
              No orders match the current filters.
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredOrders.map((o) => (<div key={o.id} className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-sm tabular-nums">
                        {o.tableCode}
                      </span>
                      <span className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
                        {o.id}
                      </span>
                      {(o.customerName || o.customerPhone) && (
                        <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                          · {o.customerName || 'Guest'}
                          {o.customerPhone ? ` (${o.customerPhone})` : ''}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                      {new Date(o.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase shrink-0 ${o.settled
                    ? 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                    : 'bg-[var(--brand-gold)]/20 text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]'}`}>
                    {o.settled ? 'Settled' : o.status}
                  </span>
                </div>

                {o.guestNote && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    Note: {o.guestNote}
                  </div>
                )}

                <div className="text-xs space-y-1.5 text-[var(--ink-secondary)]">
                  {o.items.map((it) => (<div key={it.id} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={getDishImage(it.name)} alt={it.name} onError={handleDishImageError} loading="lazy" className="w-7 h-7 rounded-md object-cover border border-[var(--surface-border)] shrink-0"/>
                        <span className="truncate">
                          <strong className="tabular-nums">{it.quantity}×</strong> {it.name}
                          {it.variantLabel ? ` (${it.variantLabel})` : ''}
                        </span>
                      </div>
                      <span className="tabular-nums shrink-0">₹{it.unitPrice * it.quantity}</span>
                    </div>))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--surface-border)] text-xs">
                  <span className="font-bold tabular-nums">
                    Total: ₹{o.total}{' '}
                    <span className="font-normal text-[var(--ink-muted)]">
                      (incl. ₹{o.gstAmount} GST)
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setKotOrder(o)} className="px-2.5 py-1 rounded border border-[var(--surface-border)] hover:border-[var(--brand-gold)] font-semibold cursor-pointer inline-flex items-center gap-1">
                      <Printer className="w-3 h-3"/>
                      KOT / Bill
                    </button>
                    {!o.settled && o.status !== 'served' && (<button type="button" onClick={() => onAdvanceOrder(o.id, 'served')} className="px-2.5 py-1 rounded bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] font-semibold cursor-pointer">
                        Mark Served
                      </button>)}
                    {!o.settled && (<button type="button" onClick={() => {
                        onSettleTable(o.tableCode);
                        onFeedback('table-updated', o.tableCode);
                    }} className="px-2.5 py-1 rounded bg-[var(--brand-gold)] text-[#2A050A] font-semibold cursor-pointer">
                        Settle Table
                      </button>)}
                  </div>
                </div>
              </div>))}
          </div>
          )}
        </div>)}

      {/* Printable QR Tent Card Modal */}
      {qrPreviewTable && (<div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-[var(--brand-gold)] bg-[#4A0D16] text-[#F7F1E8] p-6 text-center space-y-4 shadow-2xl">
            <div className="flex justify-end no-print">
              <button type="button" onClick={() => setQrPreviewTable(null)} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5"/>
              </button>
            </div>

            <div className="w-20 h-20 mx-auto rounded-2xl overflow-hidden border-2 border-[#E5C158]/80 bg-[#3B0810] shadow-md">
              <img src={BRAND_INFO.logoPath} alt="Rudra Inn" className="w-full h-full object-cover"/>
            </div>
            <div>
              <h3 className="font-display font-extrabold text-xl tracking-wide text-[#F7E396]">
                RUDRA INN
              </h3>
              <p className="text-[11px] uppercase tracking-widest text-[#E5C158]">
                Hotel · Rooftop Restaurant · Cafe · Pure Veg
              </p>
            </div>

            {qrMap[qrPreviewTable.code] && (<div className="bg-white p-3 rounded-xl inline-block mx-auto shadow-lg">
                <img src={qrMap[qrPreviewTable.code]} alt={`QR ${qrPreviewTable.code}`} className="w-48 h-48"/>
              </div>)}

            <div>
              <p className="font-display font-extrabold text-2xl tabular-nums text-white">
                {qrPreviewTable.code}
              </p>
              <p className="text-xs text-[#E5C158]">
                {qrPreviewTable.zone} · {qrPreviewTable.seats} Seats
              </p>
              <p className="text-xs text-[#F7F1E8]/80 mt-2">
                Scan with your phone camera to browse the menu and place your order directly.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 no-print">
              <button type="button" onClick={() => window.print()} className="py-2 rounded-lg bg-[#E5C158] text-[#2A050A] font-display font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                <Printer className="w-3.5 h-3.5"/>
                Print Card
              </button>
              <button type="button" onClick={() => downloadQrCardPng(qrPreviewTable)} className="py-2 rounded-lg border border-[#E5C158]/50 text-[#F7E396] font-display font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5">
                <Download className="w-3.5 h-3.5"/>
                Download PNG
              </button>
            </div>
          </div>
        </div>)}

      {/* Edit Table Modal */}
      {editingTable && (<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <form onSubmit={handleSaveEditTable} className="w-full max-w-sm rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Edit {editingTable.code}
              </h3>
              <button type="button" onClick={() => setEditingTable(null)} className="p-1 rounded hover:bg-[var(--surface-elevated)]">
                <X className="w-4 h-4"/>
              </button>
            </div>
            {editTableError && (<p className="text-xs text-rose-600 font-medium">{editTableError}</p>)}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Table Code</label>
              <input type="text" required value={editCode} onChange={(e) => setEditCode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs font-semibold tabular-nums"/>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Zone</label>
                <select value={editZone} onChange={(e) => setEditZone(e.target.value)} className="w-full px-2 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs">
                  {tableZones.map((z) => (<option key={z} value={z}>
                      {z}
                    </option>))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Seats</label>
                <input type="number" min={1} max={20} value={editSeats} onChange={(e) => setEditSeats(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs tabular-nums"/>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Status</label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="w-full px-2 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs">
                <option value="available">Available</option>
                <option value="ordering">Ordering</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready</option>
                <option value="bill-requested">Bill Requested</option>
              </select>
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] font-display font-bold text-xs cursor-pointer">
              Save Changes
            </button>
          </form>
        </div>)}

      {/* Delete Active Table Warning Modal */}
      {deleteConfirm && (<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[var(--surface-card)] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0"/>
              <div>
                <h3 className="font-display font-bold text-sm">
                  Active Orders on {deleteConfirm.table.code}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-1">
                  This table has {deleteConfirm.activeCount} active order(s). Deleting it now will settle &amp; archive those orders and remove the table from the floor.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirm(null)} className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--surface-border)] cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={() => {
                onDeleteTable(deleteConfirm.table.id, true);
                onFeedback('table-updated', deleteConfirm.table.code);
                setDeleteConfirm(null);
            }} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer">
                Force Clear &amp; Delete
              </button>
            </div>
          </div>
        </div>)}

      {/* Add/Edit Menu Item Modal */}
      {menuModalOpen && (<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <form onSubmit={handleSaveMenu} className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {editingMenu ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button type="button" onClick={() => setMenuModalOpen(false)} className="p-1 rounded hover:bg-[var(--surface-elevated)]">
                <X className="w-4 h-4"/>
              </button>
            </div>

            {/* Dish Photo Upload & Preview */}
            <div className="flex items-center gap-3 p-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)]">
              <img
                src={
                  dishUploadBase64
                    ? `data:image/jpeg;base64,${dishUploadBase64}`
                    : dishImageUrl.trim() || getDishImage(editingMenu || { name: dishName, category: dishCategory })
                }
                alt={dishName || 'Dish preview'}
                onError={handleDishImageError}
                className="w-16 h-16 rounded-lg object-cover border border-[var(--surface-border)] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--brand-gold)] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input type="file" accept="image/*" onChange={handleDishFileChange} className="hidden" />
                  </label>
                  {dishUploadBase64 && (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Ready</span>
                  )}
                </div>
                <input
                  type="url"
                  value={dishImageUrl}
                  onChange={(e) => {
                    setDishImageUrl(e.target.value);
                    setDishUploadBase64(null);
                  }}
                  placeholder="Or paste image URL (optional)"
                  className="w-full px-2.5 py-1 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] text-[11px]"
                />
              </div>
            </div>
            {dishImageError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{dishImageError}</p>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold">Dish Name</label>
              <input type="text" required value={dishName} onChange={(e) => setDishName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"/>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-semibold">Price (₹)</label>
                <input type="number" min={1} required value={dishPrice} onChange={(e) => setDishPrice(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs tabular-nums"/>
              </div>
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-semibold">Prep (min)</label>
                <input type="number" min={1} value={dishPrep} onChange={(e) => setDishPrep(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs tabular-nums"/>
              </div>
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-semibold">Category</label>
                <select value={dishCategory} onChange={(e) => setDishCategory(e.target.value)} className="w-full px-2 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs">
                  {MENU_CATEGORIES.map((c) => (<option key={c} value={c}>
                      {c}
                    </option>))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Description</label>
              <textarea rows={2} value={dishDesc} onChange={(e) => setDishDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Dietary Tags</label>
              <div className="flex flex-wrap gap-1.5">
                {['veg', 'jain', 'chef-special'].map((tag) => (<button key={tag} type="button" onClick={() => toggleDietaryTag(tag)} className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${dishDietary.includes(tag)
                    ? 'bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] border-[var(--brand-gold)]'
                    : 'bg-[var(--surface-bg)] border-[var(--surface-border)]'}`}>
                    {tag}
                  </button>))}
              </div>
            </div>

            <button type="submit" disabled={dishImageSaving} className="w-full py-2.5 rounded-lg bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] font-display font-bold text-xs disabled:opacity-60 cursor-pointer">
              {dishImageSaving ? 'Saving...' : editingMenu ? 'Save Dish' : 'Add Dish to Menu'}
            </button>
          </form>
        </div>)}

      {/* KOT / Bill Summary Print Modal */}
      {kotOrder && (<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--surface-border)] bg-white text-[#191412] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h3 className="font-display font-extrabold text-base">
                  RUDRA INN — KOT / BILL
                </h3>
                <p className="text-[11px] text-[#6E5D57]">
                  {kotOrder.id} · Table {kotOrder.tableCode}
                </p>
              </div>
              <button type="button" onClick={() => setKotOrder(null)} className="p-1 rounded hover:bg-[#F3EEE6] no-print">
                <X className="w-4 h-4"/>
              </button>
            </div>
            <div className="text-xs space-y-1.5">
              {kotOrder.items.map((it) => (<div key={it.id} className="flex justify-between">
                  <span>
                    {it.quantity}× {it.name}
                    {it.variantLabel ? ` (${it.variantLabel})` : ''}
                  </span>
                  <span className="tabular-nums font-semibold">
                    ₹{it.unitPrice * it.quantity}
                  </span>
                </div>))}
            </div>
            <div className="border-t pt-2 text-xs space-y-1">
              <div className="flex justify-between text-[#584C47]">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{kotOrder.subtotal}</span>
              </div>
              <div className="flex justify-between text-[#584C47]">
                <span>GST (5%)</span>
                <span className="tabular-nums">₹{kotOrder.gstAmount}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-1">
                <span>Grand Total</span>
                <span className="tabular-nums">₹{kotOrder.total}</span>
              </div>
            </div>
            <button type="button" onClick={() => window.print()} className="w-full py-2 rounded-lg bg-[#4A0D16] text-[#F7E396] font-bold text-xs no-print cursor-pointer">
              Print KOT / Bill
            </button>
          </div>
        </div>)}
    </div>);
};
