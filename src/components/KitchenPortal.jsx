import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, BellOff, Check, CheckCircle2, ChefHat, Clock, Flame, History, Layers, PackageX, Printer, Search, Utensils, X } from 'lucide-react';
import { getDishImage, handleDishImageError } from '../data/dishImages';
function playKitchenChime() {
    try {
        const AudioCtx = window.AudioContext ||
            window.webkitAudioContext;
        if (!AudioCtx)
            return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(784, now); // G5
        gain1.gain.setValueAtTime(0.14, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.36);
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1046.5, now + 0.14); // C6
        gain2.gain.setValueAtTime(0.14, now + 0.14);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.14);
        osc2.stop(now + 0.56);
    }
    catch {
        // Ignore autoplay restrictions before user interaction
    }
}
function formatTimer(ms) {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export const KitchenPortal = ({ orders, menu, onAdvanceOrder, onToggleItemPrepped, onToggleMenuStock, onFeedback, }) => {
    const [chimeEnabled, setChimeEnabled] = useState(true);
    const [stockSearch, setStockSearch] = useState('');
    const [stockOnlyOut, setStockOnlyOut] = useState(false);
    const [showStockDrawer, setShowStockDrawer] = useState(false);
    const [showBatchPrep, setShowBatchPrep] = useState(true);
    const [showServedDrawer, setShowServedDrawer] = useState(false);
    const [ticketSearch, setTicketSearch] = useState('');
    const [kotTicket, setKotTicket] = useState(null);
    const [nowTick, setNowTick] = useState(() => Date.now());
    useEffect(() => {
        const id = window.setInterval(() => setNowTick(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, []);
    const matchesTicketFilter = useMemo(() => {
        const q = ticketSearch.trim().toLowerCase();
        return (o) => {
            if (!q) return true;
            return (
                o.tableCode.toLowerCase().includes(q) ||
                o.id.toLowerCase().includes(q) ||
                (o.customerName || '').toLowerCase().includes(q) ||
                o.items.some((it) => it.name.toLowerCase().includes(q))
            );
        };
    }, [ticketSearch]);
    const incoming = useMemo(() => orders
        .filter((o) => (o.status === 'placed' || o.status === 'accepted') && matchesTicketFilter(o))
        .sort((a, b) => a.createdAt - b.createdAt), [orders, matchesTicketFilter]);
    const preparing = useMemo(() => orders
        .filter((o) => o.status === 'preparing' && matchesTicketFilter(o))
        .sort((a, b) => a.createdAt - b.createdAt), [orders, matchesTicketFilter]);
    const ready = useMemo(() => orders
        .filter((o) => o.status === 'ready' && matchesTicketFilter(o))
        .sort((a, b) => a.createdAt - b.createdAt), [orders, matchesTicketFilter]);
    const recentServed = useMemo(() => orders
        .filter((o) => o.status === 'served')
        .sort((a, b) => (b.servedAt || b.updatedAt) - (a.servedAt || a.updatedAt))
        .slice(0, 12), [orders]);
    const batchPrepItems = useMemo(() => {
        const counts = new Map();
        for (const o of orders) {
            if (o.status !== 'placed' && o.status !== 'accepted' && o.status !== 'preparing') continue;
            for (const it of o.items) {
                if (it.prepped) continue;
                const key = it.variantLabel ? `${it.name} (${it.variantLabel})` : it.name;
                counts.set(key, (counts.get(key) || 0) + it.quantity);
            }
        }
        return Array.from(counts.entries())
            .map(([label, qty]) => ({ label, qty }))
            .sort((a, b) => b.qty - a.qty);
    }, [orders]);
    const prevIncomingIdsRef = useRef(new Set(incoming.map((o) => o.id)));
    useEffect(() => {
        const currentIds = new Set(incoming.map((o) => o.id));
        let hasNew = false;
        for (const id of currentIds) {
            if (!prevIncomingIdsRef.current.has(id)) {
                hasNew = true;
                break;
            }
        }
        if (hasNew && chimeEnabled) {
            playKitchenChime();
        }
        prevIncomingIdsRef.current = currentIds;
    }, [incoming, chimeEnabled]);
    const outOfStockCount = useMemo(() => menu.filter((m) => !m.available).length, [menu]);
    const filteredStockMenu = useMemo(() => {
        const q = stockSearch.trim().toLowerCase();
        return menu.filter((m) => {
            if (stockOnlyOut && m.available) return false;
            if (!q) return true;
            return m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
        });
    }, [menu, stockSearch, stockOnlyOut]);
    const renderTicket = (order, column) => {
        const elapsedMs = nowTick - order.createdAt;
        const elapsedMin = elapsedMs / 60_000;
        const slaState = elapsedMin >= 15 ? 'urgent' : elapsedMin >= 10 ? 'warning' : 'normal';
        const preppedCount = order.items.filter((i) => i.prepped).length;
        return (<div key={order.id} className={`rounded-xl border p-3.5 space-y-3 bg-[var(--surface-card)] transition ${slaState === 'urgent'
                ? 'border-rose-500/70'
                : slaState === 'warning'
                    ? 'border-amber-500/70'
                    : 'border-[var(--surface-border)]'}`}>
        {/* Ticket Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[var(--surface-border)] pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-base tabular-nums text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
                {order.tableCode}
              </span>
              <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                {order.id}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] tabular-nums mt-0.5">
              {preppedCount}/{order.items.length} dishes prepped
            </p>
            {(order.customerName || order.customerPhone) && (
              <p className="text-[11px] font-semibold text-[var(--ink-primary)] mt-0.5">
                {order.customerName || 'Guest'}
                {order.customerPhone ? ` · ${order.customerPhone}` : ''}
              </p>
            )}
          </div>

          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-mono font-bold tabular-nums ${slaState === 'urgent'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : slaState === 'warning'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'}`}>
            {slaState === 'urgent' ? (<AlertTriangle className="w-3.5 h-3.5"/>) : (<Clock className="w-3.5 h-3.5"/>)}
            {formatTimer(elapsedMs)}
          </span>
        </div>

        {/* Order-Level Guest Note */}
        {order.guestNote && (<div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-200">
            Guest Note: {order.guestNote}
          </div>)}

        {/* Item-Level Prep Checkboxes */}
        <div className="space-y-1.5">
          {order.items.map((item) => (<button key={item.id} type="button" onClick={() => onToggleItemPrepped(order.id, item.id)} className={`w-full text-left p-2 rounded-lg border flex items-start gap-2.5 transition cursor-pointer ${item.prepped
                    ? 'border-[var(--brand-gold)]/50 bg-[var(--brand-gold)]/10'
                    : 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)]/60'}`}>
              <span className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${item.prepped
                    ? 'bg-[var(--brand-gold)] border-[var(--brand-gold)] text-[#2A050A]'
                    : 'border-[var(--ink-muted)]'}`}>
                {item.prepped && <Check className="w-3 h-3"/>}
              </span>
              <img src={getDishImage(item.name)} alt={item.name} onError={handleDishImageError} loading="lazy" className="w-9 h-9 rounded-lg object-cover border border-[var(--surface-border)] shrink-0"/>
              <div className="flex-1 min-w-0">
                <div className={`text-xs font-semibold flex items-center gap-1.5 ${item.prepped ? 'line-through text-[var(--ink-muted)]' : ''}`}>
                  <span className="tabular-nums font-bold">{item.quantity}×</span>
                  <span className="truncate">
                    {item.name}
                    {item.variantLabel ? ` (${item.variantLabel})` : ''}
                  </span>
                </div>
                {item.notes && (<p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mt-0.5">
                    ↳ {item.notes}
                  </p>)}
              </div>
            </button>))}
        </div>

        {/* Action Button + KOT */}
        <div className="pt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setKotTicket(order)}
            title="View / Print KOT"
            className="p-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--ink-secondary)] hover:border-[var(--brand-gold)] hover:text-[var(--ink-primary)] transition cursor-pointer shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          {column === 'incoming' && (<button type="button" onClick={() => {
                    onAdvanceOrder(order.id, 'preparing');
                    onFeedback('ticket-bumped', order.tableCode);
                }} className="flex-1 py-2 rounded-lg font-display font-bold text-xs bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] transition cursor-pointer flex items-center justify-center gap-1.5">
              <Flame className="w-3.5 h-3.5"/>
              Accept &amp; Start Preparing
            </button>)}
          {column === 'preparing' && (<button type="button" onClick={() => {
                    onAdvanceOrder(order.id, 'ready');
                    onFeedback('ticket-bumped', order.tableCode);
                }} className="flex-1 py-2 rounded-lg font-display font-bold text-xs bg-[var(--brand-gold)] text-[#2A050A] hover:bg-[var(--brand-gold-bright)] transition cursor-pointer flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5"/>
              Mark Ready to Serve
            </button>)}
          {column === 'ready' && (<button type="button" onClick={() => {
                    onAdvanceOrder(order.id, 'served');
                    onFeedback('ticket-bumped', order.tableCode);
                }} className="flex-1 py-2 rounded-lg font-display font-bold text-xs bg-[var(--brand-gold)] text-[#2A050A] hover:bg-[var(--brand-gold-bright)] transition cursor-pointer flex items-center justify-center gap-1.5">
              <Utensils className="w-3.5 h-3.5"/>
              Mark Served / Bump
            </button>)}
        </div>
      </div>);
    };
    return (<div className="space-y-5">
      {/* KDS Top Toolbar */}
      <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] flex items-center justify-center">
            <ChefHat className="w-5 h-5"/>
          </div>
          <div>
            <h2 className="font-display font-bold text-base">
              Kitchen Preparation Display (KDS)
            </h2>
            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
              {incoming.length} incoming · {preparing.length} preparing · {ready.length} ready · 15m SLA target
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={ticketSearch}
              onChange={(e) => setTicketSearch(e.target.value)}
              placeholder="Filter table or dish..."
              className="w-full sm:w-48 pl-8 pr-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"
            />
          </div>

          {incoming.length > 1 && (
            <button
              type="button"
              onClick={() => {
                for (const o of incoming) onAdvanceOrder(o.id, 'preparing');
                onFeedback('ticket-bumped', 'ALL');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--brand-maroon)] text-white cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              Accept All ({incoming.length})
            </button>
          )}

          <button type="button" onClick={() => setShowBatchPrep((v) => !v)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${showBatchPrep ? 'border-[var(--brand-gold)]/50 bg-[var(--brand-gold)]/15 text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]' : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--ink-secondary)]'}`}>
            <Layers className="w-3.5 h-3.5" />
            Batch Prep
          </button>

          <button type="button" onClick={() => setShowServedDrawer((v) => !v)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${showServedDrawer ? 'border-[var(--brand-gold)]/50 bg-[var(--brand-gold)]/15' : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'}`}>
            <History className="w-3.5 h-3.5" />
            Served ({recentServed.length})
          </button>

          <button type="button" onClick={() => {
            const next = !chimeEnabled;
            setChimeEnabled(next);
            if (next)
                playKitchenChime();
        }} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${chimeEnabled
            ? 'border-[var(--brand-gold)]/50 bg-[var(--brand-gold)]/15 text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]'
            : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--ink-muted)]'}`}>
            {chimeEnabled ? <Bell className="w-3.5 h-3.5"/> : <BellOff className="w-3.5 h-3.5"/>}
            Chime {chimeEnabled ? 'On' : 'Off'}
          </button>

          <button type="button" onClick={() => setShowStockDrawer((v) => !v)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] transition cursor-pointer">
            <PackageX className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"/>
            Live Stock / 86 Control
            {outOfStockCount > 0 && (<span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[10px] font-bold tabular-nums">
                {outOfStockCount}
              </span>)}
          </button>
        </div>
      </div>

      {/* Live Stock / 86 Drawer */}
      {showStockDrawer && (<div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm">
                Instant 86&apos;d / Sold Out Control
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Toggling an item immediately updates the Customer QR Menu across all tables.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setStockOnlyOut((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                  stockOnlyOut
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : 'border-[var(--surface-border)] bg-[var(--surface-bg)] text-[var(--ink-secondary)]'
                }`}
              >
                86&apos;d Only ({outOfStockCount})
              </button>
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"/>
                <input type="text" value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} placeholder="Filter dish or category..." className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"/>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
            {filteredStockMenu.map((m) => (<button key={m.id} type="button" onClick={() => onToggleMenuStock(m.id)} className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 text-left transition cursor-pointer ${m.available
                    ? 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)]/60'
                    : 'border-rose-500/40 bg-rose-500/10'}`}>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{m.name}</p>
                  <p className="text-[11px] text-[var(--ink-muted)]">{m.category}</p>
                </div>
                <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${m.available
                    ? 'bg-[var(--brand-gold)]/15 text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]'
                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'}`}>
                  {m.available ? 'In Stock' : "86'd"}
                </span>
              </button>))}
          </div>
        </div>)}

      {/* Batch Prep Aggregator (All-Day Dish Counts) */}
      {showBatchPrep && batchPrepItems.length > 0 && (
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Active Batch Prep Queue (Unprepped Items)
            </span>
            <span className="text-[11px] text-[var(--ink-muted)]">
              {batchPrepItems.reduce((s, b) => s + b.qty, 0)} dishes total
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {batchPrepItems.map((b) => (
              <span
                key={b.label}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--brand-gold)]/35 bg-[var(--surface-elevated)] text-xs font-semibold"
              >
                <strong className="font-display text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)] tabular-nums">
                  {b.qty}×
                </strong>
                <span>{b.label}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recently Served History Drawer */}
      {showServedDrawer && (
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm">Recently Served / Bumped</h3>
            <span className="text-xs text-[var(--ink-muted)]">Last {recentServed.length} tickets</span>
          </div>
          {recentServed.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">No served orders yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recentServed.map((o) => (
                <div key={o.id} className="rounded-lg border border-[var(--surface-border)] bg-[var(--surface-bg)] p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>{o.tableCode} · {o.id}</span>
                    <span className="text-[10px] text-[var(--ink-muted)] font-normal">
                      {new Date(o.servedAt || o.updatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                    {o.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3-Column KDS Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Column 1: New Incoming */}
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-elevated)]/60 p-3 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-amber-700 dark:text-amber-300">
              New Incoming
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-amber-500/20 text-amber-800 dark:text-amber-200">
              {incoming.length}
            </span>
          </div>
          {incoming.length === 0 ? (<p className="text-xs text-[var(--ink-muted)] text-center py-8">
              No incoming tickets
            </p>) : (<div className="space-y-3">
              {incoming.map((o) => renderTicket(o, 'incoming'))}
            </div>)}
        </div>

        {/* Column 2: Preparing */}
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-elevated)]/60 p-3 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-orange-700 dark:text-orange-300">
              Preparing
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-orange-500/20 text-orange-800 dark:text-orange-200">
              {preparing.length}
            </span>
          </div>
          {preparing.length === 0 ? (<p className="text-xs text-[var(--ink-muted)] text-center py-8">
              No dishes currently on the pass
            </p>) : (<div className="space-y-3">
              {preparing.map((o) => renderTicket(o, 'preparing'))}
            </div>)}
        </div>

        {/* Column 3: Ready to Serve */}
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-elevated)]/60 p-3 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]">
              Ready to Serve
            </h3>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold tabular-nums bg-[var(--brand-gold)]/20 text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]">
              {ready.length}
            </span>
          </div>
          {ready.length === 0 ? (<p className="text-xs text-[var(--ink-muted)] text-center py-8">
              No orders waiting for runner
            </p>) : (<div className="space-y-3">
              {ready.map((o) => renderTicket(o, 'ready'))}
            </div>)}
        </div>
      </div>

      {/* KOT Print Modal */}
      {kotTicket && (
        <div className="animate-backdrop-in fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="animate-modal-in w-full max-w-xs rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--surface-border)] pb-2 no-print">
              <span className="font-display font-bold text-sm">Kitchen Order Ticket (KOT)</span>
              <button type="button" onClick={() => setKotTicket(null)} className="p-1 rounded hover:bg-[var(--surface-elevated)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="font-mono text-xs space-y-2">
              <div className="flex justify-between font-bold">
                <span>{kotTicket.tableCode}</span>
                <span>{kotTicket.id}</span>
              </div>
              {kotTicket.customerName && (
                <div>Guest: {kotTicket.customerName} {kotTicket.customerPhone ? `(${kotTicket.customerPhone})` : ''}</div>
              )}
              {kotTicket.guestNote && (
                <div className="p-1.5 rounded bg-amber-500/15 font-semibold">Note: {kotTicket.guestNote}</div>
              )}
              <div className="border-t border-dashed border-[var(--surface-border)] pt-2 space-y-1">
                {kotTicket.items.map((it) => (
                  <div key={it.id}>
                    <div>{it.quantity}× {it.name}{it.variantLabel ? ` (${it.variantLabel})` : ''}</div>
                    {it.notes && <div className="pl-3 text-[11px] opacity-80">* {it.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 rounded-lg font-display font-bold text-xs bg-[var(--brand-maroon)] text-white cursor-pointer flex items-center justify-center gap-1.5 no-print"
            >
              <Printer className="w-3.5 h-3.5" />
              Print KOT
            </button>
          </div>
        </div>
      )}
    </div>);
};
