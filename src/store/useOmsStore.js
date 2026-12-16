import { useCallback, useEffect, useState } from 'react';
import { BRAND_INFO, SEED_MENU, SEED_ORDERS, SEED_TABLES, TABLE_ZONES } from '../data/seedData';
import { getAuthToken } from '../auth/useAuthStore';
import { apiUrl } from '../lib/apiConfig';
const STORAGE_KEY = 'rudra_inn_oms_v1';
const CHANNEL_NAME = 'rudra_inn_oms_sync';
const API_STATE_URL = apiUrl('/api/oms/state');
const API_PUBLIC_MENU_URL = apiUrl('/api/public/menu');
const API_ORDERS_URL = apiUrl('/api/oms/orders');
const API_BILL_URL = apiUrl('/api/oms/bill-request');
const API_STREAM_URL = apiUrl('/api/oms/stream');

function cleanForRtdb(data) {
    return JSON.parse(JSON.stringify(data));
}
function getInitialState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    tables: Array.isArray(parsed.tables) ? parsed.tables : [],
                    tableZones: Array.isArray(parsed.tableZones) && parsed.tableZones.length > 0
                        ? parsed.tableZones
                        : TABLE_ZONES,
                    menu: Array.isArray(parsed.menu) ? parsed.menu : [],
                    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
                    version: parsed.version || 1,
                };
            }
        }
    }
    catch {
        // Fallback to empty state until live API loads
    }
    return {
        tables: [],
        tableZones: TABLE_ZONES,
        menu: [],
        orders: [],
        version: 0,
    };
}
function deriveTableStatusFromOrders(table, orders, preserveBillRequested = true) {
    const activeOrders = orders.filter((o) => o.tableCode === table.code && !o.settled);
    if (preserveBillRequested && table.status === 'bill-requested') {
        return 'bill-requested';
    }
    if (activeOrders.length === 0) {
        return 'available';
    }
    const hasPlacedOrAccepted = activeOrders.some((o) => o.status === 'placed' || o.status === 'accepted');
    const hasPreparing = activeOrders.some((o) => o.status === 'preparing');
    const hasReady = activeOrders.some((o) => o.status === 'ready');
    if (hasReady && !hasPreparing && !hasPlacedOrAccepted)
        return 'ready';
    if (hasPreparing)
        return 'preparing';
    if (hasPlacedOrAccepted)
        return 'ordering';
    if (activeOrders.some((o) => o.status === 'served')) {
        return table.status === 'bill-requested' ? 'bill-requested' : 'available';
    }
    return 'available';
}
export function useOmsStore(authToken = null) {
    const [state, setState] = useState(getInitialState);
    const [dbStatus, setDbStatus] = useState('connecting');
    const writeRtdb = useCallback((payload) => {
        try {
            const token = getAuthToken();
            if (!token) return;
            fetch(API_STATE_URL, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(cleanForRtdb(payload)),
            }).catch(() => {
                // Fallback stays in localStorage if backend server is offline
            });
        }
        catch {
            // ignore
        }
    }, []);
    const persistAndBroadcast = useCallback((updater) => {
        setState((prev) => {
            const next = updater(prev);
            const stamped = { ...next, version: prev.version + 1 };
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
            }
            catch {
                // ignore quota errors
            }
            writeRtdb(stamped);
            if (typeof BroadcastChannel !== 'undefined') {
                try {
                    const ch = new BroadcastChannel(CHANNEL_NAME);
                    ch.postMessage(stamped);
                    ch.close();
                }
                catch {
                    // ignore
                }
            }
            return stamped;
        });
    }, [writeRtdb]);
    useEffect(() => {
        let es = null;
        let cancelled = false;

        const token = authToken || getAuthToken();
        const url = token ? API_STATE_URL : API_PUBLIC_MENU_URL;
        fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
            .then((val) => {
                if (cancelled) return;
                if (val && typeof val === 'object') {
                    const normalized = {
                        tables: Array.isArray(val.tables) ? val.tables : [],
                        tableZones: Array.isArray(val.tableZones) && val.tableZones.length > 0
                            ? val.tableZones
                            : TABLE_ZONES,
                        menu: Array.isArray(val.menu) ? val.menu : [],
                        orders: Array.isArray(val.orders) ? val.orders : [],
                        version: val.version || 1,
                    };
                    setState(normalized);
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
                    }
                    catch {
                        // ignore
                    }
                    setDbStatus('connected');
                }
            })
            .catch(() => {
                if (!cancelled) setDbStatus('permission-denied');
            });

        const isLocal =
            typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

        let pollId = null;
        if (isLocal && typeof EventSource !== 'undefined') {
            const streamUrl = token ? `${API_STREAM_URL}?token=${encodeURIComponent(token)}` : API_STREAM_URL;
            es = new EventSource(streamUrl);
            es.onmessage = (ev) => {
                try {
                    const parsed = JSON.parse(ev.data);
                    const val = parsed?.state;
                    if (val && typeof val === 'object') {
                        const normalized = {
                            tables: Array.isArray(val.tables) ? val.tables : [],
                            tableZones: Array.isArray(val.tableZones) && val.tableZones.length > 0
                                ? val.tableZones
                                : TABLE_ZONES,
                            menu: Array.isArray(val.menu) ? val.menu : [],
                            orders: Array.isArray(val.orders) ? val.orders : [],
                            version: val.version || 1,
                        };
                        setState(normalized);
                        try {
                            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
                        }
                        catch {
                            // ignore
                        }
                        setDbStatus('connected');
                    }
                }
                catch {
                    // ignore
                }
            };
        } else {
            pollId = window.setInterval(() => {
                fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
                    .then((r) => (r.ok ? r.json() : null))
                    .then((val) => {
                        if (cancelled || !val || typeof val !== 'object') return;
                        setState({
                            tables: Array.isArray(val.tables) ? val.tables : [],
                            tableZones: Array.isArray(val.tableZones) && val.tableZones.length > 0
                                ? val.tableZones
                                : TABLE_ZONES,
                            menu: Array.isArray(val.menu) ? val.menu : [],
                            orders: Array.isArray(val.orders) ? val.orders : [],
                            version: val.version || 1,
                        });
                        setDbStatus('connected');
                    })
                    .catch(() => {});
            }, 8000);
        }

        return () => {
            cancelled = true;
            if (es) es.close();
            if (pollId) window.clearInterval(pollId);
        };
    }, [authToken]);
    useEffect(() => {
        const onStorage = (e) => {
            if (e.key === STORAGE_KEY && e.newValue) {
                try {
                    const parsed = JSON.parse(e.newValue);
                    setState(parsed);
                }
                catch {
                    // ignore
                }
            }
        };
        window.addEventListener('storage', onStorage);
        let channel = null;
        if (typeof BroadcastChannel !== 'undefined') {
            try {
                channel = new BroadcastChannel(CHANNEL_NAME);
                channel.onmessage = (ev) => {
                    if (ev.data && Array.isArray(ev.data.tables)) {
                        setState(ev.data);
                    }
                };
            }
            catch {
                channel = null;
            }
        }
        return () => {
            window.removeEventListener('storage', onStorage);
            if (channel)
                channel.close();
        };
    }, []);
    const placeOrder = useCallback((tableCode, cartItems, guestNote = '', customerInfo = {}) => {
        if (cartItems.length === 0)
            return null;
        const now = Date.now();
        const subtotal = cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
        const gstAmount = Math.round(subtotal * BRAND_INFO.gstRate);
        const total = subtotal + gstAmount;
        const orderNum = 1042 + Math.floor(Math.random() * 8900);
        const newOrder = {
            id: `ORD-${orderNum}`,
            tableCode,
            status: 'placed',
            createdAt: now,
            updatedAt: now,
            customerName: customerInfo.name ? String(customerInfo.name).trim() : undefined,
            customerPhone: customerInfo.phone ? String(customerInfo.phone).trim() : undefined,
            guestNote: guestNote.trim() || undefined,
            subtotal,
            gstAmount,
            total,
            items: cartItems.map((ci, idx) => ({
                id: `oi-${now}-${idx}`,
                menuItemId: ci.menuItemId,
                name: ci.name,
                variantLabel: ci.variantLabel,
                unitPrice: ci.unitPrice,
                quantity: ci.quantity,
                notes: ci.notes.trim(),
                prepped: false,
            })),
        };
        persistAndBroadcast((prev) => {
            const orders = [newOrder, ...prev.orders];
            const tables = prev.tables.map((t) => t.code === tableCode
                ? {
                    ...t,
                    status: deriveTableStatusFromOrders({ ...t, status: 'ordering' }, orders, false),
                    updatedAt: now,
                }
                : t);
            return { ...prev, orders, tables };
        });
        fetch(API_ORDERS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tableCode,
                customerName: newOrder.customerName,
                customerPhone: newOrder.customerPhone,
                guestNote: newOrder.guestNote || '',
                items: newOrder.items,
            }),
        }).catch(() => {});
        return newOrder;
    }, [persistAndBroadcast]);
    const advanceOrderStatus = useCallback((orderId, nextStatus) => {
        const now = Date.now();
        persistAndBroadcast((prev) => {
            let affectedTableCode = '';
            const orders = prev.orders.map((o) => {
                if (o.id !== orderId)
                    return o;
                affectedTableCode = o.tableCode;
                return {
                    ...o,
                    status: nextStatus,
                    updatedAt: now,
                    acceptedAt: nextStatus === 'accepted' || nextStatus === 'preparing'
                        ? o.acceptedAt ?? now
                        : o.acceptedAt,
                    readyAt: nextStatus === 'ready' ? now : o.readyAt,
                    servedAt: nextStatus === 'served' ? now : o.servedAt,
                    items: nextStatus === 'ready' || nextStatus === 'served'
                        ? o.items.map((it) => ({ ...it, prepped: true }))
                        : o.items,
                };
            });
            const tables = prev.tables.map((t) => t.code === affectedTableCode
                ? {
                    ...t,
                    status: deriveTableStatusFromOrders(t, orders, true),
                    updatedAt: now,
                }
                : t);
            return { ...prev, orders, tables };
        });
    }, [persistAndBroadcast]);
    const toggleOrderItemPrepped = useCallback((orderId, orderItemId) => {
        const now = Date.now();
        persistAndBroadcast((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => o.id !== orderId
                ? o
                : {
                    ...o,
                    updatedAt: now,
                    items: o.items.map((it) => it.id === orderItemId ? { ...it, prepped: !it.prepped } : it),
                }),
        }));
    }, [persistAndBroadcast]);
    const requestBill = useCallback((tableCode) => {
        const now = Date.now();
        persistAndBroadcast((prev) => ({
            ...prev,
            tables: prev.tables.map((t) => t.code === tableCode
                ? { ...t, status: 'bill-requested', updatedAt: now }
                : t),
        }));
        fetch(API_BILL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tableCode }),
        }).catch(() => {});
    }, [persistAndBroadcast]);
    const settleAndResetTable = useCallback((tableCode) => {
        const now = Date.now();
        persistAndBroadcast((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => o.tableCode === tableCode && !o.settled
                ? {
                    ...o,
                    status: 'served',
                    servedAt: o.servedAt ?? now,
                    updatedAt: now,
                    settled: true,
                }
                : o),
            tables: prev.tables.map((t) => t.code === tableCode
                ? { ...t, status: 'available', updatedAt: now }
                : t),
        }));
    }, [persistAndBroadcast]);
    const addTable = useCallback((input) => {
        const cleanCode = input.code.trim();
        if (!cleanCode)
            return { ok: false, error: 'Table code is required.' };
        const exists = state.tables.some((t) => t.code.toLowerCase() === cleanCode.toLowerCase());
        if (exists) {
            return { ok: false, error: `Table "${cleanCode}" already exists.` };
        }
        const now = Date.now();
        const newTable = {
            id: `tbl-${now}`,
            code: cleanCode,
            zone: input.zone.trim() || 'Main Dining',
            seats: Math.max(1, Number(input.seats) || 2),
            status: input.status ?? 'available',
            updatedAt: now,
        };
        persistAndBroadcast((prev) => ({
            ...prev,
            tables: [...prev.tables, newTable],
        }));
        return { ok: true, table: newTable };
    }, [persistAndBroadcast, state.tables]);
    const addTableZone = useCallback((zoneName) => {
        const clean = String(zoneName || '').trim();
        if (!clean)
            return { ok: false, error: 'Category name is required.' };
        const currentZones = state.tableZones ?? TABLE_ZONES;
        if (currentZones.some((z) => z.toLowerCase() === clean.toLowerCase())) {
            return { ok: false, error: `Category "${clean}" already exists.` };
        }
        persistAndBroadcast((prev) => ({
            ...prev,
            tableZones: [...(prev.tableZones ?? TABLE_ZONES), clean],
        }));
        return { ok: true, zone: clean };
    }, [persistAndBroadcast, state.tableZones]);
    const deleteTableZone = useCallback((zoneName) => {
        const inUse = state.tables.some((t) => t.zone === zoneName);
        if (inUse) {
            return { ok: false, error: `Cannot delete "${zoneName}" while tables are assigned to it.` };
        }
        persistAndBroadcast((prev) => ({
            ...prev,
            tableZones: (prev.tableZones ?? TABLE_ZONES).filter((z) => z !== zoneName),
        }));
        return { ok: true };
    }, [persistAndBroadcast, state.tables]);
    const updateTable = useCallback((id, patch) => {
        const now = Date.now();
        const target = state.tables.find((t) => t.id === id);
        if (!target)
            return { ok: false, error: 'Table not found.' };
        const nextCode = patch.code ? patch.code.trim() : target.code;
        if (!nextCode)
            return { ok: false, error: 'Table code cannot be empty.' };
        const duplicate = state.tables.some((t) => t.id !== id && t.code.toLowerCase() === nextCode.toLowerCase());
        if (duplicate) {
            return { ok: false, error: `Table "${nextCode}" already exists.` };
        }
        persistAndBroadcast((prev) => ({
            ...prev,
            tables: prev.tables.map((t) => t.id === id
                ? {
                    ...t,
                    ...patch,
                    code: nextCode,
                    updatedAt: now,
                }
                : t),
            orders: nextCode !== target.code
                ? prev.orders.map((o) => o.tableCode === target.code ? { ...o, tableCode: nextCode } : o)
                : prev.orders,
        }));
        return { ok: true };
    }, [persistAndBroadcast, state.tables]);
    const deleteTable = useCallback((id, force = false) => {
        const target = state.tables.find((t) => t.id === id);
        if (!target)
            return { ok: false, error: 'Table not found.' };
        const activeOrders = state.orders.filter((o) => o.tableCode === target.code && !o.settled);
        if (activeOrders.length > 0 && !force) {
            return {
                ok: false,
                hasActiveOrders: true,
                activeCount: activeOrders.length,
                error: `${target.code} has ${activeOrders.length} active order(s).`,
            };
        }
        const now = Date.now();
        persistAndBroadcast((prev) => ({
            ...prev,
            tables: prev.tables.filter((t) => t.id !== id),
            orders: force
                ? prev.orders.map((o) => o.tableCode === target.code && !o.settled
                    ? { ...o, status: 'served', settled: true, updatedAt: now }
                    : o)
                : prev.orders,
        }));
        return { ok: true };
    }, [persistAndBroadcast, state.orders, state.tables]);
    const toggleMenuAvailability = useCallback((menuItemId) => {
        persistAndBroadcast((prev) => ({
            ...prev,
            menu: prev.menu.map((m) => m.id === menuItemId ? { ...m, available: !m.available } : m),
        }));
    }, [persistAndBroadcast]);
    const addMenuItem = useCallback((item) => {
        const newItem = {
            ...item,
            id: `menu-${Date.now()}`,
        };
        persistAndBroadcast((prev) => ({
            ...prev,
            menu: [newItem, ...prev.menu],
        }));
        return newItem;
    }, [persistAndBroadcast]);
    const updateMenuItem = useCallback((id, patch) => {
        persistAndBroadcast((prev) => ({
            ...prev,
            menu: prev.menu.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }));
    }, [persistAndBroadcast]);
    const deleteMenuItem = useCallback((id) => {
        persistAndBroadcast((prev) => ({
            ...prev,
            menu: prev.menu.filter((m) => m.id !== id),
        }));
    }, [persistAndBroadcast]);
    const setTableCount = useCallback((targetCount) => {
        const desired = Math.max(1, Math.min(100, Math.floor(Number(targetCount) || 1)));
        const now = Date.now();
        persistAndBroadcast((prev) => {
            const current = [...prev.tables];
            if (desired > current.length) {
                const existingCodes = new Set(current.map((t) => t.code.toLowerCase()));
                let num = 1;
                while (current.length < desired) {
                    const code = `T-${String(num).padStart(2, '0')}`;
                    num += 1;
                    if (existingCodes.has(code.toLowerCase()))
                        continue;
                    existingCodes.add(code.toLowerCase());
                    current.push({
                        id: `tbl-${now}-${num}`,
                        code,
                        zone: 'Main Dining',
                        seats: 4,
                        status: 'available',
                        updatedAt: now,
                    });
                }
                return { ...prev, tables: current };
            }
            if (desired < current.length) {
                // Trim from the end, skipping any tables with active unsettled orders
                const activeTableCodes = new Set(prev.orders.filter((o) => !o.settled).map((o) => o.tableCode));
                for (let i = current.length - 1; i >= 0 && current.length > desired; i--) {
                    if (!activeTableCodes.has(current[i].code)) {
                        current.splice(i, 1);
                    }
                }
                return { ...prev, tables: current };
            }
            return prev;
        });
    }, [persistAndBroadcast]);
    const resetDemoData = useCallback(() => {
        const fresh = {
            tables: SEED_TABLES,
            tableZones: TABLE_ZONES,
            menu: SEED_MENU,
            orders: SEED_ORDERS,
            version: 1,
        };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        }
        catch {
            // ignore
        }
        setState(fresh);
        writeRtdb(fresh);
        if (typeof BroadcastChannel !== 'undefined') {
            try {
                const ch = new BroadcastChannel(CHANNEL_NAME);
                ch.postMessage(fresh);
                ch.close();
            }
            catch {
                // ignore
            }
        }
    }, [writeRtdb]);
    return {
        tables: state.tables,
        tableZones: state.tableZones ?? TABLE_ZONES,
        menu: state.menu,
        orders: state.orders,
        dbStatus,
        placeOrder,
        advanceOrderStatus,
        toggleOrderItemPrepped,
        requestBill,
        settleAndResetTable,
        addTable,
        addTableZone,
        deleteTableZone,
        updateTable,
        deleteTable,
        setTableCount,
        toggleMenuAvailability,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        resetDemoData,
    };
}
