import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getDishImage, handleDishImageError } from '../data/dishImages';
import { BRAND_INFO, MENU_CATEGORIES } from '../data/seedData';
import { TableGate } from './TableGate';

const QUICK_NOTES = [
  'Less spicy',
  'No onion / garlic (Jain)',
  'Extra cheese',
  'Serve with room service',
];

const ORDER_STAGES = [
  { key: 'placed', label: 'Placed' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'served', label: 'Served' },
];

function formatElapsed(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CustomerPortal = ({
  tables,
  menu,
  orders,
  activeTableCode,
  onSelectTableCode,
  onPlaceOrder,
  onRequestBill,
  onFeedback,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [dietaryFilter, setDietaryFilter] = useState('all');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState(() => {
    try { return localStorage.getItem('rudra_guest_name') || ''; } catch { return ''; }
  });
  const [customerPhone, setCustomerPhone] = useState(() => {
    try { return localStorage.getItem('rudra_guest_phone') || ''; } catch { return ''; }
  });
  const [orderFormError, setOrderFormError] = useState(null);
  const [orderGuestNote, setOrderGuestNote] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [customizingItem, setCustomizingItem] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(undefined);
  const [customQty, setCustomQty] = useState(1);
  const [customNotes, setCustomNotes] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [justPlacedId, setJustPlacedId] = useState(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentTable = useMemo(
    () => (activeTableCode ? tables.find((t) => t.code === activeTableCode) ?? null : null),
    [tables, activeTableCode]
  );

  const tableOrders = useMemo(
    () =>
      orders
        .filter((o) => o.tableCode === currentTable?.code && !o.settled)
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders, currentTable]
  );

  const availableCategories = useMemo(() => {
    const present = new Set(menu.map((m) => m.category));
    const ordered = MENU_CATEGORIES.filter((c) => present.has(c));
    const extras = Array.from(present).filter((c) => !MENU_CATEGORIES.includes(c));
    return ['All', ...ordered, ...extras];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (dietaryFilter !== 'all' && !item.dietary.includes(dietaryFilter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menu, selectedCategory, dietaryFilter, searchQuery]);

  const cartQtyByItemId = useMemo(() => {
    const map = new Map();
    for (const c of cart) {
      map.set(c.menuItemId, (map.get(c.menuItemId) ?? 0) + c.quantity);
    }
    return map;
  }, [cart]);

  const openCustomizeModal = (item) => {
    if (!item.available) return;
    setCustomizingItem(item);
    setSelectedVariant(item.variants?.[0]);
    setCustomQty(1);
    setCustomNotes('');
  };

  const handleConfirmAddToCart = () => {
    if (!customizingItem) return;
    const unitPrice = selectedVariant ? selectedVariant.price : customizingItem.price;
    const variantLabel = selectedVariant?.label;
    const trimmedNotes = customNotes.trim();
    const key = `${customizingItem.id}__${variantLabel ?? 'std'}__${trimmedNotes}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: c.quantity + customQty } : c
        );
      }
      return [
        ...prev,
        {
          key,
          menuItemId: customizingItem.id,
          name: customizingItem.name,
          variantLabel,
          unitPrice,
          quantity: customQty,
          notes: trimmedNotes,
          prepMinutes: customizingItem.prepMinutes,
        },
      ];
    });

    onFeedback('cart-add', currentTable?.code);
    setCustomizingItem(null);
  };

  const quickAddToCart = (item) => {
    if (!item.available) return;
    if (item.variants && item.variants.length > 0) {
      openCustomizeModal(item);
      return;
    }
    const key = `${item.id}__std__`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
          notes: '',
          prepMinutes: item.prepMinutes,
        },
      ];
    });
    onFeedback('cart-add', currentTable?.code);
  };

  const decrementByMenuItemId = (menuItemId) => {
    setCart((prev) => {
      const idx = prev.findLastIndex((c) => c.menuItemId === menuItemId);
      if (idx === -1) return prev;
      return prev
        .map((c, i) => (i === idx ? { ...c, quantity: c.quantity - 1 } : c))
        .filter((c) => c.quantity > 0);
    });
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const cartStats = useMemo(() => {
    const count = cart.reduce((s, c) => s + c.quantity, 0);
    const subtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
    const gst = Math.round(subtotal * BRAND_INFO.gstRate);
    const total = subtotal + gst;
    return { count, subtotal, gst, total };
  }, [cart]);

  const handlePlaceOrder = () => {
    if (!currentTable || cart.length === 0) return;
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (!cleanName) {
      setOrderFormError('Please enter your name before placing the order.');
      return;
    }
    if (cleanPhone.length < 10) {
      setOrderFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setOrderFormError(null);
    try {
      localStorage.setItem('rudra_guest_name', cleanName);
      localStorage.setItem('rudra_guest_phone', customerPhone.trim());
    } catch {
      // ignore
    }
    const created = onPlaceOrder(currentTable.code, cart, orderGuestNote, {
      name: cleanName,
      phone: customerPhone.trim(),
    });
    if (created) {
      setCart([]);
      setOrderGuestNote('');
      setMobileCartOpen(false);
      setJustPlacedId(created.id);
      onFeedback('order-placed', currentTable.code);
      window.setTimeout(() => setJustPlacedId(null), 5000);
    }
  };

  const tableGrandTotal = useMemo(
    () => tableOrders.reduce((sum, o) => sum + o.total, 0),
    [tableOrders]
  );

  if (!currentTable) {
    return <TableGate tables={tables} onSelectTable={onSelectTableCode} />;
  }

  return (
    <div className="space-y-6">
      {/* Table Session Bar */}
      <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-2 h-2 rounded-full bg-[var(--brand-gold)] shrink-0" />
          <span className="font-display font-bold text-sm sm:text-base tabular-nums">
            {currentTable?.code ?? activeTableCode}
          </span>
          <span className="text-xs text-[var(--ink-muted)]">·</span>
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            {currentTable?.zone ?? 'Dining'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select Table or Room"
            value={currentTable?.code ?? ''}
            onChange={(e) => onSelectTableCode(e.target.value)}
            className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)] cursor-pointer"
          >
            {tables.map((t) => (
              <option key={t.id} value={t.code}>
                {t.code} — {t.zone}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onSelectTableCode(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-3 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--brand-gold)] transition cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR</span>
          </button>

          {tableOrders.length > 0 && currentTable && (
            <button
              type="button"
              disabled={currentTable.status === 'bill-requested'}
              onClick={() => onRequestBill(currentTable.code)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                currentTable.status === 'bill-requested'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 cursor-default'
                  : 'bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] shadow-sm'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              {currentTable.status === 'bill-requested'
                ? 'Bill Requested'
                : `Request Bill · ₹${tableGrandTotal}`}
            </button>
          )}
        </div>
      </div>

      {/* Live Order Status Tracker */}
      {tableOrders.length > 0 && (
        <section className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 sm:p-5 space-y-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-xs uppercase tracking-wider text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)] flex items-center gap-2">
              <BellRing className="w-4 h-4" />
              Live Order Tracker · {currentTable?.code}
            </h2>
            <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
              {tableOrders.length} active round{tableOrders.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {tableOrders.map((order) => {
              const stageIndex = ORDER_STAGES.findIndex((s) => s.key === order.status);
              const elapsed = formatElapsed(nowTick - order.createdAt);
              const isJustPlaced = order.id === justPlacedId;

              return (
                <div
                  key={order.id}
                  className={`rounded-xl border p-4 transition ${
                    isJustPlaced
                      ? 'border-[var(--brand-gold)] bg-[var(--brand-gold)]/10'
                      : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm tabular-nums">
                        {order.id}
                      </span>
                      <span className="text-xs font-bold tabular-nums text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
                        ₹{order.total}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums px-2 py-0.5 rounded-lg bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-secondary)]">
                      <Clock className="w-3 h-3" />
                      {elapsed}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 mb-3">
                    {ORDER_STAGES.map((stage, idx) => {
                      const done = idx <= stageIndex;
                      const current = idx === stageIndex;
                      return (
                        <div key={stage.key} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              done
                                ? current
                                  ? 'bg-[var(--brand-gold)]'
                                  : 'bg-[var(--brand-maroon)] dark:bg-[var(--brand-gold-dark)]'
                                : 'bg-[var(--surface-border)]'
                            }`}
                          />
                          <p
                            className={`text-[10px] text-center font-semibold ${
                              current
                                ? 'text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]'
                                : done
                                  ? 'text-[var(--brand-maroon)] dark:text-[var(--brand-gold)]'
                                  : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            {stage.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-xs text-[var(--ink-secondary)] space-y-1.5 border-t border-[var(--surface-border)] pt-2">
                    {order.items.map((it) => (
                      <div key={it.id} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={getDishImage(it.name)}
                            alt={it.name}
                            onError={handleDishImageError}
                            loading="lazy"
                            className="w-7 h-7 rounded-md object-cover border border-[var(--surface-border)] shrink-0"
                          />
                          <span className="truncate">
                            <strong className="tabular-nums">{it.quantity}×</strong> {it.name}
                            {it.variantLabel ? ` (${it.variantLabel})` : ''}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 font-medium">
                          ₹{it.unitPrice * it.quantity}
                        </span>
                      </div>
                    ))}
                    {order.guestNote && (
                      <p className="text-[11px] italic text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold)] pt-1">
                        Note: {order.guestNote}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Menu Browser + Sticky Order Tray */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Search & Filters */}
          <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4 space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Paneer, Pizza, Maggi, Shake, Combo..."
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'jain', label: 'Jain' },
                  { id: 'chef-special', label: 'Specials' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDietaryFilter(f.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      dietaryFilter === f.id
                        ? 'bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210]'
                        : 'bg-[var(--surface-bg)] text-[var(--ink-secondary)] border border-[var(--surface-border)] hover:border-[var(--brand-gold)]/60'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Rail */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[var(--brand-gold)] text-[#2A050A] shadow-xs'
                      : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Menu Grid */}
          {filteredMenu.length === 0 ? (
            <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-12 text-center">
              <UtensilsCrossed className="w-9 h-9 mx-auto text-[var(--ink-muted)] mb-2.5" />
              <p className="font-display font-bold text-sm">No dishes match your filter</p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Rudra Inn serves 100% Pure Veg cuisine. Clear your search or dietary filter to view all dishes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredMenu.map((item, idx) => {
                const hasVariants = item.variants && item.variants.length > 0;
                const qtyInCart = cartQtyByItemId.get(item.id) ?? 0;

                return (
                  <div
                    key={item.id}
                    style={{ animationDelay: `${Math.min(idx, 12) * 28}ms` }}
                    className={`animate-card-in group rounded-2xl border overflow-hidden flex flex-col justify-between ${
                      item.available
                        ? 'interactive-card border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-gold)]/85 hover:shadow-lg'
                        : 'border-[var(--surface-border)] bg-[var(--surface-elevated)]/60 opacity-60'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!item.available}
                      onClick={() => openCustomizeModal(item)}
                      className="w-full text-left cursor-pointer disabled:cursor-not-allowed"
                    >
                      <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[var(--surface-elevated)]">
                        <img
                          src={getDishImage(item)}
                          alt={item.name}
                          onError={handleDishImageError}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                        />
                        {!item.available && (
                          <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#141210]/85 text-[#F5F2ED] text-[11px] font-bold">
                            Sold Out
                          </span>
                        )}
                      </div>
                      <div className="px-3.5 pt-3 pb-1.5">
                        <div className="font-display font-bold text-sm leading-snug line-clamp-1">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                          {item.category}
                        </div>
                      </div>
                    </button>

                    <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between gap-2">
                      <span className="font-display font-extrabold text-sm tabular-nums text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
                        {hasVariants
                          ? `₹${item.variants[0].price} / ₹${item.variants[1]?.price ?? item.price}`
                          : `₹${item.price}`}
                      </span>

                      {qtyInCart > 0 && !hasVariants ? (
                        <div className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] px-2 py-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => decrementByMenuItemId(item.id)}
                            className="p-0.5 hover:opacity-80 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold tabular-nums w-4 text-center">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => quickAddToCart(item)}
                            className="p-0.5 hover:opacity-80 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!item.available}
                          onClick={() => quickAddToCart(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {hasVariants ? 'Select' : 'Add'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Desktop Order Tray */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-20 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--surface-border)] pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold)]" />
              <h2 className="font-display font-bold text-base">
                Order Tray · {currentTable?.code}
              </h2>
            </div>
            <span className="text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-full bg-[var(--surface-elevated)]">
              {cartStats.count} item{cartStats.count === 1 ? '' : 's'}
            </span>
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <ShoppingBag className="w-7 h-7 mx-auto text-[var(--ink-muted)]/60" />
              <p className="text-xs font-medium text-[var(--ink-secondary)]">Your tray is empty</p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Tap + Add on any dish to send an order to the kitchen.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {cart.map((c) => (
                  <div
                    key={c.key}
                    className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getDishImage(c.name)}
                          alt={c.name}
                          onError={handleDishImageError}
                          className="w-9 h-9 rounded-lg object-cover border border-[var(--surface-border)] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-snug truncate">
                            {c.name}
                            {c.variantLabel ? ` (${c.variantLabel})` : ''}
                          </p>
                          {c.notes && (
                            <p className="text-[11px] text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold)] italic mt-0.5 truncate">
                              &ldquo;{c.notes}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateCartQty(c.key, -c.quantity)}
                        className="text-[var(--ink-muted)] hover:text-rose-600 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.key, -1)}
                          className="p-0.5 hover:text-[var(--brand-maroon)] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold tabular-nums w-4 text-center">
                          {c.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.key, 1)}
                          className="p-0.5 hover:text-[var(--brand-maroon)] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold tabular-nums">
                        ₹{c.unitPrice * c.quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (orderFormError) setOrderFormError(null);
                    }}
                    placeholder="e.g., Rahul Verma"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (orderFormError) setOrderFormError(null);
                    }}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                  Kitchen / Table Note (optional)
                </label>
                <input
                  type="text"
                  value={orderGuestNote}
                  onChange={(e) => setOrderGuestNote(e.target.value)}
                  placeholder="e.g., Serve starters first, Jain prep"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)]"
                />
              </div>

              {orderFormError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-700 dark:text-red-300">
                  {orderFormError}
                </div>
              )}

              <div className="border-t border-[var(--surface-border)] pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-[var(--ink-secondary)]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">₹{cartStats.subtotal}</span>
                </div>
                <div className="flex justify-between text-[var(--ink-secondary)]">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">₹{cartStats.gst}</span>
                </div>
                <div className="flex justify-between font-display font-extrabold text-sm pt-1">
                  <span>Total Payable</span>
                  <span className="tabular-nums text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
                    ₹{cartStats.total}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePlaceOrder}
                className="w-full py-3 rounded-xl font-display font-bold text-sm bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] border border-[var(--brand-gold)]/40 transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                <ChefHat className="w-4 h-4" />
                Place QR Order · ₹{cartStats.total}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Mobile Floating Cart Bar */}
      {cartStats.count > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full py-3.5 px-4 rounded-2xl bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] border border-[var(--brand-gold)]/50 shadow-xl flex items-center justify-between font-display font-bold text-sm"
          >
            <span className="flex items-center gap-2 tabular-nums">
              <ShoppingBag className="w-4 h-4" />
              {cartStats.count} item{cartStats.count > 1 ? 's' : ''} in tray
            </span>
            <span className="tabular-nums">View &amp; Place · ₹{cartStats.total}</span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Up Cart Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end">
          <div className="w-full rounded-t-2xl bg-[var(--surface-card)] border-t border-[var(--surface-border)] p-4 max-h-[85vh] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Order Tray · {currentTable?.code}
              </h3>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--surface-elevated)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 flex-1">
              {cart.map((c) => (
                <div
                  key={c.key}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)]"
                >
                  <div>
                    <p className="text-xs font-bold">
                      {c.name}
                      {c.variantLabel ? ` (${c.variantLabel})` : ''}
                    </p>
                    {c.notes && (
                      <p className="text-[11px] italic text-[var(--ink-muted)]">{c.notes}</p>
                    )}
                    <p className="text-xs font-bold tabular-nums mt-0.5">
                      ₹{c.unitPrice * c.quantity}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.key, -1)}
                      className="p-1.5 rounded-lg border border-[var(--surface-border)]"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold tabular-nums">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(c.key, 1)}
                      className="p-1.5 rounded-lg border border-[var(--surface-border)]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  if (orderFormError) setOrderFormError(null);
                }}
                placeholder="Your Name *"
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"
                required
              />
              <input
                type="tel"
                inputMode="numeric"
                value={customerPhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  if (orderFormError) setOrderFormError(null);
                }}
                placeholder="Mobile Number *"
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"
                required
              />
            </div>
            <input
              type="text"
              value={orderGuestNote}
              onChange={(e) => setOrderGuestNote(e.target.value)}
              placeholder="Kitchen / table note (optional)"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs"
            />
            {orderFormError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-700 dark:text-red-300">
                {orderFormError}
              </div>
            )}
            <button
              type="button"
              onClick={handlePlaceOrder}
              className="w-full py-3 rounded-xl font-display font-bold text-sm bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210]"
            >
              Place Order · ₹{cartStats.total} (incl. ₹{cartStats.gst} GST)
            </button>
          </div>
        </div>
      )}

      {/* Item Customization Modal */}
      {customizingItem && (
        <div className="animate-backdrop-in fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal-in w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-2xl">
            <div className="relative h-44 w-full bg-[var(--surface-elevated)]">
              <img
                src={getDishImage(customizingItem)}
                alt={customizingItem.name}
                onError={handleDishImageError}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setCustomizingItem(null)}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h3 className="font-display font-bold text-lg">{customizingItem.name}</h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  {customizingItem.description}
                </p>
              </div>

            {customizingItem.variants && customizingItem.variants.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Select Preparation
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {customizingItem.variants.map((v) => {
                    const active = selectedVariant?.label === v.label;
                    return (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`p-3 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'border-[var(--brand-gold)] bg-[var(--brand-gold)]/15'
                            : 'border-[var(--surface-border)] bg-[var(--surface-bg)]'
                        }`}
                      >
                        <div>{v.label}</div>
                        <div className="tabular-nums text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)] mt-0.5">
                          ₹{v.price}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ink-secondary)]">
                Kitchen / Guest Notes
              </label>
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {QUICK_NOTES.map((qn) => (
                  <button
                    key={qn}
                    type="button"
                    onClick={() =>
                      setCustomNotes((prev) =>
                        prev.includes(qn) ? prev : prev ? `${prev}, ${qn}` : qn
                      )
                    }
                    className="text-[11px] px-2.5 py-1 rounded-full border border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)] cursor-pointer"
                  >
                    + {qn}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Any special request for the chef..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--brand-gold)]"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--surface-border)]">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-bg)] px-2.5 py-1">
                <button
                  type="button"
                  onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                  className="p-1 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-bold text-sm tabular-nums w-6 text-center">
                  {customQty}
                </span>
                <button
                  type="button"
                  onClick={() => setCustomQty((q) => q + 1)}
                  className="p-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmAddToCart}
                className="px-4 py-2.5 rounded-xl font-display font-bold text-sm bg-[var(--brand-maroon)] text-[#F5F2ED] dark:text-[#141210] hover:bg-[var(--brand-maroon-soft)] transition cursor-pointer inline-flex items-center gap-2 tabular-nums"
              >
                <CheckCircle2 className="w-4 h-4" />
                Add · ₹
                {(selectedVariant ? selectedVariant.price : customizingItem.price) *
                  customQty}
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
